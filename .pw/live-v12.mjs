// Mission 8 — live check of https://samisam8.github.io/Lazer_game/?v=12
// Checks: zero ?v=11 (bundle + Phaser at ?v=12), WEEKLY shows the moving galaxy
// photo (bgGalaxyN + drift > 0.5 px in 1 s) and the road scrolls, the player
// ship is a visible webp sheet of the equipped skin (never a code drawing),
// the drone shows below the ship, swapped equipped skin loads without MY FLEET,
// 0 console errors, screenshots 412x915 and 1280x800.
import { chromium } from 'playwright';
const ROOT = '/workspace/chats/e719b47b772d575f6b21b24b';
const LIVE = 'https://samisam8.github.io/Lazer_game/?v=12&live=' + Date.now();
const b = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });

const results = [];
function check(name, ok, info) {
  results.push({ name, ok: !!ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  ' + JSON.stringify(info === undefined ? null : info).slice(0, 700)));
}

async function open(w, h, cfg) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, isMobile: w < 600, locale: 'en-US' });
  const page = await ctx.newPage();
  const errors = [];
  const reqs = [];
  page.on('pageerror', e => errors.push(String(e).slice(0, 160)));
  page.on('console', m => { if (m.type() === 'error' && !/Cross-Origin-Opener-Policy|ERR_FAILED|net::/.test(m.text())) errors.push(m.text().slice(0, 160)); });
  page.on('request', r => { try { reqs.push(new URL(r.url()).pathname + new URL(r.url()).search); } catch (e) { /* ignore */ } });
  await page.route('**/playgama-bridge.js*', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: '/* off */' }));
  await page.addInitScript((cfg) => {
    try {
      if (window.top !== window) return;
      localStorage.clear();
      localStorage.setItem('laserdash.levels.v1', JSON.stringify(cfg.levels));
      localStorage.setItem('laserdash.coins.v1', '500');
      localStorage.setItem('laserdash.lang.v1', 'en');
      localStorage.setItem('laserdash.skins.v1', JSON.stringify({ owned: { v1a: true, v1b: true, v3b: true, s_cube: true }, equipped: cfg.equipped || 'v1a' }));
      ['help', 'ouch', 'gate', 'parry', 'intro', 'tutorial', 'firstfly'].forEach(k => localStorage.setItem('laserdash.' + k + '.v1', '1'));
    } catch (e) { /* ignore */ }
  }, cfg);
  await page.goto(LIVE, { waitUntil: 'load' });
  await page.waitForFunction(() => {
    const sc = window.__lddGame && window.__lddGame.scene && window.__lddGame.scene.scenes[0];
    return !!(sc && sc.ship && window.LDD && window.LDD.art && window.LDD.weekly && window.LDD.bootMs !== undefined);
  }, null, { timeout: 45000 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('boot')).pointerEvents === 'none', null, { timeout: 8000 });
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    window.LDD.introPending = function () { return false; };
    sc.openGate = function () { return false; };
    sc.showGalaxyIntro = function () { return false; };
    if (sc.introCard) sc.closeIntro(); if (sc.gateLayer) sc.closeGate(false); if (sc.helpOpen) sc.hideHelp();
  });
  return { ctx, page, errors, reqs };
}

async function sample(page) {
  return page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0], L = window.LDD;
    const a = sc.galaxyBgA;
    return {
      mode: sc.mode, weekly: !!sc.weekly, daily: !!sc.daily, campaign: !!sc.campaign,
      g: (L.currentGalaxy && L.currentGalaxy()) || 1,
      gal: a ? { vis: !!a.visible, key: a.texture.key, depth: a.depth, x: +a.x.toFixed(2), y: +a.y.toFixed(2), s: +a.scaleX.toFixed(5) } : null,
      skyVis: !!(sc.sky && sc.sky.visible),
      road: { parent: sc.gRoad.parentContainer ? 'container' : null, vis: !!sc.gRoad.visible, depth: sc.gRoad.depth, scroll: +sc.scroll.toFixed(2), cmds: sc.gRoad.commandBuffer ? sc.gRoad.commandBuffer.length : 0 },
      ship: {
        vis: !!(sc.ship && sc.ship.visible), depth: sc.ship ? sc.ship.depth : null,
        artVis: !!(sc.shipArt && sc.shipArt.visible), key: sc.shipArt ? sc.shipArt.texture.key : '',
        w: sc.shipArt ? +sc.shipArt.displayWidth.toFixed(1) : 0,
        bodyVis: !!(sc.shipBody && sc.shipBody.visible), flameVis: !!(sc.shipFlame && sc.shipFlame.visible),
        want: (L.equippedSkin && L.shipKey(L.equippedSkin().id)) || ''
      },
      drone: sc.droneArt ? { vis: !!sc.droneArt.visible, key: sc.droneArt.texture.key, depth: sc.droneArt.depth } : null,
      scriptsV12: Array.from(document.scripts).filter(s => /[?&]v=12/.test(s.src)).length,
      scriptsV11: Array.from(document.scripts).filter(s => /[?&]v=11/.test(s.src)).length,
      bundle: Array.from(document.scripts).filter(s => /laser-dodge-all\.js\?v=12/.test(s.src)).length
    };
  });
}

