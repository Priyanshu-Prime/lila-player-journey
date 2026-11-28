"""Mine the numbers behind INSIGHTS.md. Every figure in that doc comes from this script.

Reuses the tested pipeline (same decoding, bot detection, time normalisation and cut-at-death), so the
numbers match what the app shows. Writes docs/INSIGHTS_RAW.md.

Run (from the repo root, venv active):  python scripts/insights.py
"""
from __future__ import annotations

import sys
from collections import Counter
from math import comb
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from pipeline.build import BuildReport, collect  # noqa: E402
from pipeline.config import MAPS  # noqa: E402
from pipeline.load import ParquetDirSource  # noqa: E402
from pipeline.transform import Actor, Match  # noqa: E402

OUT = ROOT / "docs" / "INSIGHTS_RAW.md"
LATE = 600                 # seconds: "still in the match at 10:00"
KILL_ZONE = ("AmbroseValley", (0.25, 0.50, 0.375, 0.5625))  # u0, v0, u1, v1: two 1/16-map cells, found by the grid scan below
GRID = 16                  # scan grid for hotspots (AmbroseValley: 56 world units per cell)
QUIET = 0.10               # a cell is "quiet" if fewer than 10% of the map's humans ever enter it
SWEEP = (0.05, 0.10, 0.20)  # thresholds reported, so the headline isn't tied to one cut-off
EXIT_MERGE = 0.02          # survivor end points within this UV distance are one location
EXIT_MIN, EXIT_SHARE = 3, 0.05  # an exit needs at least 3 survivors and 5% of the map's survivors


def humans(ms: list[Match], mp: str) -> list[Actor]:
    return [a for m in ms if m.map == mp for a in m.actors if a.kind == "human"]


def events(hs: list[Actor], kind: str) -> list[list]:
    return [e for a in hs for e in a.events if e[3] == kind]


def binom_tail(k: int, n: int, p: float) -> float:
    """P(X >= k) for X ~ Binomial(n, p)."""
    return sum(comb(n, i) * p**i * (1 - p) ** (n - i) for i in range(k, n + 1))


def fisher_greater(a: int, b: int, c: int, d: int) -> float:
    """One-sided Fisher exact p for the table [[a, b], [c, d]]: is a/(a+b) larger than c/(c+d)?"""
    n, r1, c1 = a + b + c + d, a + b, a + c
    return sum(comb(c1, x) * comb(n - c1, r1 - x) for x in range(a, min(r1, c1) + 1)) / comb(n, r1)


# ---------- 1. Storm pacing ----------

def storm(ms: list[Match]) -> list[str]:
    out = ["## 1. Late-game storm deaths by map", "",
           f"Humans still in the match at {LATE} s, and how their match ended.", "",
           "| Map | Humans | Storm deaths (all) | Still in at 10:00 | ...died to storm | ...died to bot | ...survived | Storm share |",
           "|---|---|---|---|---|---|---|---|"]
    late: dict[str, tuple[int, int]] = {}
    for mp in MAPS:
        hs = humans(ms, mp)
        alive = [a for a in hs if a.end_t >= LATE]
        s = sum(a.outcome == "died_storm" for a in alive)
        b = sum(a.outcome == "died_bot" for a in alive)
        v = sum(a.outcome == "survived" for a in alive)
        total_storm = sum(a.outcome == "died_storm" for a in hs)
        late[mp] = (s, len(alive))
        out.append(f"| {mp} | {len(hs)} | {total_storm} ({total_storm / len(hs):.1%}) | {len(alive)} | {s} | {b} | {v} ({v / len(alive):.0%}) | {s / len(alive):.1%} |")
    (s1, n1), (s2, n2) = late["Lockdown"], late["AmbroseValley"]
    out += ["", f"Lockdown / AmbroseValley late storm share: {(s1 / n1) / (s2 / n2):.2f}x. "
            f"One-sided Fisher exact test: p = {fisher_greater(s1, n1 - s1, s2, n2 - s2):.4f}", ""]

    for mp in MAPS:
        times = sorted(int(e[0]) for e in events(humans(ms, mp), "storm"))
        out.append(f"- {mp} storm death times: {times[0]} to {times[-1]} s (median {int(np.median(times))})")

    def day_late(mp: str, d: str) -> tuple[int, int]:
        al = [a for m in ms if m.map == mp and m.day == d for a in m.actors if a.kind == "human" and a.end_t >= LATE]
        return sum(a.outcome == "died_storm" for a in al), len(al)

    out += ["", "Per day, late storm deaths / humans still in at 10:00:", "",
            "| Day | Lockdown | AmbroseValley | Lockdown share higher? |", "|---|---|---|---|"]
    for d in sorted({m.day for m in ms}):
        (a, n), (b, k) = day_late("Lockdown", d), day_late("AmbroseValley", d)
        out.append(f"| {d} | {a}/{n} ({a / n:.0%}) | {b}/{k} ({b / k:.0%}) | {'yes' if a / n > b / k else 'no'} |")
    return out + [""]


