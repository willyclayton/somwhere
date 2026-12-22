import { create, createStore } from "zustand";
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
import type { Town, LocalIndex, Level } from "./local";
export type { Town } from "./local";
type State = {
  prefs: Profile;
  index?: LocalIndex;
  level: Level;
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
  returnTo: "saved" | "results";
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
      level: "town",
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
      returnTo: "results",
      selected: "",
      focus: null,
      sort: "match",
      layer: "match",
      diverse: true,
      dark: false,
      markers: true,
      toast: "",
      towns: [],
      places: [],
    }),
    {
      name: "somewhere-v1",
      version: 2,
      migrate: (old) => {
        const previous = old as { saved: string[]; prefs?: Profile };
        const prefs = { ...defaults };
        // Adopt the new priorities while keeping existing user targets.
        for (const k of keys)
          if (previous.prefs?.[k]) {
            const prior = previous.prefs[k];
            prefs[k] = {
              ...prior,
              weight: defaults[k].weight,
              hard: defaults[k].weight ? prior.hard : false,
            };
          }
        return { prefs, saved: previous.saved ?? [] };
      },
      skipHydration: true,
      partialize: ({ prefs, saved, level, diverse }) => ({
        prefs,
        saved,
        level,
        diverse,
      }),
    },
  ),
);
// Hover previews redraw only the map, without persisting a navigation change.
export const preview = createStore<string>(() => "");
export const update = useStore.setState;
export const narrow = () => matchMedia("(max-width: 960px)").matches;
export function openPlace(place: Place, x = place.x, y = place.y) {
  preview.setState("");
  const { panel, returnTo } = useStore.getState();
  update({
    returnTo:
      panel === "detail" ? returnTo : panel === "saved" ? "saved" : "results",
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
  const { level, diverse } = useStore.getState();
  url.searchParams.set("view", level);
  url.searchParams.set("diverse", diverse ? "1" : "0");
  return url.href;
}
export function parseUrl(query: string) {
  const items = query.split("~");
  if (items.length !== keys.length && items.length !== 10) return;
  const prefs = { ...defaults };
  for (const [i, k] of keys.entries()) {
    if (i >= items.length) {
      prefs[k] = { ...defaults[k], weight: 0 };
      continue;
    }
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
