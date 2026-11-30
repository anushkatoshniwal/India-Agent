import Link from "next/link";
import { notFound } from "next/navigation";
import LiveCaseView from "@/components/LiveCaseView";
import { withSignedDocumentUrls } from "@/lib/storage";
import { getSupabaseServerRead, isSupabaseConfigured } from "@/lib/supabase";
import type { CaseRecord, DocumentRecord, EventRecord } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function CasePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  if (!isSupabaseConfigured()) {
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-6">
          <h1 className="text-xl font-bold text-slate-900">
            Supabase not configured yet
          </h1>
          <p className="mt-2 text-sm text-slate-700">
            Add <code>NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
            <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> (or{" "}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>) to{" "}
            <code>.env.local</code> and run <code>supabase/setup.sql</code>.
          </p>
          <Link
            href="/"
            className="mt-4 inline-block text-sm font-semibold text-green-900 underline"
          >
            Back to dashboard
          </Link>
        </div>
      </main>
    );
  }

  const supabase = getSupabaseServerRead();

  const { data: caseData, error: caseError } = await supabase
    .from("cases")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (caseError) {
    console.error("[CasePage] Supabase error:", caseError, (caseError as { cause?: unknown }).cause);
    return (
      <main className="mx-auto max-w-2xl px-6 py-16">
        <div className="rounded-xl border border-red-200 bg-red-50 p-6">
          <h1 className="text-lg font-bold text-red-900">
            Could not load case
          </h1>
          <p className="mt-1 text-sm text-red-800">{caseError.message}</p>
        </div>
      </main>
    );
  }

  if (!caseData) {
    notFound();
  }

  const [{ data: eventsData }, { data: docsData }] = await Promise.all([
    supabase
      .from("events")
      .select("*")
      .eq("case_id", id)
      .order("created_at", { ascending: true }),
    supabase
      .from("documents")
      .select("*")
      .eq("case_id", id)
      .order("created_at", { ascending: false }),
  ]);

  const signedDocs = await withSignedDocumentUrls(
    (docsData as DocumentRecord[]) ?? []
  );

  return (
    <LiveCaseView
      initialCase={caseData as CaseRecord}
      initialEvents={(eventsData as EventRecord[]) ?? []}
      initialDocuments={signedDocs}
    />
  );
}
