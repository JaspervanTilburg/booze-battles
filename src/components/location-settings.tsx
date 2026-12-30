"use client";
import { useState, useTransition } from "react";
import { deleteLocationHistory, setShareLocation } from "@/app/profile/actions";
import { button, Card } from "@/components/ui";
import type { ActionState } from "@/lib/action-state";

export function LocationSettings({ shared }: { shared: boolean }) {
  const [on, setOn] = useState(shared);
  const [state, setState] = useState<ActionState>({});
  const [pending, start] = useTransition();

  function run(action: () => Promise<ActionState>, onError?: () => void) {
    setState({});
    start(async () => {
      const result = await action().catch((): ActionState => ({ error: "Something went wrong, try again" }));
      start(() => {
        setState(result);
        if (result.error) onError?.();
      });
    });
  }

  function toggle(next: boolean) {
    setOn(next);
    run(() => setShareLocation(next), () => setOn(!next));
  }

  return (
    <Card title="Location">
      <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
        <span className="font-medium">Share with my groups</span>
        <input
          type="checkbox" role="switch" checked={on} disabled={pending} aria-describedby="share-location-help"
          onChange={(e) => toggle(e.target.checked)} className="size-6 shrink-0 accent-accent"
        />
      </label>
      <p id="share-location-help" className="mt-1 text-xs text-muted">
        When on, your groups may see the bar you picked, or otherwise the city and an area of about 1 km,
        never your exact location. You also show up as each other&apos;s drinking buddies.
        When off, your location is still saved with your drinks, but only for you.
      </p>
      <button
        type="button" disabled={pending} className={`mt-4 ${button.danger}`}
        onClick={() => {
          if (confirm("Delete the location of all your drinks? The drinks stay. This cannot be undone.")) run(deleteLocationHistory);
        }}
      >
        Delete my location history
      </button>
      <p aria-live="polite" className={`mt-2 text-sm ${state.error ? "text-danger" : "text-success"}`}>
        {state.error ?? state.ok}
      </p>
    </Card>
  );
}