# ---------- 2. Kill zone ----------

def pair_scan(ms: list[Match], mp: str) -> tuple[int, float, tuple]:
    """Test every pair of side-by-side cells (the shape of the zone) the same way; return (pairs, best p, best pair)."""
    hs = humans(ms, mp)
    time, deaths = Counter(), Counter()
    for a in hs:
        for _, u, v in a.path:
            time[cell(u, v)] += 1
    for e in events(hs, "killed_by_bot"):
        deaths[cell(e[1], e[2])] += 1
    total_t, total_d = sum(time.values()), sum(deaths.values())
    best: tuple[float, tuple] = (1.0, ())
    pairs = 0
    for (r, c) in sorted(time):
        for nb in ((r, c + 1), (r + 1, c)):
            if nb not in time:
                continue
            pairs += 1
            d = deaths[(r, c)] + deaths[nb]
            p = binom_tail(d, total_d, (time[(r, c)] + time[nb]) / total_t) if d else 1.0
            best = min(best, (p, ((r, c), nb)))
    return pairs, best[0], best[1]


def hotspot_scan(ms: list[Match], mp: str) -> list[str]:
    hs = humans(ms, mp)
    deaths, entrants = Counter(), Counter()
    for a in hs:
        for c in {cell(u, v) for _, u, v in a.path}:
            entrants[c] += 1
    for e in events(hs, "killed_by_bot"):
        deaths[cell(e[1], e[2])] += 1
    out = [f"Top death cells on {mp} ({GRID}x{GRID} grid, row/col from top-left):", "",
           "| Cell | UV centre | Human deaths to bots | Humans who entered | Deaths per 100 entrants |", "|---|---|---|---|---|"]
    for (r, c), n in sorted(deaths.items(), key=lambda kv: (-kv[1], kv[0]))[:6]:
        out.append(f"| ({r},{c}) | ({(c + .5) / GRID:.2f}, {(r + .5) / GRID:.2f}) | {n} | {entrants[(r, c)]} | {100 * n / entrants[(r, c)]:.0f} |")
    return out + [""]


