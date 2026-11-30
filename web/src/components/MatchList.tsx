import { useEffect, useMemo, useRef } from "react";
import { fmtClock, fmtDay, shortId } from "../lib/format";
import { botCoverage, filterMatches, MATCH_SORTS, sortMatches, type MatchSortKey } from "../lib/matchList";
import { MAP_LABELS } from "../lib/schema";
import { useApp } from "../state/store";
import "./MatchList.css";

export function MatchList() {
  const index = useApp((s) => s.index);
  const map = useApp((s) => s.map);
  const days = useApp((s) => s.days);
  const matchId = useApp((s) => s.matchId);
  const sort = useApp((s) => s.matchSort);
  const { selectMatch, setMatchSort } = useApp.getState();
  const listRef = useRef<HTMLDivElement>(null);

  const rows = useMemo(() => (index ? sortMatches(filterMatches(index, map, days), sort) : []), [index, map, days, sort]);
  const coverage = botCoverage(rows);

  // Picking a sort is a request to see the top of that ranking, so jump there instead of to the selected row.
  const lastSort = useRef(sort);
  // The selected row can be far down a 500-row list (URL link, default pick), so bring it into view.
  // Scroll only the list itself: scrollIntoView would also scroll the page in the stacked tablet layout.
  useEffect(() => {
    const list = listRef.current;
    const row = list?.querySelector<HTMLElement>('[aria-current="true"]');
    if (lastSort.current !== sort) { lastSort.current = sort; if (list) list.scrollTop = 0; return; }
    if (!list || !row) return;
    const top = row.offsetTop - list.offsetTop, bottom = top + row.offsetHeight;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
  }, [matchId, rows, sort]);

  return (
    <div className="group group-matches">
      <div className="label"><span>Matches</span><span className="num">{index ? rows.length : ""}</span></div>
      <select className="sort" aria-label="Sort matches" value={sort} onChange={(e) => setMatchSort(e.target.value as MatchSortKey)}>
        {MATCH_SORTS.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
      </select>
      <div className="mhead label">
        <span>Match</span><span>Dur</span><span title="Tracked bots">Bots</span><span title="Bots killed by the human">Kills</span>
      </div>
      {!index && <div className="skeleton list-skeleton" />}
      <div className="matches" ref={listRef}>
        {rows.map((m) => (
          <button key={m.id} className="mrow" aria-current={m.id === matchId} onClick={() => selectMatch(m.id)}>
            <span>
              <span className="id">{shortId(m.id)}</span>
              <span className="sub">{fmtDay(m.day)} · {m.humans}H · {m.bots}B{m.storm > 0 && ` · storm ${m.storm}`}</span>
            </span>
            <span className="num">{fmtClock(m.dur)}</span>
            <span className="num">{m.bots}</span>
            <span className="num">{m.kills}</span>
          </button>
        ))}
      </div>
      {index && rows.length > 0 && (
        <p className="note">
          Most matches record a single human's journey. Bots are tracked in {coverage.withBots} of {coverage.total} matches on {MAP_LABELS[map]}.
        </p>
      )}
    </div>
  );
}
