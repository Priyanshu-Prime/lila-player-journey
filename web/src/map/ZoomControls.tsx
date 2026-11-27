import { Maximize, Minus, Plus } from "lucide-react";

/** On-map zoom buttons, so zoom is never gesture-only. */
export function ZoomControls({ pct, onZoom }: { pct: number; onZoom: (cmd: "in" | "out" | "fit") => void }) {
  return (
    <div className="zoomctl" role="group" aria-label="Map zoom">
      <button onClick={() => onZoom("in")} aria-label="Zoom in" title="Zoom in (+)"><Plus size={16} /></button>
      <span className="num" aria-live="polite">{pct}%</span>
      <button onClick={() => onZoom("out")} aria-label="Zoom out" title="Zoom out (−)"><Minus size={16} /></button>
      <button onClick={() => onZoom("fit")} aria-label="Fit map" title="Fit map (0, or double-click)"><Maximize size={16} /></button>
    </div>
  );
}
