import { NextResponse } from "next/server";
import { extractBolnaCallerPhone, upsertCaseFromBolna } from "@/lib/bolna";
import { extractCaseFieldsFromTranscript } from "@/lib/gemini";
import { getSupabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

function formatTranscript(transcript: unknown): string {
  if (!transcript) return "";
  if (typeof transcript === "string") return transcript;
  if (Array.isArray(transcript)) {
    return transcript
      .map((turn) => {
        if (typeof turn === "string") return turn;
        if (turn && typeof turn === "object") {
          const obj = turn as Record<string, unknown>;
          const role = (obj.role as string) || "speaker";
          const msg = (obj.message as string) || (obj.content as string) || "";
          return msg ? `${role}: ${msg}` : "";
        }
        return "";
      })
      .filter(Boolean)
      .join("\n");
  }
  return "";
}

/**
 * Bolna post-call webhook (also acts as transcript-parsing fallback if live tool calls didn't fire).
 */
export async function POST(req: Request) {
  try {
    const payload = (await req.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;

    const status = String(payload.status || "").toLowerCase();
    const transcriptText = formatTranscript(payload.transcript);
    const extractedData = (payload.extracted_data || {}) as Record<
      string,
      unknown
    >;

    // Skip intermediate webhook events before transcript/extraction is ready
    if (!transcriptText && Object.keys(extractedData).length === 0) {
      return NextResponse.json({
        ok: true,
        ignored: true,
        status,
      });
    }

    const callerPhone = extractBolnaCallerPhone(payload);
    const telephony = (payload.telephony_data || {}) as Record<string, unknown>;
    const contextDetails = (payload.context_details || {}) as Record<
      string,
      unknown
    >;
    const recipientData = (contextDetails.recipient_data || {}) as Record<
      string,
      unknown
    >;
    const isFollowup =
      recipientData.call_mode === "followup" ||
      String(telephony.call_type || "").toLowerCase() === "outbound";

    const geminiExtracted = transcriptText
      ? await extractCaseFieldsFromTranscript(transcriptText)
      : {};

    const { caseRow } = await upsertCaseFromBolna({
      farmer_phone: callerPhone,
      farmer_name:
        (extractedData.farmer_name as string) ||
        geminiExtracted.farmer_name ||
        null,
      village:
        (extractedData.village as string) || geminiExtracted.village || null,
      district:
        (extractedData.district as string) || geminiExtracted.district || null,
      state: (extractedData.state as string) || geminiExtracted.state || null,
      status_message_reported:
        (extractedData.status_message_reported as string) ||
        geminiExtracted.status_message_reported ||
        null,
      mobile_linked_to_aadhaar:
        (extractedData.mobile_linked_to_aadhaar as boolean | string) ??
        geminiExtracted.mobile_linked_to_aadhaar ??
        null,
      family_whatsapp:
        (extractedData.family_whatsapp as string) ||
        geminiExtracted.family_whatsapp ||
        null,
      issue_summary:
        (extractedData.issue_summary as string) ||
        geminiExtracted.issue_summary ||
        null,
    });

    const summary =
      (extractedData.call_summary as string) ||
      "Post-call transcript processed.";

    const admin = getSupabaseAdmin();
    if (isFollowup) {
      await admin
        .from("cases")
        .update({ status: "follow_up_done" })
        .eq("id", caseRow.id);

      await admin.from("events").insert({
        case_id: caseRow.id,
        type: "followup_call",
        text: `Follow-up call completed (${status || "completed"}): ${summary}`,
      });
    } else {
      await admin.from("events").insert({
        case_id: caseRow.id,
        type: "note",
        text: `Call completed (${status || "completed"}): ${summary}`,
      });
    }

    return NextResponse.json({
      ok: true,
      case_id: caseRow.id,
    });
  } catch (err) {
    console.error("[Bolna Webhook Error]:", err);
    const message =
      err instanceof Error ? err.message : "Webhook processing failed.";
    return NextResponse.json({ ok: false, error: message }, { status: 500 });
  }
}
