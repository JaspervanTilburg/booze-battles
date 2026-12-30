import { CATEGORY_GROUPS, CATEGORY_GROUP_KEYS, type Category, type CategoryGroup } from "./categories";

// Pure statistics helpers. Dates are bucketed in the runtime's local time zone,
// so call these in the browser rather than on the server.

export type DrinkPlace = {
  place_id: string | null;
  place_name: string | null;
  city: string | null;
  country_code: string | null;
};

export type DrinkRow = {
  name: string;
  category: Category;
  volume_ml: number;
  abv_pct: number;
  alcohol_grams: number;
  taken_at: string;
  /** Null when no location was saved. */
  place: DrinkPlace | null;
  /** Groupmates who were there too. */
  buddies: { id: string; name: string }[];
};

export const RANGES = { "7d": 7, "30d": 30, "90d": 90, all: null } as const;
export type Range = keyof typeof RANGES;

/** Same definition as the leaderboard: one standard drink is 10 g of alcohol. */
export const GRAMS_PER_STANDARD_DRINK = 10;

const ETHANOL_G_PER_ML = 0.789; // drinks.alcohol_grams in the database uses the same density

export const standardDrinksIn = (volumeMl: number, abvPct: number) =>
  (volumeMl * abvPct / 100 * ETHANOL_G_PER_ML) / GRAMS_PER_STANDARD_DRINK;

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const standardDrinks = (rows: DrinkRow[]) => sum(rows.map((r) => r.alcohol_grams)) / GRAMS_PER_STANDARD_DRINK;

// Calendar arithmetic goes through the Date constructor so 23 and 25 hour days work.
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const startOfDay = (d: Date) => addDays(d, 0);
const startOfWeek = (d: Date) => addDays(d, -((d.getDay() + 6) % 7)); // Monday
const startOfMonth = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);
const dayKey = (r: DrinkRow) => startOfDay(new Date(r.taken_at)).getTime();

export function filterDrinks(rows: DrinkRow[], group: CategoryGroup | "all", range: Range, now: Date) {
  const days = RANGES[range];
  const from = days === null ? -Infinity : addDays(now, 1 - days).getTime(); // today counts as a day
  const categories: readonly Category[] | null = group === "all" ? null : CATEGORY_GROUPS[group].categories;
  return rows.filter(
    (r) => (!categories || categories.includes(r.category)) && new Date(r.taken_at).getTime() >= from,
  );
}

function groupBy<K>(rows: DrinkRow[], key: (r: DrinkRow) => K) {
  const map = new Map<K, DrinkRow[]>();
  for (const r of rows) {
    const k = key(r);
    const list = map.get(k);
    if (list) list.push(r);
    else map.set(k, [r]);
  }
  return map;
}

export function summarize(rows: DrinkRow[]) {
  if (!rows.length) return null;
  const count = rows.length;
  const totalMl = sum(rows.map((r) => r.volume_ml));
  const totalStandard = standardDrinks(rows);
  const byDay = groupBy(rows, dayKey);

  let biggest = { date: new Date(0), standard: -1 };
  for (const [day, list] of byDay) {
    const standard = standardDrinks(list);
    if (standard > biggest.standard) biggest = { date: new Date(day), standard };
  }
  let favorite: DrinkRow[] = [];
  for (const list of groupBy(rows, (r) => r.name.trim().toLowerCase()).values()) {
    if (list.length > favorite.length) favorite = list;
  }

  return {
    count,
    liters: totalMl / 1000,
    standard: totalStandard,
    avgMl: totalMl / count,
    avgAbv: sum(rows.map((r) => r.abv_pct)) / count,
    avgStandard: totalStandard / count,
    drinkingDays: byDay.size,
    drinksPerDay: count / byDay.size,
    favorite: { name: favorite[0].name.trim(), count: favorite.length },
    biggest,
  };
}

export type Unit = "day" | "week" | "month";
export type TimeBucket = { start: Date; standard: number; count: number };

