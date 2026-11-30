import { NextResponse } from "next/server";
import { getSupabaseAdmin } from "@/lib/supabase";

export const dynamic = "force-dynamic";

/**
 * Resets the `/case/demo` case to a clean starting state without touching sample cases.
 */
export async function POST(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  if (id !== "demo") {
    return NextResponse.json(
      { error: "Only the demo case can be reset." },
      { status: 400 }
    );
  }

  try {
    const admin = getSupabaseAdmin();

    // Clean up any uploaded storage files for demo
    const { data: docs } = await admin
      .from("documents")
      .select("image_url")
      .eq("case_id", "demo");

    const paths = (docs ?? [])
      .map((d) => d.image_url as string | null)
      .filter((p): p is string => Boolean(p && !p.startsWith("http")));

    if (paths.length > 0) {
      await admin.storage.from("documents").remove(paths);
    }

    await Promise.all([
      admin.from("events").delete().eq("case_id", "demo"),
      admin.from("documents").delete().eq("case_id", "demo"),
    ]);

    const { data: existing } = await admin
      .from("cases")
      .select("farmer_name, farmer_phone, family_whatsapp, village, district, state, language")
      .eq("id", "demo")
      .maybeSingle();

    const demoPhone = process.env.DEMO_PHONE || "";

    const { error: updateError } = await admin
      .from("cases")
      .update({
        farmer_name: "Ramesh Patil",
        farmer_phone: demoPhone || existing?.farmer_phone || "",
        family_whatsapp: demoPhone || existing?.family_whatsapp || "",
        village: "Wadgaon",
        district: "Pune",
        state: "Maharashtra",
        language: "marathi",
        status_message_reported: null,
        mobile_linked_to_aadhaar: null,
        likely_causes: [],
        action_plan: [],
        status: "new",
        issue_summary: "PM-KISAN ₹2,000 installment not received",
      })
      .eq("id", "demo");

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to reset demo case.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
