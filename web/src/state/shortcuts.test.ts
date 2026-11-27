import { describe, expect, it } from "vitest";
import { keyToAction } from "./shortcuts";

describe("keyToAction", () => {
  it("maps space to toggle", () => expect(keyToAction(" ", false)).toBe("toggle"));
  it("seeks 5 s, or 30 s with shift", () => {
    expect(keyToAction("ArrowRight", false)).toEqual({ seek: 5 });
    expect(keyToAction("ArrowLeft", false)).toEqual({ seek: -5 });
    expect(keyToAction("ArrowRight", true)).toEqual({ seek: 30 });
    expect(keyToAction("ArrowLeft", true)).toEqual({ seek: -30 });
  });
  it("maps 1-5 to the five speeds", () => {
    expect([1, 2, 3, 4, 5].map((n) => keyToAction(String(n), false))).toEqual(
      [0.5, 1, 2, 4, 8].map((speed) => ({ speed })));
  });
  it("ignores 0, 6 and letters it does not own", () => {
    for (const k of ["0", "6", "a", "+", "-", "Enter"]) expect(keyToAction(k, false)).toBeNull();
  });
  it("handles zone in both cases, escape, home, end", () => {
    expect(keyToAction("z", false)).toBe("zone");
    expect(keyToAction("Z", true)).toBe("zone");
    expect(keyToAction("Escape", false)).toBe("escape");
    expect(keyToAction("Home", false)).toBe("home");
    expect(keyToAction("End", false)).toBe("end");
  });
});
