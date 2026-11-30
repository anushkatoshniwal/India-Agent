import { normalizeToE164 } from "@/lib/phone";
import { getSupabaseAdmin } from "@/lib/supabase";
import type { CaseRecord, LikelyCause } from "@/lib/types";

export interface BolnaCaseUpdateInput {
  farmer_phone?: string | null;
  farmer_name?: string | null;
  village?: string | null;
  district?: string | null;
  state?: string | null;
  status_message_reported?: string | null;
  mobile_linked_to_aadhaar?: boolean | string | null;
  family_whatsapp?: string | null;
  issue_summary?: string | null;
}

function parseOptionalBool(
  val: boolean | string | null | undefined
): boolean | null | undefined {
  if (typeof val === "boolean") return val;
  if (typeof val !== "string") return undefined;
  const lower = val.trim().toLowerCase();
  if (["true", "yes", "haan", "ha", "1"].includes(lower)) return true;
  if (["false", "no", "nahi", "nahin", "0"].includes(lower)) return false;
  return undefined;
}

function cleanStr(val: string | null | undefined): string | undefined {
  if (!val) return undefined;
  const trimmed = val.trim();
  if (!trimmed || trimmed.startsWith("%(") || trimmed.startsWith("{{")) {
    return undefined;
  }
  return trimmed;
}

function normalizeValidPhone(raw: unknown): string {
  if (typeof raw !== "string") return "";
  const cleaned = cleanStr(raw);
  if (!cleaned) return "";
  const e164 = normalizeToE164(cleaned);
  const digits = e164.replace(/\D/g, "");
  return digits.length >= 8 ? e164 : "";
}

/**
 * Extracts the caller's phone number from any Bolna tool call or webhook payload,
 * checking direct fields, telephony_data, and context_details while skipping BOLNA_FROM_NUMBER.
 */
export function extractBolnaCallerPhone(
  payload: Record<string, unknown>
): string | null {
  const botNum = normalizeToE164(
    process.env.BOLNA_FROM_NUMBER || "+917965861655"
  );

  const telephony = (payload.telephony_data || {}) as Record<string, unknown>;
  const contextDetails = (payload.context_details || {}) as Record<
    string,
    unknown
  >;

  const candidates = [
    payload.farmer_phone,
    payload.phone,
    payload.caller_number,
    payload.from_number,
    payload.user_number,
    payload.recipient_phone_number,
    telephony.from_number,
    telephony.to_number,
    contextDetails.recipient_phone_number,
  ];

  for (const candidate of candidates) {
    const valid = normalizeValidPhone(candidate);
    if (valid && valid !== botNum) {
      return valid;
    }
  }

  return null;
}

function buildLiveLikelyCauses(
  row: Partial<CaseRecord>
): LikelyCause[] {
  const causes: LikelyCause[] = [];

  if (row.mobile_linked_to_aadhaar === true) {
    causes.push({
      label: "eKYC status",
      status: "uncertain",
      detail:
        "Mobile is linked to Aadhaar — OTP eKYC can be checked/completed on PM-KISAN portal.",
    });
  } else if (row.mobile_linked_to_aadhaar === false) {
    causes.push({
      label: "eKYC status",
      status: "warning",
      detail:
        "Mobile is not linked to Aadhaar — biometric eKYC at nearest CSC is required.",
    });
  } else {
    causes.push({
      label: "eKYC status",
      status: "uncertain",
      detail: "Confirming whether mobile is linked to Aadhaar.",
    });
  }

  causes.push({
    label: "Name mismatch (Aadhaar vs Bank/PM-KISAN)",
    status: "warning",
    detail: `Waiting for bank passbook photo to verify name spelling against Aadhaar (${row.farmer_name || "caller name"}).`,
  });

  causes.push({
    label: "Aadhaar-bank seeding (NPCI)",
    status: "uncertain",
    detail:
      "Please confirm at the home bank branch if Aadhaar is seeded for DBT.",
  });

  return causes;
}

