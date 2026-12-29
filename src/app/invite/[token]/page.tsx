import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { ProfileForm } from "@/components/profile-form";
import { signOut } from "@/app/profile/actions";
import { findInvitation } from "@/lib/invitations";
import type { ProfileDefaults } from "@/lib/profile";
import { supabaseServer } from "@/lib/supabase/server";
import { acceptInvitation } from "./actions";

// The URL holds a secret token: keep it out of Referer headers and search engines.
export const metadata: Metadata = { title: "Join BoozeBattle", referrer: "no-referrer", robots: { index: false } };

export default function InvitePage({ params }: PageProps<"/invite/[token]">) {
  return (
    <div className="pt-8 text-center">
      <Suspense fallback={<p className="pt-16 text-white/50">Loading…</p>}>
        <Invite params={params} />
      </Suspense>
    </div>
  );
}

function Message({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <h1 className="text-2xl font-black">{title}</h1>
      <div className="mt-3 space-y-6 text-white/60">{children}</div>
    </>
  );
}

const button = "inline-block rounded-xl bg-amber-500 px-6 py-3 font-bold text-black";

async function Invite({ params }: { params: Promise<{ token: string }> }) {
  await connection();
  const { token } = await params;
  const invite = await findInvitation(token);

  if (!invite) {
    return <Message title="Invitation not found">It may have been withdrawn or replaced by a newer email.</Message>;
  }
  if (invite.status === "accepted") {
    return (
      <Message title="Already used">
        <p>This invitation has been accepted.</p>
        <Link href="/" className={button}>Open BoozeBattle</Link>
      </Message>
    );
  }
  if (invite.status === "expired") {
    return <Message title="Invitation expired">Ask a group admin to send you a new one.</Message>;
  }

  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (auth.user && auth.user.email?.toLowerCase() !== invite.email) {
    return (
      <Message title="Different account">
        <p>This invitation is for {invite.email}, but you are signed in as {auth.user.email}. Sign out, then open the link again.</p>
        <form action={signOut}><button className={button}>Sign out</button></form>
      </Message>
    );
  }
  if (!auth.user && invite.has_account) {
    return (
      <Message title={`Join ${invite.group_name}`}>
        <p>You already have an account for {invite.email}. Sign in to accept.</p>
        <Link href={`/login?next=/invite/${token}`} className={button}>Sign in</Link>
      </Message>
    );
  }

  let defaults: ProfileDefaults = {};
  if (auth.user) {
    const { data } = await supabase.rpc("my_profile").maybeSingle();
    defaults = (data ?? {}) as ProfileDefaults;
  }
  return (
    <>
      <h1 className="text-2xl font-black">🍻 Join {invite.group_name}</h1>
      <p className="mb-8 mt-2 text-white/60">Tell the group who you are. You&apos;re joining as {invite.email}.</p>
      <ProfileForm action={acceptInvitation.bind(null, token)} defaults={defaults} submitLabel="Join the battle" />
    </>
  );
}
