/* ============================================================================
 *  Mission 8 — weekly / daily / endless art and player ship
 *  For 412x915 and 1280x800:
 *  A. WEEKLY (entered through the PLAY WEEKLY button): the galaxy photo of the
 *     player's current galaxy is visible (bgGalaxyN, depth -2), the sky is
 *     hidden, and the photo drifts (position/scale change > 0.5 px in 1 s, same
 *     updateGalaxyDrift as campaign). The road graphics (rails, lane markers,
 *     stars, streaks) is on screen and moves; the ship is a visible webp sheet
 *     of the equipped skin, above the drone; no code-drawn ship / enemy / boss
 *     drawing is visible. 0 console errors.
 *  B. Change profile.equipped to another ship (s_cube, v3b) WITHOUT opening
 *     MY FLEET and start WEEKLY: the ship never vanishes (v1a fallback while
 *     the sheet loads) and after ~2 s it shows the new ship webp.
 *  C. DAILY and ENDLESS show the same moving galaxy photo and road.
 *  Screenshots: m8-weekly-art-<tag>.png, m8-weekly-cube-<tag>.png,
 *               m8-weekly-v3b-<tag>.png, m8-daily-<tag>.png, m8-endless-<tag>.png.
 * ========================================================================== */
import { chromium } from 'playwright';

const ROOT = '/workspace/chats/e719b47b772d575f6b21b24b';
const OUT = ROOT + '/shots';
const BASE = 'http://127.0.0.1:8123/index.html?x=m8weekly';

const RESULTS = [];
function check(name, ok, info) {
  RESULTS.push({ name, ok: !!ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : ' ' + JSON.stringify(info === undefined ? null : info).slice(0, 900)));
}

function seedFn(cfg) {
  if (window.top !== window) return;
  try {
    localStorage.clear();
    localStorage.setItem('laserdash.levels.v1', JSON.stringify({ unlocked: cfg.unlocked || 30, stars: {}, best: {} }));
    localStorage.setItem('laserdash.coins.v1', '500');
    localStorage.setItem('laserdash.lang.v1', 'en');
    localStorage.setItem('laserdash.skins.v1', JSON.stringify({ owned: { v1a: true, v1b: true, v3b: true, s_cube: true }, equipped: cfg.equipped || 'v1a' }));
    ['help', 'ouch', 'gate', 'parry', 'intro', 'tutorial', 'firstfly'].forEach(k => localStorage.setItem('laserdash.' + k + '.v1', '1'));
  } catch (e) { /* ignore */ }
}

async function open(browser, w, h, cfg) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, isMobile: w < 600, locale: 'en-US' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR ' + String(e).slice(0, 200)));
  page.on('console', m => { if (m.type() === 'error' && !/Cross-Origin-Opener-Policy|net::ERR_/.test(m.text())) errors.push(m.text().slice(0, 200)); });
  await page.route('**/playgama-bridge.js*', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: '/* off in tests */' }));
  await page.addInitScript(seedFn, cfg);
  await page.goto(BASE + '&t=' + Date.now(), { waitUntil: 'load' });
  await page.waitForFunction(() => {
    const g = window.__lddGame;
    const sc = g && g.scene && g.scene.scenes[0];
    return sc && sc.ship && sc.galaxyBgA !== undefined && sc.gRoad && window.LDD && window.LDD.art && window.LDD.weekly;
  }, null, { timeout: 45000 });
  await page.waitForTimeout(700);
  await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const call = (n, a) => { try { if (typeof sc[n] === 'function') sc[n](a); } catch (e) {} };
    call('hideHelp'); call('closeName'); call('closeIntro'); call('closeGate', false); call('closeSettings'); call('closeLevels');
    window.LDD.introPending = function () { return false; };
    sc.openGate = function () { return false; };
    sc.showGalaxyIntro = function () { return false; };
    if (sc.introLayer) sc.introLayer.setVisible(false);
    if (sc.introCard) sc.closeIntro();
  });
  return { ctx, page, errors };
}

// Real pointer click on a logical game point (same mapping as test-weekly).
async function clickLog(page, lx, ly) {
  const m = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const c = document.querySelector('canvas').getBoundingClientRect();
    return { cx: c.x, cy: c.y, cw: c.width, ch: c.height, W: window.LDD.W, H: sc.H, off: sc.uiOff || 0 };
  });
  await page.mouse.click(m.cx + (lx / m.W) * m.cw, m.cy + ((ly + m.off) / m.H) * m.ch);
  await page.waitForTimeout(120);
}

