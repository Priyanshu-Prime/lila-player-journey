# Decisions

One line per non-obvious decision: decision | alternatives | why.

- Treat `ts` as epoch **seconds**, normalised per match | trust README (ms elapsed) | as ms, a median match lasts 0.38 s; as s, dates match folders and matches last 2 to 15 min (DATA_AUDIT #1)
- Map via UV × rendered image size | hard-code 1024 px | real minimaps are 4320 / 2160×2158 / 9000 px; UV is size-independent (DATA_AUDIT #2)
- Human vs bot by event signature, id format as fallback | id format only (README rule) | 17 numeric-id files behave as humans (DATA_AUDIT #3)
- Match date = earliest day folder the match appears in | UTC start date | LILA files 4 matches that start 23:53–23:59 UTC under the next day, so UTC start would invent a "Feb 9"; the earliest folder also settles the one match split across two folders
- Cut journeys at first death | keep post-death rows | 214 rows 0–6 s after death would draw paths moving after death
- Audit tooling: pandas + pyarrow in a script | notebook | re-runnable with one command and diffable in git
- Apply OOP/SOLID only at real seams (MapLayer, DataRepository, TelemetrySource, MapConfig) | classes everywhere / none | gives testable swap points without abstractions nobody uses
- Marker palette bone/orange/mint/red/violet, no blue | sky-blue human paths | every blue/violet pair failed the deutan CVD check (ΔE < 3); all-pairs ΔE now ≥ 10.4
- A bot file's BotKilled and a human file's BotKill both render as "Bot died" | separate categories | they describe the same thing from two sides; separate toggles showed "0 kills" beside visible bot deaths
- Barlow + Barlow Condensed + JetBrains Mono | Inter | broadcast-HUD feel suited to a replay tool; avoids the default look
- Zoom by transforming the view (constant-size marks), max 8× | CSS transform of the canvas | CSS scaling would blur the canvas and inflate markers; redrawing keeps marks crisp and hit-testing exact
- Pipeline artifacts: `index.json` (161 KB) + one JSON per match (avg 2.7 KB, max 25 KB) + sparse heat grids per map/day/layer (181 KB total) | parquet in the browser (hyparquet / DuckDB-WASM) | the whole dataset is 89k rows; pre-processed JSON loads instantly, needs no WASM, and keeps the decoding/bot/time rules in one tested place
- Heat grids 64×64, stored per day and layer as sparse [cell, count] pairs | one pre-summed grid per map | the date filter can sum any set of days on the client; 64 cells = 14 world units per cell on AmbroseValley
- Minimaps shipped as square JPEGs at 2048 ("lo", first paint) and up to 4096 ("hi", swapped in when zoomed), 3 MB total | the 24 MB originals | 9000 px Lockdown alone is 11.8 MB; never upscale (GrandRift tops out at 2160)
- Commit `web/public/` (the app's copy) and gitignore `data/processed/` | commit both | identical files twice; `npm run data` rebuilds both
- Kill/Killed rows get kind `unpaired` and are left out of the heatmaps | count them as PvP | all 3 pairs are self-paired (DATA_AUDIT #5)
- One player's file split across two day folders is merged into one actor | treat as two players | same user, same match, same name; the audit originally miscounted it as a missing file
- Plain CSS with one `tokens.css` + per-component CSS files; no Tailwind/shadcn | Tailwind + shadcn/ui | the approved mock is hand-written CSS on tokens; porting it 1:1 keeps the look exact, adds no dependencies, and Priyanshu can read every rule
- Foundation first (types, DataRepository, CoordinateMapper, MapLayer registry, store slices, MapCanvas input), then features built in parallel with one owner per file | let agents scaffold freely | shared contracts up front mean parallel branches merge without conflicts
- Zoom commands reach the canvas through a DOM CustomEvent on the stage | put the mapper in the store | the mapper is mutable view state owned by the canvas; keeping it out of the store avoids re-rendering React on every wheel tick
- Insights reuse the pipeline (`collect`) instead of re-reading parquet | separate pandas analysis | one set of rules (seconds, bot detection, cut at death), so INSIGHTS numbers match what the app shows (verified: Zone card shows 5.2% / 46 / 145, same as the script)
- Insights compare rates, not counts (late storm share, deaths vs time share, loot per entry) and report a simple exact test | raw counts | AmbroseValley has 3x the matches of Lockdown; counts would just rank maps by sample size
- Quiet areas use a 16x16 grid and "entered by <10% of players" | the app's 64x64 heat grid | 64x64 cells (~14 units) are smaller than a room, so "quiet" becomes noise; 16x16 (~56 units) is area-sized
- Exit locations are inferred (survivor end points cluster) but kept out of the top three | headline them | there is no Extract event to confirm them
- A match opens at its end (whole journey drawn), unless the link has a time | open at 00:00 | at 00:00 the map is nearly empty; a designer first wants the whole route, and Play from the end replays from the start
- A match link wins over its map param; unknown days are dropped; a match outside the selected days is replaced (`reconcile`) | trust the URL as given | stale or hand-edited links otherwise opened a different match silently or showed "undefined 99"
- Sparse heat layers (busiest cell ≤ 3 events) are drawn as dots in the layer colour | always blur the grid | storm deaths are 1 per cell; the blur spread each into an invisible smudge and "white = hottest" meant nothing
- Dense heat alpha rises with the square of the log share | linear | with linear alpha the long tail of lightly used cells fogged the whole traffic map; squared alpha keeps one event faintly visible while busy routes stand out
- Opening a match drops the previous one at once and fixes "where to open" when the request starts | keep drawing the old match until the new file arrives | the old match flashed at 00:00 (or on the wrong map after a pasted link), and play or scrub during the load changed where the new match opened
- Heat load status is tracked per map and its failure is shown in the heat panel, not the shared error card | one global heat status and error | a match load cleared the shared error and hid a heat failure; a late reply for one map marked another as loaded
- Zone links round outward (floor the top-left, ceil the bottom-right) | round to nearest | a zone just over the 1% minimum could shrink below it in its own link and vanish on reload
- Player dots are hoverable and clickable (tooltip with status and position; click focuses, like the roster) | only event markers hover | designers naturally point at the moving dots first; with no response the map felt broken, and the zoomed grab cursor hid that markers were hoverable
