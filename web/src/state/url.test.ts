// Import the store first: store.ts and url.ts import each other, and url.ts must finish loading before the store reads the URL.
import "./store";
import { beforeEach, describe, expect, it } from "vitest";
import { MARKER_ORDER, type MarkerType } from "../lib/events";
import { parse, readUrlState, serialize, type UrlState } from "./url";

const allOn = Object.fromEntries(MARKER_ORDER.map((m) => [m, true])) as Record<MarkerType, boolean>;
const base: UrlState = {
  map: "AmbroseValley", days: [], matchId: null, mode: "replay", heatKind: "kills", t: 0, playing: false,
  zone: null, show: { human: true, bot: true }, markers: allOn,
};
const urlFields = (s: ReturnType<typeof parse>): UrlState => ({
  map: s.map, days: s.days, matchId: s.matchId, mode: s.mode, heatKind: s.heatKind, t: s.t, playing: s.playing,
  zone: s.zone, show: s.show, markers: s.markers,
});

describe("serialize", () => {
  it("is empty for the default state, so plain links stay clean", () => expect(serialize(base)).toBe(""));
  it("writes only what differs from the defaults", () => {
    expect(serialize({ ...base, map: "GrandRift", matchId: "abc.json-1" })).toBe("#map=GrandRift&match=abc.json-1");
  });
  it("omits t while playing", () => {
    expect(serialize({ ...base, t: 90, playing: true })).toBe("");
    expect(serialize({ ...base, t: 90.7 })).toBe("#t=90");
  });
  it("lists hidden actor kinds and disabled markers", () => {
    const s = serialize({ ...base, show: { human: true, bot: false }, markers: { ...allOn, loot: false, storm: false } });
    expect(s).toBe("#hide=bot&off=loot,storm");
  });
});

describe("parse", () => {
  it("reads the documented example", () => {
    const s = parse("#map=GrandRift&days=2026-02-10,2026-02-11&match=m1&mode=heat&heat=deaths&t=125&zone=0.1000,0.2000,0.3000,0.4000&hide=bot&off=loot,storm");
    expect(s).toMatchObject({
      map: "GrandRift", days: ["2026-02-10", "2026-02-11"], matchId: "m1", mode: "heat", heatKind: "deaths", t: 125,
      zone: { u0: 0.1, v0: 0.2, u1: 0.3, v1: 0.4 }, show: { human: true, bot: false },
    });
    expect(s.markers.loot).toBe(false);
    expect(s.markers.storm).toBe(false);
    expect(s.markers.bot_died).toBe(true);
  });
  it("round-trips a full state", () => {
    const full: UrlState = {
      map: "Lockdown", days: ["2026-02-12"], matchId: "x-1", mode: "heat", heatKind: "storm", t: 42, playing: false,
      zone: { u0: 0.25, v0: 0.5, u1: 0.75, v1: 0.9 }, show: { human: false, bot: true }, markers: { ...allOn, unpaired: false },
    };
    expect(urlFields(parse(serialize(full)))).toEqual(full);
  });
  it("round-trips the default state", () => expect(urlFields(parse(serialize(base)))).toEqual(base));
  it("ignores unknown or invalid values and falls back to defaults", () => {
    const s = parse("#map=Atlantis&days=today,2026-2-1,2026-02-10&match=../etc&mode=3d&heat=lava&t=-5&off=loot,nonsense&hide=ghost");
    expect(s).toMatchObject({ map: "AmbroseValley", days: ["2026-02-10"], matchId: null, mode: "replay", heatKind: "kills", t: 0 });
    expect(s.markers.loot).toBe(false);
    expect(Object.keys(s.markers).sort()).toEqual([...MARKER_ORDER].sort());
    expect(s.show).toEqual({ human: true, bot: true });
  });
  it.each(["1.5", "abc", "", "1e3"])("rejects t=%s", (t) => expect(parse(`#t=${t}`).t).toBe(0));
  it.each(["0.1,0.2,0.3", "0.1,0.2,0.3,1.5", "a,b,c,d", "0.5,0.5,0.5,0.9", "-0.1,0,0.5,0.5"])("rejects zone=%s", (z) =>
    expect(parse(`#zone=${z}`).zone).toBeNull());
  it("normalises a zone given in any corner order", () =>
    expect(parse("#zone=0.8,0.9,0.2,0.1").zone).toEqual({ u0: 0.2, v0: 0.1, u1: 0.8, v1: 0.9 }));
  it("never starts playing or in zoning mode from a link", () => expect(parse("#t=5")).toMatchObject({ playing: false, zoning: false }));
});

describe("readUrlState", () => {
  beforeEach(() => { location.hash = ""; });
  it("reads location.hash by default", () => {
    location.hash = "#map=Lockdown";
    expect(readUrlState().map).toBe("Lockdown");
  });
});

describe("zone in links", () => {
  it("rounds outward, so a zone just over the minimum survives its own link", () => {
    const zone = { u0: 0.21740, v0: 0.3, u1: 0.22745, v1: 0.31005 };
    const back = parse(serialize({ ...base, zone })).zone!;
    expect(back.u1 - back.u0).toBeGreaterThanOrEqual(0.01);
    expect(back.v1 - back.v0).toBeGreaterThanOrEqual(0.01);
    expect(back.u0).toBeLessThanOrEqual(zone.u0);
    expect(back.u1).toBeGreaterThanOrEqual(zone.u1);
  });
});
