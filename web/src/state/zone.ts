import type { StateCreator } from "zustand";
import type { AppState } from "./store";

// OWNED BY TASK "zone-inspector". Add fields/actions here if needed; keep the existing ones.
/** A rectangle in UV space (0..1). u0/v0 is always the top-left corner once normalised. */
export interface Zone { u0: number; v0: number; u1: number; v1: number }

/** Smallest zone side in UV: 1% of the map each way. Applies to drawn zones and to zones in links. */
export const MIN_ZONE = 0.01;

export const normaliseZone = (z: Zone): Zone => ({
  u0: Math.max(0, Math.min(z.u0, z.u1)), v0: Math.max(0, Math.min(z.v0, z.v1)),
  u1: Math.min(1, Math.max(z.u0, z.u1)), v1: Math.min(1, Math.max(z.v0, z.v1)),
});

export interface ZoneSlice {
  zone: Zone | null;
  /** The rectangle being dragged right now (drawn but not yet inspected). */
  draftZone: Zone | null;
  zoning: boolean;
  setZone(z: Zone | null): void;
  setDraftZone(z: Zone | null): void;
  setZoning(on: boolean): void;
}

export const createZoneSlice: StateCreator<AppState, [], [], ZoneSlice> = (set) => ({
  zone: null,
  draftZone: null,
  zoning: false,
  setZone: (z) => set({ zone: z ? normaliseZone(z) : null }),
  setDraftZone: (draftZone) => set({ draftZone }),
  setZoning: (zoning) => set(zoning ? { zoning } : { zoning, draftZone: null }),  // leaving zone mode cancels a drag in progress
});
