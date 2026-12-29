import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { StatsDashboard } from "@/components/stats/dashboard";
import { supabaseServer } from "@/lib/supabase/server";
import type { DrinkRow } from "@/lib/stats";

const PAGE_SIZE = 1000;

export default function StatsPage() {
  return (
    <div>
      <h1 className="text-2xl font-black">📊 Your stats</h1>
      <Suspense fallback={<p className="pt-16 text-center text-white/50">Loading…</p>}>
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
    return <p className="pt-16 text-center text-red-400">Could not load your stats: {error.message}</p>;
  }
  return <StatsDashboard rows={rows} loadedAt={loadedAt} />;
}

async function loadDrinks() {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  // The API caps rows per response, so keep reading until every drink is loaded.
  const rows: DrinkRow[] = [];
  for (;;) {
    const { data, error, count } = await supabase
      .from("drinks")
      .select("name, category, volume_ml, abv_pct, alcohol_grams, taken_at", { count: "exact" })
      .eq("user_id", auth.user.id) // RLS also exposes groupmates' drinks
      .eq("flagged", false)
      .order("taken_at", { ascending: false })
      .order("id")
      .range(rows.length, rows.length + PAGE_SIZE - 1);
    if (error) return { rows, error, loadedAt: Date.now() };
    rows.push(...(data as DrinkRow[]));
    if (!data.length || rows.length >= (count ?? 0)) return { rows, error: null, loadedAt: Date.now() };
  }
}
