import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { supabaseAdmin } from "@/lib/supabase/server";

export const newInviteToken = () => randomBytes(32).toString("base64url");
export const hashInviteToken = (token: string) => createHash("sha256").update(token).digest("hex");

export type Invitation = {
  email: string;
  group_name: string;
  status: "valid" | "expired" | "accepted";
  has_account: boolean;
};

export async function findInvitation(token: string): Promise<Invitation | null> {
  const { data, error } = await supabaseAdmin()
    .rpc("get_invitation", { invite_token_hash: hashInviteToken(token) }).maybeSingle();
  if (error) throw new Error(`Could not load invitation: ${error.message}`);
  return data as Invitation | null;
}
