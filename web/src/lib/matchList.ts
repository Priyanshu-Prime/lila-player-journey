import type { DataIndex, MapId, MatchSummary } from "./schema";

// Shared by the data loader and the match picker. The "filters-url" task may add sorting helpers; keep these exports.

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
