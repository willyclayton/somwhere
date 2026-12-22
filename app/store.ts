import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  defaults,
  keys,
  metrics,
  type Key,
  type Setting,
  type Profile,
  type Place,
} from "./score";
export type Layer = "match" | Key;
export type Panel = "prefs" | "results" | "saved" | "detail" | null;
export type Town = [string, string, number, number];
type State = {
  prefs: Profile;
  set: (key: Key, p: Partial<Setting>) => void;
  saved: string[];
  save: (id: string) => void;
  layer: Layer;
  sort: Layer;
  diverse: boolean;
  dark: boolean;
  markers: boolean;
  left: boolean;
  right: boolean;
  panel: Panel;
  selected: string;
  focus: Place | null;
  toast: string;
  towns: Town[];
  places: Place[];
};
export const useStore = create<State>()(
  persist(
    (set) => ({
      prefs: defaults,
      set: (key, p) =>
        set((s) => ({
          prefs: { ...s.prefs, [key]: { ...s.prefs[key], ...p } },
        })),
      saved: [],
      save: (id) =>
        set((s) => ({
          saved: s.saved.includes(id)
            ? s.saved.filter((i) => i !== id)
            : [id, ...s.saved],
        })),
      left: true,
      right: true,
      panel: "results",
      selected: "",
      focus: null,
      sort: "match",
      layer: "match",
      diverse: false,
      dark: false,
      markers: true,
      toast: "",
      towns: [],
      places: [],
    }),
    {
      name: "somewhere-v1",
      skipHydration: true,
      partialize: ({ prefs, saved }) => ({ prefs, saved }),
    },
  ),
);
export const update = useStore.setState;
export const narrow = () => matchMedia("(max-width: 960px)").matches;
export function openPlace(place: Place, x = place.x, y = place.y) {
  update({
    panel: "detail",
    right: true,
    selected: place.id,
    focus: { ...place, x, y },
  });
}
export function overview() {
  update({ focus: null, selected: "", panel: narrow() ? null : "results" });
}
export function shareUrl(prefs: Profile) {
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set(
    "p",
    keys
      .map((k) => {
        const { mode, value, end, weight, hard } = prefs[k];
        return [mode, value, end, weight, +hard].join(".");
      })
      .join("~"),
  );
  return url.href;
}
export function parseUrl(query: string) {
  const items = query.split("~");
  if (items.length !== keys.length) return;
  const prefs = { ...defaults };
  for (const [i, k] of keys.entries()) {
    const [mode, ...nums] = items[i].split(".");
    const [value, end, weight, hard] = nums.map(Number);
    const [, , min, max] = metrics[k];
    if (
      nums.length !== 4 ||
      !nums.every((n) => /^-?\d+$/.test(n)) ||
      !["min", "max", "range", "target"].includes(mode) ||
      value < min ||
      value > max ||
      end < min ||
      end > max ||
      (mode === "range" && end < value) ||
      weight < 0 ||
      weight > 4 ||
      ![0, 1].includes(hard)
    )
      return;
    prefs[k] = {
      mode: mode as Setting["mode"],
      value,
      end,
      weight,
      hard: !!hard,
    };
  }
  return prefs;
}
