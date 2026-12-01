import { describe, expect, it } from "vitest";
import { create } from "zustand";
import type { DataRepository } from "../lib/repository";
import type { MatchDetail } from "../lib/schema";
import { createDataSlice, selectionPatch } from "./data";
import { createFiltersSlice } from "./filters";
import { createHeatSlice } from "./heat";
import { createPlaybackSlice } from "./playback";
import type { AppState } from "./store";
import { createViewSlice } from "./view";
import { createZoneSlice } from "./zone";

describe("selectionPatch", () => {
  it("passes a fix without a match change through untouched", () =>
    expect(selectionPatch({ days: ["2026-02-10"] })).toEqual({ days: ["2026-02-10"] }));
  it("a swapped match starts fresh: playhead reset, not playing, nothing focused", () =>
    expect(selectionPatch({ matchId: "b" })).toEqual({ matchId: "b", t: 0, playing: false, focusId: null }));
  it("no match in view also clears the drawn match", () =>
    expect(selectionPatch({ matchId: null })).toMatchObject({ matchId: null, match: null, matchStatus: "idle" }));
});

// ---- loading, against an in-memory repository ----
const detail = (id: string, dur: number): MatchDetail => ({
  id, map: "AmbroseValley", day: "2026-02-10", start: 0, dur, humans: 1, bots: 0, numericHumans: 0,
  kills: 0, deaths: 0, storm: 0, loot: 0, survived: 1, folders: ["February_10"],
  actors: [{ id: "0019c582-574d-4a53-9f77-554519b75b4c", kind: "human", numeric_id: false, outcome: "survived", death_t: null, end_t: dur, path: [[0, 0, 0], [dur, 1, 1]], events: [] }],
});

function storeWith(repo: Partial<DataRepository>) {
  return create<AppState>()((set, get, api) => ({
    ...createDataSlice(repo as DataRepository)(set, get, api),
    ...createFiltersSlice(set, get, api), ...createPlaybackSlice(set, get, api), ...createHeatSlice(set, get, api),
    ...createZoneSlice(set, get, api), ...createViewSlice(set, get, api),
  }));
}

describe("loadMatch", () => {
  it("drops the old match while the new one loads, then opens it at its end", async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    const s = storeWith({ getMatch: async (id: string) => { if (id === "b") await gate; return detail(id, id === "a" ? 100 : 200); } });
    s.setState({ matchId: "a" }); await s.getState().loadMatch("a");
    s.setState({ matchId: "b", t: 0 });
    const pending = s.getState().loadMatch("b");
    expect(s.getState()).toMatchObject({ match: null, matchStatus: "loading" });
    s.setState({ t: 42, playing: true });   // the user pressed play / scrubbed during the load
    release(); await pending;
    expect(s.getState()).toMatchObject({ matchStatus: "ready", t: 200, playing: false });
  });

  it("keeps a link's time, clamped to the match", async () => {
    const s = storeWith({ getMatch: async (id: string) => detail(id, 100) });
    s.setState({ matchId: "a", t: 999 }); await s.getState().loadMatch("a");
    expect(s.getState().t).toBe(100);
  });

  it("clears an old error when the requested match is already drawn", async () => {
    const s = storeWith({ getMatch: async (id: string) => detail(id, 100) });
    s.setState({ matchId: "a" }); await s.getState().loadMatch("a");
    s.setState({ error: "Could not load matches/b.json" });
    await s.getState().loadMatch("a");
    expect(s.getState()).toMatchObject({ error: null, matchStatus: "ready" });
  });
});

describe("loadHeat", () => {
  it("tracks status per map and keeps failures out of the shared error", async () => {
    const s = storeWith({ getHeatmap: async () => { throw new Error("Could not load heatmaps/GrandRift.json"); } });
    await s.getState().loadHeat("GrandRift");
    expect(s.getState().heatStatus).toEqual({ GrandRift: "error" });
    expect(s.getState().error).toBeNull();
  });
});
