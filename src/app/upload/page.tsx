import { Suspense } from "react";
import { connection } from "next/server";
import { UploadForm } from "@/components/upload-form";
import { EmptyState, ErrorText, Loading } from "@/components/ui";
import { getMyGroups } from "@/lib/groups";

export default function UploadPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Upload />
    </Suspense>
  );
}

async function Upload() {
  await connection();
  const { active, error } = await getMyGroups();
  if (error) {
    console.error("groups query failed", error);
    return <ErrorText>Could not load your groups.</ErrorText>;
  }
  if (!active) {
    return (
      <EmptyState title="No group yet">
        You need to be in a group to log drinks. Ask a group admin to invite you by email.
      </EmptyState>
    );
  }
  return <UploadForm groupId={active.id} groupName={active.name} />;
}
