import { useLayoutEffect, useRef, useState } from "react";
import { MARKERS } from "../lib/events";
import { fmtClock } from "../lib/format";
import { isAlive, posAt, statusAt } from "../lib/match";
import { uvToWorld } from "../lib/world";
import { useApp } from "../state/store";
import "./Tooltip.css";

const OFFSET = 14;   // px below-right of the pointer, so the tip never sits under the cursor
const EDGE = 8;

/** Details for the event or player under the pointer. Sits inside the stage, flipped back inside at the right and bottom edges. */
export function Tooltip() {
  const hover = useApp((s) => s.hover);
  // Hide the tip when a toggle or scrub hides what it points at (the pointer may not move, so the hover is not re-tested).
  const visible = useApp((s) => {
    const h = s.hover;
    if (!h || !s.match) return false;
    const t = s.mode === "replay" ? s.t : s.match.duration;
    if ("actor" in h) return s.mode === "replay" && s.match.actors.includes(h.actor) && s.show[h.actor.kind] && isAlive(h.actor, t);
    const e = h.event;
    return s.match.events.includes(e) && e.t <= t && s.markers[e.type] && s.show[e.actor.kind];
  });
  const t = useApp((s) => (s.hover && "actor" in s.hover ? s.t : 0));   // a player's tip follows the clock
  const focusId = useApp((s) => s.focusId);
  const index = useApp((s) => s.index);
  const match = useApp((s) => s.match);
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: 0, top: 0 });

  useLayoutEffect(() => {
    const el = ref.current, stage = el?.parentElement;
    if (!hover || !el || !stage) return;
    const left = Math.max(EDGE, Math.min(hover.x + OFFSET, stage.clientWidth - el.offsetWidth - EDGE));
    const below = hover.y + OFFSET, fits = below + el.offsetHeight <= stage.clientHeight - EDGE;
    setPos({ left, top: fits ? below : Math.max(EDGE, hover.y - OFFSET - el.offsetHeight) });
  }, [hover, visible]);

  if (!hover || !visible || !match || !index) return null;
  const info = index.maps[match.detail.map];
  const where = (u: number, v: number) => { const w = uvToWorld(info, u, v); return `x ${Math.round(w.x)}, z ${Math.round(w.z)}`; };
  if ("actor" in hover) {
    const a = hover.actor, [u, v] = posAt(a.path, t) ?? [0, 0];
    return (
      <div ref={ref} className="tip" role="tooltip" style={pos}>
        <div><b>{a.label}</b> · {a.human ? "human" : "bot"} · {statusAt(a, t)}</div>
        <div className="num">{fmtClock(t)} · {where(u, v)}</div>
        <div className="hint">{focusId === a.id ? "Click to clear focus" : "Click to focus"}</div>
      </div>
    );
  }
  const e = hover.event;
  return (
    <div ref={ref} className="tip" role="tooltip" style={pos}>
      <div><b>{MARKERS[e.type].label}</b> · {e.actor.label}</div>
      <div className="num">{fmtClock(e.t)} · {where(e.u, e.v)}</div>
    </div>
  );
}
