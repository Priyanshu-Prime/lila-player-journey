import { describe, expect, it } from "vitest";
import { CoordinateMapper } from "./CoordinateMapper";

describe("CoordinateMapper", () => {
  it("fits the map as a centred square", () => {
    const m = new CoordinateMapper();
    m.resize(1000, 600);
    expect(m.scale).toBe(600);
    expect(m.toScreen(0, 0)).toEqual([200, 0]);
    expect(m.toScreen(1, 1)).toEqual([800, 600]);
    expect(m.toUV(500, 300)).toEqual([0.5, 0.5]);
  });

  it("zooms around the cursor and keeps that point fixed", () => {
    const m = new CoordinateMapper();
    m.resize(800, 800);
    const before = m.toUV(200, 300);
    m.zoomAt(2, 200, 300);
    expect(m.zoom).toBe(2);
    const after = m.toUV(200, 300);
    expect(after[0]).toBeCloseTo(before[0]);
    expect(after[1]).toBeCloseTo(before[1]);
  });

  it("clamps zoom to 1..8 and has no pan at 1", () => {
    const m = new CoordinateMapper();
    m.resize(800, 800);
    m.zoomAt(100, 400, 400);
    expect(m.zoom).toBe(8);
    m.zoomAt(0.001, 10, 10);
    expect(m.zoom).toBe(1);
    expect(m.toScreen(0, 0)).toEqual([0, 0]);
  });

  it("cannot pan the map out of view", () => {
    const m = new CoordinateMapper();
    m.resize(800, 800);
    m.zoomAt(4, 400, 400);
    m.panBy(100000, 100000);
    const [x, y] = m.toScreen(0, 0);
    expect(x).toBeLessThanOrEqual(400);
    expect(y).toBeLessThanOrEqual(400);
  });

  it("keeps the centred map point across a resize while zoomed", () => {
    const m = new CoordinateMapper();
    m.resize(800, 800);
    m.zoomAt(3, 300, 300);
    const centre = m.toUV(400, 400);
    m.resize(1000, 800);
    const after = m.toUV(500, 400);
    expect(after[0]).toBeCloseTo(centre[0]);
    expect(after[1]).toBeCloseTo(centre[1]);
  });
});
