import type { ActorKind, HeatLayerId, HeatmapFile } from "./schema";
import type { PreparedMatch } from "./match";
import type { Zone } from "../state/zone";

/** Rectangle containment in UV space; edges count as inside. */
export function inZone(u: number, v: number, z: Zone): boolean {
  return u >= z.u0 && u <= z.u1 && v >= z.v0 && v <= z.v1;
}

/** Share of the map the zone covers (0..1). */
export const area = (z: Zone): number => Math.max(0, z.u1 - z.u0) * Math.max(0, z.v1 - z.v0);

export interface MatchZoneStats {
  samples: number;      // position samples of visible actors, anywhere on the map
  inside: number;       // of those, samples inside the zone
  timeShare: number;    // inside / samples (samples are ~5 s apart, so this is dwell time)
  botDied: number;
  humanDeaths: number;  // killed by a bot + unpaired kills
  storm: number;
  loot: number;
}

/**
 * Counts for one match. Every event except "bot died" is logged on a human's file. A bot's death is
 * logged twice (the human's kill and the bot's own record), so we count one side only: the human's if
 * humans are shown, else the bot's. This also matches how the heat grids are built.
 */
export function matchZoneStats(match: PreparedMatch, z: Zone, show: Record<ActorKind, boolean>): MatchZoneStats {
  let samples = 0, inside = 0;
  for (const a of match.actors) {
    if (!show[a.kind]) continue;
    for (const [, u, v] of a.path) { samples++; if (inZone(u, v, z)) inside++; }
  }
  const s: MatchZoneStats = { samples, inside, timeShare: samples ? inside / samples : 0, botDied: 0, humanDeaths: 0, storm: 0, loot: 0 };
  const botSide: ActorKind = show.human ? "human" : "bot";
  for (const e of match.events) {
    if (!inZone(e.u, e.v, z) || !show[e.actor.kind]) continue;
    if (e.type === "bot_died" && e.actor.kind === botSide) s.botDied++;
    else if (e.type === "killed_by_bot" || e.type === "unpaired") s.humanDeaths++;
    else if (e.type === "storm") s.storm++;
    else if (e.type === "loot") s.loot++;
  }
  return s;
}

export interface GridCount { inside: number; total: number }

/** Sum each heat layer over the selected days (empty = all days), split by zone. A cell counts when its centre is inside. */
export function gridZoneStats(file: HeatmapFile, days: string[], z: Zone): Record<HeatLayerId, GridCount> {
  const n = file.grid;
  const out = Object.fromEntries(file.layers.map((l) => [l, { inside: 0, total: 0 }])) as Record<HeatLayerId, GridCount>;
  for (const day of days.length ? days : Object.keys(file.days)) {
    const layers = file.days[day];
    if (!layers) continue;
    for (const layer of file.layers) {
      for (const [cell, count] of layers[layer]) {
        out[layer].total += count;
        if (inZone(((cell % n) + 0.5) / n, (Math.floor(cell / n) + 0.5) / n, z)) out[layer].inside += count;
      }
    }
  }
  return out;
}

/** Compare the zone's share of activity with an even spread over its area. */
export function summary(share: number, areaShare: number): { lift: number; text: string } {
  const lift = areaShare > 0 ? share / areaShare : 0;
  if (lift >= 1) return { lift, text: `${lift.toFixed(1)}× busier` };
  if (lift === 0) return { lift, text: "far quieter" };
  return { lift, text: `${(1 / lift).toFixed(1)}× quieter` };
}
