import {
  useEffect,
  useRef,
  useState,
  useImperativeHandle,
  type Ref,
} from "react";
import { zoom, zoomIdentity, type ZoomTransform } from "d3-zoom";
import { select } from "d3-selection";
import {
  Plus,
  Minus,
  LocateFixed,
  Maximize,
  Layers,
  ChevronDown,
  Check,
  MapPin,
  Sun,
  Moon,
} from "lucide-react";
import { coords, mainland, projection, type Atlas } from "./geo";
import { color, colors, format, keys, metrics, type Result } from "./score";
import {
  narrow,
  preview,
  openPlace,
  overview,
  update,
  useStore,
  type Layer,
} from "./store";

const labels: [string, number, number][] = [
  ["New York", -74, 40.71],
  ["Los Angeles", -118.24, 34.05],
  ["Chicago", -87.63, 41.88],
  ["Dallas", -96.8, 32.78],
  ["Seattle", -122.33, 47.61],
  ["Miami", -80.19, 25.76],
  ["Denver", -104.99, 39.74],
  ["Atlanta", -84.39, 33.75],
  ["San Francisco", -122.42, 37.77],
  ["Boston", -71.06, 42.36],
  ["Minneapolis", -93.26, 44.98],
  ["Phoenix", -112.07, 33.45],
  ["Houston", -95.36, 29.76],
  ["Washington", -77.04, 38.91],
  ["Salt Lake City", -111.89, 40.76],
  ["Kansas City", -94.58, 39.1],
  ["Portland", -122.68, 45.52],
  ["Nashville", -86.78, 36.16],
  ["Las Vegas", -115.14, 36.17],
  ["Detroit", -83.05, 42.33],
  ["Charlotte", -80.84, 35.22],
  ["St. Louis", -90.2, 38.63],
  ["New Orleans", -90.07, 29.95],
  ["Boise", -116.2, 43.61],
  ["Cleveland", -81.69, 41.5],
  ["Philadelphia", -75.16, 39.95],
  ["Memphis", -90.05, 35.15],
  ["Omaha", -95.94, 41.26],
  ["Albuquerque", -106.65, 35.08],
  ["Billings", -108.5, 45.79],
  ["Fargo", -96.79, 46.88],
  ["Anchorage", -149.9, 61.22],
  ["Honolulu", -157.86, 21.31],
];
type Data = { atlas: Atlas; results: Map<string, Result>; pins: Result[] };
type Hover = { id: string; x: number; y: number };
const getScore = (r: Result, l: Layer) =>
  l === "match" ? r.score : r.parts[l] == null ? null : Math.round(r.parts[l]!);
