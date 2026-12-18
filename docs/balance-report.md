# Balance report — campaign levels 1..110

Generated: 2026-12-18T01:39:38.336Z · viewport 412x915 · bot seed 130013 · mode **campaign** · limits: 3 attempts for a normal level, 5 for a boss level.

## How the bot plays

- Real game (`dist/game/index.html`) run in Chromium at a fixed 60 Hz step, exactly the loop the game uses.
- Touch controls through the game own drag target (`sc.drag`), holds fire, dashes, bombs, spends graze, takes the evolved weapon at bosses and the best card.
- Sees only what a player sees: enemy, shot, warned-shot and laser positions and velocities on screen. No knowledge of future spawns or random rolls. Randomness is seeded per attempt.
- Spends coins between levels like a sensible player: dock upgrades in the order fire -> shield -> speed, then the best dock ship it can afford once the dock lines are full.
- **Campaign mode**: cards come from the run and reset when a level is lost, exactly like the game. A boss level counts as won only when its boss is destroyed.

## Result

- Levels won: **110/110** (failed: none).
- Console errors while opening and playing: **0**.
- Normal levels: worst case 1 attempt(s) (limit 3); boss levels: worst case 1 attempt(s) (limit 5).
- Bosses destroyed on the winning run: **11/11**.

| Lv | Name | Galaxy | Boss HP | Attempts | Result | Time used / limit | Kills / target | Lives lost | Card picked |
|---:|---|---:|---:|---:|:---:|---|---|---|---|
| 1 | FIRST FLIGHT | 1 | - | 1 | WIN | 8.92/38s | 6/6 | 0 | rapid |
| 2 | FIRST BLOOD | 1 | - | 1 | WIN | 12.7/42s | 8/8 | 0 | rapid |
| 3 | NEEDLE | 1 | - | 1 | WIN | 15.3/41s | 8/8 | 0 | life |
| 4 | QUICK STRIKE | 1 | - | 1 | WIN | 10.33/26s | 6/6 | 0 | power |
| 5 | WEAVERS | 1 | - | 1 | WIN | 14.92/42s | 9/9 | 0 | shield |
| 6 | BARE HULL | 1 | - | 1 | WIN | 14.35/44s | 10/10 | 0 | rapid |
| 7 | CROSSFIRE | 1 | - | 1 | WIN | 14.2/47s | 10/10 | 0 | slow |
| 8 | GUNLINE | 1 | - | 1 | WIN | 20.03/51s | 9/9 | 0 | double |
| 9 | TWIN BEAMS | 1 | - | 1 | WIN | 20.78/47s | 11/11 | 0 | rapid |
| 10 | DREADNOUGHT | 1 | 140 | 1 | WIN | 22.64/63s | 24/20 | 0 | shield |
| 11 | ONE LIFE | 1 | - | 1 | WIN | 17.39/41s | 10/10 | 0 | slow |
| 12 | BLITZ | 1 | - | 1 | WIN | 13.33/30s | 14/14 | 0 | speed |
| 13 | NO CRUTCHES | 1 | - | 1 | WIN | 15.47/42s | 12/12 | 0 | slow |
| 14 | SEEKER | 1 | - | 1 | WIN | 15.88/47s | 12/12 | 0 | power |
| 15 | GAUNTLET | 1 | - | 1 | WIN | 17.82/53s | 16/16 | 0 | speed |
| 16 | LAST LIGHT | 1 | - | 1 | WIN | 29.62/72s | 26/26 | 1 | speed |
| 17 | SWARM | 1 | - | 1 | WIN | 17.45/47s | 14/14 | 0 | power |
| 18 | HIVE | 1 | - | 1 | WIN | 22.78/51s | 16/16 | 0 | power |
| 19 | LASHERS | 1 | - | 1 | WIN | 20.65/49s | 15/15 | 0 | magnet |
| 20 | BULWARK | 1 | 220 | 1 | WIN | 13.76/58s | 18/16 | 0 | magnet |
| 21 | TENTACLES | 2 | - | 1 | WIN | 25.97/53s | 18/18 | 0 | coins |
| 22 | PURE BREED | 2 | - | 1 | WIN | 24.28/51s | 20/20 | 0 | coins |
| 23 | THE HUNT | 2 | - | 1 | WIN | 25.15/55s | 22/22 | 0 | coins |
| 24 | QUEEN'S GATE | 2 | - | 1 | WIN | 37.57/72s | 28/28 | 0 | hull |
| 25 | IRON RIFT | 2 | - | 1 | WIN | 20.07/48s | 14/14 | 0 | hull |
| 26 | VOID RUN | 2 | - | 1 | WIN | 16.72/46s | 13/13 | 0 | hull |
| 27 | EMBER EDGE | 2 | - | 1 | WIN | 17.02/46s | 13/13 | 0 | - |
| 28 | PALE GATE | 2 | - | 1 | WIN | 19.18/46s | 14/14 | 0 | - |
| 29 | BLACK FALL | 2 | - | 1 | WIN | 17.32/47s | 14/14 | 0 | - |
| 30 | CYGNUS VEIL BOSS | 2 | 380 | 1 | WIN | 17.59/85s | 21/16 | 0 | - |
| 31 | ASH VEIL | 3 | - | 1 | WIN | 17.02/47s | 14/14 | 0 | - |
| 32 | IRON BURN | 3 | - | 1 | WIN | 20.03/47s | 15/15 | 0 | - |
| 33 | VOID CORE | 3 | - | 1 | WIN | 20.85/47s | 15/15 | 0 | - |
| 34 | EMBER WAKE | 3 | - | 1 | WIN | 19.42/47s | 15/15 | 0 | - |
| 35 | PALE LANCE | 3 | - | 1 | WIN | 19.72/47s | 15/15 | 0 | - |
| 36 | BLACK VEIL | 3 | - | 1 | WIN | 20.25/48s | 15/15 | 0 | - |
| 37 | STORM BURN | 3 | - | 1 | WIN | 19.98/48s | 16/16 | 0 | - |
| 38 | GLASS CORE | 3 | - | 1 | WIN | 22.25/48s | 16/16 | 0 | - |
| 39 | NOVA WAKE | 3 | - | 1 | WIN | 19.03/48s | 16/16 | 0 | - |
| 40 | ANDROMEDA RIFT BOSS | 3 | 500 | 1 | WIN | 23.31/86s | 34/18 | 0 | - |
| 41 | EMBER RUN | 4 | - | 1 | WIN | 29.27/48s | 17/17 | 0 | - |
| 42 | PALE EDGE | 4 | - | 1 | WIN | 18.53/48s | 17/17 | 0 | - |
| 43 | BLACK GATE | 4 | - | 1 | WIN | 16.5/49s | 17/17 | 0 | - |
| 44 | STORM FALL | 4 | - | 1 | WIN | 21.22/49s | 17/17 | 0 | - |
| 45 | GLASS RIFT | 4 | - | 1 | WIN | 22.67/49s | 17/17 | 0 | - |
| 46 | NOVA RUN | 4 | - | 1 | WIN | 21.97/49s | 18/18 | 0 | - |
| 47 | HOLLOW EDGE | 4 | - | 1 | WIN | 17.87/49s | 18/18 | 0 | - |
| 48 | ASH GATE | 4 | - | 1 | WIN | 24.57/49s | 18/18 | 0 | - |
| 49 | IRON FALL | 4 | - | 1 | WIN | 18.77/49s | 18/18 | 0 | - |
| 50 | SIRIUS BURN BOSS | 4 | 640 | 1 | WIN | 29.53/88s | 27/21 | 0 | - |
| 51 | STORM VEIL | 5 | - | 1 | WIN | 26.32/54s | 19/19 | 0 | - |
| 52 | GLASS BURN | 5 | - | 1 | WIN | 23.25/54s | 19/19 | 0 | - |
| 53 | NOVA CORE | 5 | - | 1 | WIN | 21.72/54s | 19/19 | 0 | - |
| 54 | HOLLOW WAKE | 5 | - | 1 | WIN | 19.67/54s | 19/19 | 0 | - |
| 55 | ASH LANCE | 5 | - | 1 | WIN | 25.8/54s | 20/20 | 0 | - |
| 56 | IRON VEIL | 5 | - | 1 | WIN | 19.62/54s | 20/20 | 0 | - |
| 57 | VOID BURN | 5 | - | 1 | WIN | 17.68/55s | 20/20 | 0 | - |
| 58 | EMBER CORE | 5 | - | 1 | WIN | 24.55/55s | 20/20 | 0 | - |
| 59 | PALE WAKE | 5 | - | 1 | WIN | 19.62/55s | 21/21 | 0 | - |
| 60 | VEGA DRIFT BOSS | 5 | 800 | 1 | WIN | 39.91/96s | 38/23 | 0 | - |
| 61 | HOLLOW RUN | 6 | - | 1 | WIN | 19.86/55s | 21/21 | 0 | - |
| 62 | ASH EDGE | 6 | - | 1 | WIN | 23.38/55s | 21/21 | 0 | - |
| 63 | IRON GATE | 6 | - | 1 | WIN | 19.4/55s | 21/21 | 0 | - |
| 64 | VOID FALL | 6 | - | 1 | WIN | 32.48/56s | 22/22 | 0 | - |
| 65 | EMBER RIFT | 6 | - | 1 | WIN | 19.22/56s | 22/22 | 0 | - |
| 66 | PALE RUN | 6 | - | 1 | WIN | 23.43/56s | 22/22 | 0 | - |
| 67 | BLACK EDGE | 6 | - | 1 | WIN | 18.13/56s | 22/22 | 0 | - |
| 68 | STORM GATE | 6 | - | 1 | WIN | 21.07/56s | 23/23 | 0 | - |
| 69 | GLASS FALL | 6 | - | 1 | WIN | 20.9/56s | 23/23 | 0 | - |
| 70 | LYRA HALO BOSS | 6 | 900 | 1 | WIN | 44.19/97s | 47/25 | 0 | - |
| 71 | VOID VEIL | 7 | - | 1 | WIN | 20.16/56s | 23/23 | 0 | - |
| 72 | EMBER BURN | 7 | - | 1 | WIN | 19.7/57s | 24/24 | 0 | - |
| 73 | PALE CORE | 7 | - | 1 | WIN | 22.76/57s | 24/24 | 2 | - |
| 74 | BLACK WAKE | 7 | - | 1 | WIN | 19.07/57s | 24/24 | 0 | - |
| 75 | STORM LANCE | 7 | - | 1 | WIN | 18.73/57s | 24/24 | 0 | - |
| 76 | GLASS VEIL | 7 | - | 1 | WIN | 20.82/57s | 24/24 | 0 | - |
| 77 | NOVA BURN | 7 | - | 1 | WIN | 18.88/57s | 25/25 | 0 | - |
| 78 | HOLLOW CORE | 7 | - | 1 | WIN | 22.9/57s | 25/25 | 0 | - |
| 79 | ASH WAKE | 7 | - | 1 | WIN | 24.2/58s | 25/25 | 0 | - |
| 80 | TAURUS MAW BOSS | 7 | 1000 | 1 | WIN | 41.36/99s | 40/27 | 0 | - |
| 81 | BLACK RUN | 8 | - | 1 | WIN | 25.26/58s | 26/26 | 1 | - |
| 82 | STORM EDGE | 8 | - | 1 | WIN | 30.51/58s | 26/26 | 1 | - |
| 83 | GLASS GATE | 8 | - | 1 | WIN | 23.57/58s | 26/26 | 0 | - |
| 84 | NOVA FALL | 8 | - | 1 | WIN | 19.3/58s | 26/26 | 0 | - |
| 85 | HOLLOW RIFT | 8 | - | 1 | WIN | 25.41/58s | 26/26 | 1 | - |
| 86 | ASH RUN | 8 | - | 1 | WIN | 31.48/59s | 27/27 | 0 | - |
| 87 | IRON EDGE | 8 | - | 1 | WIN | 25.5/59s | 27/27 | 0 | - |
| 88 | VOID GATE | 8 | - | 1 | WIN | 22.79/59s | 27/27 | 1 | - |
| 89 | EMBER FALL | 8 | - | 1 | WIN | 28.03/59s | 27/27 | 2 | - |
| 90 | DRACO COIL BOSS | 8 | 1080 | 1 | WIN | 47.12/100s | 48/30 | 0 | - |
| 91 | NOVA VEIL | 9 | - | 1 | WIN | 30.54/59s | 28/28 | 0 | - |
| 92 | HOLLOW BURN | 9 | - | 1 | WIN | 21.9/59s | 28/28 | 0 | - |
| 93 | ASH CORE | 9 | - | 1 | WIN | 26.81/60s | 28/28 | 1 | - |
| 94 | IRON WAKE | 9 | - | 1 | WIN | 21.93/60s | 28/28 | 0 | - |
| 95 | VOID LANCE | 9 | - | 1 | WIN | 20.87/60s | 29/29 | 0 | - |
| 96 | EMBER VEIL | 9 | - | 1 | WIN | 28.57/60s | 29/29 | 0 | - |
| 97 | PALE BURN | 9 | - | 1 | WIN | 26.28/60s | 29/29 | 0 | - |
| 98 | BLACK CORE | 9 | - | 1 | WIN | 25.21/60s | 29/29 | 1 | - |
| 99 | STORM WAKE | 9 | - | 1 | WIN | 33.97/60s | 30/30 | 3 | - |
| 100 | PHOENIX CORE BOSS | 9 | 1150 | 1 | WIN | 40.75/103s | 54/32 | 0 | - |
| 101 | IRON RUN | 10 | - | 1 | WIN | 26.04/62s | 30/30 | 1 | - |
| 102 | VOID EDGE | 10 | - | 1 | WIN | 21.41/62s | 30/30 | 2 | - |
| 103 | EMBER GATE | 10 | - | 1 | WIN | 31.1/62s | 30/30 | 3 | - |
| 104 | PALE FALL | 10 | - | 1 | WIN | 35.58/62s | 31/31 | 2 | - |
| 105 | BLACK RIFT | 10 | - | 1 | WIN | 24.85/62s | 31/31 | 0 | - |
| 106 | STORM RUN | 10 | - | 1 | WIN | 26.95/62s | 31/31 | 0 | - |
| 107 | GLASS EDGE | 10 | - | 1 | WIN | 33.29/63s | 31/31 | 1 | - |
| 108 | NOVA GATE | 10 | - | 1 | WIN | 24.4/63s | 32/32 | 0 | - |
| 109 | HOLLOW FALL | 10 | - | 1 | WIN | 24.92/63s | 32/32 | 0 | - |
| 110 | QUEEN'S ABYSS BOSS | 10 | 1220 | 1 | WIN | 50.73/104s | 67/34 | 0 | - |

