import type { MapLayer } from "../MapLayer";
import { basemapLayer } from "./basemap";
import { heatmapLayer } from "./heatmap";
import { markersLayer } from "./markers";
import { pathsLayer } from "./paths";
import { zoneLayer } from "./zone";

/** Draw order, bottom to top. Hit-testing runs top to bottom. */
export const LAYERS: MapLayer[] = [basemapLayer, heatmapLayer, pathsLayer, markersLayer, zoneLayer];
