import { NextResponse } from "next/server";
import { z } from "zod";
import { judgeDrink, type ImageType } from "@/lib/ai/analyze";
import { Judgement, MAX_REPLY_LENGTH } from "@/lib/ai/judgement";
import { supabaseAdmin, supabaseServer } from "@/lib/supabase/server";

const MAX_BYTES = 4 * 1024 * 1024;
const TYPES: readonly string[] = ["image/jpeg", "image/png", "image/webp"] satisfies ImageType[];

const Reply = z.object({ first: Judgement, message: z.string().trim().min(1).max(MAX_REPLY_LENGTH) });
const SavedChat = z.object({ judgements: z.array(z.object({ comment: z.string().max(600) })) });

const fail = (error: string, status: number) => NextResponse.json({ error }, { status });

function parseReply(value: FormDataEntryValue | null) {
  try {
    return Reply.safeParse(JSON.parse(String(value)));
  } catch {
    return { success: false as const };
  }
}

/** Judges a photo (`image`), or answers the user's one message about it (`image` and `reply`). */
export async function POST(req: Request) {
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return fail("Je bent niet ingelogd", 401);

  // Per-user daily rate limit protects the AI budget
  const admin = supabaseAdmin();
  const limit = Number(process.env.AI_DAILY_LIMIT ?? 40);
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { count } = await admin
    .from("ai_usage").select("id", { count: "exact", head: true })
    .eq("user_id", auth.user.id).gte("created_at", since);
  if ((count ?? 0) >= limit) return fail("Jappie is er klaar mee voor vandaag. Probeer het morgen weer", 429);

  const form = await req.formData();
  const file = form.get("image");
  if (!(file instanceof File) || !TYPES.includes(file.type) || file.size > MAX_BYTES) {
    return fail("Stuur een JPEG, PNG of WebP van maximaal 4 MB", 400);
  }
  const reply = form.has("reply") ? parseReply(form.get("reply")) : null;
  if (reply && !reply.success) return fail(`Stuur een berichtje van maximaal ${MAX_REPLY_LENGTH} tekens`, 400);

  await admin.from("ai_usage").insert({ user_id: auth.user.id });
  const [profile, drinks] = await Promise.all([
    supabase.from("profiles").select("display_name").eq("id", auth.user.id).single(),
    supabase.from("drinks").select("taken_at, ai_raw").eq("user_id", auth.user.id)
      .order("taken_at", { ascending: false }).limit(20),
  ]);
  const recent = drinks.data ?? [];
  const tonight = Date.now() - 12 * 3600 * 1000;

  try {
    const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");
    const result = await judgeDrink(
      { base64, type: file.type as ImageType },
      {
        name: profile.data?.display_name ?? "onbekend",
        drinksTonight: recent.filter((d) => new Date(d.taken_at).getTime() >= tonight).length,
        recentComments: recent.slice(0, 5).flatMap((d) => {
          const chat = SavedChat.safeParse(d.ai_raw);
          return chat.success ? chat.data.judgements.map((j) => j.comment) : [];
        }),
      },
      reply?.data,
    );
    return NextResponse.json(result);
  } catch (e) {
    console.error("analyze failed", e);
    return fail("Jappie reageert even niet. Probeer het nog eens", 502);
  }
}
