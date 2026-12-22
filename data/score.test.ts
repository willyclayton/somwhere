import { gunzipSync } from "node:zlib";
import { buildIndex } from "../app/local.ts";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  compatibility,
  evaluate,
  rank,
  defaults,
  keys,
  color,
  colors,
  type Mode,
  type Place,
  type Profile,
} from "../app/score.ts";
const raw = JSON.parse(readFileSync("public/counties.json", "utf8")) as Place[];
const index = buildIndex(
  raw,
  JSON.parse(readFileSync("public/search.json", "utf8")),
  JSON.parse(gunzipSync(readFileSync("public/places.bin")).toString()),
);
const places = raw.map((p) => index.get(p.id));
const sample = places.find((p) => p.id === "01003")!;
function disabled() {
  const prefs = structuredClone(defaults);
  for (const k of keys) prefs[k].weight = 0;
  return prefs;
}
test("all eight compatibility modes are bounded", () => {
  for (const [mode, expected] of Object.entries({
    min: 100,
    max: 50,
    range: 100,
    target: 50,
    higher: 75,
    lower: 25,
    category: 0,
    distance: 100 * 2 ** -1.5,
  })) {
    const p = { ...defaults.home, value: 50, end: 75, mode: mode as Mode };
    assert.equal(compatibility(75, p, 50), expected);
    for (const x of [0, 25, 50, 75, 100, 500])
      assert.ok(compatibility(x, p, 50) >= 0 && compatibility(x, p, 50) <= 100);
  }
});
test("weighted mean, disabled metrics, hard failures and missing data", () => {
  const prefs = disabled();
  assert.equal(evaluate(sample, prefs).score, null);
  prefs.home.weight = 3;
  prefs.airport.weight = 1;
  const county = { ...sample, home: 200000, airport: 160 };
  assert.equal(evaluate(county, prefs).score, 75);
  const partial = evaluate({ ...county, airport: null }, prefs);
  assert.equal(partial.coverage, 0.75);
  assert.ok(partial.score! < 100);
  assert.equal(rank([partial], "match", false).length, 0);
  prefs.airport.hard = true;
  assert.equal(evaluate(county, prefs).fail, true);
  assert.equal(evaluate(county, prefs).score, null);
  assert.equal(evaluate({ ...county, airport: null }, prefs).unverified, true);
  prefs.airport.weight = 0;
  assert.equal(evaluate(county, prefs).score, 100);
});
test("paired housing preferences share a weight budget", () => {
  const p: Profile = disabled();
  p.rent.weight = 2;
  p.home.weight = 2;
  p.airport.weight = 2;
  assert.equal(
    evaluate({ ...sample, home: 100000, rent: 1000, airport: 300 }, p).score,
    50,
  );
});
test("thresholds include endpoints and missing is distinct", () => {
  assert.deepEqual(
    [0, 50, 60, 70, 80, 90].map((i) => color(i)),
    colors,
  );
  assert.notEqual(color(null), color(0));
  assert.notEqual(color(100, true), color(null));
});
test("checked-in export has 3,144 unique, joined geographies and finite scores", () => {
  const topo = JSON.parse(readFileSync("public/us.json", "utf8"));
  assert.equal(places.length, 3144);
  assert.equal(new Set(places.map((p) => p.id)).size, 3144);
  assert.equal(new Set(places.map((p) => p.state)).size, 51);
  assert.deepEqual(
    places.map((p) => p.id),
    topo.objects.counties.geometries.map(
      (g: { properties: { id: string } }) => g.properties.id,
    ),
  );
  assert.equal(sample.pop, 239945);
  assert.equal(sample.home, 287000);
  const matches = places.map((p) => evaluate(p, defaults));
  for (const r of matches) {
    assert.match(r.place.id, /^\d{5}$/);
    assert.ok(r.score == null || (r.score >= 0 && r.score <= 100));
  }
  const list = rank(matches, "match", false);
  assert.ok(list.length > 3000);
  assert.deepEqual(
    rank([...matches].reverse(), "match", false).map((r) => r.place.id),
    list.map((r) => r.place.id),
  );
  const unique = rank(matches, "home", true);
  assert.equal(new Set(unique.map((r) => r.place.state)).size, unique.length);
});

test("the eight selected goals are active and the other controls are opt-in", () => {
  assert.deepEqual(
    keys.filter((k) => defaults[k].weight > 0),
    [
      "home",
      "transit",
      "flights",
      "severity",
      "outdoors",
      "mountains",
      "comfortable",
      "sports",
    ],
  );
  const prefs = structuredClone(defaults);
  const seattle = index.get("t5363000");
  const baseline = evaluate(seattle, prefs);
  assert.equal(baseline.entries.length, 8);
  assert.ok(baseline.parts.home === 0);
  prefs.home.weight = 0;
  assert.ok(evaluate(seattle, prefs).score! > baseline.score!);
  prefs.water.weight = 4;
  const adjusted = evaluate(seattle, prefs);
  assert.ok(adjusted.entries.includes("water"));
  assert.ok(!adjusted.entries.includes("home"));
  const points = adjusted.entries.reduce(
    (total, k) =>
      total + (adjusted.weights[k]! * adjusted.parts[k]!) / adjusted.available,
    0,
  );
  assert.equal(Math.round(points), adjusted.score);
});
test("town, ZIP and county scorecards use their own ACS observations and nearby data", () => {
  const city = index.get("t5363000"),
    zip = index.get("z98101"),
    king = index.get("53033");
  assert.equal(city.name, "Seattle");
  assert.equal(city.parent, king.id);
  assert.equal(city.pop, 741440);
  assert.equal(city.home, 912100);
  assert.equal(city.riders, 13.9);
  assert.equal(city.late, 28.62);
  assert.equal(city.flights, 80);
  assert.equal(city.freeze, 25);
  assert.equal(city.snow, 3.8);
  assert.equal(city.summer, king.summer);
  assert.equal(zip.home, 741400);
  assert.equal(zip.nearCity?.name, "Seattle");
  assert.ok(index.nearby(city, "zip").some((p) => p.id === zip.id));
  assert.equal(index.get("z96720").pop, 50971);
  assert.notEqual(city.home, king.home);
  assert.notEqual(
    evaluate(city, defaults).score,
    evaluate(king, defaults).score,
  );
});
test("full coverage ranking and optional state diversity apply at both local levels", () => {
  for (const level of ["town", "zip"] as const) {
    const results = index.eligible[level].map((id) =>
      evaluate(index.get(id), defaults),
    );
    const ranked = rank(results, "match", false);
    const diverse = rank(results, "match", true);
    assert.ok(ranked.length > (level === "town" ? 4000 : 9000));
    assert.equal(
      diverse.length,
      new Set(ranked.map((r) => r.place.state)).size,
    );
    assert.equal(diverse[0].place.id, ranked[0].place.id);
    for (const r of ranked) {
      assert.equal(r.coverage, 1);
      assert.ok(r.place.pop! >= 10000);
      assert.equal(r.place.outdoors, r.place.recreation?.length);
      assert.ok(r.place.transit! >= 0 && r.place.transit! <= 100);
      assert.ok(r.place.severity! >= 0 && r.place.severity! <= 100);
    }
  }
});
