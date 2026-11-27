"""Static configuration: paths, the map table from LILA's README, and event vocabularies."""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW_DIR = ROOT / "data" / "raw" / "player_data"
MINIMAP_DIR = RAW_DIR / "minimaps"
PROCESSED_DIR = ROOT / "data" / "processed"
WEB_PUBLIC = ROOT / "web" / "public"

HEAT_GRID = 64            # heatmap cells per side (AmbroseValley: 900 / 64 = 14 world units per cell)
UV_DECIMALS = 4           # 1e-4 of a map side is under 0.1 world units, far finer than a pixel
IMAGE_SIZES = {"lo": 2048, "hi": 4096}  # web minimap copies; "hi" is swapped in when zoomed


@dataclass(frozen=True)
class MapConfig:
    """One map's world-to-minimap transform. Immutable value object."""

    id: str
    scale: float
    origin_x: float
    origin_z: float
    image: str  # file name inside MINIMAP_DIR

    def world_to_uv(self, x: float, z: float) -> tuple[float, float]:
        """World (x, z) -> image UV in [0, 1], origin top-left (v is flipped)."""
        u = (x - self.origin_x) / self.scale
        v = 1 - (z - self.origin_z) / self.scale
        return u, v


MAPS: dict[str, MapConfig] = {
    m.id: m
    for m in (
        MapConfig("AmbroseValley", 900, -370, -473, "AmbroseValley_Minimap.png"),
        MapConfig("GrandRift", 581, -290, -290, "GrandRift_Minimap.png"),
        MapConfig("Lockdown", 1000, -500, -500, "Lockdown_Minimap.jpg"),
    )
}

POSITION_EVENTS = frozenset({"Position", "BotPosition"})
DEATH_EVENTS = frozenset({"Killed", "BotKilled", "KilledByStorm"})
