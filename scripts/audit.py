"""Phase 1 data audit for the LILA BLACK telemetry.

Loads every file in data/raw/player_data, checks each trap listed in CLAUDE.md section 5,
compares the numbers with LILA's README, and writes docs/DATA_AUDIT_RAW.md.

Run:  python scripts/audit.py
"""
from __future__ import annotations

import re
import struct
from pathlib import Path

import numpy as np
import pandas as pd
import pyarrow.parquet as pq

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw" / "player_data"
OUT = ROOT / "docs" / "DATA_AUDIT_RAW.md"

MAPS = {  # from LILA README
    "AmbroseValley": {"scale": 900, "ox": -370, "oz": -473},
    "GrandRift": {"scale": 581, "ox": -290, "oz": -290},
    "Lockdown": {"scale": 1000, "ox": -500, "oz": -500},
}
UUID_RE = re.compile(r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$")
lines: list[str] = []


def out(s: str = "") -> None:
    print(s)
    lines.append(s)


def table(df: pd.DataFrame | pd.Series) -> None:
    if isinstance(df, pd.Series):
        df = df.to_frame()
    out(df.to_markdown())
    out()


def image_size(p: Path) -> tuple[int, int]:
    b = p.read_bytes()
    if b[:8] == b"\x89PNG\r\n\x1a\n":
        return struct.unpack(">II", b[16:24])
    i = 2  # JPEG: walk segments to the SOF marker
    while i < len(b):
        marker, length = b[i + 1], struct.unpack(">H", b[i + 2 : i + 4])[0]
        if marker in (0xC0, 0xC1, 0xC2):
            h, w = struct.unpack(">HH", b[i + 5 : i + 9])
            return w, h
        i += 2 + length
    raise ValueError(p)


def load() -> tuple[pd.DataFrame, list, list]:
    frames, bad, empty = [], [], []
    for day in sorted(p for p in RAW.iterdir() if p.is_dir() and p.name.startswith("February")):
        for f in sorted(day.iterdir()):
            try:
                t = pq.read_table(f)
            except Exception as e:  # noqa: BLE001
                bad.append((day.name, f.name, str(e)[:100]))
                continue
            if t.num_rows == 0:
                empty.append((day.name, f.name))
                continue
            d = t.to_pandas()
            d["day"] = day.name
            d["file"] = f.name
            d["row_in_file"] = np.arange(len(d))
            frames.append(d)
    return pd.concat(frames, ignore_index=True), bad, empty


def main() -> None:
    out("# Data audit (raw output of scripts/audit.py)\n")
    df, bad, empty = load()
    files = len(df[["day", "file"]].drop_duplicates())  # a file is (folder, name): one name appears in two folders
    split = df.groupby("file").day.nunique()

    out("## 1. Files and schema")
    out(f"- Files read OK: **{files}**, unreadable: **{len(bad)}**, empty: **{len(empty)}** (README: 1,243)")
    for b in bad[:10]:
        out(f"  - unreadable: {b}")
    out(f"- Unique file names: **{df.file.nunique()}**. Names present in more than one day folder "
        f"(one player's file split at midnight): {sorted(split[split > 1].index)}")
    out(f"- Total rows: **{len(df):,}** (README: ~89,000)")
    sample = pq.read_table(next(p for p in (RAW / "February_10").iterdir())).schema
    out("- Parquet schema of a sample file:\n```\n" + str(sample) + "\n```")
    out("- Files per day:")
    table(df.groupby("day").file.nunique().rename("files"))

    out("## 2. Event column encoding")
    types = df.event.map(lambda v: type(v).__name__).value_counts()
    out(f"- Python types in `event`: {types.to_dict()}")
    df["ev"] = df.event.map(lambda v: v.decode("utf-8") if isinstance(v, (bytes, bytearray)) else str(v))
    table(df.ev.value_counts().rename("rows"))
    out(f"- Position + BotPosition share: **{df.ev.isin(['Position','BotPosition']).mean():.1%}**\n")

    out("## 3. Identity: filename vs columns, humans vs bots")
    stem = df.file.str.removesuffix(".nakama-0")
    df["f_user"] = stem.str.split("_", n=1).str[0]
    df["f_match"] = stem.str.split("_", n=1).str[1]
    df["match"] = df.match_id.str.removesuffix(".nakama-0")
    out(f"- match_id values ending in `.nakama-0`: {df.match_id.str.endswith('.nakama-0').mean():.1%}")
    out(f"- filename user == user_id column: {(df.f_user == df.user_id).mean():.2%}")
    out(f"- filename match == match_id minus suffix: {(df.f_match == df.match).mean():.2%}")
    df["is_uuid"] = df.user_id.str.fullmatch(UUID_RE.pattern)
    df["is_numeric"] = df.user_id.str.fullmatch(r"\d+")
    out(f"- user_id neither UUID nor numeric: {int((~df.is_uuid & ~df.is_numeric).sum())} rows")
    df["is_bot"] = df.is_numeric
    out(f"- Unique humans: **{df[~df.is_bot].user_id.nunique()}**, unique bot ids: **{df[df.is_bot].user_id.nunique()}** (README: 339 unique players)")
    out(f"- Unique user_id overall: {df.user_id.nunique()}")
    out(f"- Unique matches: **{df.match.nunique()}** (README: 796)")
    out("- Events by actor type (checks README claim that bots only emit Bot* events):")
    table(pd.crosstab(df.ev, df.is_bot.map({True: "bot file", False: "human file"})))

    out("## 4. Matches: maps, days, composition")
    per_match = df.groupby("match").agg(
        maps=("map_id", "nunique"), map_name=("map_id", "first"), days=("day", "nunique"),
        day=("day", "min"), files=("file", "nunique"),
        humans=("user_id", lambda s: s[~s.str.fullmatch(r"\d+")].nunique()),
        bots=("user_id", lambda s: s[s.str.fullmatch(r"\d+")].nunique()),
    )
    out(f"- Matches with >1 map_id: {int((per_match.maps > 1).sum())}")
    out(f"- Matches spanning >1 day folder: {int((per_match.days > 1).sum())}")
    out(f"- Bot-only matches: {int((per_match.humans == 0).sum())}, human-only matches: {int((per_match.bots == 0).sum())}")
    out("- Matches per map and day:")
    table(pd.crosstab(per_match.map_name, per_match.day, margins=True))
    out("- Files (players) per match:")
    table(per_match[["files", "humans", "bots"]].describe().round(2))
    out("- Distribution of humans per match:")
    table(per_match.humans.value_counts().sort_index().rename("matches"))
    out(f"- Max files in one match: {per_match.files.max()}")
    out(f"- Matches with exactly one file (no bot telemetry at all): {int((per_match.files == 1).sum())}")
    out(f"- Matches per human user_id: {df[~df.is_bot].groupby('user_id').match.nunique().describe().round(1).to_dict()}")

    out("### 4b. Bot detection: id format vs event signature")
    sig = df.groupby("file").agg(numeric=("is_numeric", "first"), uid=("user_id", "first"), match=("match", "first"),
                                 human_ev=("ev", lambda s: s.isin(["Position", "Loot", "KilledByStorm"]).any()),
                                 bot_ev=("ev", lambda s: (s == "BotPosition").any()))
    odd = sig[sig.numeric & sig.human_ev]
    out(f"- Files with a numeric id but human events (Position/Loot): **{len(odd)}**, ids {sorted(odd.uid.unique())}")
    out(f"- Files with a UUID but BotPosition: {int((~sig.numeric & sig.bot_ev).sum())}; files with both Position and BotPosition: {int((sig.human_ev & sig.bot_ev).sum())}")
    others = sig[sig.match.isin(odd.match) & ~sig.index.isin(odd.index)]
    out(f"- Other files in those {odd.match.nunique()} matches: {len(others)}, all BotPosition-only: {bool(others.bot_ev.all() and not others.human_ev.any())}")
    out(f"- Those numeric ids also appear as BotPosition files elsewhere: {sorted(sig[sig.uid.isin(odd.uid) & sig.bot_ev].uid.unique())}")
    out("- Event sets seen per bot-id file:")
    table(df[df.is_bot].groupby("file").ev.agg(lambda s: ", ".join(sorted(set(s)))).value_counts().rename("files"))

    out("## 5. Timestamps")
    raw_ms = df.ts.astype("datetime64[ms]").astype("int64")
    df["ts_raw"] = raw_ms
    out(f"- ts dtype: {df.ts.dtype}; raw integer range: {raw_ms.min():,} to {raw_ms.max():,}")
    out(f"- As ms since epoch: {pd.to_datetime(raw_ms.min(), unit='ms')} to {pd.to_datetime(raw_ms.max(), unit='ms')}")
    out(f"- Same integers read as *seconds* since epoch: {pd.to_datetime(raw_ms.min(), unit='s')} to {pd.to_datetime(raw_ms.max(), unit='s')}")
    day_map = df.groupby("day").ts_raw.agg(["min", "max"])
    day_map["as_seconds_min"] = pd.to_datetime(day_map["min"], unit="s").astype(str)
    day_map["as_seconds_max"] = pd.to_datetime(day_map["max"], unit="s").astype(str)
    out("- Per day folder, raw ts read as seconds (does it land on that calendar day?):")
    table(day_map[["as_seconds_min", "as_seconds_max"]])
    span = df.groupby("match").ts_raw.agg(lambda s: s.max() - s.min())
    out("- Match span (max ts - min ts, raw units):")
    table(span.describe(percentiles=[.05, .25, .5, .75, .95]).round(1))
    fspan = df.groupby("file").ts_raw.agg(lambda s: s.max() - s.min())
    out("- Per-file span (one player's journey), raw units:")
    table(fspan.describe(percentiles=[.05, .25, .5, .75, .95]).round(1))
    pos = df[df.ev.isin(["Position", "BotPosition"])].sort_values(["file", "ts_raw"])
    gaps = pos.groupby("file").ts_raw.diff().dropna()
    out("- Gap between consecutive position samples in one file (raw units):")
    table(gaps.describe(percentiles=[.05, .25, .5, .75, .95, .99]).round(1))
    out(f"- Share of zero gaps (identical ts): {(gaps == 0).mean():.1%}")
    out(f"- Distinct fractional parts (raw % 1000) sample: {sorted((raw_ms % 1000).unique())[:15]}")
    out(f"- Share of rows where raw % 1000 == 0: {(raw_ms % 1000 == 0).mean():.1%}")
    order = df.groupby("file").ts_raw.apply(lambda s: bool((s.diff().dropna() < 0).any()))
    out(f"- Files whose rows are not in ts order as stored: {int(order.sum())} of {files}")
    start = df.groupby(["match", "file"]).ts_raw.min().groupby("match").agg(lambda s: s.max() - s.min())
    out("- Within a match, spread of players' first timestamps (raw units). Small = shared clock:")
    table(start.describe(percentiles=[.5, .9, .99]).round(1))
    dup = df.duplicated(["file", "ts_raw", "ev", "x", "z"]).sum()
    out(f"- Exact duplicate rows (file, ts, event, x, z): {int(dup)}; rows in duplicate groups by event: "
        f"{df[df.duplicated(['file','ts_raw','ev','x','z'], keep=False)].ev.value_counts().to_dict()}")
    multi = df.groupby("match").day.nunique()
    for m in multi[multi > 1].index:
        out(f"- Match {m} spans day folders: {df[df.match == m].groupby('day').size().to_dict()}")

    out("## 6. Coordinates")
    for m, c in MAPS.items():
        d = df[df.map_id == m]
        u = (d.x - c["ox"]) / c["scale"]
        v = (d.z - c["oz"]) / c["scale"]
        outside = ((u < 0) | (u > 1) | (v < 0) | (v > 1))
        out(f"- **{m}**: rows {len(d):,}; u range [{u.min():.3f}, {u.max():.3f}], v range [{v.min():.3f}, {v.max():.3f}]; "
            f"outside [0,1]: {outside.mean():.3%} ({int(outside.sum())} rows); y (elevation) range [{d.y.min():.1f}, {d.y.max():.1f}]")
    unknown = set(df.map_id.unique()) - set(MAPS)
    out(f"- map_id values not in config: {unknown or 'none'}")
    out(f"- NaN in x/y/z: {int(df[['x','y','z']].isna().sum().sum())}")
    zero = ((df.x == 0) & (df.z == 0)).sum()
    out(f"- Rows at exactly (0,0): {int(zero)}")
    out("- README worked example: AmbroseValley x=-301.45 z=-355.55 → "
        f"px=({(-301.45+370)/900*1024:.1f}, {(1-(-355.55+473)/900)*1024:.1f})")
    out("- Minimap image sizes on disk (README says 1024x1024):")
    for p in sorted((RAW / "minimaps").iterdir()):
        w, h = image_size(p)
        out(f"  - {p.name}: {w} x {h}, {p.stat().st_size/1e6:.1f} MB")
    out()

    out("## 7. Combat, deaths, journeys")
    death_ev = ["Killed", "BotKilled", "KilledByStorm"]
    per_file = df.groupby("file").agg(
        rows=("ev", "size"), is_bot=("is_bot", "first"),
        deaths=("ev", lambda s: s.isin(death_ev).sum()),
        last_ev=("ev", "last"))
    out(f"- Files with exactly 1 row: {int((per_file.rows == 1).sum())}; with <5 rows: {int((per_file.rows < 5).sum())}")
    out("- Rows per file:")
    table(per_file.rows.describe(percentiles=[.05, .5, .95]).round(1))
    out("- Death events per human file (0 = survived/extracted or quit?):")
    table(per_file[~per_file.is_bot].deaths.value_counts().sort_index().rename("files"))
    # events after death
    srt = df.sort_values(["file", "ts_raw", "row_in_file"])
    srt["dead_before"] = srt.groupby("file").ev.transform(lambda s: s.isin(death_ev).cumsum().shift(fill_value=0))
    after = srt[(srt.dead_before > 0)]
    out(f"- Rows logged after the player's first death event: {len(after)} (in {after.file.nunique()} files); events: {after.ev.value_counts().to_dict()}")
    hum = per_file[~per_file.is_bot]
    out(f"- Human files ending with no death event: {int((hum.deaths == 0).sum())} of {len(hum)} ({(hum.deaths == 0).mean():.1%})")
    # kill pairing per match
    km = df[df.ev.isin(["Kill", "Killed"])].groupby(["match", "ev"]).size().unstack(fill_value=0)
    if len(km):
        out(f"- Matches with any PvP event: {len(km)}; total Kill {int(km.get('Kill', 0).sum())} vs Killed {int(km.get('Killed', 0).sum())}; "
            f"matches where counts differ: {int((km.get('Kill', 0) != km.get('Killed', 0)).sum())}")
    k = df[df.ev == "Kill"][["match", "ts_raw", "x", "z", "user_id"]]
    v = df[df.ev == "Killed"][["match", "ts_raw", "x", "z", "user_id"]]
    pairs = k.merge(v, on="match", suffixes=("_k", "_v"))
    pairs = pairs[pairs.user_id_k != pairs.user_id_v]
    if len(pairs):
        pairs["dt"] = (pairs.ts_raw_k - pairs.ts_raw_v).abs()
        pairs["dist"] = np.hypot(pairs.x_k - pairs.x_v, pairs.z_k - pairs.z_v)
        best = pairs.sort_values("dt").groupby(["match", "ts_raw_k", "user_id_k"]).head(1)
        out("- For each Kill, nearest Killed in same match (dt raw units, world distance):")
        table(best[["dt", "dist"]].describe(percentiles=[.5, .9]).round(2))
    bk = df[df.ev == "BotKill"]
    out(f"- BotKill rows: {len(bk)}, in human files: {int((~bk.is_bot).sum())}; BotKilled rows: {int((df.ev=='BotKilled').sum())}")
    pvp = df[df.ev.isin(["Kill", "Killed"])]
    out("- Every Kill / Killed row (PvP):")
    table(pvp[["match", "user_id", "ev", "ts_raw", "x", "z", "map_id"]].sort_values("ts_raw").reset_index(drop=True))
    bkf = df[df.is_bot].groupby("file").ev.agg(lambda s: int((s == "BotKilled").sum()))
    out(f"- BotKilled count per bot-id file: {bkf.value_counts().to_dict()}")
    hk = df[(~df.is_bot) & (df.ev == "BotKill")][["match", "ts_raw"]]
    bd = df[df.is_bot & (df.ev == "BotKilled")][["match", "ts_raw", "file"]]
    j = bd.merge(hk, on="match", suffixes=("", "_h"))
    if len(j):
        j["dt"] = (j.ts_raw - j.ts_raw_h).abs()
        best = j.groupby(["file", "ts_raw"]).dt.min()
        out(f"- Bot deaths (BotKilled in a bot file) with a human BotKill in the same match: {len(best)} of {len(bd)}; "
            f"share within 1 raw unit of a human BotKill: {(best <= 1).mean():.1%}")
    last = srt.groupby("file").ev.last()[~per_file.is_bot]
    out(f"- Last event of each human file: {last.value_counts().to_dict()}")
    death_t = srt[srt.ev.isin(death_ev)].groupby("file").ts_raw.min()
    out(f"- Gap between first death and rows logged after it (raw units): {(after.ts_raw - after.file.map(death_t)).describe().round(1).to_dict()}")
    t0 = df.groupby("match").ts_raw.min().rename("t0")
    storm = df[df.ev == "KilledByStorm"]
    out(f"- KilledByStorm time into match (raw units): {(storm.ts_raw - storm.match.map(t0)).describe().round(0).to_dict()}")
    out(f"- KilledByStorm rows: {len(storm)}; per map: {storm.map_id.value_counts().to_dict()}")
    loot = df[df.ev == "Loot"]
    out(f"- Loot rows: {len(loot)}; in bot files: {int(loot.is_bot.sum())}")
    out("- Event counts per map:")
    table(pd.crosstab(df.ev, df.map_id))

    OUT.write_text("\n".join(lines), encoding="utf-8")
    print(f"\nWrote {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
