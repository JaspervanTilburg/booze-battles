"use server";
import { refresh } from "next/cache";
import { z } from "zod";
import { dbError, type ActionState } from "@/lib/action-state";
import { sendInvitationEmail } from "@/lib/email";
import { hashInviteToken, newInviteToken } from "@/lib/invitations";
import { displayName, drinkingLevel } from "@/lib/profile";
import { supabaseServer } from "@/lib/supabase/server";

// Every database function below checks that the caller is an admin of the group.

const Email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address"));
const MemberInput = z.object({ display_name: displayName, drinking_level: drinkingLevel });

async function call(name: string, args: Record<string, unknown>, ok: string): Promise<ActionState> {
  const { error } = await (await supabaseServer()).rpc(name, args);
  if (error) return dbError(name, error);
  refresh();
  return { ok };
}

/** Also used to resend: inviting a pending address again replaces its link. */
export async function inviteMember(groupId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const email = Email.safeParse(form.get("email"));
  if (!email.success) return { error: email.error.issues[0].message };

  const token = newInviteToken();
  const { data: groupName, error } = await (await supabaseServer()).rpc("create_group_invitation", {
    gid: groupId, invite_email: email.data, invite_token_hash: hashInviteToken(token),
  });
  if (error) return dbError("create invitation", error);
  refresh();
  try {
    await sendInvitationEmail(email.data, groupName as string, token);
  } catch (e) {
    console.error("invitation email failed", e);
    return { error: `The email to ${email.data} could not be sent. Use Resend to try again` };
  }
  return { ok: `Invitation sent to ${email.data}` };
}

export async function revokeInvitation(groupId: string, invitationId: string): Promise<ActionState> {
  return call("revoke_group_invitation", { gid: groupId, invitation: invitationId }, "Invitation withdrawn");
}

export async function updateMember(groupId: string, userId: string, form: FormData): Promise<ActionState> {
  const parsed = MemberInput.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  return call("update_group_member", {
    gid: groupId, member: userId, new_name: parsed.data.display_name, new_level: parsed.data.drinking_level,
  }, "Saved");
}

export async function setMemberRole(groupId: string, userId: string, role: "admin" | "member"): Promise<ActionState> {
  return call("set_group_member_role", { gid: groupId, member: userId, new_role: role }, "Role updated");
}

export async function removeMember(groupId: string, userId: string): Promise<ActionState> {
  return call("remove_group_member", { gid: groupId, member: userId }, "Member removed");
}
