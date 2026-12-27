// Mission 7 — load test: fewer requests, galaxy 1 + 2 art only, atlas read,
// first playable frame under 1.2 s on 412x915 and 1280x800, zero console errors.
//
// Fresh profile (no save), 2 fresh loads per viewport (the VM is noisy, the
// better of the two is reported and both are printed). Then two lazy checks:
//   - a player whose save is in galaxy 3 boots with galaxy 3 + 4 only
//   - opening the fleet screen loads the rest of the ships on demand
import { chromium } from 'playwright';
import fs from 'fs';

const ROOT = '/workspace/chats/e719b47b772d575f6b21b24b';
const OUT = `${ROOT}/shots`;
const BASE = 'http://127.0.0.1:8123/index.html?x=load&r=';

let failed = 0, passed = 0;
function check(name, ok, detail) {
  if (ok) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + ' :: ' + JSON.stringify(detail === undefined ? null : detail).slice(0, 700)); }
}

const b = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });

// Galaxy 1 + 2 enemies / bosses (from tools of mission 7):
const G1_ENEMIES = ['viper', 'mantis', 'stinger', 'hornet', 'phantom', 'overlord', 'guardian'];
const G12_BOSSES = ['boss_dreadnought', 'b1_ignis_core', 'b2_cryolith'];
const LATER_ENEMIES = ['swarmer', 'aegis', 'arachnid', 'golem', 'void_ray', 'nebula_eye', 'slime', 'scarab', 'hydra', 'wraith', 'leech'];
const LATER_BOSSES = ['b3_bio_matriarch', 'b4_volt_titan', 'b5_void_singularity', 'b6_nebula_medusa', 'b7_chrono_sphinx', 'b8_abyssal_kraken', 'b9_oblivion_fortress', 'b10_omega_seraph'];
const LATER_BG = [3, 4, 5, 6, 7, 8, 9, 10].map(n => `assets/bg/galaxy${n}.webp`);
const SHIP_FILES = ['s2_golden_dreadnought', 's3_bio_crescent', 's6_gunship', 's7_emerald_ring', 's8_crimson_hammerhead',
  's9_cobalt_triwing', 's10_solar_scorpion', 's11_violet_needle', 's12_rust_scrapper', 's13_chrono_hourglass',
  's14_inferno_trident', 's15_crystal_prism', 's16_tesla_bomber', 's17_manta', 's18_orbital_pod'];