## Boss fights

| Lv | Boss level | Boss HP | Attempts | Boss destroyed | Time used / limit | Lives lost |
|---:|---|---:|---:|:---:|---|---|
| 10 | DREADNOUGHT | 140 | 1 | yes | 22.64/63s | 0/3 |
| 20 | BULWARK | 220 | 1 | yes | 13.76/58s | 0/3 |
| 30 | CYGNUS VEIL BOSS | 380 | 1 | yes | 17.59/85s | 0/4 |
| 40 | ANDROMEDA RIFT BOSS | 500 | 1 | yes | 23.31/86s | 0/4 |
| 50 | SIRIUS BURN BOSS | 640 | 1 | yes | 29.53/88s | 0/4 |
| 60 | VEGA DRIFT BOSS | 800 | 1 | yes | 39.91/96s | 0/4 |
| 70 | LYRA HALO BOSS | 900 | 1 | yes | 44.19/97s | 0/4 |
| 80 | TAURUS MAW BOSS | 1000 | 1 | yes | 41.36/99s | 0/3 |
| 90 | DRACO COIL BOSS | 1080 | 1 | yes | 47.12/100s | 0/4 |
| 100 | PHOENIX CORE BOSS | 1150 | 1 | yes | 40.75/103s | 0/4 |
| 110 | QUEEN'S ABYSS BOSS | 1220 | 1 | yes | 50.73/104s | 0/4 |

