import { FilterPanel } from "./components/FilterPanel";
import { HeatLegend } from "./components/HeatLegend";
import { Hud } from "./components/Hud";
import { Legend } from "./components/Legend";
import { Roster } from "./components/Roster";
import { StatusOverlay } from "./components/StatusOverlay";
import { Timeline } from "./components/Timeline";
import { Tooltip } from "./components/Tooltip";
import { TopBar } from "./components/TopBar";
import { ZoneCard } from "./components/ZoneCard";
import { MapCanvas } from "./map/MapCanvas";
import { useDataLoader } from "./state/useDataLoader";
import { usePlayback } from "./state/usePlayback";
import { useShortcuts } from "./state/useShortcuts";
import { useUrlSync } from "./state/url";
import "./App.css";

/** Layout: top bar, filter rail left, map as hero, roster right, transport bar along the bottom (docs/DESIGN.md). */
export function App() {
  useDataLoader();
  useUrlSync();
  usePlayback();
  useShortcuts();
  return (
    <div className="app">
      <TopBar />
      <FilterPanel />
      <main className="stage" aria-label="Map">
        <MapCanvas />
        <Hud />
        <div className="tools">
          <Legend />
          <HeatLegend />
        </div>
        <ZoneCard />
        <Tooltip />
        <StatusOverlay />
      </main>
      <Roster />
      <Timeline />
    </div>
  );
}