def kill_zone(ms: list[Match]) -> list[str]:
    mp, (u0, v0, u1, v1) = KILL_ZONE
    inz = lambda u, v: u0 <= u <= u1 and v0 <= v <= v1  # noqa: E731
    hs = humans(ms, mp)
    samples = sum(len(a.path) for a in hs)
    inside = sum(inz(u, v) for a in hs for _, u, v in a.path)
    entered = [a for a in hs if any(inz(u, v) for _, u, v in a.path)
               or any(e[3] == "killed_by_bot" and inz(e[1], e[2]) for e in a.events)]
    d_all, k_all = events(hs, "killed_by_bot"), events(hs, "kill_bot")
    d_in = [e for e in d_all if inz(e[1], e[2])]
    k_in = [e for e in k_all if inz(e[1], e[2])]
    time_share = inside / samples
    by_day = Counter(m.day[5:] for m in ms if m.map == mp for a in m.actors if a.kind == "human"
                     for e in a.events if e[3] == "killed_by_bot" and inz(e[1], e[2]))
    n_matches = len({m.id for m in ms if m.map == mp for a in m.actors if a.kind == "human"
                     for e in a.events if e[3] == "killed_by_bot" and inz(e[1], e[2])})
    pairs, best_p, best_pair = pair_scan(ms, mp)
    p_zone = binom_tail(len(d_in), len(d_all), time_share)
    bot_matches = sum(any(a.kind == "bot" for a in m.actors) for m in ms if m.map == mp)
    n_maps = sum(m.map == mp for m in ms)
    kd_out = (len(k_all) - len(k_in)) / (len(d_all) - len(d_in))
    cfg = MAPS[mp]
    wx0, wx1 = cfg.origin_x + u0 * cfg.scale, cfg.origin_x + u1 * cfg.scale
    wz0, wz1 = cfg.origin_z + (1 - v1) * cfg.scale, cfg.origin_z + (1 - v0) * cfg.scale
    return ["## 2. Kill zone", "", *hotspot_scan(ms, mp),
            f"Zone `{u0},{v0},{u1},{v1}` (UV) on {mp} = world x {wx0:.0f} to {wx1:.0f}, z {wz0:.0f} to {wz1:.0f}:", "",
            "| Measure | Zone | Rest of map | Whole map |", "|---|---|---|---|",
            f"| Share of the image square | {(u1 - u0) * (v1 - v0):.1%} | | 100% |",
            f"| Share of human time (position samples) | {time_share:.1%} | {1 - time_share:.1%} | 100% |",
            f"| Human deaths to bots | {len(d_in)} ({len(d_in) / len(d_all):.1%}) | {len(d_all) - len(d_in)} | {len(d_all)} |",
            f"| Bots killed by humans | {len(k_in)} ({len(k_in) / len(k_all):.1%}) | {len(k_all) - len(k_in)} | {len(k_all)} |",
            f"| Bot kills per human death | {len(k_in) / len(d_in):.1f} | {kd_out:.1f} | {len(k_all) / len(d_all):.1f} |",
            f"| Humans who entered (path or death inside) | {len(entered)} of {len(hs)} | | |",
            f"| ...and died there | {len(d_in)} ({len(d_in) / len(entered):.0%}) | | |",
            "",
            f"Deaths vs time spent: {len(d_in) / len(d_all) / time_share:.1f}x over-represented. "
            f"Binomial tail P(X >= {len(d_in)} | n={len(d_all)}, p={time_share:.3f}) = {p_zone:.1e}.",
            f"The zone was picked by scanning, so correct for it: {pairs} side-by-side cell pairs tested the same way; "
            f"the smallest p is {best_p:.1e} at {best_pair}. Bonferroni-corrected p for this zone = {min(1.0, p_zone * pairs):.1e}.",
            f"Spread: deaths come from {n_matches} different matches; by day {dict(sorted(by_day.items()))}.",
            f"Bot telemetry exists in {bot_matches} of {n_maps} {mp} matches, so bot positions can't explain the zone.", ""]


# ---------- 3. Quiet areas ----------

def cell(u: float, v: float) -> tuple[int, int]:
    return min(int(v * GRID), GRID - 1), min(int(u * GRID), GRID - 1)


def cell_stats(ms: list[Match], mp: str) -> tuple[int, Counter, Counter, Counter, Counter]:
    hs = humans(ms, mp)
    time, entries, loot, deaths = Counter(), Counter(), Counter(), Counter()
    for a in hs:
        for _, u, v in a.path:
            time[cell(u, v)] += 1
        for c in {cell(u, v) for _, u, v in a.path}:
            entries[c] += 1
        for e in a.events:
            if e[3] == "loot":
                loot[cell(e[1], e[2])] += 1
            elif e[3] == "killed_by_bot":
                deaths[cell(e[1], e[2])] += 1
    return len(hs), time, entries, loot, deaths


def quiet_areas(ms: list[Match]) -> list[str]:
    out = ["## 3. Quiet areas", "",
           f"{GRID}x{GRID} grid. A cell is walkable if any human ever stood in it, and quiet if fewer than X% of that map's",
           "humans ever entered it. Interior = all 4 neighbours walkable (drops the map fringe).",
           "Rates are per 1,000 position samples (about 83 minutes of play), so long stays don't inflate them.", "",
           "Threshold sweep (quiet cells / walkable, interior quiet / interior):", ""]
    for mp in MAPS:
        n, time, entries, _, _ = cell_stats(ms, mp)
        walk = set(entries)
        interior = {(r, c) for r, c in walk if all(nb in walk for nb in ((r - 1, c), (r + 1, c), (r, c - 1), (r, c + 1)))}
        row = []
        for q in SWEEP:
            quiet = {c for c in walk if entries[c] < q * n}
            row.append(f"{q:.0%}: {len(quiet)}/{len(walk)} ({len(quiet) / len(walk):.0%}), interior {len(quiet & interior)}/{len(interior)} ({len(quiet & interior) / len(interior):.0%})")
        out.append(f"- {mp}: " + "; ".join(row))
    out += ["", f"At {QUIET:.0%}, interior cells only:", "",
            "| Map | Interior quiet cells | Human time in them | Loot per 1k samples, quiet vs rest | Deaths per 1k samples, quiet vs rest |",
            "|---|---|---|---|---|"]
    for mp in MAPS:
        n, time, entries, loot, deaths = cell_stats(ms, mp)
        walk = set(entries)
        interior = {(r, c) for r, c in walk if all(nb in walk for nb in ((r - 1, c), (r + 1, c), (r, c - 1), (r, c + 1)))}
        quiet = {c for c in interior if entries[c] < QUIET * n}
        busy = interior - quiet
        rate = lambda cnt, cells: 1000 * sum(cnt[c] for c in cells) / sum(time[c] for c in cells)  # noqa: E731
        lq, lb, dq, db = rate(loot, quiet), rate(loot, busy), rate(deaths, quiet), rate(deaths, busy)
        out.append(f"| {mp} | {len(quiet)} of {len(interior)} ({len(quiet) / len(interior):.0%}) | "
                   f"{sum(time[c] for c in quiet) / sum(time.values()):.1%} | {lq:.0f} vs {lb:.0f} ({lq / lb:.2f}x) | "
                   f"{dq:.1f} vs {db:.1f} ({dq / db:.2f}x) |")
    return out + [""]


