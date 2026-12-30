"use client";
import { useCallback, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { ChevronRight, MapPin } from "lucide-react";
import { Segmented } from "@/components/chips";
import { groupSpots, type MapUpload, type Spot } from "@/lib/map";
import { NOW_MINUTES, ago } from "@/lib/recent";

// MapLibre is large and only runs in the browser.
const MapCanvas = dynamic(() => import("./map-canvas"), {
  ssr: false, loading: () => <div className="h-[50svh] min-h-72 rounded-3xl bg-surface motion-safe:animate-pulse" />,
});

type Period = "now" | "day";
const PERIODS: { value: Period; label: string }[] = [{ value: "now", label: "Now" }, { value: "day", label: "Last 24 hours" }];

export function FriendsMap({ uploads }: { uploads: MapUpload[] }) {
  const [period, setPeriod] = useState<Period>("day");
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const top = useRef<HTMLDivElement>(null);
  const spots = useMemo(
    () => groupSpots(period === "now" ? uploads.filter((u) => u.minutes_ago < NOW_MINUTES) : uploads), [uploads, period],
  );
  const selected = spots.find((s) => s.key === selectedKey);
  const select = useCallback((key: string) => setSelectedKey(key), []);

  return (
    <div className="mt-5 space-y-4">
      <Segmented label="Period" options={PERIODS} value={period} onChange={setPeriod} />
      <div ref={top} className="scroll-mt-4"><MapCanvas spots={spots} selected={selected} onSelect={select} /></div>
      {!spots.length && (
        <p className="py-4 text-center text-sm text-muted">
          {period === "now" ? "Nobody is out right now." : "No friends on the map in the last 24 hours."}
        </p>
      )}
      <div aria-live="polite">{selected && <SpotCard spot={selected} />}</div>
      <ul aria-label="All spots" className="space-y-2">
        {spots.filter((s) => s !== selected).map((s) => (
          <li key={s.key}>
            <button
              type="button" onClick={() => { select(s.key); top.current?.scrollIntoView(); }}
              className="flex w-full items-center gap-3 rounded-2xl bg-surface px-4 py-3 text-left"
            >
              <MapPin aria-hidden size={20} className={`shrink-0 ${s.now ? "text-accent" : "text-muted"}`} />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold break-words">{s.people.join(", ")}</span>
                <span className="block text-sm break-words text-muted">{s.name} · {ago(s.uploads[0].minutes_ago)}</span>
              </span>
              <ChevronRight aria-hidden size={18} className="shrink-0 text-muted" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function SpotCard({ spot }: { spot: Spot }) {
  return (
    <section aria-label={spot.name} className="rounded-3xl border border-accent bg-surface p-4">
      <h2 className="font-semibold break-words">{spot.name}</h2>
      {spot.area && <p className="text-xs text-muted">No bar picked, so this is only the area.</p>}
      <ul className="mt-3 space-y-3">
        {spot.uploads.map((u) => (
          <li key={u.drink_id} className="flex items-center gap-3">
            {u.photo ? (
              // eslint-disable-next-line @next/next/no-img-element -- a private, short-lived link; already small
              <img src={u.photo} alt="" loading="lazy" className="size-14 shrink-0 rounded-xl bg-line object-cover" />
            ) : <div className="size-14 shrink-0 rounded-xl bg-line" />}
            <div className="min-w-0">
              <p className="font-medium break-words">{u.display_name}</p>
              <p className="text-sm break-words text-muted">{u.drink_name} · {ago(u.minutes_ago)}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