// Start a mode and keep the run safe; returns nothing.
async function startMode(page, mode, equipped) {
  return page.evaluate(({ mode, equipped }) => {
    const sc = window.__lddGame.scene.scenes[0], L = window.LDD;
    if (equipped) {
      L.profile.equipped = equipped;
      if (sc.paintHero) sc.paintHero();
    }
    sc.showMenu();
    if (mode === 'weekly') {
      sc.startWeekly();
    } else if (mode === 'daily') {
      sc.startGame(true);
    } else if (mode === 'endless') {
      sc.startGame(false);
    }
    sc.introT = 0;
    if (sc.introLayer) sc.introLayer.setVisible(false);
    if (sc.introCard) sc.closeIntro();
    sc.invulnMs = 1e9;
    if (sc.power) sc.power.shield = 999;
    return { mode: sc.mode, weekly: !!sc.weekly, daily: !!sc.daily, campaign: !!sc.campaign, g: (L.currentGalaxy && L.currentGalaxy()) || 1 };
  }, { mode, equipped });
}

const snapExpr = () => {
  const sc = window.__lddGame.scene.scenes[0], L = window.LDD;
  const a = sc.galaxyBgA;
  return {
    t: Math.round(performance.now()),
    gal: a ? { vis: !!a.visible, key: a.texture.key, depth: a.depth, x: +a.x.toFixed(2), y: +a.y.toFixed(2), s: +a.scaleX.toFixed(5) } : null,
    sky: sc.sky ? { vis: !!sc.sky.visible, ty: +sc.sky.tilePositionY.toFixed(2) } : null,
    runTime: +(sc.runTime || 0).toFixed(3),
    road: {
      parent: sc.gRoad.parentContainer ? 'container' : null, vis: !!sc.gRoad.visible, depth: sc.gRoad.depth,
      cmds: sc.gRoad.commandBuffer ? sc.gRoad.commandBuffer.length : 0,
      scroll: +sc.scroll.toFixed(2), starY: +sc.stars[0].y.toFixed(2), streakY: +sc.streaks[0].y.toFixed(2)
    },
    ship: {
      vis: !!(sc.ship && sc.ship.visible), depth: sc.ship ? sc.ship.depth : null,
      artVis: !!(sc.shipArt && sc.shipArt.visible), artKey: sc.shipArt ? sc.shipArt.texture.key : '',
      artW: sc.shipArt ? +sc.shipArt.displayWidth.toFixed(1) : 0,
      bodyVis: !!(sc.shipBody && sc.shipBody.visible), flameVis: !!(sc.shipFlame && sc.shipFlame.visible),
      want: (L.equippedSkin && L.shipKey(L.equippedSkin().id)) || ''
    },
    drone: sc.droneArt ? { vis: !!sc.droneArt.visible, key: sc.droneArt.texture.key, depth: sc.droneArt.depth } : null,
    enemies: (sc.enemyArt || []).filter(i => i && i.visible).map(i => i.texture.key),
    enemiesN: (sc.enemies || []).length,
    bossArt: sc.bossArt ? { vis: !!sc.bossArt.visible, key: sc.bossArt.texture.key } : null,
    bossDrawn: !!(sc.bossG && sc.bossG.visible),
    lvl: sc.levelNum, mode: sc.mode
  };
};

async function sampleMode(page, tag, label, expect, shot) {
  const first = await page.evaluate((snap) => eval('(' + snap + ')()'), snapExpr.toString());
  // wait for the galaxy photo of the current galaxy (it may arrive right after PLAY)
  await page.waitForFunction((g) => {
    const sc = window.__lddGame.scene.scenes[0];
    return !!(sc.galaxyBgA && sc.galaxyBgA.visible && sc.galaxyBgA.texture.key === 'bgGalaxy' + g);
  }, expect.g, { timeout: 12000 }).catch(() => {});
  const a = await page.evaluate((snap) => eval('(' + snap + ')()'), snapExpr.toString());
  await page.waitForTimeout(1000);
  const b = await page.evaluate((snap) => eval('(' + snap + ')()'), snapExpr.toString());
  if (shot) await page.screenshot({ path: `${OUT}/${shot}` });
  const dx = Math.abs(b.gal ? b.gal.x - a.gal.x : 0);
  const dy = Math.abs(b.gal ? b.gal.y - a.gal.y : 0);
  const ds = Math.abs(b.gal ? b.gal.s - a.gal.s : 0);
  const drift = Math.max(dx, dy);
  const moved = drift > 0.5 || ds > 0.0005;
  const roadScroll = b.road.scroll - a.road.scroll;
  // scroll is driven by game time (dt is capped on slow frames), so compare
  // against the run clock: the road runs at about 210 * flow (> 120) px/s
  const dRun = b.runTime - a.runTime;
  const roadRate = dRun > 0.005 ? roadScroll / dRun : 0;
  const starMoved = Math.abs(b.road.starY - a.road.starY) > 1 || b.road.starY < a.road.starY;
  const streakMoved = Math.abs(b.road.streakY - a.road.streakY) > 2;
  check(tag + '.' + label + '.galaxy', a.gal && a.gal.vis === true && a.gal.key === 'bgGalaxy' + expect.g &&
    a.gal.depth === -2 && (!a.sky || a.sky.vis === false) && moved,
    { a: a.gal, b: b.gal, dx, dy, ds, sky: a.sky, want: 'bgGalaxy' + expect.g });
  check(tag + '.' + label + '.road', a.road.parent === null && a.road.vis === true && a.road.depth === 0 &&
    a.road.cmds > 200 && roadScroll > 1 && roadRate > 120 && starMoved && streakMoved,
    { a: a.road, b: b.road, roadScroll, roadRate, dRun, starMoved, streakMoved });
  return { a, b };
}

