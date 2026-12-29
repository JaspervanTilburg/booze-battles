import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

const INVITE_PATH = /^\/invite\/[\w-]+$/; // the only place a login may return to

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  if (code) await (await supabaseServer()).auth.exchangeCodeForSession(code);

  const next = req.cookies.get("login_next")?.value ?? "";
  // Relative, because in dev req.url says localhost even when a phone connects over the LAN.
  const response = new NextResponse(null, {
    status: 307,
    headers: { Location: INVITE_PATH.test(next) ? next : "/" },
  });
  response.cookies.set("login_next", "", { path: "/auth", maxAge: 0 });
  return response;
}
