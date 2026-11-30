export type PlaybookId =
  | "pm_kisan"
  | "ration_card"
  | "ayushman_bharat"
  | "income_caste_cert"
  | "land_records"
  | "pension";

export interface PlaybookDefinition {
  id: PlaybookId;
  order: number;
  title: string;
  hindiTitle: string;
  status: "live" | "coming_soon";
  shortDescription: string;
  questions: string[];
  requiredDocuments: string[];
  checks: string[];
  commonRejectionReasons: string[];
}

export const PLAYBOOKS: Record<PlaybookId, PlaybookDefinition> = {
  pm_kisan: {
    id: "pm_kisan",
    order: 1,
    title: "PM-KISAN payments",
    hindiTitle: "पीएम-किसान किस्त",
    status: "live",
    shortDescription:
      "Diagnose stuck ₹2,000 installments, eKYC gaps, name mismatches, and NPCI seeding.",
    questions: [
      "Full name as on Aadhaar, village, district, and state",
      "What does the PM-KISAN status or SMS say (eKYC, name mismatch, Aadhaar not seeded, or unknown)?",
      "Is your mobile number linked to Aadhaar (OTP eKYC vs CSC biometric eKYC)?",
      "Does someone in the family have WhatsApp for document check?",
    ],
    requiredDocuments: ["Bank passbook front page"],
    checks: [
      "Exact name match between Aadhaar and bank passbook",
      "Account last 4 digits and IFSC readability",
    ],
    commonRejectionReasons: [
      "Incomplete eKYC",
      "Name mismatch between Aadhaar and bank/PM-KISAN records",
      "Aadhaar not seeded with bank account (NPCI)",
      "Pending land verification",
    ],
  },
  ration_card: {
    id: "ration_card",
    order: 2,
    title: "Ration card",
    hindiTitle: "राशन कार्ड",
    status: "coming_soon",
    shortDescription:
      "New card, member addition/deletion, eKYC, and fair price shop allotment issues.",
    questions: [
      "State, district, and existing ration card number status",
      "Are you applying for a new card or updating family members?",
      "Is Aadhaar linked for all family members?",
    ],
    requiredDocuments: ["Family Aadhaar copies", "Electricity bill or residence proof"],
    checks: ["Name spelling match across family Aadhaar cards"],
    commonRejectionReasons: [
      "Duplicate Aadhaar in another ration card",
      "Missing head-of-family eKYC",
      "Incomplete address verification",
    ],
  },
  ayushman_bharat: {
    id: "ayushman_bharat",
    order: 3,
    title: "Ayushman Bharat card",
    hindiTitle: "आयुष्मान भारत कार्ड",
    status: "coming_soon",
    shortDescription:
      "Eligibility check, Golden Card eKYC, and family name mismatch resolution.",
    questions: [
      "Are you listed in SECC-2011 or state ration card database?",
      "What error appears during Ayushman eKYC?",
    ],
    requiredDocuments: ["Aadhaar card", "Ration card"],
    checks: ["Name and year-of-birth match between Aadhaar and ration card"],
    commonRejectionReasons: [
      "Name mismatch between SECC/ration list and Aadhaar",
      "Pending operator approval",
    ],
  },
  income_caste_cert: {
    id: "income_caste_cert",
    order: 4,
    title: "Income and caste certificates",
    hindiTitle: "आय और जाति प्रमाण पत्र",
    status: "coming_soon",
    shortDescription:
      "Application tracking, Tehsil/Lekhpal verification, and document rejection fixes.",
    questions: [
      "Which certificate (income, caste, or domicile) and what purpose?",
      "Was an application already rejected or stuck at Tehsil level?",
    ],
    requiredDocuments: ["Aadhaar card", "Self-declaration / Patwari report"],
    checks: ["Correct format and readable stamp/signature on supporting docs"],
    commonRejectionReasons: [
      "Missing or illegible self-declaration",
      "Outdated format",
      "Address mismatch",
    ],
  },
  land_records: {
    id: "land_records",
    order: 5,
    title: "Land records",
    hindiTitle: "भूमि अभिलेख / खतौनी",
    status: "coming_soon",
    shortDescription:
      "Khatauni/mutation (daakhil-khaarij) status and name correction guidance.",
    questions: [
      "District, tehsil, and village of the land",
      "Is the issue mutation delay or spelling correction in Khatauni?",
    ],
    requiredDocuments: ["Khatauni copy", "Sale deed / inheritance proof"],
    checks: ["Owner name consistency with Aadhaar"],
    commonRejectionReasons: [
      "Pending Tehsildar order",
      "Boundary or share mismatch",
    ],
  },
  pension: {
    id: "pension",
    order: 6,
    title: "Old-age and widow pension",
    hindiTitle: "वृद्धावस्था एवं विधवा पेंशन",
    status: "coming_soon",
    shortDescription:
      "Stopped pension diagnosis, life certificate (DLC), and bank IFSC/DBT updates.",
    questions: [
      "Which pension scheme and when was the last payment received?",
      "Did your bank branch merge or IFSC change recently?",
    ],
    requiredDocuments: ["Bank passbook", "Aadhaar card", "Life certificate"],
    checks: ["Updated IFSC and Aadhaar-DBT seeding"],
    commonRejectionReasons: [
      "Bank merger changed IFSC without portal update",
      "Pending annual life certificate / verification",
    ],
  },
};

export const PLAYBOOK_LIST: PlaybookDefinition[] = Object.values(PLAYBOOKS).sort(
  (a, b) => a.order - b.order
);

export function getPlaybook(id: string | null | undefined): PlaybookDefinition {
  if (id && id in PLAYBOOKS) {
    return PLAYBOOKS[id as PlaybookId];
  }
  return PLAYBOOKS.pm_kisan;
}
