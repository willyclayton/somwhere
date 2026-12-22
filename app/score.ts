export const metrics = {
  home: [
    "Home value",
    "Housing",
    50000,
    1500000,
    5000,
    300000,
    3,
    "max",
    230000,
    "Median value of owner-occupied homes, not a listing price.",
  ],
  rent: [
    "Monthly rent",
    "Housing",
    300,
    3000,
    25,
    1250,
    0,
    "max",
    800,
    "Median gross monthly rent including utilities.",
  ],
  summer: [
    "Summer high",
    "Climate",
    50,
    110,
    1,
    82,
    0,
    "target",
    17,
    "Average daily high from June through August.",
  ],
  winter: [
    "Winter low",
    "Climate",
    -20,
    65,
    1,
    30,
    0,
    "target",
    25,
    "Average daily low from December through February.",
  ],
  precip: [
    "Precipitation",
    "Climate",
    0,
    200,
    1,
    35,
    0,
    "target",
    40,
    "Mean annual precipitation including water from snow.",
  ],
  airport: [
    "Major airport",
    "Transportation",
    0,
    350,
    5,
    50,
    0,
    "max",
    110,
    "Straight-line miles from a representative point to a large US airport with scheduled service.",
  ],
  commute: [
    "Commute",
    "Transportation",
    5,
    60,
    1,
    25,
    0,
    "max",
    20,
    "Mean one-way travel time for workers commuting outside the home.",
  ],
  income: [
    "Household income",
    "Economy",
    25000,
    180000,
    2500,
    70000,
    0,
    "min",
    50000,
    "Median annual household income in 2023 dollars.",
  ],
  pop: [
    "Population",
    "Community",
    0,
    10000000,
    1000,
    50000,
    0,
    "min",
    100000,
    "Estimated number of residents.",
  ],
  density: [
    "Population density",
    "Community",
    0,
    75000,
    10,
    500,
    0,
    "max",
    1000,
    "Estimated residents per square mile of land.",
  ],
  transit: [
    "Public transit",
    "Transportation",
    0,
    100,
    5,
    70,
    3,
    "min",
    70,
    "Access index. Up to 50 points for local transit use (10% of workers) and 50 for weekend service on systems running until at least 10 pm on weekdays (15 vehicle hours per 10,000 people). No schedule credit without a qualifying report.",
  ],
  flights: [
    "Nonstop flights",
    "Transportation",
    0,
    225,
    5,
    60,
    3,
    "min",
    75,
    "Distinct domestic destinations from airports within 45 miles. At least four completed flights on a route in July 2025.",
  ],
  severity: [
    "Winter severity",
    "Climate",
    0,
    100,
    5,
    25,
    3,
    "max",
    50,
    "Lower is milder. A 0–100 index with up to 60 points for 150 freezing nights and 40 for 60 inches of snow per year. Ice is not measured.",
  ],
  outdoors: [
    "Outdoor variety",
    "Outdoors",
    0,
    15,
    1,
    10,
    3,
    "min",
    12,
    "Distinct activity types at federal recreation sites within 40 miles. A rough hour’s reach, measured in a straight line.",
  ],
  mountains: [
    "Mountains",
    "Outdoors",
    0,
    250,
    5,
    30,
    3,
    "max",
    125,
    "Miles to a USGS mountain or peak with at least 300 m of nearby relief in NOAA terrain data. Trails and ski access vary.",
  ],
  comfortable: [
    "Mild days",
    "Climate",
    0,
    365,
    5,
    210,
    3,
    "min",
    150,
    "Average days per year with highs of 60–89°F. Rain, humidity and wind can affect comfort.",
  ],
  sports: [
    "Live sports",
    "Lifestyle",
    0,
    30,
    1,
    5,
    3,
    "min",
    6,
    "US teams within 50 miles of a home market. Includes NFL, NBA, NHL, MLB, MLS and Power Four football plus Notre Dame.",
  ],
  walk: [
    "Walk to work",
    "Transportation",
    0,
    60,
    1,
    10,
    0,
    "min",
    10,
    "Local share of workers who walk to work. A walkability proxy, not a measure of sidewalk quality.",
  ],
  water: [
    "Water access",
    "Outdoors",
    0,
    200,
    5,
    15,
    0,
    "max",
    65,
    "Miles to a named beach or federal site listing boating, paddling or swimming.",
  ],
  food: [
    "Dining & bars",
    "Lifestyle",
    0,
    100,
    1,
    25,
    0,
    "min",
    25,
    "County restaurants, eating places and bars per 10,000 residents in 2023. Measures availability, not quality.",
  ],
  clubs: [
    "Social options",
    "Lifestyle",
    0,
    20,
    1,
    5,
    0,
    "min",
    5,
    "County civic and social organizations plus fitness and recreation centers per 10,000 residents.",
  ],
  vintage: [
    "Older housing",
    "Housing",
    1940,
    2023,
    1,
    1960,
    0,
    "max",
    50,
    "Median year homes were built. A partial indicator of historic character.",
  ],
  politics: [
    "Political fit",
    "Community",
    0,
    100,
    1,
    50,
    0,
    "target",
    30,
    "Republican share of the state’s 2024 two-party presidential vote. 0 is fully Democratic, 50 is evenly split and 100 is fully Republican. Local views can differ.",
  ],
} as const;
export type Key = keyof typeof metrics;
export const keys = Object.keys(metrics) as Key[];
export type Place = {
  id: string;
  name: string;
  state: string;
  region: string;
  x: number;
  y: number;
  hub: string;
  code: string;
  parent?: string;
  countyName?: string;
  nearCity?: { id: string; name: string; miles: number };
  riders?: number | null;
  late?: number | null;
  freeze?: number | null;
  snow?: number | null;
  station?: number;
  snowStation?: number;
  peak?: string;
  recreation?: string[];
  markets?: string[];
  airports?: string[];
  high?: number[];
  low?: number[];
} & Record<Key, number | null | undefined>;
export type Mode =
  | "min"
  | "max"
  | "target"
  | "range"
  | "higher"
  | "lower"
  | "distance"
  | "category";
