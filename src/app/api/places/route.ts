import { NextResponse } from "next/server";
import { z } from "zod";
import { findCity, findVenues, type City } from "@/lib/photon";
import { MAX_VENUE_ACCURACY_M, type NearbyPlace, type Surroundings } from "@/lib/places";
import { supabaseAdmin, supabaseServer } from "@/lib/supabase/server";

const Body = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracy: z.number().min(0),
});

/** The city and bars around a position. Whatever could not be found is left empty. POST keeps coordinates out of URLs. */
export async function POST(req: Request) {
  const { data: auth } = await (await supabaseServer()).auth.getUser();
  if (!auth.user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid position" }, { status: 400 });
  const { lat, lng, accuracy } = parsed.data;

  const [city, venues] = await Promise.all([
    findCity(lat, lng).catch((e): City => {
      console.error("city lookup failed", e);
      return { city: null, country_code: null };
    }),
    accuracy > MAX_VENUE_ACCURACY_M ? [] : findVenues(lat, lng).catch((e) => {
      console.error("bar lookup failed", e);
      return [];
    }),
  ]);
  return NextResponse.json({ ...city, places: await savePlaces(venues, city) } satisfies Surroundings);
}

// Bars are stored by the server, straight from the lookup, so nobody can make one up.
async function savePlaces(venues: Awaited<ReturnType<typeof findVenues>>, city: City): Promise<NearbyPlace[]> {
  if (!venues.length) return [];
  const { data, error } = await supabaseAdmin().from("places").upsert(
    venues.map(({ lat, lng, ...v }) => ({
      ...v,
      ...(city.country_code ? city : {}), // a failed city lookup must not erase a known one
      location: `SRID=4326;POINT(${lng} ${lat})`,
    })),
    { onConflict: "osm_type,osm_id" },
  ).select("id, name, osm_type, osm_id");
  if (error) {
    console.error("saving places failed", error);
    return [];
  }
  return venues.flatMap((v) => {
    const row = data.find((d) => d.osm_type === v.osm_type && d.osm_id === v.osm_id);
    return row ? [{ id: row.id as string, name: row.name as string }] : [];
  });
}
