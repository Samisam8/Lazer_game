// Piece 16 — weak-phone performance mode + lazy loading.
// Checks: real boot time to playable level 1 < 3000 ms on 412x915 and 1280x800,
// lazy art loads after the PLAY screen, 25 fps simulation auto-enters LIGHT
// and saves it, particles really drop, glow layers turn off, draw caps keep
// logic arrays intact, gameplay keeps running, seeded daily run has the same
// kills/score/damage in LIGHT and NORMAL, manual LIGHT/NORMAL switch persists
// in SETTINGS, saved NORMAL is not overridden by low FPS, zero console errors.
import { chromium } from 'playwright';
import fs from 'fs';

const ROOT = '/workspace/chats/e719b47b772d575f6b21b24b';
const OUT = `${ROOT}/shots`;
const BASE = 'http://127.0.0.1:8123/index.html?x=perf';

function seedScript(opts = {}) {
  const perf = opts.perf;
  return ({ perf }) => {
    if (window.top !== window) return;
    try {
      if (localStorage.getItem('__perf_seeded')) return;
      localStorage.setItem('__perf_seeded', '1');
      localStorage.setItem('laserdash.coins.v1', '200');
      localStorage.setItem('laserdash.skins.v1', JSON.stringify({ owned: { v1a: true }, equipped: 'v1a' }));
      localStorage.setItem('laserdash.upgrades.v1', JSON.stringify({ fire: 0, shield: 0, magnet: 0, speed: 0 }));
      localStorage.setItem('laserdash.levels.v1', JSON.stringify({ unlocked: 1, stars: {}, best: {} }));
      localStorage.setItem('laserdash.lang.v1', 'en');
      localStorage.setItem('laserdash.help.v1', '1');
      localStorage.setItem('laserdash.ouch.v1', '1');
      localStorage.setItem('laserdash.gate.v1', '1');
      localStorage.setItem('laserdash.firstfly.v1', '1');
      localStorage.setItem('laserdash.tutorial.v1', '1');
      if (perf) localStorage.setItem('laserdash.perf.v1', perf);
      else localStorage.removeItem('laserdash.perf.v1');
    } catch (e) { /* ignore */ }
  };
}

function slowRafScript() {
  return () => {
    if (window.top !== window) return;
    if (window.__slowRaf) return;
    window.__slowRaf = true;
    var next = 1;
    var timers = new Map();
    window.requestAnimationFrame = function (cb) {
      var id = next++;
      var to = setTimeout(function () {
        timers.delete(id);
        cb(performance.now());
      }, 40); // 25 fps
      timers.set(id, to);
      return id;
    };
    window.cancelAnimationFrame = function (id) {
      var to = timers.get(id);
      if (to) { clearTimeout(to); timers.delete(id); }
    };
  };
}

const results = [];
function check(name, pass, detail) {
  results.push({ name, pass: !!pass, detail });
  console.log((pass ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  ' + JSON.stringify(detail) : ''));
}

async function newPage(browser, w, h, opts = {}) {
  const ctx = await browser.newContext({
    viewport: { width: w, height: h },
    hasTouch: w < 600,
    isMobile: w < 600,
    locale: 'en-US'
  });
  const page = await ctx.newPage();
  await page.route('**/playgama-bridge.js*', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: '/* off in tests */' }));
  const errors = [];
  page.on('console', m => {
    if (m.type() === 'error' && !m.text().includes('Cross-Origin-Opener-Policy')) errors.push(m.text());
  });
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
  if (opts.slowRaf) await page.addInitScript(slowRafScript());
  await page.addInitScript(seedScript(opts), { perf: opts.perf || null });
  return { ctx, page, errors };
}

async function waitMenu(page) {
  await page.waitForFunction(() => {
    const g = window.__lddGame;
    const s = g && g.scene && g.scene.scenes[0];
    return !!(s && s.homePlay && s.mode === 'menu' && window.LDD && window.LDD.perf);
  }, null, { timeout: 30000 });
}

