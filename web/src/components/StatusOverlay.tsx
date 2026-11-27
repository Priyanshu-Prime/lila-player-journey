import { SearchX, TriangleAlert } from "lucide-react";
import { fmtDay } from "../lib/format";
import { filterMatches } from "../lib/matchList";
import { MAP_LABELS } from "../lib/schema";
import { useApp } from "../state/store";
import "./StatusOverlay.css";

/** Picks the right retry for whatever failed. loadHeat does not clear a stale error, so do it here. */
function retry() {
  const s = useApp.getState();
  if (!s.index) return void s.loadIndex();
  if (s.matchStatus === "error" && s.matchId) return void s.loadMatch(s.matchId);
  useApp.setState({ error: null });
  void s.loadHeat(s.map);
}

/** Everything that is not "ready": loading skeleton, errors, empty filter results. Renders nothing when all is well. */
export function StatusOverlay() {
  const index = useApp((s) => s.index);
  const indexStatus = useApp((s) => s.indexStatus);
  const matchStatus = useApp((s) => s.matchStatus);
  const error = useApp((s) => s.error);
  const map = useApp((s) => s.map);
  const days = useApp((s) => s.days);
  const setDays = useApp((s) => s.setDays);

  if (error) {
    return (
      <div className="status">
        <div className="panelf status-card" role="alert">
          <TriangleAlert size={20} color="var(--death)" aria-hidden="true" />
          <p>{error}</p>
          <button className="btn primary" onClick={retry}>Retry</button>
        </div>
      </div>
    );
  }
  if (!index) {
    return (
      <div className="status skeleton" role="status">
        <p className="note">Loading match index…</p>
      </div>
    );
  }
  if (filterMatches(index, map, days).length === 0) {
    const where = days.length ? ` for ${days.map(fmtDay).join(", ")}` : "";
    return (
      <div className="status">
        <div className="panelf status-card">
          <SearchX size={20} color="var(--text-3)" aria-hidden="true" />
          <p>No matches on {MAP_LABELS[map]}{where}.{days.length > 0 && " Try another day."}</p>
          {days.length > 0 && <button className="btn" onClick={() => setDays([])}>Show all days</button>}
        </div>
      </div>
    );
  }
  if (matchStatus === "loading" && indexStatus === "ready") {
    return <div className="status-pill panelf" role="status">Loading match…</div>;
  }
  return null;
}
