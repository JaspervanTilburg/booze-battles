import { Suspense } from "react";
import { connection } from "next/server";
import { ProfileForm } from "@/components/profile-form";
import { button, ErrorText, Loading, PageTitle } from "@/components/ui";
import type { ProfileDefaults } from "@/lib/profile";
import { supabaseServer } from "@/lib/supabase/server";
import { saveProfile, signOut } from "./actions";

export default function ProfilePage() {
  return (
    <div className="space-y-6">
      <PageTitle>Your profile</PageTitle>
      <Suspense fallback={<Loading />}>
        <Profile />
      </Suspense>
      <form action={signOut}>
        <button className={`w-full ${button.secondary}`}>Sign out</button>
      </form>
    </div>
  );
}

async function Profile() {
  await connection();
  const { data, error } = await (await supabaseServer()).rpc("my_profile").maybeSingle();
  if (error) {
    console.error("profile query failed", error);
    return <ErrorText>Could not load your profile.</ErrorText>;
  }
  return <ProfileForm action={saveProfile} defaults={(data ?? {}) as ProfileDefaults} submitLabel="Save" />;
}