# ---------- Also seen: where survivors leave ----------

def exit_locations(ms: list[Match], mp: str) -> tuple[int, list[list]]:
    """Survivors (no death event; there is no Extract event) grouped by their last position sample."""
    hs = [a for a in humans(ms, mp) if a.outcome == "survived" and a.path]
    ends = Counter((round(a.path[-1][1], 2), round(a.path[-1][2], 2)) for a in hs)
    groups: list[list] = []
    for (u, v), n in sorted(ends.items(), key=lambda kv: (-kv[1], kv[0])):
        for g in groups:
            if abs(g[0] - u) <= EXIT_MERGE and abs(g[1] - v) <= EXIT_MERGE:
                g[2] += n
                break
        else:
            groups.append([u, v, n])
    keep = [g for g in groups if g[2] >= EXIT_MIN and g[2] >= EXIT_SHARE * len(hs)]
    return len(hs), sorted(keep, key=lambda g: (-g[2], g[0]))


def exits(ms: list[Match]) -> list[str]:
    out = ["## Also seen: where survivors leave the map", "",
           f"Last position of each survivor, grouped within {EXIT_MERGE} UV; groups with at least {EXIT_MIN} survivors",
           f"and {EXIT_SHARE:.0%} of the map's survivors. These are very likely extraction points.", ""]
    for mp in MAPS:
        n, groups = exit_locations(ms, mp)
        covered = sum(g[2] for g in groups)
        out.append(f"**{mp}**: {n} survivors, {covered} ({covered / n:.0%}) end at {len(groups)} locations: "
                   + ", ".join(f"({g[0]:.2f}, {g[1]:.2f}) {g[2]}" for g in groups))
    return out + [""]


# ---------- Checked and rejected ----------

def rejected(ms: list[Match]) -> list[str]:
    out = ["## Checked and rejected (kept so nobody re-derives them)", ""]
    for mp in ("AmbroseValley", "Lockdown"):
        hs = humans(ms, mp)
        pts = np.array([g[:2] for g in exit_locations(ms, mp)[1]])
        dist = lambda p: float(np.min(np.hypot(*(pts - p).T)) * MAPS[mp].scale)  # noqa: E731
        storm_d = [dist(np.array(e[1:3])) for e in events(hs, "storm")]
        late_d = [dist(np.array(p[1:])) for a in hs for p in a.path if p[0] >= LATE]
        out.append(f"- {mp}: storm victims die a median {np.median(storm_d):.0f} world units from the nearest likely exit (inferred, see above); "
                   f"any human position after {LATE} s is a median {np.median(late_d):.0f} away.")
    hs = humans(ms, "AmbroseValley")
    loot = np.array([sum(e[3] == "loot" for e in a.events) for a in hs])
    alive = np.array([a.end_t for a in hs])
    out.append(f"- Loot vs survival: loot count and time alive correlate at {np.corrcoef(loot, alive)[0, 1]:.2f} on AmbroseValley, "
               "so 'looters survive more' is mostly 'people who live longer loot more'. Not used.")
    return out + [""]


def main() -> None:
    ms = collect(ParquetDirSource(), BuildReport())
    lines = ["# Insight numbers (generated by `python scripts/insights.py`, do not edit)", "",
             f"{len(ms)} matches, {sum(a.kind == 'human' for m in ms for a in m.actors)} human journeys.", "",
             *storm(ms), *kill_zone(ms), *quiet_areas(ms), *exits(ms), *rejected(ms)]
    OUT.write_text("\n".join(lines), encoding="utf-8")
    print("\n".join(lines))


if __name__ == "__main__":
    main()
