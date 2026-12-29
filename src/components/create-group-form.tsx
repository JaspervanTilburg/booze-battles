"use client";
import { useActionState } from "react";
import { createGroup } from "@/app/groups/actions";
import { button, field, SectionTitle } from "@/components/ui";

export function CreateGroupForm() {
  const [state, action, pending] = useActionState(createGroup, {});
  return (
    <form action={action} className="space-y-3">
      <SectionTitle>Create a group</SectionTitle>
      <input name="name" required maxLength={60} placeholder="Group name" aria-label="Group name"
        className={field} />
      <button disabled={pending} className={`w-full ${button.primary}`}>
        Create
      </button>
      {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
    </form>
  );
}
