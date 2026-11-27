import type { StateCreator } from "zustand";
import type { MatchEvent } from "../lib/match";
import type { AppState } from "./store";

export interface ViewSlice {
  /** Actor focused from the roster (others dim). */
  focusId: string | null;
  /** Event under the pointer and its screen position inside the stage. */
  hover: { event: MatchEvent; x: number; y: number } | null;
  zoomPct: number;
  setFocus(id: string | null): void;
  setHover(h: ViewSlice["hover"]): void;
  setZoomPct(p: number): void;
}

export const createViewSlice: StateCreator<AppState, [], [], ViewSlice> = (set, get) => ({
  focusId: null,
  hover: null,
  zoomPct: 100,
  setFocus: (id) => set({ focusId: get().focusId === id ? null : id }),
  setHover: (hover) => set({ hover }),
  setZoomPct: (zoomPct) => set({ zoomPct }),
});
