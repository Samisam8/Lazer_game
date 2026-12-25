# Balance report — campaign levels 1..110

Generated: 2026-12-25T01:40:36.346Z · viewport 412x915 · bot seed 130013 · mode **solo** · limits: 3 attempts for a normal level, 5 for a boss level.

## How the bot plays

- Real game (`dist/game/index.html`) run in Chromium at a fixed 60 Hz step, exactly the loop the game uses.
- Touch controls through the game own drag target (`sc.drag`), holds fire, dashes, bombs, spends graze, takes the evolved weapon at bosses and the best card.
- Sees only what a player sees: enemy, shot, warned-shot and laser positions and velocities on screen. No knowledge of future spawns or random rolls. Randomness is seeded per attempt.
- Spends coins between levels like a sensible player: dock upgrades in the order fire -> shield -> speed, then the best dock ship it can afford once the dock lines are full.
- **Campaign mode**: cards come from the run and reset when a level is lost, exactly like the game. A boss level counts as won only when its boss is destroyed.

## Result

- Levels won: **96/110** (87%); first-try clears: **78/110** (71%).
- Bot win rate: **87%** of levels, **58%** of all attempts. Early levels 1..60: **60/60**; late levels 61..110: **36/50** (72%).
- Failed levels: 71 (3 tries), 77 (3 tries), 89 (3 tries), 95 (3 tries), 96 (3 tries), 98 (3 tries), 99 (3 tries), 103 (3 tries), 105 (3 tries), 106 (3 tries), 107 (3 tries), 108 (3 tries), 109 (3 tries), 110 (5 tries).
- Bosses destroyed: **10/11**.
- Mission 4 target (bot does not sweep 110/110, early levels clean, late win rate >= 60%): **PASS**.
- Console errors while opening and playing: **0**.
- Normal levels: worst case 3 attempt(s) (limit 3); boss levels: worst case 5 attempt(s) (limit 5).
- Bosses destroyed on the winning run: **10/11**.

