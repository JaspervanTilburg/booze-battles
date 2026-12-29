"use client";
import { CATEGORY_GROUPS, CATEGORY_GROUP_KEYS, type CategoryGroup } from "@/lib/categories";
import type { Range } from "@/lib/stats";

const RANGE_OPTIONS: { value: Range; label: string }[] = [
  { value: "7d", label: "7d" }, { value: "30d", label: "30d" }, { value: "90d", label: "90d" }, { value: "all", label: "All time" },
];
const CATEGORY_OPTIONS: { value: CategoryGroup | "all"; label: string }[] = [
  { value: "all", label: "All" },
  ...CATEGORY_GROUP_KEYS.map((value) => ({ value, label: CATEGORY_GROUPS[value].label })),
];

export function Chips<T extends string>({ label, options, value, onChange }: {
  label: string; options: { value: T; label: string }[]; value: T; onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}
          className={`rounded-full px-3 py-1.5 text-sm ${o.value === value ? "bg-amber-500 font-bold text-black" : "bg-white/10 text-white/70"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Filters({ category, range, onChange }: {
  category: CategoryGroup | "all"; range: Range; onChange: (key: "category" | "range", value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Chips label="Time range" options={RANGE_OPTIONS} value={range} onChange={(v) => onChange("range", v)} />
      <Chips label="Category" options={CATEGORY_OPTIONS} value={category} onChange={(v) => onChange("category", v)} />
    </div>
  );
}
