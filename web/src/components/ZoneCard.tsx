import { Clock, X } from "lucide-react";
import { useEffect, useMemo, type ReactNode } from "react";
import type { MarkerType } from "../lib/events";
import { area, gridZoneStats, matchZoneStats, summary } from "../lib/zone";
import { useApp } from "../state/store";
import { MarkerSwatch } from "./Swatch";
import "./ZoneCard.css";

const DASH = "—";
/** A share as a percent; a non-zero share too small to show reads "<0.1%", never "0.0%". */
const pct = (f: number, digits = 1) => {
  const s = (100 * f).toFixed(digits);
  return f > 0 && Number(s) === 0 ? `<${(10 ** -digits).toFixed(digits)}%` : `${s}%`;
};

function Row({ icon, label, match, all }: { icon: ReactNode; label: string; match: ReactNode; all: ReactNode }) {
  return <>
    <span className="k">{icon}{label}</span>
    <span className="num">{match}</span>
    <span className="num">{all}</span>
  </>;
}

const swatch = (type: MarkerType) => <MarkerSwatch type={type} size={12} height={12} scale={0.7} />;

/** This match vs every match on the map, for the drawn zone. */
export function ZoneCard() {
  const zone = useApp((s) => s.zone);
  const setZone = useApp((s) => s.setZone);
  const match = useApp((s) => s.match);
  const show = useApp((s) => s.show);
  const map = useApp((s) => s.map);
  const days = useApp((s) => s.days);
  const index = useApp((s) => s.index);
  const heat = useApp((s) => s.heat[s.map]);
  const heatFailed = useApp((s) => s.heatStatus[s.map] === "error");

  const loadHeat = useApp((s) => s.loadHeat);
  const hasZone = zone !== null;
  // The "All matches" column needs the heat grids, even outside heatmap mode.
  useEffect(() => { if (hasZone) void loadHeat(map); }, [hasZone, map, loadHeat]);

  const m = useMemo(() => (zone && match ? matchZoneStats(match, zone, show) : null), [zone, match, show]);
  const g = useMemo(() => (zone && heat ? gridZoneStats(heat, days, zone) : null), [zone, heat, days]);
  if (!zone) return null;

  const matchCount = index?.matches.filter((x) => x.map === map && (!days.length || days.includes(x.day))).length;
  const zoneArea = area(zone);
  const traffic = g && {
    inside: (show.human ? g.traffic_human.inside : 0) + (show.bot ? g.traffic_bot.inside : 0),
    total: (show.human ? g.traffic_human.total : 0) + (show.bot ? g.traffic_bot.total : 0),
  };
  const share = traffic && traffic.total ? traffic.inside / traffic.total : null;
  const lift = share === null ? null : summary(share, zoneArea);

  return (
    <aside className="zonecard" aria-label="Zone inspector">
      <header>
        <b>Zone</b>
        <button className="x" aria-label="Clear zone" onClick={() => setZone(null)}><X size={16} aria-hidden="true" /></button>
      </header>
      <div className="ztable">
        <span />
        <span className="h">Match</span>
        <span className="h">All {matchCount ?? DASH}</span>
        <Row icon={<Clock aria-hidden="true" />} label="Time spent" match={m && (show.human || show.bot) ? pct(m.timeShare) : DASH} all={share === null ? DASH : pct(share)} />
        <Row icon={swatch("bot_died")} label="Bots died" match={m?.botDied ?? DASH} all={g?.kills.inside ?? DASH} />
        <Row icon={swatch("killed_by_bot")} label="Human deaths" match={m?.humanDeaths ?? DASH} all={g?.deaths.inside ?? DASH} />
        <Row icon={swatch("storm")} label="Storm deaths" match={m?.storm ?? DASH}
          all={g ? <span title={`${g.storm.inside} of the ${g.storm.total} storm deaths on this map`}>{g.storm.inside}<span className="dim">/{g.storm.total}</span></span> : DASH} />
        <Row icon={swatch("loot")} label="Loot" match={m?.loot ?? DASH} all={g?.loot.inside ?? DASH} />
      </div>
      <p>
        Covers <b className="num">{pct(zoneArea)}</b> of the map
        {share !== null && lift ? <> and gets <b className="num">{pct(share)}</b> of all movement: <b>{lift.text}</b> than average.</>
          : traffic ? <>. Show humans or bots to compare its movement.</>
          : heatFailed ? <>. Movement totals failed to load. <button className="linkbtn" onClick={() => void loadHeat(map)}>Retry</button></>
          : <>. Movement totals are loading.</>}
      </p>
    </aside>
  );
}
