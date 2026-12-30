import type { City } from "./photon";

/** Above this GPS error, nearby bars would be a guess. */
export const MAX_VENUE_ACCURACY_M = 200;

export type Position = { lat: number; lng: number; accuracy: number };
export type NearbyPlace = { id: string; name: string };
export type Surroundings = City & { places: NearbyPlace[] };