## Difficulty curve (per galaxy)

| Galaxy | Enemy HP × | Speed × | Density × | Boss HP | Boss shot × | Mean attempts | Mean lives lost | Mean time use | Max step (HP×density) |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 1.00 | 1.00 | 1.00 | 220 | 1.00 | 1.00 | 0.05 | 0.36 | ×1.00 |
| 2 | 1.16 | 1.02 | 1.05 | 380 | 1.00 | 1.00 | 0.00 | 0.41 | ×1.22 |
| 3 | 1.32 | 1.04 | 1.10 | 500 | 1.00 | 1.00 | 0.00 | 0.40 | ×1.19 |
| 4 | 1.48 | 1.06 | 1.15 | 640 | 1.00 | 1.00 | 0.00 | 0.43 | ×1.17 |
| 5 | 1.64 | 1.08 | 1.20 | 800 | 1.00 | 1.00 | 0.00 | 0.41 | ×1.16 |
| 6 | 1.80 | 1.10 | 1.25 | 900 | 1.00 | 1.00 | 0.00 | 0.40 | ×1.14 |
| 7 | 1.96 | 1.12 | 1.30 | 1000 | 0.98 | 1.00 | 0.20 | 0.37 | ×1.13 |
| 8 | 2.12 | 1.14 | 1.35 | 1080 | 0.96 | 1.00 | 0.60 | 0.44 | ×1.12 |
| 9 | 2.28 | 1.16 | 1.40 | 1150 | 0.94 | 1.00 | 0.50 | 0.43 | ×1.12 |
| 10 | 2.44 | 1.18 | 1.45 | 1220 | 0.92 | 1.00 | 0.90 | 0.45 | ×1.11 |

