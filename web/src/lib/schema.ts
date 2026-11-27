/** Types for the JSON artifacts written by pipeline/writers.py. Keep in sync with the pipeline. */

export type MapId = "AmbroseValley" | "GrandRift" | "Lockdown";
export const MAP_IDS: MapId[] = ["AmbroseValley", "GrandRift", "Lockdown"];
export const MAP_LABELS: Record<MapId, string> = { AmbroseValley: "Ambrose Valley", GrandRift: "Grand Rift", Lockdown: "Lockdown" };

export interface MapInfo {
  scale: number;
  originX: number;
  originZ: number;
  image: { lo: string; hi: string };
  matches: number;
}

export interface MatchSummary {
  id: string;
  map: MapId;
  day: string;          // YYYY-MM-DD, the earliest day folder
  start: number;        // epoch seconds UTC
  dur: number;          // seconds
  humans: number;
  bots: number;
  numericHumans: number;
  kills: number;        // bots killed by humans
  deaths: number;       // humans who died, any cause
  storm: number;
  loot: number;
  survived: number;     // humans with no death event (extraction proxy)
}

export interface DataIndex {
  version: 1;
  maps: Record<MapId, MapInfo>;
  days: string[];
  heatGrid: number;
  matches: MatchSummary[];
}

/** Event kind as derived by the pipeline (depends on whose file the row came from). */
export type EventKind = "loot" | "kill_bot" | "killed_by_bot" | "storm" | "unpaired" | "bot_died" | "bot_scored" | "other";
export type PathPoint = [t: number, u: number, v: number];
export type RawEvent = [t: number, u: number, v: number, kind: EventKind];

export type ActorKind = "human" | "bot";
export type Outcome = "died_bot" | "died_storm" | "died_pvp" | "survived" | "died" | "alive";

export interface RawActor {
  id: string;
  kind: ActorKind;
  numeric_id: boolean;
  outcome: Outcome;
  death_t: number | null;
  end_t: number;
  path: PathPoint[];
  events: RawEvent[];
}

export interface MatchDetail extends MatchSummary {
  folders: string[];
  actors: RawActor[];
}

export type HeatLayerId = "traffic_human" | "traffic_bot" | "kills" | "deaths" | "storm" | "loot";
export type SparseGrid = [cell: number, count: number][];

export interface HeatmapFile {
  map: MapId;
  grid: number;
  layers: HeatLayerId[];
  days: Record<string, Record<HeatLayerId, SparseGrid>>;
}