function setup(
  canvas: HTMLCanvasElement,
  initial: Data,
  onHover: (v: Hover | null) => void,
) {
  let data = initial,
    w = 0,
    h = 0,
    s = 1,
    base = 1,
    current = zoomIdentity,
    frame = 0,
    anim = 0,
    drag = false;
  let markers: Hover[] = [];
  const ctx = canvas.getContext("2d")!;
  const selection = select(canvas);
  const behavior = zoom<HTMLCanvasElement, unknown>()
    .on("start", (e) => {
      if (e.sourceEvent) cancelAnimationFrame(anim);
      drag = true;
      onHover(null);
    })
    .on("zoom", (e) => {
      current = e.transform;
      drawSoon();
    })
    .on("end", () => {
      drag = false;
    });
  selection.call(behavior);
  function drawSoon() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(paint);
  }
  function paint() {
    const { dark, layer, selected, markers: show } = useStore.getState();
    const { atlas, results, pins } = data;
    const { x, y, k } = current;
    const ocean = dark ? "#293e4c" : "#c8e3ed",
      land = dark ? "#424f50" : "#f3f2e9";
    ctx.setTransform(s, 0, 0, s, 0, 0);
    ctx.fillStyle = ocean;
    ctx.fillRect(0, 0, w, h);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(k, k);
    ctx.lineJoin = "round";
    ctx.lineWidth = 0.7 / k;
    ctx.fillStyle = land;
    ctx.strokeStyle = dark ? "#596764" : "#d7dacf";
    ctx.fill(atlas.land);
    ctx.stroke(atlas.land);
    // The border follows the 49th parallel. A simplified geodesic chord
    // otherwise leaves a sliver of water between the two source datasets.
    ctx.beginPath();
    for (const latitude of [49.95, 48.9]) {
      for (let i = 0; i <= 54; i++) {
        const [px, py] = mainland([
          latitude > 49 ? -122.4 + i * 0.5 : -95.4 - i * 0.5,
          latitude,
        ])!;
        ctx.lineTo(px, py);
      }
    }
    ctx.fill();
    ctx.fillStyle = ocean;
    ctx.fill(atlas.water);
    // Opaque ocean behind the two composite projection insets.
    const inset = new Path2D();
    inset.roundRect(45, 435, 225, 155, 12);
    inset.roundRect(270, 489, 120, 101, 12);
    ctx.fill(inset);
    ctx.strokeStyle = dark ? "#61717a" : "#95bfcc";
    ctx.lineWidth = 0.9 / k;
    ctx.stroke(inset);
    let selectedPath: Path2D | undefined;
    const a = current.invert([0, 0]),
      b = current.invert([w, h]);
    ctx.strokeStyle = "rgba(255,255,255,.50)";
    ctx.lineWidth = Math.min(0.85, 0.36 + 0.12 * k) / k;
    for (const { id, d, b: box } of atlas.shapes) {
      if (
        box[0][0] > b[0] ||
        box[0][1] > b[1] ||
        box[1][0] < a[0] ||
        box[1][1] < a[1]
      )
        continue;
      const r = results.get(id)!;
      ctx.fillStyle = color(
        getScore(r, layer),
        layer === "match" ? r.fail : undefined,
      );
      ctx.fill(d);
      ctx.stroke(d);
      if ((results.get(selected)?.place.parent ?? selected) === id)
        selectedPath = d;
    }
    ctx.strokeStyle = "rgba(255,255,255,.96)";
    ctx.lineWidth = Math.min(2.6, 1.05 + 0.45 * k) / k;
    ctx.stroke(atlas.lines);
    if (selectedPath) {
      ctx.lineWidth = 4 / k;
      ctx.strokeStyle = "white";
      ctx.stroke(selectedPath);
      ctx.lineWidth = 2.5 / k;
      ctx.strokeStyle = "#073e31";
      ctx.stroke(selectedPath);
    }
    ctx.restore();
    ctx.lineJoin = "round";
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    const taken: number[][] = [];
    function free(x: number, y: number, width: number, height: number) {
      if (
        x + width / 2 < 0 ||
        x - width / 2 > w ||
        y < -20 ||
        y > h + 30 ||
        taken.some(
          ([a, b, u, v]) =>
            Math.abs(a - x) < (u + width) / 2 &&
            Math.abs(b - y) < (v + height) / 2,
        )
      )
        return false;
      taken.push([x, y, width, height]);
      return true;
    }
    markers = [];
    const highlighted = !narrow() && results.get(preview.getState());
    if (highlighted) {
      const { place, score } = highlighted;
      const [u, v] = current.apply(coords(place));
      const title =
        place.name +
        ", " +
        place.state +
        (score == null ? "" : " · " + score + "%");
      ctx.save();
      ctx.font = '600 13px "Inter Variable",sans-serif';
      const boxWidth = ctx.measureText(title).width + 24;
      const { left, right } = useStore.getState();
      const margin =
        (parseFloat(getComputedStyle(canvas).getPropertyValue("--side")) ||
          300) + 30;
      const mid = Math.max(
        (left ? margin : 10) + boxWidth / 2,
        Math.min(u, w - boxWidth / 2 - (right ? margin : 10)),
      );
      const y = v < 110 ? v + 34 : v - 34;
      if (
        u >= (left ? margin - 12 : 0) &&
        u <= w - (right ? margin - 12 : 0) &&
        v >= 0 &&
        v <= h
      ) {
        ctx.fillStyle = "#064733";
        ctx.shadowColor = "#0a302c45";
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.roundRect(mid - boxWidth / 2, y - 17, boxWidth, 34, 10);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(u, v, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = "white";
        ctx.stroke();
        ctx.shadowColor = "transparent";
        ctx.fillStyle = "white";
        ctx.fillText(title, mid, y);
        taken.push([mid, y, boxWidth + 15, 40], [u, v, 30, 28]);
        markers.push({ x: u, y: v, id: place.id });
      }
      ctx.restore();
    }
    const picked = results.get(selected)?.place;
    if (picked?.parent) {
      const [u, v] = current.apply(coords(picked));
      ctx.beginPath();
      ctx.arc(u, v, 7, 0, Math.PI * 2);
      ctx.fillStyle = "#073e31";
      ctx.fill();
      ctx.strokeStyle = "white";
      ctx.lineWidth = 2;
      ctx.stroke();
      free(u, v, 26, 24);
      ctx.font = 'bold 13px "Inter Variable",sans-serif';
      ctx.lineWidth = 3;
      ctx.strokeText(picked.name, u, v - 19);
      ctx.fillText(picked.name, u, v - 19);
      taken.push([u, v - 19, ctx.measureText(picked.name).width + 18, 25]);
      markers.push({ x: u, y: v, id: picked.id });
    }

    if (show && layer === "match") {
      pins.slice(0, 5).forEach(({ place }, i) => {
        const [x, y] = current.apply(coords(place));
        if (!free(x, y - 16, 33, 39)) return;
        markers.push({ x, y: y - 16, id: place.id });
        ctx.save();
        ctx.translate(x, y);
        const pin = new Path2D(
          "M0 0C-3 -3 -14 -12 -14 -20A14 14 0 1 1 14 -20C14 -12 3 -3 0 0Z",
        );
        ctx.shadowColor = "#09281f66";
        ctx.shadowBlur = 6;
        ctx.shadowOffsetY = 2;
        ctx.fillStyle = "#084c3a";
        ctx.fill(pin);
        ctx.shadowColor = "transparent";
        ctx.strokeStyle = "white";
        ctx.lineWidth = 2;
        ctx.stroke(pin);
        ctx.fillStyle = "white";
        ctx.font = 'bold 13px "Inter Variable",sans-serif';
        ctx.fillText(String(i + 1), 0, -19);
        ctx.restore();
      });
    }
    const small = w < 700;
    const ratio = k / base;
    if (ratio < 4) {
      for (const [label, u, v] of [
        ["C A N A D A", -100, 53],
        ["M E X I C O", -101, 21],
        ["Gulf of Mexico", -90, 25],
        ["A L A S K A", -152, 59],
        ["H A W A I I", -155.7, 18],
      ] as const) {
        const [x, y] = current.apply(
          label.startsWith("A ")
            ? [157, 575]
            : label.startsWith("H ")
              ? [330, 575]
              : mainland([u, v])!,
        );
        if (!free(x, y, small ? 50 : 82, 16)) continue;
        ctx.fillStyle = dark
          ? "#a5b9be"
          : label === "Gulf of Mexico"
            ? "#719fab"
            : "#808e8c";
        ctx.font = small
          ? '600 8px "Inter Variable"'
          : label === "Gulf of Mexico"
            ? "italic 14px Georgia"
            : label.endsWith("I") || label.startsWith("A ")
              ? '600 10px "Inter Variable"'
              : '600 13px "Inter Variable"';
        ctx.fillText(label, x, y);
      }
    }
    ctx.font = "600 " + (small ? 10 : 11.5) + 'px "Inter Variable", sans-serif';
    function label(name: string, pt: number[], county = false) {
      const [x, y] = current.apply([pt[0], pt[1]]);
      if (!free(x, y - 6, ctx.measureText(name).width + 12, county ? 20 : 28))
        return;
      ctx.fillStyle = "#223a39";
      ctx.strokeStyle = "rgba(255,255,255,.94)";
      ctx.lineWidth = 3;
      ctx.strokeText(name, x, y - (county ? 0 : 10));
      ctx.fillText(name, x, y - (county ? 0 : 10));
      if (!county) {
        ctx.beginPath();
        ctx.arc(x, y, 2.4, 0, Math.PI * 2);
        ctx.lineWidth = 1.35;
        ctx.fill();
        ctx.stroke();
      }
    }
    for (const [name, lng, lat] of labels.slice(
      0,
      ratio > 1.4 ? labels.length : small ? 8 : 18,
    ))
      label(name, projection([lng, lat])!);
    if (k > 4)
      for (const place of useStore.getState().places)
        if (place.id !== picked?.parent) label(place.name, coords(place), true);
  }
  function hit(x: number, y: number, ignorePins = false) {
    const pin = markers.find((p) => Math.hypot(p.x - x, p.y - y) < 16);
    if (pin && !ignorePins) return pin.id;
    const [u, v] = current.invert([x, y]);
    ctx.save();
    ctx.resetTransform();
    const shape = data.atlas.shapes.find(
      ({ b, d }) =>
        b[0][0] <= u &&
        u <= b[1][0] &&
        b[0][1] <= v &&
        v <= b[1][1] &&
        ctx.isPointInPath(d, u, v),
    );
    ctx.restore();
    return shape?.id;
  }
  canvas.onpointermove = (e) => {
    if (drag || e.pointerType === "touch") return;
    const x = e.offsetX,
      y = e.offsetY,
      id = hit(x, y);
    canvas.style.cursor = id ? "pointer" : "grab";
    onHover(id ? { id, x, y } : null);
  };
  canvas.onpointerleave = () => onHover(null);
  canvas.onclick = (e) => {
    const id = hit(e.offsetX, e.offsetY);
    if (id) openPlace(data.results.get(id)!.place);
  };
  function fly(target: ZoomTransform, instant = false) {
    cancelAnimationFrame(anim);
    const from = current,
      start = performance.now();
    const step = (now: number) => {
      const t =
        instant || matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 1
          : Math.min(1, (now - start) / 520);
      const f = t * t * (3 - 2 * t);
      const mix = (a: number, b: number) => a + (b - a) * f;
      selection.call(
        behavior.transform,
        zoomIdentity
          .translate(mix(from.x, target.x), mix(from.y, target.y))
          .scale(mix(from.k, target.k)),
      );
      if (t < 1) anim = requestAnimationFrame(step);
    };
    step(start);
  }
  function position(instant = false) {
    const { left, right, focus } = useStore.getState();
    const panel =
      parseFloat(getComputedStyle(canvas).getPropertyValue("--side")) || 300;
    const l = !narrow() && left ? panel + 22 : 0,
      r = !narrow() && right ? panel + 22 : 0;
    const width = w - l - r;
    const sheet = narrow() && useStore.getState().panel;
    const sheetHeight = sheet
      ? (document.querySelector("aside")?.offsetHeight ?? 0)
      : 0;
    const top = sheet ? 22 : narrow() ? 62 : 55;
    const bottom = sheet
      ? 0
      : narrow()
        ? window.innerHeight > 700
          ? 198
          : 90
        : 85;
    const height = Math.max(0, h - sheetHeight - top - bottom);
    base = Math.max(0.12, Math.min((width - 26) / 840, (height - 20) / 505));
    behavior.scaleExtent([base * 0.72, base * 76]);
    const k = focus ? Math.min(16, Math.max(5, base * 10)) : base;
    const [x, y] = focus ? coords(focus) : [470, 323];
    fly(
      zoomIdentity
        .translate(l + width / 2 - x * k, top + height * 0.49 - y * k)
        .scale(k),
      instant,
    );
  }
  const resize = new ResizeObserver(() => {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    s = Math.min(devicePixelRatio, 2);
    canvas.width = w * s;
    canvas.height = h * s;
    position(true);
  });
  resize.observe(canvas);
  const clearPreview = preview.subscribe(drawSoon);
  const unsub = useStore.subscribe((st, prev) => {
    if (
      (narrow() && !!st.panel !== !!prev.panel) ||
      st.focus !== prev.focus ||
      st.left !== prev.left ||
      st.right !== prev.right
    )
      position();
    if (
      st.dark !== prev.dark ||
      st.layer !== prev.layer ||
      st.markers !== prev.markers ||
      st.selected !== prev.selected
    )
      drawSoon();
  });
  return {
    set(next: Data) {
      data = next;
      drawSoon();
    },
    reset() {
      overview();
      position();
    },
    zoom(n: number) {
      const k = Math.min(base * 76, Math.max(base * 0.72, current.k * n));
      const [x, y] = current.invert([w / 2, h / 2]);
      fly(zoomIdentity.translate(w / 2 - x * k, h / 2 - y * k).scale(k));
    },
    locate(lon: number, lat: number) {
      const xy = projection([lon, lat]);
      if (xy) {
        const id = hit(...current.apply(xy), true);
        if (id) {
          openPlace(data.results.get(id)!.place, lon, lat);
          return;
        }
      }
      update({ toast: "No US county found at this location." });
    },
    destroy() {
      unsub();
      clearPreview();
      resize.disconnect();
      cancelAnimationFrame(anim);
      cancelAnimationFrame(frame);
      selection.on(".zoom", null);
      canvas.onpointermove = canvas.onclick = canvas.onpointerleave = null;
    },
  };
}

