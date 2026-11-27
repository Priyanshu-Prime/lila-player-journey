import { describe, expect, it } from "vitest";
import { prepareMatch } from "./match";
import type { HeatmapFile, MatchDetail } from "./schema";
import { area, gridZoneStats, inZone, matchZoneStats, summary } from "./zone";

const z = { u0: 0.25, v0: 0.25, u1: 0.75, v1: 0.75 };
const both = { human: true, bot: true };

const detail: MatchDetail = {
  id: "m", map: "AmbroseValley", day: "2026-02-10", start: 0, dur: 30, humans: 1, bots: 1, numericHumans: 0,
  kills: 1, deaths: 1, storm: 0, loot: 1, survived: 0, folders: [],
  actors: [
    { id: "h", kind: "human", numeric_id: false, outcome: "died_bot", death_t: 20, end_t: 20,
      path: [[0, 0.1, 0.1], [5, 0.5, 0.5], [10, 0.6, 0.6], [15, 0.9, 0.9]],
      events: [[5, 0.5, 0.5, "loot"], [8, 0.5, 0.5, "kill_bot"], [12, 0.1, 0.1, "storm"], [20, 0.6, 0.6, "killed_by_bot"], [22, 0.4, 0.4, "unpaired"]] },
    { id: "1", kind: "bot", numeric_id: true, outcome: "died", death_t: 8, end_t: 8,
      path: [[0, 0.5, 0.5], [5, 0.5, 0.5]], events: [[8, 0.5, 0.5, "bot_died"]] },
  ],
};
const match = prepareMatch(detail);

describe("inZone / area", () => {
  it("includes edges and excludes outside", () => {
    expect(inZone(0.25, 0.75, z)).toBe(true);
    expect(inZone(0.24, 0.5, z)).toBe(false);
  });
  it("computes the share of the map", () => expect(area(z)).toBeCloseTo(0.25));
});

describe("matchZoneStats", () => {
  it("counts everything once when both kinds are shown", () => {
    const s = matchZoneStats(match, z, both);
    expect(s).toMatchObject({ samples: 6, inside: 4, botDied: 1, humanDeaths: 2, storm: 0, loot: 1 });
    expect(s.timeShare).toBeCloseTo(4 / 6);
  });
  it("uses the bot's own record when humans are hidden", () => {
    const s = matchZoneStats(match, z, { human: false, bot: true });
    expect(s).toMatchObject({ samples: 2, inside: 2, botDied: 1, humanDeaths: 0, loot: 0 });
  });
  it("handles an empty selection", () => {
    expect(matchZoneStats(match, z, { human: false, bot: false }).timeShare).toBe(0);
  });
});

describe("gridZoneStats", () => {
  const empty = { traffic_human: [], traffic_bot: [], kills: [], deaths: [], storm: [], loot: [] };
  // 4x4 grid: cell 5 = (row 1, col 1) centre (.375,.375) inside; cell 0 centre (.125,.125) outside
  const file: HeatmapFile = {
    map: "AmbroseValley", grid: 4, layers: ["traffic_human", "traffic_bot", "kills", "deaths", "storm", "loot"],
    days: {
      d1: { ...empty, kills: [[5, 3], [0, 1]] },
      d2: { ...empty, kills: [[10, 2]] },
    },
  };
  it("counts cells by centre and sums all days when none selected", () => {
    expect(gridZoneStats(file, [], z).kills).toEqual({ inside: 5, total: 6 });
  });
  it("respects the day selection and ignores unknown days", () => {
    expect(gridZoneStats(file, ["d1", "nope"], z).kills).toEqual({ inside: 3, total: 4 });
  });
});

describe("summary", () => {
  it("phrases busier and quieter than an even spread", () => {
    expect(summary(0.3, 0.1).text).toBe("3.0× busier");
    expect(summary(0.05, 0.12).text).toBe("2.4× quieter");
  });
  it("does not divide by zero", () => {
    expect(summary(0, 0.1).lift).toBe(0);
    expect(summary(0.2, 0).lift).toBe(0);
  });
});
