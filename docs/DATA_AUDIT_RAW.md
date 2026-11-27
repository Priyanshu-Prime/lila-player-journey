# Data audit (raw output of scripts/audit.py)

## 1. Files and schema
- Files read OK: **1243**, unreadable: **0**, empty: **0** (README: 1,243)
- Unique file names: **1242**. Names present in more than one day folder (one player's file split at midnight): ['cfa03e9f-81f6-41ef-a0fa-30c7e830f4ed_ac049b28-8116-4ff1-9e60-4be0537b8cc9.nakama-0']
- Total rows: **89,104** (README: ~89,000)
- Parquet schema of a sample file:
```
user_id: string not null
  -- field metadata --
  PARQUET:field_id: '0'
match_id: string not null
  -- field metadata --
  PARQUET:field_id: '0'
map_id: string not null
  -- field metadata --
  PARQUET:field_id: '0'
x: float not null
  -- field metadata --
  PARQUET:field_id: '0'
y: float not null
  -- field metadata --
  PARQUET:field_id: '0'
z: float not null
  -- field metadata --
  PARQUET:field_id: '0'
ts: timestamp[ms] not null
  -- field metadata --
  PARQUET:field_id: '0'
event: binary not null
  -- field metadata --
  PARQUET:field_id: '0'
```
- Files per day:
| day         |   files |
|:------------|--------:|
| February_10 |     437 |
| February_11 |     293 |
| February_12 |     268 |
| February_13 |     166 |
| February_14 |      79 |

## 2. Event column encoding
- Python types in `event`: {'bytes': 89104}
| ev            |   rows |
|:--------------|-------:|
| Position      |  51347 |
| BotPosition   |  21712 |
| Loot          |  12885 |
| BotKill       |   2415 |
| BotKilled     |    700 |
| KilledByStorm |     39 |
| Kill          |      3 |
| Killed        |      3 |

- Position + BotPosition share: **82.0%**

## 3. Identity: filename vs columns, humans vs bots
- match_id values ending in `.nakama-0`: 100.0%
- filename user == user_id column: 100.00%
- filename match == match_id minus suffix: 100.00%
- user_id neither UUID nor numeric: 0 rows
- Unique humans: **245**, unique bot ids: **94** (README: 339 unique players)
- Unique user_id overall: 339
- Unique matches: **796** (README: 796)
- Events by actor type (checks README claim that bots only emit Bot* events):
| ev            |   bot file |   human file |
|:--------------|-----------:|-------------:|
| BotKill       |        183 |         2232 |
| BotKilled     |        297 |          403 |
| BotPosition   |      21712 |            0 |
| Kill          |          0 |            3 |
| Killed        |          0 |            3 |
| KilledByStorm |          0 |           39 |
| Loot          |        115 |        12770 |
| Position      |        636 |        50711 |

## 4. Matches: maps, days, composition
- Matches with >1 map_id: 0
- Matches spanning >1 day folder: 1
- Bot-only matches: 16, human-only matches: 744
- Matches per map and day:
| map_name      |   February_10 |   February_11 |   February_12 |   February_13 |   February_14 |   All |
|:--------------|--------------:|--------------:|--------------:|--------------:|--------------:|------:|
| AmbroseValley |           200 |           137 |           127 |            78 |            24 |   566 |
| GrandRift     |            24 |            13 |             9 |             5 |             8 |    59 |
| Lockdown      |            61 |            50 |            26 |            29 |             5 |   171 |
| All           |           285 |           200 |           162 |           112 |            37 |   796 |

- Files (players) per match:
|       |   files |   humans |   bots |
|:------|--------:|---------:|-------:|
| count |  796    |   796    | 796    |
| mean  |    1.56 |     0.98 |   0.58 |
| std   |    2.3  |     0.15 |   2.37 |
| min   |    1    |     0    |   0    |
| 25%   |    1    |     1    |   0    |
| 50%   |    1    |     1    |   0    |
| 75%   |    1    |     1    |   0    |
| max   |   16    |     2    |  15    |

- Distribution of humans per match:
|   humans |   matches |
|---------:|----------:|
|        0 |        16 |
|        1 |       779 |
|        2 |         1 |

- Max files in one match: 16
- Matches with exactly one file (no bot telemetry at all): 743
- Matches per human user_id: {'count': 245.0, 'mean': 3.2, 'std': 4.8, 'min': 1.0, '25%': 1.0, '50%': 2.0, '75%': 3.0, 'max': 49.0}
### 4b. Bot detection: id format vs event signature
- Files with a numeric id but human events (Position/Loot): **17**, ids ['1379', '1402', '1429']
- Files with a UUID but BotPosition: 0; files with both Position and BotPosition: 0
- Other files in those 17 matches: 161, all BotPosition-only: False
- Those numeric ids also appear as BotPosition files elsewhere: ['1429']
- Event sets seen per bot-id file:
| ev                              |   files |
|:--------------------------------|--------:|
| BotKilled, BotPosition          |     216 |
| BotPosition                     |     102 |
| BotKill, BotKilled, BotPosition |      80 |
| BotKill, BotPosition            |      46 |
| Loot, Position                  |       8 |
| BotKill, Loot, Position         |       5 |
| Position                        |       3 |
| BotKilled, Loot, Position       |       1 |

## 5. Timestamps
- ts dtype: datetime64[ms]; raw integer range: 1,770,681,535 to 1,771,081,300
- As ms since epoch: 1970-01-21 11:51:21.535000 to 1970-01-21 11:58:01.300000
- Same integers read as *seconds* since epoch: 2026-02-09 23:58:55 to 2026-02-14 15:01:40
- Per day folder, raw ts read as seconds (does it land on that calendar day?):
| day         | as_seconds_min      | as_seconds_max      |
|:------------|:--------------------|:--------------------|
| February_10 | 2026-02-09 23:58:55 | 2026-02-10 23:56:37 |
| February_11 | 2026-02-10 23:51:05 | 2026-02-11 23:36:45 |
| February_12 | 2026-02-12 00:10:33 | 2026-02-12 22:14:44 |
| February_13 | 2026-02-13 00:17:49 | 2026-02-13 21:48:15 |
| February_14 | 2026-02-14 00:00:28 | 2026-02-14 15:01:40 |

- Match span (max ts - min ts, raw units):
|       |   ts_raw |
|:------|---------:|
| count |    796   |
| mean  |    408.4 |
| std   |    214.1 |
| min   |     13   |
| 5%    |    100.8 |
| 25%   |    234.8 |
| 50%   |    382   |
| 75%   |    595   |
| 95%   |    770.2 |
| max   |    890   |

- Per-file span (one player's journey), raw units:
|       |   ts_raw |
|:------|---------:|
| count |   1242   |
| mean  |    352.4 |
| std   |    206.5 |
| min   |     13   |
| 5%    |     90.1 |
| 25%   |    176   |
| 50%   |    306   |
| 75%   |    503   |
| 95%   |    739   |
| max   |    890   |

- Gap between consecutive position samples in one file (raw units):
|       |   ts_raw |
|:------|---------:|
| count |  71817   |
| mean  |      6   |
| std   |      5.1 |
| min   |      0   |
| 5%    |      5   |
| 25%   |      5   |
| 50%   |      5   |
| 75%   |      5   |
| 95%   |     10   |
| 99%   |     25   |
| max   |    518   |

- Share of zero gaps (identical ts): 0.3%
- Distinct fractional parts (raw % 1000) sample: [np.int64(0), np.int64(1), np.int64(2), np.int64(3), np.int64(4), np.int64(5), np.int64(6), np.int64(7), np.int64(8), np.int64(9), np.int64(10), np.int64(11), np.int64(12), np.int64(13), np.int64(14)]
- Share of rows where raw % 1000 == 0: 0.1%
- Files whose rows are not in ts order as stored: 4 of 1243
- Within a match, spread of players' first timestamps (raw units). Small = shared clock:
|       |   ts_raw |
|:------|---------:|
| count |    796   |
| mean  |      0.3 |
| std   |      1.2 |
| min   |      0   |
| 50%   |      0   |
| 90%   |      0   |
| 99%   |      5   |
| max   |      5   |

- Exact duplicate rows (file, ts, event, x, z): 1505; rows in duplicate groups by event: {'Loot': 2364, 'Position': 420, 'BotKill': 75, 'BotKilled': 6}
- Match ac049b28-8116-4ff1-9e60-4be0537b8cc9 spans day folders: {'February_10': 88, 'February_11': 271}
## 6. Coordinates
- **AmbroseValley**: rows 61,013; u range [0.050, 0.746], v range [0.103, 0.926]; outside [0,1]: 0.000% (0 rows); y (elevation) range [100.0, 162.7]
- **GrandRift**: rows 6,853; u range [0.110, 0.941], v range [0.165, 0.792]; outside [0,1]: 0.000% (0 rows); y (elevation) range [8.1, 46.9]
- **Lockdown**: rows 21,238; u range [0.093, 0.848], v range [0.215, 0.829]; outside [0,1]: 0.000% (0 rows); y (elevation) range [32.6, 70.6]
- map_id values not in config: none
- NaN in x/y/z: 0
- Rows at exactly (0,0): 0
- README worked example: AmbroseValley x=-301.45 z=-355.55 → px=(78.0, 890.4)
- Minimap image sizes on disk (README says 1024x1024):
  - AmbroseValley_Minimap.png: 4320 x 4320, 9.7 MB
  - GrandRift_Minimap.png: 2160 x 2158, 2.9 MB
  - Lockdown_Minimap.jpg: 9000 x 9000, 11.8 MB

## 7. Combat, deaths, journeys
- Files with exactly 1 row: 0; with <5 rows: 6
- Rows per file:
|       |   rows |
|:------|-------:|
| count | 1242   |
| mean  |   71.7 |
| std   |   45.5 |
| min   |    2   |
| 5%    |   16   |
| 50%   |   61   |
| 95%   |  159   |
| max   |  294   |

- Death events per human file (0 = survived/extracted or quit?):
|   deaths |   files |
|---------:|--------:|
|        0 |     339 |
|        1 |     439 |
|        2 |       3 |

- Rows logged after the player's first death event: 214 (in 207 files); events: {'Position': 209, 'BotKilled': 3, 'BotKill': 2}
- Human files ending with no death event: 339 of 781 (43.4%)
- Matches with any PvP event: 3; total Kill 3 vs Killed 3; matches where counts differ: 0
- BotKill rows: 2415, in human files: 2232; BotKilled rows: 700
- Every Kill / Killed row (PvP):
|    | match                                | user_id                              | ev     |     ts_raw |        x |        z | map_id        |
|---:|:-------------------------------------|:-------------------------------------|:-------|-----------:|---------:|---------:|:--------------|
|  0 | 711c9a67-dd8c-4070-90e4-c606b89c007d | 7778267b-cdff-45c5-9616-4f3b07af9758 | Kill   | 1770716419 | -51.423  |  78.9016 | GrandRift     |
|  1 | 711c9a67-dd8c-4070-90e4-c606b89c007d | 7778267b-cdff-45c5-9616-4f3b07af9758 | Killed | 1770716419 | -51.423  |  78.9016 | GrandRift     |
|  2 | 042774ea-d909-40a4-9d02-ac3be13529ec | b2365f20-2a38-4094-b8bb-da6ee9996b39 | Kill   | 1770727293 | -69.3686 |  21.9681 | AmbroseValley |
|  3 | 042774ea-d909-40a4-9d02-ac3be13529ec | b2365f20-2a38-4094-b8bb-da6ee9996b39 | Killed | 1770727293 | -69.3686 |  21.9681 | AmbroseValley |
|  4 | c4a250c9-6c7c-417d-ad23-3a2683b7dd96 | 00f02e70-ec72-4411-9078-0d98939caa62 | Kill   | 1770793941 |  15.3641 | 103.864  | AmbroseValley |
|  5 | c4a250c9-6c7c-417d-ad23-3a2683b7dd96 | 00f02e70-ec72-4411-9078-0d98939caa62 | Killed | 1770793941 |  15.3641 | 103.864  | AmbroseValley |

- BotKilled count per bot-id file: {1: 297, 0: 164}
- Bot deaths (BotKilled in a bot file) with a human BotKill in the same match: 159 of 297; share within 1 raw unit of a human BotKill: 18.2%
- Last event of each human file: {'Position': 535, 'BotKilled': 223, 'KilledByStorm': 13, 'BotKill': 5, 'Loot': 4, 'Killed': 1}
- Gap between first death and rows logged after it (raw units): {'count': 214.0, 'mean': 1.8, 'std': 1.4, 'min': 0.0, '25%': 1.0, '50%': 2.0, '75%': 3.0, 'max': 6.0}
- KilledByStorm time into match (raw units): {'count': 39.0, 'mean': 750.0, 'std': 57.0, 'min': 655.0, '25%': 711.0, '50%': 739.0, '75%': 788.0, 'max': 887.0}
- KilledByStorm rows: 39; per map: {'AmbroseValley': 17, 'Lockdown': 17, 'GrandRift': 5}
- Loot rows: 12885; in bot files: 115
- Event counts per map:
| ev            |   AmbroseValley |   GrandRift |   Lockdown |
|:--------------|----------------:|------------:|-----------:|
| BotKill       |            1797 |         192 |        426 |
| BotKilled     |             486 |          46 |        168 |
| BotPosition   |           12565 |        1988 |       7159 |
| Kill          |               2 |           1 |          0 |
| Killed        |               2 |           1 |          0 |
| KilledByStorm |              17 |           5 |         17 |
| Loot          |            9955 |         880 |       2050 |
| Position      |           36189 |        3740 |      11418 |
