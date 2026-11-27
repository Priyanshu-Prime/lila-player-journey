import { beforeEach, describe, expect, it } from "vitest";
import type { PreparedMatch } from "../lib/match";
import { useApp } from "./store";

const fakeMatch = (duration: number) => ({ duration }) as PreparedMatch;
const s = () => useApp.getState();

describe("playback slice", () => {
  beforeEach(() => useApp.setState({ match: fakeMatch(100), t: 0, playing: false, speed: 2 }));

  it("clamps t to [0, duration]", () => {
    s().setT(-5); expect(s().t).toBe(0);
    s().setT(500); expect(s().t).toBe(100);
    s().step(-10); expect(s().t).toBe(90);
    s().step(50); expect(s().t).toBe(100);
  });
  it("restarts from 0 when play is pressed at the end", () => {
    s().setT(100);
    s().togglePlay();
    expect(s().playing).toBe(true);
    expect(s().t).toBe(0);
  });
  it("keeps t when pausing or resuming mid-match", () => {
    s().setT(40); s().togglePlay(); expect(s().t).toBe(40);
    s().togglePlay(); expect(s().playing).toBe(false); expect(s().t).toBe(40);
  });
  it("does not start without a match", () => {
    useApp.setState({ match: null });
    s().togglePlay();
    expect(s().playing).toBe(false);
  });
  it("only accepts known speeds", () => {
    s().setSpeed(4); expect(s().speed).toBe(4);
    s().setSpeed(3); expect(s().speed).toBe(4);
  });
});
