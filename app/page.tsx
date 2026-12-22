"use client";
import {
  useState,
  useEffect,
  useMemo,
  useRef,
  useCallback,
  useDeferredValue,
} from "react";
import dynamic from "next/dynamic";
import { motion } from "framer-motion";
import {
  Bookmark,
  Share2,
  Search,
  MapPin,
  SlidersHorizontal,
  ListOrdered,
  X,
  Copy,
  Map as MapIcon,
  CircleHelp,
  ChevronRight,
  Info,
} from "lucide-react";
import { prepare, type Atlas } from "./geo";
import {
  evaluate,
  rank,
  keys,
  metrics,
  format,
  type Place,
  type Result,
} from "./score";
import {
  useStore,
  update,
  openPlace,
  narrow,
  parseUrl,
  shareUrl,
  type Town,
} from "./store";
import { buildIndex, kind, levelName } from "./local";
import MapView from "./Map";
import Preferences from "./Preferences";
import Results, { Save, StateIcon } from "./Results";
const Nearby = dynamic(() => import("./Nearby"), { ssr: false });
function SearchBar() {
  const { places, towns, index } = useStore();
  const [query, set] = useState(""),
    [focus, show] = useState(false),
    [idx, select] = useState(0);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    function slash(e: KeyboardEvent) {
      if (
        e.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        !document.querySelector("dialog[open]")
      ) {
        e.preventDefault();
        ref.current?.focus();
      }
    }
    window.addEventListener("keydown", slash);
    return () => window.removeEventListener("keydown", slash);
  }, []);
  const lookup = useMemo(() => new Map(places.map((p) => [p.id, p])), [places]);
  const options = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/[, ]+/g, " ");
    const first = q.split(" ")[0];
    if (!q) return [];
    const counties = places.filter(
      (p) =>
        (p.name + " " + p.state + " " + p.region).toLowerCase().includes(q) ||
        p.id === q,
    );
    const found: string[] = [];
    for (const [i, [name, id]] of towns.entries()) {
      const p = lookup.get(id)!;
      if (
        name.toLowerCase().startsWith(first) &&
        ((name + " " + p.state).toLowerCase().startsWith(q) ||
          (name + " " + p.region).toLowerCase().startsWith(q))
      )
        found.push(index!.idAt(i));
    }
    const entries = found
      .sort(index?.byPop)
      .slice(0, 8)
      .map((id) => {
        const p = index!.get(id);
        return { p, title: p.name, x: p.x, y: p.y };
      });
    const options = counties
      .sort(
        (a, b) =>
          +b.name.toLowerCase().startsWith(q) -
            +a.name.toLowerCase().startsWith(q) || b.pop! - a.pop!,
      )
      .map((p) => ({ p, title: p.name, x: p.x, y: p.y }));
    return [...entries.slice(0, 4), ...options, ...entries.slice(4)].slice(
      0,
      8,
    );
  }, [query, lookup, places, towns, index]);
  function choose(item: (typeof options)[number]) {
    if (item) {
      openPlace(item.p, item.x, item.y);
      set("");
      show(false);
      ref.current?.blur();
    }
  }
  return (
    <div className="search">
      <Search size={18} />
      <input
        ref={ref}
        aria-label="Search counties, cities and ZIP codes"
        role="combobox"
        aria-controls="place-options"
        aria-autocomplete="list"
        aria-expanded={focus && !!query && !!options.length}
        aria-activedescendant={
          focus && options[idx] ? "option-" + idx : undefined
        }
        placeholder="Search for a city, county or ZIP code"
        value={query}
        onChange={(e) => {
          set(e.target.value);
          select(0);
        }}
        onFocus={() => show(true)}
        onBlur={() => show(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape") ref.current?.blur();
          if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault();
            select((i) =>
              Math.max(
                0,
                Math.min(
                  options.length - 1,
                  i + (e.key === "ArrowUp" ? -1 : 1),
                ),
              ),
            );
          }
          if (e.key === "Enter") choose(options[idx]);
          if (e.key.startsWith("Arrow"))
            requestAnimationFrame(() =>
              document
                .querySelector(".suggestions .highlight")
                ?.scrollIntoView({ block: "nearest" }),
            );
        }}
      />
      {query ? (
        <button aria-label="Clear search" onClick={() => set("")}>
          <X size={16} />
        </button>
      ) : (
        <kbd>/</kbd>
      )}
      {focus && query && (
        <div
          className="float suggestions"
          id="place-options"
          role="listbox"
          aria-label="Place suggestions"
          onMouseDown={(e) => e.preventDefault()}
        >
          {options.map(({ p, title }, i) => (
            <button
              key={i}
              role="option"
              aria-selected={i === idx}
              id={"option-" + i}
              tabIndex={-1}
              className={i === idx ? "highlight" : ""}
              onClick={() => choose(options[i])}
            >
              <MapPin size={16} />
              <span>
                {title}, {p.state}
                <small>
                  {levelName[kind(p.id)]} · {p.countyName ?? p.region}
                </small>
              </span>
            </button>
          ))}
          {!options.length && (
            <p>
              {towns.length
                ? "No results. Try a county name."
                : "Loading places…"}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
function About() {
  return (
    <div className="about">
      <h2>Scoring &amp; data</h2>
      <h4>Match score</h4>
      <p>
        Meeting a minimum or maximum, hitting a target or staying in range earns
        100. Scores fall linearly to zero as the gap grows. A dealbreaker
        excludes any miss. Missing dealbreaker data blocks a score.
      </p>
      <details>
        <summary>Distance from your goal for a zero</summary>
        {keys.map((k) => (
          <p key={k}>
            {metrics[k][0]} · {format(k, metrics[k][8])}
          </p>
        ))}
      </details>
      <p>
        Importance sets a weight from 0 to 4. We average available scores by
        weight. Home and rent share the larger of their two weights, split
        proportionally. The same rule applies to population and density, winter
        low and severity, and airport distance and nonstop flights.
      </p>
      <p>
        Coverage is the share of enabled weight with data. Only complete matches
        rank. Confidence describes breadth, not statistical certainty. Limited
        means missing data, narrow means fewer than three metrics, and broad
        means three or more.
      </p>
      <h4>Reading the map</h4>
      <p>
        Colors show county scores. Pins follow the selected list. Towns include
        Census-designated places. A ZIP area approximates a postal ZIP code.
        Town and ZIP rankings start at 10,000 residents to limit small-sample
        noise. Search also includes smaller places.
      </p>
      <h4>Local data</h4>
      <p>
        2019–23 Census ACS for housing, population and commuting. Transit blends
        the share of workers using transit with 2024 FTA weekend vehicle hours
        in the surrounding urban area on services running until at least 10 pm
        on weekdays. Unverified schedules get no service bonus. Check individual
        stop schedules.
      </p>
      <p>
        NOAA 1991–2020 normals from nearby stations for winter and mild days.
        Monthly charts, summer highs, winter lows and precipitation use the
        representative county. Dining and social options use 2023 County
        Business Patterns. Election results use the state’s 2024 FEC totals.
      </p>
      <p>
        All distances are straight lines from a representative point.
        OurAirports and July 2025 BTS flights cover domestic connectivity.
        Federal recreation listings omit many local trails and parks. Sports use
        selected US team markets, not venue entrances. Base geography by Natural
        Earth and Census.
      </p>
      <p>
        <a href="https://github.com/willyclayton/somwhere/blob/main/data/README.md">
          Sources and limitations
        </a>
      </p>
    </div>
  );
}
function Table({ rows, close }: { rows: Result[]; close: () => void }) {
  const [count, set] = useState(80);
  const { diverse, prefs, level } = useStore();
  const ordered = [
    ...keys.filter((k) => prefs[k].weight),
    ...keys.filter((k) => !prefs[k].weight),
  ];
  return (
    <>
      <h2>{levelName[level]} matches</h2>
      <div className="qualifiers">
        <span>
          {rows.length.toLocaleString("en-US")} matches · Select a row for its
          scorecard
        </span>
        <label>
          <input
            type="checkbox"
            checked={diverse}
            onChange={() => update({ diverse: !diverse })}
          />{" "}
          One per state
        </label>
      </div>
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th>Place</th>
              <th>Match</th>
              <th>Save</th>
              {ordered.map((k) => (
                <th key={k}>{metrics[k][0]}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, count).map(({ place: p, score }) => (
              <tr
                key={p.id}
                className="selectPlace"
                onClick={(e) => {
                  if (!(e.target as Element).closest("button")) {
                    openPlace(p);
                    close();
                  }
                }}
              >
                <td>
                  <button
                    onClick={() => {
                      openPlace(p);
                      close();
                    }}
                  >
                    {p.name}, {p.state}
                  </button>
                </td>
                <td>{score}%</td>
                <td>
                  <Save id={p.id} />
                </td>
                {ordered.map((k) => (
                  <td key={k}>{format(k, p[k])}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!rows.length && <p>No matches with complete data.</p>}
      {rows.length > count && (
        <button className="outline" onClick={() => set(count + 100)}>
          Load more
        </button>
      )}
    </>
  );
}
async function json(file: string) {
  const response = await fetch(
    process.env.NEXT_PUBLIC_ASSETS + "/" + file + ".json",
  );
  if (!response.ok) throw Error(file);
  return response.json();
}
async function loadFacts() {
  const response = await fetch(process.env.NEXT_PUBLIC_ASSETS + "/places.bin");
  if (!response.ok || !response.body) throw Error("Scorecard download failed");
  return new Response(
    response.body.pipeThrough(new DecompressionStream("gzip")),
  ).json();
}
export default function Home() {
  const [atlas, load] = useState<Atlas>(),
    [error, fail] = useState(false);
  const {
    places,
    index,
    level,
    selected,
    prefs,
    sort,
    diverse,
    saved,
    panel,
    left,
    right,
    toast,
    focus,
  } = useStore();
  const [modal, show] = useState(""),
    dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    let mounted = true;
    useStore.persist.rehydrate();
    const shared = parseUrl(
      new URLSearchParams(location.search).get("p") ?? "",
    );
    if (shared) {
      const params = new URLSearchParams(location.search);
      const view = params.get("view");
      update({
        prefs: shared,
        level:
          view === "town" || view === "zip" || view === "county"
            ? view
            : "county",
        diverse: params.get("diverse") === "1",
      });
      history.replaceState(null, "", location.pathname);
    }
    const media = matchMedia("(max-width: 960px)");
    function layout() {
      update({ panel: narrow() ? null : "results", left: true, right: true });
    }
    layout();
    media.addEventListener("change", layout);
    Promise.all([json("counties"), json("us"), json("search"), loadFacts()])
      .then(
        ([counties, data, towns, bundle]: [
          Place[],
          Parameters<typeof prepare>[0],
          Town[],
          Awaited<ReturnType<typeof loadFacts>>,
        ]) => {
          if (!mounted) return;
          const index = buildIndex(counties, towns, bundle);
          update({
            index,
            towns,
            places: counties.map((p) => index.get(p.id)),
          });
          load(prepare(data));
        },
      )
      .catch(() => fail(true));
    return () => {
      mounted = false;
      media.removeEventListener("change", layout);
    };
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => update({ toast: "" }), 3600);
    return () => clearTimeout(timer);
  }, [toast]);
  useEffect(() => {
    if (modal) dialog.current?.showModal();
    else dialog.current?.close();
  }, [modal]);
  const scoringPrefs = useDeferredValue(prefs);
  const ranked = useMemo(() => {
    const results = new Map(
      places.map((p) => [p.id, evaluate(p, scoringPrefs)]),
    );
    if (!index) return { results, candidates: [] };
    const candidates = index.eligible[level].map((id) => {
      if (!results.has(id))
        results.set(id, evaluate(index.get(id), scoringPrefs));
      return results.get(id)!;
    });
    return { results, candidates };
  }, [index, level, places, scoringPrefs]);
  const list = useMemo(
    () => rank(ranked.candidates, sort, diverse),
    [ranked, sort, diverse],
  );
  const results = useMemo(() => {
    const extras = [selected, ...saved].filter(
      (id) => index?.has(id) && !ranked.results.has(id),
    );
    if (!extras.length) return ranked.results;
    const all = new Map(ranked.results);
    for (const id of extras)
      all.set(id, evaluate(index!.get(id), scoringPrefs));
    return all;
  }, [index, ranked, scoringPrefs, saved, selected]);
  const filters = useRef<{ browse: () => void }>(null);
  const mapControls = useRef<{ reset: () => void }>(null);
  const about = () => show("about");
  const activeCount = keys.filter((k) => prefs[k].weight).length;
  const first = list[0];
  function navigate(to: "prefs" | "saved" | "results" | null) {
    show("");
    if (to === "prefs" && !narrow()) {
      update({ left: true });
    } else {
      update({ panel: to, selected: "", focus: null, right: true });
    }
  }
  useEffect(() => {
    function escape(e: KeyboardEvent) {
      if (
        e.key !== "Escape" ||
        e.defaultPrevented ||
        dialog.current?.open ||
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement
      )
        return;
      const current = useStore.getState();
      if (current.panel === "detail") {
        update({ panel: current.returnTo, focus: null, selected: "" });
      } else if (narrow() || current.panel === "saved")
        update({
          panel: narrow() ? null : "results",
          focus: null,
          selected: "",
        });
    }
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, []);
  const close = useCallback(() => show(""), []);
  return (
    <main
      className={
        (!left ? "noLeft " : "") +
        (!right ? "noRight " : "") +
        (panel ? "open " : "")
      }
    >
      <header>
        <div className="brand" title="Find where you belong.">
          <span
            style={{
              backgroundImage:
                "url(" +
                (process.env.NEXT_PUBLIC_ASSETS ? "/somwhere" : "") +
                "/icon.svg)",
            }}
          />
          <h1>Somewhere</h1>
        </div>
        <SearchBar />
        <nav>
          <button
            className="guideLink"
            aria-label="How it works"
            onClick={() => show("guide")}
          >
            <CircleHelp size={17} /> <span>How it works</span>
          </button>
          <button
            className="saved desk"
            aria-label="Saved places"
            aria-pressed={panel === "saved" && right}
            onClick={() =>
              navigate(panel === "saved" && right ? "results" : "saved")
            }
          >
            <Bookmark size={17} />
            <span>Saved</span>
            {saved.length > 0 && <small>{saved.length}</small>}
          </button>
          <button
            className="primary"
            aria-label="Share preferences"
            onClick={() => show("share")}
          >
            <Share2 size={16} />
            <span>Share</span>
          </button>
        </nav>
      </header>
      <div className="mapbox">
        {atlas ? (
          <MapView
            controls={mapControls}
            atlas={atlas}
            results={results}
            pins={list}
          />
        ) : (
          <div className="loading">
            {error ? (
              <button onClick={() => location.reload()}>
                Map unavailable · Retry
              </button>
            ) : (
              "Loading towns, ZIP areas and counties…"
            )}
          </div>
        )}
        {!panel && atlas && (
          <div className="mobile bestPreview">
            {first ? (
              <button onClick={() => openPlace(first.place)}>
                <div className="stamp">
                  <StateIcon place={first.place} atlas={atlas} />
                  <small>1</small>
                </div>
                <div>
                  <small>
                    {sort === "match" ? "Top match" : "First result"} ·{" "}
                    {first.score}%
                  </small>
                  <h3>
                    {first.place.name}, {first.place.state}
                  </h3>
                </div>
                <ChevronRight size={18} />
              </button>
            ) : (
              <button
                onClick={() => {
                  navigate("prefs");
                  filters.current?.browse();
                }}
              >
                No matches · Edit preferences <ChevronRight size={16} />
              </button>
            )}
          </div>
        )}
        <button aria-label="About the data" className="credit" onClick={about}>
          <Info size={12} /> US Census · NOAA · Natural Earth
        </button>
      </div>
      <aside
        className={"float left " + (panel === "prefs" ? "reveal" : "")}
        aria-label="Preferences"
      >
        <Preferences ref={filters} about={about} />
      </aside>
      {!left && (
        <button
          className="float pill desk restore left"
          onClick={() => update({ left: true })}
        >
          <SlidersHorizontal size={17} />
          Preferences
        </button>
      )}
      <aside
        className={
          "float right " + (panel && panel !== "prefs" ? "reveal" : "")
        }
        aria-label="Results"
      >
        {!atlas && !error && (
          <div className="loading" role="status">
            Scoring places…
          </div>
        )}
        {atlas && (
          <Results
            list={list}
            results={results}
            atlas={atlas}
            about={about}
            nearby={() => show("nearby")}
            all={() => show("all")}
          />
        )}
      </aside>
      {!right && (
        <button
          className="float pill desk restore right"
          onClick={() => update({ right: true, panel: "results" })}
        >
          <ListOrdered size={17} />
          Top matches
        </button>
      )}
      <div className="mobile dock" role="navigation" aria-label="Explore">
        <button aria-pressed={panel === null} onClick={() => navigate(null)}>
          <MapIcon /> Map
        </button>
        <button
          aria-pressed={panel === "prefs"}
          onClick={() => navigate("prefs")}
        >
          <SlidersHorizontal /> Preferences
          {activeCount > 0 && <small>{activeCount}</small>}
        </button>
        <button
          aria-pressed={panel === "results" || panel === "detail"}
          onClick={() => navigate("results")}
        >
          <ListOrdered /> Matches
        </button>
        <button
          aria-pressed={panel === "saved"}
          onClick={() => navigate("saved")}
        >
          <Bookmark fill={saved.length ? "currentColor" : "none"} /> Saved
        </button>
      </div>
      {toast && (
        <motion.div
          role="status"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="toast"
        >
          {toast}
        </motion.div>
      )}
      <dialog
        ref={dialog}
        className={modal}
        aria-label={
          modal === "guide"
            ? "How it works"
            : modal === "about"
              ? "Scoring and data"
              : modal === "share"
                ? "Share preferences"
                : modal === "all"
                  ? "All matches"
                  : "Nearby towns"
        }
        onCancel={close}
        onClick={(e) => {
          if (e.target === dialog.current) close();
        }}
      >
        <div className="dialogBody">
          <button
            className="icon close"
            onClick={close}
            aria-label="Close dialog"
          >
            <X />
          </button>
          {modal === "guide" && (
            <div className="guideContent">
              <h2>How Somewhere works</h2>
              <p>Find places to live based on what matters to you.</p>
              <button
                onClick={() => {
                  navigate("prefs");
                  filters.current?.browse();
                }}
              >
                <SlidersHorizontal />
                <span>
                  <b>Choose your preferences</b>Search all filters. Select one
                  to set a goal, change its importance or make it a dealbreaker.
                </span>
                <ChevronRight />
              </button>
              <button
                onClick={() => {
                  show("");
                  update({
                    focus: null,
                    selected: "",
                    panel: narrow() ? null : "results",
                    right: true,
                    layer: "match",
                    markers: true,
                  });
                  mapControls.current?.reset();
                }}
              >
                <MapIcon />
                <span>
                  <b>Read the map</b>Greener counties are stronger matches.
                  Numbered pins correspond to the ranked list. Select a county
                  or pin for its scorecard.
                </span>
                <ChevronRight />
              </button>
              <button
                onClick={() => {
                  navigate("results");
                  requestAnimationFrame(() => {
                    if (!narrow())
                      document
                        .querySelector<HTMLButtonElement>(".cards .card")
                        ?.focus();
                  });
                }}
              >
                <ListOrdered />
                <span>
                  <b>Explore your matches</b>Switch between towns, ZIP areas and
                  counties. Turn off One per state to see more nearby options.
                </span>
                <ChevronRight />
              </button>
              <button onClick={() => navigate("saved")}>
                <Bookmark />
                <span>
                  <b>Save a shortlist</b>Bookmark places to revisit here on this
                  device.
                </span>
                <ChevronRight />
              </button>
              <button className="how" onClick={about}>
                How scores are calculated <ChevronRight size={15} />
              </button>
            </div>
          )}
          {modal === "about" && <About />}
          {modal === "share" && (
            <>
              <h2>Share your preferences</h2>
              <p>
                Anyone with the link can open this scoring setup. Saved places
                stay on this device.
              </p>
              <input
                aria-label="Share link"
                className="link"
                readOnly
                value={shareUrl(prefs)}
                onFocus={(e) => e.target.select()}
              />
              <button
                className="primary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(shareUrl(prefs));
                    close();
                    update({ toast: "Link copied" });
                  } catch {
                    dialog.current?.querySelector("input")?.select();
                  }
                }}
              >
                <Copy size={15} />
                Copy link
              </button>
            </>
          )}
          {modal === "all" && <Table rows={list} close={close} />}
          {modal === "nearby" && atlas && focus && (
            <Nearby
              atlas={atlas}
              results={results}
              focus={focus}
              close={close}
            />
          )}
        </div>
      </dialog>
    </main>
  );
}
