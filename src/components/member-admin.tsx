"use client";
import { useActionState, useState, useTransition } from "react";
import {
  inviteMember, removeMember, revokeInvitation, setMemberRole, updateMember,
} from "@/app/groups/[id]/members/actions";
import type { ActionState } from "@/lib/action-state";
import { DRINKING_LEVELS, type DrinkingLevel } from "@/lib/profile";

export type Member = {
  user_id: string; display_name: string; email: string; age: number | null;
  drinking_level: DrinkingLevel | null; role: "admin" | "member"; is_creator: boolean;
};
export type PendingInvitation = { id: string; email: string; expired: boolean };

const input = "w-full rounded-xl bg-white/10 px-3 py-2 text-white outline-none";
const small = "rounded-lg bg-white/10 px-3 py-2 text-sm disabled:opacity-50";

function Status({ state }: { state: ActionState }) {
  return (
    <p aria-live="polite" className={`text-sm ${state.error ? "text-red-400" : "text-green-400"}`}>
      {state.error ?? state.ok}
    </p>
  );
}

/** Runs a server action from a button and keeps its result for display. */
function useAction() {
  const [state, setState] = useState<ActionState>({});
  const [pending, start] = useTransition();
  const run = (action: () => Promise<ActionState>) => start(async () => {
    const result = await action();
    start(() => setState(result));
  });
  return { state, pending, run };
}

export function InviteForm({ groupId }: { groupId: string }) {
  const [state, action, pending] = useActionState(inviteMember.bind(null, groupId), {});
  return (
    <form action={action} className="space-y-2">
      <div className="flex gap-2">
        <input name="email" type="email" required placeholder="friend@example.com" aria-label="Email address to invite"
          className="min-w-0 flex-1 rounded-xl bg-white/10 px-4 py-3 outline-none" />
        <button disabled={pending} className="rounded-xl bg-amber-500 px-5 font-bold text-black disabled:opacity-50">
          {pending ? "Sending…" : "Invite"}
        </button>
      </div>
      <Status state={state} />
    </form>
  );
}

export function InvitationRow({ groupId, invitation }: { groupId: string; invitation: PendingInvitation }) {
  const { state, pending, run } = useAction();
  function resend() {
    const form = new FormData();
    form.set("email", invitation.email);
    run(() => inviteMember(groupId, {}, form));
  }
  return (
    <li className="rounded-2xl bg-white/5 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="min-w-0 flex-1 truncate">
          {invitation.email}
          {invitation.expired && <span className="ml-2 text-xs text-red-400">Expired</span>}
        </span>
        <button disabled={pending} onClick={resend} className={small}>Resend</button>
        <button disabled={pending} onClick={() => run(() => revokeInvitation(groupId, invitation.id))} className={small}>
          Withdraw
        </button>
      </div>
      <Status state={state} />
    </li>
  );
}

export function MemberRow({ groupId, member: m }: { groupId: string; member: Member }) {
  const { state, pending, run } = useAction();
  const details = [m.age !== null && `${m.age} years`, m.drinking_level && DRINKING_LEVELS[m.drinking_level]];
  return (
    <li className="rounded-2xl bg-white/5 p-4">
      <div className="font-semibold">
        {m.display_name}
        {m.role === "admin" && <span className="ml-2 text-xs font-normal text-amber-400">{m.is_creator ? "Creator" : "Admin"}</span>}
      </div>
      <div className="truncate text-xs text-white/50">{[m.email, ...details].filter(Boolean).join(" · ")}</div>
      <details className="mt-2">
        <summary className="cursor-pointer py-1 text-sm text-white/70">Edit</summary>
        <form
          className="mt-2 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            run(() => updateMember(groupId, m.user_id, form));
          }}
        >
          <input name="display_name" required maxLength={40} defaultValue={m.display_name} aria-label="Display name" className={input} />
          <select name="drinking_level" required defaultValue={m.drinking_level ?? ""} aria-label="Drinking level" className={input}>
            <option value="" disabled>Drinking level</option>
            {Object.entries(DRINKING_LEVELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <button disabled={pending} className={small}>Save</button>
        </form>
        {!m.is_creator && (
          <div className="mt-3 flex gap-2 border-t border-white/10 pt-3">
            <button disabled={pending} className={small}
              onClick={() => run(() => setMemberRole(groupId, m.user_id, m.role === "admin" ? "member" : "admin"))}>
              {m.role === "admin" ? "Remove admin role" : "Make admin"}
            </button>
            <button disabled={pending} className={`${small} text-red-400`}
              onClick={() => {
                if (confirm(`Remove ${m.display_name} from this group?`)) run(() => removeMember(groupId, m.user_id));
              }}>
              Remove from group
            </button>
          </div>
        )}
      </details>
      <Status state={state} />
    </li>
  );
}
