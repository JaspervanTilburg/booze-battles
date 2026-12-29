import { Suspense } from "react";
import { connection } from "next/server";
import { ProfileForm } from "@/components/profile-form";
import type { ProfileDefaults } from "@/lib/profile";
import { supabaseServer } from "@/lib/supabase/server";
import { saveProfile, signOut } from "./actions";

export default function ProfilePage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-black">Your profile</h1>
      <Suspense fallback={<p className="pt-16 text-center text-white/50">Loading…</p>}>
        <Profile />
      </Suspense>
      <form action={signOut}>
        <button className="w-full rounded-xl bg-white/10 py-3 font-semibold">Sign out</button>
      </form>
    </div>
  );
}

async function Profile() {
  await connection();
  const { data, error } = await (await supabaseServer()).rpc("my_profile").maybeSingle();
  if (error) {
    console.error("profile query failed", error);
    return <p className="text-red-400">Could not load your profile.</p>;
  }
  return <ProfileForm action={saveProfile} defaults={(data ?? {}) as ProfileDefaults} submitLabel="Save" />;
}
