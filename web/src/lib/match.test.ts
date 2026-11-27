import { describe, expect, it } from "vitest";
import { isAlive, posAt, prepareMatch, statusAt } from "./match";
import type { MatchDetail } from "./schema";

const detail: MatchDetail = {
  id: "m", map: "AmbroseValley", day: "2026-02-10", start: 0, dur: 30, humans: 1, bots: 1, numericHumans: 0,
  kills: 1, deaths: 1, storm: 0, loot: 1, survived: 0, folders: ["February_10"],
  actors: [
    { id: "0019c582-574d-4a53-9f77-554519b75b4c", kind: "human", numeric_id: false, outcome: "died_bot", death_t: 20, end_t: 20,
      path: [[0, 0, 0], [10, 1, 1]], events: [[5, .5, .5, "loot"], [8, .5, .5, "kill_bot"], [20, 1, 1, "killed_by_bot"]] },
    { id: "1429", kind: "bot", numeric_id: true, outcome: "died", death_t: 8, end_t: 8,
      path: [[0, .2, .2]], events: [[8, .5, .5, "bot_died"], [6, .5, .5, "bot_scored"]] },
  ],
};

describe("prepareMatch", () => {
  const m = prepareMatch(detail);
  it("labels actors and maps event kinds to markers", () => {
    expect(m.actors.map((a) => a.label)).toEqual(["0019c582", "Bot 1429"]);
    expect(m.events.map((e) => e.type)).toEqual(["loot", "bot_died", "bot_died", "killed_by_bot"]);  // bot_scored is not drawn
  });
  it("interpolates between samples and clamps at the ends", () => {
    expect(posAt(m.actors[0].path, 5)).toEqual([0.5, 0.5]);
    expect(posAt(m.actors[0].path, -3)).toEqual([0, 0]);
    expect(posAt(m.actors[0].path, 99)).toEqual([1, 1]);
    expect(posAt([], 1)).toBeNull();
  });
  it("knows who is alive and why they are not", () => {
    expect(isAlive(m.actors[0], 19)).toBe(true);
    expect(isAlive(m.actors[0], 20)).toBe(false);
    expect(statusAt(m.actors[0], 25)).toBe("killed by bot");
    expect(statusAt(m.actors[1], 9)).toBe("killed");
  });
});
