// Mission 7 — live check of https://samisam8.github.io/Lazer_game/?v=11
// Checks: zero ?v=10 (one bundle + Phaser at ?v=11), small atlas read, galaxy 1 + 2
// art only, PLAY straight into play, first minute (hint, enemy ~1.5 s, orb ~3 s,
// kill < 10 s), share card, zero console errors, screenshots.
import { chromium } from 'playwright';
import fs from 'fs';
const ROOT = '/workspace/chats/e719b47b772d575f6b21b24b';
const LIVE = 'https://samisam8.github.io/Lazer_game/?v=11&live=' + Date.now();
const b = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });

const results = [];
function check(name, ok, info) {
  results.push({ name, ok: !!ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  ' + JSON.stringify(info === undefined ? null : info).slice(0, 600)));
}

const harness = () => {
  const DT = 1000 / 60;
  const g = window.__lddGame;
  const sc = g.scene.scenes[0];
  g.loop.sleep();
  window.__gtime = 0;
  window.__step = function (n) {
    for (let i = 0; i < n; i++) {
      window.__gtime += DT;
      sc.sys.sceneUpdate.call(sc, window.__gtime, DT);
    }
  };
};

function pngInfo(buf) {
  if (!buf || buf.length < 24) return null;
  if (buf.slice(0, 8).toString('hex') !== '89504e470d0a1a0a') return null;
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), bytes: buf.length };
}

async function open(w, h, cfg) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, isMobile: w < 600, locale: 'en-US', acceptDownloads: true });
  const page = await ctx.newPage();
  const errors = [];
  const reqNames = [];
  page.on('pageerror', e => errors.push(String(e).slice(0, 160)));
  page.on('console', m => { if (m.type() === 'error' && !/Cross-Origin-Opener-Policy|ERR_FAILED|net::/.test(m.text())) errors.push(m.text().slice(0, 160)); });
  page.on('request', r => { try { reqNames.push(new URL(r.url()).pathname); } catch (e) { /* ignore */ } });
  await page.route('**/playgama-bridge.js*', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: '/* off */' }));
  await page.addInitScript((cfg) => {
    try {
      if (window.top !== window) return;
      localStorage.clear();
      localStorage.setItem('laserdash.levels.v1', JSON.stringify(cfg.levels));
      localStorage.setItem('laserdash.coins.v1', '500');
      localStorage.setItem('laserdash.lang.v1', 'en');
      localStorage.setItem('laserdash.skins.v1', JSON.stringify({ owned: { v1a: true, v1b: true }, equipped: cfg.equipped || 'v1a' }));
      ['help', 'ouch', 'gate', 'parry', 'intro'].forEach(k => localStorage.setItem('laserdash.' + k + '.v1', '1'));
      if (cfg.seen) { localStorage.setItem('laserdash.tutorial.v1', '1'); localStorage.setItem('laserdash.firstfly.v1', '1'); }
      try { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true, writable: true }); } catch (e) {}
      try { Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true, writable: true }); } catch (e) {}
    } catch (e) { /* ignore */ }
  }, cfg);
  await page.goto(LIVE, { waitUntil: 'load' });
  await page.waitForFunction(() => {
    const sc = window.__lddGame && window.__lddGame.scene && window.__lddGame.scene.scenes[0];
    return !!(sc && sc.ship && window.LDD && window.LDD.bootMs !== undefined && window.LDD.share && window.LDD.tutorial && window.LDD.resultGoal && window.LDD.art);
  }, null, { timeout: 40000 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('boot')).pointerEvents === 'none', null, { timeout: 8000 });
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    window.LDD.introPending = function () { return false; };
    sc.openGate = function () { return false; };
    sc.showGalaxyIntro = function () { return false; };
    if (sc.introCard) sc.closeIntro(); if (sc.gateLayer) sc.closeGate(false); if (sc.helpOpen) sc.hideHelp();
  });
  return { ctx, page, errors, reqNames };
}

