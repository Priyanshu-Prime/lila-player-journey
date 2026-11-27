import type { StateCreator } from "zustand";
import { prepareMatch, type PreparedMatch } from "../lib/match";
import type { DataRepository } from "../lib/repository";
import type { DataIndex, HeatmapFile, MapId } from "../lib/schema";
import type { AppState } from "./store";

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
      set({ index: await repo.getIndex(), indexStatus: "ready" });
    } catch (e) {
      set({ indexStatus: "error", error: (e as Error).message });
    }
  },

  async loadMatch(id) {
    if (get().match?.detail.id === id) return;
    set({ matchStatus: "loading", error: null });
    try {
      const detail = await repo.getMatch(id);
      if (get().matchId !== id) return;  // the user picked another match meanwhile
      const match = prepareMatch(detail);
      set({ match, matchStatus: "ready", t: Math.min(get().t, match.duration) });
    } catch (e) {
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
