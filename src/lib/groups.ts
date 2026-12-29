import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { supabaseServer } from "@/lib/supabase/server";

export const ACTIVE_GROUP_COOKIE = "active_group";
export type MyGroup = { id: string; name: string; role: "admin" | "member" };

/** The signed-in user's groups, and the one they are currently looking at. */
export const getMyGroups = cache(async () => {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return { groups: [] as MyGroup[], active: null, error: null };

  const { data, error } = await supabase
    .from("group_members").select("role, groups(id, name)")
    .eq("user_id", auth.user.id) // RLS also exposes groupmates' memberships
    .order("joined_at");
  if (error) return { groups: [] as MyGroup[], active: null, error };

  const rows = data as unknown as { role: MyGroup["role"]; groups: { id: string; name: string } }[];
  const groups = rows.map((r) => ({ ...r.groups, role: r.role }));
  const picked = (await cookies()).get(ACTIVE_GROUP_COOKIE)?.value;
  return { groups, active: groups.find((g) => g.id === picked) ?? groups[0] ?? null, error: null };
});

export async function rememberActiveGroup(id: string) {
  (await cookies()).set(ACTIVE_GROUP_COOKIE, id, {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365,
  });
}
