import { Suspense } from "react";
import { Map as MapIcon } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Leaderboard } from "@/components/leaderboard";
import { OutNow, type OutRow } from "@/components/out-now";
import { button, EmptyState, ErrorText, Loading, PageTitle } from "@/components/ui";
import { getMyGroups } from "@/lib/groups";
import type { LeaderboardRow } from "@/lib/leaderboard";
import { supabaseServer } from "@/lib/supabase/server";

export default function Home() {
  return (
    <Suspense fallback={<Loading />}>
      <Board />
    </Suspense>
  );
}

async function Board() {
  await connection(); // opt into request-time rendering before Supabase reads Date.now()
  const { active, error } = await getMyGroups();
  if (error) {
    console.error("membership query failed", error);
    return <ErrorText>Could not load your groups: {error.message}</ErrorText>;
  }
  if (!active) {
    return (
      <EmptyState title="No group yet" action={{ href: "/groups", label: "Your groups" }}>
        You join a group through an email invitation from one of its admins.
      </EmptyState>
    );
  }
  const supabase = await supabaseServer();
  const [{ data: rows, error: boardError }, out] = await Promise.all([
    supabase.from("leaderboard").select("*").eq("group_id", active.id),
    supabase.rpc("group_out_now", { gid: active.id }),
  ]);
  if (out.error) console.error("out now query failed", out.error); // the leaderboard still works
  if (boardError) {
    console.error("leaderboard query failed", boardError);
    return <ErrorText>Could not load the leaderboard: {boardError.message}</ErrorText>;
  }

  return (
    <div>
      <PageTitle action={<Link href="/map" className={`shrink-0 ${button.small}`}><MapIcon aria-hidden size={18} />Map</Link>}>
        {active.name}
      </PageTitle>
      <OutNow rows={(out.data ?? []) as OutRow[]} />
      <Leaderboard rows={rows as LeaderboardRow[]} />
    </div>
  );
}
