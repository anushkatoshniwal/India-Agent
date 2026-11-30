import { NextResponse } from "next/server";
import { GEMINI_BUSY_MESSAGE } from "@/lib/gemini";
import { processPassbookImage } from "@/lib/passbook";
import { getSupabaseAdmin } from "@/lib/supabase";
import type { CaseRecord } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please select an image file to upload." },
        { status: 400 }
      );
    }

    const mimeType = file.type || "image/jpeg";
    if (!mimeType.startsWith("image/")) {
      return NextResponse.json(
        { error: "Only image files (PNG, JPG, WebP) are supported." },
        { status: 400 }
      );
    }

    const admin = getSupabaseAdmin();
    const { data: caseData, error: caseError } = await admin
      .from("cases")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (caseError) {
      return NextResponse.json({ error: caseError.message }, { status: 500 });
    }
    if (!caseData) {
      return NextResponse.json({ error: "Case not found." }, { status: 404 });
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const result = await processPassbookImage({
      caseRow: caseData as CaseRecord,
      buffer,
      mimeType,
      sourceLabel: "family upload",
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    console.error("[Case Upload Error]:", err);
    const message =
      err instanceof Error && err.message === GEMINI_BUSY_MESSAGE
        ? GEMINI_BUSY_MESSAGE
        : GEMINI_BUSY_MESSAGE;
    return NextResponse.json({ error: message }, { status: 503 });
  }
}
