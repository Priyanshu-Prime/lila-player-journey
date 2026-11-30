import { useEffect } from "react";
import { reconcile } from "../lib/matchList";
import { selectionPatch } from "./data";
import { useApp } from "./store";

/** Loads the index once, the heatmap for the current map, and the selected match (fixing up stale or hand-edited selections). */
export function useDataLoader(): void {
  const index = useApp((s) => s.index);
  const map = useApp((s) => s.map);
  const days = useApp((s) => s.days);
  const matchId = useApp((s) => s.matchId);

  useEffect(() => { void useApp.getState().loadIndex(); }, []);
  useEffect(() => { void useApp.getState().loadHeat(map); }, [map]);

  useEffect(() => {
    if (!index) return;
    const fix = reconcile(index, { map, days, matchId });
    if (Object.keys(fix).length) useApp.setState(selectionPatch(fix));
  }, [index, map, days, matchId]);

  // Wait for the index: until then the URL's match may be stale and about to be replaced.
  useEffect(() => { if (index && matchId) void useApp.getState().loadMatch(matchId); }, [index, matchId]);
}
