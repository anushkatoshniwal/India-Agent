import { buildPmKisanDiagnosis, compareNames } from "@/lib/diagnosis";
import { extractPassbookWithGemini } from "@/lib/gemini";
import { getSupabaseAdmin } from "@/lib/supabase";
import type { CaseRecord, ExtractedPassbook } from "@/lib/types";

function extensionFromMime(mimeType: string): string {
  if (mimeType.includes("png")) return "png";
  if (mimeType.includes("webp")) return "webp";
  if (mimeType.includes("pdf")) return "pdf";
  return "jpg";
}

export interface ProcessPassbookResult {
  extracted: ExtractedPassbook;
  mismatch: boolean;
  mismatchDetail: string;
  actionPlan: string[];
}

/**
 * Shared passbook processing pipeline used by both `/api/cases/[id]/upload` and `/api/whatsapp`:
 * 1. Uploads image to private `documents` Supabase Storage bucket
 * 2. Extracts fields with Gemini Vision (`gemini-2.5-flash`)
 * 3. Compares passbook name vs Aadhaar name
 * 4. Inserts `documents` row + `doc_checked` / `mismatch` / `plan_sent` events
 * 5. Updates `cases` with `likely_causes`, `action_plan`, and `status`
 */
export async function processPassbookImage(params: {
  caseRow: CaseRecord;
  buffer: Buffer;
  mimeType: string;
  sourceLabel: string;
}): Promise<ProcessPassbookResult> {
  const { caseRow, buffer, mimeType, sourceLabel } = params;
  const admin = getSupabaseAdmin();

  const ext = extensionFromMime(mimeType);
  const storagePath = `${caseRow.id}/passbook-${Date.now()}.${ext}`;

  const { error: uploadError } = await admin.storage
    .from("documents")
    .upload(storagePath, buffer, {
      contentType: mimeType,
      upsert: true,
    });

  if (uploadError) {
    console.error("[Passbook] Storage upload failed:", uploadError);
  }

  const extracted = await extractPassbookWithGemini(
    buffer.toString("base64"),
    mimeType
  );
  const nameCheck = compareNames(caseRow.farmer_name, extracted.name);

  await admin.from("documents").insert({
    case_id: caseRow.id,
    kind: "bank_passbook",
    image_url: uploadError ? null : storagePath,
    extracted,
    mismatch: nameCheck.mismatch,
    mismatch_detail: nameCheck.detail,
  });

  await admin.from("events").insert({
    case_id: caseRow.id,
    type: "doc_checked",
    text: `Passbook checked (${sourceLabel}): Name "${extracted.name || "Unknown"}", ${extracted.bank_name || "Bank"}, A/c ••••${extracted.account_last4 || "????"}.`,
  });

  if (nameCheck.mismatch) {
    await admin.from("events").insert({
      case_id: caseRow.id,
      type: "mismatch",
      text: `⚠ Name mismatch: ${nameCheck.detail}`,
    });
  }

  const { likelyCauses, actionPlan } = buildPmKisanDiagnosis(
    caseRow,
    nameCheck
  );

  await admin
    .from("cases")
    .update({
      likely_causes: likelyCauses,
      action_plan: actionPlan,
      status: "action_plan_sent",
    })
    .eq("id", caseRow.id);

  await admin.from("events").insert({
    case_id: caseRow.id,
    type: "plan_sent",
    text: "Updated diagnosis and action plan checklist after document check.",
  });

  return {
    extracted,
    mismatch: nameCheck.mismatch,
    mismatchDetail: nameCheck.detail,
    actionPlan,
  };
}