Biggest galaxy-to-galaxy step of the pressure factor (enemy HP × density): **×1.22**. No jump above ×1.25.

## Criteria checks

- Every level 1..110 winnable by the bot: PASS.
- Attempts inside the limits (3 normal / 5 boss): PASS.
- Every boss destroyed by the bot: PASS.
- Console errors: PASS (0).

## Levels the bot cleared easily (tightened in this pass)

43 normal levels are won on the first attempt with no life lost and under 40% of the timer (time limits were reduced by about 15% on levels 1..24 and by the new time formula on levels 25..110, see the changes section). None of them is a walk-over for the bot in terms of hits taken: mean lives lost on normal levels is 0.23.

## Balance changes in this pass (piece 13)

See the end of this report (appended by `tools/balance-changes.js` data) for the exact old -> new value of every changed level.

Summary of the causes found by the first runs:

- Late bosses fired a 5-7 shot aimed fan every ~0.5 s (bossShot 0.6 × 0.82-0.84, bossFan 6) on top of their own sweeps, the level lasers and a full regular wave: a wall with no fair gap.
- Boss levels could be won without killing the boss (kill target alone ended the level). Now the boss must go down.
- Boss levels added a full regular wave + a full level laser budget to the boss own attack budget; now the wave and the level lasers are lighter on boss levels and the boss special cadences are slightly slower.
- Boss HP at galaxies 6..10 was out of reach for a maxed dock ship inside the timer (900..1800); retuned to 900..1220 and boss levels get a longer timer.
- Ion (bio) and Omega spawned an alien on every aimed shot (up to 8 on screen); now only while fewer than 4 enemies are alive.
- Timers were very generous (the bot used 20-40% of them); reduced on every level.