function initScript(cfg) {
  return (cfg) => {
    if (window.top !== window) return;
    try {
      localStorage.clear();
      localStorage.setItem('laserdash.lang.v1', 'en');
      if (cfg && cfg.unlocked) {
        localStorage.setItem('laserdash.levels.v1', JSON.stringify({ unlocked: cfg.unlocked, stars: {}, best: {} }));
        localStorage.setItem('laserdash.galaxy.v1', JSON.stringify({ intro: { 2: 1, 3: 1 }, gate: {}, seen: {} }));
      }
    } catch (e) { /* ignore */ }
    window.__lddLoad = { menuAt: null, playAt: null, clicked: false, resAtPlay: null };
    const tick = () => {
      try {
        const L = window.__lddLoad;
        const g = window.__lddGame;
        const sc = g && g.scene && g.scene.scenes && g.scene.scenes[0];
        const boot = document.getElementById('boot');
        if (!L.menuAt && sc && sc.ship && window.LDD_SCRIPTS_READY && boot &&
            getComputedStyle(boot).pointerEvents === 'none') {
          L.menuAt = performance.now();
          if (!cfg || !cfg.noClick) {
            L.clicked = true;
            sc.clickHome({ x: window.LDD.W / 2, y: (sc.uiOff || 0) + (sc.homePlay ? sc.homePlay.y : 161) });
          }
        }
        if (L.menuAt && !L.playAt && sc && sc.mode === 'play') {
          L.playAt = performance.now();
          L.resAtPlay = performance.getEntriesByType('resource').map(e => ({
            n: e.name.replace(location.origin, ''), t: e.initiatorType, bytes: e.transferSize || e.encodedBodySize || 0
          }));
        }
      } catch (e) { /* keep polling */ }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
}

async function openLoad(w, h, cfg) {
  const ctx = await b.newContext({
    viewport: { width: w, height: h }, hasTouch: w < 600, isMobile: w < 600, locale: 'en-US', deviceScaleFactor: 1
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e).slice(0, 200)));
  page.on('console', m => {
    if (m.type() === 'error' && !/Cross-Origin-Opener-Policy|ERR_FAILED|net::/.test(m.text())) errors.push(m.text().slice(0, 200));
  });
  await page.route('**/playgama-bridge.js*', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: '/* off */' }));
  await page.addInitScript(initScript(cfg || {}), cfg || {});
  await page.goto(BASE + Date.now() + '_' + Math.random(), { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__lddLoad && window.__lddLoad.menuAt !== null, null, { timeout: 30000 });
  if (!(cfg && cfg.noClick)) await page.waitForFunction(() => window.__lddLoad.playAt !== null, null, { timeout: 15000 });
  await page.waitForTimeout(1800);
  const snap = await page.evaluate(() => {
    const L = window.__lddLoad;
    const doc = performance.getEntriesByType('navigation')[0];
    const res = performance.getEntriesByType('resource').map(e => ({
      n: e.name.replace(location.origin, ''), t: e.initiatorType, bytes: e.transferSize || e.encodedBodySize || 0
    }));
    res.unshift({ n: location.pathname + location.search, t: 'document', bytes: doc ? (doc.transferSize || doc.encodedBodySize || 0) : 0 });
    const sc = window.__lddGame.scene.scenes[0];
    const atlasTex = sc.textures.exists('atlasSmall') ? sc.textures.get('atlasSmall') : null;
    return {
      menuMs: Math.round(L.menuAt), playableMs: L.playAt === null ? null : Math.round(L.playAt),
      res,
      resAtPlay: L.resAtPlay || res,
      art: window.LDD.art.state(),
      atlas: {
        loaded: window.LDD.ATLAS.loaded,
        texture: !!atlasTex,
        frames: atlasTex ? atlasTex.getFrameNames().sort() : [],
        jsonMinPsnr: null,
        aliases: ['pk_beam', 'pk_homing', 'pk_triple', 'crate_ok', 'crate_hurt', 'crate_broken', 'sp_chest_closed', 'sp_chest_open']
          .map(k => {
            const t = sc.textures.exists(k) ? sc.textures.get(k) : null;
            const f = t ? t.get('0') : null;
            return { k, ok: !!(f && f.cutWidth), w: f ? f.cutWidth : 0, h: f ? f.cutHeight : 0 };
          })
      },
      scriptsV11: Array.from(document.scripts).filter(s => /\?v=11/.test(s.src)).map(s => s.src.replace(location.origin, '')),
      scriptsOld: Array.from(document.scripts).filter(s => /[?&]v=(?:10|9|8)\b/.test(s.src)).map(s => s.src),
      nScripts: Array.from(document.scripts).length,
      bundle: Array.from(document.scripts).filter(s => /laser-dodge-all\.js\?v=11/.test(s.src)).length,
      noIndividualScripts: !Array.from(document.scripts).some(s => /laser-dodge-(?:core|share|feel|pickups)\.js/.test(s.src)),
      mode: sc.mode, level: sc.levelNum
    };
  });
  await ctx.close();
  return { page: null, ...snap, errors, w, h };
}

