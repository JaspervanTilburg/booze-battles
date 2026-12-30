import { NextResponse } from "next/server";
import { z } from "zod";
import { CATEGORIES } from "@/lib/categories";
import { supabaseServer } from "@/lib/supabase/server";

const Body = z.object({
  group_id: z.string().uuid(),
  image_path: z.string().optional(),
  image_hash: z.string().optional(),
  name: z.string().min(1).max(100),
  category: z.enum(CATEGORIES),
  volume_ml: z.number().int().min(1).max(5000),
  abv_pct: z.number().min(0).max(100),
  confidence: z.number().min(0).max(1).optional(),
  ai_raw: z.unknown().optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
  location_accuracy_m: z.number().int().min(0).max(2_147_483_647).optional(),
  city: z.string().max(100).nullish(),
  country_code: z.string().regex(/^[A-Z]{2}$/).nullish(),
  place_id: z.uuid().nullish(),
});

// Saves the user-confirmed drink. RLS enforces ownership and group membership.
export async function POST(req: Request) {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const parsed = Body.safeParse(await req.json());
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { lat, lng, ...d } = parsed.data;

  const { data, error } = await supabase
    .from("drinks")
    .insert({
      ...d,
      user_id: auth.user.id,
      location: lat != null && lng != null ? `SRID=4326;POINT(${lng} ${lat})` : null,
    })
    .select("id")
    .single();
  if (error) {
    const dup = error.code === "23505";
    return NextResponse.json({ error: dup ? "This photo was already uploaded" : error.message }, { status: dup ? 409 : 400 });
  }
  return NextResponse.json({ id: data.id });
}
