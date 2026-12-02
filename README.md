# Recon: a player journey explorer for LILA BLACK

A browser tool for Level Designers that shows how players move, fight, loot and die on LILA BLACK's three maps,
using 5 days of telemetry (Feb 10 to 14, 2026: 796 matches, 89,104 events).

- **Live app:** https://recon-lila.vercel.app/ (no login, works in any modern browser)
- **Walkthrough video:** [Drive Link](https://drive.google.com/file/d/1RyF-tGjzKPedX1rcMZWXANusOIX1g2JE/view?usp=sharing)
- **Docs:** [ARCHITECTURE.md](ARCHITECTURE.md) (how it works, coordinate mapping, trade-offs) · [INSIGHTS.md](INSIGHTS.md) (three findings) ·
  [docs/DATA_AUDIT.md](docs/DATA_AUDIT.md) (where the data differs from its README)

![Recon replaying a match on AmbroseValley](docs/screenshots/app_mid.png)

## What it does

- **Journeys on the right minimap.** World (x, z) is mapped to each map's image. Humans are solid bone-white lines and bots are dashed orange.
- **Event markers** that differ in colour *and* shape: loot ■, bot died ◆, human killed by a bot ✕, storm death ▲. Hover any marker for details.
- **Filters:** map, day, match (sortable by tracked players, length, kills or storm deaths), humans/bots, event types.
- **Playback:** play/pause, 0.5× to 8×, scrubbing, event ticks on the timeline (click one to jump to it), and fading trails.
- **Heatmaps** across all matches on a map and the chosen days: traffic, kills, deaths, storm deaths and loot.
- **Zone Inspector:** drag a rectangle (press `Z`) to see that area's share of time, kills, deaths and loot, for this match and for every match on the map.
- **Shareable links:** the URL holds map, days, match, mode, layer, time and zone. **Copy link** reproduces exactly what you see.
- **Zoom:** pinch, ctrl-scroll or `+`/`-` zoom the map up to 8×, separate from the browser's page zoom.

**Keyboard:** `Space` play/pause · `←`/`→` step 5 s (`Shift` for 30 s) · `Home`/`End` jump to the start or end · `1` to `5` set the speed · `Z` zone tool · `Esc` cancel. On the map, `+`/`-` zoom and `0` fits the map.

## Tech stack

Python 3.9+ (pyarrow, pandas, numpy, Pillow, pytest) for the offline pipeline. Vite, React 18, TypeScript, Zustand, Canvas 2D and plain CSS
for the app. Hosted on Vercel as a static site. There is no backend and no database: see [ARCHITECTURE.md](ARCHITECTURE.md) for why.

## Run it locally (about 2 minutes)

You need Node 18 or newer. The processed data is already in the repo, so Python is only needed to rebuild it.

```
npm run setup      # installs the app's dependencies (in web/)
npm run dev        # starts the app at http://localhost:5173
```

Open the address it prints. The app needs this dev server (or `npm run build` and then `npm --prefix web run preview`); opening `web/index.html` as a file won't work.

### Rebuild the data from LILA's raw files (optional)

Put LILA's zip contents in `data/raw/` (`data/raw/player_data/February_10/…` and `data/raw/minimaps/…`). This folder is gitignored and never committed.

```
python -m venv .venv
.venv/bin/pip install -r requirements.txt     # Windows: .venv\Scripts\pip install -r requirements.txt
# then activate it: source .venv/bin/activate (Windows: .venv\Scripts\activate)
npm run data         # rebuilds web/public/data and web/public/minimaps (about 5 s, same output every run)
npm run test:data    # 31 pipeline tests
npm run insights     # recomputes every number in INSIGHTS.md into docs/INSIGHTS_RAW.md
python scripts/audit.py   # regenerates the data audit
```

### Checks

`npm run check` runs typecheck, lint, the 97 app tests and a production build.

## Environment variables

None. The app is static and reads only its own files.

## Repo layout

```
pipeline/   offline Python: config (map table), load, transform, mapping, writers, build, tests/
scripts/    audit.py, insights.py (analysis, not part of the app)
web/        the app: src/ (components, map layers, state, lib), public/ (data + minimaps it serves)
docs/       DATA_AUDIT, DESIGN, DECISIONS (one line per decision), INSIGHTS_RAW, screenshots
data/raw/   LILA's original files (gitignored)
```

## AI usage

I built this with Claude Code as an engineering partner, and the process is visible in the repo:
- **Briefing:** I gave it a written brief: the assignment, the rubric, the data traps to check, and coding and design rules.
- **Order of work:** the data audit came before any UI, and I approved the design mock before any app code.
- **Decisions:** each one is logged in `docs/DECISIONS.md`.
- **Building:** Claude wrote most of the code. The shared contracts (data types, repository, coordinate mapper, layer interface, store) came first. Then the features were built in parallel, each checked by a separate QA agent.
- **Review:** an independent review pass checked each phase, and it caught real errors in the first draft of INSIGHTS.md.
- **Checking:** I checked the output in the browser at three screen widths.
- **Numbers:** every number in INSIGHTS.md comes from a script that can be re-run.

I've read and can explain every file.
