import { NextResponse } from "next/server";
import { extractBolnaCallerPhone, upsertCaseFromBolna } from "@/lib/bolna";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = (await req.json().catch(() => ({}))) as Record<
      string,
      unknown
    >;

    const { caseRow, summaryParts } = await upsertCaseFromBolna({
      farmer_phone: extractBolnaCallerPhone(body),
      farmer_name:
        (body.farmer_name as string) || (body.name as string) || null,
      village: (body.village as string) || null,
      district: (body.district as string) || null,
      state: (body.state as string) || null,
      status_message_reported:
        (body.status_message_reported as string) ||
        (body.pm_kisan_status as string) ||
        null,
      mobile_linked_to_aadhaar:
        (body.mobile_linked_to_aadhaar as boolean | string) ??
        (body.mobile_linked as boolean | string) ??
        null,
      family_whatsapp:
        (body.family_whatsapp as string) ||
        (body.whatsapp_number as string) ||
        null,
      issue_summary: (body.issue_summary as string) || null,
    });

    return NextResponse.json({
      status: "success",
      case_id: caseRow.id,
      updated: summaryParts,
      message: "Case updated successfully.",
    });
  } catch (err) {
    console.error("[Bolna update-case Error]:", err);
    const message =
      err instanceof Error ? err.message : "Failed to update case.";
    return NextResponse.json({ status: "error", error: message }, { status: 500 });
  }
}
