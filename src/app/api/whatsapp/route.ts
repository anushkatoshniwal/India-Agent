import { maskPhone, normalizeToE164 } from "@/lib/phone";
import { processPassbookImage } from "@/lib/passbook";
import { getSupabaseAdmin } from "@/lib/supabase";
import {
  downloadTwilioMedia,
  emptyTwimlResponse,
  twimlMessageResponse,
} from "@/lib/twilio";
import type { CaseRecord } from "@/lib/types";

export const dynamic = "force-dynamic";

async function findCaseForSender(senderE164: string): Promise<CaseRecord | null> {
  const admin = getSupabaseAdmin();

  if (senderE164) {
    const { data: matched } = await admin
      .from("cases")
      .select("*")
      .or(`family_whatsapp.eq.${senderE164},farmer_phone.eq.${senderE164}`)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (matched) return matched as CaseRecord;
  }

  // Fallback to demo case so Phase 2 WhatsApp testing works before a live call
  const { data: demoCase } = await admin
    .from("cases")
    .select("*")
    .eq("id", "demo")
    .maybeSingle();

  return (demoCase as CaseRecord) || null;
}

export async function POST(req: Request) {
  try {
    const rawBody = await req.text();
    const params = new URLSearchParams(rawBody);

    const fromRaw = params.get("From") || "";
    const bodyText = (params.get("Body") || "").trim();
    const numMedia = Number.parseInt(params.get("NumMedia") || "0", 10) || 0;
    const mediaUrl0 = params.get("MediaUrl0") || "";
    const mediaContentType0 =
      params.get("MediaContentType0") || "image/jpeg";

    const senderE164 = normalizeToE164(fromRaw);
    if (!senderE164) {
      return emptyTwimlResponse();
    }

    const caseRow = await findCaseForSender(senderE164);
    if (!caseRow) {
      return twimlMessageResponse(
        "Namaste! This is India Agent (AI Sahayak). No active case was found for this number yet. Please call our helpline first."
      );
    }

    const admin = getSupabaseAdmin();
    const baseUrl = (process.env.APP_BASE_URL || "").replace(/\/+$/, "");
    const caseUrl = baseUrl ? `${baseUrl}/case/${caseRow.id}` : "";
    const farmerLabel = caseRow.farmer_name || "the farmer";

    if (numMedia > 0 && mediaUrl0) {
      await admin.from("events").insert({
        case_id: caseRow.id,
        type: "whatsapp_received",
        text: `Received document photo on WhatsApp from ${maskPhone(senderE164)}.`,
      });

      const { buffer, contentType } = await downloadTwilioMedia(mediaUrl0);
      const effectiveMime = mediaContentType0 || contentType;

      const { extracted, mismatch, mismatchDetail, actionPlan } =
        await processPassbookImage({
          caseRow,
          buffer,
          mimeType: effectiveMime,
          sourceLabel: "WhatsApp",
        });

      const checklistLines = actionPlan
        .map((step, i) => `${i + 1}. ${step}`)
        .join("\n");

      const statusBanner = mismatch
        ? `⚠ *Name Mismatch Found*\n${mismatchDetail}\nName differences between Aadhaar and bank/PM-KISAN records are a common reason payments get stuck.`
        : `✓ *Passbook Checked*\n${mismatchDetail}`;

      const replyParts = [
        `Namaste! India Agent checked ${farmerLabel}'s bank passbook:`,
        `• Name on passbook: ${extracted.name || "Not clear"}\n• Bank: ${extracted.bank_name || "—"}\n• IFSC: ${extracted.ifsc || "—"}\n• Account: ••••${extracted.account_last4 || "????"}`,
        statusBanner,
        `*Action Plan / अगला कदम:*\n${checklistLines}`,
      ];
      if (caseUrl) {
        replyParts.push(`Live case page: ${caseUrl}`);
      }

      return twimlMessageResponse(replyParts.join("\n\n"));
    }

    // Text-only inbound message
    await admin.from("events").insert({
      case_id: caseRow.id,
      type: "whatsapp_received",
      text: `WhatsApp message from ${maskPhone(senderE164)}: "${bodyText.slice(0, 160) || "(empty)"}"`,
    });

    const replyLines = [
      `Namaste! This is *India Agent* (AI Sahayak) helping with ${farmerLabel}'s case.`,
      `Please send a *clear photo of the bank passbook front page* here so we can check the name and account details.`,
    ];
    if (caseUrl) {
      replyLines.push(`Live case status: ${caseUrl}`);
    }

    await admin.from("events").insert({
      case_id: caseRow.id,
      type: "whatsapp_sent",
      text: "Replied on WhatsApp requesting bank passbook front page photo.",
    });

    return twimlMessageResponse(replyLines.join("\n\n"));
  } catch (err) {
    console.error("[WhatsApp Webhook Error]:", err);
    return emptyTwimlResponse();
  }
}
