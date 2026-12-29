import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { getMyGroups } from "@/lib/groups";
import { supabaseServer } from "@/lib/supabase/server";

export default function Home() {
  return (
    <Suspense fallback={<p className="pt-16 text-center text-white/50">Loading…</p>}>
      <Board />
    </Suspense>
  );
}

async function Board() {
  await connection(); // opt into request-time rendering before Supabase reads Date.now()
  const { active, error } = await getMyGroups();
  if (error) {
    console.error("membership query failed", error);
    return <p className="pt-16 text-center text-red-400">Could not load your groups: {error.message}</p>;
  }
  if (!active) {
    return (
      <div className="pt-16 text-center">
        <h1 className="text-2xl font-bold">No group yet</h1>
        <p className="mt-2 text-white/60">You join a group through an email invitation from one of its admins.</p>
        <Link href="/groups" className="mt-6 inline-block rounded-xl bg-amber-500 px-6 py-3 font-bold text-black">
          Your groups
        </Link>
      </div>
    );
  }
  const { data: rows } = await (await supabaseServer())
    .from("leaderboard").select("*").eq("group_id", active.id).order("rank");

  return (
    <div>
      <h1 className="text-2xl font-black">🏆 {active.name}</h1>
      <ol className="mt-4 space-y-2">
        {rows?.map((r) => (
          <li key={r.user_id} className="flex items-center gap-3 rounded-2xl bg-white/5 p-4">
            <span className="w-8 text-2xl font-black text-amber-400">{r.rank}</span>
            <div className="flex-1">
              <div className="font-semibold">{r.display_name}</div>
              <div className="text-xs text-white/50">
                {r.drink_count} drinks · {(r.total_ml / 1000).toFixed(1)} L
              </div>
            </div>
            <div className="text-right">
              <div className="font-bold">{Math.round(r.total_alcohol_g / 10)}</div>
              <div className="text-[10px] uppercase text-white/40">std drinks</div>
            </div>
          </li>
        ))}
        {!rows?.length && <p className="text-white/50">No drinks yet. Be the first!</p>}
      </ol>
    </div>
  );
}