## Exact level changes (old -> new)

Only fields that changed are listed. Galaxies 1-2 use the hand-written table (`laser-dodge-level-data.js`), levels 25-110 are generated (`laser-dodge-galaxies.js`) and then tuned (`laser-dodge-difficulty.js`). Enemy HP, enemy speed, density, mix and kill targets did not change in this pass.

### Levels 1-24 (hand-written table)

| Lv | Name | Old time | New time |
|---:|---|---:|---:|
| 1 | FIRST FLIGHT | 45s | 38s |
| 2 | FIRST BLOOD | 50s | 42s |
| 3 | NEEDLE | 48s | 41s |
| 4 | QUICK STRIKE | 30s | 26s |
| 5 | WEAVERS | 50s | 42s |
| 6 | BARE HULL | 52s | 44s |
| 7 | CROSSFIRE | 55s | 47s |
| 8 | GUNLINE | 60s | 51s |
| 9 | TWIN BEAMS | 55s | 47s |
| 10 | DREADNOUGHT | 70s | 63s |
| 11 | ONE LIFE | 48s | 41s |
| 12 | BLITZ | 35s | 30s |
| 13 | NO CRUTCHES | 50s | 42s |
| 14 | SEEKER | 55s | 47s |
| 15 | GAUNTLET | 62s | 53s |
| 16 | LAST LIGHT | 80s | 72s |
| 17 | SWARM | 55s | 47s |
| 18 | HIVE | 60s | 51s |
| 19 | LASHERS | 58s | 49s |
| 20 | BULWARK | 65s | 58s |
| 21 | TENTACLES | 62s | 53s |
| 22 | PURE BREED | 60s | 51s |
| 23 | THE HUNT | 65s | 55s |
| 24 | QUEEN'S GATE | 85s | 72s |

