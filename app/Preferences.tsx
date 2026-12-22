import { useState } from "react";
import {
  House,
  CloudSun,
  CarFront,
  UsersRound,
  BriefcaseBusiness,
  ChevronDown,
  SlidersHorizontal,
  RotateCcw,
  X,
  ChevronsLeft,
  Settings2,
  ChevronRight,
} from "lucide-react";
import {
  defaults,
  keys,
  metrics,
  format,
  type Key,
  type Setting,
} from "./score";
import { narrow, update, useStore } from "./store";
const groups = {
  Housing: House,
  Climate: CloudSun,
  Transportation: CarFront,
  Economy: BriefcaseBusiness,
  Community: UsersRound,
};
function Filter({ k }: { k: Key }) {
  const { prefs, set, layer } = useStore();
  const p = prefs[k];
  const [show, toggle] = useState(false);
  const [name, , min, max, step, , , , , desc] = metrics[k];
  const enabled = p.weight > 0;
  const labels = {
    min: "Minimum",
    max: "Maximum",
    target: "Ideal",
    range: "Range",
  };
  function edit(patch: Partial<Setting>) {
    if (patch.weight === 0 && layer === k) update({ layer: "match" });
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
          edit({ [end ? "end" : "value"]: v, weight: p.weight || 2 });
        }}
      />
    );
  }
  return (
    <div className={"filter " + (enabled ? "" : "off")}>
      <div className="flex items-center gap-2">
        <button
          role="switch"
          aria-label={name}
          aria-checked={enabled}
          className="switch"
          onClick={() => edit({ weight: enabled ? 0 : 2 })}
        />
        <button
          className="setting"
          aria-label={name + " settings"}
          aria-expanded={show}
          onClick={() => toggle(!show)}
        >
          {name}
          {p.hard && enabled ? " *" : ""} <Settings2 size={13} />
        </button>
        <button
          className="value"
          title="Edit preference"
          onClick={() => toggle(!show)}
        >
          {p.mode === "range"
            ? format(k, p.value, true) + "–" + format(k, p.end, true)
            : (p.mode === "max" ? "≤ " : p.mode === "min" ? "≥ " : "") +
              format(k, p.value, k === "pop" || k === "density")}
        </button>
      </div>
      {slider()}
      {p.mode === "range" && slider(true)}
      {show && (
        <div className="advanced">
          <p>{desc}</p>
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
              onChange={() => edit({ hard: !p.hard })}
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
  const [expanded, expand] = useState(["Housing", "Climate"]);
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
            expand(["Housing", "Climate"]);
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
      <div className="scroll">
        {Object.entries(groups).map(([name, Icon]) => {
          const open = expanded.includes(name),
            list = keys.filter((k) => metrics[k][1] === name);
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
                <span className="glyph">
                  <Icon size={18} />
                </span>
                {name}
                {!!count && <small>{count}</small>}
                <ChevronDown size={17} className={open ? "rotate-180" : ""} />
              </button>
              {open && (
                <div className="filters">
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
