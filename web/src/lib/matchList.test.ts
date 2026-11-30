import { describe, expect, it } from "vitest";
import { botCoverage, defaultMatch, filterMatches, reconcile, sortMatches } from "./matchList";
import type { DataIndex, MatchSummary } from "./schema";

const m = (id: string, o: Partial<MatchSummary>): MatchSummary => ({
  id, map: "AmbroseValley", day: "2026-02-10", start: 0, dur: 100, humans: 1, bots: 0, numericHumans: 0,
  kills: 0, deaths: 0, storm: 0, loot: 0, survived: 0, ...o,
});
const list = [
  m("a", { start: 300, dur: 100, bots: 2, kills: 1, storm: 0 }),
  m("b", { start: 100, dur: 500, bots: 6, kills: 1, storm: 2 }),
  m("c", { start: 200, dur: 300, bots: 6, kills: 4, storm: 1 }),
  m("d", { start: 50, dur: 50, bots: 0, kills: 0, storm: 0, day: "2026-02-11", map: "Lockdown" }),
];
const ids = (l: MatchSummary[]) => l.map((x) => x.id);

describe("sortMatches", () => {
  it("tracked: most actors first, kills break ties", () => expect(ids(sortMatches(list, "tracked"))).toEqual(["c", "b", "a", "d"]));
  it("longest", () => expect(ids(sortMatches(list, "longest"))).toEqual(["b", "c", "a", "d"]));
  it("kills", () => expect(ids(sortMatches(list, "kills"))[0]).toBe("c"));
  it("storm", () => expect(ids(sortMatches(list, "storm"))).toEqual(["b", "c", "a", "d"]));
  it("earliest first", () => expect(ids(sortMatches(list, "earliest"))).toEqual(["d", "b", "c", "a"]));
  it("does not mutate the input", () => {
    const before = ids(list);
    sortMatches(list, "longest");
    expect(ids(list)).toEqual(before);
  });
  it("agrees with defaultMatch for the default sort", () => expect(sortMatches(list, "tracked")[0]).toBe(defaultMatch(list)));
});

describe("filterMatches and botCoverage", () => {
  const index = { matches: list } as DataIndex;
  it("filters by map and days; empty days means all", () => {
    expect(ids(filterMatches(index, "AmbroseValley", []))).toEqual(["a", "b", "c"]);
    expect(ids(filterMatches(index, "Lockdown", ["2026-02-10"]))).toEqual([]);
    expect(ids(filterMatches(index, "Lockdown", ["2026-02-11"]))).toEqual(["d"]);
  });
  it("counts matches with tracked bots", () => {
    expect(botCoverage(list)).toEqual({ withBots: 3, total: 4 });
    expect(botCoverage([])).toEqual({ withBots: 0, total: 0 });
  });
});

describe("reconcile (links and filters made consistent with the data)", () => {
  const index = { days: ["2026-02-10", "2026-02-11"], matches: list } as unknown as DataIndex;
  it("leaves a consistent selection alone", () =>
    expect(reconcile(index, { map: "AmbroseValley", days: [], matchId: "a" })).toEqual({}));
  it("a match link wins over its map param", () =>
    expect(reconcile(index, { map: "AmbroseValley", days: [], matchId: "d" })).toEqual({ map: "Lockdown" }));
  it("drops days the export does not have", () =>
    expect(reconcile(index, { map: "AmbroseValley", days: ["2026-02-10", "2026-03-01"], matchId: "a" })).toEqual({ days: ["2026-02-10"] }));
  it("replaces an unknown match with the richest one in view", () =>
    expect(reconcile(index, { map: "AmbroseValley", days: [], matchId: "nope" })).toEqual({ matchId: "c" }));
  it("replaces a match outside the selected days", () =>
    expect(reconcile(index, { map: "Lockdown", days: ["2026-02-10"], matchId: "d" })).toEqual({ matchId: null }));
});
