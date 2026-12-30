// Looks up the city and country of drinks that have coordinates but no city. Safe to run again.
// Usage: node --env-file=.env.local scripts/backfill-cities.mjs [--dry-run]
import { setTimeout as sleep } from "node:timers/promises";
import { createClient } from "@supabase/supabase-js";
import { findCity } from "../src/lib/photon.ts";

const PAUSE_MS = 1500; // Photon throttles bursts
const dryRun = process.argv.includes("--dry-run");
const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false },
});

const { data: drinks, error } = await db.rpc("drinks_without_city");
if (error) throw new Error(error.message);

// Drinks within about 100 m share one lookup.
const spots = new Map();
for (const d of drinks) {
  const key = `${d.lat.toFixed(3)},${d.lng.toFixed(3)}`;
  spots.set(key, [...(spots.get(key) ?? []), d]);
}
console.log(`${drinks.length} drinks without a city, ${spots.size} lookups`);
if (dryRun) process.exit();

let done = 0, skipped = 0;
for (const list of spots.values()) {
  try {
    const { city, country_code } = await findCity(list[0].lat, list[0].lng);
    if (!country_code) throw new Error("nothing found here");
    for (const d of list) {
      const { error } = await db.rpc("set_drink_city", { drink: d.id, new_city: city, new_country_code: country_code });
      if (error) throw new Error(error.message);
      done++;
    }
  } catch (e) {
    skipped++;
    console.error(`Skipped a spot: ${e.message}`);
  }
  await sleep(PAUSE_MS);
}
console.log(`${done} drinks updated, ${skipped} spots skipped`);