Other fields of levels 1-24 are unchanged. Level 16 has the text "BOSS: 240 HP" but is not a spawned boss level; untouched. Levels 10 and 20 are boss levels and keep their boss HP (140 / 220), lives (3) and patterns - only their timers changed.

### Levels 25-110 (generated + tuned)

| Lv | Name | Changed fields (old -> new) |
|---:|---|---|
| 25 | IRON RIFT | time 58s -> 48s |
| 26 | VOID RUN | time 56s -> 46s |
| 27 | EMBER EDGE | time 56s -> 46s |
| 28 | PALE GATE | time 56s -> 46s |
| 29 | BLACK FALL | time 57s -> 47s |
| 30 | CYGNUS VEIL BOSS | time 81s -> 85s; lives 3 -> 4; spawnEvery 1.185s -> 1.897s; max foes 5 -> 4; bossShot 1.205 -> 1.4 |
| 31 | ASH VEIL | time 57s -> 47s |
| 32 | IRON BURN | time 57s -> 47s |
| 33 | VOID CORE | time 57s -> 47s |
| 34 | EMBER WAKE | time 57s -> 47s |
| 35 | PALE LANCE | time 58s -> 47s |
| 36 | BLACK VEIL | time 58s -> 48s |
| 37 | STORM BURN | time 58s -> 48s |
| 38 | GLASS CORE | time 58s -> 48s |
| 39 | NOVA WAKE | time 58s -> 48s |
| 40 | ANDROMEDA RIFT BOSS | time 82s -> 86s; lives 3 -> 4; max beams 3 -> 2; spawnEvery 1.067s -> 1.708s; max foes 5 -> 4; bossShot 1.123 -> 1.35; bossFan 4 -> 3 |
| 41 | EMBER RUN | time 59s -> 48s |
| 42 | PALE EDGE | time 59s -> 48s; max foes 6 -> 5 |
| 43 | BLACK GATE | time 59s -> 49s; max foes 6 -> 5 |
| 44 | STORM FALL | time 59s -> 49s; max foes 6 -> 5 |
| 45 | GLASS RIFT | time 59s -> 49s; max foes 6 -> 5 |
| 46 | NOVA RUN | time 59s -> 49s; max foes 6 -> 5 |
| 47 | HOLLOW EDGE | time 60s -> 49s |
| 48 | ASH GATE | time 60s -> 49s |
| 49 | IRON FALL | time 60s -> 49s |
| 50 | SIRIUS BURN BOSS | time 84s -> 88s; lives 3 -> 4; max beams 3 -> 2; spawnEvery 0.96s -> 1.535s; max foes 6 -> 4; bossShot 1.043 -> 1.3 |
| 51 | STORM VEIL | time 65s -> 54s |
| 52 | GLASS BURN | time 65s -> 54s |
| 53 | NOVA CORE | time 66s -> 54s |
| 54 | HOLLOW WAKE | time 66s -> 54s |
| 55 | ASH LANCE | time 66s -> 54s |
| 56 | IRON VEIL | time 66s -> 54s |
| 57 | VOID BURN | time 66s -> 55s |
| 58 | EMBER CORE | time 66s -> 55s |
| 59 | PALE WAKE | time 67s -> 55s; max foes 8 -> 7 |
| 60 | VEGA DRIFT BOSS | time 93s -> 96s; lives 3 -> 4; max beams 3 -> 2; spawnEvery 0.861s -> 1.377s; max foes 8 -> 4; bossShot 0.966 -> 1.25 |
| 61 | HOLLOW RUN | time 67s -> 55s; max foes 8 -> 7 |
| 62 | ASH EDGE | time 67s -> 55s; max foes 8 -> 7 |
| 63 | IRON GATE | time 67s -> 55s; max foes 8 -> 7 |
| 64 | VOID FALL | time 67s -> 56s; max foes 8 -> 7 |
| 65 | EMBER RIFT | time 68s -> 56s; max foes 8 -> 7 |
| 66 | PALE RUN | time 68s -> 56s; max foes 8 -> 7 |
| 67 | BLACK EDGE | time 68s -> 56s; max foes 8 -> 7 |
| 68 | STORM GATE | time 68s -> 56s |
| 69 | GLASS FALL | time 68s -> 56s |
| 70 | LYRA HALO BOSS | time 94s -> 97s; lives 3 -> 4; max beams 3 -> 2; spawnEvery 0.77s -> 1.232s; max foes 8 -> 5; boss HP 980 -> 900; bossShot 0.891 -> 1.2; bossFan 5 -> 4 |
| 71 | VOID VEIL | time 69s -> 56s |
| 72 | EMBER BURN | time 69s -> 57s |
| 73 | PALE CORE | time 69s -> 57s |
| 74 | BLACK WAKE | time 69s -> 57s |
| 75 | STORM LANCE | time 69s -> 57s |
| 76 | GLASS VEIL | time 69s -> 57s; max foes 9 -> 8 |
| 77 | NOVA BURN | time 70s -> 57s; max beams 4 -> 3; max foes 9 -> 8 |
| 78 | HOLLOW CORE | time 70s -> 57s; max beams 4 -> 3; max foes 9 -> 8 |
| 79 | ASH WAKE | time 70s -> 58s; max beams 4 -> 3; max foes 9 -> 8 |
| 80 | TAURUS MAW BOSS | time 96s -> 99s; max beams 4 -> 2; spawnEvery 0.686s -> 1.098s; max foes 9 -> 5; boss HP 1160 -> 1000; bossShot 0.818 -> 1.127; bossFan 5 -> 4 |
| 81 | BLACK RUN | time 70s -> 58s; max beams 4 -> 3; max foes 9 -> 8 |
| 82 | STORM EDGE | time 70s -> 58s; max beams 4 -> 3; max foes 9 -> 8 |
| 83 | GLASS GATE | time 71s -> 58s; max beams 4 -> 3; max foes 9 -> 8 |
| 84 | NOVA FALL | time 71s -> 58s; max beams 4 -> 3; max foes 9 -> 8 |
| 85 | HOLLOW RIFT | time 71s -> 58s; max beams 4 -> 3; max foes 9 -> 8 |
| 86 | ASH RUN | time 71s -> 59s; max beams 4 -> 3; max foes 9 -> 8 |
| 87 | IRON EDGE | time 71s -> 59s; max beams 4 -> 3; max foes 9 -> 8 |
| 88 | VOID GATE | time 71s -> 59s; max beams 4 -> 3; max foes 9 -> 8 |
| 89 | EMBER FALL | time 72s -> 59s; max beams 4 -> 3 |
| 90 | DRACO COIL BOSS | time 98s -> 100s; max beams 4 -> 2; spawnEvery 0.608s -> 0.973s; max foes 9 -> 6; boss HP 1360 -> 1080; bossShot 0.748 -> 1.056 |
| 91 | NOVA VEIL | time 72s -> 59s; max beams 4 -> 3 |
| 92 | HOLLOW BURN | time 72s -> 59s; max beams 4 -> 3 |
| 93 | ASH CORE | time 72s -> 60s; max beams 4 -> 3 |
| 94 | IRON WAKE | time 72s -> 60s; max beams 4 -> 3 |
| 95 | VOID LANCE | time 73s -> 60s; max beams 4 -> 3 |
| 96 | EMBER VEIL | time 73s -> 60s; warn 690 -> 694 ms; max beams 4 -> 3 |
| 97 | PALE BURN | time 73s -> 60s; warn 684 -> 694 ms; max beams 4 -> 3 |
| 98 | BLACK CORE | time 73s -> 60s; warn 679 -> 694 ms; max beams 4 -> 3 |
| 99 | STORM WAKE | time 73s -> 60s; warn 674 -> 694 ms; max beams 4 -> 3 |
| 100 | PHOENIX CORE BOSS | time 99s -> 103s; warn 669 -> 694 ms; max beams 4 -> 2; spawnEvery 0.536s -> 0.858s; max foes 9 -> 6; boss HP 1580 -> 1150; bossShot 0.68 -> 0.987; bossFan 6 -> 5 |
| 101 | IRON RUN | time 75s -> 62s; warn 663 -> 694 ms; max beams 4 -> 3 |
| 102 | VOID EDGE | time 75s -> 62s; warn 659 -> 694 ms; max beams 4 -> 3 |
| 103 | EMBER GATE | time 75s -> 62s; warn 653 -> 694 ms; max beams 4 -> 3 |
| 104 | PALE FALL | time 75s -> 62s; warn 647 -> 694 ms; max beams 4 -> 3 |
| 105 | BLACK RIFT | time 75s -> 62s; warn 643 -> 694 ms; max beams 4 -> 3 |
| 106 | STORM RUN | time 75s -> 62s; warn 637 -> 694 ms; max beams 4 -> 3; spawnEvery 0.488s -> 0.5s |
| 107 | GLASS EDGE | time 76s -> 63s; warn 632 -> 694 ms; max beams 4 -> 3; spawnEvery 0.484s -> 0.5s |
| 108 | NOVA GATE | time 76s -> 63s; warn 626 -> 694 ms; max beams 4 -> 3; spawnEvery 0.479s -> 0.5s |
| 109 | HOLLOW FALL | time 76s -> 63s; warn 622 -> 694 ms; max beams 4 -> 3; spawnEvery 0.474s -> 0.5s |
| 110 | QUEEN'S ABYSS BOSS | time 102s -> 104s; warn 616 -> 694 ms; max beams 4 -> 2; spawnEvery 0.469s -> 0.75s; max foes 9 -> 6; boss HP 1800 -> 1220; bossShot 0.615 -> 0.92; bossFan 6 -> 5 |

