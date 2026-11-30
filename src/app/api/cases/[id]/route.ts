import { NextResponse } from "next/server";
import { withSignedDocumentUrls } from "@/lib/storage";
import { getSupabaseServerRead } from "@/lib/supabase";
import type { DocumentRecord } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const supabase = getSupabaseServerRead();

    const { data: caseData, error: caseError } = await supabase
      .from("cases")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (caseError) {
      return NextResponse.json({ error: caseError.message }, { status: 500 });
    }
    if (!caseData) {
      return NextResponse.json({ error: "Case not found" }, { status: 404 });
    }

    const [{ data: eventsData, error: eventsError }, { data: docsData, error: docsError }] =
      await Promise.all([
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

    if (eventsError || docsError) {
      return NextResponse.json(
        { error: eventsError?.message || docsError?.message },
        { status: 500 }
      );
    }

    const signedDocs = await withSignedDocumentUrls(
      (docsData as DocumentRecord[]) ?? []
    );

    return NextResponse.json(
      {
        caseData,
        events: eventsData ?? [],
        documents: signedDocs,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch case";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
