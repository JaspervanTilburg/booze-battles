"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { dbError, type ActionState } from "@/lib/action-state";
import { rememberActiveGroup } from "@/lib/groups";
import { supabaseServer } from "@/lib/supabase/server";

// The database only lets accounts with can_create_groups through.
export async function createGroup(_: ActionState, form: FormData): Promise<ActionState> {
  const { data, error } = await (await supabaseServer())
    .rpc("create_group", { group_name: String(form.get("name") ?? "") });
  if (error) return dbError("create group", error);
  await rememberActiveGroup(data as string);
  redirect(`/groups/${data}/members`);
}

// Only a display preference: getMyGroups ignores groups the user is not in.
export async function selectGroup(groupId: string) {
  await rememberActiveGroup(z.uuid().parse(groupId));
  redirect("/");
}
