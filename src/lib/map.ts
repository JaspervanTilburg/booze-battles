import { NOW_MINUTES } from "./recent";

/** Circle around uploads without a confirmed bar. Covers the whole grid cell of group_map in the database. */
export const AREA_RADIUS_M = 800;

export type MapUpload = {
  drink_id: string; user_id: string; display_name: string; drink_name: string; minutes_ago: number;
  place_id: string | null; place_name: string | null; city: string | null; lat: number; lng: number;
  photo: string | null;
};

export type Spot = {
  key: string; lat: number; lng: number;
  name: string;
  /** Only the area is known, not the bar. */
  area: boolean;
  /** Most recent first. */
  uploads: MapUpload[];
  people: string[];
  now: boolean;
};

/** One spot per bar or area. Expects the uploads most recent first, and keeps that order. */
export function groupSpots(uploads: MapUpload[]): Spot[] {
  const spots = new Map<string, MapUpload[]>();
  for (const u of uploads) {
    const key = u.place_id ?? `${u.lat.toFixed(5)},${u.lng.toFixed(5)}`;
    spots.set(key, [...(spots.get(key) ?? []), u]);
  }
  return [...spots].map(([key, list]) => {
    const [latest] = list;
    return {
      key, lat: latest.lat, lng: latest.lng, uploads: list,
      name: latest.place_name ?? (latest.city ? `Somewhere in ${latest.city}` : "Somewhere around here"),
      area: latest.place_id === null,
      people: [...new Map(list.map((u) => [u.user_id, u.display_name])).values()],
      now: latest.minutes_ago < NOW_MINUTES,
    };
  });
}

/** Closed ring of [lng, lat] points around an area. */
export function areaRing({ lat, lng }: { lat: number; lng: number }): [number, number][] {
  const latRadius = AREA_RADIUS_M / 111_320;
  const lngRadius = latRadius / Math.cos((lat * Math.PI) / 180);
  return Array.from({ length: 65 }, (_, i) => {
    const angle = ((i % 64) / 64) * 2 * Math.PI;
    return [lng + lngRadius * Math.cos(angle), lat + latRadius * Math.sin(angle)];
  });
}
