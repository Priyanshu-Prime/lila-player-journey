import type { DataIndex, MapId, MatchSummary } from "./schema";

// Shared by the data loader and the match picker.

/** Matches on a map for the selected days (empty selection = all days). */
export function filterMatches(index: DataIndex, map: MapId, days: string[]): MatchSummary[] {
  return index.matches.filter((m) => m.map === map && (days.length === 0 || days.includes(m.day)));
}

/** The match to open when none is selected: the richest one (most tracked actors, then most kills). */
export function defaultMatch(matches: MatchSummary[]): MatchSummary | null {
  let best: MatchSummary | null = null;
  for (const m of matches) {
    if (!best || m.humans + m.bots > best.humans + best.bots || (m.humans + m.bots === best.humans + best.bots && m.kills > best.kills)) best = m;
  }
  return best;
}

export interface Selection { map: MapId; days: string[]; matchId: string | null }

/**
 * Make a (possibly hand-edited or stale) selection consistent with the data:
 * - days the export doesn't have are dropped;
 * - a link to a match wins over its map param, so `#match=<id>` opens that match on its own map;
 * - a match outside the selected days (or unknown) is replaced by the richest match in view.
 * Returns only the fields that change.
 */
export function reconcile(index: DataIndex, sel: Selection): Partial<Selection> {
  const out: Partial<Selection> = {};
  const days = sel.days.filter((d) => index.days.includes(d));
  if (days.length !== sel.days.length) out.days = days;
  const linked = sel.matchId ? index.matches.find((m) => m.id === sel.matchId) : undefined;
  const map = linked && linked.map !== sel.map ? linked.map : sel.map;
  if (map !== sel.map) out.map = map;
  const list = filterMatches(index, map, days);
  if (!linked || !list.includes(linked)) {
    const pick = defaultMatch(list)?.id ?? null;
    if (pick !== sel.matchId) out.matchId = pick;
  }
  return out;
}

export type MatchSortKey = "tracked" | "longest" | "kills" | "storm" | "earliest";

export const MATCH_SORTS: { key: MatchSortKey; label: string }[] = [
  { key: "tracked", label: "Most tracked actors" },
  { key: "longest", label: "Longest" },
  { key: "kills", label: "Most kills" },
  { key: "storm", label: "Storm deaths" },
  { key: "earliest", label: "Earliest" },
];

const tracked = (m: MatchSummary) => m.humans + m.bots;

/** Comparators return <0 when `a` should come first. Ties fall back to the order the pipeline wrote (sort is stable). */
const COMPARATORS: Record<MatchSortKey, (a: MatchSummary, b: MatchSummary) => number> = {
  tracked: (a, b) => tracked(b) - tracked(a) || b.kills - a.kills,
  longest: (a, b) => b.dur - a.dur,
  kills: (a, b) => b.kills - a.kills,
  storm: (a, b) => b.storm - a.storm,
  earliest: (a, b) => a.start - b.start,
};

/** A sorted copy; never mutates the index. */
export function sortMatches(list: MatchSummary[], key: MatchSortKey): MatchSummary[] {
  return [...list].sort(COMPARATORS[key]);
}

/** How many matches have at least one tracked bot (shown as a data-coverage note under the list). */
export function botCoverage(list: MatchSummary[]): { withBots: number; total: number } {
  return { withBots: list.filter((m) => m.bots > 0).length, total: list.length };
}
