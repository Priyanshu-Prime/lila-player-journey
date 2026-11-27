"""Pure coordinate helpers. No I/O; the single place the mapping maths lives."""
from __future__ import annotations

import numpy as np

from .config import MapConfig


def world_to_uv_arrays(cfg: MapConfig, x: np.ndarray, z: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Vectorised MapConfig.world_to_uv for whole columns."""
    u = (np.asarray(x, dtype=float) - cfg.origin_x) / cfg.scale
    v = 1 - (np.asarray(z, dtype=float) - cfg.origin_z) / cfg.scale
    return u, v


def uv_to_pixel(u: float, v: float, width: float, height: float) -> tuple[float, float]:
    """UV -> pixel on an image of any rendered size (README's 1024 is just one case)."""
    return u * width, v * height


def uv_to_cell(u: np.ndarray, v: np.ndarray, grid: int) -> np.ndarray:
    """UV -> flat heatmap cell index (row-major, row 0 at the top). Edge values clamp inside."""
    col = np.clip((np.asarray(u) * grid).astype(int), 0, grid - 1)
    row = np.clip((np.asarray(v) * grid).astype(int), 0, grid - 1)
    return row * grid + col
