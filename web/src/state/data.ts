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
  heatStatus: LoadStatus;
  /** Message naming the file that failed, shown with a Retry button. */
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
  heatStatus: "idle",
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
    const openAt = (duration: number) => (get().t > 0 ? Math.min(get().t, duration) : duration);
    const loaded = get().match;
    if (loaded?.detail.id === id) {   // e.g. A -> B -> back to A before B arrived: A is still drawn, just settle the state
      set({ matchStatus: "ready", t: openAt(loaded.duration) });
      return;
    }
    set({ matchStatus: "loading", error: null });
    try {
      const detail = await repo.getMatch(id);
      if (get().matchId !== id) return;  // the user picked another match meanwhile
      const match = prepareMatch(detail);
      set({ match, matchStatus: "ready", t: openAt(match.duration), error: null });
    } catch (e) {
      if (get().matchId !== id) return;  // a failure for a match nobody is looking at any more must not cover the current one
      set({ matchStatus: "error", error: (e as Error).message });
    }
  },

  async loadHeat(map) {
    if (get().heat[map]) return;
    set({ heatStatus: "loading" });
    try {
      const file = await repo.getHeatmap(map);
      set({ heat: { ...get().heat, [map]: file }, heatStatus: "ready" });
    } catch (e) {
      set({ heatStatus: "error", error: (e as Error).message });
    }
  },
});
