"use client";
import { useState } from "react";
import { Segmented } from "@/components/chips";
import { Card } from "@/components/ui";
import { favoritePlaces, type DrinkRow, type PlaceLevel } from "@/lib/stats";
import { RankedList } from "./ranked-list";

const LEVELS: { value: PlaceLevel; label: string }[] = [
  { value: "bar", label: "Bars" }, { value: "city", label: "Cities" }, { value: "country", label: "Countries" },
];
const EMPTY: Record<PlaceLevel, string> = {
  bar: "No bars yet. Pick one when you log a drink.",
  city: "No cities yet. Allow location access when you log a drink.",
  country: "No countries yet. Allow location access when you log a drink.",
};

export function FavoritePlaces({ rows }: { rows: DrinkRow[] }) {
  const [level, setLevel] = useState<PlaceLevel>("bar");
  const places = favoritePlaces(rows, level);
  return (
    <Card title="Favorite places" subtitle="Ranked by evenings. Only you can see this">
      <Segmented label="Kind of place" options={LEVELS} value={level} onChange={setLevel} />
      {places.length ? (
        <div className="mt-4"><RankedList items={places} /></div>
      ) : (
        <p className="mt-4 text-sm text-muted">{EMPTY[level]}</p>
      )}
    </Card>
  );
}
