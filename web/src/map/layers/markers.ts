import { MARKERS } from "../../lib/events";
import type { MatchEvent } from "../../lib/match";
import type { AppState } from "../../state/store";
import { drawMarker } from "../draw";
import type { Frame, MapLayer } from "../MapLayer";

export const HIT_RADIUS = 10;     // px, matches the hover ring
const POP_S = 1.5;         // game-seconds an event "pops" after it happens
const LOOT_ALPHA = 0.85;
const FOCUS_DIM = 0.25;
const HEAT_MODE_ALPHA = 0.6;  // the selected match's markers sit behind the heat story

/** Eased scale for a fresh event: 1.6 at the moment it happens, settling to 1 after POP_S. */
export function popScale(age: number): number {
  if (age < 0 || age >= POP_S) return 1;
  const k = age / POP_S;
  return 1 + 0.6 * (1 - k) * (1 - k);
}

/** Events that should be on the map: already happened, and not hidden by marker or actor toggles. */
export function visibleEvents(events: MatchEvent[], state: Pick<AppState, "markers" | "show">, t: number): MatchEvent[] {
  return events.filter((e) => e.t <= t && state.markers[e.type] && state.show[e.actor.kind]);
}

/** Nearest event within `radius` screen px of (x, y), or null. `project` turns UV into screen px. */
export function nearestEvent(events: MatchEvent[], project: (u: number, v: number) => [number, number], x: number, y: number, radius = HIT_RADIUS): MatchEvent | null {
  let best: MatchEvent | null = null, bestD = radius;
  for (const e of events) {
    const [ex, ey] = project(e.u, e.v), d = Math.hypot(ex - x, ey - y);
    if (d <= bestD) { best = e; bestD = d; }
  }
  return best;
}

export const markersLayer: MapLayer = {
  id: "markers",
  draw(f: Frame) {
    if (!f.match) return;
    const { ctx, state, tokens: tk } = f, replay = state.mode === "replay";
    ctx.save();
    for (const e of visibleEvents(f.match.events, state, f.t)) {
      const spec = MARKERS[e.type], [x, y] = f.mapper.toScreen(e.u, e.v);
      const dim = state.focusId && state.focusId !== e.actor.id ? FOCUS_DIM : 1;
      ctx.globalAlpha = (e.type === "loot" ? LOOT_ALPHA : 1) * dim * (replay ? 1 : HEAT_MODE_ALPHA);
      drawMarker(ctx, spec.shape, x, y, tk[spec.color], tk.halo, replay ? popScale(f.t - e.t) : 1);
    }
    const h = state.hover;
    if (h && "event" in h && visibleEvents([h.event], state, f.t).length) {   // a toggle or scrub can hide the hovered event
      const [x, y] = f.mapper.toScreen(h.event.u, h.event.v);
      ctx.globalAlpha = 1;
      ctx.strokeStyle = tk.accent;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, HIT_RADIUS, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  },
  hitTest(f, x, y) {
    if (!f.match) return null;
    const event = nearestEvent(visibleEvents(f.match.events, f.state, f.t), (u, v) => f.mapper.toScreen(u, v), x, y);
    return event && { event };
  },
};