/** Alcohol per day, week or month from the start of the range until now, including empty buckets. */
export function overTime(rows: DrinkRow[], range: Range, now: Date): { unit: Unit; buckets: TimeBucket[] } {
  if (!rows.length) return { unit: "day", buckets: [] };
  const times = rows.map((r) => new Date(r.taken_at).getTime());
  const last = new Date(times.reduce((a, b) => Math.max(a, b), now.getTime()));
  const days = RANGES[range];
  const first = days === null ? startOfDay(new Date(times.reduce((a, b) => Math.min(a, b)))) : addDays(now, 1 - days);

  const span = (last.getTime() - first.getTime()) / 86_400_000;
  const unit: Unit = span <= 31 ? "day" : span <= 183 ? "week" : "month";
  const floor = { day: startOfDay, week: startOfWeek, month: startOfMonth }[unit];
  const next = (d: Date) =>
    unit === "month" ? new Date(d.getFullYear(), d.getMonth() + 1, 1) : addDays(d, unit === "week" ? 7 : 1);

  const grouped = groupBy(rows, (r) => floor(new Date(r.taken_at)).getTime());
  const buckets: TimeBucket[] = [];
  for (let d = floor(first); d <= last; d = next(d)) {
    const list = grouped.get(d.getTime()) ?? [];
    buckets.push({ start: d, standard: standardDrinks(list), count: list.length });
  }
  return { unit, buckets };
}

export const BLOCK_HOURS = 3;

/** Averages per 3-hour block of the local day. `perDay` values add up to the daily average. */
export function byTimeOfDay(rows: DrinkRow[]) {
  const drinkingDays = new Set(rows.map(dayKey)).size;
  const grouped = groupBy(rows, (r) => Math.floor(new Date(r.taken_at).getHours() / BLOCK_HOURS));
  return Array.from({ length: 24 / BLOCK_HOURS }, (_, i) => {
    const list = grouped.get(i) ?? [];
    const standard = standardDrinks(list);
    return {
      startHour: i * BLOCK_HOURS,
      count: list.length,
      perDay: drinkingDays ? standard / drinkingDays : 0,
      perDrink: list.length ? standard / list.length : 0,
    };
  });
}

export function byCategory(rows: DrinkRow[]) {
  const total = standardDrinks(rows);
  return CATEGORY_GROUP_KEYS.map((key) => {
    const categories: readonly Category[] = CATEGORY_GROUPS[key].categories;
    const list = rows.filter((r) => categories.includes(r.category));
    const standard = standardDrinks(list);
    return { key, label: CATEGORY_GROUPS[key].label, count: list.length, standard, share: total ? standard / total : 0 };
  });
}

const EVENING_ENDS_AT = 6; // drinks before 06:00 belong to the evening before
function eveningKey(r: DrinkRow) {
  const d = new Date(r.taken_at);
  return addDays(d, d.getHours() < EVENING_ENDS_AT ? -1 : 0).getTime();
}

const countryNames = new Intl.DisplayNames("en", { type: "region" });
export const countryName = (code: string | null) => (code ? countryNames.of(code) ?? code : null);

export type PlaceLevel = "bar" | "city" | "country";
const PLACE_LEVELS: Record<PlaceLevel, (p: DrinkPlace) => { key: string | null; name: string | null; detail: string | null }> = {
  bar: (p) => ({ key: p.place_id, name: p.place_name, detail: p.city }),
  city: (p) => ({ key: p.city && `${p.city},${p.country_code}`, name: p.city, detail: countryName(p.country_code) }),
  country: (p) => ({ key: p.country_code, name: countryName(p.country_code), detail: null }),
};

export type EveningCount = { key: string; evenings: number; drinks: number };

const countEvenings = (key: string, list: DrinkRow[]) => ({
  key,
  evenings: new Set(list.map(eveningKey)).size,
  drinks: list.length,
  latest: Math.max(...list.map((r) => new Date(r.taken_at).getTime())),
});

/** Most evenings first, then most drinks, then most recent. */
const byEvenings = (a: ReturnType<typeof countEvenings>, b: ReturnType<typeof countEvenings>) =>
  b.evenings - a.evenings || b.drinks - a.drinks || b.latest - a.latest;

/** Drinks without this kind of place are left out. */
export function favoritePlaces(rows: DrinkRow[], level: PlaceLevel) {
  const describe = (r: DrinkRow) => (r.place ? PLACE_LEVELS[level](r.place) : null);
  return [...groupBy(rows, (r) => describe(r)?.key ?? null)]
    .flatMap(([key, list]) => {
      if (key === null) return [];
      const { name, detail } = describe(list[0])!;
      return [{ ...countEvenings(key, list), name: name ?? key, detail }];
    })
    .sort(byEvenings);
}

/** `drinks` counts your own drinks in that person's company. */
export function drinkingBuddies(rows: DrinkRow[]) {
  const names = new Map(rows.flatMap((r) => r.buddies.map((b) => [b.id, b.name])));
  return [...names]
    .map(([id, name]) => ({ ...countEvenings(id, rows.filter((r) => r.buddies.some((b) => b.id === id))), name }))
    .sort(byEvenings);
}
