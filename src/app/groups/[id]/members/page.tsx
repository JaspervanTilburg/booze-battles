import { Suspense } from "react";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { InviteForm, InvitationRow, MemberRow, type Member, type PendingInvitation } from "@/components/member-admin";
import { ErrorText, Loading, PageTitle, SectionTitle } from "@/components/ui";
import { getMyGroups } from "@/lib/groups";
import { supabaseServer } from "@/lib/supabase/server";

export default function MembersPage({ params }: PageProps<"/groups/[id]/members">) {
  return (
    <div className="space-y-6">
      <Link href="/groups" className="-ml-1 inline-flex min-h-11 items-center gap-1 text-sm text-muted">
        <ChevronLeft aria-hidden size={18} />Groups
      </Link>
      <Suspense fallback={<Loading />}>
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
    return <ErrorText>Could not load the members.</ErrorText>;
  }
  const pending = invitations.data as PendingInvitation[];

  return (
    <>
      <PageTitle>{group.name}</PageTitle>
      <InviteForm groupId={id} />
      {pending.length > 0 && (
        <section>
          <SectionTitle>Pending invitations</SectionTitle>
          <ul className="space-y-2">{pending.map((i) => <InvitationRow key={i.id} groupId={id} invitation={i} />)}</ul>
        </section>
      )}
      <section>
        <SectionTitle>Members</SectionTitle>
        <ul className="space-y-2">
          {(members.data as Member[]).map((m) => <MemberRow key={m.user_id} groupId={id} member={m} />)}
        </ul>
      </section>
    </>
  );
}
