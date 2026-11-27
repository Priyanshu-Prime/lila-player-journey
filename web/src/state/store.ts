import { create } from "zustand";
import { repository } from "../lib/repository";
import { createDataSlice, type DataSlice } from "./data";
import { createFiltersSlice, type FiltersSlice } from "./filters";
import { createHeatSlice, type HeatSlice } from "./heat";
import { createPlaybackSlice, type PlaybackSlice } from "./playback";
import { readUrlState } from "./url";
import { createViewSlice, type ViewSlice } from "./view";
import { createZoneSlice, type ZoneSlice } from "./zone";

/** One store, split into slices by concern. Components select only the fields they use. */
export type AppState = DataSlice & FiltersSlice & PlaybackSlice & HeatSlice & ZoneSlice & ViewSlice;

export const useApp = create<AppState>()((set, get, api) => ({
  ...createDataSlice(repository)(set, get, api),
  ...createFiltersSlice(set, get, api),
  ...createPlaybackSlice(set, get, api),
  ...createHeatSlice(set, get, api),
  ...createZoneSlice(set, get, api),
  ...createViewSlice(set, get, api),
  ...readUrlState(),   // a shared link restores map, days, match, layers, time and zone
}));
