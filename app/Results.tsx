import { useState, useEffect, useMemo, useCallback } from "react";
import {
  Bookmark,
  House,
  KeyRound,
  X,
  ChevronsRight,
  ArrowDownWideNarrow,
  ChevronRight,
  ArrowLeft,
  ChevronDown,
  Map as MapIcon,
} from "lucide-react";
import { coords, type Atlas } from "./geo";
import { kind, levelName, evidence, type Level } from "./local";
import {
  evaluate,
  descending,
  goal,
  type Key,
  format,
  metrics,
  keys,
  type Result,
  type Place,
} from "./score";
import {
  useStore,
  preview,
  openPlace,
  narrow,
  update,
  type Layer,
} from "./store";

export function Save({ id }: { id: string }) {
  const saved = useStore((s) => s.saved.includes(id)),
    save = useStore((s) => s.save);
  return (
    <button
      title={saved ? "Remove bookmark" : "Save place"}
      aria-label={saved ? "Remove bookmark" : "Save place"}
      aria-pressed={saved}
      className="icon save"
      onClick={() => save(id)}
    >
      <Bookmark fill={saved ? "currentColor" : "none"} />
    </button>
  );
}
export function StateIcon({ place, atlas }: { place: Place; atlas: Atlas }) {
  const { d, view } = atlas.stateShapes[(place.parent ?? place.id).slice(0, 2)];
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

function why(r: Result) {
  const impact = (k: Key) => r.weights[k]! * (r.parts[k]! - 50);
  const best = r.entries
    .filter((k) => r.parts[k]! >= 70)
    .sort((a, b) => impact(b) - impact(a))
    .slice(0, 3);
  const loss = (k: Key) => r.weights[k]! * (100 - r.parts[k]!);
  const worst = [...r.entries].sort((a, b) => loss(b) - loss(a))[0];
  return { best, worst: worst && loss(worst) > 0 ? worst : null };
}
function highlight(p: Place, k: Key) {
  switch (k) {
    case "flights":
      return p.flights + " nonstop destinations";
    case "sports":
      return p.sports + " nearby teams";
    case "comfortable":
      return p.comfortable + " mild days";
    case "outdoors":
      return p.outdoors + " outdoor activities";
    case "severity":
      return p.snow + " in of snow a year";
    case "transit":
      return "Transit " + format(k, p[k]);
    case "mountains":
      return "Mountains " + format(k, p[k]) + " away";
    case "home":
      return format(k, p[k], true) + " median home value";
    case "rent":
      return format(k, p[k], true) + " median rent";
    default:
      return metrics[k][0] + " " + format(k, p[k], true);
  }
}
function locationHint(p: Place) {
  const city = p.nearCity;
  return city && city.miles < 40 && p.parent
    ? (city.miles < 1 ? "Near " : Math.round(city.miles) + " mi from ") +
        city.name
    : (p.countyName ?? p.region);
}
function Card({ r, i, atlas }: { r: Result; i: number; atlas: Atlas }) {
  const p = r.place;
  const { best, worst } = why(r);
  useEffect(
    () => () => {
      if (preview.getState() === p.id) preview.setState("");
    },
    [p.id],
  );
  return (
    <article>
      <button
        className="card"
        onClick={() => openPlace(p)}
        onPointerEnter={(e) => {
          if (e.pointerType === "mouse") preview.setState(p.id);
        }}
        onPointerLeave={() => preview.setState("")}
        onFocus={() => preview.setState(p.id)}
        onBlur={() => preview.setState("")}
      >
        <div className="cardtop">
          <div className="stamp">
            <StateIcon place={p} atlas={atlas} />
            {i > 0 && <small>{i}</small>}
          </div>
          <div className="title">
            <h3>
              {p.name}, {p.state}
            </h3>
            <span>{locationHint(p)}</span>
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
            Home <b>{format("home", p.home, true)}</b>
          </span>
          <span>
            Rent <b>{format("rent", p.rent)}</b>
          </span>
        </div>
        <div className="openWhy">
          <span>
            {best.length
              ? highlight(
                  p,
                  best.find((k) => k !== "home" && k !== "rent") ?? best[0],
                )
              : worst
                ? "Trade-off · " + metrics[worst][0]
                : ""}
          </span>
          <b>
            Scorecard <ChevronRight size={14} />
          </b>
        </div>
      </button>
      <Save id={p.id} />
    </article>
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
  position,
  back,
  source,
}: {
  source: string;
  back: () => void;
  r: Result;
  nearby: () => void;
  about: () => void;
  position: number;
}) {
  const { prefs, index } = useStore();
  const p = r.place;
  const { best, worst } = why(r);
  const active = keys
    .filter((k) => prefs[k].weight)
    .sort((a, b) => (r.parts[b] ?? -1) - (r.parts[a] ?? -1));
  const adjacent = useMemo(
    () => ({ zip: index!.nearby(p, "zip"), town: index!.nearby(p, "town") }),
    [index, p],
  );
  const [view, setView] = useState<"town" | "zip">(
    kind(p.id) === "zip" ? "town" : "zip",
  );
  const others = adjacent[view];
  const city = p.nearCity;
  const level = levelName[kind(p.id)];
  return (
    <>
      <div className="head">
        <button
          className="icon"
          aria-label={
            source === "saved" ? "Back to saved places" : "Back to matches"
          }
          onClick={back}
        >
          <ArrowLeft />
        </button>
        <h2>{level} scorecard</h2>
        <Save id={p.id} />
        <button
          className="icon"
          aria-label="Close profile"
          onClick={() =>
            update({ right: false, panel: null, selected: "", focus: null })
          }
        >
          <X />
        </button>
      </div>
      <div
        className="scroll detail"
        key={p.id}
        tabIndex={-1}
        aria-label={p.name + " scorecard"}
      >
        <h2>
          {p.name}, {p.state}
        </h2>
        <p>
          {p.countyName ?? p.region} · {format("pop", p.pop)} residents
        </p>
        {city && (
          <button
            className="cityLink"
            onClick={() => openPlace(index!.get(city.id))}
          >
            {city.miles} mi from {city.name}, {index!.get(city.id).state}{" "}
            <ChevronRight size={13} />
          </button>
        )}
        <div className="summary">
          <h2>
            {r.fail
              ? "Dealbreaker failed"
              : r.score == null
                ? "No score"
                : r.score + "% match"}
          </h2>
          <p>
            {position > 0 ? "#" + position + " in this list · " : ""}
            {Math.round(r.coverage * 100)}% coverage · {r.confidence} confidence
          </p>
          {r.unverified && <p>Missing data for a dealbreaker</p>}
          {best.length > 0 && (
            <p>
              <b>Strongest fits</b>
              <br />
              {best.map((k) => highlight(p, k)).join(" · ")}
            </p>
          )}
          {worst && (
            <p>
              <b>Biggest trade-off</b>
              <br />
              {metrics[worst][0]} · {format(worst, p[worst])} against a goal of{" "}
              {goal(worst, prefs[worst])}.
            </p>
          )}
        </div>
        <div className="localCosts">
          <div>
            <House size={14} /> Median home value{" "}
            <b>{format("home", p.home)}</b>
          </div>
          <div>
            <KeyRound size={14} /> Median rent <b>{format("rent", p.rent)}</b>
          </div>
        </div>
        <button className="outline" onClick={nearby}>
          <MapIcon size={16} />
          Explore nearby towns
        </button>
        {!!(adjacent.zip.length || adjacent.town.length) && (
          <button
            className="jump"
            onClick={(e) =>
              e.currentTarget.parentElement
                ?.querySelector(".adjacent")
                ?.scrollIntoView({ block: "start" })
            }
          >
            Compare nearby ZIP areas & towns <ChevronDown size={13} />
          </button>
        )}
        <section className="breakdown">
          <h4>Why it ranks here</h4>
          <p>Tap a priority for the data and its contribution.</p>
          {!active.length && <p>Turn on a priority to score this place.</p>}
          {active.map((k) => {
            const score = r.parts[k];
            return (
              <details key={k}>
                <summary>
                  <span className="scoreline">
                    <b>{metrics[k][0]}</b>
                    <span>{score == null ? "—" : Math.round(score) + "%"}</span>
                    <ChevronDown size={13} />
                  </span>
                  <span className="observed">
                    {format(k, p[k])} · Goal {goal(k, prefs[k])}
                  </span>
                  <span className="grade">
                    <i
                      style={{
                        width: (score ?? 0) + "%",
                        background:
                          score == null
                            ? "transparent"
                            : score >= 85
                              ? "#19835e"
                              : score >= 60
                                ? "#d29b35"
                                : "#df7864",
                      }}
                    />
                  </span>
                  {prefs[k].hard && (
                    <small>
                      Dealbreaker{" "}
                      {score == null
                        ? "unverified"
                        : score < 100
                          ? "failed"
                          : "met"}
                    </small>
                  )}
                </summary>
                <p>{evidence(p, k)}</p>
                <p>{metrics[k][9]}</p>
                {score != null && (
                  <p>
                    <b>
                      {((r.weights[k]! / r.available) * 100).toFixed(1)}% weight
                    </b>{" "}
                    · {((r.weights[k]! * score) / r.available).toFixed(1)}{" "}
                    points{" "}
                    {r.fail || r.unverified
                      ? "before dealbreakers"
                      : "toward the match"}
                  </p>
                )}
              </details>
            );
          })}
        </section>
        {!!(adjacent.zip.length || adjacent.town.length) && (
          <section className="adjacent">
            <h4>Nearby places</h4>
            <div className="level">
              <button
                aria-pressed={view === "zip"}
                onClick={() => setView("zip")}
              >
                ZIP areas
              </button>
              <button
                aria-pressed={view === "town"}
                onClick={() => setView("town")}
              >
                Towns
              </button>
            </div>
            <p>
              Closest centers within 30 miles. Select a place to see its
              scorecard.
            </p>
            {others.length === 0 && (
              <p>No other {view === "zip" ? "ZIP areas" : "towns"} in range.</p>
            )}
            {others.map((other) => {
              const match = evaluate(other, prefs);
              return (
                <button
                  className="otherPlace"
                  onClick={() => openPlace(other)}
                  key={other.id}
                >
                  <div>
                    {other.name}, {other.state}
                    <small>
                      Home {format("home", other.home, true)} · Rent{" "}
                      {format("rent", other.rent)}
                    </small>
                  </div>
                  <span>
                    {match.fail
                      ? "Excluded"
                      : match.score == null
                        ? "—"
                        : match.score + "%"}
                  </span>
                  <ChevronRight size={14} />
                </button>
              );
            })}
          </section>
        )}
        {p.parent && (
          <button
            className="how"
            onClick={() => openPlace(index!.get(p.parent!))}
          >
            View {p.countyName} scorecard <ChevronRight size={16} />
          </button>
        )}
        <section>
          <h4>Local facts</h4>
          {keys.map((k) => (
            <div key={k} className="metric">
              <div className="flex justify-between">
                <span>{metrics[k][0]}</span>
                <b>{format(k, p[k])}</b>
              </div>
              <p>{evidence(p, k)}</p>
            </div>
          ))}
          {p.high && (
            <>
              <Chart p={p} />
              <p>{p.countyName ?? p.name} · NOAA 1991–2020</p>
            </>
          )}
        </section>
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
  const { panel, saved, selected, sort, diverse, level, returnTo } = useStore();
  const [show, toggle] = useState(false);
  const [previous, setPrevious] = useState({ source: "results", scroll: 0 });
  const listKey = [panel, sort, diverse, level].join("-");
  const restore = useCallback(
    (node: HTMLDivElement | null) => {
      if (!node) return;
      if (previous.source === listKey) node.scrollTop = previous.scroll;
    },
    [previous, listKey],
  );
  const bookmarks = panel === "saved";
  const cards = bookmarks
    ? saved.map((id) => results.get(id)).filter((r): r is Result => !!r)
    : list.slice(0, 20);
  if (panel === "detail" && results.has(selected)) {
    const source = returnTo;
    return (
      <Detail
        key={selected}
        source={source}
        back={() => update({ panel: source, selected: "", focus: null })}
        position={list.findIndex((r) => r.place.id === selected) + 1}
        r={results.get(selected)!}
        nearby={nearby}
        about={about}
      />
    );
  }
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
        <h2>
          {bookmarks
            ? "Saved places"
            : sort === "match"
              ? "Top matches"
              : "Matches"}
        </h2>
        {!bookmarks && (
          <button
            className="sortButton"
            aria-label="Sort results"
            title="Sort results"
            aria-expanded={show}
            onClick={() => toggle(!show)}
          >
            <ArrowDownWideNarrow size={15} />
            {sort === "match" ? "Sort" : metrics[sort][0]}
          </button>
        )}
        <button
          className="icon"
          aria-label="Hide results"
          title="Hide results"
          onClick={() => update(narrow() ? { panel: null } : { right: false })}
        >
          <ChevronsRight className="desk" />
          <X className="mobile" />
        </button>
      </div>
      {!bookmarks && (
        <div className="scope">
          <div
            className="level"
            role="group"
            aria-label="Rank locations by geography"
          >
            {(["town", "zip", "county"] as Level[]).map((k) => (
              <button
                key={k}
                aria-pressed={level === k}
                onClick={() => update({ level: k, focus: null, selected: "" })}
              >
                {k === "town"
                  ? "Towns"
                  : k === "zip"
                    ? "ZIP areas"
                    : "Counties"}
              </button>
            ))}
          </div>
          <div className="qualifiers">
            <span>{level === "county" ? "All sizes" : "10k+ residents"}</span>
            <label>
              <input
                type="checkbox"
                checked={diverse}
                onChange={() => update({ diverse: !diverse })}
              />{" "}
              One per state
            </label>
          </div>
        </div>
      )}
      {!bookmarks && show && (
        <div className="advanced sort">
          <label>
            Sort by
            <select
              value={sort}
              onChange={(e) => {
                update({ sort: e.target.value as Layer });
                toggle(false);
              }}
            >
              <option value="match">Match score</option>
              {keys.map((k) => (
                <option value={k} key={k}>
                  {metrics[k][0]} {descending(k) ? "↓" : "↑"}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      <div
        className="scroll cards"
        key={listKey}
        ref={restore}
        onClickCapture={(e) => {
          setPrevious({ source: listKey, scroll: e.currentTarget.scrollTop });
        }}
      >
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
            {bookmarks ? (
              <>
                <Bookmark size={28} />
                <h3>Start your shortlist</h3>
                <p>
                  Use the bookmark beside any place to save it on this device.
                </p>
                <button
                  className="outline"
                  onClick={() => update({ panel: "results" })}
                >
                  Explore matches
                </button>
              </>
            ) : (
              <>
                <h3>No matches yet</h3>
                <p>
                  Enable a preference or relax a dealbreaker to see more places.
                </p>
                <button
                  className="outline"
                  onClick={() =>
                    update(narrow() ? { panel: "prefs" } : { left: true })
                  }
                >
                  Edit preferences
                </button>
              </>
            )}
          </div>
        )}
      </div>
      {!bookmarks && list.length > 0 && (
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
