import { isAlive, posAt, type Actor } from "../../lib/match";
import type { PathPoint } from "../../lib/schema";
import { pathStyle } from "../draw";
import type { Frame, MapLayer } from "../MapLayer";

const RECENT_S = 60;       // the last minute of a trail is drawn at full strength
const OLD_FADE = 0.45;     // older travelled segments fade to this share
const BOT_ALPHA = 0.8;
const FOCUS_DIM = 0.25;

type UV = [number, number];

/**
 * Split the route travelled up to time t into an older part and a recent part (last RECENT_S seconds).
 * The last segment is cut at t with interpolation so the trail ends exactly at the head.
 */
export function splitTrail(path: PathPoint[], t: number): { old: UV[]; recent: UV[] } {
  const cut = t - RECENT_S;
  const old: UV[] = [], recent: UV[] = [];
  const head = posAt(path, t);
  if (!head) return { old, recent };
  for (const [pt, u, v] of path) {
    if (pt >= t) break;
    (pt < cut ? old : recent).push([u, v]);
  }
  // Bridge the two parts so there is no gap where the fade starts.
  const bridge = posAt(path, cut);
  if (old.length && bridge) { old.push(bridge); recent.unshift(bridge); }
  recent.push(head);
  return { old, recent };
}

function stroke(f: Frame, pts: UV[], color: string, alpha: number, human: boolean): void {
  if (pts.length < 2) return;
  const { ctx, mapper } = f, st = pathStyle(human);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = st.width;
  ctx.setLineDash(st.dash);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.beginPath();
  pts.forEach(([u, v], i) => { const [x, y] = mapper.toScreen(u, v); if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
  ctx.stroke();
}

function drawHead(f: Frame, a: Actor, alpha: number): void {
  const pos = posAt(a.path, f.t);
  if (!pos || !isAlive(a, f.t)) return;
  const { ctx, tokens: tk } = f, [x, y] = f.mapper.toScreen(pos[0], pos[1]);
  ctx.globalAlpha = alpha;
  ctx.setLineDash([]);
  ctx.fillStyle = tk.halo;
  ctx.beginPath(); ctx.arc(x, y, a.human ? 5 : 4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = a.human ? tk.human : tk.bot;
  ctx.lineWidth = 2;
  ctx.stroke();
  if (a.human) { ctx.fillStyle = tk.human; ctx.beginPath(); ctx.arc(x, y, 2.5, 0, Math.PI * 2); ctx.fill(); }   // hollow bot = second non-colour cue
}

export const pathsLayer: MapLayer = {
  id: "paths",
  draw(f) {
    if (!f.match) return;
    const { ctx, state } = f, replay = state.mode === "replay";
    ctx.save();
    for (const a of f.match.actors) {
      if (!state.show[a.kind] || !a.path.length) continue;
      const dim = state.focusId && state.focusId !== a.id ? FOCUS_DIM : 1;
      const color = a.human ? f.tokens.human : f.tokens.bot, base = (a.human ? 1 : BOT_ALPHA) * dim;
      // In heatmap mode the match is context, not the subject: keep it quiet so the heat reads (bots even more so).
      stroke(f, a.path.map(([, u, v]): UV => [u, v]), color, (replay ? 0.16 : a.human ? 0.3 : 0.12) * dim, a.human);
      if (!replay) continue;
      const { old, recent } = splitTrail(a.path, f.t);
      stroke(f, old, color, base * OLD_FADE, a.human);
      stroke(f, recent, color, base, a.human);
      drawHead(f, a, dim);
    }
    ctx.restore();
  },
};
