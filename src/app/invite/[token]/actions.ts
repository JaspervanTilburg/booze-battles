"use server";
import { redirect } from "next/navigation";
import { dbError, type ActionState } from "@/lib/action-state";
import { rememberActiveGroup } from "@/lib/groups";
import { findInvitation, hashInviteToken } from "@/lib/invitations";
import { ProfileInput } from "@/lib/profile";
import { supabaseAdmin, supabaseServer } from "@/lib/supabase/server";

// The emailed token proves the visitor owns the invited address, so a new account can be created
// and signed in right away. Existing accounts must already be signed in.
export async function acceptInvitation(token: string, _: ActionState, form: FormData): Promise<ActionState> {
  const parsed = ProfileInput.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const invite = await findInvitation(token);
  if (invite?.status !== "valid") return { error: "This invitation is no longer valid" };

  const supabase = await supabaseServer();
  const admin = supabaseAdmin();
  const { data: auth } = await supabase.auth.getUser();
  let userId = auth.user?.id;

  if (auth.user) {
    if (auth.user.email?.toLowerCase() !== invite.email) return { error: `This invitation is for ${invite.email}` };
  } else {
    if (invite.has_account) return { error: "You already have an account. Reload this page and sign in first" };
    const { data, error } = await admin.auth.admin.createUser({ email: invite.email, email_confirm: true });
    if (error) {
      console.error("create invited user failed", error);
      return { error: "Could not create your account, try again" };
    }
    userId = data.user.id;
  }

  const { data: groupId, error } = await admin.rpc("accept_invitation", {
    invite_token_hash: hashInviteToken(token), uid: userId,
    new_name: parsed.data.display_name, dob: parsed.data.date_of_birth, new_level: parsed.data.drinking_level,
  });
  if (error) return dbError("accept invitation", error);
  await rememberActiveGroup(groupId as string);

  if (!auth.user) {
    // Creates a one-time login token without sending an email, then trades it for a session cookie.
    const link = await admin.auth.admin.generateLink({ type: "magiclink", email: invite.email });
    const signIn = link.error
      ? link
      : await supabase.auth.verifyOtp({ token_hash: link.data.properties.hashed_token, type: "email" });
    if (signIn.error) {
      console.error("sign in after invitation failed", signIn.error);
      redirect("/login"); // they are a member now, a normal login finishes the job
    }
  }
  redirect("/");
}
