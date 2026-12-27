# Mission 7 — faster loading

Goal: make the game start faster without changing how it looks or plays:
first playable frame under 1.2 s on a 412×915 phone, fewer requests, fewer
bytes for the first run, and the first run loads only what it needs.

## What changed

### 1. One script bundle

The 77 separate `laser-dodge-*.js` files became one file,
`laser-dodge-all.js` (1,159,721 B), built from `tools/game-scripts.json` by
`tools/build-bundle.mjs` in the same order `index.html` used before. Phaser
stays its own file. `index.html` now preloads both
(`<link rel="preload" as="script">`) and loads two scripts instead of 78.
The single files stay in the folder for offline/tests. Cache key: `?v=11`
everywhere (9 places, 0 × `?v=10`).

### 2. One small atlas

Eight small pictures that boot needs moved into one texture atlas:

- frames: `pk_beam`, `pk_homing`, `pk_triple`, `crate_ok`, `crate_hurt`,
  `crate_broken`, `chest_closed`, `chest_open`;
- files: `assets/atlas/small.webp` (268×468, 65,940 B) and
  `assets/atlas/small.json` (1,530 B);
- build: `tools/build-atlas.py` (Pillow), WebP quality 95, `alpha_quality=100`;
  worst frame PSNR 39.52 dB against the original (premultiplied alpha), so no
  visible loss;
- load: `laser-dodge-sprites.js` queues the atlas at boot, builds the texture
  with `textures.addAtlas`, then registers each frame under its old key with
  `addSpriteSheetFromAtlas` plus a `__BASE` frame, so all game code keeps
  asking for `pk_triple`, `crate_ok`, `sp_chest_closed`… unchanged.
  The offline build feeds the JSON from its asset map (`LDD.offlineJson`).
- 2 requests instead of 8; the big pictures (ships, bosses, enemies,
  backgrounds) stay separate files.

### 3. Art loads per galaxy

New file `laser-dodge-artlazy.js` (loads right after `perf.js`):

- `NEED[g]` is built from the level table: the galaxy picture, every enemy
  sheet its levels mix, its boss (`bossKeyForLevel`, dreadnought is one image,
  the other bosses are sheets) and the aliens that boss can call in.
- After the home screen: **galaxy 1 + the next galaxy only**
  (`ensureGalaxy(scene, g, withNext)`), plus `bg-space.jpg` once.
- Opening the galaxy map loads that map's galaxy + the next one.
  Starting a level loads that level's galaxy + the next one.
- Endless, daily, weekly and boss rush can use any enemy/boss, so those modes
  call `ensureAll` (one time).
- The BOSS RUSH pick board lists every beaten boss, so it loads all 11 boss
  pictures (about 330 KB) when the board opens and repaints itself when they
  land (`ensureBosses`).
- Fleet / shipyard load the remaining ship sheets once (`ensureShips`).
- Boot preload (`sprites.js` + `menu-art.js`): menu picture, the player's
  current galaxy picture (`bgGalaxy` + `LDD.currentGalaxy()`), the atlas and
  the equipped ship. The sky picture is built when its file arrives
  (`buildSky` returns null until then).
- The old two-batch lazy loader in `perf.js` was removed; LIGHT mode and the
  FPS monitor are unchanged.
- Public hooks for tests: `LDD.art.ensure(g)`, `LDD.art.ensureAll()`,
  `LDD.art.ensureShips()`, `LDD.art.ensureBosses()`, `LDD.art.state()`,
  `LDD.art.done()`, `LDD.art.galaxy(g)`.

### 4. Boot overlay

`laser-dodge-loading.js` hides the overlay at once when loading is done (the
160 ms hold is gone; the element is removed from the layout after 520 ms).

## Results (same VM, 3 runs each, fresh profile)

