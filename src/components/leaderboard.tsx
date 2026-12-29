"use client";
import { useSearchParams } from "next/navigation";
import { Chips } from "@/components/stats/filters";
import {
  LEADERBOARD_STATS, LEADERBOARD_STAT_KEYS, rankBy, type LeaderboardRow, type LeaderboardStat,
} from "@/lib/leaderboard";

const SORT_OPTIONS = LEADERBOARD_STAT_KEYS.map((value) => ({ value, label: LEADERBOARD_STATS[value].label }));

function display(row: LeaderboardRow, stat: LeaderboardStat) {
  const { value, format, unit } = LEADERBOARD_STATS[stat];
  const v = value(row);
  return { value: v === null ? "–" : format(v), unit: unit(v) };
}

export function Leaderboard({ rows }: { rows: LeaderboardRow[] }) {
  const param = useSearchParams().get("sort") ?? "";
  const sort = Object.hasOwn(LEADERBOARD_STATS, param) ? (param as LeaderboardStat) : "standard";
  const others = LEADERBOARD_STAT_KEYS.filter((key) => key !== sort);

  function setSort(value: LeaderboardStat) {
    const next = new URLSearchParams(window.location.search);
    next.set("sort", value);
    window.history.replaceState(null, "", `?${next}`);
  }

  return (
    <div className="mt-4 space-y-4">
      <Chips label="Rank by" options={SORT_OPTIONS} value={sort} onChange={setSort} />
      <ol className="space-y-2">
        {rankBy(rows, sort).map(({ row, rank }) => {
          const main = display(row, sort);
          return (
            <li key={row.user_id} className="flex items-center gap-3 rounded-2xl bg-white/5 p-4">
              <span className="min-w-8 text-2xl font-black text-amber-400">{rank}</span>
              <div className="min-w-0 flex-1">
                <div className="font-semibold break-words">{row.display_name}</div>
                <ul className="flex flex-wrap gap-x-3 text-xs text-white/60">
                  {others.map((key) => {
                    const { value, unit } = display(row, key);
                    return <li key={key} className="whitespace-nowrap">{value} {unit}</li>;
                  })}
                </ul>
              </div>
              <div className="shrink-0 text-right">
                <div className="text-lg font-bold tabular-nums">{main.value}</div>
                <div className="text-[10px] uppercase text-white/60">{main.unit}</div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