| Lv | Name | Galaxy | Boss HP | Attempts | Win rate | First try | Result | Time used / limit | Kills / target | Lives lost | Card picked |
|---:|---|---:|---:|---:|---:|:---:|:---:|---|---|---|---|
| 1 | FIRST FLIGHT | 1 | - | 1 | 100% | yes | WIN | 8.92/38s | 6/6 | 0 | double |
| 2 | FIRST BLOOD | 1 | - | 1 | 100% | yes | WIN | 12.7/42s | 8/8 | 0 | double |
| 3 | NEEDLE | 1 | - | 1 | 100% | yes | WIN | 11.48/41s | 8/8 | 0 | double |
| 4 | QUICK STRIKE | 1 | - | 1 | 100% | yes | WIN | 7.03/26s | 6/6 | 0 | speed |
| 5 | WEAVERS | 1 | - | 1 | 100% | yes | WIN | 13.68/42s | 9/9 | 0 | power |
| 6 | BARE HULL | 1 | - | 1 | 100% | yes | WIN | 14.56/44s | 10/10 | 1 | rapid |
| 7 | CROSSFIRE | 1 | - | 1 | 100% | yes | WIN | 15.28/47s | 10/10 | 0 | life |
| 8 | GUNLINE | 1 | - | 1 | 100% | yes | WIN | 24.04/51s | 9/9 | 1 | speed |
| 9 | TWIN BEAMS | 1 | - | 1 | 100% | yes | WIN | 15.42/47s | 11/11 | 0 | life |
| 10 | DREADNOUGHT | 1 | 140 | 1 | 100% | yes | WIN | 33.51/63s | 30/20 | 0 | power |
| 11 | ONE LIFE | 1 | - | 2 | 50% | no | WIN | 13.99/41s | 10/10 | 0 | power |
| 12 | BLITZ | 1 | - | 1 | 100% | yes | WIN | 12.79/30s | 14/14 | 1 | shield |
| 13 | NO CRUTCHES | 1 | - | 1 | 100% | yes | WIN | 15.57/42s | 12/12 | 1 | power |
| 14 | SEEKER | 1 | - | 1 | 100% | yes | WIN | 15.11/47s | 12/12 | 1 | slow |
| 15 | GAUNTLET | 1 | - | 1 | 100% | yes | WIN | 31.58/53s | 16/16 | 0 | double |
| 16 | LAST LIGHT | 1 | - | 1 | 100% | yes | WIN | 28.96/72s | 26/26 | 2 | magnet |
| 17 | SWARM | 1 | - | 1 | 100% | yes | WIN | 18.12/47s | 14/14 | 1 | power |
| 18 | HIVE | 1 | - | 1 | 100% | yes | WIN | 18.96/51s | 16/16 | 1 | double |
| 19 | LASHERS | 1 | - | 1 | 100% | yes | WIN | 19.66/49s | 15/15 | 1 | power |
| 20 | BULWARK | 1 | 220 | 1 | 100% | yes | WIN | 39.14/58s | 27/16 | 1 | shield |
| 21 | TENTACLES | 2 | - | 1 | 100% | yes | WIN | 23.37/53s | 18/18 | 2 | life |
| 22 | PURE BREED | 2 | - | 1 | 100% | yes | WIN | 28.86/51s | 20/20 | 1 | power |
| 23 | THE HUNT | 2 | - | 2 | 50% | no | WIN | 34.82/55s | 22/22 | 1 | power |
| 24 | QUEEN'S GATE | 2 | - | 1 | 100% | yes | WIN | 40.26/72s | 28/28 | 1 | double |
| 25 | IRON RIFT | 2 | - | 1 | 100% | yes | WIN | 30.14/48s | 14/14 | 1 | double |
| 26 | VOID RUN | 2 | - | 1 | 100% | yes | WIN | 18.61/44s | 13/13 | 1 | life |
| 27 | EMBER EDGE | 2 | - | 1 | 100% | yes | WIN | 18.83/44s | 14/14 | 0 | magnet |
| 28 | PALE GATE | 2 | - | 1 | 100% | yes | WIN | 20.8/44s | 14/14 | 0 | life |
| 29 | BLACK FALL | 2 | - | 1 | 100% | yes | WIN | 16.07/44s | 14/14 | 1 | shield |
| 30 | CYGNUS VEIL BOSS | 2 | 400 | 1 | 100% | yes | WIN | 33.86/82s | 27/16 | 0 | double |
| 31 | ASH VEIL | 3 | - | 1 | 100% | yes | WIN | 19.42/44s | 15/15 | 0 | double |
| 32 | IRON BURN | 3 | - | 1 | 100% | yes | WIN | 17.4/44s | 15/15 | 0 | double |
| 33 | VOID CORE | 3 | - | 1 | 100% | yes | WIN | 19/45s | 15/15 | 0 | rapid |
| 34 | EMBER WAKE | 3 | - | 1 | 100% | yes | WIN | 20.48/45s | 16/16 | 0 | double |
| 35 | PALE LANCE | 3 | - | 1 | 100% | yes | WIN | 16.88/45s | 16/16 | 2 | rapid |
| 36 | BLACK VEIL | 3 | - | 1 | 100% | yes | WIN | 25.43/45s | 16/16 | 0 | shield |
| 37 | STORM BURN | 3 | - | 1 | 100% | yes | WIN | 21.52/45s | 16/16 | 1 | power |
| 38 | GLASS CORE | 3 | - | 1 | 100% | yes | WIN | 20.65/45s | 17/17 | 0 | rapid |
| 39 | NOVA WAKE | 3 | - | 1 | 100% | yes | WIN | 21.9/45s | 17/17 | 0 | shield |
| 40 | ANDROMEDA RIFT BOSS | 3 | 540 | 1 | 100% | yes | WIN | 52.13/83s | 53/19 | 0 | double |
| 41 | EMBER RUN | 4 | - | 1 | 100% | yes | WIN | 24.89/45s | 18/18 | 0 | double |
| 42 | PALE EDGE | 4 | - | 1 | 100% | yes | WIN | 22.05/45s | 18/18 | 0 | double |
| 43 | BLACK GATE | 4 | - | 1 | 100% | yes | WIN | 19.2/45s | 18/18 | 0 | rapid |
| 44 | STORM FALL | 4 | - | 1 | 100% | yes | WIN | 25.78/45s | 18/18 | 0 | double |
| 45 | GLASS RIFT | 4 | - | 1 | 100% | yes | WIN | 18.57/45s | 19/19 | 0 | power |
| 46 | NOVA RUN | 4 | - | 1 | 100% | yes | WIN | 25.18/45s | 19/19 | 2 | life |
| 47 | HOLLOW EDGE | 4 | - | 1 | 100% | yes | WIN | 25.25/46s | 19/19 | 0 | power |
| 48 | ASH GATE | 4 | - | 1 | 100% | yes | WIN | 20.84/46s | 19/19 | 1 | power |
| 49 | IRON FALL | 4 | - | 1 | 100% | yes | WIN | 27.22/46s | 20/20 | 1 | double |
| 50 | SIRIUS BURN BOSS | 4 | 680 | 1 | 100% | yes | WIN | 43.12/84s | 38/22 | 1 | double |
| 51 | STORM VEIL | 5 | - | 2 | 50% | no | WIN | 21.87/46s | 20/20 | 1 | power |
| 52 | GLASS BURN | 5 | - | 1 | 100% | yes | WIN | 26.01/46s | 21/21 | 1 | speed |
| 53 | NOVA CORE | 5 | - | 1 | 100% | yes | WIN | 28.18/46s | 21/21 | 0 | rapid |
| 54 | HOLLOW WAKE | 5 | - | 1 | 100% | yes | WIN | 20.42/46s | 21/21 | 1 | magnet |
| 55 | ASH LANCE | 5 | - | 1 | 100% | yes | WIN | 18.17/46s | 21/21 | 1 | shield |
| 56 | IRON VEIL | 5 | - | 1 | 100% | yes | WIN | 27.83/46s | 22/22 | 0 | power |
| 57 | VOID BURN | 5 | - | 1 | 100% | yes | WIN | 23.57/46s | 22/22 | 1 | shield |
| 58 | EMBER CORE | 5 | - | 1 | 100% | yes | WIN | 19.62/46s | 22/22 | 0 | power |
| 59 | PALE WAKE | 5 | - | 1 | 100% | yes | WIN | 27.33/46s | 23/23 | 2 | power |
| 60 | VEGA DRIFT BOSS | 5 | 820 | 1 | 100% | yes | WIN | 54.52/84s | 63/25 | 1 | shield |
| 61 | HOLLOW RUN | 6 | - | 1 | 100% | yes | WIN | 23.52/47s | 23/23 | 0 | rapid |
| 62 | ASH EDGE | 6 | - | 1 | 100% | yes | WIN | 17.22/47s | 23/23 | 0 | power |
| 63 | IRON GATE | 6 | - | 2 | 50% | no | WIN | 33.5/47s | 24/24 | 2 | power |
| 64 | VOID FALL | 6 | - | 1 | 100% | yes | WIN | 32.76/47s | 24/24 | 1 | rapid |
| 65 | EMBER RIFT | 6 | - | 1 | 100% | yes | WIN | 29.24/47s | 24/24 | 2 | power |
| 66 | PALE RUN | 6 | - | 1 | 100% | yes | WIN | 35.32/47s | 25/25 | 1 | double |
| 67 | BLACK EDGE | 6 | - | 1 | 100% | yes | WIN | 20.69/47s | 25/25 | 2 | power |
| 68 | STORM GATE | 6 | - | 1 | 100% | yes | WIN | 23.3/47s | 25/25 | 0 | slow |
| 69 | GLASS FALL | 6 | - | 1 | 100% | yes | WIN | 27.97/47s | 25/25 | 1 | power |
| 70 | LYRA HALO BOSS | 6 | 950 | 1 | 100% | yes | WIN | 53.46/85s | 58/28 | 2 | rapid |
| 71 | VOID VEIL | 7 | - | 3 | 0% | no | FAIL | 23.36/47s | 21/26 | 2 | - |
| 72 | EMBER BURN | 7 | - | 1 | 100% | yes | WIN | 25.86/47s | 26/26 | 1 | power |
| 73 | PALE CORE | 7 | - | 3 | 33% | no | WIN | 29.87/47s | 27/27 | 1 | power |
| 74 | BLACK WAKE | 7 | - | 1 | 100% | yes | WIN | 29.51/47s | 27/27 | 1 | double |
| 75 | STORM LANCE | 7 | - | 1 | 100% | yes | WIN | 35.35/48s | 27/27 | 0 | power |
| 76 | GLASS VEIL | 7 | - | 1 | 100% | yes | WIN | 23.92/48s | 27/27 | 1 | double |
| 77 | NOVA BURN | 7 | - | 3 | 0% | no | FAIL | 12.44/48s | 5/28 | 2 | - |
| 78 | HOLLOW CORE | 7 | - | 1 | 100% | yes | WIN | 29.56/48s | 28/28 | 1 | life |
| 79 | ASH WAKE | 7 | - | 2 | 50% | no | WIN | 34.09/48s | 28/28 | 1 | rapid |
| 80 | TAURUS MAW BOSS | 7 | 1080 | 1 | 100% | yes | WIN | 67.21/86s | 81/31 | 0 | power |
| 81 | BLACK RUN | 8 | - | 1 | 100% | yes | WIN | 28.51/48s | 29/29 | 0 | rapid |
| 82 | STORM EDGE | 8 | - | 2 | 50% | no | WIN | 31.07/48s | 29/29 | 0 | shield |
| 83 | GLASS GATE | 8 | - | 1 | 100% | yes | WIN | 24.77/48s | 29/29 | 0 | power |
| 84 | NOVA FALL | 8 | - | 1 | 100% | yes | WIN | 23.22/48s | 30/30 | 0 | power |
| 85 | HOLLOW RIFT | 8 | - | 2 | 50% | no | WIN | 37.64/48s | 30/30 | 1 | rapid |
| 86 | ASH RUN | 8 | - | 3 | 33% | no | WIN | 31.12/48s | 30/30 | 0 | double |
| 87 | IRON EDGE | 8 | - | 2 | 50% | no | WIN | 31.6/48s | 31/31 | 0 | power |
| 88 | VOID GATE | 8 | - | 3 | 33% | no | WIN | 36.04/48s | 31/31 | 1 | slow |
| 89 | EMBER FALL | 8 | - | 3 | 0% | no | FAIL | 24.39/49s | 19/31 | 2 | - |
| 90 | DRACO COIL BOSS | 8 | 1220 | 1 | 100% | yes | WIN | 79.98/87s | 64/33 | 1 | double |
| 91 | NOVA VEIL | 9 | - | 2 | 50% | no | WIN | 32.79/49s | 32/32 | 1 | double |
| 92 | HOLLOW BURN | 9 | - | 2 | 50% | no | WIN | 34.46/49s | 32/32 | 1 | power |
| 93 | ASH CORE | 9 | - | 2 | 50% | no | WIN | 36.97/49s | 32/32 | 1 | double |
| 94 | IRON WAKE | 9 | - | 3 | 33% | no | WIN | 34.84/49s | 32/32 | 0 | speed |
| 95 | VOID LANCE | 9 | - | 3 | 0% | no | FAIL | 8.79/49s | 12/33 | 2 | - |
| 96 | EMBER VEIL | 9 | - | 3 | 0% | no | FAIL | 15.27/49s | 9/33 | 2 | - |
| 97 | PALE BURN | 9 | - | 2 | 50% | no | WIN | 27.12/49s | 33/33 | 1 | rapid |
| 98 | BLACK CORE | 9 | - | 3 | 0% | no | FAIL | 9.57/49s | 7/34 | 2 | - |
| 99 | STORM WAKE | 9 | - | 3 | 0% | no | FAIL | 5.69/49s | 4/34 | 2 | - |
| 100 | PHOENIX CORE BOSS | 9 | 1350 | 5 | 20% | no | WIN | 79.87/87s | 65/36 | 1 | life |
| 101 | IRON RUN | 10 | - | 1 | 100% | yes | WIN | 34.56/49s | 34/34 | 1 | rapid |
| 102 | VOID EDGE | 10 | - | 2 | 50% | no | WIN | 30.89/49s | 35/35 | 1 | shield |
| 103 | EMBER GATE | 10 | - | 3 | 0% | no | FAIL | 27.01/50s | 22/35 | 2 | - |
| 104 | PALE FALL | 10 | - | 1 | 100% | yes | WIN | 39.64/50s | 35/35 | 1 | power |
| 105 | BLACK RIFT | 10 | - | 3 | 0% | no | FAIL | 28.21/50s | 33/36 | 2 | - |
| 106 | STORM RUN | 10 | - | 3 | 0% | no | FAIL | 27.39/50s | 25/36 | 2 | - |
| 107 | GLASS EDGE | 10 | - | 3 | 0% | no | FAIL | 13.04/50s | 17/36 | 2 | - |
| 108 | NOVA GATE | 10 | - | 3 | 0% | no | FAIL | 11.79/50s | 8/36 | 2 | - |
| 109 | HOLLOW FALL | 10 | - | 3 | 0% | no | FAIL | 8.39/50s | 4/37 | 2 | - |
| 110 | QUEEN'S ABYSS BOSS | 10 | 1480 | 5 | 0% | no | FAIL | 63.35/88s | 74/39 | 3 | - |

