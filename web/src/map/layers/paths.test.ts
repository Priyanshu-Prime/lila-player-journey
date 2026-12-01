import { describe, expect, it } from "vitest";
import type { PathPoint } from "../../lib/schema";
import type { Actor } from "../../lib/match";
import type { AppState } from "../../state/store";
import { CoordinateMapper } from "../CoordinateMapper";
import type { Frame } from "../MapLayer";
import { nearestHead, splitTrail } from "./paths";

const path: PathPoint[] = [[0, 0, 0], [50, 0.1, 0], [100, 0.2, 0], [150, 0.3, 0]];

describe("splitTrail", () => {
  it("is empty for an empty path", () => {
    expect(splitTrail([], 10)).toEqual({ old: [], recent: [] });
  });
  it("keeps everything recent in the first minute and ends at the interpolated head", () => {
    const { old, recent } = splitTrail(path, 25);
    expect(old).toEqual([]);
    expect(recent[0]).toEqual([0, 0]);
    expect(recent[recent.length - 1][0]).toBeCloseTo(0.05);
  });
  it("moves samples older than 60 s into the old part, sharing a bridge point", () => {
    const { old, recent } = splitTrail(path, 120);   // cut at t=60
    expect(old.map((p) => p[0])).toEqual([0, 0.1, expect.closeTo(0.12)]);
    expect(recent[0]).toEqual(old[old.length - 1]);
    expect(recent[recent.length - 1][0]).toBeCloseTo(0.24);
  });
});

describe("nearestHead (hover on a player's live dot)", () => {
  const mapper = new CoordinateMapper(); mapper.resize(1000, 1000);   // 1 UV unit = 1000 px
  const actor = (id: string, human: boolean, deathT: number | null) =>
    ({ id, human, kind: human ? "human" : "bot", path: [[0, 0.1, 0.1], [100, 0.2, 0.1]], startT: 0, endT: 100, deathT }) as unknown as Actor;
  const bot = actor("b", false, null), dead = actor("d", true, 30);
  const frame = (over: Partial<AppState> = {}, t = 50) => ({
    mapper, t, match: { actors: [bot, dead] }, state: { mode: "replay", show: { human: true, bot: true }, ...over },
  }) as unknown as Frame;
  const [x, y] = mapper.toScreen(0.15, 0.1);   // where both dots would be at t=50

  it("finds a living player under the pointer and skips one who has died", () =>
    expect(nearestHead(frame(), x + 3, y)).toBe(bot));
  it("ignores players further than the hover radius", () =>
    expect(nearestHead(frame(), x + 30, y)).toBeNull());
  it("ignores hidden players and heatmap mode, where no dots are drawn", () => {
    expect(nearestHead(frame({ show: { human: true, bot: false } }), x, y)).toBeNull();
    expect(nearestHead(frame({ mode: "heat" }), x, y)).toBeNull();
  });
});