export async function findOrCreateCaseForPhone(
  rawPhone: string | null | undefined
): Promise<CaseRecord> {
  const admin = getSupabaseAdmin();
  const phoneE164 = normalizeValidPhone(rawPhone);

  if (phoneE164) {
    const { data: existing } = await admin
      .from("cases")
      .select("*")
      .eq("farmer_phone", phoneE164)
      .eq("is_sample", false)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existing) {
      return existing as CaseRecord;
    }
  }

  // If caller phone is missing or invalid, attach to the demo case
  if (!phoneE164) {
    const { data: demoCase } = await admin
      .from("cases")
      .select("*")
      .eq("id", "demo")
      .maybeSingle();
    if (demoCase) return demoCase as CaseRecord;
  }

  const { data: created, error } = await admin
    .from("cases")
    .insert({
      playbook: "pm_kisan",
      is_sample: false,
      farmer_phone: phoneE164 || null,
      issue_summary: "PM-KISAN ₹2,000 installment not received",
      status: "diagnosing",
    })
    .select("*")
    .single();

  if (error || !created) {
    throw new Error(error?.message || "Failed to create case");
  }

  await admin.from("events").insert({
    case_id: created.id,
    type: "call_started",
    text: `Inbound Hindi voice call started${phoneE164 ? ` from ${phoneE164}` : ""}.`,
  });

  return created as CaseRecord;
}

export async function upsertCaseFromBolna(
  input: BolnaCaseUpdateInput
): Promise<{ caseRow: CaseRecord; summaryParts: string[] }> {
  const admin = getSupabaseAdmin();
  const existing = await findOrCreateCaseForPhone(input.farmer_phone);

  const updates: Record<string, unknown> = {};
  const summaryParts: string[] = [];

  const farmerName = cleanStr(input.farmer_name);
  if (farmerName) {
    updates.farmer_name = farmerName;
    summaryParts.push(`Name: ${farmerName}`);
  }

  const village = cleanStr(input.village);
  if (village) {
    updates.village = village;
    summaryParts.push(`Village: ${village}`);
  }

  const district = cleanStr(input.district);
  if (district) {
    updates.district = district;
    summaryParts.push(`District: ${district}`);
  }

  const state = cleanStr(input.state);
  if (state) {
    updates.state = state;
    summaryParts.push(`State: ${state}`);
  }

  const statusMsg = cleanStr(input.status_message_reported);
  if (statusMsg) {
    updates.status_message_reported = statusMsg;
    summaryParts.push(`PM-KISAN status: ${statusMsg}`);
  }

  const mobileLinked = parseOptionalBool(input.mobile_linked_to_aadhaar);
  if (mobileLinked !== undefined) {
    updates.mobile_linked_to_aadhaar = mobileLinked;
    summaryParts.push(
      `Mobile linked to Aadhaar: ${mobileLinked ? "Yes" : "No"}`
    );
  }

  const familyWa = cleanStr(input.family_whatsapp);
  if (familyWa) {
    const waE164 = normalizeToE164(familyWa);
    if (waE164) {
      updates.family_whatsapp = waE164;
      summaryParts.push(`Family WhatsApp: ${waE164}`);
    }
  }

  const issueSummary = cleanStr(input.issue_summary);
  if (issueSummary) {
    updates.issue_summary = issueSummary;
  }

  const merged: Partial<CaseRecord> = { ...existing, ...updates };
  updates.likely_causes = buildLiveLikelyCauses(merged);
  if (existing.status === "new") {
    updates.status = "diagnosing";
  }

  const { data: updated, error } = await admin
    .from("cases")
    .update(updates)
    .eq("id", existing.id)
    .select("*")
    .single();

  if (error || !updated) {
    throw new Error(error?.message || "Failed to update case");
  }

  if (summaryParts.length > 0) {
    await admin.from("events").insert({
      case_id: existing.id,
      type: "answer",
      text: summaryParts.join(" · "),
    });
  }

  return { caseRow: updated as CaseRecord, summaryParts };
}
