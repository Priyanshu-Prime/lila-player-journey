import { describe, expect, it } from "vitest";
import { selectionPatch } from "./data";

describe("selectionPatch", () => {
  it("passes a fix without a match change through untouched", () =>
    expect(selectionPatch({ days: ["2026-02-10"] })).toEqual({ days: ["2026-02-10"] }));
  it("a swapped match starts fresh: playhead reset, not playing, nothing focused", () =>
    expect(selectionPatch({ matchId: "b" })).toEqual({ matchId: "b", t: 0, playing: false, focusId: null }));
  it("no match in view also clears the drawn match", () =>
    expect(selectionPatch({ matchId: null })).toMatchObject({ matchId: null, match: null, matchStatus: "idle" }));
});
