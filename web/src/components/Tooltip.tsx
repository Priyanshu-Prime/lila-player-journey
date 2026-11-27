import { useLayoutEffect, useRef, useState } from "react";
import { MARKERS } from "../lib/events";
import { fmtClock } from "../lib/format";
import { uvToWorld } from "../lib/world";
import { useApp } from "../state/store";
import "./Tooltip.css";

const OFFSET = 14;   // px below-right of the pointer, so the tip never sits under the cursor
const EDGE = 8;

/** Details for the event under the pointer. Sits inside the stage and is flipped back inside at the right edge. */
export function Tooltip() {
  const hover = useApp((s) => s.hover);
  const index = useApp((s) => s.index);
  const match = useApp((s) => s.match);
  const ref = useRef<HTMLDivElement>(null);
  const [left, setLeft] = useState(0);

  useLayoutEffect(() => {
    const el = ref.current, stage = el?.parentElement;
    if (!hover || !el || !stage) return;
    setLeft(Math.max(EDGE, Math.min(hover.x + OFFSET, stage.clientWidth - el.offsetWidth - EDGE)));
  }, [hover]);

  if (!hover || !match || !index) return null;
  const { event: e } = hover, info = index.maps[match.detail.map];
  const { x, z } = uvToWorld(info, e.u, e.v);
  return (
    <div ref={ref} className="tip" role="tooltip" style={{ left, top: hover.y + OFFSET }}>
      <div><b>{MARKERS[e.type].label}</b> · {e.actor.label}</div>
      <div className="num">{fmtClock(e.t)} · x {Math.round(x)}, z {Math.round(z)}</div>
    </div>
  );
}
