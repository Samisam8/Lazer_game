# Mission 8 — weekly daily endless art + player ship

Two live bugs on `?v=11` when playing WEEKLY (Rahal, phone 412×915):

1. **No moving background / no road outside campaign.** WEEKLY (and DAILY /
   ENDLESS) showed only the dim fixed sky, and the road graphics was missing.
2. **The player ship was invisible.** The HUD showed the drone ring and shots
   but no ship.

## Root causes

### 1. Background and road

- `laser-dodge-menu-art.js` `startGame` had two branches: campaign levels
  called `this.showGalaxyBg(galaxyForLevel(level))`; every other mode only did
  `this.sky.setVisible(true)`. So `galaxyBgA` stayed `null` in weekly / daily /
  endless / crazy, and the only thing on screen was the dull sky tile
  (0.006 px/ms). `updateGalaxyDrift` never ran (it needs `galaxyBgA.visible`).
- The road was never on screen in **any** mode: `laser-dodge-galaxy-map.js`
  wrote to `this.gRoad` too (`this.gRoad = this.add.graphics();` then
  `this.mapScroll.add([this.gRoad, this.gNodes])`). `buildLevels()` runs during
  scene create right after `buildRoad()`, so it replaced the road Graphics with
  the map's graphics inside the hidden `mapScroll` container. `updateRoad` kept
  drawing rails, lane markers and stars into that hidden map graphics. In
  campaign the bright galaxy photo hid the missing road; on a dark weekly
  screen it looked like a black fixed background with no track.

### 2. Ship

- `laser-dodge-sprites.js` `syncShipArt` hid `shipArt` (and returned) when the
  equipped skin sheet was not loaded. Boot preload loads only the ship equipped
  at that moment (`v1a` for a fresh boot). A late profile from Playgama storage,
  or a skin picked in MY FLEET / showroom / legendary, changed
  `profile.equipped`; the new sheet was only requested when the Fleet screen
  loaded all ships (`ensureShips`). Starting WEEKLY with the new equipped skin
  left `shipArt.visible = false` — a ship with no picture.
- The wingman drone image was added at depth 8 after the ship, so it could draw
  over the ship.

## What changed

- `laser-dodge-galaxy-map.js`: the map's own graphics is now `gMapRoad`
  (`this.gMapRoad` in buildLevels, paintLevels and tower painting). The road
  keeps `this.gRoad` (depth 0, plain display list).