async function clickPlay(page) {
  const pos = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const H = sc.H;
    const c = document.querySelector('canvas').getBoundingClientRect();
    return {
      x: c.left + (window.LDD.W / 2 / window.LDD.W) * c.width,
      y: c.top + (((sc.uiOff || 0) + 161) / H) * c.height
    };
  });
  await page.mouse.click(pos.x, pos.y);
}

// Mission 7: after PLAY only the player's galaxy + the next one load
// (galaxy 1 + 2 for a fresh profile), not the other eight galaxies.
async function waitLazy(page, ms = 20000) {
  await page.waitForFunction(() => {
    const s = window.__lddGame.scene.scenes[0];
    const t = s.textures;
    const keys = Object.keys(t.list);
    const enemies = keys.filter(k => k.startsWith('sp_enemy_')).length;
    const bosses = keys.filter(k => k.startsWith('sp_boss')).length;
    return t.exists('bgGalaxy1') && t.exists('bgGalaxy2') && t.exists('bgSpace') &&
      enemies >= 7 && bosses >= 3 && t.exists('atlasSmall');
  }, null, { timeout: ms });
}

const browser = await chromium.launch({
  args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required']
});

/* ============================ A. BOOT + LAZY (both sizes) ============================ */
const bootTimes = {};
for (const [w, h, tag] of [[412, 915, '412'], [1280, 800, '1280']]) {
  const { ctx, page, errors } = await newPage(browser, w, h);
  let t0 = 0;
  t0 = Date.now();
  await page.goto(`${BASE}&boot=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await waitMenu(page);
  const tMenu = Date.now() - t0;
  const menuPerf = await page.evaluate(() => performance.now());
  // wait until the boot overlay lets taps through (class done, pointer-events none)
  await page.waitForFunction(() => getComputedStyle(document.getElementById('boot')).pointerEvents === 'none', null, { timeout: 5000 });
  const tClickable = Date.now() - t0;

  const atMenu = await page.evaluate(() => {
    const s = window.__lddGame.scene.scenes[0];
    const t = s.textures;
    return {
      enemyEager: t.exists('sp_enemy_viper'),
      bossEager: t.exists('sp_boss_ignis_core'),
      mapEager: t.exists('bgGalaxy3'),
      galEager: t.exists('bgGalaxy2'),
      menuBg: t.exists('bgMenu'),
      ship: t.exists('sp_ship_s1_cyan_interceptor'),
      perf: window.LDD.perf.state()
    };
  });
  check(`${tag} boot: heavy art is not preloaded before PLAY`, !atMenu.enemyEager && !atMenu.bossEager && !atMenu.mapEager &&
    !atMenu.galEager && atMenu.menuBg && atMenu.ship, atMenu);
  check(`${tag} boot: fresh profile starts in auto/normal, not light`, atMenu.perf.active === false && atMenu.perf.mode === 'auto', atMenu.perf);

  // Real tap on PLAY, then wait until level 1 is in play and controllable
  await clickPlay(page);
  await page.waitForFunction(() => {
    const g = window.__lddGame;
    const s = g.scene.scenes[0];
    return s.mode === 'play' && s.levelNum === 1 && s.introT <= 0 && s.ship && s.ship.visible && s.hudOn;
  }, null, { timeout: 10000 });
  const tPlay = Date.now() - t0;
  bootTimes[tag] = { menuMs: tMenu, clickableMs: tClickable, playableMs: tPlay };
  check(`${tag} boot: level 1 ready and playable in < 3000 ms`, tPlay < 3000, bootTimes[tag]);

  await page.waitForTimeout(350);
  await page.screenshot({ path: `${OUT}/perf-boot-${tag}.png` });

  await waitLazy(page);
  // heavy files must start loading after the PLAY screen appeared, not during boot
  const resT = await page.evaluate((menuPerf) => {
    const list = performance.getEntriesByType('resource');
    const find = (sub) => {
      const e = list.find(x => x.name.includes(sub));
      return e ? { start: Math.round(e.startTime), name: e.name.split('/').pop(), afterMenu: Math.round(e.startTime - menuPerf) } : null;
    };
    return { menu: Math.round(menuPerf), enemy: find('/assets/sprite/enemies/'), boss: find('/assets/sprite/bosses/'), gal: find('/assets/bg/galaxy2.'), map: find('/assets/bg-map.jpg') };
  }, menuPerf);
  check(`${tag} lazy: enemy art requested after the home screen`, !!resT.enemy && resT.enemy.afterMenu >= -60, resT.enemy);
  check(`${tag} lazy: boss and next-galaxy art requested after the home screen (old bg-map.jpg never requested)`, !!resT.boss && !!resT.gal && !resT.map &&
    resT.boss.afterMenu >= -60 && resT.gal.afterMenu >= -60,
    { boss: resT.boss, gal: resT.gal, map: resT.map });
  const lazyDone = await page.evaluate(() => {
    const s = window.__lddGame.scene.scenes[0];
    const keys = Object.keys(s.textures.list);
    return {
      enemies: keys.filter(k => k.startsWith('sp_enemy_')).length,
      boss: keys.filter(k => k.startsWith('sp_boss_')).length,
      ships: keys.filter(k => k.startsWith('sp_ship_') || k.startsWith('sp_showroom_')).length,
      galaxies: keys.filter(k => k.startsWith('bgGalaxy')).length,
      bgMap: s.textures.exists('bgMap')
    };
  });
  check(`${tag} lazy: galaxy 1 + 2 art arrives after the home screen, later galaxies and other ships wait`,
    lazyDone.enemies >= 7 && lazyDone.boss >= 3 && lazyDone.galaxies === 2 && lazyDone.ships === 1 && !lazyDone.bgMap,
    lazyDone);
  check(`${tag} boot: zero console errors`, errors.length === 0, errors);
  await ctx.close();
}

/* ============================ B. LOW FPS -> LIGHT (both sizes) ============================ */
let lightState412 = null;
for (const [w, h, tag] of [[412, 915, '412'], [1280, 800, '1280']]) {
  const { ctx, page, errors } = await newPage(browser, w, h, { slowRaf: true });
  await page.goto(`${BASE}&low=${tag}&t=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await waitMenu(page);
  await page.waitForFunction(() => getComputedStyle(document.getElementById('boot')).pointerEvents === 'none', null, { timeout: 5000 });
  await clickPlay(page);
  await page.waitForFunction(() => {
    const s = window.__lddGame.scene.scenes[0];
    return s.mode === 'play' && s.levelNum === 1 && s.introT <= 0;
  }, null, { timeout: 10000 });
  await page.waitForFunction(() => window.LDD.perf.state().sampled, null, { timeout: 12000 });
  const st = await page.evaluate(() => ({
    state: window.LDD.perf.state(),
    key: localStorage.getItem('laserdash.perf.v1'),
    mode: window.__lddGame.scene.scenes[0].mode,
    neb: window.__lddGame.scene.scenes[0].nebLayers && window.__lddGame.scene.scenes[0].nebLayers[0].visible,
    trail: window.__lddGame.scene.scenes[0].gTrail && window.__lddGame.scene.scenes[0].gTrail.visible,
    engine: window.__lddGame.scene.scenes[0].gEngine && window.__lddGame.scene.scenes[0].gEngine.visible
  }));
  check(`${tag} low FPS: measured average is under 45`, st.state.avgFps > 3 && st.state.avgFps < 45, { avgFps: st.state.avgFps, frames: st.state.frames, elapsed: st.state.elapsed });
  check(`${tag} low FPS: LIGHT auto-enters and is saved`, st.state.active && st.state.mode === 'light' && st.state.reason === 'fps' && st.key === 'light', st.state);
  check(`${tag} low FPS: glow layers are off in LIGHT`, st.neb === false && st.trail === false && st.engine === false, { neb: st.neb, trail: st.trail, engine: st.engine });

  // wait a bit: game must keep running (not frozen)
  const frozen = await page.evaluate(async () => {
    const s = window.__lddGame.scene.scenes[0];
    const r0 = s.runTime;
    const t0 = s.timeLeft;
    await new Promise(r => setTimeout(r, 2600));
    return {
      runAdvanced: +(s.runTime - r0).toFixed(2),
      timeAdvanced: +(t0 - s.timeLeft).toFixed(2),
      mode: s.mode, paused: s.paused, shots: s.shots.length, active: window.LDD.perf.active()
    };
  });
  check(`${tag} LIGHT: gameplay keeps running`, frozen.mode === 'play' && frozen.paused === false && frozen.runAdvanced > 0.08 && frozen.timeAdvanced > 0.05,
    frozen);
  lightState412 = tag === '412' ? st : lightState412;

  if (tag === '1280') await page.screenshot({ path: `${OUT}/perf-light-1280.png` });
  if (tag === '412') await page.screenshot({ path: `${OUT}/perf-lowfps-412.png` });

  // reload: saved LIGHT must stay without a new FPS trigger
  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitMenu(page);
  const after = await page.evaluate(() => ({ state: window.LDD.perf.state(), key: localStorage.getItem('laserdash.perf.v1') }));
  check(`${tag} LIGHT: stays saved on the next load`, after.state.active === true && after.state.stored === 'light' && after.state.reason === 'saved' && after.key === 'light', after.state);
  check(`${tag} low FPS: zero console errors`, errors.length === 0, errors);
  await ctx.close();
}

/* ============================ C. PARTICLES, CAPS, BALANCE (412) ============================ */
{
  // normal reference page (fast RAF, no saved choice)
  const normal = await newPage(browser, 412, 915);
  await normal.page.goto(`${BASE}&cn=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await waitMenu(normal.page);
  await waitLazy(normal.page);
  const nPart = await normal.page.evaluate(() => {
    const s = window.__lddGame.scene.scenes[0];
    const a = s.sparkBurst.getAliveParticleCount();
    s.sparkBurst.explode(20, 195, 400);
    const spark = s.sparkBurst.getAliveParticleCount() - a;
    const b = s.boom.getAliveParticleCount();
    s.boom.explode(60, 195, 400);
    const boom = s.boom.getAliveParticleCount() - b;
    return { active: window.LDD.perf.active(), spark, boom, neb: s.nebLayers[0].visible, trail: s.gTrail.visible, engine: s.gEngine.visible };
  });

  // light page (saved light)
  const light = await newPage(browser, 412, 915, { perf: 'light' });
  await light.page.goto(`${BASE}&cl=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await waitMenu(light.page);
  await waitLazy(light.page);
  const lPart = await light.page.evaluate(() => {
    const s = window.__lddGame.scene.scenes[0];
    const a = s.sparkBurst.getAliveParticleCount();
    s.sparkBurst.explode(20, 195, 400);
    const spark = s.sparkBurst.getAliveParticleCount() - a;
    const b = s.boom.getAliveParticleCount();
    s.boom.explode(60, 195, 400);
    const boom = s.boom.getAliveParticleCount() - b;
    return { active: window.LDD.perf.active(), spark, boom, neb: s.nebLayers[0].visible, trail: s.gTrail.visible, engine: s.gEngine.visible };
  });
  check('particles: normal layout has glow layers on', nPart.active === false && nPart.neb && nPart.trail && nPart.engine, nPart);
  check('particles: LIGHT turns glow layers off', lPart.active === true && !lPart.neb && !lPart.trail && !lPart.engine, lPart);
  check('particles: preview burst 60 -> about half or less', nPart.boom >= 45 && lPart.boom >= 1 && lPart.boom <= nPart.boom * 0.5,
    { normalBoom: nPart.boom, lightBoom: lPart.boom });
  check('particles: spark burst 20 -> about half or less', nPart.spark >= 14 && lPart.spark >= 1 && lPart.spark <= nPart.spark * 0.5,
    { normalSpark: nPart.spark, lightSpark: lPart.spark });

  // draw caps: arrays stay full, only the drawn count is capped
  const caps = await light.page.evaluate(() => {
    const s = window.__lddGame.scene.scenes[0];
    const oldShots = s.shots;
    const oldEnemies = s.enemies;
    const shots = [];
    for (let i = 0; i < 40; i++) shots.push({ x: 80 + (i % 8) * 30, y: 200 + i * 4, vx: 0, vy: 0 });
    const enemies = [];
    for (let i = 0; i < 22; i++) enemies.push({ x: 90 + (i % 7) * 30, y: 200 + Math.floor(i / 7) * 40, type: 'scout', r: 10, flash: 0, hp: 3, alien: false, t: 0 });
    s.shots = shots;
    s.enemies = enemies;
    s.renderShots();
    const afterShots = s._perfLastDraw;
    s.renderEnemies();
    const afterEnemies = s._perfLastDraw;
    const out = {
      shotsDrawn: afterShots.shots, enemiesDrawn: afterEnemies.enemies,
      shotsLogic: s.shots.length, enemiesLogic: s.enemies.length,
      caps: { shots: window.LDD.perf.shotCap, enemies: window.LDD.perf.enemyCap }
    };
    s.shots = oldShots;
    s.enemies = oldEnemies;
    s.renderShots();
    s.renderEnemies();
    return out;
  });
  check('draw caps: at most 24 shots drawn, all 40 kept in logic', caps.shotsDrawn === 24 && caps.shotsLogic === 40, caps);
  check('draw caps: at most 16 enemies drawn, all 22 kept in logic', caps.enemiesDrawn === 16 && caps.enemiesLogic === 22, caps);

  // seeded daily run: exact same kills / score / damage in LIGHT and NORMAL
  async function sim(page, mode) {
    return await page.evaluate(({ mode }) => {
      const g = window.__lddGame;
      const sc = g.scene.scenes[0];
      if (g.loop.sleep) g.loop.sleep();
      else g.loop.stop();
      // deterministic randomness
      let seed = 0x5eed1234 >>> 0;
      Math.random = function () {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      if (sc.helpOpen) sc.hideHelp();
      if (sc.nameOpen) sc.closeName();
      if (sc.introCard) sc.closeIntro();
      if (sc.gateLayer) sc.closeGate(false);
      window.LDD.perf.setMode(mode, sc);
      sc.startGame(true); // seeded DAILY run
      if (sc.introLayer) sc.introLayer.setVisible(false);
      sc.introT = 0;
      const DT = 1000 / 60;
      let t = (window.performance && performance.now) ? performance.now() : 0;
      let steps = 0;
      for (let i = 0; i < 1200 && sc.mode === 'play'; i++) {
        // simple autopilot: sit under the lowest enemy (closest to the ship)
        let best = null;
        for (let j = 0; j < sc.enemies.length; j++) {
          const e = sc.enemies[j];
          if (!best || e.y > best.y) best = e;
        }
        if (best) {
          const rx = window.LDD.ROAD.x + 18;
          const rr = window.LDD.ROAD.right - 18;
          sc.ship.x = Math.max(rx, Math.min(rr, best.x));
        }
        t += DT;
        sc.sys.sceneUpdate.call(sc, t, DT);
        steps++;
      }
      const run = {
        steps, mode: sc.mode, kills: sc.kills, score: sc.score, wave: sc.wave,
        shield: sc.shield, shieldMax: sc.shieldMax, runTime: +sc.runTime.toFixed(3),
        enemies: sc.enemies.length, shots: sc.shots.length, active: window.LDD.perf.active()
      };
      // damage rule check on a fresh shield
      sc.mode = 'play';
      sc.invulnMs = 0;
      sc.shield = 100;
      sc.shieldMax = 100;
      const before = sc.shield;
      sc.damagePlayer(window.LDD.HIT_DMG, sc.ship.x, sc.ship.y);
      run.damage = before - sc.shield;
      return run;
    }, { mode });
  }
  // navigate both fresh for the run
  await normal.page.goto(`${BASE}&simn=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await waitMenu(normal.page);
  await waitLazy(normal.page);
  await normal.page.evaluate(() => { const s = window.__lddGame.scene.scenes[0]; if (s.helpOpen) s.hideHelp(); if (s.introCard) s.closeIntro(); });
  const simN = await sim(normal.page, 'normal');
  await light.page.goto(`${BASE}&siml=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await waitMenu(light.page);
  await waitLazy(light.page);
  await light.page.evaluate(() => { const s = window.__lddGame.scene.scenes[0]; if (s.helpOpen) s.hideHelp(); if (s.introCard) s.closeIntro(); });
  const simL = await sim(light.page, 'light');
  check('balance: light/normal simulation ran with real kills', simN.active === false && simL.active === true && simN.kills > 0 && simL.kills > 0,
    { normal: simN, light: simL });
  check('balance: same steps, kills, score, wave and time', simN.steps === simL.steps && simN.kills === simL.kills && simN.score === simL.score &&
    simN.wave === simL.wave && simN.runTime === simL.runTime, { normal: { kills: simN.kills, score: simN.score, wave: simN.wave, steps: simN.steps, time: simN.runTime }, light: { kills: simL.kills, score: simL.score, wave: simL.wave, steps: simL.steps, time: simL.runTime } });
  check('balance: same shield and same damage per hit', simN.shield === simL.shield && simN.damage === simL.damage && simN.damage > 0,
    { normalShield: simN.shield, lightShield: simL.shield, normalDamage: simN.damage, lightDamage: simL.damage });

  check('particles/caps 412: zero console errors', normal.errors.length === 0 && light.errors.length === 0, normal.errors.concat(light.errors));
  await normal.ctx.close();
  await light.ctx.close();
}

/* ============================ D. SETTINGS SWITCH PERSISTS ============================ */
{
  const { ctx, page, errors } = await newPage(browser, 412, 915);
  await page.goto(`${BASE}&set=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await waitMenu(page);
  await page.waitForFunction(() => getComputedStyle(document.getElementById('boot')).pointerEvents === 'none', null, { timeout: 5000 });
  await page.evaluate(() => {
    const s = window.__lddGame.scene.scenes[0];
    if (s.helpOpen) s.hideHelp();
    if (s.introCard) s.closeIntro();
    s.openSettings();
  });
  const before = await page.evaluate(() => {
    const s = window.__lddGame.scene.scenes[0];
    const labels = [];
    const walk = (o) => { if (!o) return; if (o.list) o.list.forEach(walk); if (o._en) labels.push(o._en); };
    walk(s.settingsLayer);
    return {
      hasPerformance: labels.indexOf('PERFORMANCE') >= 0,
      btnSec: s.menuPerfBtn && s.menuPerfBtn.t._en,
      btnText: s.menuPerfBtn && s.menuPerfBtn.t.text,
      active: window.LDD.perf.active(), key: localStorage.getItem('laserdash.perf.v1'),
      visible: s.settingsLayer.visible
    };
  });
  check('settings: PERFORMANCE row exists, NORMAL on a fresh profile', before.hasPerformance && before.btnSec === 'NORMAL' && before.btnText === 'NORMAL' && before.active === false && before.visible,
    before);

  // real handler path: tap the PERFORMANCE button
  const toLight = await page.evaluate(() => {
    const s = window.__lddGame.scene.scenes[0];
    const b = s.menuPerfBtn;
    s.clickButtons({ x: b.cx, y: b.cy }, 0);
    return { btn: b.t._en, text: b.t.text, active: window.LDD.perf.active(), key: localStorage.getItem('laserdash.perf.v1'), state: window.LDD.perf.state() };
  });
  check('settings: tap switches to LIGHT and saves', toLight.btn === 'LIGHT' && toLight.active === true && toLight.key === 'light', toLight);
  await page.waitForTimeout(250);
  await page.screenshot({ path: `${OUT}/perf-settings-light.png` });

  // reload -> still LIGHT
  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitMenu(page);
  const afterReload = await page.evaluate(() => ({ state: window.LDD.perf.state(), key: localStorage.getItem('laserdash.perf.v1'), active: window.LDD.perf.active() }));
  check('settings: LIGHT choice survives a reload', afterReload.active === true && afterReload.state.stored === 'light' && afterReload.state.reason === 'saved' && afterReload.key === 'light', afterReload);

  // switch back to NORMAL via the settings button
  await page.waitForFunction(() => getComputedStyle(document.getElementById('boot')).pointerEvents === 'none', null, { timeout: 5000 });
  const toNormal = await page.evaluate(() => {
    const s = window.__lddGame.scene.scenes[0];
    if (s.helpOpen) s.hideHelp();
    if (s.introCard) s.closeIntro();
    s.openSettings();
    const b = s.menuPerfBtn;
    const was = b.t._en;
    s.clickButtons({ x: b.cx, y: b.cy }, 0);
    return { was, btn: b.t._en, active: window.LDD.perf.active(), key: localStorage.getItem('laserdash.perf.v1') };
  });
  check('settings: tap again switches back to NORMAL and saves', toNormal.was === 'LIGHT' && toNormal.btn === 'NORMAL' && toNormal.active === false && toNormal.key === 'normal', toNormal);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await waitMenu(page);
  const afterNormal = await page.evaluate(() => ({ state: window.LDD.perf.state(), key: localStorage.getItem('laserdash.perf.v1'), active: window.LDD.perf.active(), neb: window.__lddGame.scene.scenes[0].nebLayers[0].visible }));
  check('settings: NORMAL choice survives a reload, glow back on', afterNormal.active === false && afterNormal.state.stored === 'normal' && afterNormal.state.reason === 'saved' && afterNormal.neb === true, afterNormal);
  check('settings: zero console errors', errors.length === 0, errors);
  await ctx.close();
}

/* ============================ E. SAVED NORMAL + LOW FPS ============================ */
{
  const { ctx, page, errors } = await newPage(browser, 412, 915, { slowRaf: true, perf: 'normal' });
  await page.goto(`${BASE}&savednormal=${Date.now()}`, { waitUntil: 'domcontentloaded' });
  await waitMenu(page);
  await page.waitForFunction(() => getComputedStyle(document.getElementById('boot')).pointerEvents === 'none', null, { timeout: 5000 });
  await clickPlay(page);
  await page.waitForFunction(() => {
    const s = window.__lddGame.scene.scenes[0];
    return s.mode === 'play' && s.levelNum === 1 && s.introT <= 0;
  }, null, { timeout: 10000 });
  // long enough for the automatic FPS sampler window (2.4 s) if it ran
  await page.waitForTimeout(4500);
  const st = await page.evaluate(() => ({ state: window.LDD.perf.state(), key: localStorage.getItem('laserdash.perf.v1'), neb: window.__lddGame.scene.scenes[0].nebLayers[0].visible, rect: (() => { const s = window.__lddGame.scene.scenes[0]; return { runTime: +s.runTime.toFixed(2), mode: s.mode }; })() }));
  check('saved NORMAL: slow frame rate does not override the manual choice', st.state.active === false && st.state.stored === 'normal' && st.state.reason === 'saved' && st.key === 'normal' && st.neb === true && st.rect.runTime > 0.2, st);
  check('saved NORMAL: zero console errors', errors.length === 0, errors);
  await ctx.close();
}

await browser.close();
const passed = results.filter(r => r.pass).length;
fs.writeFileSync(`${OUT}/perf-result.json`, JSON.stringify({ passed, total: results.length, bootTimes, results }, null, 2));
console.log('\nBOOT', JSON.stringify(bootTimes));
console.log(`${passed}/${results.length} PASS`);
console.log(passed === results.length ? 'ALL PASS' : 'FAIL');
process.exit(passed === results.length ? 0 : 1);
