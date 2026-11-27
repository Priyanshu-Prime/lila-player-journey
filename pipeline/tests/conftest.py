"""Shared builders: tiny in-memory telemetry that looks exactly like LILA's parquet files."""
from __future__ import annotations

import pandas as pd
import pytest

from pipeline.load import RawFile

HUMAN = "0019c582-574d-4a53-9f77-554519b75b4c"
MATCH = "1298e3e2-2776-4038-ba9b-72808b041561"


def make_file(user: str, rows: list[tuple[int, str, float, float]], *, match: str = MATCH,
              map_id: str = "AmbroseValley", day: str = "February_10") -> RawFile:
    """rows: (epoch_seconds, event, x, z). ts is stored the way LILA stores it: seconds under a ms type."""
    frame = pd.DataFrame({
        "user_id": user, "match_id": f"{match}.nakama-0", "map_id": map_id,
        "x": [r[2] for r in rows], "y": 120.0, "z": [r[3] for r in rows],
        "ts": pd.to_datetime([r[0] for r in rows], unit="ms"),
        "event": [r[1].encode() for r in rows],
    })
    return RawFile(day, f"{user}_{match}.nakama-0", frame)


class FakeSource:
    def __init__(self, files: list[RawFile]) -> None:
        self.files = files

    def iter_files(self):
        yield from self.files


@pytest.fixture
def fake_source():
    return FakeSource