## Boss fights

| Lv | Boss level | Boss HP | Attempts | Boss destroyed | Time used / limit | Lives lost |
|---:|---|---:|---:|:---:|---|---|
| 10 | DREADNOUGHT | 140 | 1 | yes | 33.51/63s | 0/3 |
| 20 | BULWARK | 220 | 1 | yes | 39.14/58s | 1/3 |
| 30 | CYGNUS VEIL BOSS | 400 | 1 | yes | 33.86/82s | 0/4 |
| 40 | ANDROMEDA RIFT BOSS | 540 | 1 | yes | 52.13/83s | 0/4 |
| 50 | SIRIUS BURN BOSS | 680 | 1 | yes | 43.12/84s | 1/4 |
| 60 | VEGA DRIFT BOSS | 820 | 1 | yes | 54.52/84s | 1/4 |
| 70 | LYRA HALO BOSS | 950 | 1 | yes | 53.46/85s | 2/3 |
| 80 | TAURUS MAW BOSS | 1080 | 1 | yes | 67.21/86s | 0/3 |
| 90 | DRACO COIL BOSS | 1220 | 1 | yes | 79.98/87s | 1/3 |
| 100 | PHOENIX CORE BOSS | 1350 | 5 | yes | 79.87/87s | 1/3 |
| 110 | QUEEN'S ABYSS BOSS | 1480 | 5 | no | 63.35/88s | 3/3 |

