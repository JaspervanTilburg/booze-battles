"use client";
import { useEffect, useRef, useState } from "react";
import { LngLatBounds, Map as MapLibre, Marker, setWorkerUrl, type GeoJSONSource } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { areaRing, type Spot } from "@/lib/map";

// Free OpenStreetMap tiles, no key needed. MapLibre adds the attribution they ask for.
const STYLE_URL = "https://tiles.openfreemap.org/styles/dark";
const AREAS = "areas";
const SPOT_ZOOM = 13; // a whole area circle fits on a phone
const CREDITS_MS = 5000;
const ACCENT = "#ffc84a"; // --color-accent; the map cannot read CSS variables

// MapLibre looks for its worker next to its own file, which no longer exists after bundling.
setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);

function pin(spot: Spot, onSelect: () => void) {
  const el = document.createElement("button");
  el.type = "button";
  el.className = `flex size-11 items-center justify-center rounded-full border-2 border-canvas font-bold ${
    spot.now ? "z-10 bg-accent text-on-accent" : "bg-muted text-on-accent"}`;
  el.textContent = spot.people.length > 1 ? String(spot.people.length) : [...spot.people[0]][0].toUpperCase();
  el.setAttribute("aria-label", `${spot.people.join(", ")}: ${spot.name}`);
  el.addEventListener("click", onSelect);
  return el;
}

const areasOf = (spots: Spot[]) => ({
  type: "FeatureCollection" as const,
  features: spots.filter((s) => s.area).map((s) => ({
    type: "Feature" as const, properties: {},
    geometry: { type: "Polygon" as const, coordinates: [areaRing(s)] },
  })),
});

export default function MapCanvas({ spots, selected, onSelect }: {
  spots: Spot[]; selected: Spot | undefined; onSelect: (key: string) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibre>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let map: MapLibre;
    try {
      map = new MapLibre({
        container: container.current!, style: STYLE_URL, center: [5.3, 52.1], zoom: 6,
        attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false,
      });
    } catch (e) {
      console.error("map failed to start", e); // no WebGL
      queueMicrotask(() => setFailed(true));
      return;
    }
    mapRef.current = map;
    map.touchZoomRotate.disableRotation();
    let loaded = false;
    map.on("load", () => {
      loaded = true;
      setFailed(false);
      map.addSource(AREAS, { type: "geojson", data: areasOf([]) });
      map.addLayer({ id: "area-fill", type: "fill", source: AREAS, paint: { "fill-color": ACCENT, "fill-opacity": 0.15 } });
      map.addLayer({ id: "area-line", type: "line", source: AREAS, paint: { "line-color": ACCENT, "line-opacity": 0.6 } });
    });
    // Once the map is up, a missing tile is no reason to give up on it.
    map.on("error", (e) => { console.error("map error", e.error); if (!loaded) setFailed(true); });
    // OpenStreetMap allows folding the credits into the info button after a few seconds.
    const credits = setTimeout(() => {
      map.getContainer().querySelector(".maplibregl-compact-show")?.classList.remove("maplibregl-compact-show");
    }, CREDITS_MS);
    return () => { clearTimeout(credits); mapRef.current = null; map.remove(); };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const markers = spots.map((s) => new Marker({ element: pin(s, () => onSelect(s.key)) }).setLngLat([s.lng, s.lat]).addTo(map));
    const showAreas = () => { map.getSource<GeoJSONSource>(AREAS)?.setData(areasOf(spots)); };
    if (map.getSource(AREAS)) showAreas();
    else map.once("load", showAreas);
    if (spots.length) {
      const bounds = new LngLatBounds();
      spots.forEach((s) => bounds.extend([s.lng, s.lat]));
      map.fitBounds(bounds, { padding: { top: 48, left: 48, right: 48, bottom: 72 }, maxZoom: SPOT_ZOOM, animate: false });
    }
    return () => { map.off("load", showAreas); markers.forEach((m) => m.remove()); };
  }, [spots, onSelect]);

  useEffect(() => {
    const map = mapRef.current;
    if (map && selected) map.easeTo({ center: [selected.lng, selected.lat], zoom: Math.max(map.getZoom(), SPOT_ZOOM) });
  }, [selected]);

  return (
    <div className="relative h-[50svh] min-h-72 overflow-hidden rounded-3xl bg-surface">
      <div
        ref={container}
        className="size-full [&_.maplibregl-ctrl-attrib]:bg-ink/80! [&_.maplibregl-ctrl-attrib]:text-[10px]! [&_.maplibregl-ctrl-attrib]:text-on-accent!"
      />
      {failed && (
        <p role="alert" className="absolute inset-0 flex items-center justify-center bg-surface p-6 text-center text-sm text-muted">
          The map could not load. The list below still works.
        </p>
      )}
    </div>
  );
}
