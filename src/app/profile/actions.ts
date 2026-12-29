"use server";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { dbError, type ActionState } from "@/lib/action-state";
import { ProfileInput } from "@/lib/profile";
import { supabaseServer } from "@/lib/supabase/server";

export async function saveProfile(_: ActionState, form: FormData): Promise<ActionState> {
  const parsed = ProfileInput.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const p = parsed.data;
  const { error } = await (await supabaseServer()).rpc("save_my_profile", {
    new_name: p.display_name, dob: p.date_of_birth, new_level: p.drinking_level,
  });
  if (error) return dbError("save profile", error);
  refresh();
  return { ok: "Saved" };
}

export async function signOut() {
  await (await supabaseServer()).auth.signOut({ scope: "local" });
  redirect("/login");
}
