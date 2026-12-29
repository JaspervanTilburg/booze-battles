import { GRAMS_PER_STANDARD_DRINK } from "./stats";

export type LeaderboardRow = {
  user_id: string;
  display_name: string;
  drink_count: number;
  total_ml: number;
  total_alcohol_g: number;
  /** Null without drinks; missing while the database is still on the previous migration. */
  avg_abv_pct?: number | null;
};

const num = (n: number) => n.toLocaleString("en-US", { maximumFractionDigits: 1 });

type Stat = {
  label: string; // sort button
  unit: (value: number | null) => string;
  value: (r: LeaderboardRow) => number | null;
  format: (value: number) => string;
};

export const LEADERBOARD_STATS = {
  standard: {
    label: "Std drinks", unit: () => "std drinks", format: num,
    value: (r) => r.total_alcohol_g / GRAMS_PER_STANDARD_DRINK,
  },
  drinks: { label: "Drinks", unit: (v) => (v === 1 ? "drink" : "drinks"), format: num, value: (r) => r.drink_count },
  liters: { label: "Liters", unit: () => "liters", format: num, value: (r) => r.total_ml / 1000 },
  abv: { label: "Avg ABV", unit: () => "avg ABV", format: (v) => `${num(v)}%`, value: (r) => r.avg_abv_pct ?? null },
} satisfies Record<string, Stat>;
export type LeaderboardStat = keyof typeof LEADERBOARD_STATS;
export const LEADERBOARD_STAT_KEYS = Object.keys(LEADERBOARD_STATS) as LeaderboardStat[];

/** Highest first. Equal values share a rank (1, 1, 3); members without a value come last. */
export function rankBy(rows: LeaderboardRow[], stat: LeaderboardStat) {
  const score = (r: LeaderboardRow) => LEADERBOARD_STATS[stat].value(r) ?? -1; // every stat is >= 0
  const sorted = [...rows].sort(
    (a, b) => score(b) - score(a) || b.total_alcohol_g - a.total_alcohol_g || b.drink_count - a.drink_count
      || a.display_name.localeCompare(b.display_name, "en"),
  );
  return sorted.map((row) => ({ row, rank: 1 + sorted.findIndex((r) => score(r) === score(row)) }));
}
