import type { ActorKind, HeatLayerId, HeatmapFile } from "./schema";
import type { Tokens } from "./theme";
import type { HeatKind } from "../state/heat";

export interface HeatKindSpec {
  label: string;
  /** Which token colours this layer on canvas and in the legend. */
  colour: keyof Tokens;
  /** CSS variable for the same colour, used by the legend ramp. */
  cssVar: string;
}

export const HEAT_KINDS: Record<HeatKind, HeatKindSpec> = {
  traffic: { label: "Traffic", colour: "human", cssVar: "--human" },
  kills: { label: "Bot kills", colour: "bot", cssVar: "--bot" },
  deaths: { label: "Human deaths", colour: "death", cssVar: "--death" },
  storm: { label: "Storm deaths", colour: "storm", cssVar: "--storm" },
  loot: { label: "Loot", colour: "loot", cssVar: "--loot" },
};
export const HEAT_ORDER: HeatKind[] = ["traffic", "kills", "deaths", "storm", "loot"];

/** Traffic is the one kind built from two stored layers, so the human/bot toggles apply to it. */
function layersFor(kind: HeatKind, show: Record<ActorKind, boolean>): HeatLayerId[] {
  if (kind !== "traffic") return [kind];
  const out: HeatLayerId[] = [];
  if (show.human) out.push("traffic_human");
  if (show.bot) out.push("traffic_bot");
  return out;
}

/** Sum the sparse per-day grids into one dense grid*grid array. Empty `days` means every day in the file. */
export function sumGrid(file: HeatmapFile, kind: HeatKind, days: string[], show: Record<ActorKind, boolean>): Float32Array {
  const grid = new Float32Array(file.grid * file.grid);
  const wanted = days.length ? days : Object.keys(file.days);
  for (const day of wanted) {
    for (const layer of layersFor(kind, show)) {
      for (const [cell, count] of file.days[day]?.[layer] ?? []) grid[cell] += count;
    }
  }
  return grid;
}

export function gridStats(grid: Float32Array): { max: number; total: number } {
  let max = 0, total = 0;
  for (const c of grid) { total += c; if (c > max) max = c; }
  return { max, total };
}

/** At or below this many events in the busiest cell, a layer is drawn as dots (see map/layers/heatmap.ts). */
export const SPARSE_MAX = 3;

/** Non-empty cells as [u, v, share of max] at the cell centre, for drawing sparse layers as dots. */
export function sparseCells(grid: Float32Array, n: number): [number, number, number][] {
  const max = gridStats(grid).max, out: [number, number, number][] = [];
  grid.forEach((c, i) => { if (c > 0) out.push([((i % n) + 0.5) / n, (Math.floor(i / n) + 0.5) / n, c / max]); });
  return out;
}

export type Rgb = [number, number, number];

/** "#RRGGBB" -> [r, g, b]. */
export function parseHex(hex: string): Rgb {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/**
 * Grid -> RGBA pixels. Log scale so a few hot cells do not wash out everything else.
 * Alpha rises with the square of the log share (.10 to .90 of 255): one event stays faintly visible, but the long tail of
 * lightly used cells no longer fogs the whole map, so busy routes stand out. The top 30% fades toward white ("hot").
 * Sparse layers (max <= SPARSE_MAX) stay in their own colour: with 1 event per cell, "white = hottest" would mean nothing.
 */
export function rampPixels(grid: Float32Array, n: number, rgb: Rgb): Uint8ClampedArray {
  const px = new Uint8ClampedArray(n * n * 4);
  const max = gridStats(grid).max, lm = Math.log1p(max), whiten = max > SPARSE_MAX ? 0.8 : 0;
  for (let i = 0; i < grid.length; i++) {
    const c = grid[i];
    if (c <= 0) continue;
    const k = Math.log1p(c) / lm, w = Math.max(0, (k - 0.7) / 0.3) * whiten, o = i * 4;
    px[o] = rgb[0] + (255 - rgb[0]) * w;
    px[o + 1] = rgb[1] + (255 - rgb[1]) * w;
    px[o + 2] = rgb[2] + (255 - rgb[2]) * w;
    px[o + 3] = Math.round(255 * (0.1 + 0.8 * k * k));
  }
  return px;
}
