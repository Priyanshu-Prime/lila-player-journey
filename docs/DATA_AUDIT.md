# Data audit: findings and proposed assumptions

Every number here comes from `python scripts/audit.py`. The full raw output is in `docs/DATA_AUDIT_RAW.md`.
"Raw units" means the integer stored in `ts`.

## Headline: five places where the README is wrong or misleading

| # | README says | Data shows | Impact |
|---|---|---|---|
| 1 | `ts` is milliseconds elapsed in the match | `ts` holds **Unix epoch seconds** stored under a millisecond type. Read as seconds, the range is 2026-02-09 23:58 to 2026-02-14 15:01, which lines up with the day folders. Read as ms, a median match would last 0.38 s. | Playback, durations and the date filter all depend on this. We use `t = ts_raw - match_start` **in seconds**. |
| 2 | Minimaps are 1024×1024 | AmbroseValley is 4320², GrandRift is **2160×2158** (not square), Lockdown is **9000²** (11.8 MB JPG) | We map to UV (0 to 1) and multiply by the real rendered size. The pipeline ships resized web copies. |
| 3 | Numeric `user_id` means a bot | **17 files** with numeric ids (1379, 1402, 1429) log `Position` and `Loot`, which is human behaviour. Each is the only human-type file in a match where everyone else is a bot. Id 1429 also appears as a real bot elsewhere. | Classify by **event signature**: `BotPosition` means bot, `Position` means human. Id format is only a fallback. We flag the 17 as "numeric-id humans" (likely test or guest accounts). |
| 4 | Bots emit only `BotPosition`, `BotKill`, `BotKilled` | True for real bot files, which also log their own deaths (297 bot files have exactly one `BotKilled`). Only 18.2% of those deaths fall within 1 s of a human's `BotKill`, so bots also die to other causes. | In a bot's file, `BotKilled` means "this bot died". In a human's file it means "this human was killed by a bot". The meaning depends on whose file it is. |
| 5 | "A match with 10 humans and 40 bots produces 50 files" | Median of **1 file per match**. 779 of 796 matches have exactly one human. 743 matches have no bot telemetry at all. The maximum is 16 files. | This is a sample: each match shows *one* player's journey plus, sometimes, the bots. The UI must not suggest a full lobby, and it shows coverage (e.g. "1 human · 0 tracked bots"). |

## Counts against the README

| Metric | README | Audit |
|---|---|---|
| Files | 1,243 | **1,243** readable, 0 corrupt, 0 empty. Only 1,242 unique names: one player's file in the midnight match `ac049b28…` is split across the Feb 10 and Feb 11 folders under the same name. The pipeline merges the two halves into one actor. |
| Rows | ~89,000 | 89,104 |
| Matches | 796 | 796 |
| Unique ids | 339 | 339 = 245 UUID humans + 94 numeric ids |
| Position share | 85%+ | 82.0% (`Position` 51,347, `BotPosition` 21,712) |

Matches per map: AmbroseValley 566, Lockdown 171, GrandRift 59.

## Every trap from CLAUDE.md section 5, checked

1. **Event bytes:** all 89,104 values are `bytes` and decode cleanly. The decoder still accepts `str`.
2. **y is height:** ranges from 100 to 163 (AmbroseValley), 8 to 47 (GrandRift) and 33 to 71 (Lockdown). Not plotted. Could later show floors.
3. **Mapping sanity:** **0 rows** fall outside [0,1] on any map. The README example maps to (78.0, 890.4) ✔.
4. **Timestamps:**
   - Players in the same match share a clock: the spread of their first timestamps has a median of 0 and a max of 5 s.
   - Position is sampled every **5 s** (median; 95th percentile 10 s; max gap 518 s).
   - 4 files are stored out of order, so we always sort by `ts`.
   - Resolution is 1 s, so 16% of discrete events tie with another event in the same file.
5. **Sampling:** at 5 s per sample, playback must interpolate positions. Events are never interpolated and fire at their own second.
6. **Match structure:**
   - One match (`ac049b28…`) crosses midnight: 88 rows in Feb 10 and 271 in Feb 11.
   - The 16 "bot-only" matches are really the numeric-id human matches (see #3).
   - No file has only 1 row. 6 files have fewer than 5.
7. **Filename vs columns:** they agree 100%. `match_id` always ends in `.nakama-0`, and the pipeline strips it.
8. **Event ownership:** see #3 and #4 above. Bot-id files contain 636 `Position` and 115 `Loot` rows, all in the 17 numeric-id human files.
9. **Date:** defined as the match's **start date** from `ts` (UTC). This fixes the midnight match.
10. **Image formats:** PNG and JPG are both handled.

## Other things the data tells us

- **There is almost no PvP.** There are 3 `Kill` and 3 `Killed` rows in total. In all 3 cases the `Kill` and `Killed` sit in the **same file, at the same second and the same position**. That looks like a self-kill or logging artefact, not two humans fighting. Combat in this dataset is human versus bot: 2,232 bot kills by humans and 403 human deaths to bots.
- **Deaths:**
  - 439 human files have one death, 3 have two, and **339 (43.4%) have none**.
  - Those 339 presumably extracted (or disconnected). There is no Extract event.
  - Human files end on: `Position` 535, `BotKilled` 223, `KilledByStorm` 13.
- **Rows after death:** 214 rows (mostly `Position`) are logged 0 to 6 s after a death. We cut each journey at the first death.
- **Storm deaths:** only 39 in total. All happen late, **655 to 887 s** into the match (median 739 s).
- **Same-second rows:** 1,505 rows repeat file, second, event and position, mostly `Loot` (2,364 rows sit in duplicate groups). This is probably several items picked up from one container within one second. We keep them and count them as separate pickups.
- **Players:** a human plays a median of 2 matches. One player has 49.

## Assumptions we propose (to be logged in DECISIONS.md once approved)

1. `t_match = ts_raw − min(ts_raw in match)`, in seconds. The match date is the earliest day folder it appears in (LILA's label; four matches that start 23:53–23:59 UTC are filed under the next day).
2. Actor type comes from the event signature. Numeric-id humans are kept as humans and tagged.
3. A journey ends at the first death. Rows after it are dropped from paths but counted in the audit.
4. "Outcome" for a human: `died_bot`, `died_storm`, `died_pvp`, or `survived` (no death event, our proxy for extraction).
5. The 3 PvP rows are kept but labelled "Kill (self/unpaired)". INSIGHTS.md must not treat them as PvP fights.
6. Bot heatmaps and paths are based on only the 53 matches that contain bot telemetry. The UI says so.
