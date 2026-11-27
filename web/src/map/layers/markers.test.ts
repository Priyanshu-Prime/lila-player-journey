import { describe, expect, it } from "vitest";
import type { Actor, MatchEvent } from "../../lib/match";
import { nearestEvent, popScale, visibleEvents } from "./markers";

const actor = (kind: "human" | "bot") => ({ id: kind, kind, human: kind === "human" }) as Actor;
const ev = (t: number, u: number, type: MatchEvent["type"] = "loot", kind: "human" | "bot" = "human"): MatchEvent => ({ t, u, v: 0, type, actor: actor(kind) });
const project = (u: number, v: number): [number, number] => [u * 100, v * 100];

describe("popScale", () => {
  it("starts at 1.6, settles to 1, and is 1 outside the window", () => {
    expect(popScale(0)).toBeCloseTo(1.6);
    expect(popScale(0.75)).toBeGreaterThan(1);
    expect(popScale(0.75)).toBeLessThan(1.6);
    expect(popScale(1.5)).toBe(1);
    expect(popScale(-1)).toBe(1);
  });
});

describe("visibleEvents", () => {
  const state = { markers: { loot: true, bot_died: false, killed_by_bot: true, storm: true, unpaired: true }, show: { human: true, bot: false } };
  it("hides future events, toggled-off types and hidden actor kinds", () => {
    const events = [ev(5, 0), ev(50, 0), ev(5, 0, "bot_died"), ev(5, 0, "loot", "bot")];
    expect(visibleEvents(events, state, 10)).toEqual([events[0]]);
  });
});

describe("nearestEvent", () => {
  const a = ev(0, 0.5), b = ev(0, 0.55);
  it("returns the closest event within the radius", () => {
    expect(nearestEvent([a, b], project, 54, 0)).toBe(b);
  });
  it("returns null when nothing is within the radius", () => {
    expect(nearestEvent([a, b], project, 80, 0)).toBeNull();
    expect(nearestEvent([], project, 0, 0)).toBeNull();
  });
});
