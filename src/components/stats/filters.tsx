"use client";
import { LayoutGrid } from "lucide-react";
import { GROUP_ICONS } from "@/components/category-icons";
import { IconTiles, Segmented } from "@/components/chips";
import { CATEGORY_GROUPS, CATEGORY_GROUP_KEYS, type CategoryGroup } from "@/lib/categories";
import type { Range } from "@/lib/stats";

const RANGE_OPTIONS: { value: Range; label: string }[] = [
  { value: "7d", label: "7d" }, { value: "30d", label: "30d" }, { value: "90d", label: "90d" }, { value: "all", label: "All time" },
];
const CATEGORY_OPTIONS = [
  { value: "all" as const, label: "All", icon: LayoutGrid },
  ...CATEGORY_GROUP_KEYS.map((value) => ({ value, label: CATEGORY_GROUPS[value].label, icon: GROUP_ICONS[value] })),
];

export function Filters({ category, range, onChange }: {
  category: CategoryGroup | "all"; range: Range; onChange: (key: "category" | "range", value: string) => void;
}) {
  return (
    <div className="space-y-2">
      <Segmented label="Time range" options={RANGE_OPTIONS} value={range} onChange={(v) => onChange("range", v)} />
      <IconTiles
        label="Category" options={CATEGORY_OPTIONS} value={category} onChange={(v) => onChange("category", v)}
        columns="grid-cols-3 min-[360px]:grid-cols-6"
      />
    </div>
  );
}
