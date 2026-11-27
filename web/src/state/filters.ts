import type { StateCreator } from "zustand";
import { MARKER_ORDER, type MarkerType } from "../lib/events";
import type { MatchSortKey } from "../lib/matchList";
import type { ActorKind, MapId } from "../lib/schema";
import type { AppState } from "./store";

export type Mode = "replay" | "heat";

export interface FiltersSlice {
  map: MapId;
  /** Selected days (YYYY-MM-DD). Empty means all days. */
  days: string[];
  matchId: string | null;
  show: Record<ActorKind, boolean>;
  markers: Record<MarkerType, boolean>;
  mode: Mode;
  matchSort: MatchSortKey;
  setMap(map: MapId): void;
  toggleDay(day: string): void;
  setDays(days: string[]): void;
  selectMatch(id: string | null): void;
  toggleActorKind(kind: ActorKind): void;
  toggleMarker(type: MarkerType): void;
  setMode(mode: Mode): void;
  setMatchSort(key: MatchSortKey): void;
}

export const createFiltersSlice: StateCreator<AppState, [], [], FiltersSlice> = (set, get) => ({
  map: "AmbroseValley",
  days: [],
  matchId: null,
  show: { human: true, bot: true },
  markers: Object.fromEntries(MARKER_ORDER.map((m) => [m, true])) as Record<MarkerType, boolean>,
  mode: "replay",
  matchSort: "tracked",

  setMap: (map) => set({ map, matchId: null, match: null, zone: null, t: 0, playing: false }),
  toggleDay: (day) => {
    const days = get().days;
    set({ days: days.includes(day) ? days.filter((d) => d !== day) : [...days, day].sort() });
  },
  setDays: (days) => set({ days: [...days].sort() }),
  selectMatch: (id) => set({ matchId: id, t: 0, playing: false, focusId: null }),
  toggleActorKind: (kind) => set({ show: { ...get().show, [kind]: !get().show[kind] } }),
  toggleMarker: (type) => set({ markers: { ...get().markers, [type]: !get().markers[type] } }),
  setMode: (mode) => set({ mode, playing: mode === "heat" ? false : get().playing }),
  setMatchSort: (matchSort) => set({ matchSort }),
});