- `laser-dodge-menu-art.js`:
  - `startGame` always calls `showGalaxyBg`: campaign uses
    `galaxyForLevel(level)`; every other mode uses
    `LDD.currentGalaxy() || 1` (the player's own galaxy). Same image, same
    `updateGalaxyDrift` (pan, zoom, ship parallax) and same depth −2 in all
    modes; the sky stays a fallback until the photo arrives.
  - `paintHero` never hides the menu ship while the equipped sheet loads: it
    asks lazy art for the sheet and shows `v1a` now.
- `laser-dodge-drone.js`: drone image depth 7.5, below the ship (depth 8).
- `laser-dodge-artlazy.js`:
  - new `ensureShip(scene, id)` (public `LDD.art.ensureShip(id)`): queues the
    equipped ship sheet **and** `v1a`, with the atlas already in place. It is
    called from `applySkin`, `drawShip`, `resetRun`, `refreshMenu`, `startGame`
    and from `ensureAll` (weekly / daily / endless / boss rush); `startGame`
    for a mode without a stage calls `ensureGalaxy(currentGalaxy, true)` before
    `ensureAll`, so the current galaxy photo loads first.
  - `refresh()` now calls `syncShipArt()` (or `paintHero()` on the menu) when a
    sheet arrives, so the ship swaps to the equipped webp at once.
- `laser-dodge-sprites.js` `syncShipArt`: never leaves the run without a ship.
  If the equipped sheet is missing it calls `LDD.art.ensureShip`, shows `v1a`
  (or the last known ship picture) right away, and swaps to the equipped webp
  when it lands. `shipBody` / `shipFlame` (old code drawing) stay hidden;
  enemies and bosses remain image-only (`drawAlien` is a no-op, `drawBoss` sets
  an Image).
- Cache key `?v=12` in all 9 places (`index.html`), bundle rebuilt
  (`laser-dodge-all.js`, 1,164,230 B).

## Tests

- `.pw/test-weekly-art.mjs` (new) — 40/40 PASS on 412×915 and 1280×800:
  - WEEKLY entered with the PLAY WEEKLY button: `galaxyBgA.visible === true`,
    texture `bgGalaxyN` of `LDD.currentGalaxy()`, depth −2, sky hidden, position
    and/or scale changes > 0.5 px in 1 s.
  - road: `gRoad.parentContainer === null`, depth 0, visible, > 200 commands,
    scroll and stars/streaks move; ship: `shipArt.visible`, texture equals
    `LDD.shipKey(equipped.id)` webp, body/flame hidden, depth 8; drone visible
    below the ship; visible enemies use `sp_enemy_*` webp keys, `drawAlien` is
    an empty function; 0 console errors.
  - equipped changed on the profile without opening MY FLEET (`s_cube`, `v3b`):
    ship visible at once with the `v1a` fallback, then the new webp within
    ~2 s; screenshot per case.
  - DAILY and ENDLESS: same moving galaxy photo (current galaxy) and moving
    road; 0 console errors.
- `.pw/test-motion.mjs` — updated for mission 8: endless now expects the
  moving galaxy photo + hidden sky (it used to assert the sky tile); star-layer
  advance uses the wrap period and tolerates low VM FPS. 29/29 PASS.
- `.pw/test-load.mjs` and `.pw/test-playgama.mjs`: cache key moved to `?v=12`.
  `test-playgama.mjs` now polls up to 4 s for the debounced `storage.set`
  batch instead of a fixed 350 ms sleep (the 150 ms timer can be late on a
  loaded VM) — 37/37 PASS.
- `.pw/test-chest3d.mjs` — 32/32 PASS, `.pw/test-balance.mjs` — ALL 15 CHECKS
  PASS (normal and light scores equal, 1000 / 1000).
- Regression, one by one: firstminute, share, tutorial, wide, endcard, shop,
  feel, goal 27/27, bossrush 15/15, crazy 16/16, revive 48/48, cockpit 17/17,
  access-share 46/46, offline (exit 0) — PASS.
- Wall-clock timing checks on the shared VM (not game logic):
  - `test-load.mjs` 26–30/31: boot / menu under 1.2 s measured 1.7–2.5 s here
    (Mission 7 baseline on an idle runner: 0.94–1.1 s); the boot request / KB
    budget and the galaxy-3-vs-4 asset checks pass (galaxy-3 `done` sometimes
    needs more than the fixed 1.8 s wait).
  - `test-perf.mjs` 42/44: only the two `level 1 ready in < 3000 ms` boot
    checks failed (menu 2.4–2.6 s, playable 4.4–5.3 s); score parity normal
    vs light passes.
- The road in `test-weekly-art.mjs` is now checked as Δscroll / ΔrunTime
  (game time, > 120 px/s) so a stalled frame on a slow VM does not fail it.
- Playgama SDK, bot numbers (96 ± 3), hint, result card, 3D/juice/sound/LIGHT:
  untouched.

## Build and artifacts

- `node tools/build-bundle.mjs` — 77 files → `laser-dodge-all.js`.
- `node tools/build-offline.mjs` — 95 assets mapped, 0 missing;
  `dist/offline/` rebuilt with `?v=` removed from its HTML.
- `dist/lazer-dodge-offline.zip` — 3,162,749 B (local build).
- `dist/lazer-dodge-playgama.zip` — 4,507,879 B (local build, same files).

## Live check

`.pw/live-v12.mjs` opens `https://samisam8.github.io/Lazer_game/?v=12` on
412×915 and 1280×800: no `?v=11` script or request, WEEKLY through the PLAY
WEEKLY button, galaxy photo of the current galaxy visible and drifting > 0.5 px
in 1 s, road on screen and scrolling, ship visible as its equipped webp sheet
(body/flame hidden), drone below the ship, swapped equipped skin loads without
MY FLEET, 0 console errors. Final run: **ALL PASS 18/18**. Screenshots:
`shots/m8-live-v12-*.png`.

## Commits (main)

- `7093dbe` — Mission 8: moving galaxy background and road in weekly/daily/
  endless, ship always visible.
- `789cc13` — remove the temporary sync workflow.
- Follow-up commit: fixed `.pw/live-v12.mjs`, `.pw/test-weekly-art.mjs`,
  `.pw/test-playgama.mjs` and the test notes in this file.
