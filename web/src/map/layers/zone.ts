import type { MapLayer } from "../MapLayer";

const TICK = 4;

/** The inspected rectangle (or the one being dragged). Screen-space marks keep a constant size at any zoom. */
export const zoneLayer: MapLayer = {
  id: "zone",
  draw({ ctx, mapper, tokens, state }) {
    const z = state.draftZone ?? state.zone;
    if (!z) return;
    const [x0, y0] = mapper.toScreen(Math.min(z.u0, z.u1), Math.min(z.v0, z.v1));
    const [x1, y1] = mapper.toScreen(Math.max(z.u0, z.u1), Math.max(z.v0, z.v1));
    const w = x1 - x0, h = y1 - y0;
    ctx.save();
    ctx.globalAlpha = 0.07;
    ctx.fillStyle = tokens.accent;
    ctx.fillRect(x0, y0, w, h);
    ctx.globalAlpha = 1;
    ctx.strokeStyle = tokens.accent;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(x0, y0, w, h);
    // Solid ticks at the corners make the handles readable against the dashes.
    ctx.setLineDash([]);
    ctx.beginPath();
    for (const [cx, cy, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) {
      ctx.moveTo(cx + dx * TICK, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * TICK);
    }
    ctx.stroke();
    ctx.restore();
  },
};
