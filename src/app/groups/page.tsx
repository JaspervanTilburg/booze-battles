import { Suspense } from "react";
import { ChevronRight, CircleUserRound } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { CreateGroupForm } from "@/components/create-group-form";
import { button, ErrorText, Loading, PageTitle } from "@/components/ui";
import { getMyGroups } from "@/lib/groups";
import { supabaseServer } from "@/lib/supabase/server";
import { selectGroup } from "./actions";

export default function GroupsPage() {
  return (
    <div className="space-y-8">
      <PageTitle
        action={<Link href="/profile" className={button.small}><CircleUserRound aria-hidden size={18} />Profile</Link>}
      >
        Your groups
      </PageTitle>
      <Suspense fallback={<Loading />}>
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
    return <ErrorText>Could not load your groups.</ErrorText>;
  }

  return (
    <>
      {profile && !profile.onboarded && (
        <Link href="/profile" className="flex items-center justify-between gap-3 rounded-3xl bg-accent p-4 text-sm font-semibold text-on-accent">
          Finish your profile: add your age and drinking level
          <ChevronRight aria-hidden size={20} className="shrink-0" />
        </Link>
      )}
      <ul className="space-y-2">
        {groups.map((g) => (
          <li key={g.id} className="flex items-center gap-2 rounded-3xl bg-surface p-2">
            <form action={selectGroup.bind(null, g.id)} className="min-w-0 flex-1">
              <button className="min-h-11 w-full rounded-2xl px-3 py-2 text-left font-semibold break-words">
                {g.name}
                {g.id === active?.id && <span className="ml-2 text-xs font-normal text-accent">Active</span>}
              </button>
            </form>
            {g.role === "admin" && (
              <Link href={`/groups/${g.id}/members`} className={button.small}>Manage</Link>
            )}
          </li>
        ))}
        {!groups.length && <p className="text-muted">You&apos;re not in a group yet. Ask a group admin to invite you by email.</p>}
      </ul>
      {profile?.can_create_groups && <CreateGroupForm />}
    </>
  );
}
