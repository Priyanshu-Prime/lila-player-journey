import type { StateCreator } from "zustand";
import { prepareMatch, type PreparedMatch } from "../lib/match";
import { reconcile, type Selection } from "../lib/matchList";
import type { DataRepository } from "../lib/repository";
import type { DataIndex, HeatmapFile, MapId } from "../lib/schema";
import type { AppState } from "./store";

/**
 * State patch for a selection fix from `reconcile`. Swapping the match starts it fresh, like clicking it in the list
 * (playhead reset, nothing focused); clearing it also drops the drawn match so nothing stale stays on the map.
 */
export function selectionPatch(fix: Partial<Selection>): Partial<AppState> {
  if (!("matchId" in fix)) return fix;
  return { ...fix, t: 0, playing: false, focusId: null, ...(fix.matchId === null ? { match: null, matchStatus: "idle" as const } : {}) };
}

export type LoadStatus = "idle" | "loading" | "ready" | "error";

export interface DataSlice {
  index: DataIndex | null;
  indexStatus: LoadStatus;
  match: PreparedMatch | null;
  matchStatus: LoadStatus;
  heat: Partial<Record<MapId, HeatmapFile>>;
  /** Per map, so a late reply for one map never marks another as loaded. Heat failures stay in the heat panel. */
  heatStatus: Partial<Record<MapId, LoadStatus>>;
  /** Index or match failure: message naming the file, shown over the map with a Retry button. */
  error: string | null;
  loadIndex(): Promise<void>;
  loadMatch(id: string): Promise<void>;
  loadHeat(map: MapId): Promise<void>;
}

export const createDataSlice = (repo: DataRepository): StateCreator<AppState, [], [], DataSlice> => (set, get) => ({
  index: null,
  indexStatus: "idle",
  match: null,
  matchStatus: "idle",
  heat: {},
  heatStatus: {},
  error: null,

  async loadIndex() {
    set({ indexStatus: "loading", error: null });
    try {
      const index = await repo.getIndex();
      // Fix the URL-restored selection in the same update, so a stale link never flashes an empty state.
      const { map, days, matchId } = get();
      set({ index, indexStatus: "ready", ...selectionPatch(reconcile(index, { map, days, matchId })) });
    } catch (e) {
      set({ indexStatus: "error", error: (e as Error).message });
    }
  },

  async loadMatch(id) {
    // A link with a time keeps it; otherwise open on the finished match, so the whole journey is on screen.
    // The intent is read now, not when the file arrives, so input during the load cannot change where it opens.
    const linkT = get().t;
    const openAt = (duration: number) => (linkT > 0 ? Math.min(linkT, duration) : duration);
    const loaded = get().match;
    if (loaded?.detail.id === id) {   // already drawn (e.g. an effect re-ran): just settle the state
      set({ matchStatus: "ready", t: openAt(loaded.duration), error: null });
      return;
    }
    // Drop the previous match so it never shows under the new selection (or on another map's image) while loading.
    set({ match: null, matchStatus: "loading", playing: false, error: null });
    try {
      const detail = await repo.getMatch(id);
      if (get().matchId !== id) return;  // the user picked another match meanwhile
      const match = prepareMatch(detail);
      set({ match, matchStatus: "ready", t: openAt(match.duration), playing: false, error: null });
    } catch (e) {
      if (get().matchId !== id) return;  // a failure for a match nobody is looking at any more must not cover the current one
      set({ matchStatus: "error", error: (e as Error).message });
    }
  },

  async loadHeat(map) {
    if (get().heat[map] || get().heatStatus[map] === "loading") return;
    const status = (st: LoadStatus) => set({ heatStatus: { ...get().heatStatus, [map]: st } });
    status("loading");
    try {
      const file = await repo.getHeatmap(map);
      set({ heat: { ...get().heat, [map]: file }, heatStatus: { ...get().heatStatus, [map]: "ready" } });
    } catch {
      status("error");   // shown with a Retry in the heat panel and zone card; the map itself still works
    }
  },
});
