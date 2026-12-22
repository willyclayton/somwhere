import { type Key, type Place } from "./score.ts";
export type Town = [string, string, number, number];
export type Level = "town" | "zip" | "county";
type N = number | null;
type Fact = [
  id: string,
  pop: N,
  home: N,
  rent: N,
  income: N,
  density: N,
  commute: N,
  riders: N,
  walk: N,
  late: N,
  vintage: N,
  politics: N,
  food: N,
  clubs: N,
  airport: number,
  hub: number,
  flights: number,
  airports: string[],
  freeze: N,
  comfortable: N,
  snow: N,
  station: number,
  snowStation: number,
  activities: number,
  mountains: number,
  peak: string,
  water: number,
  games: number[],
  near: [string, number] | null,
];
export type Bundle = {
  rows: Fact[];
  air: [string, string][];
  sports: string[][];
  activities: string[];
};
export function kind(id: string): Level {
  return id.startsWith("t") ? "town" : id.startsWith("z") ? "zip" : "county";
}
export const levelName = { town: "Town", zip: "ZIP area", county: "County" };
export function buildIndex(places: Place[], towns: Town[], bundle: Bundle) {
  const { rows, air, sports, activities } = bundle;
  if (rows.length !== places.length + towns.length)
    throw Error("Geography mismatch");
  const lookup = new Map(places.map((p) => [p.id, p]));
  const index = new Map(rows.map((r, i) => [r[0], i]));
  const cache = new Map<string, Place>();

  const eligible: Record<Level, string[]> = { town: [], zip: [], county: [] };
  const ranked = (i: number) => rows[i][1] ?? 0;
  const idAt = (townIndex: number) => rows[townIndex + places.length][0];
  for (let i = 0; i < rows.length; i++) {
    const id = rows[i][0],
      level = kind(id);
    if (level === "county" || ranked(i) >= 10000) eligible[level].push(id);
  }
  function get(id: string): Place {
    if (cache.has(id)) return cache.get(id)!;
    const i = index.get(id)!;
    const [
      key,
      pop,
      home,
      rent,
      income,
      density,
      commute,
      riders,
      walk,
      late,
      vintage,
      politics,
      food,
      clubs,
      airport,
      hubIndex,
      flights,
      airports,
      freeze,
      comfortable,
      snow,
      station,
      snowStation,
      mask,
      mountains,
      peak,
      water,
      games,
      near,
    ] = rows[i];
    const town = towns[i - places.length];
    const county = lookup.get(town ? town[1] : id)!;
    const [code, hub] = air[hubIndex];
    const transit =
      riders == null
        ? null
        : Math.round(
            Math.min(50, riders * 5) + Math.min(50, ((late ?? 0) * 50) / 15),
          );
    const severity =
      freeze == null || snow == null
        ? null
        : Math.round(Math.min(60, freeze * 0.4) + Math.min(40, (snow * 2) / 3));
    const recreation = activities.filter((_, i) => mask & (1 << i));
    const markets = games.map(
      (j) => sports[j][0] + " · " + sports[j][3].split(" ").join(", "),
    );
    const sportsTotal = games.reduce(
      (n, j) => n + sports[j][3].split(" ").length,
      0,
    );
    const p: Place = {
      ...county,
      id: key,
      pop,
      home,
      rent,
      income,
      commute,
      riders,
      walk,
      late,
      vintage,
      politics,
      food,
      clubs,
      airport,
      code,
      hub,
      flights,
      airports,
      freeze,
      comfortable,
      snow,
      station,
      snowStation,
      outdoors: recreation.length,
      recreation,
      mountains,
      peak,
      water,
      markets,
      sports: sportsTotal,
      transit,
      severity,
    };
    if (near)
      p.nearCity = {
        id: near[0],
        name: towns[index.get(near[0])! - places.length][0],
        miles: near[1],
      };
    if (town) {
      p.name = town[0];
      p.parent = town[1];
      p.countyName = county.name;
      p.x = town[2];
      p.y = town[3];
      p.density = density;
    }
    cache.set(id, p);
    return p;
  }
  const byPop = (a: string, b: string) =>
    ranked(index.get(b)!) - ranked(index.get(a)!);

  // Only compute these neighbors when a scorecard opens. Distances are
  // between Census internal points, so ZIP areas may cross municipal limits.
  function nearby(place: Place, level: "town" | "zip") {
    const out: { id: string; miles: number }[] = [];
    const rad = Math.PI / 180,
      lat = place.y * rad;
    for (let i = 0; i < towns.length; i++) {
      const id = idAt(i);
      const [, , x, y] = towns[i];
      if (
        id === place.id ||
        kind(id) !== level ||
        Math.abs(y - place.y) > 0.45 ||
        !ranked(i + places.length)
      )
        continue;
      const h =
        Math.sin(((y - place.y) * rad) / 2) ** 2 +
        Math.cos(lat) *
          Math.cos(y * rad) *
          Math.sin(((x - place.x) * rad) / 2) ** 2;
      const miles = 7917.6 * Math.asin(Math.sqrt(h));
      if (miles <= 30) out.push({ id, miles });
    }
    return out
      .sort((a, b) => a.miles - b.miles)
      .slice(0, 5)
      .map((r) => get(r.id));
  }
  return {
    get,
    eligible,
    nearby,

    byPop,
    idAt,
    has: (id: string) => index.has(id),
  };
}
export type LocalIndex = ReturnType<typeof buildIndex>;
export function evidence(p: Place, k: Key) {
  if (p[k] == null) return "No matching data";
  const local = levelName[kind(p.id)] + " estimate · ACS 2019–23";
  switch (k) {
    case "transit":
      return (
        p.riders +
        "% commute by transit. " +
        (p.late
          ? p.late +
            " weekend vehicle hours per 10k in the urban area on systems running until at least 10 pm weekdays."
          : "No qualifying late and weekend service verified for this point.") +
        " Stop frequency varies."
      );
    case "flights":
      return p.airports?.length
        ? "Domestic routes from " +
            p.airports.join(", ") +
            " within 45 mi · July 2025. Nearest large airport, " +
            p.code +
            ", is " +
            p.airport +
            " mi away."
        : "No qualifying domestic routes within 45 mi";
    case "severity":
      return (
        p.freeze +
        " freezing nights and " +
        p.snow +
        " in of snow per year. Stations " +
        p.station +
        " and " +
        p.snowStation +
        " mi away."
      );
    case "comfortable":
      return "Highs of 60–89°F · NOAA station " + p.station + " mi away";
    case "outdoors":
      return p.recreation?.length
        ? p.recreation.join(", ") + " within 40 mi"
        : "No matching federal listings within 40 mi";
    case "sports":
      return p.markets?.length
        ? p.markets.join(" • ")
        : "No covered team markets within 50 mi";
    case "mountains":
      return p.peak + " · straight-line distance";
    case "airport":
      return p.hub + " · straight-line distance";
    case "politics":
      return p.region + " · Republican share of 2024 two-party vote";
    case "food":
    case "clubs":
      return (p.countyName ?? p.name) + " · establishments per 10,000 people";
    case "summer":
    case "winter":
    case "precip":
      return (p.countyName ?? p.name) + " · NOAA 1991–2020";
    case "water":
      return "Nearest beach or federal water recreation site";
    case "home":
      return local + " · median owner-occupied value";
    default:
      return local;
  }
}
