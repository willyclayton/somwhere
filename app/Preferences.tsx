import { useState, useRef, useImperativeHandle, type Ref } from "react";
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
  Search,
  Undo2,
} from "lucide-react";
import {
  defaults,
  priorities,
  goal,
  keys,
  metrics,
  format,
  type Key,
  type Setting,
} from "./score";
import { narrow, update, useStore } from "./store";
const categories = [
  "Housing",
  "Transportation",
  "Climate",
  "Outdoors",
  "Lifestyle",
  "Community",
  "Economy",
];
const searchTerms: Partial<Record<Key, string>> = {
  home: "buy purchase price budget property affordability",
  rent: "lease apartment cost affordability budget",
  transit: "buses train metro subway rail bus frequency weekend night",
  winter: "cold temperature weather",
  summer: "heat hot temperature weather",
  precip: "rain weather rainfall",
  severity: "ice snow cold winter weather frost",
  comfortable: "sun temperature outdoor weather",
  mountains: "mountain ski skiing hiking elevation",
  outdoors: "camp hiking biking trails fishing adventure",
  flights: "airport planes travel airlines",
  walk: "walkability walking walkable",
  food: "restaurants bars nightlife",
  sports: "football college baseball basketball soccer hockey",
  vintage: "historic character age",
  water: "beach lake river boating",
  politics: "elections democrat republican political",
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
  home: "Owner-occupied homes",
  transit: "Late & weekend service",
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
function Filter({ k, onDisable }: { k: Key; onDisable: (k: Key) => void }) {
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
    if (p.weight && patch.weight === 0) {
      patch.lastWeight = p.weight;
      onDisable(k);
    }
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
          backgroundImage:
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
          aria-label={name + " settings, " + goal(k, p)}
          aria-expanded={show}
          onClick={(event) => {
            toggle(!show);
            if (!show) {
              const entry = event.currentTarget.closest(".filter");
              requestAnimationFrame(() =>
                entry?.scrollIntoView({ block: "nearest" }),
              );
            }
          }}
        >
          <span className="prefIcon">
            <Icon size={17} />
          </span>
          <span className="prefText">
            {name}
            {p.hard && enabled && (
              <span className="mandatory" title="Dealbreaker">
                {" "}
                *
              </span>
            )}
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
export default function Preferences({
  about,
  ref,
}: {
  about: () => void;
  ref: Ref<{ browse: () => void }>;
}) {
  const [all, browse] = useState(false);
  const [query, search] = useState("");
  const [removed, remember] = useState<Key | null>(null);
  const [beforeReset, restore] = useState<typeof defaults | null>(null);
  const { prefs, set } = useStore();
  const scroll = useRef<HTMLDivElement>(null);
  const active = [
    ...priorities,
    ...keys.filter((k) => !priorities.includes(k)),
  ].filter((k) => prefs[k].weight > 0);
  const words = query.toLowerCase().trim().split(/\s+/);
  const matching = keys.filter((k) =>
    words.every((word) =>
      [metrics[k][0], metrics[k][1], hints[k], searchTerms[k]]
        .join(" ")
        .toLowerCase()
        .includes(word),
    ),
  );
  function change(next: boolean) {
    browse(next);
    search("");
    remember(null);
    restore(null);
    scroll.current?.scrollTo(0, 0);
  }
  useImperativeHandle(ref, () => ({ browse: () => change(true) }));
  function row(k: Key) {
    return (
      <Filter
        key={k}
        k={k}
        onDisable={(k) => {
          if (!all) remember(k);
        }}
      />
    );
  }
  return (
    <>
      <div className="head">
        <SlidersHorizontal size={19} />
        <h2>Preferences</h2>
        <button
          className="reset"
          title="Restore the eight starting preferences"
          onClick={() => {
            update({ prefs: defaults, layer: "match" });
            change(false);
            restore(prefs);
          }}
        >
          <RotateCcw size={14} />
          Reset
        </button>
        <button
          className="icon"
          aria-label="Hide preferences"
          title="Hide preferences"
          onClick={() =>
            update(
              narrow()
                ? { panel: null, focus: null, selected: "" }
                : { left: false },
            )
          }
        >
          <ChevronsLeft className="desk" />
          <X className="mobile" />
        </button>
      </div>
      <div className="prefTools">
        <div className="level" role="group" aria-label="Show preferences">
          <button aria-pressed={!all} onClick={() => change(false)}>
            Active <small>{active.length}</small>
          </button>
          <button aria-pressed={all} onClick={() => change(true)}>
            All filters <small>{keys.length}</small>
          </button>
        </div>
        {all ? (
          <div className="filterSearch">
            <Search size={16} />
            <input
              type="text"
              enterKeyHint="done"
              onKeyDown={(event) => {
                if (event.key === "Enter") event.currentTarget.blur();
                if (event.key === "Escape") search("");
              }}
              aria-label="Find a filter"
              placeholder="Search filters, e.g. rent or snow"
              value={query}
              onChange={(e) => {
                search(e.target.value);
                scroll.current?.scrollTo(0, 0);
              }}
            />
            {query && (
              <button
                aria-label="Clear filter search"
                onClick={() => search("")}
              >
                <X size={15} />
              </button>
            )}
          </div>
        ) : beforeReset && prefs === defaults && beforeReset !== defaults ? (
          <div className="undoLine" role="status">
            Preferences reset
            <button
              onClick={() => {
                update({ prefs: beforeReset });
                restore(null);
              }}
            >
              <Undo2 size={14} />
              Undo
            </button>
          </div>
        ) : removed && !prefs[removed].weight ? (
          <div className="undoLine" role="status">
            <span>{metrics[removed][0]} off</span>
            <button
              onClick={() => {
                set(removed, { weight: prefs[removed].lastWeight || 2 });
                remember(null);
              }}
            >
              <Undo2 size={14} /> Undo
            </button>
          </div>
        ) : (
          <p>Select a filter to adjust its goal or importance.</p>
        )}
      </div>
      <div className="scroll picks" ref={scroll} key={String(all)}>
        {!all && <div className="priorities">{active.map(row)}</div>}
        {all &&
          categories.map((category) => {
            const entries = matching.filter((k) => metrics[k][1] === category);
            return (
              entries.length > 0 && (
                <section key={category}>
                  <h3 className="groupTitle">{category}</h3>
                  <div className="priorities">{entries.map(row)}</div>
                </section>
              )
            );
          })}
        {all && !matching.length && (
          <div className="empty">
            No filters found.
            <button className="how" onClick={() => search("")}>
              Show all filters
            </button>
          </div>
        )}
        {!all && (
          <>
            {!active.length && (
              <div className="empty">
                Choose a filter to start ranking places.
              </div>
            )}
            <button className="browse" onClick={() => change(true)}>
              <Search size={15} />
              Browse all filters <ChevronRight size={15} />
            </button>
          </>
        )}
        <button className="how" onClick={about}>
          How scoring works <ChevronRight size={16} />
        </button>
      </div>
    </>
  );
}
