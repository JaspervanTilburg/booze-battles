import { Suspense } from "react";
import { connection } from "next/server";
import { UploadForm } from "@/components/upload-form";
import { getMyGroups } from "@/lib/groups";

export default function UploadPage() {
  return (
    <Suspense fallback={<p className="pt-16 text-center text-white/50">Loading…</p>}>
      <Upload />
    </Suspense>
  );
}

async function Upload() {
  await connection();
  const { active, error } = await getMyGroups();
  if (error) {
    console.error("groups query failed", error);
    return <p className="pt-16 text-center text-red-400">Could not load your groups.</p>;
  }
  if (!active) {
    return <p className="pt-16 text-center text-white/60">You need to be in a group to log drinks. Ask a group admin to invite you by email.</p>;
  }
  return <UploadForm groupId={active.id} groupName={active.name} />;
}
