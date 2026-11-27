"""Build every artifact the web app needs from the raw telemetry.

    python -m pipeline.build            # writes data/processed/, then copies it into web/public/
    python -m pipeline.build --no-images  # skip the slow minimap resize
"""
from __future__ import annotations

import argparse
import shutil
from collections import defaultdict
from dataclasses import dataclass, field
from pathlib import Path

from .config import PROCESSED_DIR, ROOT, WEB_PUBLIC
from .load import ParquetDirSource, RawFile, TelemetrySource
from .transform import Match, build_match, file_name_agrees, match_key, merge_split_files, prepare
from .writers import ArtifactWriter, HeatmapWriter, IndexWriter, MatchWriter, MinimapWriter


@dataclass
class BuildReport:
    files: int = 0
    rows: int = 0
    matches: int = 0
    name_mismatches: list[str] = field(default_factory=list)
    multi_folder_matches: list[str] = field(default_factory=list)
    dropped_after_death: int = 0
    outputs: list[Path] = field(default_factory=list)


def collect(source: TelemetrySource, report: BuildReport) -> list[Match]:
    """Group files by match_id and build each match (deterministic order)."""
    by_match: dict[str, list[tuple[RawFile, object]]] = defaultdict(list)
    for f in source.iter_files():
        frame = prepare(f)
        report.files += 1
        report.rows += len(frame)
        if not file_name_agrees(f, frame):
            report.name_mismatches.append(f.name)
        by_match[match_key(frame)].append((f, frame))
    matches = [build_match(mid, merge_split_files(files)) for mid, files in sorted(by_match.items())]
    report.matches = len(matches)
    report.multi_folder_matches = [m.id for m in matches if len(m.folders) > 1]
    report.dropped_after_death = sum(a.dropped_after_death for m in matches for a in m.actors)
    return sorted(matches, key=lambda m: (m.start, m.id))


def run(source: TelemetrySource, out: Path, writers: list[ArtifactWriter]) -> BuildReport:
    report = BuildReport()
    matches = collect(source, report)
    for w in writers:
        report.outputs += w.write(matches, out)
    return report


def size_table(out: Path) -> str:
    groups: dict[str, list[int]] = defaultdict(list)
    for p in out.rglob("*"):
        if p.is_file():
            key = p.relative_to(out).parts[0]
            groups[key].append(p.stat().st_size)
    rows = ["| Artifact | Files | Total | Largest |", "|---|---|---|---|"]
    for k in sorted(groups):
        s = groups[k]
        rows.append(f"| {k} | {len(s)} | {sum(s) / 1024:,.0f} KB | {max(s) / 1024:,.0f} KB |")
    return "\n".join(rows)


def sync_to_web(out: Path) -> None:
    """web/public/data is a copy of data/processed (minimaps go to web/public/minimaps)."""
    for name, dest in (("minimaps", WEB_PUBLIC / "minimaps"),):
        if (out / name).exists():
            shutil.rmtree(dest, ignore_errors=True)
            shutil.copytree(out / name, dest)
    data_dest = WEB_PUBLIC / "data"
    shutil.rmtree(data_dest, ignore_errors=True)
    shutil.copytree(out, data_dest, ignore=shutil.ignore_patterns("minimaps"))


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--no-images", action="store_true", help="skip resizing the minimaps")
    args = ap.parse_args()

    source = ParquetDirSource()
    writers: list[ArtifactWriter] = [IndexWriter(), MatchWriter(), HeatmapWriter()]
    if not args.no_images:
        writers.append(MinimapWriter())
    for sub in ("matches", "heatmaps"):
        shutil.rmtree(PROCESSED_DIR / sub, ignore_errors=True)  # no stale match files
    report = run(source, PROCESSED_DIR, writers)
    sync_to_web(PROCESSED_DIR)

    print(f"files {report.files} · rows {report.rows:,} · matches {report.matches}")
    print(f"skipped {len(source.skipped)} · name mismatches {len(report.name_mismatches)} · "
          f"multi-folder matches {report.multi_folder_matches} · rows dropped after death {report.dropped_after_death}")
    print(size_table(PROCESSED_DIR))
    print(f"wrote {PROCESSED_DIR.relative_to(ROOT)} and copied it into {WEB_PUBLIC.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
