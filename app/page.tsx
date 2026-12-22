"use client";
import { useState, useEffect, useMemo, useRef } from "react";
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
  ChartNoAxesColumn,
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
import MapView from "./Map";
import Preferences from "./Preferences";
import Results, { Save } from "./Results";
const Nearby = dynamic(() => import("./Nearby"), { ssr: false });
function SearchBar() {
  const { places, towns } = useStore();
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
    const q = query.trim().replaceAll(",", "").toLowerCase();
    if (!q) return [];
    const counties = places.filter(
      (p) =>
        (p.name + " " + p.state + " " + p.region).toLowerCase().includes(q) ||
        p.id === q,
    );
    const entries: { p: Place; title: string; x: number; y: number }[] = [];
    for (const [name, id, x, y] of towns) {
      const p = lookup.get(id)!;
      if (
        name.toLowerCase().startsWith(q.split(" ")[0]) &&
        ((name + " " + p.state).toLowerCase().startsWith(q) ||
          (name + " " + p.region).toLowerCase().startsWith(q))
      )
        entries.push({ p, title: name, x, y });
    }
    entries.sort(
      (a, b) => a.title.length - b.title.length || b.p.pop! - a.p.pop!,
    );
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
  }, [query, lookup, places, towns]);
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
        placeholder="Search city, county, or ZIP code"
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
          onMouseDown={(e) => e.preventDefault()}
        >
          {options.map(({ p, title }, i) => (
            <button
              key={i}
              className={i === idx ? "highlight" : ""}
              onClick={() => choose(options[i])}
            >
              <MapPin size={16} />
              <span>
                {title}, {p.state}
                <small>
                  {title === p.name ? p.region : p.name + " · county score"}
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
      <h2>How Somewhere works</h2>
      <p>
        Find where you belong. Set your goals, then use the sliders icon next to
        each metric to change its importance or make it a dealbreaker.
      </p>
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
        proportionally. So do population and density.
      </p>
      <p>
        Coverage is the share of enabled weight with data. Only complete matches
        rank. Confidence describes breadth, not statistical certainty. Limited
        means missing data, narrow means fewer than three metrics, and broad
        means three or more.
      </p>
      <h4>Data sources</h4>
      <p>
        <a href="https://www.census.gov/programs-surveys/acs">
          US Census Bureau
        </a>{" "}
        · 2019–23 ACS five-year county estimates, 2023 cartographic boundaries
        and Gazetteer. ZIP areas and places use representative points and show
        county scores. Boundaries are generalized.
      </p>
      <p>
        <a href="https://www.ncei.noaa.gov/pub/data/cirs/climdiv/">
          NOAA nClimDiv
        </a>{" "}
        · 1991–2020 county averages. Unmatched areas are blank.{" "}
        <a href="https://ourairports.com/data/">OurAirports</a> · December 2026.
        Straight-line distance, not travel time. Base geography by{" "}
        <a href="https://www.naturalearthdata.com/">Natural Earth</a>.
      </p>
      <h4>Planned</h4>
      <p>
        Tract scoring, walkability, recreation, local amenities, political
        results and natural hazards.
      </p>
    </div>
  );
}
function Table({ rows, close }: { rows: Result[]; close: () => void }) {
  const [count, set] = useState(80);
  return (
    <>
      <h2>All matches</h2>
      <div className="tablewrap">
        <table>
          <thead>
            <tr>
              <th>County</th>
              <th>Match</th>
              {keys.map((k) => (
                <th key={k}>{metrics[k][0]}</th>
              ))}
              <th>Save</th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, count).map(({ place: p, score }) => (
              <tr key={p.id}>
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
                {keys.map((k) => (
                  <td key={k}>{format(k, p[k])}</td>
                ))}
                <td>
                  <Save id={p.id} />
                </td>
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
export default function Home() {
  const [atlas, load] = useState<Atlas>(),
    [error, fail] = useState(false);
  const {
    places,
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
      update({ prefs: shared });
      history.replaceState(null, "", location.pathname);
    }
    const media = matchMedia("(max-width: 960px)");
    function layout() {
      update({ panel: narrow() ? null : "results", left: true, right: true });
    }
    layout();
    media.addEventListener("change", layout);
    Promise.all([json("counties"), json("us")])
      .then(([places, data]) => {
        if (!mounted) return;
        update({ places });
        load(prepare(data));
        json("search")
          .then((towns: Town[]) => update({ towns }))
          .catch(() =>
            update({ toast: "City index unavailable. Search by county." }),
          );
      })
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
  const results = useMemo(
    () => new Map(places.map((p) => [p.id, evaluate(p, prefs)])),
    [places, prefs],
  );
  const list = useMemo(
    () => rank([...results.values()], sort, diverse),
    [results, sort, diverse],
  );
  const about = () => show("about");
  const close = () => show("");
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
          Somewhere
        </div>
        <SearchBar />
        <nav>
          <button
            className="saved"
            aria-label="Saved places"
            onClick={() =>
              update({
                right: true,
                panel:
                  panel === "saved" && right
                    ? narrow()
                      ? null
                      : "results"
                    : "saved",
              })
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
          <MapView atlas={atlas} results={results} pins={list} />
        ) : (
          <div className="loading">
            {error ? (
              <button onClick={() => location.reload()}>
                Map unavailable · Retry
              </button>
            ) : (
              "Loading US counties…"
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
        <Preferences about={about} />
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
      <div className="mobile dock">
        <button onClick={() => update({ panel: "prefs" })}>
          <SlidersHorizontal size={17} />
          Preferences
        </button>
        <button
          className="primary"
          onClick={() => update({ panel: "results" })}
        >
          <ChartNoAxesColumn size={17} />
          Top matches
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
