"""Extract real sample data for the Phase 2 design mock (docs/mock/sample.js).

Picks the AmbroseValley match with the most tracked actors, normalises time to
seconds from match start, maps x/z to UV (0-1), and builds coarse heatmap grids
for the whole map. Applies the Phase 1 assumptions (see docs/DATA_AUDIT.md).

Run:  python scripts/mock_sample.py
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np
import pandas as pd

from audit import MAPS, load

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "docs" / "mock" / "sample.js"
MAP = "AmbroseValley"
GRID = 48
DEATHS = {"Killed", "BotKilled", "KilledByStorm"}


def main() -> None:
    df, _, _ = load()
    df["ev"] = df.event.map(lambda v: v.decode() if isinstance(v, bytes) else str(v))
    df["t_raw"] = df.ts.astype("datetime64[ms]").astype("int64")  # epoch seconds (DATA_AUDIT #1)
    df["match"] = df.match_id.str.removesuffix(".nakama-0")
    c = MAPS[MAP]
    df = df[df.map_id == MAP].copy()
    df["u"] = (df.x - c["ox"]) / c["scale"]
    df["v"] = 1 - (df.z - c["oz"]) / c["scale"]  # flip: image origin is top-left
    sig = df.groupby("file").ev.agg(lambda s: "bot" if (s == "BotPosition").any() else "human")
    df["actor"] = df.file.map(sig)

    per = df.groupby("match").agg(files=("file", "nunique"), start=("t_raw", "min"), end=("t_raw", "max"))
    mid = per.sort_values(["files", "end"], ascending=False).index[0]
    m = df[df.match == mid].sort_values(["t_raw", "row_in_file"])
    t0 = int(m.t_raw.min())

    actors = []
    for f, g in m.groupby("file"):
        death = g[g.ev.isin(DEATHS)].t_raw.min()
        if pd.notna(death):
            g = g[g.t_raw <= death]  # journey ends at first death
        pos = g[g.ev.isin(["Position", "BotPosition"])]
        actors.append({
            "id": g.user_id.iloc[0], "kind": sig[f],
            "path": [[int(t - t0), round(u, 4), round(v, 4)] for t, u, v in zip(pos.t_raw, pos.u, pos.v)],
            "events": [[int(t - t0), round(u, 4), round(v, 4), e] for t, u, v, e in
                       zip(g.t_raw, g.u, g.v, g.ev) if e not in ("Position", "BotPosition")],
        })

    def grid(mask: pd.Series) -> list[list[int]]:
        d = df[mask]
        h, _, _ = np.histogram2d(d.v.clip(0, .999), d.u.clip(0, .999), bins=GRID, range=[[0, 1], [0, 1]])
        return h.astype(int).tolist()

    matches = []
    for mm, g in df.groupby("match"):
        matches.append({
            "id": mm[:8], "dur": int(g.t_raw.max() - g.t_raw.min()),
            "humans": int(g[g.actor == "human"].file.nunique()), "bots": int(g[g.actor == "bot"].file.nunique()),
            "kills": int(((g.ev == "BotKill") & (g.actor == "human")).sum()),
            "deaths": int((g.ev.isin(DEATHS) & (g.actor == "human")).sum()),
            "storm": int((g.ev == "KilledByStorm").sum()), "loot": int((g.ev == "Loot").sum()),
            "day": pd.to_datetime(g.t_raw.min(), unit="s").strftime("%b %d"),
        })
    matches.sort(key=lambda r: (r["id"] != mid[:8], -r["bots"], -r["kills"]))

    data = {
        "map": MAP, "matchId": mid, "duration": int(m.t_raw.max() - t0),
        "date": pd.to_datetime(t0, unit="s").strftime("%a %d %b %Y, %H:%M UTC"),
        "actors": actors, "matches": matches[:40], "matchCount": len(matches),
        "heat": {"traffic": grid(df.ev.isin(["Position", "BotPosition"])),
                 "kills": grid((df.ev == "BotKill") & (df.actor == "human")),   # bots killed by humans
                 "deaths": grid(df.ev.isin(["BotKilled", "Killed"]) & (df.actor == "human")),  # humans killed
                 "storm": grid(df.ev == "KilledByStorm")},
    }
    OUT.write_text("window.SAMPLE = " + json.dumps(data, separators=(",", ":")) + ";\n", encoding="utf-8")
    print(f"match {mid}: {len(actors)} actors, {data['duration']} s; wrote {OUT.relative_to(ROOT)} ({OUT.stat().st_size // 1024} KB)")


if __name__ == "__main__":
    main()
