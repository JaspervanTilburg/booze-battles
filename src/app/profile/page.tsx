import { Suspense } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { LocationSettings } from "@/components/location-settings";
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
  const supabase = await supabaseServer();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");
  const [profile, sharing] = await Promise.all([
    supabase.rpc("my_profile").maybeSingle(),
    supabase.from("profiles").select("share_location").eq("id", auth.user.id).single(),
  ]);
  const error = profile.error ?? sharing.error;
  if (error) {
    console.error("profile query failed", error);
    return <ErrorText>Could not load your profile.</ErrorText>;
  }
  return (
    <div className="space-y-6">
      <ProfileForm action={saveProfile} defaults={(profile.data ?? {}) as ProfileDefaults} submitLabel="Save" />
      <LocationSettings shared={sharing.data!.share_location} />
    </div>
  );
}
