import type { MapInfo } from "./schema";

/**
 * Inverse of the pipeline's mapping: minimap UV (0..1, origin top-left) back to game world x and z.
 * v is flipped because image y grows downward while world z grows upward.
 */
export function uvToWorld(map: MapInfo, u: number, v: number): { x: number; z: number } {
  return { x: u * map.scale + map.originX, z: (1 - v) * map.scale + map.originZ };
}
