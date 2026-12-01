import type { StateCreator } from "zustand";
import type { Actor, MatchEvent } from "../lib/match";
import type { AppState } from "./store";

/** What the pointer is over: an event marker, or a player's live position dot during replay. */
export type HoverTarget = { event: MatchEvent } | { actor: Actor };

export interface ViewSlice {
  /** Actor focused from the roster (others dim). */
  focusId: string | null;
  /** Thing under the pointer and the pointer's screen position inside the stage. */
  hover: (HoverTarget & { x: number; y: number }) | null;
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
