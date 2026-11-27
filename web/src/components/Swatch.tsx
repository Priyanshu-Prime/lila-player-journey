import { useEffect, useRef } from "react";
import { MARKERS, type MarkerType } from "../lib/events";
import type { ActorKind } from "../lib/schema";
import { tokens } from "../lib/theme";
import { drawMarker, hiDpi, pathStyle } from "../map/draw";

/** A marker shape drawn exactly as on the map (for legends, toggles, ticks, the zone card). */
export function MarkerSwatch({ type, size = 24, height = 12, scale = 1 }: { type: MarkerType; size?: number; height?: number; scale?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = hiDpi(ref.current!, size, height), t = tokens(), spec = MARKERS[type];
    drawMarker(ctx, spec.shape, size / 2, height / 2, t[spec.color], t.halo, scale);
  }, [type, size, height, scale]);
  return <canvas ref={ref} aria-hidden="true" />;
}

/** A short line in the human or bot path style. */
export function LineSwatch({ kind, size = 24 }: { kind: ActorKind; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = hiDpi(ref.current!, size, 12), t = tokens(), st = pathStyle(kind === "human");
    ctx.strokeStyle = kind === "human" ? t.human : t.bot;
    ctx.lineWidth = st.width;
    ctx.setLineDash(st.dash);
    ctx.beginPath(); ctx.moveTo(1, 6); ctx.lineTo(size - 1, 6); ctx.stroke();
  }, [kind, size]);
  return <canvas ref={ref} aria-hidden="true" />;
}
