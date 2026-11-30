import type { CaseRecord, LikelyCause } from "./types";

const HONORIFICS = new Set(["shri", "smt", "shree", "sri", "mr", "mrs", "ms", "dr", "late"]);

function normalizeNameTokens(name: string): string[] {
  return name
    .toLowerCase()
    .replace(/[.,/\\_-]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter((token) => token.length > 0 && !HONORIFICS.has(token));
}

export interface NameComparisonResult {
  mismatch: boolean;
  detail: string;
}

/**
 * Compares Aadhaar name against passbook name per Section 6 rules:
 * - Normalises lowercase, strips titles ("shri"/"smt"/etc.), collapses spaces.
 * - Flags initial-abbreviated forms (e.g. "Ramesh K." vs "Ramesh Kumar") as mismatch with explicit detail.
 */
export function compareNames(
  aadhaarName: string | null | undefined,
  passbookName: string | null | undefined
): NameComparisonResult {
  if (!aadhaarName || !passbookName) {
    return {
      mismatch: false,
      detail: "Could not compare names (one or both names missing).",
    };
  }

  const aadhaarTokens = normalizeNameTokens(aadhaarName);
  const passbookTokens = normalizeNameTokens(passbookName);

  const aadhaarNorm = aadhaarTokens.join(" ");
  const passbookNorm = passbookTokens.join(" ");

  if (aadhaarNorm === passbookNorm) {
    return {
      mismatch: false,
      detail: `Name matches Aadhaar record (${aadhaarName.trim()}).`,
    };
  }

  // Check for initial-abbreviated form (e.g. "ramesh k" vs "ramesh kumar")
  if (aadhaarTokens.length === passbookTokens.length) {
    for (let i = 0; i < aadhaarTokens.length; i++) {
      const a = aadhaarTokens[i];
      const p = passbookTokens[i];
      if (a === p) continue;

      if (p.length === 1 && a.startsWith(p)) {
        const capInitial = `${p.toUpperCase()}.`;
        const capFull = a.charAt(0).toUpperCase() + a.slice(1);
        return {
          mismatch: true,
          detail: `Passbook "${passbookName.trim()}" ≠ Aadhaar "${aadhaarName.trim()}" (initial '${capInitial}' vs full surname '${capFull}').`,
        };
      }

      if (a.length === 1 && p.startsWith(a)) {
        const capInitial = `${a.toUpperCase()}.`;
        const capFull = p.charAt(0).toUpperCase() + p.slice(1);
        return {
          mismatch: true,
          detail: `Aadhaar "${aadhaarName.trim()}" ≠ Passbook "${passbookName.trim()}" (initial '${capInitial}' vs full surname '${capFull}').`,
        };
      }
    }
  }

  return {
    mismatch: true,
    detail: `Passbook "${passbookName.trim()}" ≠ Aadhaar "${aadhaarName.trim()}".`,
  };
}

/**
 * Builds PM-KISAN likely causes & action plan strictly following Section 7 rules.
 */
export function buildPmKisanDiagnosis(
  caseRow: Pick<
    CaseRecord,
    "farmer_name" | "mobile_linked_to_aadhaar" | "status_message_reported"
  >,
  nameCheck: NameComparisonResult
): { likelyCauses: LikelyCause[]; actionPlan: string[] } {
  const likelyCauses: LikelyCause[] = [];
  const actionPlan: string[] = [];

  if (nameCheck.mismatch) {
    likelyCauses.push({
      label: "Name mismatch (Aadhaar vs Bank/PM-KISAN)",
      status: "warning",
      detail: `${nameCheck.detail} Name differences between Aadhaar and bank/PM-KISAN records are a common reason payments get stuck.`,
    });
    actionPlan.push(
      `Visit your home bank branch (or Aadhaar update centre if Aadhaar is wrong) to correct the name so bank and Aadhaar records match (${caseRow.farmer_name || "Aadhaar name"}).`
    );
  } else {
    likelyCauses.push({
      label: "Name match (Aadhaar vs Bank passbook)",
      status: "ok",
      detail: nameCheck.detail,
    });
  }

  if (caseRow.mobile_linked_to_aadhaar === true) {
    likelyCauses.push({
      label: "eKYC status",
      status: "uncertain",
      detail:
        "eKYC is mandatory for PM-KISAN payments. Since mobile is linked to Aadhaar, OTP eKYC can be done on the PM-KISAN portal (a family member can help).",
    });
    actionPlan.push(
      "Complete or verify OTP eKYC on the PM-KISAN portal using your Aadhaar-linked mobile number (a family member can help)."
    );
  } else if (caseRow.mobile_linked_to_aadhaar === false) {
    likelyCauses.push({
      label: "eKYC status",
      status: "warning",
      detail:
        "eKYC is mandatory for PM-KISAN payments. Mobile is not linked to Aadhaar, so biometric eKYC is needed at the nearest CSC.",
    });
    actionPlan.push(
      "Visit the nearest CSC (Common Service Centre) with your Aadhaar card for biometric eKYC."
    );
  } else {
    likelyCauses.push({
      label: "eKYC status",
      status: "uncertain",
      detail:
        "eKYC is mandatory for PM-KISAN payments — please confirm at the CSC/bank whether eKYC is complete.",
    });
    actionPlan.push(
      "Confirm your eKYC status on the PM-KISAN portal or at the nearest CSC (carry Aadhaar)."
    );
  }

  likelyCauses.push({
    label: "Aadhaar-bank seeding (NPCI)",
    status: "uncertain",
    detail:
      "If Aadhaar is not seeded / NPCI-mapped to your bank account, visit your home bank branch to link Aadhaar (please confirm at the bank).",
  });
  actionPlan.push(
    "At your home bank branch, please confirm that Aadhaar is seeded (NPCI-mapped) to this account."
  );

  actionPlan.push(
    "Check status again after the correction. India Agent will call you back."
  );

  return { likelyCauses, actionPlan };
}
