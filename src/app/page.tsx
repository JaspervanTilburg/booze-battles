import { Suspense } from "react";
import { connection } from "next/server";
import { Leaderboard } from "@/components/leaderboard";
import { EmptyState, ErrorText, Loading, PageTitle } from "@/components/ui";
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
  const { data: rows, error: boardError } = await (await supabaseServer())
    .from("leaderboard").select("*").eq("group_id", active.id);
  if (boardError) {
    console.error("leaderboard query failed", boardError);
    return <ErrorText>Could not load the leaderboard: {boardError.message}</ErrorText>;
  }

  return (
    <div>
      <PageTitle>{active.name}</PageTitle>
      <Leaderboard rows={rows as LeaderboardRow[]} />
    </div>
  );
}
