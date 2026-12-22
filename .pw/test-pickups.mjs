/* ============================================================================
 *  Piece 31 — POWER PICKUPS (timed weapons in a run) test
 *  A. 412x915:
 *     - drops only from campaign level 4: hidden on levels 1-3, on boss levels
 *       and on "no power-up" levels;
 *     - first drop 18-28 s from a seeded generator (same run = same drop),
 *       falls from above the screen, max 2 on screen, seeded gaps in endless;
 *     - TRIPLE: 3 bolts at ±14°, 10 s, 3 damage per burst;
 *     - WIDE BEAM: 1 wide bolt (width x2.2, damage x1.5), 8 s, wider hit;
 *     - HOMING: main gun off, 2 homing missiles every 0.5 s, 10 s, light hit,
 *       score and kills stay on the normal path;
 *     - timer runs out -> normal gun + soft end sound;
 *     - a second pickup replaces the first (no stacking);
 *     - blocked in Boss Rush, Weekly, Daily, Crazy end, ASSIST;
 *     - HUD badge with icon, name, time and a depleting bar;
 *     - i18n ar/fr/es/en (HUD label + popup);
 *     - 0 console errors.
 *  B. 1280x800: same pickup + HUD flow on the wide layout.
 *  Screenshots: pickups-field-412, pickups-hud-412, pickups-wide-1280.
 *  Run:  node test-pickups.mjs   (server on 127.0.0.1:8123 = dist/game)
 * ========================================================================== */
import { chromium } from 'playwright';

const BASE = 'http://127.0.0.1:8123/index.html?x=pickups';
const OUT = '/workspace/chats/e719b47b772d575f6b21b24b/shots';

function seedScript(opt) {
  return (o) => {
    if (window.top !== window) return;
    try {
      if (localStorage.getItem('__pk_seeded')) return;
      localStorage.setItem('__pk_seeded', '1');
      localStorage.setItem('laserdash.coins.v1', '0');
      localStorage.setItem('laserdash.skins.v1', JSON.stringify({ owned: { v1a: true }, equipped: 'v1a' }));
      localStorage.setItem('laserdash.upgrades.v1', JSON.stringify({ fire: 0, shield: 0, magnet: 0, speed: 0 }));
      localStorage.setItem('laserdash.shipxp.v1', '{}');
      localStorage.setItem('laserdash.levels.v1', JSON.stringify({ unlocked: 12, stars: {}, best: { 10: { s: 1500, t: 9 } } }));
      localStorage.setItem('laserdash.lang.v1', o.lang || 'en');
      localStorage.setItem('laserdash.flash.v1', '0');
      localStorage.setItem('laserdash.help.v1', '1');
      localStorage.setItem('laserdash.ouch.v1', '1');
      localStorage.setItem('laserdash.tutorial.v1', '1');
      localStorage.setItem('laserdash.firstfly.v1', '1');
      localStorage.setItem('laserdash.tips.v1', JSON.stringify({ mini: 1, hex: 1, eye: 1 }));
    } catch (e) { /* ignore */ }
  };
}

