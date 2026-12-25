# Playgama submission — Laser Dodge & Dash

## Store text

**Title:** Laser Dodge & Dash
**Studio:** SAKKA LABS
**Short description (max 120 chars):** Fly the space highway with one thumb. Dodge lasers, shoot machines and aliens, chain combos.

**Long description:**
Fly the space highway with one thumb. Drag anywhere to steer your ship, hold fire and cut
down machines and aliens, then dash through lane and sweep lasers. Chain kills for a combo
multiplier, grab graze sparks and cards, and push through 10 galaxies and 110 levels against
11 bosses. Spend coins in the Neon Shipyard to unlock 24 ships and upgrade firepower, shield,
speed and magnet. One seeded daily run is the same for every pilot. No install, plays in the
browser on phone and desktop.

**Controls:** Drag / WASD / arrow keys to move. Space (or hold) to fire. Shift for dash. Esc to pause.
**Tags:** arcade, space, shoot, dodge, one-button, retro, lasers, boss

## Icon

| File | Size | Notes |
|---|---|---|
| `assets/store/icon-512.png` | 512x512 PNG, 222 KB | Source of the store icon, favicon and apple-touch-icon |
| `assets/store/icon-512.webp` | 512x512 WebP, 16 KB | Lighter copy, used by the app manifest |

The page head in `index.html` declares:

- `<link rel="icon" type="image/png" sizes="512x512" href="assets/store/icon-512.png?v=1" />`
- `<link rel="apple-touch-icon" sizes="512x512" href="assets/store/icon-512.png?v=1" />`
- `<link rel="manifest" href="assets/store/site.webmanifest?v=1" />`

The manifest (`assets/store/site.webmanifest`) lists both icon files, the game name and the
portrait fullscreen display mode.

## Screenshots

All three are real gameplay captures at 1280x800 from the live build (no browser chrome),
with a small "LASER DODGE & DASH / SAKKA LABS" pill in the bottom-right corner.

| File | Scene | What it shows |
|---|---|---|
| `assets/store/screenshot-1.webp` | Normal combat — Level 79 "ASH WAKE", Galaxy 7 | 7 enemies on screen, sweep laser, combo x3, score 1,201, full HUD and side panels |
| `assets/store/screenshot-2.webp` | Boss fight — Level 10 "DREADNOUGHT", Galaxy 1 | Boss ship with boss HP bar, lane laser, enemy bullets, lives 2/3, combo x2 |
| `assets/store/screenshot-3.webp` | THE LIGHTWAY map — Galaxy 2 "CYGNUS VEIL" | Level nodes 22-28, ship on node 25, stars 66/330, selected level IRON RIFT |

PNG copies (for stores that reject WebP):

| File | Size |
|---|---|
| `assets/store/screenshot-1.png` | 1280x800 PNG |
| `assets/store/screenshot-2.png` | 1280x800 PNG |
| `assets/store/screenshot-3.png` | 1280x800 PNG |

Sizes: the three WebP files are 65 KB, 60 KB and 48 KB.

## Loading cost

Nothing under `assets/store/` is loaded by the game code. The only request the page makes is the
favicon / apple-touch-icon (`icon-512.png`); the manifest is fetched by the browser only for
install prompts. The game boot, lazy image loading and offline build never read the
screenshots. `tools/build-offline.mjs` leaves `assets/store/` out of the offline data-URI map
and inlines only the 16 KB WebP as the offline page icon.

## Upload package

- Playgama zip: `dist/lazer-dodge-playgama.zip` (game files at the zip root, including
  `index.html`, `playgama-bridge-config.json`, the scripts and `assets/store/`).
- Offline copy: `dist/offline/` and `dist/lazer-dodge-offline.zip` (built by the
  "Build offline copy (dist/offline)" workflow on every push to `main`).
