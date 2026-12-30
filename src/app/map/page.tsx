import { Suspense } from "react";
import { connection } from "next/server";
import { FriendsMap } from "@/components/map/friends-map";
import { EmptyState, ErrorText, Loading, PageTitle } from "@/components/ui";
import { getMyGroups } from "@/lib/groups";
import type { MapUpload } from "@/lib/map";
import { supabaseServer } from "@/lib/supabase/server";

const PHOTO_LINK_SECONDS = 3600;

export default function MapPage() {
  return (
    <Suspense fallback={<Loading />}>
      <GroupMap />
    </Suspense>
  );
}

async function GroupMap() {
  await connection();
  const { active, error } = await getMyGroups();
  if (error) {
    console.error("groups query failed", error);
    return <ErrorText>Could not load your groups.</ErrorText>;
  }
  if (!active) return <EmptyState title="No group yet" action={{ href: "/groups", label: "Your groups" }} />;

  const supabase = await supabaseServer();
  const { data, error: mapError } = await supabase.rpc("group_map", { gid: active.id });
  if (mapError) {
    console.error("map query failed", mapError);
    return <ErrorText>Could not load the map. Try again later.</ErrorText>;
  }
  const rows = data as (Omit<MapUpload, "photo"> & { image_path: string | null })[];

  // The photos are private, so each one needs a temporary link.
  const paths = rows.flatMap((r) => r.image_path ?? []);
  const links = new Map<string, string>();
  if (paths.length) {
    const signed = await supabase.storage.from("drinks").createSignedUrls(paths, PHOTO_LINK_SECONDS);
    if (signed.error) console.error("photo links failed", signed.error); // the map works without photos
    for (const s of signed.data ?? []) if (s.path && s.signedUrl) links.set(s.path, s.signedUrl);
  }

  return (
    <div>
      <PageTitle>{active.name}</PageTitle>
      <FriendsMap uploads={rows.map(({ image_path, ...r }) => ({ ...r, photo: links.get(image_path ?? "") ?? null }))} />
    </div>
  );
}
