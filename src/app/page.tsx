import { Suspense } from "react";
import { connection } from "next/server";
import Link from "next/link";
import { Leaderboard } from "@/components/leaderboard";
import { getMyGroups } from "@/lib/groups";
import type { LeaderboardRow } from "@/lib/leaderboard";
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
  const { data: rows, error: boardError } = await (await supabaseServer())
    .from("leaderboard").select("*").eq("group_id", active.id);
  if (boardError) {
    console.error("leaderboard query failed", boardError);
    return <p className="pt-16 text-center text-red-400">Could not load the leaderboard: {boardError.message}</p>;
  }

  return (
    <div>
      <h1 className="text-2xl font-black">🏆 {active.name}</h1>
      <Leaderboard rows={rows as LeaderboardRow[]} />
    </div>
  );
}
