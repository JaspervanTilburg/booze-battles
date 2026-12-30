// Turns coordinates into a city and nearby bars with Photon, a free OpenStreetMap search.
// It throttles bursts and has no uptime guarantee, so callers must work without an answer.
// No "@/" imports: scripts/backfill-cities.mjs loads this file directly with Node.

const PHOTON_URL = "https://photon.komoot.io/reverse";
const TIMEOUT_MS = 3000;
const RETRY_AFTER_MS = 500;
// Photon often refuses Node's default client name.
const HEADERS = { "User-Agent": "places-lookup/1.0" };
const VENUE_KINDS = ["bar", "pub", "cafe", "restaurant", "nightclub", "biergarten"];
const VENUE_RADIUS_KM = 0.15;
const MAX_VENUES = 8;

export type City = { city: string | null; country_code: string | null };
export type Venue = { osm_type: string; osm_id: number; name: string; kind: string; lat: number; lng: number };

type Feature = {
  properties: {
    osm_type: string; osm_id: number; osm_value: string; type?: string;
    name?: string; city?: string; county?: string; state?: string; countrycode?: string;
  };
  geometry: { coordinates: [number, number] };
};

async function reverse(lat: number, lng: number, extra: [string, string][]): Promise<Feature[]> {
  const query = new URLSearchParams([["lat", String(lat)], ["lon", String(lng)], ...extra]);
  const ask = () => fetch(`${PHOTON_URL}?${query}`, {
    headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT_MS), cache: "no-store",
  });
  let res = await ask();
  if (res.status === 429 || res.status === 503) {
    await new Promise((r) => setTimeout(r, RETRY_AFTER_MS));
    res = await ask();
  }
  if (!res.ok) throw new Error(`Photon answered ${res.status}`);
  return (await res.json()).features;
}

/** English names, so a city is always spelled the same. Both are null in the middle of nowhere. */
export async function findCity(lat: number, lng: number): Promise<City> {
  const p = (await reverse(lat, lng, [["limit", "1"], ["lang", "en"]]))[0]?.properties;
  if (!p) return { city: null, country_code: null };
  return {
    city: (p.city ?? (p.type === "city" ? p.name : undefined) ?? p.county ?? p.state)?.slice(0, 100) ?? null,
    country_code: p.countrycode ?? null,
  };
}

/** Bars and the like within walking distance, nearest first, with their local names. */
export async function findVenues(lat: number, lng: number): Promise<Venue[]> {
  const features = await reverse(lat, lng, [
    ["radius", String(VENUE_RADIUS_KM)], ["limit", String(MAX_VENUES)],
    ...VENUE_KINDS.map((kind): [string, string] => ["osm_tag", `amenity:${kind}`]),
  ]);
  return features.flatMap(({ properties: p, geometry }) => (p.name ? [{
    osm_type: p.osm_type, osm_id: p.osm_id, name: p.name, kind: p.osm_value,
    lat: geometry.coordinates[1], lng: geometry.coordinates[0],
  }] : []));
}
