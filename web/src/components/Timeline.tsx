import { Pause, Play } from "lucide-react";
import { MARKERS } from "../lib/events";
import { fmtClock } from "../lib/format";
import type { MatchEvent } from "../lib/match";
import { SPEEDS } from "../state/playback";
import { useApp } from "../state/store";
import { MarkerSwatch } from "./Swatch";
import "./Timeline.css";

const SCALE_LABELS = 7;

function EventTick({ event, duration }: { event: MatchEvent; duration: number }) {
  const setT = useApp((s) => s.setT);
  const setMode = useApp((s) => s.setMode);
  const label = `${fmtClock(event.t)} · ${MARKERS[event.type].label}`;
  return (
    <button style={{ left: `${duration ? (100 * event.t) / duration : 0}%` }} title={label} aria-label={label}
      onClick={() => { setT(event.t); setMode("replay"); }}>
      <MarkerSwatch type={event.type} size={10} height={10} scale={0.6} />
    </button>
  );
}

/** Transport bar: play/pause, speed, scrubber with event ticks, key hints. */
export function Timeline() {
  const match = useApp((s) => s.match);
  const t = useApp((s) => s.t);
  const playing = useApp((s) => s.playing);
  const speed = useApp((s) => s.speed);
  const markers = useApp((s) => s.markers);
  const show = useApp((s) => s.show);
  const { togglePlay, setSpeed, setT, setMode } = useApp.getState();

  const mode = useApp((s) => s.mode);
  const duration = match?.duration ?? 0;
  // Heat mode shows the whole match, so the HUD and roster read t = duration; keep the playhead in step.
  const shownT = mode === "heat" ? duration : t;
  const pct = duration ? (100 * shownT) / duration : 0;
  // Loot is too frequent to tick; the other events are the story of the match.
  const ticks = match?.events.filter((e) => e.type !== "loot" && markers[e.type] && show[e.actor.kind]) ?? [];

  return (
    <footer className={`time${match ? "" : " idle"}`}>
      <button className="play" aria-label={playing ? "Pause" : "Play"} disabled={!match} onClick={togglePlay}>
        {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
      </button>
      <div className="speeds" role="group" aria-label="Playback speed">
        {SPEEDS.map((s, i) => (
          <button key={s} aria-pressed={speed === s} title={`Key ${i + 1}`} onClick={() => setSpeed(s)}>{s}×</button>
        ))}
      </div>
      <div className="track">
        <div className="ticks">{match && ticks.map((e, i) => <EventTick key={`${e.t}-${e.type}-${e.actor.id}-${i}`} event={e} duration={duration} />)}</div>
        <div className="rail"><i style={{ width: `${pct}%` }} /></div>
        <div className="head" style={{ left: `${pct}%` }} />
        <div className="scale num" aria-hidden="true">
          {Array.from({ length: SCALE_LABELS }, (_, i) => <span key={i}>{fmtClock((duration * i) / (SCALE_LABELS - 1))}</span>)}
        </div>
        <input type="range" min={0} max={duration} step={1} value={Math.round(shownT)} disabled={!match}
          aria-label="Match time" aria-valuetext={fmtClock(shownT)}
          onChange={(e) => { setT(Number(e.target.value)); setMode("replay"); }} />
      </div>
      <div className="keys">
        <span><kbd>Space</kbd> play</span><span><kbd>←</kbd><kbd>→</kbd> 5 s</span><span><kbd>Z</kbd> zone</span>
      </div>
    </footer>
  );
}
