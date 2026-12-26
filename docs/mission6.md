# Mission 6 — First minute + share card + clear result goal

Cache keys in `index.html`: `?v=10` on every game script (78 places, none left on `?v=9`).
The Playgama bridge, the balance numbers (bot 96 ± 3) and the 3D chest / feel work from mission 5 are not touched.

## 1. The first minute (level 1, new player)

| Moment | What happens | Code |
| --- | --- | --- |
| 0.0 s | PLAY starts the run at once: mode `play`, `introT = 0`, intro overlay hidden, timer and auto-fire run. | `laser-dodge-first10.js` |
| 0.0 s | One small hint only: a 34 px pill at the bottom edge (`y = H - 42`, between DASH and BOMB, under the ship) with a tiny hand icon and **DRAG TO MOVE** / اسحب للتحرك / GLISSE POUR BOUGER / ARRASTRA PARA MOVER. The old first-fly text hint is suppressed. | `laser-dodge-tutorial.js` |
| 1.5 s | First enemy: the quick scout near the ship (`hp = 1`, one hit), with boom, ring, shake and flash. No other enemy can spawn before it. | `laser-dodge-first10.js` (`FOE_DELAY = 1.5`) |
| 3.0 s | First orb: one step (30–56 px) to the side of the ship, 150 px above it, so it is grabbed within about a second. Regular orb timer starts at 3.0 s on level 1. | `laser-dodge-first10.js` (`ORB_DELAY = 3.0`) |
| < 10 s | First small success: the first kill and the first score points land around 1.5–2 s. | auto-fire |

Hint rules (`laser-dodge-tutorial.js`):
- hides at once when the player really moves (drag ≥ 10 px or ship move ≥ 16 px) and is saved (`laserdash.tutorial.v1 = 1`) — it never returns;
- one tap (down + up without moving) skips it for the current run without saving, so it comes back next run until the player moves;
- 8 s without input hides it and saves it (the hint never blocks play);
- it sits at the bottom edge (`top > 0.9 H`), 34 px tall and under 300 px wide, so the play field stays clear.

## 2. Share card (1080 × 1080)

The result card button is **SHARE** (شارك / PARTAGER / COMPARTIR) with the share glyph. On tap `LDD.share.score(sc)` builds a real 1080 × 1080 PNG on a canvas (`laser-dodge-share.js`):

- SAKKA LABS logo (real brand image `assets/brand/sakka-labs.webp`, screen-blended; text logo if it cannot load);
- **LASER DODGE & DASH** title and the stage reached (`STAGE 3 · NEEDLE`, or DAILY CHALLENGE / WEEKLY CHALLENGE / ENDLESS · WAVE n);
- the score (auto-fit huge number), personal best (`BEST …`);
- the equipped ship picture (first 96 px frame of the equipped skin sheet, glow in the skin colour; vector fallback ship if the picture cannot load) and the ship name;
- footer link `samisam8.github.io/Lazer_game` and `CAN YOU BEAT ME?`.

Delivery:
- phone with Web Share for files → `navigator.share({ files: [lazer-dodge-card.png], title, text })`;
- cancel (`AbortError`) → no counter bump, no download;
- no file share (desktop, old browser) → the PNG is downloaded (`a[download]`);
- no canvas at all → old text copy fallback.

Counter (no server, no login):
- key `laserdash.shared.v1` stores the number of cards shared/downloaded as a plain integer;
- the button switches to **CARD SHARED ×N** (شاركت بطاقتك ×N / CARTE PARTAGÉE ×N / TARJETA COMPARTIDA ×N) for ~2.6 s, then back to SHARE;
- `LDD.share.state()` returns `{ count, key, keyValue, shared, last, label, file, size, login:false }`;
- `LDD.share.makeCard(sc)` / `LDD.share.cardMeta(sc)` are available for tests; `feel.endState().share` exposes label, icon, count, last.

No login prompt, no prompt/alert/confirm, no network call in the flow.

## 3. Clear result goal (one honest line)

`LDD.resultGoal(sc, win)` in `laser-dodge-feel.js` paints one line under the stage line (y = 131, above the rule, auto-shrinks to fit):

- fewer than 3 stages open (dock still locked): **FINISH 1 MORE STAGE TO UNLOCK THE DOCK** or **FINISH N MORE STAGES TO UNLOCK THE DOCK** — N = `3 − levels.unlocked` (the real number that unlocks the dock);
- campaign win: **NEXT STAGE: {n+1} {name} — {pts} PTS TO BEAT** where `{pts}` = saved best of the next stage + 1, or **NEXT STAGE: {n+1} {name} — NO BEST YET** when that stage has no score;
- campaign loss: same line for the stage being retried (its own saved best + 1, or NO BEST YET);
- last stage: **ALL 110 STAGES CLEARED**;
- outside campaign: **NEXT GOAL: {text}** from `LDD.goal.compute()` (the real menu goal).

Every number comes from saved data (`laserdash.levels.v1`, `LDD.goal.compute()`); nothing is invented. Arabic / French / Spanish strings are in `laser-dodge-i18n.js`.

## 4. Tests

- `.pw/test-firstminute.mjs` (412 × 915 and 1280 × 800, fresh profile): PLAY starts play at once; one small hint at the bottom edge, 8 s, old hint hidden; play timer/world run during the hint; first enemy at ~1.5 s (measured 1517 ms); first orb at ~3.0 s (3017 ms); first kill/score before 10 s; hint hides on move and is saved; tap skip not saved; 8 s timeout saves; zero console errors; screenshots.
- `.pw/test-share.mjs` (412 × 915 and 1280 × 800): real PNG 1080 × 1080 (header + downloaded file bytes > 0, ≈ 820 KB), card meta (SAKKA LABS, stage, score, best, equipped ship, link, logo/ship loaded, no login); Web Share with the PNG file; cancel does not bump; download path bumps `laserdash.shared.v1`; label CARD SHARED ×N; goal line for locked profile, next stage with real best (500 → 501, 1200 → 1201), no best yet, loss, non-campaign next goal, Arabic; truthful switch after the dock unlocks.
- `.pw/test-tutorial.mjs` updated to the new hint (small bottom pill, 8 s, tap skip, move saves, timeout saves, i18n).
- `.pw/test-access-share.mjs` updated to the new SHARE card flow (file share / PNG download, CARD SHARED ×N label).
- `.pw/test-playgama.mjs` checks `?v=10`.

## 5. Regression (all PASS)

feel, first10, firstminute, share, tutorial, motion, shop, wide, endcard, booster, dailych, dailydeal, goal, crazy, bossrush, guardian, revive, cockpit, chest3d, access-share, perf, playgama, balance.

## 6. Builds

- `dist/offline` + `dist/lazer-dodge-offline.zip` (2,795,245 bytes), rebuilt with `node tools/build-offline.mjs`.
- `dist/lazer-dodge-playgama.zip` rebuilt from the repo root.
- Live: https://samisam8.github.io/Lazer_game/?v=10