for (const [w, h, tag] of [[412, 915, '412'], [1280, 800, '1280']]) {
  const { ctx, page, errors, reqs } = await open(w, h, { levels: { unlocked: 30, stars: {}, best: {} }, equipped: 'v1a' });
  // enter WEEKLY through the real PLAY WEEKLY button
  const btn = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const bb = window.LDD.weekly.labels.btn;
    const c = document.querySelector('canvas').getBoundingClientRect();
    const lx = bb.x + bb.w / 2, ly = (sc.uiOff || 0) + bb.y + bb.h / 2;
    return { x: c.x + (lx / window.LDD.W) * c.width, y: c.y + (ly / sc.H) * c.height };
  });
  await page.mouse.click(btn.x, btn.y);
  await page.waitForTimeout(350);
  await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    // the button already starts WEEKLY; make sure the run is really weekly
    if (!(sc.mode === 'play' && sc.weekly)) sc.startWeekly();
    sc.introT = 0; if (sc.introLayer) sc.introLayer.setVisible(false); if (sc.introCard) sc.closeIntro();
    sc.invulnMs = 1e9; if (sc.power) sc.power.shield = 999;
  });
  await page.waitForFunction(() => {
    const sc = window.__lddGame.scene.scenes[0];
    return !!(sc.mode === 'play' && sc.weekly && sc.galaxyBgA && sc.galaxyBgA.visible);
  }, null, { timeout: 15000 }).catch(() => {});
  const a = await sample(page);
  await page.waitForTimeout(1000);
  const bb = await sample(page);
  const ga = a.gal || { x: 0, y: 0, s: 0 }, gb = bb.gal || { x: 0, y: 0, s: 0 };
  const dx = Math.abs(gb.x - ga.x), dy = Math.abs(gb.y - ga.y), ds = Math.abs(gb.s - ga.s);
  check(tag + ' live: ?v=12 bundle + Phaser, zero ?v=11, no v=11 request',
    a.scriptsV12 >= 2 && a.bundle === 1 && a.scriptsV11 === 0 && !reqs.some(r => /[?&]v=11\b/.test(r)), { v12: a.scriptsV12, v11: a.scriptsV11, bundle: a.bundle });
  check(tag + ' live: WEEKLY run (mode play, weekly true, not campaign)',
    a.mode === 'play' && a.weekly === true && a.daily === false && a.campaign === false, a);
  const galaxyConds = {
    gal: !!a.gal, vis: !!(a.gal && a.gal.vis === true), key: !!(a.gal && a.gal.key === 'bgGalaxy' + a.g),
    depth: !!(a.gal && a.gal.depth === -2), sky: a.skyVis === false, drift: Math.max(dx, dy) > 0.5
  };
  check(tag + ' live: WEEKLY galaxy photo visible (bgGalaxyN of current galaxy, depth -2), sky hidden, drifts > 0.5 px in 1 s',
    galaxyConds.gal && galaxyConds.vis && galaxyConds.key && galaxyConds.depth && galaxyConds.sky && galaxyConds.drift,
    { a: a.gal, bb: bb.gal, dx, dy, ds, g: a.g, sky: a.skyVis, conds: galaxyConds });
  check(tag + ' live: WEEKLY road is on screen (not in the map container) and scrolls',
    a.road.parent === null && a.road.vis === true && a.road.depth === 0 && a.road.cmds > 200 && bb.road.scroll - a.road.scroll > 15, { a: a.road, b: bb.road });
  check(tag + ' live: ship is a visible webp sheet of the equipped skin, no code drawing (body/flame hidden)',
    a.ship.vis === true && a.ship.artVis === true && a.ship.key === a.ship.want && /^sp_(ship|showroom|legendary)_/.test(a.ship.key) &&
    a.ship.w > 0 && a.ship.bodyVis === false && a.ship.flameVis === false && a.ship.depth === 8, a.ship);
  check(tag + ' live: drone visible below the ship',
    !!a.drone && a.drone.vis === true && /^sp_drone_\d$/.test(a.drone.key) && a.drone.depth < a.ship.depth, { drone: a.drone, shipDepth: a.ship.depth });
  check(tag + ' live: zero console errors (weekly)', errors.length === 0, errors);
  await page.screenshot({ path: `${ROOT}/shots/m8-live-v12-weekly-${tag}.png` });

  // swapped equipped skin (set on the profile, no MY FLEET) -> ship stays visible then swaps
  const skin = tag === '412' ? 's_cube' : 'v3b';
  await page.evaluate((skin) => {
    const sc = window.__lddGame.scene.scenes[0], L = window.LDD;
    L.profile.equipped = skin;
    if (L.saveProfile) L.saveProfile();
    sc.startWeekly();
    sc.introT = 0; if (sc.introLayer) sc.introLayer.setVisible(false); if (sc.introCard) sc.closeIntro();
    sc.invulnMs = 1e9; if (sc.power) sc.power.shield = 999;
  }, skin);
  const imm = await sample(page);
  await page.waitForFunction((want) => {
    const sc = window.__lddGame.scene.scenes[0];
    return !!(sc.shipArt && sc.shipArt.visible && sc.shipArt.texture.key === want);
  }, await page.evaluate((skin) => window.LDD.shipKey(skin), skin), { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(300);
  const sw = await sample(page);
  check(tag + ' live: equipped ' + skin + ' without MY FLEET: ship never blank, then shows the new webp',
    imm.ship.vis === true && imm.ship.artVis === true && sw.ship.artVis === true && sw.ship.key === sw.ship.want &&
    sw.ship.want === await page.evaluate((skin) => window.LDD.shipKey(skin), skin), { imm: imm.ship, sw: sw.ship });
  check(tag + ' live: zero console errors (swapped skin)', errors.length === 0, errors);
  await page.screenshot({ path: `${ROOT}/shots/m8-live-v12-${skin}-${tag}.png` });
  await ctx.close();
}

await b.close();
const fail = results.filter(r => !r.ok);
console.log(`\n${fail.length ? 'FAILURES' : 'ALL PASS'} ${results.length - fail.length}/${results.length}`);
process.exit(fail.length ? 1 : 0);