export default function MapView({
  atlas,
  results,
  pins,
  controls,
}: Data & { controls: Ref<{ reset: () => void }> }) {
  const ref = useRef<HTMLCanvasElement>(null),
    api = useRef<ReturnType<typeof setup> | null>(null);
  useImperativeHandle(controls, () => ({ reset: () => api.current?.reset() }));
  const [hover, setHover] = useState<Hover | null>(null);
  const [menu, toggle] = useState(false);
  const { layer, prefs, dark, markers, level } = useStore();
  const layerButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!menu) return;
    function dismiss(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        toggle(false);
        layerButton.current?.focus();
      }
    }
    document.addEventListener("keydown", dismiss);
    return () => document.removeEventListener("keydown", dismiss);
  }, [menu]);
  useEffect(() => {
    if (!api.current)
      api.current = setup(ref.current!, { atlas, results, pins }, setHover);
    else api.current.set({ atlas, results, pins });
  }, [atlas, results, pins]);
  useEffect(
    () => () => {
      api.current?.destroy();
      api.current = null;
    },
    [],
  );
  const r = hover && results.get(hover.id);
  function locate() {
    if (!navigator.geolocation)
      return update({ toast: "Location needs a secure connection." });
    update({ toast: "Looking for your county…" });
    navigator.geolocation.getCurrentPosition(
      (p) => {
        update({ toast: "" });
        api.current?.locate(p.coords.longitude, p.coords.latitude);
      },
      () => update({ toast: "Location unavailable. Try searching instead." }),
      { timeout: 12000 },
    );
  }
  return (
    <>
      <canvas
        ref={ref}
        className="absolute inset-0 size-full touch-none"
        aria-label="Map of US county matches. Search or use the ranked list for keyboard navigation."
      />
      {hover && r && (
        <div
          className="tooltip"
          style={{
            left: Math.max(8, Math.min(hover.x + 15, innerWidth - 220)),
            top: Math.max(8, hover.y - 82),
          }}
        >
          <b>
            {r.place.name}, {r.place.state}
          </b>
          <br />
          {layer !== "match" && format(layer, r.place[layer]) + " · "}
          {layer === "match" && r.fail
            ? "Dealbreaker"
            : getScore(r, layer) == null
              ? "No score"
              : getScore(r, layer) + "% match"}
        </div>
      )}
      {menu && (
        <button
          className="layerDismiss"
          aria-label="Close map menu"
          onClick={() => toggle(false)}
        />
      )}
      <div className="layer">
        <button
          className="float pill"
          ref={layerButton}
          aria-expanded={menu}
          onClick={() => toggle(!menu)}
        >
          <Layers size={17} />
          {layer === "match" ? "Map layers" : metrics[layer][0]}
          <ChevronDown size={15} />
        </button>
        {menu && (
          <>
            <div className="float menu">
              <h4>Color counties by</h4>
              {(
                ["match", ...keys.filter((k) => prefs[k].weight)] as Layer[]
              ).map((k) => (
                <button
                  key={k}
                  onClick={() => {
                    update({ layer: k });
                    toggle(false);
                  }}
                >
                  {k === "match" ? "Overall match" : metrics[k][0]}
                  {k === layer && <Check size={16} />}
                </button>
              ))}
              <hr />
              <button onClick={() => update({ markers: !markers })}>
                <MapPin size={16} />
                Rank pins {markers && <Check size={16} />}
              </button>
              <button onClick={() => update({ dark: !dark })}>
                {dark ? <Sun size={16} /> : <Moon size={16} />}
                {dark ? "Light" : "Dark"} basemap
              </button>
            </div>
          </>
        )}
      </div>
      <div className="tools">
        <div className="float">
          <button
            aria-label="Reset map"
            title="Reset map"
            onClick={() => api.current?.reset()}
          >
            <Maximize />
          </button>
          <button
            aria-label="Use current location"
            title="Use current location"
            onClick={locate}
          >
            <LocateFixed />
          </button>
        </div>
        <div className="float">
          <button aria-label="Zoom in" onClick={() => api.current?.zoom(1.6)}>
            <Plus />
          </button>
          <button
            aria-label="Zoom out"
            onClick={() => api.current?.zoom(1 / 1.6)}
          >
            <Minus />
          </button>
        </div>
      </div>
      <div className="float legend">
        <div className="flex items-center justify-between">
          <b>
            {layer === "match"
              ? "County match %"
              : metrics[layer][0] + " match %"}
          </b>
          <span>
            {layer === "match" &&
              keys.some((k) => prefs[k].hard && prefs[k].weight) && (
                <>
                  <i className="failed" />
                  Excluded　
                </>
              )}
            <i />
            No data
          </span>
        </div>
        <div className="scale">
          {colors.map((c, i) => (
            <span key={c}>
              <i style={{ background: c }} />
              {["<50", "50–59", "60–69", "70–79", "80–89", "90+"][i]}
            </span>
          ))}
        </div>
        {layer === "match" && markers && pins.length > 0 && (
          <div className="pinKey">
            <MapPin size={14} />
            <span className="desk">
              Numbered pins show top{" "}
              {level === "town"
                ? "towns"
                : level === "zip"
                  ? "ZIP areas"
                  : "counties"}
            </span>
            <span className="mobile">
              Tap a pin or county to open its scorecard
            </span>
          </div>
        )}
      </div>
    </>
  );
}
