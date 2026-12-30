"use client";
import { use, useMemo, useState, type ReactNode } from "react";
import { browser } from "react-dom";
import { useSearchParams } from "next/navigation";
import { GROUP_ICONS } from "@/components/category-icons";
import { Segmented } from "@/components/chips";
import { Card, EmptyState, Meter, SectionTitle } from "@/components/ui";
import { CATEGORY_GROUPS, type CategoryGroup } from "@/lib/categories";
import {
  BLOCK_HOURS, RANGES, byCategory, byTimeOfDay, filterDrinks, overTime, summarize, type DrinkRow, type Range, type Unit,
} from "@/lib/stats";
import { BarChart } from "./bar-chart";
import { DrinkingBuddies } from "./drinking-buddies";
import { FavoritePlaces } from "./favorite-places";
import { Filters } from "./filters";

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
      drinks,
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
      <EmptyState title="No drinks yet" action={{ href: "/upload", label: "Log a drink" }}>
        Log one to see your stats.
      </EmptyState>
    );
  }

  const { drinks, summary: s, time, hours, categories } = stats;
  return (
    <div className="space-y-4">
      <Filters category={category} range={range} onChange={setFilter} />
      {!s ? (
        <p className="py-16 text-center text-muted">No drinks match these filters.</p>
      ) : (
        <>
          <section aria-label="Totals" className="rounded-3xl bg-accent p-5 text-on-accent">
            <p>
              <span className="text-6xl leading-none font-bold tracking-tighter">{num(s.standard)}</span>{" "}
              <span className="ml-1 font-semibold">std drinks</span>
            </p>
            <dl className="mt-5 flex gap-10">
              <Total label={s.count === 1 ? "upload" : "uploads"} value={num(s.count)} />
              <Total label="liters" value={num(s.liters, s.liters < 10 ? 2 : 1)} />
            </dl>
          </section>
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
              <Segmented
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
            <p className="mt-1 text-xs text-muted">Based on when each drink was logged.</p>
          </Card>

          <FavoritePlaces rows={drinks} />
          <DrinkingBuddies rows={drinks} />

          {category === "all" && (
            <Card title="By category" subtitle="Share of standard drinks">
              <ul className="space-y-3">
                {categories.map((c) => {
                  const Icon = GROUP_ICONS[c.key];
                  return (
                    <li key={c.key} className="flex items-center gap-3">
                      <Icon aria-hidden size={22} strokeWidth={1.9} className="shrink-0 text-accent" />
                      <div className="flex-1">
                        <div className="flex justify-between text-sm">
                          <span>{c.label} <span className="text-xs text-muted">{uploads(c.count)} · {num(c.standard)} std</span></span>
                          <span className="font-semibold tabular-nums">{num(c.share * 100, 0)}%</span>
                        </div>
                        <div className="mt-1.5"><Meter share={c.share} /></div>
                      </div>
                    </li>
                  );
                })}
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
      <SectionTitle>{title}</SectionTitle>
      <dl className={`grid gap-2 ${columns}`}>{children}</dl>
    </section>
  );
}

function Total({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-sm">{label}</dt>
      <dd className="text-2xl font-bold tracking-tight">{value}</dd>
    </div>
  );
}

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="min-w-0 rounded-2xl bg-surface p-3.5">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-1 text-lg font-bold break-words">
        {value}
        {note && <span className="block text-xs font-normal text-muted">{note}</span>}
      </dd>
    </div>
  );
}
