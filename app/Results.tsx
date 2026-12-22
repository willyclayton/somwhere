import { useState } from "react";
import {
  Bookmark,
  House,
  KeyRound,
  X,
  ChevronsRight,
  ArrowDownWideNarrow,
  ChevronRight,
  ArrowLeft,
  Plane,
  Sun,
  UsersRound,
  Map as MapIcon,
} from "lucide-react";
import { coords, type Atlas } from "./geo";
import { format, metrics, keys, type Result, type Place } from "./score";
import { useStore, openPlace, narrow, update, type Layer } from "./store";

export function Save({ id }: { id: string }) {
  const saved = useStore((s) => s.saved.includes(id)),
    save = useStore((s) => s.save);
  return (
    <button
      title={saved ? "Remove bookmark" : "Save county"}
      aria-label={saved ? "Remove bookmark" : "Save county"}
      aria-pressed={saved}
      className="icon save"
      onClick={() => save(id)}
    >
      <Bookmark fill={saved ? "currentColor" : "none"} />
    </button>
  );
}
function StateIcon({ place, atlas }: { place: Place; atlas: Atlas }) {
  const { d, view } = atlas.stateShapes[place.id.slice(0, 2)];
  const [x, y] = coords(place);
  return (
    <svg aria-hidden viewBox={view} className="stateArt">
      <path
        d={d}
        fillRule="evenodd"
        fill="#84bc9e"
        stroke="#70a98d"
        strokeWidth=".55"
        vectorEffect="non-scaling-stroke"
      />
      <circle
        cx={x}
        cy={y}
        r={Math.max(...view.split(" ").slice(2).map(Number)) * 0.076}
        fill="#064b38"
        stroke="white"
        vectorEffect="non-scaling-stroke"
        strokeWidth="1.25"
      />
    </svg>
  );
}
function matches(r: Result) {
  const best = r.entries.filter((k) => r.parts[k]! >= 70).slice(0, 3);
  const worst = r.entries.at(-1);
  return (
    <div className="reasons">
      {best.length > 0 && (
        <p>
          <b>Strongest</b> {best.map((k) => metrics[k][0]).join(", ")}
        </p>
      )}
      {worst && r.parts[worst]! < 100 && (
        <p>
          <b>Trade-off</b> {metrics[worst][0]} · {Math.round(r.parts[worst]!)}%
          match
        </p>
      )}
    </div>
  );
}
function Card({ r, i, atlas }: { r: Result; i: number; atlas: Atlas }) {
  const p = r.place;
  const [more, toggle] = useState(false);
  return (
    <article>
      <button className="card" onClick={() => openPlace(p)}>
        <div className="cardtop">
          <div className="stamp">
            <StateIcon place={p} atlas={atlas} />
            {i > 0 && <small>{i}</small>}
          </div>
          <div className="title">
            <h3>{p.name}</h3>
            <span>{p.region}</span>
          </div>
        </div>
        <div className="facts">
          <strong>
            {r.fail
              ? "Excluded"
              : r.score == null
                ? "No score"
                : r.score + "% match"}
          </strong>
          <span>
            <House />
            {format("home", p.home, true)}
          </span>
          <span>
            <KeyRound />
            {format("rent", p.rent)}
          </span>
        </div>
      </button>
      <Save id={p.id} />
      <button
        className="more"
        aria-label={"More about " + p.name}
        aria-expanded={more}
        onClick={() => toggle(!more)}
      >
        <ChevronDownIcon open={more} />
      </button>
      {more && (
        <div className="extra">
          <div className="flex gap-2 items-center">
            <UsersRound size={14} />
            {format("pop", p.pop, true)}
            <Sun size={14} />
            {format("summer", p.summer)} summer · {format("winter", p.winter)}{" "}
            winter
          </div>
          {matches(r)}
        </div>
      )}
    </article>
  );
}
function ChevronDownIcon({ open }: { open: boolean }) {
  return (
    <ChevronRight size={15} className={open ? "-rotate-90" : "rotate-90"} />
  );
}
function Chart({ p }: { p: Place }) {
  const [month, set] = useState(6);
  if (!p.high || !p.low) return null;
  const lo = Math.min(...p.low),
    hi = Math.max(...p.high);
  return (
    <div className="chart">
      <h4>Monthly temperatures</h4>
      <p>
        {new Date(2020, month, 1).toLocaleDateString("en-US", {
          month: "long",
        })}{" "}
        · {p.low[month]}° to {p.high[month]}°F
      </p>
      <div className="bars">
        {p.low.map((x, i) => (
          <button
            key={i}
            aria-label={
              "Month " + (i + 1) + " low " + x + " high " + p.high![i]
            }
            onPointerEnter={() => set(i)}
            onFocus={() => set(i)}
            onClick={() => set(i)}
            className={i === month ? "active" : ""}
          >
            <span
              style={{
                bottom: 20 + (82 * (x - lo)) / (hi - lo),
                height: (82 * (p.high![i] - x)) / (hi - lo),
              }}
            />
            {"JFMAMJJASOND"[i]}
          </button>
        ))}
      </div>
    </div>
  );
}
function Detail({
  r,
  nearby,
  about,
}: {
  r: Result;
  nearby: () => void;
  about: () => void;
}) {
  const { prefs } = useStore();
  const p = r.place;
  return (
    <>
      <div className="head">
        <button
          className="icon"
          aria-label="Back to matches"
          onClick={() => update({ panel: "results", selected: "" })}
        >
          <ArrowLeft />
        </button>
        <h2>County profile</h2>
        <Save id={p.id} />
        <button
          className="icon"
          aria-label="Close profile"
          onClick={() => update({ right: false, panel: null, selected: "" })}
        >
          <X />
        </button>
      </div>
      <div className="scroll detail" key={p.id}>
        <h2>{p.name}</h2>
        <p>
          {p.region} · {format("pop", p.pop)} residents
        </p>
        <div className="summary">
          <h2>
            {r.fail
              ? "Dealbreaker failed"
              : r.score == null
                ? "No score"
                : r.score + "% match"}
          </h2>
          <p>
            {Math.round(r.coverage * 100)}% coverage · {r.confidence} confidence
          </p>
          {r.unverified && <p>Dealbreaker data unavailable</p>}
          {matches(r)}
        </div>
        <button className="outline" onClick={nearby}>
          <MapIcon size={16} />
          Explore nearby towns
        </button>
        {[...new Set(keys.map((k) => metrics[k][1]))].map((group) => {
          const list = keys.filter((k) => metrics[k][1] === group);
          const active = list.filter((k) => r.parts[k] != null);
          const weight = active.reduce((sum, k) => sum + prefs[k].weight, 0);
          return (
            <section key={group}>
              <h4>
                {group}
                {!!weight && (
                  <span>
                    {Math.round(
                      active.reduce(
                        (sum, k) => sum + r.parts[k]! * prefs[k].weight,
                        0,
                      ) / weight,
                    )}
                    %
                  </span>
                )}
              </h4>
              {list.map((k) => (
                <div key={k} title={metrics[k][9]} className="metric">
                  <div className="flex justify-between">
                    <span>{metrics[k][0]}</span>
                    <b>{format(k, p[k])}</b>
                  </div>
                  {r.parts[k] != null && (
                    <div
                      className="bar"
                      title={Math.round(r.parts[k]!) + "% match"}
                    >
                      <i style={{ width: r.parts[k] + "%" }} />
                    </div>
                  )}
                  {prefs[k].weight > 0 &&
                    prefs[k].hard &&
                    r.parts[k] !== 100 && (
                      <small>
                        Dealbreaker{" "}
                        {r.parts[k] == null ? "unverified" : "failed"}
                      </small>
                    )}
                  {k === "airport" && (
                    <p>
                      <Plane size={13} />
                      {p.hub} · direct distance
                    </p>
                  )}
                </div>
              ))}
              {group === "Climate" && <Chart p={p} />}
            </section>
          );
        })}
        <p>ACS 2019–23 · NOAA 1991–2020 · OurAirports</p>
        <button className="how" onClick={about}>
          Sources and methodology <ChevronRight size={16} />
        </button>
      </div>
    </>
  );
}
export default function Results({
  list,
  atlas,
  results,
  about,
  nearby,
  all,
}: {
  list: Result[];
  atlas: Atlas;
  results: Map<string, Result>;
  about: () => void;
  nearby: () => void;
  all: () => void;
}) {
  const { panel, saved, selected, sort, diverse } = useStore();
  const [show, toggle] = useState(false);
  const bookmarks = panel === "saved";
  const cards = bookmarks
    ? saved.map((id) => results.get(id)).filter((r): r is Result => !!r)
    : list.slice(0, 20);
  if (panel === "detail" && results.has(selected))
    return <Detail r={results.get(selected)!} nearby={nearby} about={about} />;
  return (
    <>
      <div className="head">
        {bookmarks && (
          <button
            className="icon"
            aria-label="Back to results"
            onClick={() => update({ panel: "results" })}
          >
            <ArrowLeft />
          </button>
        )}
        <h2>{bookmarks ? "Saved places" : "Top matches"}</h2>
        {!bookmarks && (
          <button
            className="icon"
            aria-label="Sort results"
            title="Sort and diversify"
            aria-expanded={show}
            onClick={() => toggle(!show)}
          >
            <ArrowDownWideNarrow />
          </button>
        )}
        <button
          className="icon"
          aria-label="Hide results"
          onClick={() => update(narrow() ? { panel: null } : { right: false })}
        >
          <ChevronsRight className="desk" />
          <X className="mobile" />
        </button>
      </div>
      {!bookmarks && show && (
        <div className="advanced sort">
          <label>
            Sort by
            <select
              value={sort}
              onChange={(e) => update({ sort: e.target.value as Layer })}
            >
              <option value="match">Match score</option>
              {keys.map((k) => (
                <option value={k} key={k}>
                  {metrics[k][0]}{" "}
                  {["income", "pop", "density"].includes(k) ? "↓" : "↑"}
                </option>
              ))}
            </select>
          </label>
          <label>
            One per state
            <input
              type="checkbox"
              checked={diverse}
              onChange={() => update({ diverse: !diverse })}
            />
          </label>
        </div>
      )}
      <div className="scroll cards" key={panel + sort + diverse}>
        {cards.map((r, i) => (
          <Card
            key={r.place.id}
            atlas={atlas}
            r={r}
            i={bookmarks ? 0 : i + 1}
          />
        ))}
        {!cards.length && (
          <div className="empty">
            {bookmarks
              ? "Use the bookmark on any county to save it here."
              : "No complete matches. Enable a preference or relax a dealbreaker."}
          </div>
        )}
      </div>
      {!bookmarks && (
        <div className="foot">
          <button className="outline" onClick={all}>
            View all {list.length.toLocaleString("en-US")} matches{" "}
            <ChevronRight size={16} />
          </button>
        </div>
      )}
    </>
  );
}
