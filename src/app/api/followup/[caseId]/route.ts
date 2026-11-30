import { NextResponse } from "next/server";
import { maskPhone, normalizeToE164 } from "@/lib/phone";
import { getSupabaseAdmin } from "@/lib/supabase";
import type { CaseRecord, DocumentRecord, LikelyCause } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(
  _req: Request,
  { params }: { params: Promise<{ caseId: string }> }
) {
  const { caseId } = await params;

  try {
    const apiKey = process.env.BOLNA_API_KEY;
    const agentId =
      process.env.BOLNA_FOLLOWUP_AGENT_ID || process.env.BOLNA_AGENT_ID;
    const fromPhone = normalizeToE164(
      process.env.BOLNA_FROM_NUMBER || "+917965861655"
    );

    if (!apiKey || !agentId) {
      return NextResponse.json(
        { error: "Missing BOLNA_API_KEY or BOLNA_AGENT_ID on server." },
        { status: 500 }
      );
    }

    const admin = getSupabaseAdmin();
    const { data: caseData, error: caseError } = await admin
      .from("cases")
      .select("*")
      .eq("id", caseId)
      .maybeSingle();

    if (caseError) {
      return NextResponse.json({ error: caseError.message }, { status: 500 });
    }
    if (!caseData) {
      return NextResponse.json({ error: "Case not found." }, { status: 404 });
    }

    const caseRow = caseData as CaseRecord;
    const recipientPhone = normalizeToE164(caseRow.farmer_phone);
    if (!recipientPhone || recipientPhone.replace(/\D/g, "").length < 8) {
      return NextResponse.json(
        { error: "No valid farmer phone number on this case." },
        { status: 400 }
      );
    }

    const { data: latestDocData } = await admin
      .from("documents")
      .select("*")
      .eq("case_id", caseId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const latestDoc = latestDocData as DocumentRecord | null;
    const causes = Array.isArray(caseRow.likely_causes)
      ? (caseRow.likely_causes as LikelyCause[])
      : [];
    const actionPlan = Array.isArray(caseRow.action_plan)
      ? (caseRow.action_plan as string[])
      : [];

    const mainProblem =
      (latestDoc?.mismatch && latestDoc.mismatch_detail) ||
      causes.find((c) => c.status === "warning")?.detail ||
      caseRow.status_message_reported ||
      "PM-KISAN verification was pending";

    const nextStep =
      actionPlan[0] ||
      "visiting your home bank branch or CSC to complete the correction";

    const lang = (caseRow.language || "marathi").toLowerCase();
    const farmerName = caseRow.farmer_name || "Ramesh Patil";

    let openingLine: string;
    if (lang === "marathi" || lang === "mr") {
      openingLine =
        "नमस्कार रमेशजी, मी India Agent मधून बोलतोय. तुमचं बँक पासबुक मिळालं. त्यावर नाव 'रमेश पी.' आहे, पण आधारवर 'रमेश पाटील' आहे. त्यामुळे पीएम-किसानचा हप्ता अडकला असेल. पुढे काय करायचं ते सांगू का?";
    } else if (lang === "english" || lang === "en") {
      openingLine = `Hello ${farmerName}, this is India Agent calling to follow up on ${mainProblem}. Were you able to complete ${nextStep}?`;
    } else {
      openingLine = `नमस्ते ${farmerName} जी, मैं India Agent से बोल रहा हूँ। पिछली बार हमने बात की थी कि ${mainProblem}। क्या आप ${nextStep} कर पाए?`;
    }

    const userData = {
      call_mode: "followup",
      case_id: caseRow.id,
      case_language: lang,
      farmer_name: farmerName,
      issue_summary:
        caseRow.issue_summary || "PM-KISAN installment not received",
      main_problem: mainProblem,
      next_step: nextStep,
      action_plan: actionPlan.join(" | "),
      opening_line: openingLine,
    };

    const bolnaRes = await fetch("https://api.bolna.ai/call", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        agent_id: agentId,
        recipient_phone_number: recipientPhone,
        from_phone_number: fromPhone,
        user_data: userData,
      }),
    });

    const bolnaBodyText = await bolnaRes.text();
    if (!bolnaRes.ok) {
      console.error("[Followup Bolna Error]:", bolnaRes.status, bolnaBodyText);
      return NextResponse.json(
        {
          error: `Bolna make-call failed (${bolnaRes.status}): ${bolnaBodyText}`,
        },
        { status: 502 }
      );
    }

    let bolnaJson: Record<string, unknown> = {};
    try {
      bolnaJson = JSON.parse(bolnaBodyText) as Record<string, unknown>;
    } catch {
      // ignore non-json
    }

    await admin.from("events").insert({
      case_id: caseRow.id,
      type: "followup_call",
      text: `Follow-up call started to ${maskPhone(recipientPhone)} (simulating 7 days later).`,
    });

    return NextResponse.json({
      ok: true,
      execution_id: bolnaJson.execution_id || bolnaJson.id || null,
      message: `Calling ${maskPhone(recipientPhone)} now. Watch the timeline for the call outcome.`,
    });
  } catch (err) {
    console.error("[Followup Error]:", err);
    const message =
      err instanceof Error ? err.message : "Failed to trigger follow-up call.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
