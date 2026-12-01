import { useEffect } from "react";
import { MARKER_ORDER, type MarkerType } from "../lib/events";
import { MAP_IDS, type ActorKind, type MapId } from "../lib/schema";
import type { Mode } from "./filters";
import type { HeatKind } from "./heat";
import type { AppState } from "./store";
import { useApp } from "./store";
import { MIN_ZONE, normaliseZone, type Zone } from "./zone";

// Shareable state lives in the URL hash (not the query string) so a static host needs no routing rules.
// Format: #map=GrandRift&days=2026-02-10,2026-02-11&match=<id>&mode=heat&heat=kills&t=125&zone=u0,v0,u1,v1&hide=bot&off=loot,storm
// Params equal to their default are left out, which keeps links short.

export type UrlState = Pick<AppState, "map" | "days" | "matchId" | "mode" | "heatKind" | "t" | "playing" | "zone" | "show" | "markers">;

const DEFAULT_MAP: MapId = "AmbroseValley";
const DEFAULT_HEAT: HeatKind = "kills";
const HEAT_KINDS: HeatKind[] = ["traffic", "kills", "deaths", "storm", "loot"];
const MODES: Mode[] = ["replay", "heat"];
const ACTOR_KINDS: ActorKind[] = ["human", "bot"];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const MATCH_ID = /^[\w.-]{1,128}$/;

const pick = <T extends string>(allowed: readonly T[], v: string | undefined): T | null => allowed.find((a) => a === v) ?? null;
const list = (v: string | null) => (v ? v.split(",").filter(Boolean) : []);

function parseZone(v: string | null): Zone | null {
  const n = list(v).map(Number);
  if (n.length !== 4 || n.some((x) => !Number.isFinite(x) || x < 0 || x > 1)) return null;
  const z = normaliseZone({ u0: n[0], v0: n[1], u1: n[2], v1: n[3] });
  return z.u1 - z.u0 >= MIN_ZONE && z.v1 - z.v0 >= MIN_ZONE ? z : null;  // a sliver selects nothing useful
}

/** Hash -> state. Always returns every URL-managed field (defaults for missing or invalid params), so pasting a link fully replaces the view. */
export function parse(hash: string): Pick<AppState, keyof UrlState | "draftZone" | "zoning"> {
  const q = new URLSearchParams(hash.replace(/^#/, ""));
  const tRaw = q.get("t"), t = tRaw !== null && /^\d+$/.test(tRaw) ? Number(tRaw) : 0;
  const match = q.get("match");
  const hidden = list(q.get("hide")), off = list(q.get("off"));
  return {
    map: pick(MAP_IDS, q.get("map") ?? undefined) ?? DEFAULT_MAP,
    days: [...new Set(list(q.get("days")).filter((d) => DAY.test(d)))].sort(),
    matchId: match && MATCH_ID.test(match) ? match : null,
    mode: pick(MODES, q.get("mode") ?? undefined) ?? "replay",
    heatKind: pick(HEAT_KINDS, q.get("heat") ?? undefined) ?? DEFAULT_HEAT,
    t,
    playing: false,
    zone: parseZone(q.get("zone")),
    draftZone: null,
    zoning: false,
    show: { human: !hidden.includes("human"), bot: !hidden.includes("bot") },
    markers: Object.fromEntries(MARKER_ORDER.map((m) => [m, !off.includes(m)])) as Record<MarkerType, boolean>,
  };
}

/** State -> hash (with leading #, or "" when everything is default). */
export function serialize(s: UrlState): string {
  const p: string[] = [];
  const add = (k: string, v: string) => p.push(`${k}=${v}`);
  if (s.map !== DEFAULT_MAP) add("map", s.map);
  if (s.days.length) add("days", s.days.join(","));
  if (s.matchId) add("match", encodeURIComponent(s.matchId));
  if (s.mode !== "replay") add("mode", s.mode);
  if (s.heatKind !== DEFAULT_HEAT) add("heat", s.heatKind);
  if (!s.playing && s.t > 0) add("t", String(Math.floor(s.t)));  // while playing, t changes every frame and is not worth sharing
  if (s.zone) {
    // Round outward, so a zone just over the minimum size never shrinks below it in its own link.
    const down = (x: number) => (Math.floor(x * 1e4) / 1e4).toFixed(4), up = (x: number) => (Math.ceil(x * 1e4) / 1e4).toFixed(4);
    add("zone", [down(s.zone.u0), down(s.zone.v0), up(s.zone.u1), up(s.zone.v1)].join(","));
  }
  const hide = ACTOR_KINDS.filter((k) => !s.show[k]);
  if (hide.length) add("hide", hide.join(","));
  const off = MARKER_ORDER.filter((m) => !s.markers[m]);
  if (off.length) add("off", off.join(","));
  return p.length ? `#${p.join("&")}` : "";
}

/** Initial state for the store (applied once at creation). */
export function readUrlState(hash: string = location.hash): Partial<AppState> {
  return parse(hash);
}

const DEBOUNCE_MS = 250;

/** Keep the hash in step with the store (replaceState, so Back does not step through every click) and react to pasted links. */
export function useUrlSync(): void {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const write = () => {
      const hash = serialize(useApp.getState());
      if (hash === location.hash) return;
      history.replaceState(null, "", hash || location.pathname + location.search);
    };
    const schedule = () => { clearTimeout(timer); timer = setTimeout(write, DEBOUNCE_MS); };
    // A pasted link or Back/Forward: apply it like a fresh selection. A different match starts unfocused and
    // its old drawing is dropped at once; the same match only clamps the time to its length.
    const onHashChange = () => {
      const next = parse(location.hash), s = useApp.getState();
      if (next.matchId !== s.matchId) useApp.setState({ ...next, focusId: null, match: null });
      else useApp.setState({ ...next, t: s.match ? Math.min(next.t, s.match.duration) : next.t });
    };
    const unsubscribe = useApp.subscribe(schedule);
    window.addEventListener("hashchange", onHashChange);
    schedule();
    return () => { clearTimeout(timer); unsubscribe(); window.removeEventListener("hashchange", onHashChange); };
  }, []);
}
