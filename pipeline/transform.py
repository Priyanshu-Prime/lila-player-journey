"""Turning raw files into matches: classify actors, normalise time, cut journeys at death,
derive outcomes and marker kinds. Pure functions over DataFrames (no disk access)."""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from datetime import datetime

import numpy as np
import pandas as pd

from .config import DEATH_EVENTS, MAPS, POSITION_EVENTS, UV_DECIMALS
from .load import EventDecoder, RawFile, strip_suffix
from .mapping import world_to_uv_arrays

UUID_RE = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$", re.I)

# (actor kind, raw event) -> marker kind used by the app. See docs/DATA_AUDIT.md #4.
EVENT_KINDS = {
    ("human", "Loot"): "loot",
    ("human", "BotKill"): "kill_bot",          # this human killed a bot
    ("human", "BotKilled"): "killed_by_bot",   # this human was killed by a bot
    ("human", "KilledByStorm"): "storm",
    ("human", "Kill"): "unpaired",             # 3 rows, self-paired, not real PvP (DATA_AUDIT)
    ("human", "Killed"): "unpaired",
    ("bot", "BotKilled"): "bot_died",          # this bot died
    ("bot", "BotKill"): "bot_scored",          # this bot got a kill
}
HUMAN_OUTCOMES = {"BotKilled": "died_bot", "KilledByStorm": "died_storm", "Killed": "died_pvp"}


class ActorClassifier:
    """Human or bot. Behaviour first (BotPosition = bot, Position = human), id format as fallback,
    because 17 numeric-id files move and loot like humans (DATA_AUDIT #3)."""

    @staticmethod
    def classify(user_id: str, events: pd.Series) -> str:
        if (events == "BotPosition").any():
            return "bot"
        if (events == "Position").any():
            return "human"
        return "human" if UUID_RE.match(user_id) else "bot"


def raw_seconds(ts: pd.Series) -> np.ndarray:
    """`ts` is typed timestamp[ms] but holds Unix epoch *seconds* (DATA_AUDIT #1)."""
    if pd.api.types.is_datetime64_any_dtype(ts):
        return ts.astype("datetime64[ms]").astype("int64").to_numpy()
    return ts.astype("int64").to_numpy()


def normalise_time(raw: np.ndarray, match_start: int) -> np.ndarray:
    """Seconds since the match's first event, across all of its files."""
    return raw - match_start


@dataclass
class Actor:
    id: str
    kind: str                 # "human" | "bot"
    numeric_id: bool          # True for numeric ids (incl. the 17 numeric-id humans)
    outcome: str              # died_bot | died_storm | died_pvp | survived | died (bot) | alive (bot)
    death_t: int | None
    end_t: int
    path: list[list[float]]   # [t, u, v]
    events: list[list]        # [t, u, v, kind]
    dropped_after_death: int = 0


@dataclass
class Match:
    id: str
    map: str
    start: int                # epoch seconds (UTC)
    day: str                  # earliest day folder, YYYY-MM-DD
    folders: list[str]
    actors: list[Actor] = field(default_factory=list)

    @property
    def duration(self) -> int:
        return max((a.end_t for a in self.actors), default=0)

    def summary(self) -> dict:
        humans = [a for a in self.actors if a.kind == "human"]
        count = lambda kinds, who=humans: sum(1 for a in who for e in a.events if e[3] in kinds)  # noqa: E731
        return {
            "id": self.id, "map": self.map, "day": self.day, "start": self.start, "dur": self.duration,
            "humans": len(humans), "bots": len(self.actors) - len(humans),
            "numericHumans": sum(a.numeric_id for a in humans),
            "kills": count({"kill_bot"}),                            # bots killed by humans
            "deaths": sum(a.death_t is not None for a in humans),   # humans who died, any cause
            "storm": count({"storm"}), "loot": count({"loot"}),
            "survived": sum(a.outcome == "survived" for a in humans),
        }


