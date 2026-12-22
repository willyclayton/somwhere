import { geoAlbersUsa, geoAlbers, geoPath } from "d3-geo";
import { feature, mesh } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import type { Place } from "./score";
type Data = Topology<{
  counties: GeometryCollection<{ id: string }>;
  base: GeometryCollection<{ water: boolean }>;
}>;
export const projection = geoAlbersUsa().scale(1050).translate([500, 320]);
export const mainland = geoAlbers().scale(1050).translate([500, 320]);
const path = geoPath(projection);
const background = geoPath(mainland);
export type Shape = { id: string; d: Path2D; b: number[][] };
export type StateShape = { view: string; d: string };
export function prepare(t: Data) {
  const counties = feature(t, t.objects.counties);
  const backdrop = feature(t, t.objects.base);
  const shapes: Shape[] = counties.features.map((f) => ({
    id: f.properties.id,
    d: new Path2D(path(f) ?? ""),
    b: path.bounds(f),
  }));
  const lines = new Path2D(
    path(
      mesh(
        t,
        t.objects.counties,
        (a, b) =>
          (a.properties as { id: string }).id.slice(0, 2) !==
            (b.properties as { id: string }).id.slice(0, 2) || a === b,
      ),
    ) ?? "",
  );
  const stateShapes: Record<string, StateShape> = {};
  const byState = Map.groupBy(t.objects.counties.geometries, (g) =>
    (g.properties as { id: string }).id.slice(0, 2),
  );
  for (const [state, geometries] of byState) {
    const outline = mesh(
      t,
      { type: "GeometryCollection", geometries },
      (a, b) => a === b,
    );
    const [[x, y], [u, v]] = path.bounds(outline);
    const margin = Math.max(u - x, v - y) * 0.1;
    stateShapes[state] = {
      d: path.digits(2)(outline) ?? "",
      view: [
        x - margin,
        y - margin,
        u - x + 2 * margin,
        v - y + 2 * margin,
      ].join(" "),
    };
  }
  const land = new Path2D(),
    water = new Path2D();
  for (const f of backdrop.features)
    (f.properties.water ? water : land).addPath(
      new Path2D(background(f) ?? ""),
    );
  return { counties, backdrop, shapes, lines, stateShapes, land, water };
}
export type Atlas = ReturnType<typeof prepare>;
export function coords(place: Place) {
  return projection([place.x, place.y]) ?? [470, 320];
}
