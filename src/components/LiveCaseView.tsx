"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Clock,
  FileText,
  HelpCircle,
  PhoneCall,
  RefreshCw,
  RotateCcw,
  Upload,
} from "lucide-react";
import { maskPhone } from "@/lib/phone";
import { getPlaybook } from "@/lib/playbooks";
import { CASE_STATUS_META, EVENT_TYPE_META } from "@/lib/status";
import type {
  CaseRecord,
  DocumentRecord,
  EventRecord,
  LikelyCause,
} from "@/lib/types";

interface LiveCaseViewProps {
  initialCase: CaseRecord;
  initialEvents: EventRecord[];
  initialDocuments: DocumentRecord[];
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return iso;
  }
}

function CauseIcon({ status }: { status: LikelyCause["status"] }) {
  if (status === "ok") {
    return <CheckCircle2 className="h-5 w-5 shrink-0 text-green-700" />;
  }
  if (status === "warning") {
    return <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600" />;
  }
  return <HelpCircle className="h-5 w-5 shrink-0 text-slate-500" />;
}

export default function LiveCaseView({
  initialCase,
  initialEvents,
  initialDocuments,
}: LiveCaseViewProps) {
  const [caseData, setCaseData] = useState<CaseRecord>(initialCase);
  const [events, setEvents] = useState<EventRecord[]>(initialEvents);
  const [documents, setDocuments] = useState<DocumentRecord[]>(initialDocuments);
  const [syncState, setSyncState] = useState<"active" | "error">("active");
  const [followupMessage, setFollowupMessage] = useState<string | null>(null);
  const [followupLoading, setFollowupLoading] = useState(false);
  const [uploadLoading, setUploadLoading] = useState(false);
  const [uploadMessage, setUploadMessage] = useState<string | null>(null);
  const [resetLoading, setResetLoading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const followupInFlightRef = useRef(false);

  const fetchLatestCase = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/cases/${encodeURIComponent(initialCase.id)}`,
        {
          cache: "no-store",
        }
      );
      if (!res.ok) {
        setSyncState("error");
        return;
      }
      const data = await res.json();
      if (data.caseData) setCaseData(data.caseData as CaseRecord);
      if (Array.isArray(data.events)) setEvents(data.events as EventRecord[]);
      if (Array.isArray(data.documents)) {
        setDocuments(data.documents as DocumentRecord[]);
      }
      setSyncState("active");
    } catch {
      setSyncState("error");
    }
  }, [initialCase.id]);

  useEffect(() => {
    const timer = setInterval(fetchLatestCase, 3000);
    return () => clearInterval(timer);
  }, [fetchLatestCase]);

  async function resizeImageForUpload(file: File): Promise<Blob> {
    if (typeof window === "undefined") return file;
    return new Promise((resolve) => {
      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const maxDim = 1024;
        let { width, height } = img;
        if (width <= maxDim && height <= maxDim && file.size < 400_000) {
          resolve(file);
          return;
        }
        const scale = Math.min(1, maxDim / Math.max(width, height));
        width = Math.round(width * scale);
        height = Math.round(height * scale);
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(file);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob((blob) => resolve(blob || file), "image/jpeg", 0.85);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(file);
      };
      img.src = url;
    });
  }

  async function handleDocumentUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadLoading(true);
    setUploadMessage(null);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 300000);

    try {
      const resized = await resizeImageForUpload(file);
      const formData = new FormData();
      formData.append("file", resized, file.name.replace(/\.[^.]+$/, ".jpg"));

      const res = await fetch(
        `/api/cases/${encodeURIComponent(caseData.id)}/upload`,
        {
          method: "POST",
          body: formData,
          signal: controller.signal,
        }
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setUploadMessage(
          body.error || "Document check is busy, please try again"
        );
        return;
      }
      setUploadMessage(
        body.mismatch
          ? `Checked: ${body.mismatchDetail}`
          : "Passbook checked and saved."
      );
      await fetchLatestCase();
    } catch {
      setUploadMessage("Document check is busy, please try again");
    } finally {
      clearTimeout(timeoutId);
      setUploadLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  async function handleFollowupClick() {
    if (followupInFlightRef.current || followupLoading) return;
    followupInFlightRef.current = true;
    setFollowupLoading(true);
    setFollowupMessage(null);
    try {
      const res = await fetch(
        `/api/followup/${encodeURIComponent(caseData.id)}`,
        {
          method: "POST",
        }
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFollowupMessage(
          body.error || "Could not trigger follow-up call right now."
        );
        return;
      }
      setFollowupMessage(
        body.message || "Follow-up call triggered. Watch the timeline below."
      );
      await fetchLatestCase();
    } catch {
      setFollowupMessage("Network error while triggering follow-up call.");
    } finally {
      followupInFlightRef.current = false;
      setFollowupLoading(false);
    }
  }

  async function handleResetDemo() {
    if (resetLoading || caseData.id !== "demo") return;
    setResetLoading(true);
    setUploadMessage(null);
    setFollowupMessage(null);
    try {
      const res = await fetch("/api/cases/demo/reset", { method: "POST" });
      if (res.ok) {
        await fetchLatestCase();
      }
    } finally {
      setResetLoading(false);
    }
  }

  const statusMeta =
    CASE_STATUS_META[caseData.status] ?? CASE_STATUS_META.new;
  const playbook = getPlaybook(caseData.playbook);
  const locationParts = [
    caseData.village,
    caseData.district,
    caseData.state,
  ].filter(Boolean);
  const causes: LikelyCause[] = Array.isArray(caseData.likely_causes)
    ? caseData.likely_causes
    : [];
  const actionPlan: string[] = Array.isArray(caseData.action_plan)
    ? caseData.action_plan
    : [];

  return (
    <div className="min-h-screen overflow-x-hidden bg-[#FAF8F3] text-[#14221A]">
      {/* 1. Case Header */}
      <header className="border-b border-[#E5DFD3] bg-[#FFFDF9]">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-start gap-3 sm:items-center sm:gap-4">
            <Link
              href="/"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#E5DFD3] bg-white px-3 py-2 text-sm font-medium text-[#14221A] hover:border-[#14532D]"
            >
              <ArrowLeft className="h-4 w-4" />
              <span className="hidden sm:inline">All Cases</span>
            </Link>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#14532D]">
                  India Agent · {playbook.title} · #{caseData.id}
                </p>
                {caseData.is_sample && (
                  <span className="rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900">
                    Sample
                  </span>
                )}
              </div>
              <h1 className="text-xl font-bold text-[#14221A] sm:text-2xl">
                {caseData.farmer_name || "Unnamed Caller"}
              </h1>
              <p className="text-xs text-[#4B5B52] sm:text-sm">
                {locationParts.length > 0
                  ? locationParts.join(", ")
                  : "Location pending"}{" "}
                · {maskPhone(caseData.farmer_phone)}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border border-[#E5DFD3] bg-white px-3 py-1 text-xs font-medium text-[#4B5B52]"
              title="Auto-refreshing every 3 seconds"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  syncState === "active" ? "text-[#14532D]" : "text-red-600"
                }`}
              />
              {syncState === "active" ? "Live 3s" : "Sync error"}
            </span>

            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold sm:text-sm ${statusMeta.badgeClass}`}
            >
              <span>{statusMeta.label}</span>
              <span className="opacity-75">/ {statusMeta.hindi}</span>
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        {caseData.issue_summary && (
          <div className="rounded-xl border border-[#14532D]/25 bg-[#ECFDF5]/80 px-4 py-3 sm:px-5 sm:py-3.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#14532D]">
              Reported Issue / समस्या
            </p>
            <p className="mt-0.5 text-sm font-medium text-[#14221A] sm:text-base">
              {caseData.issue_summary}
            </p>
          </div>
        )}

        {/* 2. Diagnosis & 3. Action Plan (side by side on desktop, Diagnosis first on mobile) */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* 2. Diagnosis Card */}
          <section className="rounded-xl border border-[#E5DFD3] bg-white p-5">
            <h2 className="mb-3 border-b border-slate-100 pb-3 text-lg font-semibold text-[#14221A]">
              Diagnosis{" "}
              <span className="text-sm font-normal text-[#4B5B52]">
                / समस्या की जाँच
              </span>
            </h2>

            <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-lg border border-[#E5DFD3] bg-[#FAF8F3] px-3.5 py-2.5">
                <p className="text-xs text-[#4B5B52]">
                  PM-KISAN Status Reported
                </p>
                <p className="mt-0.5 text-sm font-medium text-[#14221A]">
                  {caseData.status_message_reported || "Waiting for information"}
                </p>
              </div>
              <div className="rounded-lg border border-[#E5DFD3] bg-[#FAF8F3] px-3.5 py-2.5">
                <p className="text-xs text-[#4B5B52]">
                  Mobile Linked to Aadhaar
                </p>
                <p className="mt-0.5 text-sm font-medium text-[#14221A]">
                  {caseData.mobile_linked_to_aadhaar === true
                    ? "Yes (OTP eKYC possible)"
                    : caseData.mobile_linked_to_aadhaar === false
                      ? "No (CSC biometric eKYC)"
                      : "Waiting for information"}
                </p>
              </div>
            </div>

            {causes.length === 0 ? (
              <p className="text-sm text-[#4B5B52]">
                Waiting for information — likely causes will appear here as the
                agent gathers details.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {causes.map((cause, idx) => (
                  <li
                    key={`${cause.label}-${idx}`}
                    className="flex items-start gap-3 rounded-lg border border-[#E5DFD3] bg-[#FAF8F3] p-3"
                  >
                    <CauseIcon status={cause.status} />
                    <div>
                      <p className="text-sm font-semibold text-[#14221A]">
                        {cause.label}
                      </p>
                      <p className="text-xs leading-relaxed text-[#4B5B52] sm:text-sm">
                        {cause.detail}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* 3. Action Plan Card */}
          <section className="rounded-xl border border-[#E5DFD3] bg-white p-5">
            <h2 className="mb-3 border-b border-slate-100 pb-3 text-lg font-semibold text-[#14221A]">
              Action Plan{" "}
              <span className="text-sm font-normal text-[#4B5B52]">
                / अगला कदम
              </span>
            </h2>

            {actionPlan.length === 0 ? (
              <p className="text-sm text-[#4B5B52]">
                Waiting for information — your step-by-step action checklist
                will appear after diagnosis and document check.
              </p>
            ) : (
              <ol className="space-y-3">
                {actionPlan.map((step, idx) => (
                  <li
                    key={idx}
                    className="flex items-start gap-3 text-sm text-[#14221A]"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#14532D] text-xs font-bold text-white">
                      {idx + 1}
                    </span>
                    <span className="pt-0.5 leading-relaxed">{step}</span>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        {/* 4. Documents Card */}
        <section className="rounded-xl border border-[#E5DFD3] bg-white p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-lg font-semibold text-[#14221A]">
                Documents{" "}
                <span className="text-sm font-normal text-[#4B5B52]">
                  / दस्तावेज़
                </span>
              </h2>
              <p className="text-xs text-[#4B5B52]">
                Family member upload (production: via WhatsApp)
              </p>
            </div>

            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleDocumentUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadLoading}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#14532D] bg-[#ECFDF5] px-4 py-2.5 text-sm font-semibold text-[#14532D] transition hover:bg-emerald-100 disabled:opacity-60"
              >
                <Upload className="h-4 w-4" />
                {uploadLoading
                  ? "Checking with Gemini..."
                  : "Upload document / दस्तावेज़ अपलोड करें"}
              </button>
            </div>
          </div>

          {uploadMessage && (
            <p className="mb-3 rounded-lg border border-[#E5DFD3] bg-[#FAF8F3] px-3.5 py-2.5 text-xs text-[#14221A] sm:text-sm">
              {uploadMessage}
            </p>
          )}

          {documents.length === 0 ? (
            <div className="flex items-center gap-3 rounded-lg border border-dashed border-[#E5DFD3] bg-[#FAF8F3] p-4 text-sm text-[#4B5B52]">
              <FileText className="h-5 w-5 shrink-0 text-slate-400" />
              <span>
                No bank passbook uploaded yet. Upload a passbook photo above to
                run Gemini extraction and name-mismatch verification.
              </span>
            </div>
          ) : (
            <div className="space-y-4">
              {documents.map((doc) => (
                <div
                  key={doc.id}
                  className="rounded-lg border border-[#E5DFD3] p-4"
                >
                  {doc.mismatch && (
                    <div className="mb-3 flex items-start gap-2.5 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-amber-950">
                      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                      <div>
                        <p className="text-sm font-bold">
                          ⚠ MISMATCH DETECTED / नाम में अंतर
                        </p>
                        <p className="text-sm">
                          {doc.mismatch_detail ||
                            "Name on bank passbook does not match Aadhaar name."}
                        </p>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-col gap-4 sm:flex-row">
                    {doc.image_url && (
                      <img
                        src={doc.image_url}
                        alt="Uploaded bank passbook"
                        className="h-36 w-full shrink-0 rounded-lg border border-[#E5DFD3] object-cover sm:h-32 sm:w-44"
                      />
                    )}
                    <dl className="grid flex-1 grid-cols-2 gap-x-4 gap-y-2 text-sm">
                      <div>
                        <dt className="text-xs text-[#4B5B52]">
                          Account Holder Name
                        </dt>
                        <dd className="font-semibold text-[#14221A]">
                          {doc.extracted?.name || "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-[#4B5B52]">Bank</dt>
                        <dd className="font-medium text-[#14221A]">
                          {doc.extracted?.bank_name || "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-[#4B5B52]">IFSC</dt>
                        <dd className="font-mono text-[#14221A]">
                          {doc.extracted?.ifsc || "—"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-[#4B5B52]">
                          Account (Last 4)
                        </dt>
                        <dd className="font-mono text-[#14221A]">
                          {doc.extracted?.account_last4
                            ? `•••• ${doc.extracted.account_last4}`
                            : "—"}
                        </dd>
                      </div>
                    </dl>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 5. Follow-up Call Section */}
        <section className="rounded-xl border border-[#E5DFD3] bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[#14221A]">
                Follow-up Call{" "}
                <span className="text-sm font-normal text-[#4B5B52]">
                  / दोबारा कॉल
                </span>
              </h2>
              <p className="text-xs text-[#4B5B52] sm:text-sm">
                Simulate 7 days later to hear India Agent call back and check
                progress.
              </p>
            </div>
            <button
              type="button"
              onClick={handleFollowupClick}
              disabled={followupLoading}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#14532D] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0F3D21] disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
            >
              <PhoneCall className="h-4 w-4" />
              {followupLoading
                ? `Calling ${(caseData.farmer_name || "farmer").split(" ")[0]}'s phone…`
                : "Simulate 7 days later → follow-up call"}
            </button>
          </div>
          {followupMessage && (
            <p className="mt-3 text-sm text-[#4B5B52]">{followupMessage}</p>
          )}
        </section>

        {/* 6. Live Timeline Last */}
        <section className="rounded-xl border border-[#E5DFD3] bg-white p-5">
          <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
            <h2 className="text-lg font-semibold text-[#14221A]">
              What&apos;s happened so far{" "}
              <span className="text-sm font-normal text-[#4B5B52]">
                / अब तक क्या हुआ
              </span>
            </h2>
            <span className="text-xs font-medium text-[#4B5B52]">
              {events.length} {events.length === 1 ? "event" : "events"}
            </span>
          </div>

          {events.length === 0 ? (
            <div className="py-6 text-center text-sm text-[#4B5B52]">
              Waiting for call or document activity...
            </div>
          ) : (
            <ol className="space-y-4">
              {events.map((ev) => {
                const meta = EVENT_TYPE_META[ev.type] ?? EVENT_TYPE_META.note;
                return (
                  <li
                    key={ev.id}
                    className="relative flex gap-3 border-l-2 border-[#E5DFD3] pl-4"
                  >
                    <span
                      className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${meta.dotClass}`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[#14221A]">
                          {meta.label}{" "}
                          <span className="font-normal text-[#4B5B52]">
                            ({meta.hindi})
                          </span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs text-slate-400">
                          <Clock className="h-3 w-3" />
                          {formatTime(ev.created_at)}
                        </span>
                      </div>
                      <p className="mt-1 text-sm leading-relaxed text-[#4B5B52]">
                        {ev.text}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {/* Footer + 7. Subtle Reset Demo Button */}
        <footer className="border-t border-[#E5DFD3] pt-6 text-center text-xs text-[#4B5B52]">
          <p>
            A hackathon project for Scaler x Wispr Flow: India Runs on Voice. ·
            Production: DLT-registered SMS · Official WhatsApp Business · Not
            affiliated with any government body.
          </p>

          {caseData.id === "demo" && (
            <div className="mt-4">
              <button
                type="button"
                onClick={handleResetDemo}
                disabled={resetLoading}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#E5DFD3] bg-white px-3.5 py-2 text-xs font-medium text-[#4B5B52] transition hover:border-slate-400 hover:text-[#14221A] disabled:opacity-50"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {resetLoading ? "Resetting demo..." : "Reset demo"}
              </button>
            </div>
          )}
        </footer>
      </main>
    </div>
  );
}
