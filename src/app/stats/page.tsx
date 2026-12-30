import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { StatsDashboard } from "@/components/stats/dashboard";
import { ErrorText, Loading, PageTitle } from "@/components/ui";
import { supabaseServer } from "@/lib/supabase/server";
import type { DrinkPlace, DrinkRow } from "@/lib/stats";

const PAGE_SIZE = 1000;

export default function StatsPage() {
  return (
    <div className="space-y-4">
      <PageTitle>Your stats</PageTitle>
      <Suspense fallback={<Loading />}>
        <Stats />
      </Suspense>
    </div>
  );
}

async function Stats() {
  await connection(); // opt into request-time rendering before Supabase reads Date.now()
  const { rows, error, loadedAt } = await loadDrinks();
  if (error) {
    console.error("stats query failed", error);
    return <ErrorText>Could not load your stats: {error.message}</ErrorText>;
  }
  return <StatsDashboard rows={rows} loadedAt={loadedAt} />;
}

type Page<T> = PromiseLike<{ data: T[] | null; error: { message: string } | null; count: number | null }>;

/** The API caps rows per response, so keep reading until everything is loaded. */
async function loadAll<T>(page: (from: number, to: number) => Page<T>) {
  const rows: T[] = [];
  for (;;) {
    const { data, error, count } = await page(rows.length, rows.length + PAGE_SIZE - 1);
    if (error) return { rows, error };
    rows.push(...(data ?? []));
    if (!data?.length || rows.length >= (count ?? 0)) return { rows, error: null };
  }
}

async function loadDrinks() {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");
  const userId = auth.user.id;

  const [drinks, places, buddies] = await Promise.all([
    loadAll<Omit<DrinkRow, "place" | "buddies"> & { id: string }>((from, to) => supabase
      .from("drinks")
      .select("id, name, category, volume_ml, abv_pct, alcohol_grams, taken_at", { count: "exact" })
      .eq("user_id", userId) // RLS also exposes groupmates' drinks
      .eq("flagged", false)
      .order("taken_at", { ascending: false })
      .order("id")
      .range(from, to)),
    loadAll<DrinkPlace & { drink_id: string }>((from, to) => supabase
      .rpc("my_drink_places", {}, { count: "exact" })
      .order("drink_id")
      .range(from, to)),
    loadAll<{ drink_id: string; buddy_id: string; display_name: string }>((from, to) => supabase
      .rpc("my_drinking_buddies", {}, { count: "exact" })
      .order("drink_id").order("buddy_id")
      .range(from, to)),
  ]);
  if (places.error) console.error("places query failed", places.error); // the other stats still work

  if (buddies.error) console.error("buddies query failed", buddies.error);

  const placeOf = new Map(places.rows.map((p) => [p.drink_id, p]));
  const buddiesOf = new Map<string, DrinkRow["buddies"]>();
  for (const b of buddies.rows) {
    buddiesOf.set(b.drink_id, [...(buddiesOf.get(b.drink_id) ?? []), { id: b.buddy_id, name: b.display_name }]);
  }
  return {
    rows: drinks.rows.map((d): DrinkRow => ({ ...d, place: placeOf.get(d.id) ?? null, buddies: buddiesOf.get(d.id) ?? [] })),
    error: drinks.error,
    loadedAt: Date.now(),
  };
}
