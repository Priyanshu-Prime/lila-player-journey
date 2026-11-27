import { describe, expect, it } from "vitest";
import type { PathPoint } from "../../lib/schema";
import { splitTrail } from "./paths";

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