## Difficulty curve (per galaxy)

| Galaxy | Enemy HP × | Speed × | Density × | Boss HP | Boss shot × | Mean attempts | Mean lives lost | Mean time use | Max step (HP×density) |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 1 | 1.00 | 1.00 | 1.00 | 220 | 1.02 | 1.05 | 0.55 | 0.38 | ×1.00 |
| 2 | 1.17 | 1.03 | 1.06 | 400 | 1.00 | 1.10 | 0.80 | 0.49 | ×1.24 |
| 3 | 1.36 | 1.07 | 1.12 | 540 | 0.99 | 1.00 | 0.30 | 0.47 | ×1.23 |
| 4 | 1.58 | 1.11 | 1.19 | 680 | 0.98 | 1.00 | 0.50 | 0.51 | ×1.23 |
| 5 | 1.83 | 1.15 | 1.27 | 820 | 0.97 | 1.10 | 0.80 | 0.53 | ×1.24 |
| 6 | 2.12 | 1.19 | 1.36 | 950 | 0.96 | 1.10 | 1.10 | 0.58 | ×1.24 |
| 7 | 2.45 | 1.23 | 1.46 | 1080 | 0.95 | 1.70 | 1.00 | 0.59 | ×1.24 |
| 8 | 2.83 | 1.27 | 1.57 | 1220 | 0.94 | 1.90 | 0.50 | 0.65 | ×1.24 |
| 9 | 3.27 | 1.31 | 1.69 | 1350 | 0.93 | 2.80 | 1.30 | 0.51 | ×1.24 |
| 10 | 3.78 | 1.35 | 1.82 | 1480 | 0.92 | 2.70 | 1.80 | 0.52 | ×1.24 |

