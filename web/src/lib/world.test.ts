import { describe, expect, it } from "vitest";
import type { MapInfo } from "./schema";
import { uvToWorld } from "./world";

const ambrose: MapInfo = { scale: 900, originX: -370, originZ: -473, image: { lo: "", hi: "" }, matches: 0 };

describe("uvToWorld", () => {
  it("round-trips the README example (x=-301.45, z=-355.55)", () => {
    const { x, z } = uvToWorld(ambrose, (-301.45 + 370) / 900, 1 - (-355.55 + 473) / 900);
    expect(x).toBeCloseTo(-301.45, 1);
    expect(z).toBeCloseTo(-355.55, 1);
  });
  it("maps the top-left corner to (originX, originZ + scale)", () => {
    expect(uvToWorld(ambrose, 0, 0)).toEqual({ x: -370, z: 427 });
  });
  it("maps the bottom-right corner to (originX + scale, originZ)", () => {
    expect(uvToWorld(ambrose, 1, 1)).toEqual({ x: 530, z: -473 });
  });
});
