import type { Shape } from "../lib/events";

/** Draw one event marker centred at (x, y). Every marker gets a dark halo so it reads on any terrain. */
export function drawMarker(ctx: CanvasRenderingContext2D, shape: Shape, x: number, y: number, color: string, halo: string, s = 1): void {
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  if (shape === "square") ctx.rect(x - 3 * s, y - 3 * s, 6 * s, 6 * s);
  else if (shape === "diamond") { ctx.moveTo(x, y - 5.5 * s); ctx.lineTo(x + 5.5 * s, y); ctx.lineTo(x, y + 5.5 * s); ctx.lineTo(x - 5.5 * s, y); ctx.closePath(); }
  else if (shape === "tri") { ctx.moveTo(x, y - 6 * s); ctx.lineTo(x + 6 * s, y + 4.5 * s); ctx.lineTo(x - 6 * s, y + 4.5 * s); ctx.closePath(); }
  else if (shape === "ring") ctx.arc(x, y, 5 * s, 0, Math.PI * 2);
  else { ctx.moveTo(x - 5 * s, y - 5 * s); ctx.lineTo(x + 5 * s, y + 5 * s); ctx.moveTo(x + 5 * s, y - 5 * s); ctx.lineTo(x - 5 * s, y + 5 * s); }
  if (shape === "x" || shape === "ring") {
    ctx.strokeStyle = halo; ctx.lineWidth = 5.5 * s; ctx.stroke();
    ctx.strokeStyle = color; ctx.lineWidth = 2.5 * s; ctx.stroke();
  } else {
    ctx.strokeStyle = halo; ctx.lineWidth = 3 * s; ctx.stroke();
    ctx.fillStyle = color; ctx.fill();
  }
  ctx.restore();
}

/** Human paths are solid and heavier; bot paths are dashed and lighter (colour is never the only signal). */
export function pathStyle(human: boolean): { width: number; dash: number[] } {
  return human ? { width: 2, dash: [] } : { width: 1.5, dash: [4, 3] };
}

/** Prepare a small canvas for crisp drawing at the device pixel ratio. */
export function hiDpi(canvas: HTMLCanvasElement, w: number, h: number): CanvasRenderingContext2D {
  const r = window.devicePixelRatio || 1;
  canvas.width = Math.round(w * r);
  canvas.height = Math.round(h * r);
  canvas.style.width = `${w}px`;
  canvas.style.height = `${h}px`;
  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(r, 0, 0, r, 0, 0);
  return ctx;
}
