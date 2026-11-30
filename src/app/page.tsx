import ShowcaseHome from "@/components/ShowcaseHome";
import { getSupabaseServerRead, isSupabaseConfigured } from "@/lib/supabase";
import type { CaseRecord } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const configured = isSupabaseConfigured();
  let cases: CaseRecord[] = [];
  let loadError: string | null = null;

  if (configured) {
    const supabase = getSupabaseServerRead();
    const { data, error } = await supabase
      .from("cases")
      .select("*")
      .order("is_sample", { ascending: true })
      .order("created_at", { ascending: false });

    if (error) {
      console.error(
        "[Dashboard] Supabase error:",
        error,
        (error as { cause?: unknown }).cause
      );
      loadError = error.message;
    } else {
      cases = (data as CaseRecord[]) ?? [];
    }
  }

  const rawNumber = process.env.BOLNA_FROM_NUMBER || "+917965861655";
  const helplineDisplay =
    rawNumber === "+917965861655" ? "+91 79658 61655" : rawNumber;

  return (
    <ShowcaseHome
      cases={cases}
      configured={configured}
      loadError={loadError}
      helplineDisplay={helplineDisplay}
    />
  );
}