export type Setting = {
  mode: Mode;
  value: number;
  end: number;
  weight: number;
  lastWeight?: number;
  hard: boolean;
};
export type Profile = Record<Key, Setting>;
export const defaults = Object.fromEntries(
  keys.map((key) => {
    const [, , , max, step, value, weight, mode] = metrics[key];
    return [
      key,
      {
        mode,
        value,
        weight,
        end: Math.min(max, value + step * 5),
        hard: false,
      },
    ];
  }),
) as Profile;
export const colors = [
  "#e88b7b",
  "#f5b573",
  "#f3d875",
  "#acd679",
  "#54b783",
  "#09754f",
];
export const failed = "#a3aaa9",
  missing = "#e5e7e5";
export function color(score: number | null, fail = false) {
  if (fail) return failed;
  return score == null
    ? missing
    : colors[Math.max(0, Math.min(5, Math.floor(score / 10) - 4))];
}
export function format(k: Key, x?: number | null, short = false) {
  if (x == null) return "—";
  if (k === "vintage") return String(x);
  const n = x.toLocaleString("en-US", {
    notation: short && x >= 10000 ? "compact" : "standard",
    maximumFractionDigits: 1,
  });
  if (["home", "rent", "income"].includes(k)) return "$" + n;
  return (
    n +
    (
      {
        summer: "°F",
        winter: "°F",
        airport: " mi",
        commute: " min",
        density: "/mi²",
        precip: " in",
        pop: "",
        transit: "/100",
        flights: "",
        severity: "/100",
        outdoors: "",
        mountains: " mi",
        comfortable: " days",
        sports: "",
        walk: "%",
        water: " mi",
        food: "",
        clubs: "",
        politics: "% R",
      } as Partial<Record<Key, string>>
    )[k]
  );
}
export function compatibility(
  x: number,
  p: Setting,
  scale: number,
  lo = 0,
  hi = 100,
) {
  const delta = x - p.value;
  let gap = 0;
  switch (p.mode) {
    case "min":
      gap = Math.max(0, -delta);
      break;
    case "max":
      gap = Math.max(0, delta);
      break;
    case "target":
      gap = Math.abs(delta);
      break;
    case "range":
      gap = Math.max(0, -delta, x - p.end);
      break;
    case "category":
      return x === p.value ? 100 : 0;
    case "higher":
      gap = hi - x;
      scale = hi - lo;
      break;
    case "lower":
      gap = x - lo;
      scale = hi - lo;
      break;
    case "distance":
      return 100 * Math.pow(2, -Math.max(x, 0) / Math.max(1, p.value));
  }
  return 100 * Math.max(0, Math.min(1, 1 - gap / scale));
}
const paired: Partial<Record<Key, Key>> = {
  home: "rent",
  rent: "home",
  pop: "density",
  density: "pop",
  severity: "winter",
  winter: "severity",
  flights: "airport",
  airport: "flights",
};
export function evaluate(place: Place, prefs: Profile) {
  let available = 0,
    total = 0,
    sum = 0,
    fail = false,
    unverified = false;
  const parts: Partial<Record<Key, number>> = {};
  const entries: Key[] = [];
  const weights: Partial<Record<Key, number>> = {};
  for (const k of keys) {
    const p = prefs[k];
    if (!p.weight) continue;
    // Cap correlated pairs at the stronger preference's importance.
    const pair = paired[k];
    const other = pair ? prefs[pair].weight : 0;
    const weight = (p.weight * Math.max(p.weight, other)) / (p.weight + other);
    total += weight;
    const x = place[k];
    if (x == null) {
      if (p.hard) unverified = true;
      continue;
    }
    const m = metrics[k];
    const score = compatibility(x, p, m[8], m[2], m[3]);
    weights[k] = weight;
    parts[k] = score;
    entries.push(k);
    if (p.hard && score < 100) fail = true;
    sum += weight * score;
    available += weight;
  }
  const coverage = total ? available / total : 0;
  const raw = available && !fail && !unverified ? sum / available : null;
  const score =
    raw == null ? null : Math.min(coverage < 1 ? 99 : 100, Math.round(raw));
  const confidence =
    coverage < 1 ? "Limited" : entries.length < 3 ? "Narrow" : "Broad";
  entries.sort((a, b) => parts[b]! - parts[a]!);
  return {
    place,
    score,
    raw,
    fail,
    coverage,
    weights,
    available,
    parts,
    entries,
    confidence,
    unverified,
  };
}
export type Result = ReturnType<typeof evaluate>;
export function rank(results: Result[], sort: Key | "match", diverse: boolean) {
  const list = results.filter(
    (r) =>
      r.raw != null &&
      r.coverage >= 1 &&
      (sort === "match" || r.place[sort] != null),
  );
  list.sort(
    (a, b) =>
      (sort === "match"
        ? 0
        : (a.place[sort]! - b.place[sort]!) * (descending(sort) ? -1 : 1)) ||
      b.raw! - a.raw! ||
      a.place.id.localeCompare(b.place.id),
  );
  const seen = new Set<string>();
  return diverse
    ? list.filter(
        ({ place }) => !seen.has(place.state) && seen.add(place.state),
      )
    : list;
}

export const priorities: Key[] = [
  "home",
  "transit",
  "flights",
  "severity",
  "outdoors",
  "mountains",
  "comfortable",
  "sports",
];
export const optional: Key[] = [
  "walk",
  "summer",
  "water",
  "food",
  "clubs",
  "vintage",
  "politics",
];
export const descending = (k: Key) =>
  metrics[k][7] === "min" || k === "density";
export function goal(k: Key, p: Setting) {
  const val = format(k, p.value, k === "pop" || k === "density");
  return p.mode === "range"
    ? val + " – " + format(k, p.end, true)
    : (p.mode === "min" ? "≥ " : p.mode === "max" ? "≤ " : "") + val;
}
