# Mission 5 — Look & Feel Pass (`?v=9`)

Baseline: `653797e2a6ab00a96e3b5771a12074bac9588633` (Mission 4, `?v=8`).
Playgama SDK bridge and the tuned difficulty numbers are untouched.

## 1) 2.5D chest (Three.js, local bundle)

- `assets/vendor/three-lite.min.js`: local tree-shaken Three.js r160 bundle
  (Scene, PerspectiveCamera, WebGLRenderer, Color, Fog, Group, Mesh,
  Box/Plane geometry, Standard/Basic materials, Ambient/Directional/Point
  light, Vector3, CanvasTexture, AdditiveBlending, DoubleSide, SRGBColorSpace,
  MathUtils). 459,647 bytes raw / **111,518 bytes gzip**. No CDN request.
- `laser-dodge-chest3d.js` (17,045 bytes raw / 5,658 gzip): transparent canvas
  `#chest3d` (pointer-events none) above the game canvas, only for the Daily
  Chest card and only while it is on the menu. It spins, glows and opens
  (lid, coins, glow, fade) in **1.6 s**, then releases and the HTML panel +
  `chest_open.webp` return.
- Gate (`LDD.chest3d.gate()`), every exit falls back to the existing
  `chest_closed.webp` / `chest_open.webp` with no dead end:
  - `prefers-reduced-motion` or LDD reduce-flash → `reduce-motion`
  - no WebGL context → `no-webgl` (sticky; the probe context is released)
  - LIGHT perf mode → `light`
  - FPS unknown (no sample yet) or < 45, or FPS override → `low-fps`
  - Three.js missing / still loading → `no-three` / `loading` (lazy load)
  - any exception in build / draw → released, `failed=true`, webp stays
- Test hooks: `LDD.chest3d.setFpsOverride(x)`, `reset()`, `state()`, `gate()`,
  `hidesBox()`, `OPEN_MS = 1600`, `MIN_FPS = 45`.

## 2) Juice (play)

- Enemy hit (`juice.js`): short flash (existing) + spark + light camera shake
  (`LDD.shake`, 40 ms, 0.0019 intensity, max once per 55 ms). Skipped when
  reduce-motion / reduce-flash is on.
- Coin / orb pickup: short sound (existing) + size pulse on the ship
  (×1.12, 70 ms yoyo) and on the combo text (×1.2, 80 ms yoyo).
- Death: slow-mo **0.35 s** (`feel.js` `SLOW_MS` 400 → 350) before the
  result screen.
- End card cleanup (`feel.js`): top icons, gate label and the HUD coins text
  are hidden while the result card is up (no ghost "COINS 2400").

## 3) One visual identity

- `style.css` (Mission 5 block at the end): accent `#ff8a1f`, highlight
  `#ffb347`, border `#ffe08a`, gradient `linear-gradient(180deg,#ffb347,#ff8a1f)`,
  font stack `#shipyard` = Orbitron stack (same as canvas), cards 14 px /
  controls 12 px radius. Canvas side: leftover fresh-menu items hidden
  (weekly card, boss rush card, booster pill, top icons, hint) so the fresh
  menu shows only PLAY / MY FLEET / SETTINGS; result screen cleanup as above.
- Before/after screenshots: `shots/m5-before-*.png` and `shots/m5-after-*.png`
  (menu, shop, play, result at 412×915 and 1280×800), plus
  `shots/m5-chest3d-idle-*.png`.

## Size budget

| Item | Raw | Gzip |
|---|---|---|
| `assets/vendor/three-lite.min.js` | 459,647 B | 111,518 B |
| `laser-dodge-chest3d.js` | 17,045 B | 5,658 B |

Zip growth (compressed archives):

| Archive | v8 | v9 | Growth |
|---|---|---|---|
| `lazer-dodge-playgama.zip` | 4,012,443 B | 4,134,478 B | **+122,035 B (~119 KiB)** |
| `lazer-dodge-offline.zip` | 2,670,171 B | 2,788,832 B | **+118,661 B (~116 KiB)** |

Both are under the ~150 KB budget.

## FPS on 412×915 (perf mode, level 30, 8 s, 6 enemies + 6 shots)

Headless Chromium on the shared cloud VM, SwiftShader (software GPU). The VM
is noisy (same build varies ~4.5–8.3 fps between runs), so v8 and v9 were
measured interleaved, one after the other, with identical seeds and workload.

| Run | v8 (live) | v9 |
|---|---|---|
| a | 6.93 | 5.50 |
| b | 5.64 | 5.58 |
| c | 4.57 | 7.56 |
| d | 8.30 | 5.28 |
| e | 6.91 | 4.49 |
| **mean** | **6.47** | **5.68** |
| **median** | **6.91** | **5.50** |

The spread inside one build (±40 %) is larger than the gap between builds;
v9's play path adds no per-frame work (the 3D canvas only runs on the menu
card, and is gated off during play at < 45 fps). Files:
`shots/perf-fps-before-*.json`, `shots/perf-fps-cmp-*.json`.

## Tests (all on 412×915 + 1280×800)

- New: `.pw/test-chest3d.mjs` — 32/32 PASS: 3D closed chest on the READY
  card (canvas, WebGL, webp hidden), 3D opening 1.6 s then HTML panel +
  open webp, LIGHT fallback, no-WebGL fallback, reduce-motion fallback,
  low-FPS gate, zero console errors, both viewports.
- Regression, one by one (all PASS): feel, first10, motion (29/29),
  perf, tutorial, shop, wide, endcard, booster (6/6), dailych (21/21),
  dailydeal (23/23), goal (27/27), crazy (16/16), bossrush (15/15),
  guardian (22/22), playgama (37/37), revive, cockpit (17/17), chest3d
  (32/32), balance (15/15). Results in `work/r41-summary.log` (local run).
- Balance bot (seeded, slow cloud VM): 102/110 wins, 60/60 early levels,
  11/11 bosses beaten, target PASS. Baseline from Mission 4: 96/110.
