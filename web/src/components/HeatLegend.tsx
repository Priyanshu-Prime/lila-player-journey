import { useMemo } from "react";
import { HEAT_KINDS, HEAT_ORDER, SPARSE_MAX, gridStats, sumGrid } from "../lib/heat";
import { useApp } from "../state/store";
import "./HeatLegend.css";

/** Heat-mode panel: pick the layer, read the colour scale, tune opacity and blur. */
export function HeatLegend() {
  const mode = useApp((s) => s.mode);
  const map = useApp((s) => s.map);
  const days = useApp((s) => s.days);
  const show = useApp((s) => s.show);
  const kind = useApp((s) => s.heatKind);
  const opacity = useApp((s) => s.heatOpacity);
  const radius = useApp((s) => s.heatRadius);
  const file = useApp((s) => s.heat[map]);
  const failed = useApp((s) => s.heatStatus[map] === "error");
  const index = useApp((s) => s.index);
  const { setHeatKind, setHeatOpacity, setHeatRadius, loadHeat } = useApp.getState();

  const max = useMemo(() => (file ? gridStats(sumGrid(file, kind, days, show)).max : 0), [file, kind, days, show]);
  if (mode !== "heat") return null;

  const inScope = index?.matches.filter((m) => m.map === map && (!days.length || days.includes(m.day))) ?? [];
  const withBots = inScope.filter((m) => m.bots > 0).length;
  const cellUnits = file && index ? Math.round(index.maps[map].scale / file.grid) : null;

  return (
    <section className="panelf heat-legend" aria-label="Heatmap layer">
      <div className="label">Layer · {inScope.length} matches</div>
      <div className="chips" role="group" aria-label="Heatmap layer">
        {HEAT_ORDER.map((k) => (
          <button key={k} className="chip" aria-pressed={k === kind} onClick={() => setHeatKind(k)}>
            {HEAT_KINDS[k].label}
          </button>
        ))}
      </div>
      <div style={{ "--heat-c": `var(${HEAT_KINDS[kind].cssVar})` } as React.CSSProperties}>
        <div className={`heat-ramp${file && max <= SPARSE_MAX ? " sparse" : ""}${file ? "" : " pending"}`} />
        <div className="heat-scale num">
          {!file ? (failed
            ? <span>Heat data failed to load. <button className="linkbtn" onClick={() => void loadHeat(map)}>Retry</button></span>
            : <span>Loading heat data…</span>)
            : max === 0 ? <span>No events for this selection</span> : max === 1 ? <span>1 per cell</span> : <><span>1</span><span>{max} per cell</span></>}
        </div>
      </div>
      <label className="heat-slider">Opacity<output>{Math.round(opacity * 100)}%</output>
        <input type="range" min={0.2} max={1} step={0.05} value={opacity} onChange={(e) => setHeatOpacity(+e.target.value)} />
      </label>
      <label className="heat-slider">Radius<output>{radius.toFixed(1)}</output>
        <input type="range" min={0} max={3} step={0.1} value={radius} onChange={(e) => setHeatRadius(+e.target.value)} />
      </label>
      <p className="note">
        {!file ? "" : max > SPARSE_MAX ? "Log scale." : max > 0 ? "Few events, so each cell is drawn as a dot." : "Try more days or show both humans and bots."}{cellUnits ? ` One cell ≈ ${cellUnits} world units.` : ""}
        {kind === "traffic" && show.bot ? ` Bots are tracked in only ${withBots} of ${inScope.length} matches.` : ""}
      </p>
    </section>
  );
}
