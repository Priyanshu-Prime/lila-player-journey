import { useEffect, useRef } from "react";
import { fmtClock } from "../lib/format";
import { statusAt, type Actor } from "../lib/match";
import { tokens } from "../lib/theme";
import { hiDpi } from "../map/draw";
import { useApp } from "../state/store";
import "./Roster.css";

const ICON = 14;

/** Human = ring + dot, bot = ring only: shape differs as well as colour. */
function ActorIcon({ human }: { human: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = hiDpi(ref.current!, ICON, ICON), t = tokens(), c = ICON / 2;
    const colour = human ? t.human : t.bot;
    ctx.lineWidth = 2; ctx.strokeStyle = colour;
    ctx.beginPath(); ctx.arc(c, c, human ? 4.5 : 4, 0, Math.PI * 2); ctx.stroke();
    if (human) { ctx.fillStyle = colour; ctx.beginPath(); ctx.arc(c, c, 2, 0, Math.PI * 2); ctx.fill(); }
  }, [human]);
  return <canvas ref={ref} aria-hidden="true" />;
}

function ActorRow({ actor, t }: { actor: Actor; t: number }) {
  const focused = useApp((s) => s.focusId === actor.id);
  const setFocus = useApp((s) => s.setFocus);
  const hidden = useApp((s) => !s.show[actor.kind]);   // hidden by the Humans/Bots toggle: listed, but greyed
  const dead = actor.deathT !== null && t >= actor.deathT;
  return (
    <button className={`actor${dead ? " dead" : ""}${hidden ? " hidden" : ""}`} title={hidden ? "Hidden by the actor filter" : undefined} disabled={hidden} aria-pressed={focused} onClick={() => setFocus(actor.id)}>
      <ActorIcon human={actor.human} />
      <span className="nm" title={actor.id}>{actor.label}</span>
      <span className="st">{statusAt(actor, t)}{dead ? ` ${fmtClock(actor.deathT!)}` : ""}</span>
      {actor.numericHuman && <span className="flag">Numeric id, but logs human events</span>}
    </button>
  );
}

/** Everyone in the loaded match with live status; click focuses one actor on the map. */
export function Roster() {
  const match = useApp((s) => s.match);
  const loading = useApp((s) => s.matchStatus === "loading" || (s.matchId !== null && s.match === null && s.matchStatus !== "error"));
  const t = useApp((s) => (s.mode === "heat" ? (s.match?.duration ?? 0) : s.t));
  const humans = match?.actors.filter((a) => a.human).length ?? 0;
  return (
    <aside className="roster" aria-label="Roster">
      <div className="label rhead">
        <span>In this match</span>
        {match && <span className="num">{humans}H · {match.actors.length - humans}B</span>}
      </div>
      {loading && Array.from({ length: 8 }, (_, i) => <div key={i} className="skeleton row-skel" />)}
      {!loading && !match && <p className="note">Pick a match to see who is in it.</p>}
      {!loading && match?.actors.map((a) => <ActorRow key={a.id} actor={a} t={t} />)}
    </aside>
  );
}
