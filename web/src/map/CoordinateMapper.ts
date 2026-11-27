/**
 * UV (0..1 across the minimap, origin top-left) <-> screen pixels, with zoom and pan.
 * The one place that knows about pixels. The map is fitted as a square ("base"), then scaled by zoom k
 * and shifted by pan. Invariant: at k = 1 there is no pan; when zoomed, part of the map always stays
 * under the centre of the stage, so it can't be panned out of view.
 */
export class CoordinateMapper {
  static readonly MIN_ZOOM = 1;
  static readonly MAX_ZOOM = 8;

  width = 0;
  height = 0;
  private base = { x: 0, y: 0, s: 1 };
  private k = 1;
  private px = 0;
  private py = 0;

  get zoom() { return this.k; }
  /** Rendered side of the map in CSS pixels. */
  get scale() { return this.base.s * this.k; }
  get originX() { return this.base.x + this.px; }
  get originY() { return this.base.y + this.py; }

  /** Fit the map into a w x h stage, keeping the same map point centred when zoomed. */
  resize(w: number, h: number): void {
    const [cu, cv] = this.width && this.k > 1 ? this.toUV(this.width / 2, this.height / 2) : [0.5, 0.5];
    this.width = w;
    this.height = h;
    const s = Math.min(w, h);
    this.base = { s, x: (w - s) / 2, y: (h - s) / 2 };
    this.px = w / 2 - cu * s * this.k - this.base.x;
    this.py = h / 2 - cv * s * this.k - this.base.y;
    this.clamp();
  }

  toScreen(u: number, v: number): [number, number] {
    return [this.originX + u * this.scale, this.originY + v * this.scale];
  }

  toUV(x: number, y: number): [number, number] {
    return [(x - this.originX) / this.scale, (y - this.originY) / this.scale];
  }

  /** Zoom by factor f keeping the screen point (x, y) fixed. */
  zoomAt(f: number, x: number, y: number): void {
    const [u, v] = this.toUV(x, y);
    this.k = Math.min(CoordinateMapper.MAX_ZOOM, Math.max(CoordinateMapper.MIN_ZOOM, this.k * f));
    this.px = x - u * this.scale - this.base.x;
    this.py = y - v * this.scale - this.base.y;
    this.clamp();
  }

  panBy(dx: number, dy: number): void {
    this.px += dx;
    this.py += dy;
    this.clamp();
  }

  reset(): void {
    this.k = 1;
    this.px = this.py = 0;
  }

  private clamp(): void {
    if (this.k <= 1) { this.px = this.py = 0; return; }
    const s = this.scale, w = this.width, h = this.height;
    const x = Math.min(w / 2, Math.max(w / 2 - s, this.base.x + this.px));
    const y = Math.min(h / 2, Math.max(h / 2 - s, this.base.y + this.py));
    this.px = x - this.base.x;
    this.py = y - this.base.y;
  }
}
