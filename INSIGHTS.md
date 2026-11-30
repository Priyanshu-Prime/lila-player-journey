# Insights

Three things the tool showed me about LILA BLACK's maps. Every number comes from `python scripts/insights.py`
(full output: [`docs/INSIGHTS_RAW.md`](docs/INSIGHTS_RAW.md)). That script reuses the pipeline, so it applies the same rules as the app.
Each insight links to the same view in the live app (https://recon-lila.vercel.app/).

**Read these with the data's limits in mind** (details in [`docs/DATA_AUDIT.md`](docs/DATA_AUDIT.md)):
- Almost every match records one human, so these are 798 individual journeys, not full lobbies.
- There is no Extract event. "Survived" means the journey ended with no death.
- Combat is human vs bot. The 3 PvP rows are logging artefacts.

---

## 1. On Lockdown, the storm is the main late-game killer

![Lockdown replay: a player loots the east side for 13 minutes and dies to the storm at 13:44](docs/screenshots/insight1_storm.jpg)

**What caught my eye.** Sorting Lockdown's match list by *Longest*, the long ones kept ending on a violet storm triangle instead of an exit.

**Evidence.** Here is how journeys ended for humans still in the match at 10:00:

| Map | Still in at 10:00 | Died to storm | Died to a bot | Survived |
|---|---|---|---|---|
| Lockdown | 44 | **17 (38.6%)** | 4 | 23 (52%) |
| AmbroseValley | 130 | 17 (13.1%) | 14 | 98 (75%) |

- **Late players on Lockdown die to the storm 2.95× as often** as on AmbroseValley (one-sided Fisher exact test, p = 0.0004). On Lockdown the storm kills more late players than bots do (17 against 4). Overall, the storm kills 9.9% of Lockdown players against 3.0% on AmbroseValley.
- **It is not a one-day blip.** Lockdown's late storm share is higher than AmbroseValley's on each of the five days, though each day's sample is small (2 to 21 late Lockdown players).
- **The deaths come late.** On Lockdown they fall between 655 s and 824 s (median 761 s).
- **Victims weren't close to escaping.** I checked whether they died just short of an exit, using the likely exits inferred from where survivors' journeys end (see the last section). They died a median 151 world units from the nearest one, about the same as any late-game player (154). So these don't look like near-misses: people get caught mid-map.
- GrandRift looks similar (5 of 14), but the sample is too small to claim.

**Is it actionable? Yes. It's a pacing problem with three possible levers:**
- slow the final storm phase on Lockdown;
- add an exit on the side the storm closes last;
- give a stronger "time to leave" cue around 10:00.

Change one lever at a time and watch two metrics:
- **late storm share:** currently 38.6%, against AmbroseValley's 13.1% as a benchmark;
- **late survival rate:** 52%, against 75%.

**Why a Level Designer should care.** A storm death after more than 12 minutes of looting (the median is 761 s) is the most frustrating way to lose an extraction run. The player loses everything, and no enemy outplayed them. When it happens to 38.6% of late players on one map, my hypothesis (not shown by this data) is that players learn to avoid that map or to leave early.

**In the tool:** pick Lockdown and sort the match list by *Storm deaths*. Example match: [open this view](https://recon-lila.vercel.app/#map=Lockdown&match=18c1b2c6-4f87-4200-9816-68fa448de33b&t=824) (`#map=Lockdown&match=18c1b2c6-4f87-4200-9816-68fa448de33b&t=824`)

---

## 2. One road junction on AmbroseValley kills 3× its share

![Heatmap of human deaths on AmbroseValley with the zone drawn at the junction south-west of the walled compound](docs/screenshots/insight2_killzone.jpg)

**What caught my eye.** In the *Human deaths* heatmap, the hottest spot isn't a building but the road junction just south-west of the walled compound, by the river.

**Evidence.** I drew a zone over it with the Zone Inspector: UV 0.25–0.375 × 0.50–0.5625, world x −145 to −32, z −79 to −23.

| | Zone | Rest of map |
|---|---|---|
| Share of the image square | 0.8% | |
| Share of human time | 5.2% | 94.8% |
| Human deaths to bots | **46 (15.4%)** | 252 |
| Bots killed per human death | **3.2** | 6.1 |

- **Deaths are 3.0× over-represented** for the time spent there (binomial tail p = 5.3e-11).
- **The test is corrected for how the zone was found.** I picked the zone by scanning the death map, so I tested all 228 side-by-side cell pairs the same way. This pair scored best; after a Bonferroni correction, p = 1.2e-8.
- **Many who enter die there.** Of 165 players who entered, 46 (28%) died in the zone.
- **It is not one bad match.** The deaths come from 46 different matches, across all five days.

**Is it actionable? Yes, as a hypothesis to check in the editor.** Humans trade worse here: 3.2 bot kills per death, against 6.1 in the rest of the map. That suggests the place, but a zone picked for its deaths will tend to have a poor ratio anyway, so I treat it as a lead, not a proof. Check three things:
- sightlines from the compound walls onto the junction;
- cover along the road;
- whether bots spawn or patrol there.

Bot positions are logged in only 33 of 566 AmbroseValley matches, so the data can't show where the bots stand.

The metrics to move are the zone's **death share relative to its time share** (now 3.0×) and its **kills per death** (3.2 against 6.1).

**Why a Level Designer should care.** A chokepoint is fine if it's a fair fight. This one is a busy through-route where 28% of the players who enter die. If that feels unfair to players, the likely result is that they route around it, though this data can't show that yet.

**In the tool:** [open this view](https://recon-lila.vercel.app/#mode=heat&heat=deaths&zone=0.2500,0.5000,0.3750,0.5625&hide=bot) (`#mode=heat&heat=deaths&zone=0.2500,0.5000,0.3750,0.5625&hide=bot`). The Zone card shows the same 5.2%, 46 and 145 as the script.

---

## 3. A third of Ambrose Valley's interior is rarely visited, and it pays half the loot

![Traffic heatmap on AmbroseValley: bright roads and compounds, dark pockets between them](docs/screenshots/insight3_quiet.jpg)

**What caught my eye.** The *Traffic* heatmap is bright along the roads and compounds, with dark pockets between them. I wanted to know whether those pockets are empty for a reason.

**Evidence.**
- **The grid:** I split each map into a 16×16 grid; on AmbroseValley each cell is about 56 world units.
- **Walkable:** any human ever stood in the cell.
- **Interior:** all four neighbours are walkable as well, which drops the map's fringe.
- **Quiet:** fewer than 10% of the map's players ever entered the cell.
- **Rates are per 1,000 position samples** (about 83 minutes of play), so a long stay doesn't inflate them.

| Map | Quiet interior cells | Human time in them | Loot rate, quiet vs rest | Death rate, quiet vs rest |
|---|---|---|---|---|
| AmbroseValley | **32 of 86 (37%)** | 11.4% | 169 vs 310 (**0.54×**) | 2.4 vs 9.8 (0.25×) |
| Lockdown | 18 of 65 (28%) | 7.0% | 113 vs 196 (0.58×) | 3.8 vs 7.6 (0.50×) |
| GrandRift | 5 of 70 (7%) | 1.1% | 0 vs 242 | 0.0 vs 7.7 |

- **The size depends on the cut-off; the pattern doesn't.** At a 5% cut-off, only 4 of AmbroseValley's 86 interior cells are quiet. At 20%, 78 are. The raw output lists the full sweep.
- **What holds at every cut-off** is the rate comparison. On both large maps, time spent in the quieter areas yields about half the loot per minute and far fewer fights.
- **I can't tell which way round it works.** Players may skip these areas because they pay less, or the areas may pay less because fewer players loot them.

**Is it actionable? Yes.** Decide for each pocket whether it should matter:
- **If it should:** add something worth the detour, such as a loot room, a vantage point or an exit.
- **If not:** treat it as deliberate traversal space and stop spending art time on it.

The metrics are the **share of interior cells that at least 10% of players enter** (63% on AmbroseValley today) and the **loot rate in those cells against the rest** (0.54×).

GrandRift is the healthiest by this measure, though its sample is the smallest (59 matches).

**Why a Level Designer should care.** Unvisited space is built content that players never see. It also squeezes everyone onto the same roads, which may be part of what makes chokepoints like insight 2 deadly.

**Caveat.** Some quiet cells may be rough terrain that is meant to be crossed and not stopped in. The tool lets you check each pocket by eye.

**In the tool:** [open this view](https://recon-lila.vercel.app/#mode=heat&heat=traffic&hide=bot) (`#mode=heat&heat=traffic&hide=bot`). Then use the Zone tool on any dark pocket to see its time share and loot.

---

### Checked and not used
- **"Looters survive more."** On AmbroseValley, loot count and time alive correlate at 0.80. Survivors loot more simply because they live longer, so this isn't a finding.
- **"Storm victims die just short of an exit."** They don't: see insight 1.
- **Exit usage.** Survivor end points cluster on 6 spots on AmbroseValley, holding 80% of survivors; those spots are very likely the extraction points. Usage is uneven, from 46 survivors at the busiest exit to 18 at the quietest. This is promising, but with no Extract event to confirm the spots are exits, I kept it out of the top three. The numbers are in the raw output.
