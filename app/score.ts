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
    2,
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
    3,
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
    2,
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
    3,
    "max",
    110,
    "Straight-line miles from a county interior point to a large US airport with scheduled service.",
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
    2,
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
  "#eb8271",
  "#f4ad69",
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
export function evaluate(place: Place, prefs: Profile) {
  let available = 0,
    total = 0,
    sum = 0,
    fail = false,
    unverified = false;
  const parts: Partial<Record<Key, number>> = {};
  const entries: Key[] = [];
  for (const k of keys) {
    const p = prefs[k];
    if (!p.weight) continue;
    // Cap correlated pairs at the stronger preference's importance.
    const pair = (
      { home: "rent", rent: "home", pop: "density", density: "pop" } as Partial<
        Record<Key, Key>
      >
    )[k];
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
        : (a.place[sort]! - b.place[sort]!) *
          (["pop", "income", "density"].includes(sort) ? -1 : 1)) ||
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
