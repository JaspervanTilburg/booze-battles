"use client";
import { useActionState } from "react";
import { createGroup } from "@/app/groups/actions";

export function CreateGroupForm() {
  const [state, action, pending] = useActionState(createGroup, {});
  return (
    <form action={action} className="space-y-3">
      <h2 className="text-xl font-bold">Create a group</h2>
      <input name="name" required maxLength={60} placeholder="Group name" aria-label="Group name"
        className="w-full rounded-xl bg-white/10 px-4 py-3 outline-none" />
      <button disabled={pending} className="w-full rounded-xl bg-amber-500 py-3 font-bold text-black disabled:opacity-50">
        Create
      </button>
      {state.error && <p role="alert" className="text-sm text-red-400">{state.error}</p>}
    </form>
  );
}