async function open(browser, w, h, opt = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, isMobile: w < 600, locale: 'en-US' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('Cross-Origin-Opener-Policy')) errors.push(m.text()); });
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
  await page.route('**/poki-sdk.js*', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: '/* stub */' }));
  await page.addInitScript(seedScript(opt), opt);
  await page.goto(BASE + '&t=' + Date.now(), { waitUntil: 'load' });
  await page.waitForFunction(() => {
    const g = window.__lddGame;
    const sc = g && g.scene && g.scene.scenes[0];
    return sc && sc.ship && sc._pkG && window.LDD.pickups && window.LDD.bossrush && window.LDD.crazy &&
      window.LDD.LEVELS && window.LDD.LEVELS.length >= 110 && window.LDD.setLang && window.LDD.setReduceFlash;
  }, null, { timeout: 45000 });
  await page.waitForTimeout(900);
  await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    if (sc.helpOpen) sc.hideHelp();
    if (sc.nameOpen) sc.closeName();
    if (sc.introCard) sc.closeIntro();
    if (sc.gateLayer) sc.closeGate(false);
    if (sc.levelsOpen) sc.closeLevels();
    if (sc.settingsOpen) sc.closeSettings();
  });
  await page.waitForTimeout(150);
  await page.evaluate(() => {
    const DT = 1000 / 60;
    const g = window.__lddGame;
    const sc = g.scene.scenes[0];
    g.loop.sleep();
    window.__gtime = performance.now();
    window.__sc = function () { return sc; };
    window.__step = function (n) {
      for (let i = 0; i < n; i++) {
        window.__gtime += DT;
        sc.sys.sceneUpdate.call(sc, window.__gtime, DT);
      }
    };
    // quiet frames: no damage, no auto fire, regular spawns cleared.
    // `keep` (optional) stays in the enemy list so shots / missiles hit it.
    window.__quiet = function (n, keep) {
      const ks = keep ? (Array.isArray(keep) ? keep : [keep]) : [];
      for (let i = 0; i < n; i++) {
        sc.enemies = ks.filter(e => e.hp > 0);
        sc.foeShots.length = 0;
        sc.lasers.length = 0;
        sc.fireCd = 1e9;
        sc.invulnMs = 1e6;
        if (sc.power) sc.power.shield = 999;
        window.__step(1);
      }
    };
    window.__fake = function (x, y, hp, r) {
      return { type: 'viper', x: x, y: y, r: r || 13, hp: hp || 20, maxHp: hp || 20, points: 100, coin: 1, drop: 0, flash: 0, phase: 0, speed: 0, fireCd: 1e9, freq: 1, amp: 0, baseX: x };
    };
    window.__startLevel = function (n) {
      sc.startLevel(n); window.__step(1); sc.introT = 0; if (sc.introLayer) sc.introLayer.setVisible(false);
      if (sc._bossIntro) { sc.introT = 0; }
      window.__step(2);
    };
    window.__startEndless = function () {
      sc.startGame(false); sc.introT = 0; if (sc.introLayer) sc.introLayer.setVisible(false); window.__step(2);
    };
    // drop a pickup of a chosen type right above the ship and catch it
    window.__give = function (type) {
      sc.enemies.length = 0; sc.foeShots.length = 0; sc.shots.length = 0; sc.lasers.length = 0;
      sc.ship.x = 195; sc.ship.y = sc.H - 220;
      window.LDD.pickups.spawn(type);
      const q = sc._pk.list[sc._pk.list.length - 1];
      q.x = q.x0 = sc.ship.x; q.y = sc.ship.y - 34; q.amp = 0; q.vy = 180;
      const want = sc._pk.collected + 1;
      for (let i = 0; i < 40 && sc._pk.collected < want; i++) window.__quiet(1);
      window.__quiet(1);
      return window.LDD.pickups.state();
    };
    window.__fire = function () {
      sc.shots.length = 0;
      sc.fireCd = 0;
      sc.tryShoot(1);
      return sc.shots.map(s => ({ pk: s.pk || '', dmg: s.dmg, hr: s.hr || 0, pw: s.pw || 1, vx: +s.vx.toFixed(2), vy: +s.vy.toFixed(2), x: s.x, y: s.y }));
    };
    window.__state = function () { return window.LDD.pickups.state(); };
  });
  return { ctx, page, errors };
}

async function shot(page, name) {
  await page.evaluate(() => window.__lddGame.loop.wake());
  await page.waitForTimeout(420);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  await page.evaluate(() => window.__lddGame.loop.sleep());
}

const RESULTS = [];
function check(group, ok, info) {
  RESULTS.push({ group, ok: !!ok });
  if (!ok) console.log('FAIL', group, JSON.stringify(info));
}

const browser = await chromium.launch();

