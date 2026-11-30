import { useLayoutEffect, useRef, useState } from "react";
import { MARKERS } from "../lib/events";
import { fmtClock } from "../lib/format";
import { uvToWorld } from "../lib/world";
import { useApp } from "../state/store";
import "./Tooltip.css";

const OFFSET = 14;   // px below-right of the pointer, so the tip never sits under the cursor
const EDGE = 8;

/** Details for the event under the pointer. Sits inside the stage, flipped back inside at the right and bottom edges. */
export function Tooltip() {
  const hover = useApp((s) => s.hover);
  // Hide the tip when a toggle or scrub hides its event (the pointer may not move, so the hover is not re-tested).
  const visible = useApp((s) => {
    const e = s.hover?.event;
    if (!e || !s.match || !s.match.events.includes(e)) return false;
    const t = s.mode === "replay" ? s.t : s.match.duration;
    return e.t <= t && s.markers[e.type] && s.show[e.actor.kind];
  });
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
  const { event: e } = hover, info = index.maps[match.detail.map];
  const { x, z } = uvToWorld(info, e.u, e.v);
  return (
    <div ref={ref} className="tip" role="tooltip" style={pos}>
      <div><b>{MARKERS[e.type].label}</b> · {e.actor.label}</div>
      <div className="num">{fmtClock(e.t)} · x {Math.round(x)}, z {Math.round(z)}</div>
    </div>
  );
}
