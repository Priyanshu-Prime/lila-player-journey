import type { PreparedMatch } from "../lib/match";
import type { Tokens } from "../lib/theme";
import type { AppState } from "../state/store";
import type { HoverTarget } from "../state/view";
import type { CoordinateMapper } from "./CoordinateMapper";

/** Everything a layer needs to draw one frame. Layers read state; they never write it. */
export interface Frame {
  ctx: CanvasRenderingContext2D;
  mapper: CoordinateMapper;
  tokens: Tokens;
  state: AppState;
  match: PreparedMatch | null;
  /** Time to draw at: the playhead in replay mode, the match end in heatmap mode. */
  t: number;
}

/** A new layer is a new file registered in layers/index.ts, never an edit to the renderer. */
export interface MapLayer {
  id: string;
  draw(frame: Frame): void;
  /** Return what is under screen point (x, y), if this layer draws hoverable things. */
  hitTest?(frame: Frame, x: number, y: number): HoverTarget | null;
}
