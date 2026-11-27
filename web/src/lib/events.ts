import type { EventKind } from "./schema";
import type { Tokens } from "./theme";

/** What the UI draws. Several pipeline kinds collapse into one marker (see docs/DECISIONS.md). */
export type MarkerType = "loot" | "bot_died" | "killed_by_bot" | "storm" | "unpaired";
export type Shape = "square" | "diamond" | "x" | "tri" | "ring";

export interface MarkerSpec {
  label: string;
  color: keyof Tokens;
  shape: Shape;
}

export const MARKERS: Record<MarkerType, MarkerSpec> = {
  loot: { label: "Loot pickup", color: "loot", shape: "square" },
  bot_died: { label: "Bot died", color: "bot", shape: "diamond" },
  killed_by_bot: { label: "Human killed by bot", color: "death", shape: "x" },
  storm: { label: "Storm death", color: "storm", shape: "tri" },
  unpaired: { label: "Unpaired kill", color: "human", shape: "ring" },
};

/** Display order for legends and toggles. */
export const MARKER_ORDER: MarkerType[] = ["loot", "bot_died", "killed_by_bot", "storm", "unpaired"];

/** A human's BotKill and a bot's own BotKilled both mean "a bot died here". A bot's own kill is not drawn. */
export function markerType(kind: EventKind): MarkerType | null {
  switch (kind) {
    case "loot": return "loot";
    case "kill_bot":
    case "bot_died": return "bot_died";
    case "killed_by_bot": return "killed_by_bot";
    case "storm": return "storm";
    case "unpaired": return "unpaired";
    default: return null;
  }
}