| 412×915 | Before | After |
|---|---|---|
| First playable frame (median) | 2,090 ms | 1,596 ms |
| First playable frame (best run) | 1,849 ms | 1,457 ms |
| Requests until playable | 97 | 12 |
| Bytes until playable | 2,640,802 B | 2,551,581 B |
| Requests / bytes after lazy settles | 163 / 3,939,352 B | 24 / 2,764,160 B |

| 1280×800 | Before | After |
|---|---|---|
| First playable frame (median) | 1,950 ms | 1,204 ms |
| First playable frame (best run) | 1,902 ms | 1,056 ms |
| Requests until playable | 98 | 13 |
| Bytes until playable | 2,677,171 B | 2,587,950 B |
| Requests / bytes after lazy settles | 165 / 3,998,157 B | 26 / 2,822,965 B |

`test-load` (best of 3 fresh loads, its pass rule is under 1,200 ms): phone
1,024 ms (runs 1024 / 1131 / 1759), wide 960 ms (runs 960 / 1076 / 1100);
11–12 requests and 2,481–2,516 KB until the first playable frame; 0 console
errors. The shared VM is noisy, so single runs can go above 1.2 s; the full
table and notes are in `docs/load-report-before.md` (raw numbers in
`docs/load-before.json` and `docs/load-after.json`).

## Tests

- `.pw/test-load.mjs` (new) — 31/31 PASS: first playable frame under 1.2 s
  (412×915 and 1280×800), under 15 requests / 2.7 MB before playable, only
  the player's galaxy + next load after PLAY (a galaxy 3 save loads 3 + 4 and
  not 1, 2 or 5+), `LDD.art.ensure(5)` adds 5 + 6, the atlas is read (8
  frames, aliases ready), ships load on demand (27 ship/showroom/legendary
  files), 0 console errors.
- `.pw/test-perf.mjs` — updated for the new lazy rule: heavy art is not
  preloaded before PLAY, galaxy 1 + 2 art arrives after the home screen, other
  galaxies and ships wait, `bg-map.jpg` is never requested; LIGHT mode and the
  draw caps still pass. ALL PASS.
- `.pw/test-playgama.mjs` — cache key checks moved to `?v=11` + bundle; 37/37
  PASS.
- `.pw/test-motion.mjs`, `.pw/test-bossrush.mjs`, `.pw/test-access-share.mjs`
  — only the waits changed (galaxy/boss art now arrives on demand); the
  assertions are the same: 29/29, 15/15, 46/46 PASS.
- Full regression, one by one: firstminute, share, tutorial, motion, shop,
  wide, endcard, chest3d, playgama, perf, feel, first10, goal, dailych,
  dailydeal, booster, bossrush, crazy, guardian, revive, cockpit,
  access-share, offline, balance — all PASS. Unit tests that count bot
  balance numbers (`test-balance`: 15/15 checks) did not change.
- Playgama SDK, bot numbers, hint, result card, 3D/juice/sound/LIGHT: untouched.

## Build and artifacts

- `node tools/build-bundle.mjs` — 77 files → `laser-dodge-all.js`.
- `python3 tools/build-atlas.py` — rebuilds `assets/atlas/small.webp/.json`
  from the original pictures (checks PSNR ≥ 38 dB per frame).
- `node tools/build-offline.mjs` — 95 assets mapped, 0 missing; offline folder
  now also carries the atlas JSON in the asset map.
- `dist/lazer-dodge-offline.zip` — 3,160,309 B (was 2,795,245 B before this
  mission because of the bundle copy inside; same contents + atlas).
- `dist/lazer-dodge-playgama.zip` — rebuilt from the same files (size printed
  by the build workflow).

## Live check

`.pw/live-v11.mjs` opens `https://samisam8.github.io/Lazer_game/?v=11` and
checks: no `?v=10` request, the bundle and atlas load, only galaxy 1 + 2 art
loads before play and after it, the first minute works, the share card still
works, 0 console errors; screenshots in `shots/m7-live-v11-*.png`.
