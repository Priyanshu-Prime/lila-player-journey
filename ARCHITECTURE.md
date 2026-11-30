# Architecture

**Recon** is a static web app backed by an offline Python pipeline. The pipeline turns LILA's 1,243 parquet files into
small JSON files once. The browser only draws them, so there is no server or database that can fall over.

## Stack and why

| Part | Choice | Why |
|---|---|---|
| Pipeline | Python 3.9+, pyarrow, pandas, numpy, Pillow, pytest | Parquet is native here. The tricky rules (time units, bot detection, cut at death) live in one tested place. |
| App | Vite, React 18, TypeScript, Zustand, plain CSS on one `tokens.css` | Fast builds and typed data contracts. Zustand slices give narrow selectors; plain CSS kept the approved mock's look exact with no UI kit. |
| Map | Canvas 2D, one canvas, a list of `MapLayer`s | Thousands of points at 60 fps. DOM or SVG would need thousands of nodes; WebGL was not needed at this size. |
| Hosting | Vercel, static files | Free, and nothing runs server-side. |

## Data flow: parquet to screen

```
data/raw/player_data/*/*.nakama-0  ──► pipeline/load.py       read each file, decode event bytes, strip ".nakama-0"
                                       pipeline/transform.py  classify human/bot, ts → seconds from match start, cut at first death,
                                                              world (x, z) → UV, outcome per actor
                                       pipeline/writers.py    one writer per artifact
                                  ──► web/public/data/index.json        all 796 matches with summary stats (161 KB)
                                      web/public/data/matches/<id>.json one per match: paths [t,u,v] + events (avg 2.7 KB)
                                      web/public/data/heatmaps/…        sparse 64×64 grids per map, day and layer (181 KB)
                                      web/public/minimaps/…             square JPEGs at 2048 and 4096 px (3 MB)
browser ──► DataRepository (fetch + cache) ──► Zustand store (filters, playback, view, zone; synced to the URL hash)
        ──► MapCanvas ──► layers: basemap · heatmap · paths · markers · zone ──► CoordinateMapper (UV → screen)
```

The app first loads only `index.json`. A match file is fetched when you open that match, and heat grids load when you switch to Heatmap.
`npm run data` rebuilds everything from `data/raw/` in about 5 s, and gives the same output on every run.

## Coordinate mapping (the tricky part)

1. **Use only `x` and `z`.** `y` is height (100 to 163 on AmbroseValley) and is never plotted.
2. **World to UV, per map** (`pipeline/config.py`, `MapConfig.world_to_uv`): `u = (x − origin_x) / scale` and `v = 1 − (z − origin_z) / scale`.
   - The `1 −` flips the axis once, in the pipeline: world z grows north, but image rows grow downward.
   - Everything after this step works in UV, where (0, 0) is the image's top-left corner and (1, 1) is its bottom-right.
3. **UV to pixels at any size.** LILA's README assumes 1024 px images, but the real ones are 4320², 2160×2158 and 9000². Because UV is
   independent of image size, the pipeline resizes the images freely, and the app multiplies UV by whatever size the map is drawn at.
4. **Pixels to screen, with zoom.** `CoordinateMapper` is the only code that knows about pixels. It fits the map as a square in the stage,
   applies zoom (1× to 8×) around the cursor and pan, and inverts the transform for hover and zone hit-tests. Markers stay the same size
   on screen as you zoom, so clusters separate instead of growing.
5. **How I know it's right.**
   - Unit tests: the README's worked example, AmbroseValley (−301.45, −355.55) → pixel (78, 890), plus every map's origin and far corner.
   - Data: 0 of 72,884 path points fall outside the image.
   - Visual: all paths plotted on all three maps follow roads and go around rocks (`docs/screenshots/mapping_*.jpg`).

## Assumptions where the data was ambiguous (evidence in `docs/DATA_AUDIT.md`)

| Ambiguity | Assumption |
|---|---|
| `ts` is typed as milliseconds | It holds Unix **seconds**. As ms, a median match would last 0.38 s; as seconds, the dates match the folders and 5 s position ticks appear. |
| "Numeric id = bot" | Classify by what the actor logs (`Position` vs `BotPosition`). 17 numeric-id files behave as humans. |
| Rows logged after a death | Each journey ends at its first death; 214 rows logged 0 to 6 s after a death are dropped. |
| No Extract event | "Survived" means the journey ended with no death. |
| `Kill`/`Killed` (3 each) | All 3 are paired with themselves (same file, second and spot), so they're shown as "unpaired kill", not as PvP. |
| Date of a match | The earliest day folder it appears in. One match crosses midnight; four start minutes before midnight. |
| 5 s position sampling | Playback interpolates positions linearly between samples. Events are never interpolated. |
| Mostly one human per match | The HUD always states coverage ("1 human · 0 bots tracked"), so the app never suggests a full lobby. |

## Trade-offs

| Decision | Alternative | Why this way |
|---|---|---|
| Pre-processed JSON | Parquet in the browser (hyparquet, DuckDB-WASM) | 89k rows is small; 161 KB to first paint, no WASM, and the rules aren't re-implemented in TypeScript. Cost: you re-run the pipeline when data changes. |
| Heat grids precomputed per day | Bin raw points in the browser | The date filter sums the chosen days' grids on the client. Cost: 64×64 resolution is fixed (about 14 world units per cell). |
| One file per match | One big file | Opening a match costs about 3 KB. Cost: 796 small files in the repo. |
| Canvas 2D | WebGL (deck.gl) | Fast enough here, and simpler to read and test. Cost: it would need revisiting at 100× the data. |
| No backend | API plus a database | Nothing to host or secure. Cost: there are no saved views beyond the shareable URL. |
| Seams only where needed (`MapLayer`, `DataRepository`, `TelemetrySource`, `MapConfig`) | Interfaces everywhere | Each one has a second implementation or a test fake. Adding the heatmap layer didn't change the renderer. |