/* ========================================================================== */
/*  A. 412x915                                                                 */
/* ========================================================================== */
{
  const { ctx, page, errors } = await open(browser, 412, 915);

  // ---- 1. before campaign level 4: no drops ------------------------------
  const low = await page.evaluate(() => {
    window.__startLevel(1);
    const s0 = window.__state();
    window.__quiet(30 * 60);
    const s1 = window.__state();
    return { s0: { eligible: s0.eligible, blocked: s0.blocked, level: s0.level, art: s0.hasArt }, s1: { spawns: s1.spawns, list: s1.list.length, hud: s1.hud.on } };
  });
  check('A.hidden.low', low.s0.eligible === false && low.s0.blocked === 'level' && low.s0.level === 1 &&
    low.s0.art === true && low.s1.spawns === 0 && low.s1.list === 0 && low.s1.hud === false, low);

  // ---- 2. campaign level 4: first drop 18-28 s, from above the screen ------
  const sp = await page.evaluate(() => {
    const L = window.LDD;
    const sc = window.__sc();
    window.__startLevel(4);
    const s0 = window.__state();
    let first = null, t = 0, maxOn = 0, imgsOk = true;
    for (let i = 0; i < 28 * 60 && !first; i++) {
      sc.ship.x = 40; sc.ship.y = 200;     // away from the drop lane
      window.__quiet(1);
      t += 1 / 60;
      const st = window.__state();
      maxOn = Math.max(maxOn, st.list.length);
      if (st.list.length) st.imgs.forEach(v => { if (!v) imgsOk = false; });
      if (st.spawns >= 1) {
        const p = st.list[st.list.length - 1];
        first = { t: +t.toFixed(2), type: p.type, y: p.y, x: p.x, next: st.next, listLen: st.list.length };
      }
    }
    return { s0: { eligible: s0.eligible, blocked: s0.blocked, level: s0.level, next: s0.next, art: s0.hasArt, hudIconTex: s0.hudIconTex, dur: L.pickups.DUR, min: L.pickups.SPAWN_MIN, max: L.pickups.SPAWN_MAX, maxOn: L.pickups.MAX_ON }, first, maxOn, imgsOk };
  });
  check('A.level4.spawn', sp.s0.eligible === true && sp.s0.blocked === '' && sp.s0.level === 4 &&
    sp.s0.next >= 18 && sp.s0.next <= 28 && sp.s0.art === true &&
    !!sp.first && sp.first.t >= 18 && sp.first.t <= 28.05 && sp.first.y < 0 &&
    ['triple', 'beam', 'homing'].indexOf(sp.first.type) >= 0 && sp.first.listLen <= 2 &&
    sp.maxOn <= 2 && sp.imgsOk === true && sp.first.next >= 18 && sp.first.next <= 28, sp);

  // ---- 3. endless: seeded gaps 18-28 s, same run = same drops, max 2 -------
  const cad = await page.evaluate(() => {
    const L = window.LDD;
    const sc = window.__sc();
    function run() {
      window.__startEndless();
      sc._pk.list.length = 0;
      if (sc._pk.active) { sc._pk.active = null; }
      let t = 0, times = [], types = [], xs = [], maxOn = 0, lastSpawns = 0;
      for (let i = 0; i < 80 * 60 && times.length < 3; i++) {
        sc.ship.x = 40; sc.ship.y = 200;
        window.__quiet(1);
        t += 1 / 60;
        const st = window.__state();
        maxOn = Math.max(maxOn, st.list.length);
        if (st.spawns > lastSpawns) {
          const p = st.list[st.list.length - 1];
          times.push(+t.toFixed(2)); types.push(p.type); xs.push(p.x);
          lastSpawns = st.spawns;
        }
      }
      return { eligible: window.__state().eligible, endless: window.__state().endless, times: times, types: types, xs: xs, maxOn: maxOn, spawns: sc._pk.spawns };
    }
    const a = run();
    const b = run();
    return { a: a, b: b };
  });
  const gapsOk = cad.a.times.length >= 3 && cad.a.times[0] >= 18 && cad.a.times[0] <= 28.05 &&
    (cad.a.times[1] - cad.a.times[0]) >= 17.9 && (cad.a.times[1] - cad.a.times[0]) <= 28.1 &&
    (cad.a.times[2] - cad.a.times[1]) >= 17.9 && (cad.a.times[2] - cad.a.times[1]) <= 28.1;
  const seededOk = cad.a.times.length >= 3 && cad.b.times.length >= 3 &&
    JSON.stringify(cad.a.times) === JSON.stringify(cad.b.times) && JSON.stringify(cad.a.types) === JSON.stringify(cad.b.types) &&
    JSON.stringify(cad.a.xs) === JSON.stringify(cad.b.xs);
  check('A.endless.seed', cad.a.eligible === true && cad.a.endless === true && gapsOk && seededOk && cad.a.maxOn <= 2 && cad.b.maxOn <= 2, cad);

  // ---- 4. TRIPLE: 3 bolts ±14°, 10 s, 3 damage per burst, then normal ------
  const tri = await page.evaluate(() => {
    const sc = window.__sc();
    const TR = Math.tan(14 * Math.PI / 180);
    window.__startLevel(7);
    sc.ship.x = 195; sc.ship.y = sc.H - 220;
    // normal gun first
    sc.enemies.length = 0;
    const base = window.__fire();
    // the normal gun misses a target 23 px to the side (radius 6 + enemy 13)
    sc.shots.length = 0; sc.fireCd = 0; sc.tryShoot(1);
    const bs = sc.shots[0];
    const be = window.__fake(bs.x + 23, bs.y, 20, 13);
    sc.enemies = [be];
    sc.checkHits();
    const baseMiss = be.hp;

    const g0 = window.__give('triple');
    const shots = window.__fire();
    const h = window.__state().hud;
    // real damage: one target on each fan line (150 px ahead) -> 1 point each
    const D = 150, off = 8 + D * TR;
    sc.shots.length = 0; sc.enemies.length = 0;
    const eL = window.__fake(sc.ship.x - off, sc.ship.y - D, 20, 13);
    const eC = window.__fake(sc.ship.x, sc.ship.y - D, 20, 13);
    const eR = window.__fake(sc.ship.x + off, sc.ship.y - D, 20, 13);
    sc.enemies = [eL, eC, eR];
    sc.fireCd = 0; sc.tryShoot(1);
    const kills0 = sc.kills, score0 = sc.score;
    window.__quiet(40, [eL, eC, eR]);
    const hpAfter = { L: eL.hp, C: eC.hp, R: eR.hp };
    // timer: still on near 10 s, off after it
    window.__quiet(Math.round((9.6 - 0.6) * 60));
    const midLeft = window.__state().active ? window.__state().active.left : -1;
    window.__quiet(60);
    const after = window.__state();
    const shotsAfter = window.__fire();
    return {
      base: base, baseMiss: baseMiss, g0: { active: g0.active, left: g0.active && g0.active.left, max: g0.active && g0.active.max, hudOn: g0.hud.on, icon: g0.hud.icon, tex: g0.hudIconTex, snd: g0.sndPickup },
      shots: shots, hud: h, hpAfter: hpAfter, kills0: kills0, score0: score0, kills1: sc.kills, score1: sc.score,
      midLeft: midLeft, afterActive: after.active, ends: after.ends, lastReason: after.lastReason, sndEnd: after.sndEnd, shotsAfter: shotsAfter, tr: TR
    };
  });
  const triShots = tri.shots;
  const triAng = triShots.length === 3 && triShots[0].pk === 'triple' && triShots.every(s => s.pk === 'triple' && s.dmg === 1) &&
    Math.abs(Math.abs(triShots[0].vx / triShots[0].vy) - tri.tr) < 0.01 && Math.abs(Math.abs(triShots[2].vx / triShots[2].vy) - tri.tr) < 0.01 &&
    triShots[0].vx < 0 && triShots[2].vx > 0 && triShots[1].vx === 0 && triShots[0].vy < 0 && triShots[1].vy < 0;
  check('A.triple.shots', tri.base.length === 1 && tri.base[0].pk === '' && tri.base[0].dmg === 1 && tri.baseMiss === 20 && triAng, tri);
  check('A.triple.dmg', tri.hpAfter.L === 19 && tri.hpAfter.C === 19 && tri.hpAfter.R === 19 && tri.kills1 === tri.kills0 && tri.score1 === tri.score0, { hp: tri.hpAfter, k: [tri.kills0, tri.kills1], s: [tri.score0, tri.score1] });
  check('A.triple.hud', tri.g0.active && tri.g0.active.type === 'triple' && tri.g0.active.left > 9.7 && tri.g0.active.left <= 10 && tri.g0.active.max === 10 &&
    tri.g0.hudOn === true && tri.g0.icon === true && tri.g0.tex === 'pk_triple' && tri.g0.snd >= 1 &&
    tri.hud.label === 'TRIPLE' && tri.hud.type === 'triple' && tri.hud.y === 128 && typeof tri.hud.left === 'number' && tri.hud.left > 9.7 &&
    tri.hud.ratio > 0.97 && tri.hud.barW === tri.hud.w - 48, tri.g0);
  check('A.triple.time', tri.midLeft > 0 && tri.midLeft < 0.5 && tri.afterActive === null && tri.ends === 1 && tri.lastReason === 'time' &&
    tri.sndEnd === 1 && tri.shotsAfter.length === 1 && tri.shotsAfter[0].pk === '' && tri.shotsAfter[0].dmg === 1, { mid: tri.midLeft, after: tri.afterActive, ends: tri.ends, r: tri.lastReason, snd: tri.sndEnd, sa: tri.shotsAfter });

  // ---- 5. WIDE BEAM: 1 wide bolt (x2.2, dmg x1.5), 8 s, wider hit ----------
  const bm = await page.evaluate(() => {
    const sc = window.__sc();
    window.__startLevel(7);
    const g0 = window.__give('beam');
    const h0 = window.__state().hud;
    const shots = window.__fire();
    // wider hit: target 23 px to the side -> beam hits, normal bolt missed
    sc.shots.length = 0; sc.fireCd = 0; sc.tryShoot(1);
    const s = sc.shots[0];
    const e = window.__fake(s.x + 23, s.y, 20, 13);
    sc.enemies = [e];
    sc.checkHits();
    const beamHit = { hp: e.hp, gone: sc.enemies.indexOf(e) < 0 };
    // plain hit in front: 1.5 damage off 20 -> 18.5
    sc.shots.length = 0; sc.enemies.length = 0;
    const e2 = window.__fake(sc.ship.x, sc.ship.y - 120, 20, 13);
    sc.enemies = [e2];
    sc.fireCd = 0; sc.tryShoot(1);
    window.__quiet(24, e2);
    const hpAfter = sc.enemies.indexOf(e2) >= 0 ? e2.hp : 0;
    // HUD bar shrinks with time
    const hA = window.__state().hud;
    const leftA = window.__state().active.left;
    window.__quiet(120);
    const hB = window.__state().hud;
    const leftB = window.__state().active ? window.__state().active.left : 0;
    // run it out (8 s total)
    let guard = 0;
    while (window.__state().active && guard++ < 8 * 60) window.__quiet(1);
    const after = window.__state();
    const shotsAfter = window.__fire();
    return {
      g0: { active: g0.active, hud: h0, tex: g0.hudIconTex, snd: g0.sndPickup }, shots: shots, beamHit: beamHit, hpAfter: hpAfter,
      hA: hA, hB: hB, leftA: leftA, leftB: leftB, afterActive: after.active, ends: after.ends, lastReason: after.lastReason, shotsAfter: shotsAfter
    };
  });
  check('A.beam.shot', bm.g0.active && bm.g0.active.type === 'beam' && bm.g0.active.left > 7.7 && bm.g0.active.left <= 8 && bm.g0.active.max === 8 &&
    bm.g0.active.dmgMul === 1.5 && bm.g0.active.widthMul === 2.2 && bm.g0.snd >= 1 &&
    bm.shots.length === 1 && bm.shots[0].pk === 'beam' && bm.shots[0].dmg === 1.5 && Math.abs(bm.shots[0].hr - 13.2) < 0.01 && bm.shots[0].pw === 2.2, bm.g0);
  check('A.beam.hit', bm.beamHit.hp === 18.5 && bm.hpAfter === 18.5, { side: bm.beamHit, front: bm.hpAfter });
  check('A.beam.hud', bm.g0.hud.on === true && bm.g0.hud.label === 'WIDE BEAM' && bm.g0.tex === 'pk_beam' && bm.g0.hud.icon === true &&
    bm.hA.on === true && bm.hB.on === true && bm.leftB < bm.leftA - 1.8 && bm.leftB > bm.leftA - 2.2 &&
    bm.hB.ratio < bm.hA.ratio && Math.abs(bm.hB.ratio - bm.leftB / 8) < 0.02 && bm.hB.left < bm.hA.left, { g0: bm.g0, a: bm.leftA, b: bm.leftB, rA: bm.hA.ratio, rB: bm.hB.ratio });
  check('A.beam.time', bm.afterActive === null && bm.ends === 1 && bm.lastReason === 'time' && bm.shotsAfter.length === 1 && bm.shotsAfter[0].pk === '', { a: bm.afterActive, e: bm.ends, r: bm.lastReason, s: bm.shotsAfter });

  // ---- 6. HUD screenshot with the badge and live beam bolts ----------------
  await page.evaluate(() => {
    const sc = window.__sc();
    window.__startLevel(7);
    window.__give('beam');
    sc.ship.x = 195; sc.ship.y = sc.H - 220;
    sc.enemies = [window.__fake(120, 330, 60, 13), window.__fake(275, 280, 60, 13)];
    if (sc.power) sc.power.shield = 0;
    sc.invulnMs = 1e6;
    sc.shots.length = 0; sc.fireCd = 0; sc.tryShoot(1);
  });
  await shot(page, 'pickups-hud-412');
  const hudShot = await page.evaluate(() => {
    const st = window.__state();
    return { active: st.active, hud: st.hud, tex: st.hudIconTex, text: st.text };
  });
  check('A.shot.hud', hudShot.active && hudShot.active.type === 'beam' && hudShot.hud.on === true && hudShot.tex === 'pk_beam' &&
    hudShot.text.visible === true && /^WIDE BEAM\s+\d+\.\ds$/.test(hudShot.text.en) && hudShot.text.x === hudShot.hud.x + 36 &&
    hudShot.hud.iconX === hudShot.hud.x + 18 && hudShot.hud.barW === hudShot.hud.w - 48, hudShot);

  // ---- 7. HOMING: main gun off, 2 missiles every 0.5 s, 10 s, light hit ----
  const hm = await page.evaluate(() => {
    const sc = window.__sc();
    window.__startLevel(7);
    const g0 = window.__give('homing');
    const h0 = window.__state().hud;
    sc.shots.length = 0; sc.enemies.length = 0; sc._pk.missiles.length = 0;
    const off = window.__fire();
    window.__quiet(31);                      // next volley ~0.5 s after the first
    const m1 = window.__state().missiles;
    const s1 = window.__state().sndShot;
    // a 30 HP target ahead: missiles steer to it and chip 1 point each
    const e = window.__fake(195, 190, 30, 13);
    sc.enemies = [e];
    const sc0 = sc.score, k0 = sc.kills;
    window.__quiet(105, e);                  // ~1.75 s with the target
    const st2 = window.__state();
    const hp = sc.enemies.indexOf(e) >= 0 ? e.hp : 0;
    const launched = st2.sndShot;
    const scoreSame = sc.score === sc0, killsSame = sc.kills === k0;
    let guard = 0;
    while (window.__state().active && guard++ < 12 * 60) window.__quiet(1, e);
    const after = window.__state();
    const shotsAfter = window.__fire();
    return { g0: { active: g0.active, left: g0.active && g0.active.left, max: g0.active && g0.active.max }, h0: h0, tex: g0.hudIconTex, snd: g0.sndPickup, off: off.length, m1: m1, s1: s1, hp: hp, launched: launched, scoreSame: scoreSame, killsSame: killsSame, afterActive: after.active, ends: after.ends, lastReason: after.lastReason, shotsAfter: shotsAfter };
  });
  check('A.homing.start', hm.g0.active && hm.g0.active.type === 'homing' && hm.g0.active.left > 9.7 && hm.g0.active.left <= 10 && hm.g0.active.max === 10 &&
    hm.h0.on === true && hm.h0.label === 'HOMING' && hm.tex === 'pk_homing' && hm.snd >= 1 && hm.off === 0, { g0: hm.g0, h0: hm.h0 });
  check('A.homing.volley', hm.s1 === 2 && hm.m1 === 2 && hm.launched >= 4 && hm.launched <= 6 && hm.hp <= 28 && hm.hp >= 22 && hm.scoreSame === true && hm.killsSame === true,
    { sndShot: hm.s1, m1: hm.m1, launched: hm.launched, hp: hm.hp, score: hm.scoreSame, kills: hm.killsSame });
  check('A.homing.time', hm.afterActive === null && hm.ends === 1 && hm.lastReason === 'time' && hm.shotsAfter.length === 1 && hm.shotsAfter[0].pk === '', { a: hm.afterActive, e: hm.ends, r: hm.lastReason, s: hm.shotsAfter });

  // ---- 8. second pickup replaces the first (no stacking) -------------------
  const rep = await page.evaluate(() => {
    const sc = window.__sc();
    window.__startLevel(7);
    const g1 = window.__give('triple');
    const g2 = window.__give('beam');
    const shots2 = window.__fire();
    const g3 = window.__give('homing');
    const off = window.__fire();
    // run out the homing timer
    let guard = 0;
    while (window.__state().active && guard++ < 12 * 60) window.__quiet(1);
    const after = window.__state();
    return {
      t1: g1.active && g1.active.type, t2: g2.active && g2.active.type, left2: g2.active && g2.active.left, replaced2: g2.replaced, collected2: g2.collected,
      shots2: shots2, t3: g3.active && g3.active.type, replaced3: g3.replaced, collected3: g3.collected, off: off.length,
      afterActive: after.active, ends: after.ends, replaced: after.replaced, collected: after.collected
    };
  });
  check('A.replace', rep.t1 === 'triple' && rep.t2 === 'beam' && rep.left2 > 7.7 && rep.replaced2 === 1 && rep.collected2 === 2 &&
    rep.shots2.length === 1 && rep.shots2[0].pk === 'beam' && rep.shots2[0].dmg === 1.5 &&
    rep.t3 === 'homing' && rep.replaced3 === 2 && rep.collected3 === 3 && rep.off === 0 &&
    rep.afterActive === null && rep.ends === 1 && rep.replaced === 2 && rep.collected === 3, rep);

  // ---- 9. blocked: no-power level, endless boss time, bossrush, weekly, daily, crazy, assist
  const blocked = await page.evaluate(() => {
    const L = window.LDD;
    const sc = window.__sc();
    const out = {};
    function watch(seconds) {
      let maxOn = 0;
      for (let i = 0; i < seconds * 60; i++) {
        sc.ship.x = 40; sc.ship.y = 200;
        window.__quiet(1);
        maxOn = Math.max(maxOn, sc._pk.list.length);
      }
      return { state: window.__state(), maxOn: maxOn };
    }
    // campaign level 6: "NO POWER-UPS" twist
    window.__startLevel(6);
    let w = watch(30);
    out.nopowers = { blocked: w.state.blocked, eligible: w.state.eligible, spawns: w.state.spawns };

    // endless, boss on screen: no new drop during the boss fight
    window.__startEndless();
    sc._pk.list.length = 0;
    const e0 = window.__state();
    sc.boss = { x: 195, y: 200, r: 46, hp: 900, maxHp: 900, flash: 0, t: 0, shotCd: 9, sweepCd: 99, entering: false };
    window.__step(1);
    w = watch(30);
    out.boss = { endlessEligible: e0.eligible && e0.endless, blocked: w.state.blocked, boss: w.state.boss, spawns: w.state.spawns, maxOn: w.maxOn };

    // Boss Rush
    sc.showMenu(); window.__step(1);
    const brStart = L.bossrush.start('dread');
    sc.introT = 0; if (sc.introLayer) sc.introLayer.setVisible(false);
    window.__step(2);
    w = watch(25);
    out.bossrush = { start: !!brStart, blocked: w.state.blocked, eligible: w.state.eligible, spawns: w.state.spawns, mode: sc.mode, br: !!(sc.bossRush && sc.bossRush.active) };
    sc.showMenu(); window.__step(1);

    // Weekly
    sc.startWeekly(); sc.introT = 0; if (sc.introLayer) sc.introLayer.setVisible(false); window.__step(2);
    w = watch(30);
    out.weekly = { blocked: w.state.blocked, eligible: w.state.eligible, spawns: w.state.spawns, weekly: !!sc.weekly };
    sc.showMenu(); window.__step(1);

    // Daily
    sc.startGame(true); sc.introT = 0; if (sc.introLayer) sc.introLayer.setVisible(false); window.__step(2);
    w = watch(30);
    out.daily = { blocked: w.state.blocked, eligible: w.state.eligible, spawns: w.state.spawns, daily: !!sc.daily };
    sc.showMenu(); window.__step(1);

    // Endless + Crazy Night
    window.__startEndless();
    const e1 = window.__state();
    sc.crazy = true; sc.crazyInfo = L.crazy.info(6);
    w = watch(30);
    out.crazyEndless = { endlessEligible: e1.eligible && e1.endless, blocked: w.state.blocked, eligible: w.state.eligible, spawns: w.state.spawns, crazy: !!sc.crazy };

    // ASSIST
    sc.crazy = false; sc.crazyInfo = null;
    window.__startEndless();
    sc.assist = true;
    w = watch(30);
    out.assist = { blocked: w.state.blocked, eligible: w.state.eligible, spawns: w.state.spawns };
    sc.assist = false;
    return out;
  });
  check('A.blocked.nopowers', blocked.nopowers.blocked === 'nopowers' && blocked.nopowers.eligible === false && blocked.nopowers.spawns === 0, blocked.nopowers);
  check('A.blocked.boss', blocked.boss.endlessEligible === true && blocked.boss.boss === true && blocked.boss.blocked === '' && blocked.boss.spawns === 0 && blocked.boss.maxOn === 0, blocked.boss);
  check('A.blocked.bossrush', blocked.bossrush.start === true && blocked.bossrush.blocked === 'bossrush' && blocked.bossrush.eligible === false && blocked.bossrush.spawns === 0 && blocked.bossrush.br === true && blocked.bossrush.mode === 'play', blocked.bossrush);
  check('A.blocked.weekly', blocked.weekly.blocked === 'weekly' && blocked.weekly.weekly === true && blocked.weekly.eligible === false && blocked.weekly.spawns === 0, blocked.weekly);
  check('A.blocked.daily', blocked.daily.blocked === 'daily' && blocked.daily.daily === true && blocked.daily.eligible === false && blocked.daily.spawns === 0, blocked.daily);
  check('A.blocked.crazy', blocked.crazyEndless.endlessEligible === true && blocked.crazyEndless.crazy === true && blocked.crazyEndless.blocked === 'crazy' && blocked.crazyEndless.eligible === false && blocked.crazyEndless.spawns === 0, blocked.crazyEndless);
  check('A.blocked.assist', blocked.assist.blocked === 'assist' && blocked.assist.eligible === false && blocked.assist.spawns === 0, blocked.assist);

  // ---- 10. field screenshot: two pickup icons in the run -------------------
  await page.evaluate(() => {
    const L = window.LDD;
    const sc = window.__sc();
    window.__startEndless();
    sc.enemies.length = 0; sc.shots.length = 0;
    sc._pk.list.length = 0; sc._pk.active = null; sc._pk.next = 999;
    sc.ship.x = 195; sc.ship.y = sc.H - 150; sc.invulnMs = 1e6; sc.fireCd = 1e9; if (sc.power) sc.power.shield = 999;
    L.pickups.spawn('triple');
    L.pickups.spawn('homing');
    window.__quiet(260);   // let them fall to the middle of the screen
    sc.enemies = [window.__fake(195, 240, 60, 13)];
    sc._pk.next = 999;
    if (sc.power) sc.power.shield = 0;
    sc.invulnMs = 1e6;
  });
  await shot(page, 'pickups-field-412');
  const field = await page.evaluate(() => {
    const st = window.__state();
    return { list: st.list, imgs: st.imgs, hasArt: st.hasArt, art: { triple: st.hasArt } };
  });
  check('A.shot.field', field.list.length === 2 && field.list[0].y > 120 && field.list[0].y < 420 && field.imgs.every(Boolean) && field.hasArt === true, field);

  // ---- 11. i18n: ar / fr / es / en (HUD label + popup) ---------------------
  const i18n = await page.evaluate(() => {
    const L = window.LDD;
    const sc = window.__sc();
    const out = {};
    window.__startEndless();
    window.__give('beam');
    const want = { ar: 'شعاع عريض', fr: 'FAISCEAU LARGE', es: 'RAYO ANCHO', en: 'WIDE BEAM' };
    ['ar', 'fr', 'es', 'en'].forEach(function (lg) {
      L.setLang(lg);
      window.__step(1);
      const st = window.__state();
      out[lg] = {
        hudLabel: st.hud.label, hudText: st.text ? st.text.text : '', hudEn: st.text ? st.text.en : '',
        triple: L.t('TRIPLE'), beam: L.t('WIDE BEAM'), homing: L.t('HOMING'),
        tripleBang: L.t('TRIPLE!'), beamBang: L.t('WIDE BEAM!'), homingBang: L.t('HOMING!'), want: want[lg]
      };
    });
    // popup in Arabic: pick a triple and read the popup text object
    L.setLang('ar');
    window.__give('triple');
    let popup = null;
    for (let i = 0; i < sc.popups.length; i++) {
      const p = sc.popups[i];
      if (p._en === 'TRIPLE!') popup = { en: p._en, text: p.text };
    }
    out.popupAr = popup;
    L.setLang('en');
    window.__step(1);
    return out;
  });
  const i18nOk = ['ar', 'fr', 'es', 'en'].every(lg => {
    const r = i18n[lg];
    return r.hudLabel === r.want && r.hudText.indexOf(r.want) === 0 && /^\d+\.\ds$/.test(r.hudText.slice(r.want.length).trim()) &&
      r.triple && r.beam === r.want && r.homing && r.tripleBang && r.beamBang === (lg === 'ar' ? 'شعاع عريض!' : lg === 'fr' ? 'FAISCEAU LARGE !' : lg === 'es' ? '¡RAYO ANCHO!' : 'WIDE BEAM!') && r.homingBang;
  });
  check('A.i18n', i18nOk && i18n.ar.triple === 'ثلاثي' && i18n.ar.homing === 'متتبع' && i18n.fr.triple === 'TRIPLE' && i18n.fr.homing === 'GUIDÉ' &&
    i18n.es.homing === 'GUIADO' && i18n.en.homing === 'HOMING' && i18n.en.beam === 'WIDE BEAM' &&
    !!i18n.popupAr && i18n.popupAr.en === 'TRIPLE!' && i18n.popupAr.text === 'ثلاثي!', i18n);

  // ---- 12. console errors --------------------------------------------------
  check('A.errors', errors.length === 0, errors);
  await ctx.close();
}

