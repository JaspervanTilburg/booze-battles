"use client";
import { useState } from "react";
import { Logo } from "@/components/logo";
import { button, field } from "@/components/ui";
import { supabaseBrowser } from "@/lib/supabase/client";

export default function Login() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    // Survives the round trip through the inbox; the callback only accepts invitation paths.
    const next = new URLSearchParams(location.search).get("next");
    if (next) document.cookie = `login_next=${encodeURIComponent(next)}; path=/auth; max-age=3600; samesite=lax`;
    const { error } = await supabaseBrowser().auth.signInWithOtp({
      email,
      options: { emailRedirectTo: `${location.origin}/auth/callback`, shouldCreateUser: false },
    });
    if (error?.code === "otp_disabled") setErr("No account for this email. Ask a group admin for an invitation.");
    else if (error) setErr(error.message);
    else setSent(true);
  }

  return (
    <div className="pt-24 text-center">
      <div className="mb-6 flex justify-center"><Logo size={112} /></div>
      <h1 className="text-4xl font-bold">BoozeBattles</h1>
      <p className="mt-2 text-muted">Sign in with a magic link</p>
      {sent ? (
        <p role="status" className="mt-8">Check your inbox for the login link.</p>
      ) : (
        <form onSubmit={submit} className="mt-8 space-y-3">
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com" aria-label="Email address" autoComplete="email"
            className={field} />
          <button className={`w-full ${button.primary}`}>Send link</button>
          {err && <p role="alert" className="text-sm text-danger">{err}</p>}
        </form>
      )}
    </div>
  );
}
