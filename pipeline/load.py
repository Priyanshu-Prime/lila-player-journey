"""Reading telemetry. `build.py` depends on the TelemetrySource protocol, not on the disk,
so tests can feed an in-memory source."""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path
from typing import Iterator, Protocol

import pandas as pd
import pyarrow.parquet as pq

from .config import RAW_DIR

SUFFIX = ".nakama-0"


@dataclass(frozen=True)
class RawFile:
    """One parquet file = one player or bot in one match."""

    day: str          # folder name, e.g. "February_10"
    name: str         # file name, "{user_id}_{match_id}.nakama-0"
    frame: pd.DataFrame


class TelemetrySource(Protocol):
    def iter_files(self) -> Iterator[RawFile]: ...


class ParquetDirSource:
    """Reads LILA's day folders. Corrupt or empty files are skipped and recorded, never fatal."""

    def __init__(self, root: Path = RAW_DIR) -> None:
        self.root = root
        self.skipped: list[tuple[str, str]] = []  # (file, reason)

    def iter_files(self) -> Iterator[RawFile]:
        days = sorted(p for p in self.root.iterdir() if p.is_dir() and p.name.startswith("February"))
        for day in days:
            for f in sorted(day.iterdir()):
                if not f.name.endswith(SUFFIX):
                    continue
                try:
                    frame = pq.read_table(f).to_pandas()
                except Exception as e:  # noqa: BLE001 - one bad file must not stop the build
                    self.skipped.append((f.name, f"unreadable: {str(e)[:80]}"))
                    continue
                if frame.empty:
                    self.skipped.append((f.name, "empty"))
                    continue
                yield RawFile(day.name, f.name, frame)


class EventDecoder:
    """`event` arrives as bytes; some writers may already give str. Both decode to the same name."""

    @staticmethod
    def decode(value: bytes | bytearray | str) -> str:
        if isinstance(value, (bytes, bytearray)):
            return bytes(value).decode("utf-8").strip()
        if isinstance(value, str):
            return value.strip()
        raise TypeError(f"unexpected event value {value!r}")


def strip_suffix(match_id: str) -> str:
    return match_id.removesuffix(SUFFIX)
