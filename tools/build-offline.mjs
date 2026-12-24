// Build the offline (file://) copy of Laser Dodge & Dash.
// Run from the repo root:  node tools/build-offline.mjs
//
// What it does:
//   1. reads every image under assets/ (all except assets/vendor/) and turns
//      it into a data URI in one file: laser-dodge-offline-assets.js
//   2. copies the game into dist/offline/ with an index.html that uses that
//      map instead of XHR and does not call the Poki CDN
//   3. fails loudly and lists every asset that is missing
//   4. zips dist/offline/ into dist/lazer-dodge-offline.zip (index.html at
//      the zip root, no tools/, no screenshots, no node_modules)
//
// The live site files are never changed: no base64 goes into them.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execFileSync } from 'child_process';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// In this workspace the game lives in dist/game; in the repo it is the root.
const GAME = fs.existsSync(path.join(ROOT, 'dist/game/index.html')) ? path.join(ROOT, 'dist/game') : ROOT;
const OUT = path.join(ROOT, 'dist/offline');
const ZIP = path.join(ROOT, 'dist/lazer-dodge-offline.zip');
const MAP_NAME = 'laser-dodge-offline-assets.js';

// Every picture the game asks for. If one of these is gone, the build stops.
const REQUIRED = [
  'assets/bg-map.jpg', 'assets/bg-menu.jpg', 'assets/bg-space.jpg',
  'assets/bg/galaxy1.webp', 'assets/bg/galaxy2.webp', 'assets/bg/galaxy3.webp',
  'assets/bg/galaxy4.webp', 'assets/bg/galaxy5.webp', 'assets/bg/galaxy6.webp',
  'assets/bg/galaxy7.webp', 'assets/bg/galaxy8.webp', 'assets/bg/galaxy9.webp',
  'assets/bg/galaxy10.webp',
  'assets/brand/sakka-labs-portrait.webp', 'assets/brand/sakka-labs.webp',
  'assets/sprite/bosses/b1_ignis_core.webp', 'assets/sprite/bosses/b2_cryolith.webp',
  'assets/sprite/bosses/b3_bio_matriarch.webp', 'assets/sprite/bosses/b4_volt_titan.webp',
  'assets/sprite/bosses/b5_void_singularity.webp', 'assets/sprite/bosses/b6_nebula_medusa.webp',
  'assets/sprite/bosses/b7_chrono_sphinx.webp', 'assets/sprite/bosses/b8_abyssal_kraken.webp',
  'assets/sprite/bosses/b9_oblivion_fortress.webp', 'assets/sprite/bosses/b10_omega_seraph.webp',
  'assets/sprite/bosses/boss_dreadnought.webp',
  'assets/sprite/enemies/aegis.webp', 'assets/sprite/enemies/arachnid.webp',
  'assets/sprite/enemies/golem.webp', 'assets/sprite/enemies/guardian.webp',
  'assets/sprite/enemies/hornet.webp',
  'assets/sprite/enemies/hydra.webp', 'assets/sprite/enemies/leech.webp',
  'assets/sprite/enemies/mantis.webp', 'assets/sprite/enemies/nebula_eye.webp',
  'assets/sprite/enemies/overlord.webp', 'assets/sprite/enemies/phantom.webp',
  'assets/sprite/enemies/scarab.webp', 'assets/sprite/enemies/slime.webp',
  'assets/sprite/enemies/stinger.webp', 'assets/sprite/enemies/swarmer.webp',
  'assets/sprite/enemies/viper.webp', 'assets/sprite/enemies/void_ray.webp',
  'assets/sprite/enemies/void_stalker.webp', 'assets/sprite/enemies/wraith.webp',
  'assets/sprite/ships/s1_cyan_interceptor.webp', 'assets/sprite/ships/s2_golden_dreadnought.webp',
  'assets/sprite/ships/s3_bio_crescent.webp', 'assets/sprite/ships/s4_catamaran.webp',
  'assets/sprite/ships/s5_neon_drone.webp', 'assets/sprite/ships/s6_gunship.webp',
  'assets/sprite/ships/s7_emerald_ring.webp', 'assets/sprite/ships/s8_crimson_hammerhead.webp',
  'assets/sprite/ships/s9_cobalt_triwing.webp', 'assets/sprite/ships/s10_solar_scorpion.webp',
  'assets/sprite/ships/s11_violet_needle.webp', 'assets/sprite/ships/s12_rust_scrapper.webp',
  'assets/sprite/ships/s13_chrono_hourglass.webp', 'assets/sprite/ships/s14_inferno_trident.webp',
  'assets/sprite/ships/s15_crystal_prism.webp', 'assets/sprite/ships/s16_tesla_bomber.webp',
  'assets/sprite/ships/s17_manta.webp', 'assets/sprite/ships/s18_orbital_pod.webp',
  'assets/sprite/showroom/sp1_pharaoh_scarab.webp', 'assets/sprite/showroom/sp2_snowflake.webp',
  'assets/sprite/showroom/sp3_oni.webp', 'assets/sprite/showroom/sp4_acid_hydra.webp',
  'assets/sprite/showroom/sp5_void_cube.webp', 'assets/sprite/showroom/sp6_solar_sail.webp',
  'assets/sprite/legendary/lg1_solar_emperor.webp', 'assets/sprite/legendary/lg2_void_sovereign.webp',
  'assets/sprite/legendary/lg3_astral_leviathan.webp',
  'assets/sprite/drone/drone_1.webp', 'assets/sprite/drone/drone_2.webp',
  'assets/sprite/drone/drone_3.webp',
  'assets/sprite/pickups/pk_triple.webp', 'assets/sprite/pickups/pk_beam.webp',
  'assets/sprite/pickups/pk_homing.webp',
  'assets/sprite/crates/crate_ok.webp', 'assets/sprite/crates/crate_hurt.webp',
  'assets/sprite/crates/crate_broken.webp',
  'assets/sprite/chest/chest_closed.webp', 'assets/sprite/chest/chest_open.webp',
  'assets/tower/01-electromagnetic-rings.webp', 'assets/tower/02-crystal-prism.webp',
  'assets/tower/03-orbital-elevator.webp', 'assets/tower/04-gravity-vortex.webp',
  'assets/tower/05-solar-plasma.webp', 'assets/tower/06-circuit-matrix.webp',
  'assets/tower/07-asteroid-chain.webp', 'assets/tower/08-wormhole-rings.webp',
  'assets/tower/09-starlight-helix.webp', 'assets/tower/10-plasma-railgun.webp'
];

