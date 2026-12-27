# Mission 7 — load report (before / after)

## How it was measured

`node .pw/measure-load.mjs <out.json> 3` drives Chromium (Playwright, 412×915 and
1280×800, `--disable-gpu`, fresh profile each run) against the local build
(`http://127.0.0.1:8123/index.html`). From navigation start it records:

- **menuMs** — time until the home screen is visible and the boot overlay lets
  taps through (`#boot` pointer-events none);
- **playableMs** — time until the first frame rendered in play mode after the
  PLAY tap;
- **requests / bytes** before the first playable frame and after the lazy art
  settles (4 s later), from `performance.getEntriesByType('resource')`.

The stage is the first campaign level (galaxy 1, "ORION GATE").
Before = Mission 6 code at `?v=10` (77 single script files, boot eager art).
After = Mission 7 code at `?v=11` (one bundle, small atlas, galaxy lazy art).
Both JSON files are kept in `docs/` beside this report:
`load-before.json` and `load-after.json`.

The VM is shared, so absolute times move between runs. Requests and bytes are
exact and repeat in every run. Times are given as the median of 3 runs plus the
range, and `test-load` takes the best of 3 fresh loads.

## Summary — 412×915 (phone)

| Metric | Before (Mission 6) | After (Mission 7) | Change |
|---|---|---|---|
| Menu visible (`menuMs`, median) | 2,068 ms | 1,562 ms | −506 ms |
| First playable frame (`playableMs`, median) | 2,090 ms | 1,596 ms | −494 ms (−24%) |
| First playable frame (best run) | 1,849 ms | 1,457 ms | −392 ms |
| First playable frame (`test-load`, best of 3) | — | 1,024 ms (runs 1024 / 1131 / 1759) | under the 1.2 s goal |
| Requests until playable | 97 | 12 | −85 (−88%) |
| Bytes until playable | 2,640,802 B (2,579 KB) | 2,551,581 B (2,492 KB) | −89,221 B (−3.4%) |
| Requests after lazy art settles | 163 | 24 | −139 (−85%) |
| Bytes after lazy art settles | 3,939,352 B (3,847 KB) | 2,764,160 B (2,699 KB) | −1,175,192 B (−30%) |
| Console errors | 0 | 0 | — |

What loads before the first playable frame (412×915), 12 requests:
`index.html`, `phaser.min.js?v=11`, `laser-dodge-all.js?v=11`,
`playgama-bridge.js`, `style.css?v=11`, `laser-dodge-widescreen.css?v=11`,
`sakka-labs-portrait.webp`, `bg-menu.jpg`, `galaxy1.webp`,
`assets/atlas/small.webp`, `assets/atlas/small.json`,
`s1_cyan_interceptor.webp`.

After the PLAY frame, the lazy loader adds only galaxy 1 + galaxy 2:
`bg-space.jpg`, `galaxy2.webp`, 7 enemy sheets (guardian, viper, mantis,
stinger, hornet, phantom, overlord) and 3 boss pictures (dreadnought, ignis,
cryolith). The other 8 galaxies and the other 26 ship pictures stay on disk
until their map / fleet screen is opened. `bg-map.jpg` is no longer requested
at all.

## Summary — 1280×800 (wide)

| Metric | Before (Mission 6) | After (Mission 7) | Change |
|---|---|---|---|
| Menu visible (`menuMs`, median) | 1,905 ms | 1,180 ms | −725 ms |
| First playable frame (`playableMs`, median) | 1,950 ms | 1,204 ms | −746 ms (−38%) |
| First playable frame (best run) | 1,902 ms | 1,056 ms | −846 ms |
| First playable frame (`test-load`, best of 3) | — | 960 ms (runs 960 / 1076 / 1100) | under the 1.2 s goal |
| Requests until playable | 98 | 13 | −85 (−87%) |
| Bytes until playable | 2,677,171 B (2,614 KB) | 2,587,950 B (2,527 KB) | −89,221 B (−3.3%) |
| Requests after lazy art settles | 165 | 26 | −139 (−84%) |
| Bytes after lazy art settles | 3,998,157 B (3,904 KB) | 2,822,965 B (2,757 KB) | −1,175,192 B (−29%) |
| Console errors | 0 | 0 | — |

The wide layout asks for `bg-menu.jpg` twice (CSS page background + Phaser
texture) and one extra brand image; that is why it has one more request than
the phone layout.

## Why the "bytes until playable" drop is small

Phaser (1,181,917 B) and the game code (one bundle, 1,159,721 B) are 92% of
the bytes that must arrive before the first playable frame, and they did not
shrink. What changed there is how they arrive: 77 script requests became 1,
and 8 small pictures (pickups, crates, chests) became 2 atlas requests, so the
97 requests became 12. The bigger byte win is after the playable frame: the
game no longer pulls 78 files of enemies, bosses, galaxies and ships right
after PLAY, only the 2 galaxies the player can reach (−1.18 MB, −30%).

## Files touched

- `laser-dodge-all.js` — one bundle of 77 scripts (`tools/build-bundle.mjs`,
  `tools/game-scripts.json`); `index.html` preloads it and Phaser.
- `assets/atlas/small.webp` + `small.json` — 8 frames (pk_beam, pk_homing,
  pk_triple, crate_ok, crate_hurt, crate_broken, chest_closed, chest_open),
  WebP quality 95, alpha quality 100, worst PSNR 39.52 dB (premultiplied).
  `tools/build-atlas.py` rebuilds it.
- `laser-dodge-artlazy.js` — per-galaxy lazy loader (galaxy + next), ships on
  demand, all bosses for the BOSS RUSH board, endless/daily/weekly/boss rush
  load every galaxy once.
- `laser-dodge-sprites.js` — atlas queue + alias textures; boot preload is the
  equipped ship + atlas only.
- `laser-dodge-menu-art.js` — boot preload is the menu picture + the player's
  current galaxy picture; the sky is built when its file arrives.
- `laser-dodge-perf.js` — old two-batch lazy loader removed (LIGHT and the FPS
  monitor stay).
- `laser-dodge-loading.js` — boot overlay hides at once (no 160 ms hold).
- `index.html` — every cache key `?v=11`, no `?v=10`.

## Re-run

```
node .pw/test-load.mjs      # 31 checks: requests, galaxy 1+2 only, atlas, < 1.2 s, 0 errors
node .pw/measure-load.mjs ../work/load-after.json 3
node .pw/test-perf.mjs      # heavy art still lazy just as before, galaxy 1+2 after PLAY
```

Both viewports: `test-load` passed 31/31 on the final build (phone best
1,024 ms, wide best 960 ms; 11–12 requests and 2,481–2,516 KB until playable;
0 console errors).
