"""Artifact writers. Each output is one small class behind the same interface, so adding an
output means adding a class, not editing the others."""
from __future__ import annotations

import json
from collections import Counter, defaultdict
from dataclasses import asdict
from pathlib import Path
from typing import Protocol

import numpy as np
from PIL import Image

from .config import HEAT_GRID, IMAGE_SIZES, MAPS, MINIMAP_DIR
from .mapping import uv_to_cell
from .transform import Match

HEAT_LAYERS = ("traffic_human", "traffic_bot", "kills", "deaths", "storm", "loot")
_LAYER_OF_KIND = {"kill_bot": "kills", "killed_by_bot": "deaths", "unpaired": None, "storm": "storm", "loot": "loot"}


def dump(path: Path, data: object) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, separators=(",", ":"), ensure_ascii=False), encoding="utf-8")


class ArtifactWriter(Protocol):
    def write(self, matches: list[Match], out: Path) -> list[Path]: ...


class IndexWriter:
    """index.json: maps, days, and one summary row per match (drives the filters and match picker)."""

    def write(self, matches: list[Match], out: Path) -> list[Path]:
        counts = Counter(m.map for m in matches)
        data = {
            "version": 1,
            "maps": {k: {"scale": c.scale, "originX": c.origin_x, "originZ": c.origin_z,
                         "image": {s: f"minimaps/{k}_{s}.jpg" for s in IMAGE_SIZES}, "matches": counts[k]}
                     for k, c in MAPS.items()},
            "days": sorted({m.day for m in matches}),
            "heatGrid": HEAT_GRID,
            "matches": [m.summary() for m in matches],
        }
        dump(out / "index.json", data)
        return [out / "index.json"]


class MatchWriter:
    """matches/{id}.json: every actor's path and events, loaded on demand when a match is opened."""

    def write(self, matches: list[Match], out: Path) -> list[Path]:
        paths = []
        for m in matches:
            p = out / "matches" / f"{m.id}.json"
            actors = [{k: v for k, v in asdict(a).items() if k != "dropped_after_death"} for a in m.actors]
            dump(p, {**m.summary(), "folders": m.folders, "actors": actors})
            paths.append(p)
        return paths


class HeatmapWriter:
    """heatmaps/{map}.json: sparse [cell, count] grids per day and layer, so the app can sum
    any selection of days. Traffic counts position samples (~5 s each), so it reads as dwell time."""

    def write(self, matches: list[Match], out: Path) -> list[Path]:
        grids: dict = defaultdict(lambda: defaultdict(lambda: defaultdict(Counter)))
        for m in matches:
            g = grids[m.map][m.day]
            for a in m.actors:
                if a.path:
                    _, u, v = np.array(a.path).T
                    g[f"traffic_{a.kind}"].update(uv_to_cell(u, v, HEAT_GRID).tolist())
                for t, u, v, kind in a.events:
                    layer = _LAYER_OF_KIND.get(kind) if a.kind == "human" else None
                    if layer:
                        g[layer][int(uv_to_cell(u, v, HEAT_GRID))] += 1
        paths = []
        for map_id in MAPS:
            days = grids.get(map_id, {})
            data = {"map": map_id, "grid": HEAT_GRID, "layers": list(HEAT_LAYERS),
                    "days": {day: {layer: sorted([c, n] for c, n in days[day][layer].items())
                                   for layer in HEAT_LAYERS} for day in sorted(days)}}
            p = out / "heatmaps" / f"{map_id}.json"
            dump(p, data)
            paths.append(p)
        return paths


class MinimapWriter:
    """Square web copies of each minimap (sources are 4320, 2160x2158 and 9000 px). Never upscales.
    GrandRift's 2 px non-squareness is squeezed out (0.1%), since the world area is square."""

    def __init__(self, source_dir: Path = MINIMAP_DIR, quality: int = 82) -> None:
        self.source_dir, self.quality = source_dir, quality

    def write(self, matches: list[Match], out: Path) -> list[Path]:
        paths = []
        for map_id, cfg in MAPS.items():
            with Image.open(self.source_dir / cfg.image) as img:
                img = img.convert("RGB")
                for label, target in IMAGE_SIZES.items():
                    side = min(target, max(img.size))
                    p = out / "minimaps" / f"{map_id}_{label}.jpg"
                    p.parent.mkdir(parents=True, exist_ok=True)
                    img.resize((side, side), Image.Resampling.LANCZOS).save(p, "JPEG", quality=self.quality, optimize=True, progressive=True)
                    paths.append(p)
        return paths
