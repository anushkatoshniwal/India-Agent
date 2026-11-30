import type { CaseStatus, EventType } from "./types";

export const CASE_STATUS_META: Record<
  CaseStatus,
  { label: string; hindi: string; badgeClass: string }
> = {
  new: {
    label: "New",
    hindi: "नया",
    badgeClass: "bg-slate-100 text-slate-800 border-slate-300",
  },
  diagnosing: {
    label: "Diagnosing",
    hindi: "जाँच जारी",
    badgeClass: "bg-amber-50 text-amber-900 border-amber-300",
  },
  docs_requested: {
    label: "Docs Requested",
    hindi: "दस्तावेज़ माँगे",
    badgeClass: "bg-blue-50 text-blue-900 border-blue-300",
  },
  docs_checked: {
    label: "Docs Checked",
    hindi: "दस्तावेज़ जाँचे",
    badgeClass: "bg-emerald-50 text-emerald-900 border-emerald-300",
  },
  action_plan_sent: {
    label: "Action Plan Sent",
    hindi: "अगला कदम भेजा",
    badgeClass: "bg-green-50 text-green-900 border-green-300",
  },
  follow_up_done: {
    label: "Follow-up Done",
    hindi: "फॉलो-अप पूरा",
    badgeClass: "bg-teal-50 text-teal-900 border-teal-300",
  },
  resolved: {
    label: "Resolved",
    hindi: "समाधान हुआ",
    badgeClass: "bg-green-900 text-white border-green-900",
  },
};

export const EVENT_TYPE_META: Record<
  EventType,
  { label: string; hindi: string; dotClass: string }
> = {
  call_started: {
    label: "Call Started",
    hindi: "कॉल शुरू",
    dotClass: "bg-green-700",
  },
  answer: {
    label: "Caller Answer",
    hindi: "जानकारी मिली",
    dotClass: "bg-slate-700",
  },
  whatsapp_sent: {
    label: "WhatsApp Sent",
    hindi: "व्हाट्सऐप भेजा",
    dotClass: "bg-emerald-600",
  },
  whatsapp_received: {
    label: "WhatsApp Received",
    hindi: "व्हाट्सऐप मिला",
    dotClass: "bg-blue-600",
  },
  doc_checked: {
    label: "Document Checked",
    hindi: "दस्तावेज़ जाँचा",
    dotClass: "bg-green-700",
  },
  mismatch: {
    label: "Mismatch Found",
    hindi: "नाम में अंतर",
    dotClass: "bg-amber-600",
  },
  plan_sent: {
    label: "Action Plan Sent",
    hindi: "योजना भेजी",
    dotClass: "bg-green-800",
  },
  followup_call: {
    label: "Follow-up Call",
    hindi: "दोबारा कॉल",
    dotClass: "bg-teal-700",
  },
  note: {
    label: "Case Note",
    hindi: "नोट",
    dotClass: "bg-slate-500",
  },
};
