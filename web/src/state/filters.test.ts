import { beforeEach, describe, expect, it } from "vitest";
import { useApp } from "./store";

const reset = () => useApp.setState({ map: "AmbroseValley", days: [], matchId: null, mode: "replay", matchSort: "tracked", t: 0, playing: false });

describe("filters slice", () => {
  beforeEach(reset);

  it("toggleDay adds in chronological order and removes on a second click", () => {
    const { toggleDay } = useApp.getState();
    toggleDay("2026-02-12"); toggleDay("2026-02-10");
    expect(useApp.getState().days).toEqual(["2026-02-10", "2026-02-12"]);
    toggleDay("2026-02-12");
    expect(useApp.getState().days).toEqual(["2026-02-10"]);
  });

  it("switching map clears the selected match, zone and playback", () => {
    useApp.setState({ matchId: "m", t: 50, playing: true, zone: { u0: 0, v0: 0, u1: 1, v1: 1 } });
    useApp.getState().setMap("Lockdown");
    expect(useApp.getState()).toMatchObject({ map: "Lockdown", matchId: null, t: 0, playing: false, zone: null });
  });

  it("toggles actor kinds and markers independently", () => {
    useApp.getState().toggleActorKind("bot");
    useApp.getState().toggleMarker("loot");
    const s = useApp.getState();
    expect(s.show).toEqual({ human: true, bot: false });
    expect(s.markers.loot).toBe(false);
    expect(s.markers.storm).toBe(true);
    s.toggleActorKind("bot"); s.toggleMarker("loot");
  });

  it("heat mode stops playback", () => {
    useApp.setState({ playing: true });
    useApp.getState().setMode("heat");
    expect(useApp.getState().playing).toBe(false);
  });

  it("remembers the match sort", () => {
    useApp.getState().setMatchSort("longest");
    expect(useApp.getState().matchSort).toBe("longest");
  });
});

describe("focus and zone drafts", () => {
  it("hiding the focused actor's kind drops the focus; hiding the other kind keeps it", () => {
    const actors = [{ id: "h", kind: "human" }, { id: "b", kind: "bot" }];
    useApp.setState({ match: { actors } as never, focusId: "h", show: { human: true, bot: true } });
    useApp.getState().toggleActorKind("bot");
    expect(useApp.getState().focusId).toBe("h");
    useApp.getState().toggleActorKind("human");
    expect(useApp.getState().focusId).toBeNull();
    useApp.setState({ match: null, show: { human: true, bot: true } });
  });

  it("leaving zone mode cancels the rectangle being dragged", () => {
    useApp.setState({ zoning: true, draftZone: { u0: 0, v0: 0, u1: 0.5, v1: 0.5 } });
    useApp.getState().setZoning(false);
    expect(useApp.getState().draftZone).toBeNull();
  });
});
