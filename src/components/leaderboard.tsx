"use client";
import { Crown } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Segmented } from "@/components/chips";
import { Meter } from "@/components/ui";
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

  const ranked = rankBy(rows, sort);
  const scoreOf = (row: LeaderboardRow) => LEADERBOARD_STATS[sort].value(row) ?? 0;
  const best = ranked.length ? scoreOf(ranked[0].row) : 0;

  function setSort(value: LeaderboardStat) {
    const next = new URLSearchParams(window.location.search);
    next.set("sort", value);
    window.history.replaceState(null, "", `?${next}`);
  }

  return (
    <div className="mt-5 space-y-5">
      <Segmented label="Rank by" options={SORT_OPTIONS} value={sort} onChange={setSort} />
      <ol className="space-y-2.5">
        {ranked.map(({ row, rank }) => {
          const main = display(row, sort);
          const score = scoreOf(row);
          const leads = rank === 1 && score > 0;
          return (
            <li
              key={row.user_id}
              className={`flex items-center gap-3.5 px-4.5 ${
                leads ? "min-h-32 rounded-3xl bg-accent py-5 text-on-accent" : "rounded-2xl bg-surface py-3.5"}`}
            >
              <span className={`min-w-5 text-lg font-bold ${leads ? "" : "text-muted"}`}>
                {leads ? <Crown role="img" aria-label="1" size={26} /> : rank}
              </span>
              <div className="min-w-0 flex-1">
                <div className={`font-bold break-words ${leads ? "text-2xl leading-tight" : ""}`}>{row.display_name}</div>
                <ul className={`mt-0.5 flex flex-wrap gap-x-2.5 text-xs ${leads ? "" : "text-muted"}`}>
                  {others.map((key) => {
                    const { value, unit } = display(row, key);
                    return <li key={key} className="whitespace-nowrap">{value} {unit}</li>;
                  })}
                </ul>
                {!leads && best > 0 && <div className="mt-2.5"><Meter share={score / best} /></div>}
              </div>
              <div className="shrink-0 text-right">
                <div className={`leading-none font-bold tracking-tight tabular-nums ${leads ? "text-4xl" : "text-xl"}`}>{main.value}</div>
                <div className={`mt-1 text-[11px] ${leads ? "" : "text-muted"}`}>{main.unit}</div>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
