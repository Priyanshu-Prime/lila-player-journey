import { describe, expect, it } from "vitest";
import { gridStats, parseHex, rampPixels, sparseCells, sumGrid } from "./heat";
import type { HeatmapFile } from "./schema";

const file = {
  map: "Lockdown", grid: 2, layers: [],
  days: {
    d1: { traffic_human: [[0, 4]], traffic_bot: [[0, 1], [3, 2]], kills: [[1, 5]] },
    d2: { traffic_human: [[0, 6]], traffic_bot: [], kills: [] },
  },
} as unknown as HeatmapFile;
const both = { human: true, bot: true };

describe("sumGrid", () => {
  it("sums all days when none selected, humans plus bots for traffic", () => {
    expect(Array.from(sumGrid(file, "traffic", [], both))).toEqual([11, 0, 0, 2]);
  });
  it("filters by day", () => {
    expect(Array.from(sumGrid(file, "traffic", ["d2"], both))).toEqual([6, 0, 0, 0]);
  });
  it("respects the human/bot toggles for traffic only", () => {
    expect(Array.from(sumGrid(file, "traffic", [], { human: true, bot: false }))).toEqual([10, 0, 0, 0]);
    expect(Array.from(sumGrid(file, "traffic", [], { human: false, bot: false }))).toEqual([0, 0, 0, 0]);
    expect(Array.from(sumGrid(file, "kills", [], { human: false, bot: false }))).toEqual([0, 5, 0, 0]);
  });
  it("ignores unknown days", () => {
    expect(gridStats(sumGrid(file, "kills", ["nope"], both)).total).toBe(0);
  });
});

describe("rampPixels", () => {
  const px = rampPixels(new Float32Array([0, 1, 10, 100]), 2, [10, 20, 30]);
  it("leaves empty cells transparent", () => expect(px[3]).toBe(0));
  it("alpha grows with count", () => {
    expect(px[7]).toBeLessThan(px[11]);
    expect(px[11]).toBeLessThan(px[15]);
  });
  it("only the hottest cells blend toward white", () => {
    expect([px[4], px[5], px[6]]).toEqual([10, 20, 30]);
    expect(px[12]).toBeGreaterThan(10 + (255 - 10) * 0.7);
  });
});

describe("helpers", () => {
  it("parses hex", () => expect(parseHex("#FF9F43")).toEqual([255, 159, 67]));
  it("computes stats", () => expect(gridStats(new Float32Array([1, 5, 2]))).toEqual({ max: 5, total: 8 }));
});

describe("sparse layers", () => {
  it("sparseCells returns cell centres in UV with share of max", () => {
    const g = new Float32Array(4); g[1] = 1; g[2] = 2;   // 2x2 grid: top-right and bottom-left
    expect(sparseCells(g, 2)).toEqual([[0.75, 0.25, 0.5], [0.25, 0.75, 1]]);
  });
  it("a sparse ramp keeps the layer colour at its peak (no fade to white)", () => {
    const g = new Float32Array(1); g[0] = 1;
    expect(Array.from(rampPixels(g, 1, [169, 139, 255]).slice(0, 3))).toEqual([169, 139, 255]);
  });
});