/* ---------- fresh player: v=11, atlas, galaxy 1 + 2 only, first minute ---------- */
for (const [w, h, tag] of [[412, 915, '412'], [1280, 800, '1280']]) {
  const { ctx, page, errors, reqNames } = await open(w, h, { levels: { unlocked: 1, stars: {}, best: {} }, seen: false });
  await page.evaluate(harness);
  const start = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    window.__playAt = 0; window.__m = { foeAt: null, orbAt: null, killAt: null };
    sc.clickHome({ x: window.LDD.W / 2, y: (sc.uiOff || 0) + (sc.homePlay ? sc.homePlay.y : 161) });
    window.__step(1);
    const st = window.LDD.tutorial.state();
    return {
      mode: sc.mode, level: sc.levelNum, introT: sc.introT,
      st, oldHint: !!sc._firstHint,
      scripts_v11: Array.from(document.scripts).filter(s => /[?&]v=11/.test(s.src)).length,
      scripts_v10: Array.from(document.scripts).filter(s => /[?&]v=10/.test(s.src)).length,
      bundle: Array.from(document.scripts).filter(s => /laser-dodge-all\.js\?v=11/.test(s.src)).length,
      bootMs: Math.round(window.LDD.bootMs),
      fm: window.LDD.firstMinute
    };
  });
  check(tag + ' live: ?v=11 bundle + Phaser, zero ?v=10, no individual game scripts',
    start.scripts_v11 >= 2 && start.bundle === 1 && start.scripts_v10 === 0, { v11: start.scripts_v11, v10: start.scripts_v10, bundle: start.bundle });
  check(tag + ' live: PLAY starts at once (mode play, introT 0)', start.mode === 'play' && start.level === 1 && start.introT === 0, start);
  check(tag + ' live: small hint "DRAG TO MOVE" at the bottom edge, 8 s, old hint hidden',
    start.st.active && start.st.text === 'DRAG TO MOVE' && start.st.duration === 8 && start.st.remaining > 7.5 &&
    start.st.bounds.top > start.st.screenH * 0.9 && start.st.bounds.bottom <= start.st.screenH && start.oldHint === false,
    { st: start.st, oldHint: start.oldHint });

  const t = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    window.__playAt = 0;
    for (let i = 0; i < 700; i++) {
      if (window.__m.killAt !== null && window.__m.orbAt !== null && !window.LDD.tutorial.state().active) break;
      if (sc.orbs && sc.orbs.length) {
        const o = sc.orbs[0];
        sc.ship.x += Math.max(-11, Math.min(11, o.x - sc.ship.x));
      }
      window.__step(1);
      const ms = Math.round((i + 1) * 1000 / 60);
      if (window.__m.foeAt === null && sc.enemies.length) window.__m.foeAt = ms;
      if (window.__m.orbAt === null && sc.orbs.length) window.__m.orbAt = ms;
      if (window.__m.killAt === null && sc.kills > 0) window.__m.killAt = ms;
    }
    return { m: window.__m, hint: window.LDD.tutorial.state(), kills: sc.kills, score: sc.score };
  });
  check(tag + ' live: first enemy ~1.5 s, first orb ~3.0 s, first kill < 10 s',
    t.m.foeAt !== null && t.m.foeAt >= 1450 && t.m.foeAt <= 1600 &&
    t.m.orbAt !== null && t.m.orbAt >= 2950 && t.m.orbAt <= 3100 &&
    t.m.killAt !== null && t.m.killAt < 10000 && t.kills > 0 && t.score > 0,
    t);
  check(tag + ' live: hint hid after movement and saved', t.hint.active === false && t.hint.reason === 'drag' && t.hint.saved === true, t.hint);

  await page.waitForTimeout(1200);
  const art = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const atlasTex = sc.textures.exists('atlasSmall') ? sc.textures.get('atlasSmall') : null;
    const res = performance.getEntriesByType('resource').map(e => e.name.replace(location.origin, ''));
    return {
      art: window.LDD.art.state(),
      atlas: { loaded: window.LDD.ATLAS.loaded, frames: atlasTex ? atlasTex.getFrameNames().length : 0, pk: sc.textures.exists('pk_triple'), crate: sc.textures.exists('crate_ok'), chest: sc.textures.exists('sp_chest_closed') },
      resources: res,
      domScripts: Array.from(document.scripts).map(s => s.src.replace(location.origin, ''))
    };
  });
  const galaxyReq = art.resources.filter(x => /assets\/bg\/galaxy/.test(x));
  const laterArt = art.resources.filter(x => /galaxy(?:[3-9]|10)\.webp|bosses\/b(?:[3-9]|10)_|enemies\/(?:swarmer|aegis|arachnid|golem|void_ray|nebula_eye|slime|scarab|hydra|wraith|leech|void_stalker)\.webp|sprite\/(?:showroom|legendary)\/|assets\/tower\//.test(x));
  check(tag + ' live: small atlas read (small.webp + frames + alias textures)', art.atlas.loaded && art.atlas.frames >= 8 && art.atlas.pk && art.atlas.crate && art.atlas.chest, art.atlas);
  check(tag + ' live: galaxy 1 + 2 art loaded, later galaxies not requested',
    art.art.galaxiesDone.join(',') === '1,2' && galaxyReq.some(x => /galaxy1\.webp/.test(x)) && galaxyReq.some(x => /galaxy2\.webp/.test(x)) && laterArt.length === 0,
    { done: art.art.galaxiesDone, galaxyReq, laterArt });
  check(tag + ' live: zero console errors (first minute)', errors.length === 0, errors);
  await page.evaluate(() => window.__lddGame.loop.wake());
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${ROOT}/shots/m7-live-v11-firstminute-${tag}.png` });
  await ctx.close();
}

/* ---------- menu screenshot + unlocked profile: result goal line + real 1080 card + download ---------- */
{
  const { ctx, page, errors } = await open(1280, 800, { levels: { unlocked: 4, stars: { 1: 3, 2: 3, 3: 3 }, best: { 2: { s: 1200, t: 3 }, 4: { s: 500, t: 2 } } }, equipped: 'v1b', seen: true });
  await page.screenshot({ path: `${ROOT}/shots/m7-live-v11-menu-1280.png` });
  await page.evaluate(harness);
  await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    sc.startLevel(3); sc.introT = 0; if (sc.introLayer) sc.introLayer.setVisible(false);
    window.__step(3);
    sc.kills = sc.killTarget;
    for (let i = 0; i < 40 && sc.mode === 'play'; i++) window.__step(1);
  });
  await page.waitForFunction(() => window.LDD.feel.endState().visible, null, { timeout: 8000 });
  await page.waitForTimeout(350);
  await page.evaluate(() => { const sc = window.__lddGame.scene.scenes[0]; if (sc.cardPickerOpen) sc.hideCardPicker(); window.__step(20); });
  const res = await page.evaluate(async () => {
    const sc = window.__lddGame.scene.scenes[0];
    const es = window.LDD.feel.endState();
    const card = await window.LDD.share.makeCard(sc);
    return {
      title: es.title, goal: es.goal, goalEn: es.goalEn, goalInfo: es.goalInfo,
      shareBtn: { label: es.share.label, en: es.share.en, visible: es.share.visible },
      card: card ? { w: card.w, h: card.h, bytes: card.bytes, meta: card.meta, png: (card.dataUrl || '').slice(0, 22) } : null,
      l4: window.LDD.LEVELS[3].name
    };
  });
  const exp = 'NEXT STAGE: 4 ' + res.l4 + ' \u2014 501 PTS TO BEAT';
  check('live: result goal line is the real next stage + best (500 -> 501)', res.goalEn === exp && res.goal === exp && res.goalInfo.value === 501, { goal: res.goal, exp });
  check('live: SHARE button visible', res.shareBtn.visible && res.shareBtn.label === 'SHARE', res.shareBtn);
  check('live: card is a real 1080x1080 PNG with SAKKA LABS / stage / score / best / equipped ship',
    res.card && res.card.w === 1080 && res.card.h === 1080 && res.card.bytes > 20000 && res.card.png === 'data:image/png;base64,' &&
    res.card.meta.brand === 'SAKKA LABS' && /^STAGE 3 \u00B7 /.test(res.card.meta.stage) &&
    res.card.meta.shipId === 'v1b' && res.card.meta.logoLoaded === true && res.card.meta.shipLoaded === true && res.card.meta.login === false,
    res.card);

  const dlP = page.waitForEvent('download', { timeout: 20000 });
  await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const b = window.LDD.feel.endState().buttons.find(x => x.visible && /^(SHARE|CARD SHARED)/.test(x.label));
    sc.clickButtons({ x: b.x, y: b.y + (sc.uiOff || 0) }, sc.uiOff || 0);
  });
  const dl = await dlP;
  const file = `${ROOT}/shots/m7-live-v11-card.png`;
  await dl.saveAs(file);
  const info = pngInfo(fs.readFileSync(file));
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => ({
    key: window.LDD.safeGet('laserdash.shared.v1', null), share: window.LDD.feel.endState().share,
    last: (() => { const l = window.LDD.share.last(); return l ? { mode: l.mode, bytes: l.bytes, downloaded: l.downloaded } : null; })()
  }));
  check('live: SHARE downloads the PNG 1080x1080 (bytes > 0)', info && info.w === 1080 && info.h === 1080 && info.bytes > 20000, { info, name: dl.suggestedFilename() });
  check('live: counter laserdash.shared.v1 = 1, label CARD SHARED x1',
    after.key === '1' && after.last.mode === 'download' && after.last.downloaded === true && after.share.label === 'CARD SHARED \u00d71' && after.share.count === 1, after);
  check('live: zero console errors (result + share)', errors.length === 0, errors);
  await page.evaluate(() => window.__lddGame.loop.wake());
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${ROOT}/shots/m7-live-v11-result-1280.png` });
  await ctx.close();
}

await b.close();
const fail = results.filter(r => !r.ok);
console.log(`\n${fail.length ? 'FAILURES' : 'ALL PASS'} ${results.length - fail.length}/${results.length}`);
process.exit(fail.length ? 1 : 0);
