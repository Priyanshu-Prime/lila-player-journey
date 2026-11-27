import { useEffect } from "react";
import { defaultMatch, filterMatches } from "../lib/matchList";
import { useApp } from "./store";

/** Loads the index once, the heatmap for the current map, and the selected match (picking a default when needed). */
export function useDataLoader(): void {
  const index = useApp((s) => s.index);
  const map = useApp((s) => s.map);
  const days = useApp((s) => s.days);
  const matchId = useApp((s) => s.matchId);

  useEffect(() => { void useApp.getState().loadIndex(); }, []);
  useEffect(() => { void useApp.getState().loadHeat(map); }, [map]);

  useEffect(() => {
    if (!index) return;
    const list = filterMatches(index, map, days);
    const valid = matchId && index.matches.some((m) => m.id === matchId && m.map === map);
    if (!valid) {
      const pick = defaultMatch(list);
      if (pick?.id !== matchId) useApp.getState().selectMatch(pick?.id ?? null);
    }
  }, [index, map, days, matchId]);

  useEffect(() => { if (matchId) void useApp.getState().loadMatch(matchId); }, [matchId]);
}
