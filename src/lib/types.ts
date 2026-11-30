import type { PlaybookId } from "./playbooks";

export type CaseStatus =
  | "new"
  | "diagnosing"
  | "docs_requested"
  | "docs_checked"
  | "action_plan_sent"
  | "follow_up_done"
  | "resolved";

export type EventType =
  | "call_started"
  | "answer"
  | "whatsapp_sent"
  | "whatsapp_received"
  | "doc_checked"
  | "mismatch"
  | "plan_sent"
  | "followup_call"
  | "note";

export interface LikelyCause {
  label: string;
  status: "ok" | "warning" | "uncertain";
  detail: string;
}

export interface CaseRecord {
  id: string;
  playbook: PlaybookId;
  is_sample?: boolean;
  farmer_name: string | null;
  farmer_phone: string | null;
  family_whatsapp: string | null;
  village: string | null;
  district: string | null;
  state: string | null;
  language: string;
  issue_summary: string | null;
  status_message_reported: string | null;
  mobile_linked_to_aadhaar: boolean | null;
  likely_causes: LikelyCause[];
  action_plan: string[];
  status: CaseStatus;
  created_at: string;
  followup_due_at: string | null;
}

export interface EventRecord {
  id: string;
  case_id: string;
  type: EventType;
  text: string;
  created_at: string;
}

export interface ExtractedPassbook {
  name?: string | null;
  bank_name?: string | null;
  ifsc?: string | null;
  account_last4?: string | null;
}

export interface DocumentRecord {
  id: string;
  case_id: string;
  kind: "bank_passbook";
  image_url: string | null;
  extracted: ExtractedPassbook;
  mismatch: boolean;
  mismatch_detail: string | null;
  created_at: string;
}
