"use client";
import { startTransition, useActionState } from "react";
import type { ActionState } from "@/lib/action-state";
import { DRINKING_LEVELS, type ProfileDefaults } from "@/lib/profile";

const input = "mt-1 w-full rounded-xl bg-white/10 px-4 py-3 text-base text-white outline-none [color-scheme:dark]";

export function ProfileForm({ action, defaults, submitLabel }: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  defaults: ProfileDefaults;
  submitLabel: string;
}) {
  const [state, dispatch, pending] = useActionState(action, {});

  return (
    <form
      className="space-y-4 text-left"
      // Submitting through onSubmit keeps the entered values when the server reports an error.
      onSubmit={(e) => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        startTransition(() => dispatch(form));
      }}
    >
      <label className="block text-sm text-white/70">Display name
        <input name="display_name" required maxLength={40} autoComplete="nickname"
          defaultValue={defaults.display_name} className={input} />
      </label>
      <label className="block text-sm text-white/70">Date of birth
        <input name="date_of_birth" type="date" required autoComplete="bday"
          defaultValue={defaults.date_of_birth ?? ""} className={input} />
        <span className="mt-1 block text-xs text-white/50">18+ only. Only you and your group&apos;s admins can see your age.</span>
      </label>
      <label className="block text-sm text-white/70">Self-proclaimed drinking level
        <select name="drinking_level" required defaultValue={defaults.drinking_level ?? ""} className={input}>
          <option value="" disabled>Pick one</option>
          {Object.entries(DRINKING_LEVELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
        </select>
      </label>
      <button disabled={pending} className="w-full rounded-xl bg-amber-500 py-3 font-bold text-black disabled:opacity-50">
        {pending ? "Saving…" : submitLabel}
      </button>
      <p aria-live="polite" className={`text-sm ${state.error ? "text-red-400" : "text-green-400"}`}>
        {state.error ?? state.ok}
      </p>
    </form>
  );
}
