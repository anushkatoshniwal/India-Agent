import { NextResponse } from "next/server";
import { extractBolnaCallerPhone, findOrCreateCaseForPhone } from "@/lib/bolna";
import { normalizeToE164 } from "@/lib/phone";
import { getSupabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

/**
 * Called by Bolna when ready for document verification.
 * Does NOT send WhatsApp messages; marks case as `docs_requested` and logs that
 * a family member can upload the bank passbook photo on the case page.
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;

    const farmerPhone = extractBolnaCallerPhone(body);
    const caseRow = await findOrCreateCaseForPhone(farmerPhone);
    const admin = getSupabaseAdmin();

    const familyWaRaw =
      (body.family_whatsapp as string) ||
      (body.whatsapp_number as string) ||
      null;
    const familyWaE164 = normalizeToE164(familyWaRaw);

    const updates: Record<string, unknown> = { status: "docs_requested" };
    if (familyWaE164) {
      updates.family_whatsapp = familyWaE164;
    }

    await admin.from("cases").update(updates).eq("id", caseRow.id);

    await admin.from("events").insert({
      case_id: caseRow.id,
      type: "whatsapp_sent",
      text: "Requested bank passbook front page photo — family member can upload it directly on the case page (production: via WhatsApp).",
    });

    return NextResponse.json({
      status: "success",
      case_id: caseRow.id,
      message:
        "Document upload is ready on the India Agent case page. Tell the caller that a family member can upload the bank passbook front page photo on the case page.",
    });
  } catch (err) {
    console.error("[Bolna request-docs Error]:", err);
    const message =
      err instanceof Error ? err.message : "Failed to request documents.";
    return NextResponse.json({ status: "error", error: message }, { status: 500 });
  }
}
