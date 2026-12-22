import { useState } from "react";
import {
  House,
  CloudSun,
  CarFront,
  UsersRound,
  BriefcaseBusiness,
  TrainFront,
  Plane,
  Snowflake,
  TentTree,
  Mountain,
  Sun,
  Trophy,
  Footprints,
  Waves,
  Utensils,
  Landmark,
  Vote,
  KeyRound,
  CloudRain,
  ThermometerSnowflake,
  Building2,
  ChevronDown,
  SlidersHorizontal,
  RotateCcw,
  X,
  ChevronsLeft,
  ChevronRight,
} from "lucide-react";
import {
  defaults,
  priorities,
  optional,
  goal,
  keys,
  metrics,
  format,
  type Key,
  type Setting,
} from "./score";
import { narrow, update, useStore } from "./store";
const groups = {
  "Your priorities": priorities,
  "Other interests": optional,
  "More filters": keys.filter(
    (k) => !priorities.includes(k) && !optional.includes(k),
  ),
};
const icons = {
  home: House,
  transit: TrainFront,
  flights: Plane,
  severity: Snowflake,
  outdoors: TentTree,
  mountains: Mountain,
  comfortable: Sun,
  sports: Trophy,
  walk: Footprints,
  summer: CloudSun,
  water: Waves,
  food: Utensils,
  clubs: UsersRound,
  vintage: Landmark,
  politics: Vote,
  rent: KeyRound,
  winter: ThermometerSnowflake,
  airport: Plane,
  commute: CarFront,
  precip: CloudRain,
  income: BriefcaseBusiness,
  pop: UsersRound,
  density: Building2,
};
const hints: Partial<Record<Key, string>> = {
  transit: "Usage · nights & weekends",
  severity: "Freezing nights & snow",
  outdoors: "Activity types within 40 mi",
  sports: "Pro & college within 50 mi",
  flights: "Destinations within 45 mi",
  comfortable: "Highs of 60–89°F",
  mountains: "Distance to rugged terrain",
  clubs: "Clubs & fitness centers",
  vintage: "Historic character proxy",
  walk: "Walkability proxy",
  politics: "State vote share",
  food: "Places per 10k residents",
};
function Filter({ k }: { k: Key }) {
  const { prefs, set, layer } = useStore();
  const p = prefs[k];
  const [show, toggle] = useState(false);
  const [name, , min, max, step, , , , , desc] = metrics[k];
  const enabled = p.weight > 0;
  const Icon = icons[k];
  const previous = p.lastWeight || defaults[k].weight || 2;

  const labels = {
    min: "Minimum",
    max: "Maximum",
    target: "Ideal",
    range: "Range",
  };
  function edit(patch: Partial<Setting>) {
    if (patch.weight === 0 && layer === k) update({ layer: "match" });
    if (p.weight && patch.weight === 0) patch.lastWeight = p.weight;
    set(k, patch);
  }
  function slider(end = false) {
    const value = end ? p.end : p.value;
    const floor = end ? p.value : min;
    const limit = !end && p.mode === "range" ? p.end : max;
    const nonlinear = k === "pop" || k === "density";
    const toScale = (n: number) =>
      nonlinear ? Math.pow(n / max, 1 / 3) * 1000 : n;
    const fraction =
      (toScale(value) - toScale(floor)) /
      Math.max(0.001, toScale(limit) - toScale(floor));
    return (
      <input
        type="range"
        aria-label={name + (end ? " upper bound" : "")}
        aria-valuetext={format(k, value)}
        min={toScale(floor)}
        max={toScale(limit)}
        step={nonlinear ? "any" : step}
        value={toScale(value)}
        style={{
          background:
            "linear-gradient(90deg,var(--green) " +
            fraction * 100 +
            "%,#e5e9e6 " +
            fraction * 100 +
            "%)",
        }}
        onChange={(e) => {
          const n = +e.target.value;
          const v = nonlinear
            ? Math.round((max * Math.pow(n / 1000, 3)) / step) * step
            : n;
          edit({ [end ? "end" : "value"]: v, weight: p.weight || previous });
        }}
      />
    );
  }
  return (
    <div className={"filter " + (enabled ? "" : "off")}>
      <div className="prefLine">
        <button
          className="prefName"
          aria-label={name + " settings"}
          aria-expanded={show}
          onClick={() => toggle(!show)}
        >
          <span className="prefIcon">
            <Icon size={17} />
          </span>
          <span className="prefText">
            {name}
            {p.hard && enabled ? " *" : ""}
            <small>{hints[k] ?? metrics[k][1]}</small>
          </span>
          <span className="prefValue">{goal(k, p)}</span>
          <ChevronDown size={13} className={show ? "rotate-180" : ""} />
        </button>
        <button
          role="switch"
          aria-label={name}
          aria-checked={enabled}
          className="switch"
          onClick={() => {
            edit({ weight: enabled ? 0 : previous });
          }}
        />
      </div>
      {(show || k === "home") && (
        <div className="sliderWrap">
          {slider()}
          {p.mode === "range" && slider(true)}
        </div>
      )}
      {show && (
        <div className="advanced">
          <p>{desc}</p>
          {k === "politics" && (
            <div className="flex justify-between text-xs">
              <span>Democratic</span>
              <span>Even</span>
              <span>Republican</span>
            </div>
          )}
          <label>
            Goal
            <select
              value={p.mode}
              onChange={(e) =>
                edit({
                  mode: e.target.value as Setting["mode"],
                  end: Math.max(p.end, p.value),
                })
              }
            >
              {Object.entries(labels).map(([v, n]) => (
                <option value={v} key={v}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label>
            Importance
            <select
              value={p.weight}
              onChange={(e) => edit({ weight: +e.target.value })}
            >
              {[
                "Don’t care",
                "Slightly important",
                "Important",
                "Very important",
                "Extremely important",
              ].map((n, i) => (
                <option value={i} key={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <label>
            Dealbreaker
            <input
              type="checkbox"
              checked={p.hard}
              onChange={() =>
                edit({ hard: !p.hard, weight: p.weight || previous })
              }
            />
          </label>
          {p.hard && p.mode === "target" && (
            <p>Requires an exact match. Choose a range for flexibility.</p>
          )}
        </div>
      )}
    </div>
  );
}
export default function Preferences({ about }: { about: () => void }) {
  const [expanded, expand] = useState(["Your priorities", "Other interests"]);
  const prefs = useStore((s) => s.prefs);
  return (
    <>
      <div className="head">
        <SlidersHorizontal size={19} />
        <h2>Preferences</h2>
        <button
          className="reset"
          onClick={() => {
            update({ prefs: defaults, layer: "match" });
            expand(["Your priorities", "Other interests"]);
          }}
        >
          <RotateCcw size={13} />
          Reset
        </button>
        <button
          className="icon"
          aria-label="Hide preferences"
          onClick={() => update(narrow() ? { panel: null } : { left: false })}
        >
          <ChevronsLeft className="desk" />
          <X className="mobile" />
        </button>
      </div>
      <div className="scroll picks">
        {Object.entries(groups).map(([name, list]) => {
          const open = expanded.includes(name);
          const count = list.filter((k) => prefs[k].weight).length;
          return (
            <section key={name}>
              <button
                className="groupTitle"
                aria-expanded={open}
                onClick={() =>
                  expand(
                    open
                      ? expanded.filter((v) => v !== name)
                      : [...expanded, name],
                  )
                }
              >
                {name}
                {!!count && <small>{count}</small>}
                <ChevronDown size={17} className={open ? "rotate-180" : ""} />
              </button>
              {open && (
                <div className="filters priorities">
                  {list.map((k) => (
                    <Filter key={k} k={k} />
                  ))}
                </div>
              )}
            </section>
          );
        })}
        <button className="how" onClick={about}>
          How scoring works <ChevronRight size={16} />
        </button>
      </div>
    </>
  );
}
