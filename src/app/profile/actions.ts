"use server";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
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

export async function setShareLocation(share: boolean): Promise<ActionState> {
  const share_location = z.boolean().parse(share);
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");
  const { error } = await supabase.from("profiles").update({ share_location }).eq("id", auth.user.id);
  if (error) return dbError("update location sharing", error);
  refresh();
  return { ok: share_location ? "Location sharing is on" : "Location sharing is off" };
}

// The database function only touches the caller's own drinks.
export async function deleteLocationHistory(): Promise<ActionState> {
  const { data, error } = await (await supabaseServer()).rpc("delete_my_location_history");
  if (error) return dbError("delete location history", error);
  return { ok: data ? `Location removed from ${data} ${data === 1 ? "drink" : "drinks"}` : "There were no saved locations" };
}

export async function signOut() {
  await (await supabaseServer()).auth.signOut({ scope: "local" });
  redirect("/login");
}
