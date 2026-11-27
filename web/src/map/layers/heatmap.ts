import { HEAT_KINDS, parseHex, rampPixels, sumGrid } from "../../lib/heat";
import type { MapLayer } from "../MapLayer";

/** The coloured grid is rebuilt only when the data selection changes, not on every pan, zoom or slider tick. */
let cache: { key: string; canvas: HTMLCanvasElement } | null = null;

function gridCanvas(key: string, n: number, pixels: () => Uint8ClampedArray): HTMLCanvasElement {
  if (cache?.key === key) return cache.canvas;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = n;
  canvas.getContext("2d")!.putImageData(new ImageData(pixels(), n, n), 0, 0);
  cache = { key, canvas };
  return canvas;
}

export const heatmapLayer: MapLayer = {
  id: "heatmap",
  draw({ ctx, mapper, tokens, state }) {
    const file = state.heat[state.map];
    if (state.mode !== "heat" || !file) return;
    const { x, y, s } = { x: mapper.originX, y: mapper.originY, s: mapper.scale };
    ctx.fillStyle = tokens.scrim;  // dim the basemap so the colour reads
    ctx.fillRect(x, y, s, s);

    const { heatKind: kind, days, show } = state;
    const key = [state.map, kind, days.join(","), show.human, show.bot].join("|");
    const canvas = gridCanvas(key, file.grid, () => {
      const grid = sumGrid(file, kind, days, show);
      return rampPixels(grid, file.grid, parseHex(tokens[HEAT_KINDS[kind].colour]));
    });

    // Radius is in heat cells; convert to screen px (and to device px, because ctx.filter ignores the transform).
    const blur = Math.min(40, state.heatRadius * (s / file.grid) * 0.6) * ctx.getTransform().a;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, s, s);
    ctx.clip();  // the blur would otherwise bleed past the map edge
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.globalAlpha = state.heatOpacity;
    ctx.filter = blur > 0.5 ? `blur(${blur.toFixed(1)}px)` : "none";
    ctx.drawImage(canvas, x, y, s, s);
    ctx.restore();
  },
};
