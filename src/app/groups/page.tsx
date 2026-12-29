import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { CreateGroupForm } from "@/components/create-group-form";
import { getMyGroups } from "@/lib/groups";
import { supabaseServer } from "@/lib/supabase/server";
import { selectGroup } from "./actions";

export default function GroupsPage() {
  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-black">👥 Your groups</h1>
        <Link href="/profile" className="rounded-xl bg-white/10 px-4 py-2 text-sm">Your profile</Link>
      </div>
      <Suspense fallback={<p className="pt-16 text-center text-white/50">Loading…</p>}>
        <Groups />
      </Suspense>
    </div>
  );
}

async function Groups() {
  await connection();
  const supabase = await supabaseServer();
  const [{ groups, active, error }, { data }] = await Promise.all([
    getMyGroups(), supabase.rpc("my_profile").maybeSingle(),
  ]);
  const profile = data as { onboarded: boolean; can_create_groups: boolean } | null;
  if (error) {
    console.error("groups query failed", error);
    return <p className="text-red-400">Could not load your groups.</p>;
  }

  return (
    <>
      {profile && !profile.onboarded && (
        <Link href="/profile" className="block rounded-2xl bg-amber-500/15 p-4 text-sm text-amber-300">
          Finish your profile: add your age and drinking level →
        </Link>
      )}
      <ul className="space-y-2">
        {groups.map((g) => (
          <li key={g.id} className="flex items-center gap-2 rounded-2xl bg-white/5 p-2">
            <form action={selectGroup.bind(null, g.id)} className="flex-1">
              <button className="w-full rounded-xl p-2 text-left font-semibold">
                {g.name}
                {g.id === active?.id && <span className="ml-2 text-xs font-normal text-amber-400">Active</span>}
              </button>
            </form>
            {g.role === "admin" && (
              <Link href={`/groups/${g.id}/members`} className="rounded-xl bg-white/10 px-4 py-2 text-sm">Manage</Link>
            )}
          </li>
        ))}
        {!groups.length && <p className="text-white/60">You&apos;re not in a group yet. Ask a group admin to invite you by email.</p>}
      </ul>
      {profile?.can_create_groups && <CreateGroupForm />}
    </>
  );
}
