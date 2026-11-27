import type { MapId } from "../../lib/schema";
import type { MapLayer } from "../MapLayer";

/** Minimap image. Starts with the 2048 px copy and swaps in the 4096 px one once the user zooms past 2x. */
const images = new Map<string, HTMLImageElement>();
let onLoad: () => void = () => {};
export function onBasemapLoad(cb: () => void) { onLoad = cb; }

function image(src: string): HTMLImageElement {
  let img = images.get(src);
  if (!img) {
    img = new Image();
    img.decoding = "async";
    img.onload = () => onLoad();
    img.src = src;
    images.set(src, img);
  }
  return img;
}

export const basemapSrc = (map: MapId, size: "lo" | "hi") => `${import.meta.env.BASE_URL}minimaps/${map}_${size}.jpg`;

export const basemapLayer: MapLayer = {
  id: "basemap",
  draw({ ctx, mapper, state }) {
    const map = state.map;
    const lo = image(basemapSrc(map, "lo"));
    const hi = mapper.zoom > 2 ? image(basemapSrc(map, "hi")) : null;
    const img = hi?.complete && hi.naturalWidth ? hi : lo;
    if (img.complete && img.naturalWidth) {
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, mapper.originX, mapper.originY, mapper.scale, mapper.scale);
    }
  },
};
