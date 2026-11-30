import { HEAT_KINDS, SPARSE_MAX, gridStats, parseHex, rampPixels, sparseCells, sumGrid } from "../../lib/heat";
import type { MapLayer } from "../MapLayer";

/**
 * Dense layers (traffic, kills) are a coloured grid, blurred. Sparse layers (storm deaths: one per cell) would blur
 * into invisible smudges, so they are drawn as soft dots of a fixed minimum size instead.
 * Both are rebuilt only when the data selection changes, not on every pan, zoom or slider tick.
 */
type Built = { key: string; sparse: [number, number, number][] | null; canvas: HTMLCanvasElement | null };
let cache: Built | null = null;

function build(key: string, makeGrid: () => Float32Array, n: number, rgb: [number, number, number]): Built {
  if (cache?.key === key) return cache;
  const grid = makeGrid();
  if (gridStats(grid).max <= SPARSE_MAX) return (cache = { key, sparse: sparseCells(grid, n), canvas: null });
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = n;
  canvas.getContext("2d")!.putImageData(new ImageData(rampPixels(grid, n, rgb), n, n), 0, 0);
  return (cache = { key, sparse: null, canvas });
}

const DOT_MIN_PX = 7;   // a single storm death must read at 100% zoom

export const heatmapLayer: MapLayer = {
  id: "heatmap",
  draw({ ctx, mapper, tokens, state }) {
    const file = state.heat[state.map];
    if (state.mode !== "heat" || !file) return;
    const { x, y, s } = { x: mapper.originX, y: mapper.originY, s: mapper.scale };
    ctx.fillStyle = tokens.scrim;  // dim the basemap so the colour reads
    ctx.fillRect(x, y, s, s);

    const { heatKind: kind, days, show } = state, colour = tokens[HEAT_KINDS[kind].colour];
    const key = [state.map, kind, days.join(","), show.human, show.bot, colour].join("|");
    const rgb = parseHex(colour);
    const built = build(key, () => sumGrid(file, kind, days, show), file.grid, rgb);
    const cellPx = s / file.grid;

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, s, s);
    ctx.clip();  // the blur would otherwise bleed past the map edge
    ctx.globalAlpha = state.heatOpacity;
    if (built.sparse) {
      const rgba = (a: number) => `rgba(${rgb.join(",")},${a})`;
      const r = Math.max(DOT_MIN_PX, cellPx * 0.7) * (0.6 + state.heatRadius * 0.4);
      for (const [u, v, share] of built.sparse) {
        const [cx, cy] = mapper.toScreen(u, v);
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, rgba(1));
        g.addColorStop(0.45, rgba(0.8));
        g.addColorStop(1, rgba(0));
        ctx.globalAlpha = state.heatOpacity * (0.75 + 0.25 * share);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      }
    } else if (built.canvas) {
      // Radius is in heat cells; convert to screen px (and to device px, because ctx.filter ignores the transform).
      const blur = Math.min(40, state.heatRadius * cellPx * 0.6) * ctx.getTransform().a;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.filter = blur > 0.5 ? `blur(${blur.toFixed(1)}px)` : "none";
      ctx.drawImage(built.canvas, x, y, s, s);
    }
    ctx.restore();
  },
};
