import { useEffect, useRef, useState } from "react";
import { Map, NavigationControl, setWorkerUrl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { useStore, openPlace } from "./store";
import { color, type Place, type Result } from "./score";
import type { Atlas } from "./geo";
export default function Nearby({
  atlas,
  results,
  focus,
  close,
}: {
  atlas: Atlas;
  results: ReadonlyMap<string, Result>;
  focus: Place;
  close: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const towns = useStore((s) => s.towns);
  const [error, setError] = useState(false);
  useEffect(() => {
    let map: Map;
    try {
      setWorkerUrl(process.env.NEXT_PUBLIC_ASSETS + "/map-worker.mjs");
      map = new Map({
        container: ref.current!,
        center: [focus.x, focus.y],
        zoom: 9,
        minZoom: 4,
        maxZoom: 12,
        style: {
          version: 8,
          sources: {},
          layers: [
            {
              id: "bg",
              type: "background",
              paint: { "background-color": "#c8e3ed" },
            },
          ],
        },
      });
      map.addControl(new NavigationControl(), "top-left");
      map.on("load", () => {
        map.addSource("county", {
          type: "geojson",
          data: {
            ...atlas.counties,
            features: atlas.counties.features.map((f) => {
              const r = results.get(f.properties.id)!;
              return {
                ...f,
                properties: { id: r.place.id, color: color(r.score, r.fail) },
              };
            }),
          },
          attribution: "US Census · 2023",
        });
        map.addLayer({
          id: "score",
          type: "fill",
          source: "county",
          paint: {
            "fill-color": ["get", "color"],
            "fill-outline-color": "white",
          },
        });
        map.addSource("places", {
          type: "geojson",
          data: {
            type: "FeatureCollection",
            features: towns
              .filter((t) => !/^\d/.test(t[0]))
              .map(([name, id, x, y]) => ({
                type: "Feature",
                geometry: { type: "Point", coordinates: [x, y] },
                properties: { name, id },
              })),
          },
        });
        map.addLayer({
          id: "dots",
          type: "circle",
          source: "places",
          paint: {
            "circle-radius": 1.9,
            "circle-color": "#164538",
            "circle-stroke-width": 1,
            "circle-stroke-color": "white",
          },
        });
        map.addLayer({
          id: "labels",
          type: "symbol",
          source: "places",
          layout: {
            "text-field": ["get", "name"],
            "text-font": ["sans-serif"],
            "text-size": 13,
            "text-padding": 14,
            "text-offset": [0, -0.9],
          },
          paint: { "text-halo-color": "white", "text-halo-width": 1.7 },
        });
        map.on("click", (e) => {
          const id = map.queryRenderedFeatures(e.point, {
            layers: ["score", "dots", "labels"],
          })[0]?.properties.id;
          if (id && results.has(id)) {
            openPlace(results.get(id)!.place);
            close();
          }
        });
      });
    } catch {
      requestAnimationFrame(() => setError(true));
    }
    return () => map?.remove();
  }, [atlas, results, focus, towns, close]);
  return (
    <>
      <h2>Near {focus.name}</h2>
      <p>Town labels · Select a county for its score.</p>
      {error ? (
        <p>This view needs WebGL. Use the main map or city search instead.</p>
      ) : (
        <div ref={ref} className="townmap" />
      )}
    </>
  );
}