const MIME = {
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.gif': 'image/gif'
};

function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

function fail(title, list) {
  console.error('BUILD FAILED: ' + title);
  for (const x of list) console.error('  - ' + x);
  process.exit(1);
}

// --- 1. collect and check every image on disk -------------------------------
const assetRoot = path.join(GAME, 'assets');
if (!fs.existsSync(assetRoot)) fail('assets folder not found in ' + GAME, ['assets/']);

// assets/poki holds the store icon and screenshots. The game never loads them,
// so they stay out of the offline map and out of the offline zip.
const onDisk = walk(assetRoot)
  .map((p) => path.relative(GAME, p).split(path.sep).join('/'))
  .filter((rel) => rel.startsWith('assets/') && !rel.startsWith('assets/vendor/') && !rel.startsWith('assets/poki/'))
  .sort();

const missingOnDisk = REQUIRED.filter((r) => !onDisk.includes(r));
if (missingOnDisk.length) fail('assets missing from disk', missingOnDisk);

const missingVendor = ['assets/vendor/phaser.min.js'].filter((r) => !fs.existsSync(path.join(GAME, r)));
if (missingVendor.length) fail('assets missing from disk', missingVendor);

// complete asset paths written in the HTML / JS / CSS must exist too
const refRe = /assets\/[A-Za-z0-9_./-]+\.(?:webp|png|jpe?g|gif|svg)/g;
const literalRefs = new Set();
for (const f of fs.readdirSync(GAME)) {
  if (!/\.(html|js|css)$/.test(f)) continue;
  const text = fs.readFileSync(path.join(GAME, f), 'utf8');
  let m;
  while ((m = refRe.exec(text))) {
    if (!m[0].startsWith('assets/poki/')) literalRefs.add(m[0]);
  }
}
const missingRefs = [...literalRefs].filter((r) => !onDisk.includes(r));
if (missingRefs.length) fail('code references assets that do not exist', missingRefs);

// --- 2. build the data URI map ---------------------------------------------
const map = {};
let imageBytes = 0;
for (const rel of onDisk) {
  const ext = path.extname(rel).toLowerCase();
  const mime = MIME[ext];
  if (!mime) fail('unsupported image type in assets', [rel]);
  const buf = fs.readFileSync(path.join(GAME, rel));
  imageBytes += buf.length;
  map[rel] = 'data:' + mime + ';base64,' + buf.toString('base64');
}
// Guard: anything required but absent from the map is named and stops the build.
const missingInMap = REQUIRED.filter((r) => !map[r]);
if (missingInMap.length) fail('assets missing from the offline map', missingInMap);

let mapJs = '/* Generated by tools/build-offline.mjs. Do not edit by hand. */\n';
mapJs += 'window.LDD_OFFLINE_ASSETS = {\n';
mapJs += onDisk.map((rel) => '  ' + JSON.stringify(rel) + ': ' + JSON.stringify(map[rel])).join(',\n');
mapJs += '\n};\n';

// --- 3. write dist/offline/ -------------------------------------------------
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const SKIP = new Set(['index.html', 'index-test.html', 'laser-dodge-poki-stub.js', MAP_NAME]);
let copied = 0;
function copy(rel) {
  const from = path.join(GAME, rel);
  const to = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(to), { recursive: true });
  fs.copyFileSync(from, to);
  copied++;
}

