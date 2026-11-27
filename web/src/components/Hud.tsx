import { fmtClock } from "../lib/format";
import { isAlive } from "../lib/match";
import { useApp } from "../state/store";
import "./Hud.css";

/** Match clock and alive counts over the map's top-left corner. */
export function Hud() {
  const match = useApp((s) => s.match);
  const t = useApp((s) => s.t);
  const heat = useApp((s) => s.mode === "heat");
  if (!match) return null;

  const at = heat ? match.duration : t;   // heat mode summarises the whole match
  const count = (human: boolean) => match.actors.filter((a) => a.human === human);
  const humans = count(true), bots = count(false);
  return (
    <div className="hud">
      <div className="cell">
        <span className="label">Match clock</span>
        <span className="clock num">{fmtClock(at)} <small>/ {fmtClock(match.duration)}</small></span>
      </div>
      <div className="cell">
        <span className="label">Alive</span>
        <div className="stat">
          <span>Humans <b>{humans.filter((a) => isAlive(a, at)).length}</b></span>
          <span>Bots <b>{bots.filter((a) => isAlive(a, at)).length}</b></span>
        </div>
        <span className="note">{humans.length} {humans.length === 1 ? "human" : "humans"} · {bots.length} bots tracked</span>
      </div>
    </div>
  );
}
