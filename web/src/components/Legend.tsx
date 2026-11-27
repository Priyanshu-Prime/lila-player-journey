import { MARKERS, MARKER_ORDER } from "../lib/events";
import { useApp } from "../state/store";
import { LineSwatch, MarkerSwatch } from "./Swatch";
import "./Legend.css";

/** Replay-mode key: path styles and marker shapes, so no colour has to be memorised. */
export function Legend() {
  const mode = useApp((s) => s.mode);
  const match = useApp((s) => s.match);
  if (mode !== "replay" || !match) return null;
  const hasUnpaired = match.events.some((e) => e.type === "unpaired");
  return (
    <div className="panelf legend" role="group" aria-label="Map legend">
      <LineSwatch kind="human" /><span>Human</span>
      <LineSwatch kind="bot" /><span>Bot</span>
      {MARKER_ORDER.filter((m) => m !== "unpaired" || hasUnpaired).map((m) => (
        <div key={m} className="legend-row">
          <MarkerSwatch type={m} /><span>{MARKERS[m].label}</span>
        </div>
      ))}
    </div>
  );
}
