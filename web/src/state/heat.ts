import type { StateCreator } from "zustand";
import type { AppState } from "./store";

// OWNED BY TASK "heatmaps". Add fields/actions here if needed; keep the existing ones.
export type HeatKind = "traffic" | "kills" | "deaths" | "storm" | "loot";

export interface HeatSlice {
  heatKind: HeatKind;
  heatOpacity: number;  // 0..1
  heatRadius: number;   // blur, in heat cells
  setHeatKind(k: HeatKind): void;
  setHeatOpacity(o: number): void;
  setHeatRadius(r: number): void;
}

export const createHeatSlice: StateCreator<AppState, [], [], HeatSlice> = (set) => ({
  heatKind: "kills",
  heatOpacity: 0.85,
  heatRadius: 1,
  setHeatKind: (heatKind) => set({ heatKind }),
  setHeatOpacity: (heatOpacity) => set({ heatOpacity }),
  setHeatRadius: (heatRadius) => set({ heatRadius }),
});
