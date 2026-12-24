import { NextResponse } from "next/server";
import { analyzeDrink } from "@/lib/ai/analyze";
import { supabaseAdmin, supabaseServer } from "@/lib/supabase/server";

const MAX_BYTES = 4 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export async function POST(req: Request) {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  // Per-user daily rate limit protects the AI budget
  const admin = supabaseAdmin();
  const limit = Number(process.env.AI_DAILY_LIMIT ?? 20);
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await admin
    .from("ai_usage").select("id", { count: "exact", head: true })
    .eq("user_id", auth.user.id).gte("created_at", since);
  if ((count ?? 0) >= limit) {
    return NextResponse.json({ error: "Daily analysis limit reached" }, { status: 429 });
  }

  const form = await req.formData();
  const file = form.get("image");
  if (!(file instanceof File) || !TYPES.includes(file.type as (typeof TYPES)[number]) || file.size > MAX_BYTES) {
    return NextResponse.json({ error: "Send a JPEG/PNG/WebP image under 4 MB" }, { status: 400 });
  }

  await admin.from("ai_usage").insert({ user_id: auth.user.id });
  try {
    const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");
    const { result, model } = await analyzeDrink(base64, file.type as (typeof TYPES)[number]);
    return NextResponse.json({ analysis: result, model });
  } catch (e) {
    console.error("analyze failed", e);
    return NextResponse.json({ error: "Analysis failed, try again" }, { status: 502 });
  }
}