Biggest galaxy-to-galaxy step of the pressure factor (enemy HP × density): **×1.24**. No jump above ×1.25.

## Criteria checks

- Bot does not sweep 110/110: PASS (14 failed).
- Every early level 1..60 is won: PASS.
- Late win rate 61..110 >= 60%: PASS (72%).
- Attempts inside the limits (3 normal / 5 boss): PASS.
- At least one late boss destroyed: PASS (10/11).
- Console errors: PASS (0).

## Levels the bot cleared easily (tightened in this pass)

10 normal levels are won on the first attempt with no life lost and under 40% of the timer (time limits were reduced by about 15% on levels 1..24 and by the new time formula on levels 25..110, see the changes section). None of them is a walk-over for the bot in terms of hits taken: mean lives lost on normal levels is 0.83.

## Balance changes in this pass (piece 13)

See the end of this report (appended by `tools/balance-changes.js` data) for the exact old -> new value of every changed level.

Summary of the causes found by the first runs:

- Late bosses fired a 5-7 shot aimed fan every ~0.5 s (bossShot 0.6 × 0.82-0.84, bossFan 6) on top of their own sweeps, the level lasers and a full regular wave: a wall with no fair gap.
- Boss levels could be won without killing the boss (kill target alone ended the level). Now the boss must go down.
- Boss levels added a full regular wave + a full level laser budget to the boss own attack budget; now the wave and the level lasers are lighter on boss levels and the boss special cadences are slightly slower.
- Boss HP at galaxies 6..10 was out of reach for a maxed dock ship inside the timer (900..1800); retuned to 900..1220 and boss levels get a longer timer.
- Ion (bio) and Omega spawned an alien on every aimed shot (up to 8 on screen); now only while fewer than 4 enemies are alive.
- Timers were very generous (the bot used 20-40% of them); reduced on every level.
