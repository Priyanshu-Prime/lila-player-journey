# Design spec: "Recon", a player journey explorer for LILA BLACK

## Who and what

**User:** a Level Designer at LILA. They think in places (the compound, the river crossing, the east warehouses), not queries.
Questions they bring: where do players actually go, where do fights and deaths cluster, where does the storm catch people,
which areas nobody uses, and is *this specific area* working?

**Job of the screen:** pick a map, then either replay one journey or read the aggregate (heatmaps), and interrogate any area by drawing a zone.

**Reference: Rocket League's match replay viewer.** We borrow its *interaction grammar*, not its look:
- Bottom transport bar with play/pause, speed steps, and a scrubber with **event ticks on the track**, so you can jump straight to the moments that matter.
- A **roster** of everyone in the match, showing live status, with click-to-focus (RL's player cam).
- A compact **HUD** over the playfield: match clock and who is still alive.
- Keyboard-first: space, arrows, number keys for speed.

## Layout (desktop first, 1280 to 1440)

```
┌ top bar: product · map switcher (with match counts) · mode: Replay | Heatmap · Copy link ┐
├ left panel 288 ┬──────────── map canvas (hero, square, fit) ────────────┬ roster 232 ┤
│ date chips     │ HUD: clock, alive, tracked-actor coverage              │ actors,    │
│ actors toggles │ layer legend (top right)                               │ status,    │
│ event toggles  │ zone rectangle + Zone Inspector card                   │ outcome    │
│ match list     │                                                        │            │
├────────────────┴──────── timeline: play · speed · scrubber with event ticks ─────────┤
```
- Tablet and phone: everything stacks in the order map, timeline, filters, roster.
- The map is the hero. The chrome stays quiet, so the minimap's own colours are the only "picture" on screen.

## Tokens (single source: `web/src/styles/tokens.css`)

| Token | Value | Use |
|---|---|---|
| `--bg` | `#0B0F12` | app background; matches the minimap's black surround so the map bleeds into the UI |
| `--panel` / `--panel-2` | `#11171C` / `#172027` | panels, raised rows |
| `--line` | `#24303A` | 1 px dividers (no shadows on panels; elevation only for floating cards) |
| `--text` / `--text-2` / `--text-3` | `#E6EAEC` / `#9AA6AE` / `#66737C` | primary, secondary, muted |
| `--accent` | `#7FD4FF` | UI only: focus, selection, playhead, zone outline. Never used for data |

- **Type:** Barlow (UI), Barlow Condensed 600 (HUD and uppercase labels, letter-spacing .06em), JetBrains Mono (all numbers, tabular).
  Barlow's DIN-like, broadcast-HUD feel suits a game tool and avoids the Inter default.
- **Type scale:** 11 / 12 / 13 / 15 / 18 / 24.
- **Spacing:** 4 / 8 / 12 / 16 / 24 / 32.
- **Radius:** 4 (controls), 8 (floating cards). No pills everywhere.

## Data encoding: colour **and** shape, never colour alone

| Thing | Colour | Shape / stroke |
|---|---|---|
| Human path | bone `#F4F1E8` | solid 2 px; head is a filled dot |
| Bot path | orange `#FF9F43` | dashed 4/3, 1.5 px, 75% alpha; head is a hollow ring |
| Loot | mint `#3FD9A0` | small square 5 px |
| Bot killed by human (`BotKill`) | orange `#FF9F43` (the victim's colour) | diamond 9 px |
| Human killed by bot (`BotKilled`) | red `#FF4F6D` | X 10 px, 2.5 px stroke |
| Storm death | violet `#A98BFF` | triangle 11 px |
| `Kill`/`Killed` (3 rows, self-paired) | bone | ring 10 px, labelled "unpaired kill" in the tooltip |

- Every marker gets a 1.5 px dark halo (`rgba(5,8,10,.85)`) so it reads on grass, road, roofs and water.
- **Palette check** (`dataviz` validator, dark map surface `#1f2a1f`, all pairs):
  - CVD separation passes, worst ΔE 10.4.
  - Normal-vision floor passes, worst ΔE 18.4.
  - Contrast passes everywhere, at 3:1 or better.
  - Two checks fail on purpose. The lightness band fails because the marks sit on a dark *textured photo*, not a flat chart surface. The chroma floor fails because the human colour is meant to be neutral bone. Blue was dropped because every blue/violet pair failed the colour-blind check.
- **Heatmaps:** a sequential, single-hue ramp *in the layer's own event colour*: transparent → full colour → near-white at the peak.
  Counts use a log scale (raw counts are heavily skewed), smoothed with bilinear upscaling. There's a legend with the min/max count. No rainbow.

## States

- **Loading:** map skeleton plus shimmering list rows.
- **Empty filter result:** "No matches on Grand Rift for Feb 14. Try another day." with a one-click reset.
- **Error:** names the file that failed to load, plus Retry.
- **Partial-day badge** on Feb 14.
- **Coverage line in the HUD,** always visible: "2 humans · 14 bots tracked". Most matches have no bot telemetry (DATA_AUDIT #5), so the UI must not suggest a full lobby.

## Interaction

- **Map zoom and pan (100% to 800%):** trackpad pinch and the mouse wheel zoom around the cursor. Two-finger pinch works on touch screens.
  Drag pans when zoomed. Double-click or `0` fits the map; `+`/`-` and on-map buttons zoom (so it is never gesture-only).
  The browser's page zoom is intercepted **only over the map** (`wheel` with `ctrlKey` + `preventDefault`, Safari `gesture*` events).
  Markers and line widths stay constant in screen pixels, so zooming in separates clustered events instead of inflating them. The Zone card docks bottom-left while zoomed.
  The real app ships each minimap at 4096 px (the mock uses 1600 px, which goes soft beyond about 300%).
- Space toggles play/pause, ←/→ step 5 s, 1 to 5 set speed (0.5×, 1×, 2×, 4×, 8×). Clicking an event tick seeks to it.
- Trails: the whole route is a faint ghost, the travelled part is bright, and events pop in at their timestamp.
- Hovering a marker shows a tooltip with the type, actor, time and world coordinates.
- **Zone Inspector:** press Z or the zone tool and drag a rectangle. A card shows, for the zone: traffic share, kills, deaths, storm deaths, for this match and for all matches on the map.
  The zone is stored in the URL with everything else, so you can send a link to a colleague.
