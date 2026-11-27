import { markerType, type MarkerType } from "./events";
import { shortId } from "./format";
import type { ActorKind, MatchDetail, Outcome, PathPoint, RawActor } from "./schema";

/** An actor ready for drawing: derived fields computed once when a match loads. */
export interface Actor {
  id: string;
  index: number;
  kind: ActorKind;
  human: boolean;
  numericHuman: boolean;
  label: string;
  outcome: Outcome;
  deathT: number | null;
  startT: number;
  endT: number;
  path: PathPoint[];
}

export interface MatchEvent {
  t: number;
  u: number;
  v: number;
  type: MarkerType;
  actor: Actor;
}

export interface PreparedMatch {
  detail: MatchDetail;
  actors: Actor[];
  events: MatchEvent[];   // sorted by time
  duration: number;
}

export function actorLabel(a: Pick<RawActor, "id" | "kind" | "numeric_id">): string {
  if (a.kind === "bot") return `Bot ${a.id}`;
  return a.numeric_id ? `#${a.id}` : shortId(a.id);
}

export function prepareMatch(detail: MatchDetail): PreparedMatch {
  const actors: Actor[] = detail.actors.map((a, index) => ({
    id: a.id, index, kind: a.kind, human: a.kind === "human", numericHuman: a.kind === "human" && a.numeric_id,
    label: actorLabel(a), outcome: a.outcome, deathT: a.death_t,
    startT: a.path.length ? a.path[0][0] : 0, endT: a.end_t, path: a.path,
  }));
  const events: MatchEvent[] = [];
  detail.actors.forEach((a, i) => {
    for (const [t, u, v, kind] of a.events) {
      const type = markerType(kind);
      if (type) events.push({ t, u, v, type, actor: actors[i] });
    }
  });
  events.sort((a, b) => a.t - b.t);
  return { detail, actors, events, duration: detail.dur };
}

/** Linear interpolation between 5 s position samples. Returns null for an actor with no path. */
export function posAt(path: PathPoint[], t: number): [number, number] | null {
  if (!path.length) return null;
  if (t <= path[0][0]) return [path[0][1], path[0][2]];
  let lo = 0, hi = path.length - 1;
  if (t >= path[hi][0]) return [path[hi][1], path[hi][2]];
  while (hi - lo > 1) {               // binary search: first sample at or after t
    const mid = (lo + hi) >> 1;
    if (path[mid][0] < t) lo = mid; else hi = mid;
  }
  const [t0, u0, v0] = path[lo], [t1, u1, v1] = path[hi];
  const k = t1 === t0 ? 1 : (t - t0) / (t1 - t0);
  return [u0 + (u1 - u0) * k, v0 + (v1 - v0) * k];
}

/** On the map at time t: after the first sample, before death (or until the track ends). */
export function isAlive(a: Actor, t: number): boolean {
  if (!a.path.length || t < a.startT) return false;
  return a.deathT === null ? t <= a.endT : t < a.deathT;
}

/** Roster status text at time t. */
export function statusAt(a: Actor, t: number): string {
  if (a.deathT !== null && t >= a.deathT) {
    const cause = a.outcome === "died_storm" ? "storm" : a.outcome === "died_bot" ? "killed by bot" : a.outcome === "died_pvp" ? "unpaired kill" : "killed";
    return cause;
  }
  if (t > a.endT) return a.human ? "no death · extracted?" : "track ends";
  if (t < a.startT) return "not yet seen";
  return "alive";
}
