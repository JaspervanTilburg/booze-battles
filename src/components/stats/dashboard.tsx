"use client";
import { use, useMemo, useState, type ReactNode } from "react";
import { browser } from "react-dom";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CATEGORY_GROUPS, type CategoryGroup } from "@/lib/categories";
import {
  BLOCK_HOURS, RANGES, byCategory, byTimeOfDay, filterDrinks, overTime, summarize, type DrinkRow, type Range, type Unit,
} from "@/lib/stats";
import { BarChart } from "./bar-chart";
import { Chips, Filters } from "./filters";

const num = (n: number, digits = 1) => n.toLocaleString("en-US", { maximumFractionDigits: digits });
const date = (d: Date, options: Intl.DateTimeFormatOptions) => d.toLocaleDateString("en-US", options);
const uploads = (n: number) => `${n} ${n === 1 ? "upload" : "uploads"}`;
const hour = (h: number) => String(h).padStart(2, "0");

const UNIT_LABEL: Record<Unit, string> = { day: "Day", week: "Week", month: "Month" };

function bucketLabel(d: Date, unit: Unit) {
  if (unit === "month") return date(d, { month: "long", year: "numeric" });
  const day = date(d, { month: "short", day: "numeric", year: "numeric" });
  return unit === "week" ? `Week of ${day}` : day;
}

export function StatsDashboard({ rows, loadedAt }: { rows: DrinkRow[]; loadedAt: number }) {
  use(browser("Days and hours are grouped in the visitor's time zone."));
  const params = useSearchParams();
  const [average, setAverage] = useState<"perDay" | "perDrink">("perDay");

  const categoryParam = params.get("category") ?? "";
  const rangeParam = params.get("range") ?? "";
  const category = Object.hasOwn(CATEGORY_GROUPS, categoryParam) ? (categoryParam as CategoryGroup) : "all";
  const range = Object.hasOwn(RANGES, rangeParam) ? (rangeParam as Range) : "30d";

  const stats = useMemo(() => {
    const now = new Date(loadedAt);
    const drinks = filterDrinks(rows, category, range, now);
    return {
      summary: summarize(drinks),
      time: overTime(drinks, range, now),
      hours: byTimeOfDay(drinks),
      categories: byCategory(drinks),
    };
  }, [rows, loadedAt, category, range]);

  function setFilter(key: "category" | "range", value: string) {
    const next = new URLSearchParams(window.location.search);
    next.set(key, value);
    window.history.replaceState(null, "", `?${next}`);
  }

  if (!rows.length) {
    return (
      <div className="pt-16 text-center">
        <p className="text-white/60">No drinks yet. Log one to see your stats.</p>
        <Link href="/upload" className="mt-6 inline-block rounded-xl bg-amber-500 px-6 py-3 font-bold text-black">
          Log a drink
        </Link>
      </div>
    );
  }

  const { summary: s, time, hours, categories } = stats;
  return (
    <div className="mt-4 space-y-4">
      <Filters category={category} range={range} onChange={setFilter} />
      {!s ? (
        <p className="py-16 text-center text-white/60">No drinks match these filters.</p>
      ) : (
        <>
          <TileGroup title="Totals">
            <Tile label="Uploads" value={num(s.count)} />
            <Tile label="Liters" value={num(s.liters, s.liters < 10 ? 2 : 1)} />
            <Tile label="Std drinks" value={num(s.standard)} />
          </TileGroup>
          <TileGroup title="Average per drink">
            <Tile label="Volume" value={`${num(s.avgMl, 0)} ml`} />
            <Tile label="ABV" value={`${num(s.avgAbv)}%`} />
            <Tile label="Std drinks" value={num(s.avgStandard, 2)} />
          </TileGroup>
          <TileGroup title="Habits" columns="grid-cols-2">
            <Tile label="Drinking days" value={num(s.drinkingDays)} />
            <Tile label="Drinks per drinking day" value={num(s.drinksPerDay)} />
            <Tile label="Favorite drink" value={s.favorite.name} note={uploads(s.favorite.count)} />
            <Tile
              label="Biggest day" value={date(s.biggest.date, { month: "short", day: "numeric", year: "numeric" })}
              note={`${num(s.biggest.standard)} std drinks`}
            />
          </TileGroup>

          <Card title="Alcohol over time" subtitle={`Standard drinks per ${time.unit}`}>
            <BarChart
              key={`${category}-${range}`}
              summary={`Bar chart of standard drinks per ${time.unit}.`}
              columnLabel={UNIT_LABEL[time.unit]} valueLabel="Std drinks"
              bars={time.buckets.map((b) => ({
                label: bucketLabel(b.start, time.unit),
                tick: time.unit === "month"
                  ? `${date(b.start, { month: "short" })} ’${String(b.start.getFullYear()).slice(-2)}`
                  : date(b.start, { month: "short", day: "numeric" }),
                value: b.standard,
                detail: uploads(b.count),
              }))}
            />
          </Card>

          <Card
            title="Time of day"
            subtitle={average === "perDay" ? "Average standard drinks per drinking day" : "Average standard drinks per drink"}
          >
            <div className="mb-3">
              <Chips
                label="Average" value={average} onChange={setAverage}
                options={[{ value: "perDay", label: "Per drinking day" }, { value: "perDrink", label: "Per drink" }]}
              />
            </div>
            <BarChart
              key={`${category}-${range}-${average}`}
              summary="Bar chart of average standard drinks by time of day."
              columnLabel="Time" valueLabel="Avg std drinks"
              bars={hours.map((h) => ({
                label: `${hour(h.startHour)}:00–${hour(h.startHour + BLOCK_HOURS)}:00`,
                tick: `${hour(h.startHour)}–${hour(h.startHour + BLOCK_HOURS)}`,
                value: h[average],
                detail: uploads(h.count),
              }))}
            />
            <p className="mt-1 text-xs text-white/50">Based on when each drink was logged.</p>
          </Card>

          {category === "all" && (
            <Card title="By category" subtitle="Share of standard drinks">
              <ul className="space-y-3">
                {categories.map((c) => (
                  <li key={c.key}>
                    <div className="flex justify-between text-sm">
                      <span>{c.label} <span className="text-xs text-white/50">{uploads(c.count)} · {num(c.standard)} std</span></span>
                      <span className="font-semibold tabular-nums">{num(c.share * 100, 0)}%</span>
                    </div>
                    <div className="mt-1 h-2">
                      <div className="h-full rounded-r bg-amber-600" style={{ width: `${c.share * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

function TileGroup({ title, columns = "grid-cols-3", children }: { title: string; columns?: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold text-white/60">{title}</h2>
      <dl className={`grid gap-2 ${columns}`}>{children}</dl>
    </section>
  );
}

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="min-w-0 rounded-2xl bg-white/5 p-3">
      <dt className="text-xs text-white/50">{label}</dt>
      <dd className="mt-1 text-lg font-bold break-words">
        {value}
        {note && <span className="block text-xs font-normal text-white/50">{note}</span>}
      </dd>
    </div>
  );
}

function Card({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl bg-white/5 p-4">
      <h2 className="font-bold">{title}</h2>
      <p className="mb-3 text-xs text-white/50">{subtitle}</p>
      {children}
    </section>
  );
}