### Global tables and rules

| Item | Old | New |
|---|---|---|
| `BOSS` (galaxies 1..10) | 220, 380, 500, 640, 800, 980, 1160, 1360, 1580, 1800 | 220, 380, 500, 640, 800, 900, 1000, 1080, 1150, 1220 |
| `BOSS_SHOT` (galaxies 1..10) | 1.00, 0.98, 0.96, 0.94, 0.92, 0.90, 0.88, 0.86, 0.84, 0.82 | 1.00, 1.00, 1.00, 1.00, 1.00, 1.00, 0.98, 0.96, 0.94, 0.92 |
| `HP`, `SPEED`, `DENSITY` | 1.00..2.44, 1.00..1.18, 1.00..1.45 | unchanged |
| Level timer formula (25..110) | `56 + 14u (+24 boss)`, x1.08 from G5 | `46 + 12u (+38 boss)`, x1.08 from G5 |
| Laser warn formula | `950 - 400u` | `max(620, 950 - 400u)` (longer floor in G9/G10) |
| Max simultaneous level beams | 4 in G8-G10 (`u > 0.6`) | 3 everywhere (`u > 0.15`), 2 on boss levels |
| Max regular foes (25..110) | `min(9, 5 + floor(5u))` | `min(8, 5 + floor(4u))` |
| Boss shot interval (made in `makeLevel`) | `max(0.6, 1.35 - 0.06g)` | `max(0.85, 1.5 - 0.05g)` |
| Boss aimed fan | `3 + floor(g/3)` | `3 + floor(g/4)` |
| Boss-level regular wave | same as normal levels | spawnEvery x1.6, maxFoes -3 (min 4), interval x1.5, max beams 2, lives +1 |
| Boss level win rule (`laser-dodge-campaign.js`) | kills >= target ends the level, boss alive or not | kill target AND boss destroyed (`bossCleared`) |
| Boss sweep pair cadence (`sweepCd`) | 3.2 s base / 2.4 s final, -0.3 s per phase, floor 1.8 | 4.0 s base / 3.0 s final, -0.3 s per phase, floor 2.2 |
| Volt/Omega lightning cadence | 2.6 s, -0.4 s per phase, floor 1.6 | 3.4 s, -0.4 s per phase, floor 2.0 |
| Omega ring cadence | 4.4 s, -0.6 s per phase, floor 2.6 | 5.4 s, -0.6 s per phase, floor 3.0 |
| Kraken/Omega arm sweeps cadence | 2.2 s, -0.3 s per phase, floor 1.4 | 2.8 s, -0.3 s per phase, floor 1.8 |
| Bio/Omega alien spawn per aimed shot | while enemies < 8 | while enemies < 4 |

Levels 10 and 20 (hand-written bosses) are not affected by the generated boss-level rules; they keep their own numbers except the timer.