/* ========================================================================== */
/*  B. 1280x800                                                                */
/* ========================================================================== */
{
  const { ctx, page, errors } = await open(browser, 1280, 800);
  const wide = await page.evaluate(() => {
    const L = window.LDD;
    const sc = window.__sc();
    window.__startLevel(7);
    const ws = L.widescreen && L.widescreen.state ? L.widescreen.state() : null;
    const s0 = window.__state();
    const g = window.__give('triple');
    const shots = window.__fire();
    const h = window.__state().hud;
    sc.ship.x = 195; sc.ship.y = sc.H - 220;
    sc.enemies = [window.__fake(120, 330, 60, 13), window.__fake(275, 280, 60, 13)];
    sc.shots.length = 0; sc.fireCd = 0; sc.tryShoot(1);
    window.__quiet(6);
    // second pickup replaces the triple
    const g2 = window.__give('beam');
    sc.enemies = [window.__fake(120, 330, 60, 13), window.__fake(275, 280, 60, 13)];
    if (sc.power) sc.power.shield = 0;
    sc.invulnMs = 1e6;
    sc.shots.length = 0; sc.fireCd = 0; sc.tryShoot(1);
    return {
      wide: !!(ws && ws.active), canvasW: ws && ws.canvasRect ? ws.canvasRect.width : 0, eligible: s0.eligible,
      g: g.active && g.active.type, shots: shots.length, hud: h, replaced: g2.replaced, active2: g2.active && g2.active.type,
      hud2: g2.hud, text2: g2.text, hudLeft: h.x, hudRight: h.x + h.w, W: L.W
    };
  });
  await shot(page, 'pickups-wide-1280');
  check('B.wide', wide.eligible === true && wide.g === 'triple' && wide.shots === 3 && wide.hud.on === true && wide.hud.label === 'TRIPLE' &&
    wide.hud.icon === true && wide.replaced === 1 && wide.active2 === 'beam' && wide.hud2.label === 'WIDE BEAM' &&
    wide.hudLeft >= 0 && wide.hudRight <= wide.W && wide.text2.visible === true && wide.text2.en.indexOf('WIDE BEAM') === 0 &&
    wide.W === 390, wide);
  check('B.errors', errors.length === 0, errors);
  await ctx.close();
}

await browser.close();

const pass = RESULTS.filter(r => r.ok).length;
const bad = RESULTS.filter(r => !r.ok);
console.log('RESULT ' + pass + '/' + RESULTS.length + ' ' + (bad.length ? 'FAIL: ' + bad.map(b => b.group).join(' ') : 'PASS'));
console.log(RESULTS.map(r => r.group + '=' + (r.ok ? 'PASS' : 'FAIL')).join(' '));
process.exit(bad.length ? 1 : 0);