for (const f of fs.readdirSync(GAME)) {
  const st = fs.statSync(path.join(GAME, f));
  if (!st.isFile() || SKIP.has(f)) continue;
  if (/\.(js|css)$/.test(f)) copy(f);
}
fs.writeFileSync(path.join(OUT, MAP_NAME), mapJs);
copied++;
copy('assets/vendor/phaser.min.js');

// index.html: inline DOM images, drop the Poki CDN, add the asset map script
let html = fs.readFileSync(path.join(GAME, 'index.html'), 'utf8');
const logo = map['assets/brand/sakka-labs.webp'];
const logoPortrait = map['assets/brand/sakka-labs-portrait.webp'];
if (!logo || !logoPortrait) fail('boot logo missing from the offline map', ['assets/brand/sakka-labs.webp', 'assets/brand/sakka-labs-portrait.webp']);
html = html.replace('srcset="assets/brand/sakka-labs-portrait.webp"', 'srcset="' + logoPortrait + '"');
html = html.replace('src="assets/brand/sakka-labs.webp"', 'src="' + logo + '"');

// page icon: tiny inline webp so the offline page keeps a real favicon;
// the apple-touch icon and the manifest link are dropped (both need files).
const iconPath = path.join(GAME, 'assets/poki/icon-512.webp');
if (!fs.existsSync(iconPath)) fail('Poki icon missing', ['assets/poki/icon-512.webp']);
const iconUri = 'data:image/webp;base64,' + fs.readFileSync(iconPath).toString('base64');
html = html.replace(/<link rel="icon"[^>]*>/, '<link rel="icon" type="image/webp" href="' + iconUri + '" />');
html = html.replace(/\s*<link rel="apple-touch-icon"[^>]*>/, '');
html = html.replace(/\s*<link rel="manifest"[^>]*>/, '');

const pokiBlock = /\s*<!-- Real Poki SDK v2\.[^\n]*-->\s*\n\s*<script(?: async)? src="https:\/\/game-cdn\.poki\.com\/scripts\/v2\/poki-sdk\.js"><\/script>/;
if (!pokiBlock.test(html)) fail('could not find the Poki SDK tag in index.html', ['index.html']);
html = html.replace(pokiBlock, '\n  <!-- Offline build: the Poki SDK needs the network, so it is left out. -->');

const coreTag = /^[ \t]*<script src="laser-dodge-core\.js(?:\?v=\d+)?"><\/script>[ \t]*$/m;
if (!coreTag.test(html)) fail('could not find the core script tag in index.html', ['index.html']);
html = html.replace(coreTag, (tag) => '  <script src="' + MAP_NAME + '"></script>\n' + tag.trim());
// Every script and style is a local file here: drop the ?v= cache keys.
html = html.replace(/\?v=\d+/g, '');

// nothing in the offline HTML may point at a file or a network address
const leftovers = html.match(/(?:src|href|srcset)="(?!data:)([^"]+)"/g) || [];
const bad = leftovers.filter((s) => /https?:\/\//.test(s) || (/assets\//.test(s) && !/^assets\/vendor\//.test(s.replace(/^[a-z]+="/, ''))));
if (bad.length) fail('offline index.html still points outside the build', bad);
fs.writeFileSync(path.join(OUT, 'index.html'), html);
copied++;

// --- 4. zip -----------------------------------------------------------------
if (fs.existsSync(ZIP)) fs.rmSync(ZIP);
let zipOk = false;
try {
  execFileSync('zip', ['-r', '-q', '-X', ZIP, '.',
    '-x', '.git/*', 'tools/*', 'node_modules/*', 'index-test.html', '*.png', '*.log'
  ], { cwd: OUT, stdio: 'pipe' });
  zipOk = true;
} catch (e) {
  console.warn('WARNING: zip step failed: ' + e.message);
}

const size = (p) => fs.statSync(p).size;
const outFiles = walk(OUT).length;
console.log('offline dir : ' + path.relative(ROOT, OUT));
console.log('images      : ' + onDisk.length + ' in map, ' + (imageBytes / 1024).toFixed(0) + ' KB raw');
console.log('map js      : ' + MAP_NAME + ' ' + (size(path.join(OUT, MAP_NAME)) / 1024).toFixed(0) + ' KB');
console.log('offline dir : ' + outFiles + ' files, ' + (walk(OUT).reduce((a, p) => a + size(p), 0) / 1024).toFixed(0) + ' KB on disk');
if (zipOk) console.log('zip         : ' + path.relative(ROOT, ZIP) + ' ' + size(ZIP) + ' bytes (' + (size(ZIP) / 1024 / 1024).toFixed(2) + ' MB)');
console.log('OK: ' + onDisk.length + ' assets mapped, 0 missing');
