import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { InviteForm, InvitationRow, MemberRow, type Member, type PendingInvitation } from "@/components/member-admin";
import { getMyGroups } from "@/lib/groups";
import { supabaseServer } from "@/lib/supabase/server";

export default function MembersPage({ params }: PageProps<"/groups/[id]/members">) {
  return (
    <div className="space-y-6">
      <Link href="/groups" className="text-sm text-white/60">← Groups</Link>
      <Suspense fallback={<p className="pt-16 text-center text-white/50">Loading…</p>}>
        <Members params={params} />
      </Suspense>
    </div>
  );
}

async function Members({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const { groups } = await getMyGroups();
  const group = groups.find((g) => g.id === id);
  if (group?.role !== "admin") notFound();

  const supabase = await supabaseServer();
  const [members, invitations] = await Promise.all([
    supabase.rpc("list_group_members", { gid: id }),
    supabase.rpc("list_group_invitations", { gid: id }),
  ]);
  const error = members.error ?? invitations.error;
  if (error) {
    console.error("member list failed", error);
    return <p className="text-red-400">Could not load the members.</p>;
  }
  const pending = invitations.data as PendingInvitation[];

  return (
    <>
      <h1 className="text-2xl font-black">{group.name}</h1>
      <InviteForm groupId={id} />
      {pending.length > 0 && (
        <section>
          <h2 className="mb-2 text-sm font-semibold text-white/60">Pending invitations</h2>
          <ul className="space-y-2">{pending.map((i) => <InvitationRow key={i.id} groupId={id} invitation={i} />)}</ul>
        </section>
      )}
      <section>
        <h2 className="mb-2 text-sm font-semibold text-white/60">Members</h2>
        <ul className="space-y-2">
          {(members.data as Member[]).map((m) => <MemberRow key={m.user_id} groupId={id} member={m} />)}
        </ul>
      </section>
    </>
  );
}