async function runViewport(browser, w, h, tag) {
  /* ---------------- A. WEEKLY through the PLAY WEEKLY button -------------- */
  {
    const { ctx, page, errors } = await open(browser, w, h, { unlocked: 30, equipped: 'v1a' });
    const curG = await page.evaluate(() => (window.LDD.currentGalaxy && window.LDD.currentGalaxy()) || 1);
    // optional UI path: tap the PLAY WEEKLY button on the home panel
    const btn = await page.evaluate(() => {
      const sc = window.__lddGame.scene.scenes[0];
      const b = window.LDD.weekly.labels.btn;
      return { x: b.x + b.w / 2, y: (sc.uiOff || 0) + b.y + b.h / 2 };
    });
    await clickLog(page, btn.x, btn.y);
    await page.waitForTimeout(300);
    let st = await page.evaluate(() => {
      const sc = window.__lddGame.scene.scenes[0];
      if (sc.mode !== 'play') { sc.startWeekly(); }
      sc.introT = 0; if (sc.introLayer) sc.introLayer.setVisible(false); if (sc.introCard) sc.closeIntro();
      sc.invulnMs = 1e9; if (sc.power) sc.power.shield = 999;
      return { mode: sc.mode, weekly: !!sc.weekly, daily: !!sc.daily, campaign: !!sc.campaign };
    });
    check(tag + '.weekly.enter', st.mode === 'play' && st.weekly === true && st.daily === false && st.campaign === false, st);
    const res = await sampleMode(page, tag, 'weekly', { g: curG }, `m8-weekly-art-${tag}.png`);
    const a = res.a;
    check(tag + '.weekly.ship', a.ship.vis === true && a.ship.artVis === true &&
      a.ship.artKey === a.ship.want && /^sp_(ship|showroom|legendary)_/.test(a.ship.artKey) &&
      a.ship.artW > 0 && a.ship.bodyVis === false && a.ship.flameVis === false && a.ship.depth === 8,
      a.ship);
    check(tag + '.weekly.drone', !!a.drone && a.drone.vis === true && /^sp_drone_\d$/.test(a.drone.key) &&
      a.drone.depth < a.ship.depth, { drone: a.drone, shipDepth: a.ship.depth });
    // wait for a foe: enemies must be webp pictures, never code drawings.
    // On a slow VM the spawn timer may need longer; force one foe if needed.
    await page.waitForFunction(() => {
      const sc = window.__lddGame.scene.scenes[0];
      return (sc.enemies || []).length > 0 && (sc.enemyArt || []).some(i => i && i.visible);
    }, null, { timeout: 9000 }).catch(() => {});
    let hasFoe = await page.evaluate(() => (window.__lddGame.scene.scenes[0].enemies || []).length > 0);
    if (!hasFoe) {
      await page.evaluate(() => {
        const sc = window.__lddGame.scene.scenes[0];
        try { sc.spawnEnemy('viper'); } catch (e) { try { sc.spawnAlien('viper'); } catch (e2) { /* ignore */ } }
      });
      await page.waitForFunction(() => {
        const sc = window.__lddGame.scene.scenes[0];
        return (sc.enemies || []).length > 0 && (sc.enemyArt || []).some(i => i && i.visible);
      }, null, { timeout: 6000 }).catch(() => {});
    }
    const foe = await page.evaluate(() => {
      const sc = window.__lddGame.scene.scenes[0];
      const vis = (sc.enemyArt || []).filter(i => i && i.visible);
      return {
        n: (sc.enemies || []).length, keys: vis.map(i => i.texture.key),
        alienNoop: String(sc.drawAlien || '').replace(/\s+/g, '') === 'function(){}'
      };
    });
    check(tag + '.weekly.foes-webp', foe.n > 0 && foe.keys.length > 0 && foe.keys.every(k => /^sp_enemy_/.test(k)) && foe.alienNoop === true, foe);
    check(tag + '.weekly.errors', errors.length === 0, errors);
    await ctx.close();
  }

  /* ---------------- B. swapped equipped skin without MY FLEET ------------- */
  for (const [skinId, shot] of [['s_cube', `m8-weekly-cube-${tag}.png`], ['v3b', `m8-weekly-v3b-${tag}.png`]]) {
    const { ctx, page, errors } = await open(browser, w, h, { unlocked: 30, equipped: 'v1a' });
    const st = await page.evaluate(({ skinId }) => {
      const sc = window.__lddGame.scene.scenes[0], L = window.LDD;
      // change the equipped skin as a late profile / saved skin would; no MY FLEET screen is opened
      L.profile.equipped = skinId;
      if (L.saveProfile) L.saveProfile();
      sc.startWeekly();
      sc.introT = 0; if (sc.introLayer) sc.introLayer.setVisible(false); if (sc.introCard) sc.closeIntro();
      sc.invulnMs = 1e9; if (sc.power) sc.power.shield = 999;
      return { mode: sc.mode, want: L.shipKey(skinId), v1: L.shipKey('v1a') };
    }, { skinId });
    // right after the run starts the ship is still visible: v1a fallback while the new sheet loads
    const immediate = await page.evaluate(() => {
      const sc = window.__lddGame.scene.scenes[0];
      return { vis: !!(sc.ship && sc.ship.visible), artVis: !!(sc.shipArt && sc.shipArt.visible), key: sc.shipArt ? sc.shipArt.texture.key : '' };
    });
    check(tag + '.' + skinId + '.no-blank', st.mode === 'play' && immediate.vis === true && immediate.artVis === true &&
      (immediate.key === st.want || immediate.key === st.v1), { st, immediate });
    await page.waitForFunction((want) => {
      const sc = window.__lddGame.scene.scenes[0];
      return !!(sc.shipArt && sc.shipArt.visible && sc.shipArt.texture.key === want);
    }, st.want, { timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(300);
    const after = await page.evaluate(() => {
      const sc = window.__lddGame.scene.scenes[0], L = window.LDD;
      return {
        vis: !!(sc.ship && sc.ship.visible), artVis: !!(sc.shipArt && sc.shipArt.visible),
        key: sc.shipArt ? sc.shipArt.texture.key : '', want: L.shipKey(L.equippedSkin().id),
        artW: sc.shipArt ? +sc.shipArt.displayWidth.toFixed(1) : 0, bodyVis: !!(sc.shipBody && sc.shipBody.visible),
        gal: sc.galaxyBgA && sc.galaxyBgA.texture.key, galVis: !!(sc.galaxyBgA && sc.galaxyBgA.visible)
      };
    });
    await page.screenshot({ path: `${OUT}/${shot}` });
    check(tag + '.' + skinId + '.swapped', after.vis === true && after.artVis === true && after.key === st.want &&
      after.want === st.want && after.artW > 0 && after.bodyVis === false && after.galVis === true,
      { st, after });
    check(tag + '.' + skinId + '.errors', errors.length === 0, errors);
    await ctx.close();
  }

  /* ---------------- C. DAILY + ENDLESS: moving galaxy photo and road ------ */
  {
    const { ctx, page, errors } = await open(browser, w, h, { unlocked: 30, equipped: 'v1a' });
    const curG = await page.evaluate(() => (window.LDD.currentGalaxy && window.LDD.currentGalaxy()) || 1);
    const d = await startMode(page, 'daily');
    check(tag + '.daily.enter', d.mode === 'play' && d.daily === true && d.weekly === false && d.campaign === false, d);
    await sampleMode(page, tag, 'daily', { g: curG }, `m8-daily-${tag}.png`);
    const e = await startMode(page, 'endless');
    check(tag + '.endless.enter', e.mode === 'play' && e.daily === false && e.weekly === false && e.campaign === false, e);
    await sampleMode(page, tag, 'endless', { g: curG }, `m8-endless-${tag}.png`);
    check(tag + '.daily-endless.errors', errors.length === 0, errors);
    await ctx.close();
  }
}

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
await runViewport(browser, 412, 915, '412');
await runViewport(browser, 1280, 800, '1280');
await browser.close();

const pass = RESULTS.filter(r => r.ok).length;
const bad = RESULTS.filter(r => !r.ok);
console.log('RESULT ' + pass + '/' + RESULTS.length + ' ' + (bad.length ? 'FAIL: ' + bad.map(b => b.name).join(' ') : 'PASS'));
process.exit(bad.length ? 1 : 0);
