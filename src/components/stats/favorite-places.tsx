"use client";
import { useState } from "react";
import { Segmented } from "@/components/chips";
import { Card, Meter } from "@/components/ui";
import { favoritePlaces, type DrinkRow, type PlaceLevel } from "@/lib/stats";

const MAX_SHOWN = 5;
const LEVELS: { value: PlaceLevel; label: string }[] = [
  { value: "bar", label: "Bars" }, { value: "city", label: "Cities" }, { value: "country", label: "Countries" },
];
const EMPTY: Record<PlaceLevel, string> = {
  bar: "No bars yet. Pick one when you log a drink.",
  city: "No cities yet. Allow location access when you log a drink.",
  country: "No countries yet. Allow location access when you log a drink.",
};

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function FavoritePlaces({ rows }: { rows: DrinkRow[] }) {
  const [level, setLevel] = useState<PlaceLevel>("bar");
  const places = favoritePlaces(rows, level).slice(0, MAX_SHOWN);
  return (
    <Card title="Favorite places" subtitle="Ranked by evenings. Only you can see this">
      <Segmented label="Kind of place" options={LEVELS} value={level} onChange={setLevel} />
      {places.length ? (
        <ol className="mt-4 space-y-3">
          {places.map((p) => (
            <li key={p.key}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="min-w-0 break-words">
                  {p.name}{p.detail && <span className="text-xs text-muted"> {p.detail}</span>}
                </span>
                <span className="shrink-0 text-right">
                  <span className="font-semibold">{count(p.evenings, "evening", "evenings")}</span>
                  <span className="text-xs text-muted"> · {count(p.drinks, "drink", "drinks")}</span>
                </span>
              </div>
              <div className="mt-1.5"><Meter share={p.evenings / places[0].evenings} /></div>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-4 text-sm text-muted">{EMPTY[level]}</p>
      )}
    </Card>
  );
}
