import { MARKER_ORDER, MARKERS } from "../lib/events";
import { fmtDay, PARTIAL_DAYS } from "../lib/format";
import type { ActorKind } from "../lib/schema";
import { useApp } from "../state/store";
import { MatchList } from "./MatchList";
import { LineSwatch, MarkerSwatch } from "./Swatch";
import "./FilterPanel.css";

const ACTOR_ROWS: { kind: ActorKind; label: string }[] = [
  { kind: "human", label: "Humans" },
  { kind: "bot", label: "Bots" },
];

function DateGroup() {
  const days = useApp((s) => s.days);
  const available = useApp((s) => s.index?.days);
  const { toggleDay, setDays } = useApp.getState();
  return (
    <div className="group">
      <div className="label"><span>Date</span><span>by day folder</span></div>
      {available ? (
        <div className="chips">
          <button className="chip" aria-pressed={days.length === 0} onClick={() => setDays([])}>All</button>
          {available.map((d) => (
            <button key={d} className="chip" aria-pressed={days.includes(d)} onClick={() => toggleDay(d)}>
              {fmtDay(d)}{PARTIAL_DAYS.has(d) && <small>partial</small>}
            </button>
          ))}
        </div>
      ) : <div className="skeleton chips-skeleton" />}
    </div>
  );
}

function ActorGroup() {
  const show = useApp((s) => s.show);
  const actors = useApp((s) => s.match?.actors);
  const toggle = useApp.getState().toggleActorKind;
  return (
    <div className="group">
      <div className="label"><span>Actors</span><span>this match</span></div>
      {ACTOR_ROWS.map(({ kind, label }) => (
        <button key={kind} className="toggle" aria-pressed={show[kind]} onClick={() => toggle(kind)}>
          <LineSwatch kind={kind} />
          <span>{label}</span>
          <span className="num">{actors ? actors.filter((a) => a.kind === kind).length : "–"}</span>
        </button>
      ))}
    </div>
  );
}

function EventGroup() {
  const markers = useApp((s) => s.markers);
  const events = useApp((s) => s.match?.events);
  const toggle = useApp.getState().toggleMarker;
  const count = (type: string) => events?.filter((e) => e.type === type).length ?? 0;
  return (
    <div className="group">
      <div className="label"><span>Events</span><span>this match</span></div>
      {MARKER_ORDER.filter((type) => type !== "unpaired" || count(type) > 0).map((type) => (
        <button key={type} className="toggle" aria-pressed={markers[type]} onClick={() => toggle(type)}>
          <MarkerSwatch type={type} />
          <span>{MARKERS[type].label}</span>
          <span className="num">{events ? count(type) : "–"}</span>
        </button>
      ))}
    </div>
  );
}

/** Left rail: everything that narrows what the map shows. */
export function FilterPanel() {
  return (
    <aside className="filters" aria-label="Filters">
      <DateGroup />
      <ActorGroup />
      <EventGroup />
      <MatchList />
    </aside>
  );
}