def _actor(f: RawFile, frame: pd.DataFrame, start: int) -> Actor:
    user_id = str(frame.user_id.iloc[0])
    kind = ActorClassifier.classify(user_id, frame.ev)
    frame = frame.assign(t=normalise_time(frame.t_raw.to_numpy(), start))
    deaths = frame[frame.ev.isin(DEATH_EVENTS)]
    death_t = int(deaths.t.iloc[0]) if len(deaths) else None
    kept = frame if death_t is None else frame[frame.t <= death_t]

    cfg = MAPS[str(frame.map_id.iloc[0])]
    u, v = world_to_uv_arrays(cfg, kept.x.to_numpy(), kept.z.to_numpy())
    u, v = np.round(u, UV_DECIMALS), np.round(v, UV_DECIMALS)
    t, ev = kept.t.to_numpy(), kept.ev.to_numpy()
    is_pos = np.isin(ev, list(POSITION_EVENTS))
    path = [[int(t[i]), float(u[i]), float(v[i])] for i in np.flatnonzero(is_pos)]
    events = [[int(t[i]), float(u[i]), float(v[i]), EVENT_KINDS.get((kind, ev[i]), "other")]
              for i in np.flatnonzero(~is_pos)]

    if kind == "human":
        outcome = HUMAN_OUTCOMES[deaths.ev.iloc[0]] if death_t is not None else "survived"
    else:
        outcome = "died" if death_t is not None else "alive"
    return Actor(user_id, kind, user_id.isdigit(), outcome, death_t, int(t.max()), path, events,
                 dropped_after_death=len(frame) - len(kept))


def prepare(f: RawFile) -> pd.DataFrame:
    """Decode events, read seconds, and sort by time (4 files are stored out of order)."""
    d = f.frame.copy()
    d["ev"] = d.event.map(EventDecoder.decode)
    d["t_raw"] = raw_seconds(d.ts)
    d["row"] = np.arange(len(d))
    return d.sort_values(["t_raw", "row"], kind="stable")


def folder_date(folder: str) -> str:
    """'February_10' -> '2026-02-10'. A match's date is LILA's own label: the earliest folder it
    appears in. (Four matches starting 23:53-23:59 UTC are filed under the next day.)"""
    return datetime.strptime(f"2026 {folder}", "%Y %B_%d").strftime("%Y-%m-%d")


def build_match(match_id: str, files: list[tuple[RawFile, pd.DataFrame]]) -> Match:
    start = int(min(d.t_raw.min() for _, d in files))
    folders = sorted({d for f, _ in files for d in f.day.split("+")})
    m = Match(match_id, str(files[0][1].map_id.iloc[0]), start, folder_date(folders[0]), folders)
    m.actors = sorted((_actor(f, d, start) for f, d in files), key=lambda a: (a.kind != "human", a.id))
    return m


def merge_split_files(files: list[tuple[RawFile, pd.DataFrame]]) -> list[tuple[RawFile, pd.DataFrame]]:
    """One player's file can be split across two day folders under the same name (the match that
    crosses midnight). Join the halves so each player is one actor."""
    groups: dict[str, list[tuple[RawFile, pd.DataFrame]]] = {}
    for f, d in files:
        groups.setdefault(f.name, []).append((f, d))
    merged = []
    for name, parts in sorted(groups.items()):
        if len(parts) == 1:
            merged.append(parts[0])
            continue
        frame = pd.concat([d for _, d in parts], ignore_index=True)
        frame["row"] = np.arange(len(frame))
        frame = frame.sort_values(["t_raw", "row"], kind="stable")
        days = "+".join(sorted(f.day for f, _ in parts))
        merged.append((RawFile(days, name, frame), frame))
    return merged


def file_name_agrees(f: RawFile, frame: pd.DataFrame) -> bool:
    """Trap 7: the file name must be `{user_id}_{match_id}`."""
    return f.name == f"{frame.user_id.iloc[0]}_{frame.match_id.iloc[0]}"


def match_key(frame: pd.DataFrame) -> str:
    return strip_suffix(str(frame.match_id.iloc[0]))