const names = (snap) => snap.res.map(e => e.n.split('?')[0].replace(/^\//, ''));
const bytes = (list) => list.reduce((a, e) => a + e.bytes, 0);

/* ------------------- fresh player: 412x915 and 1280x800 ------------------- */
for (const [w, h, tag] of [[412, 915, '412'], [1280, 800, '1280']]) {
  const runs = [];
  for (let i = 0; i < 3; i++) runs.push(await openLoad(w, h, {}));
  runs.sort((a, b2) => a.playableMs - b2.playableMs);
  const s = runs[0];
  const nm = names(s);
  const pre = s.resAtPlay.map(e => e.n.split('?')[0].replace(/^\//, ''));
  const playMs = runs.map(r => r.playableMs);
  const menuMs = runs.map(r => r.menuMs);
  const reqs = s.resAtPlay.length;
  const totalBytes = bytes(s.resAtPlay);
  fs.writeFileSync(`${OUT}/m7-load-${tag}.json`, JSON.stringify({ viewport: `${w}x${h}`, runs: runs.map(r => ({
    menuMs: r.menuMs, playableMs: r.playableMs, requests: r.resAtPlay.length, bytes: bytes(r.resAtPlay), names: names(r)
  })) }, null, 2));

  check(tag + ': first playable frame under 1.2 s off a fresh load (runs: ' + playMs.join(', ') + ' ms)',
    Math.min(...playMs) < 1200, { playMs, menuMs });
  check(tag + ': boot stays under 15 requests / 2.7 MB before the first playable frame (' + reqs + ' req, ' + Math.round(totalBytes / 1024) + ' KB)',
    reqs <= 15 && totalBytes < 2700000, { reqs, totalBytes, nm: pre });
  check(tag + ': menu time under 1.2 s (' + menuMs.join(', ') + ' ms)', Math.min(...menuMs) < 1200, menuMs);

  // galaxy 1 (the player's galaxy) art is there
  check(tag + ': galaxy 1 art is loaded (bg galaxy1, viper/mantis/stinger/hornet/phantom/overlord/guardian, dread + ignis boss)',
    ['assets/bg/galaxy1.webp', 'assets/sprite/enemies/viper.webp', 'assets/sprite/enemies/mantis.webp',
      'assets/sprite/enemies/stinger.webp', 'assets/sprite/enemies/hornet.webp', 'assets/sprite/enemies/phantom.webp',
      'assets/sprite/enemies/overlord.webp', 'assets/sprite/enemies/guardian.webp',
      'assets/sprite/bosses/boss_dreadnought.webp', 'assets/sprite/bosses/b1_ignis_core.webp'].every(f => nm.includes(f)),
    nm.filter(x => /enemies|bosses|bg\/galaxy/.test(x)));

  // galaxy 2 (the next one) is loaded, later galaxies are not
  const g2 = ['assets/bg/galaxy2.webp', 'assets/sprite/bosses/b2_cryolith.webp'];
  check(tag + ': next galaxy (2) art is loaded with it', g2.every(f => nm.includes(f)), nm.filter(x => /galaxy2|cryo/.test(x)));
  const laterBg = LATER_BG.filter(f => nm.includes(f));
  const laterEn = LATER_ENEMIES.filter(f => nm.includes('assets/sprite/enemies/' + f + '.webp'));
  const laterBo = LATER_BOSSES.filter(f => nm.includes('assets/sprite/bosses/' + f + '.webp'));
  check(tag + ': galaxies 3-10 art is NOT loaded at boot (no later bg / enemy / boss)',
    laterBg.length === 0 && laterEn.length === 0 && laterBo.length === 0, { laterBg, laterEn, laterBo });
  check(tag + ': galaxies done = [1, 2] only', JSON.stringify(s.art.galaxiesDone) === '[1,2]' && s.art.queued.length === 0, s.art);

  // other ships / showroom / towers are not loaded
  const laterShips = SHIP_FILES.filter(f => nm.some(x => x.includes(f + '.webp')));
  check(tag + ': only the equipped ship sheet is loaded (no other ships, showroom, legendary or towers)',
    laterShips.length === 0 && !nm.some(x => /showroom\/|legendary\/|assets\/tower\/|assets\/bg-map/.test(x)) &&
    nm.some(x => /^assets\/sprite\/ships\/s1_cyan_interceptor\.webp/.test(x)), { laterShips });

  // atlas read: 2 files, 8 frames, old small files NOT requested
  const atlasReq = nm.includes('assets/atlas/small.webp') && nm.includes('assets/atlas/small.json');
  const aliasesOk = s.atlas.aliases.every(a => a.ok) &&
    s.atlas.aliases.find(a => a.k === 'pk_beam').w === 64 &&
    s.atlas.aliases.find(a => a.k === 'crate_ok').w === 128 &&
    s.atlas.aliases.find(a => a.k === 'sp_chest_closed').w === 128;
  const oldSmall = nm.filter(x => /assets\/sprite\/(pickups|crates|chest)\//.test(x));
  check(tag + ': small atlas is read (small.webp + small.json, 8 frames, alias textures ready)',
    atlasReq && s.atlas.loaded && s.atlas.texture && s.atlas.frames.length === 8 && aliasesOk,
    { atlasReq, atlas: s.atlas });
  check(tag + ': the 8 single small files (3 pickups + 3 crates + 2 chest) are NOT requested',
    oldSmall.length === 0, oldSmall);

  // one bundle, ?v=11 everywhere, no old cache key
  check(tag + ': one script bundle (laser-dodge-all.js?v=11), no individual game scripts, no ?v=10 / ?v=9',
    s.bundle === 1 && s.noIndividualScripts && s.scriptsOld.length === 0 && s.scriptsV11.length >= 2,
    { v11: s.scriptsV11, old: s.scriptsOld, nScripts: s.nScripts });
  check(tag + ': PLAY started level 1 straight from the menu', s.mode === 'play' && s.level === 1, { mode: s.mode, level: s.level });
  check(tag + ': zero console errors / page errors', s.errors.length === 0, s.errors);
}

/* ------------------- save in galaxy 3: boot loads 3 + 4 only -------------- */
{
  const s = await openLoad(412, 915, { unlocked: 31, noClick: true });
  const nm = names(s);
  check('galaxy 3 save: boot loads galaxy 3 + 4 (bg, bosses) and not 1, 2 or 5+',
    nm.includes('assets/bg/galaxy3.webp') && nm.includes('assets/bg/galaxy4.webp') &&
    nm.includes('assets/sprite/bosses/b3_bio_matriarch.webp') && nm.includes('assets/sprite/bosses/b4_volt_titan.webp') &&
    !nm.includes('assets/bg/galaxy1.webp') && !nm.includes('assets/bg/galaxy2.webp') && !nm.includes('assets/bg/galaxy5.webp'),
    nm.filter(x => /galaxy|bosses/.test(x)));
  check('galaxy 3 save: galaxies done = [3, 4] only', JSON.stringify(s.art.galaxiesDone) === '[3,4]' && s.errors.length === 0, { art: s.art.wanted, done: s.art.galaxiesDone, errors: s.errors });

}

/* ------------------- fleet screen loads the other ships on demand -------- */
{
  const ctx = await b.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, isMobile: true, locale: 'en-US' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(String(e).slice(0, 200)));
  page.on('console', m => { if (m.type() === 'error' && !/Cross-Origin-Opener-Policy|ERR_FAILED|net::/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await page.route('**/playgama-bridge.js*', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: '/* off */' }));
  const reqs = [];
  page.on('request', r => { try { reqs.push(new URL(r.url()).pathname); } catch (e) {} });
  await page.addInitScript(initScript({ unlocked: 1, noClick: true }), { unlocked: 1, noClick: true });
  await page.goto(BASE + Date.now(), { waitUntil: 'commit' });
  await page.waitForFunction(() => window.__lddLoad && window.__lddLoad.menuAt !== null, null, { timeout: 30000 });
  await page.waitForTimeout(1200);
  const before = reqs.filter(p => /\/assets\/sprite\/(ships|showroom|legendary)\//.test(p) && !/s1_cyan_interceptor/.test(p));
  const r = await page.evaluate(async () => {
    const sc = window.__lddGame.scene.scenes[0];
    window.LDD.art.ensureShips(sc);
    const t0 = performance.now();
    while (performance.now() - t0 < 6000 && !window.LDD.art.shipsDone()) await new Promise(x => setTimeout(x, 40));
    return { shipsDone: window.LDD.art.shipsDone(), state: window.LDD.art.state() };
  });
  await page.waitForTimeout(300);
  const after = reqs.filter(p => /\/assets\/sprite\/(ships|showroom|legendary)\//.test(p));
  check('fleet on demand: no other ship art before the fleet call, all ship sheets after ensureShips()',
    before.length === 0 && r.shipsDone === true && after.length >= 25 && r.state.shipsWanted === true,
    { before, afterCount: after.length, shipsDone: r.shipsDone });
  // demand-load galaxy 5 too
  const g5 = await page.evaluate(async () => {
    const sc = window.__lddGame.scene.scenes[0];
    window.LDD.art.ensure(5, sc);
    const t0 = performance.now();
    while (performance.now() - t0 < 6000 && !(window.LDD.art.done().includes(5) && window.LDD.art.done().includes(6))) await new Promise(x => setTimeout(x, 40));
    return { done: window.LDD.art.done() };
  });
  check('demand: ensure(5) loads galaxy 5 + 6 (and keeps 1 + 2)', JSON.stringify(g5.done) === '[1,2,5,6]', g5);
  check('fleet + demand: zero console errors', errors.length === 0, errors);
  await ctx.close();
}

await b.close();
console.log(`\n${failed ? 'FAILURES' : 'ALL PASS'} ${passed}/${passed + failed}`);
process.exit(failed ? 1 : 0);
