/* ============================================================================
 *  Piece 33 — GIFT CRATES (bonus targets inside the run) test
 *  A. 412x915:
 *     - locked on campaign levels 1-2, open from level 3 and in endless;
 *     - first crate 22-30 s from a seeded generator; same run = same crate
 *       (time, place, HP, reward); max 1 on screen; next crate only after the
 *       old one is gone; no crate while a boss is on screen;
 *     - spawn spot is inside the road, away from the ship and from enemies;
 *     - 3 webp pictures exist (crate_ok / crate_hurt / crate_broken) and the
 *       picture swaps to the hurt one after the first hit;
 *     - HP 2-3: normal gun breaks it in 2-3 hits; crate_hurt + HP pips show;
 *     - breaking gives shards, the burst frame, popup, sound counters;
 *     - works with: normal shot, drone bullet, parry arrow, pickup beam and
 *       pickup homing missiles; enemies passing over it do nothing;
 *     - rewards: +COINS (coins fly to HUD, coinsRun grows), SPEED / RAPID buff
 *       for 7 s (speedMul 1.35 / fireCd x0.72), LIFE +1 (capped);
 *     - seeded weights around 70% / 25% / 5%;
 *     - unbroken crate leaves after 9 s with no penalty;
 *     - blocked in Boss Rush, Weekly, Daily;
 *     - HUD gift badge sits under the pickup badge (no overlap); goal bar
 *       stays off in play; parry HUD badge does not overlap either;
 *     - reduce-flash: calm HUD, no strong pulse on the crate;
 *     - i18n ar/fr/es/en for +COINS / SPEED / LIFE / GIFT;
 *     - 0 console errors.
 *  B. 1280x800: wide layout: crate spawn, break, buff, HUD inside canvas.
 *  Screenshots: crates-spawn-412, crates-hurt-412, crates-break-412,
 *               crates-wide-1280.
 *  Run:  node test-crates.mjs   (server on 127.0.0.1:8123 = dist/game)
 * ========================================================================== */
import { chromium } from 'playwright';

const BASE = 'http://127.0.0.1:8123/index.html?x=crates';
const OUT = '/workspace/chats/e719b47b772d575f6b21b24b/shots';

function seedScript(opt) {
  return (o) => {
    if (window.top !== window) return;
    try {
      if (localStorage.getItem('__cr_seeded')) return;
      localStorage.setItem('__cr_seeded', '1');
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
      localStorage.setItem('laserdash.parry.v1', JSON.stringify({ tip: 1 }));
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
    return sc && sc.ship && sc._crG && window.LDD.crates && window.LDD.parry && window.LDD.pickups &&
      window.LDD.goal && window.LDD.bossrush && window.LDD.LEVELS && window.LDD.LEVELS.length >= 110 &&
      window.LDD.setLang && window.LDD.setReduceFlash;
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
    // quiet frames: no auto fire, no body damage, regular spawns cleared,
    // player shots cleared. `keep` enemies stay.
    window.__quiet = function (n, keep) {
      const ks = keep ? (Array.isArray(keep) ? keep : [keep]) : [];
      for (let i = 0; i < n; i++) {
        sc.enemies = ks.filter(e => e.hp > 0);
        sc.foeShots.length = 0;
        sc.lasers.length = 0;
        sc.shots.length = 0;
        sc.fireCd = 1e9;
        sc.invulnMs = 1e6;
        if (sc.power) sc.power.shield = 999;
        window.__step(1);
      }
    };
    // quiet frames that keep the player's own shots flying (real gun test)
    window.__fly = function (n, keep) {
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
    // one real gun pull: clears the cooldown for a single frame, then holds it
    window.__oneShot = function () {
      sc.fireCd = 0;
      window.__step(1);
      sc.fireCd = 1e9;
    };
    window.__fake = function (x, y, hp, r) {
      return { type: 'viper', x: x, y: y, r: r || 13, hp: hp || 20, maxHp: hp || 20, points: 100, coin: 0, drop: 0, flash: 0, phase: 0, speed: 0, fireCd: 1e9, freq: 1, amp: 0, baseX: x };
    };
    window.__startLevel = function (n) {
      sc.startLevel(n); window.__step(1); sc.introT = 0; if (sc.introLayer) sc.introLayer.setVisible(false);
      if (sc._bossIntro) { sc.introT = 0; }
      window.__step(2);
      // the weapon picker may have opened after earlier pickups: close it
      if (sc.weaponPick || (sc.weaponLayer && sc.weaponLayer.visible)) {
        sc.weaponPick = false;
        if (sc.weaponLayer) sc.weaponLayer.setVisible(false).setAlpha(1);
      }
    };
    window.__startEndless = function () {
      sc.startGame(false); sc.introT = 0; if (sc.introLayer) sc.introLayer.setVisible(false); window.__step(2);
    };
    window.__state = function () { return window.LDD.crates.state(); };
    window.__clean = function () {
      sc.enemies.length = 0; sc.foeShots.length = 0; sc.warns.length = 0; sc.lasers.length = 0; sc.shots.length = 0;
    };
    // drop frozen transient effects from earlier checks (popups, score numbers, ring tweens, sparks)
    window.__cleanFx = function () {
      ['popups', 'scoreTexts'].forEach(function (k) {
        const arr = sc[k];
        if (!arr) return;
        for (let i = 0; i < arr.length; i++) {
          const t = arr[i];
          if (!t) continue;
          sc.tweens.killTweensOf(t);
          if (t.setVisible) t.setVisible(false).setAlpha(0);
        }
      });
      ['boom', 'sparkBurst', 'pickBurst', 'deathBurst', 'rocketBurst', 'alienBurst'].forEach(function (k) {
        try { if (sc[k] && sc[k].killAll) sc[k].killAll(); } catch (e) { /* ignore */ }
      });
      try {
        if (sc.fxBursts) Object.keys(sc.fxBursts).forEach(function (k) { if (sc.fxBursts[k] && sc.fxBursts[k].killAll) sc.fxBursts[k].killAll(); });
      } catch (e) { /* ignore */ }
      sc.children.list.slice().forEach(function (o) {
        if (o.depth === 9 && o.type === 'Arc') { sc.tweens.killTweensOf(o); o.destroy(); }
      });
    };
    // put a crate at a fixed place with a forced reward / HP
    window.__crate = function (opt) {
      const o = Object.assign({ x: 195, y: 330, replace: true, hp: 3, reward: 'coins', coins: 5 }, opt || {});
      return window.LDD.crates.spawn(o);
    };
    // a player bolt just under the crate, going up (one real hit)
    window.__hit = function (dmg) {
      const st = window.__state();
      if (!st.crate) return null;
      sc.shots.push({ x: st.crate.x, y: st.crate.y + 12, vx: 0, vy: -540, dmg: dmg || 1 });
      sc.fireCd = 1e9; sc.invulnMs = 1e6; sc.enemies.length = 0;
      window.__step(1);
      window.__step(1);
      return window.__state();
    };
  });
  return { ctx, page, errors };
}

async function shot(page, name, wake, sleepAfter) {
  await page.evaluate(() => window.__lddGame.loop.wake());
  await page.waitForTimeout(wake || 110);
  await page.evaluate(() => window.__lddGame.loop.sleep());
  await page.waitForTimeout(sleepAfter || 80);
  await page.screenshot({ path: `${OUT}/${name}.png` });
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

  // ---- 1. gating: locked on levels 1-2, open from level 3 ------------------
  const gate = await page.evaluate(() => {
    const L = window.LDD;
    const out = {};
    for (const lv of [1, 2]) {
      window.__startLevel(lv);
      window.__clean();
      const s0 = window.__state();
      window.__quiet(34 * 60);              // 34 s: past a full spawn gap
      const s1 = window.__state();
      out['l' + lv] = { eligible: s0.eligible, blocked: s0.blocked, next0: s0.next, spawns: s1.spawns, hud: s1.hud.on, hasArt: s0.hasArt };
    }
    window.__startLevel(3);
    const s = window.__state();
    out.l3 = { eligible: s.eligible, blocked: s.blocked, next: s.next, hasArt: s.hasArt, spawnMin: L.crates.SPAWN_MIN, spawnMax: L.crates.SPAWN_MAX };
    return out;
  }).catch(e => ({ err: String(e) }));
  const l3 = gate.l3 || {};
  check('A.gating', gate.l1 && gate.l1.eligible === false && gate.l1.blocked === 'level' && gate.l1.spawns === 0 && gate.l1.hud === false && gate.l1.hasArt === true &&
    gate.l2 && gate.l2.eligible === false && gate.l2.blocked === 'level' && gate.l2.spawns === 0 && gate.l2.hud === false &&
    l3.eligible === true && l3.blocked === '' && l3.hasArt === true && l3.next >= 21.9 && l3.next <= 30 && l3.spawnMin === 22 && l3.spawnMax === 30, gate);

  // ---- 2. seeded appearance: 22-30 s, same run = same crate, max 1 --------
  const seed = await page.evaluate(() => {
    const sc = window.__sc(), L = window.LDD;
    function runUntilFirst() {
      window.__startLevel(3);
      window.__clean();
      const s0 = window.__state();
      sc.ship.x = 60; sc.ship.y = sc.H - 120;      // away from the random spot
      let first = null, t = 0;
      for (let i = 0; i < 33 * 60 && !first; i++) {
        sc.ship.x = 60; sc.ship.y = sc.H - 120;
        window.__quiet(1);
        t += 1 / 60;
        const s = window.__state();
        if (s.crate && s.spawns >= 1) {
          first = { t: +t.toFixed(2), x: s.crate.x, y: s.crate.y, hp: s.crate.maxHp, kind: s.crate.reward.kind, coins: s.crate.reward.coins, buff: s.crate.reward.buff, tex: s.crate.tex, img: s.crate.imgW, imgVis: s.crate.imgVisible, next: s.next };
        }
      }
      return { s0: s0.next, first: first };
    }
    const a = runUntilFirst();
    const b = runUntilFirst();
    // HP 2-3 spread over fresh crates
    window.__startLevel(3); window.__clean();
    const hps = {};
    for (let i = 0; i < 40; i++) { const c = window.LDD.crates.spawn({ x: 100 + (i % 5) * 40, y: 300 }); hps[c.maxHp] = (hps[c.maxHp] || 0) + 1; }
    return { a: a, b: b, hps: hps, H: sc.H, W: sc.W, road: { x: L.ROAD.x, right: L.ROAD.right }, shipFar: 1 };
  }).catch(e => ({ err: String(e) }));
  const f = seed.a && seed.a.first;
  check('A.seed', !!f && f.t >= 22 && f.t <= 30.05 && f.imgVis === true && f.tex === 'crate_ok' && f.img > 20 && f.img <= 50 &&
    (f.hp === 2 || f.hp === 3) && ['coins', 'buff', 'life'].indexOf(f.kind) >= 0 &&
    (f.kind !== 'coins' || (f.coins >= 3 && f.coins <= 7)) &&
    (f.kind !== 'buff' || f.buff === 'speed' || f.buff === 'gun'),
    seed);
  check('A.seed.repeat', !!f && !!seed.b.first &&
    seed.a.first.t === seed.b.first.t && seed.a.first.x === seed.b.first.x && seed.a.first.y === seed.b.first.y &&
    seed.a.first.hp === seed.b.first.hp && seed.a.first.kind === seed.b.first.kind && seed.a.first.coins === seed.b.first.coins &&
    seed.a.s0 === seed.b.s0, seed);
  check('A.seed.hp', seed.hps['2'] > 5 && seed.hps['3'] > 5 && (seed.hps['2'] + seed.hps['3']) === 40, seed.hps);

  // ---- 3. spawn spot: inside road, 110 px from the ship, max 1 on screen --
  const place = await page.evaluate(() => {
    const sc = window.__sc(), L = window.LDD;
    window.__startLevel(3); window.__clean();
    let bad = 0, minShip = 1e9, minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, onScreen = [];
    for (let k = 0; k < 60; k++) {
      sc.ship.x = 120 + (k % 4) * 30; sc.ship.y = sc.H - 160;
      const c = window.LDD.crates.spawn({ replace: true });
      if (!c) { bad++; continue; }
      minShip = Math.min(minShip, Math.hypot(c.x - sc.ship.x, c.y - sc.ship.y));
      minX = Math.min(minX, c.x); maxX = Math.max(maxX, c.x); minY = Math.min(minY, c.y); maxY = Math.max(maxY, c.y);
    }
    const st = window.__state();
    onScreen.push(st.spawns);
    return { bad, minShip, minX, maxX, minY, maxY, W: sc.W, H: sc.H, road: { x: L.ROAD.x, right: L.ROAD.right }, crates: st.crate ? 1 : 0 };
  }).catch(e => ({ err: String(e) }));
  check('A.spot', place.bad === 0 && place.minShip >= 110 && place.minX >= place.road.x + 46 - 0.5 && place.maxX <= place.road.right - 46 + 0.5 &&
    place.minY >= place.H * 0.24 - 0.5 && place.maxY <= place.H * 0.58 + 0.5 && place.crates === 1, place);

  // ---- 4. HP + picture states: 3 hits to break with the normal gun --------
  const gun = await page.evaluate(() => {
    const L = window.LDD;
    const sc = window.__sc();
    window.__startLevel(3); window.__clean();
    sc.ship.x = 195; sc.ship.y = 520;
    window.__crate({ x: 195, y: 330, hp: 3, reward: 'coins', coins: 6 });
    window.__step(2);
    const a = window.__state();
    window.__oneShot();                           // real tryShoot -> one player bolt
    const shotCount = sc.shots.length;
    window.__fly(22, []);                         // bolt flies up into the crate
    const b = window.__state();
    window.__oneShot(); window.__fly(22, []);
    const c = window.__state();
    const coins0 = sc.coinsRun || 0, score0 = sc.score || 0, lives0 = sc.hitsLeft;
    window.__oneShot(); window.__fly(22, []);
    window.__step(1);
    const d = window.__state();
    return {
      shotCount: shotCount,
      a: { hp: a.crate.hp, max: a.crate.maxHp, hpMin: L.crates.HP_MIN, hpMax: L.crates.HP_MAX, tex: a.crate.tex, imgTex: a.crate.imgTex, imgVis: a.crate.imgVisible, burst: a.burst, shards: a.shards, broken: a.broken },
      b: { hp: b.crate && b.crate.hp, tex: b.crate && b.crate.tex, imgTex: b.crate && b.crate.imgTex, flash: b.crate && b.crate.flash, hits: b.crate && b.crate.hits, sndHit: b.sndHit, broken: b.broken },
      c: { hp: c.crate && c.crate.hp, tex: c.crate && c.crate.tex, broken: c.broken },
      d: { crate: d.crate, broken: d.broken, lastReward: d.lastReward, lastReason: d.lastReason, coinsGiven: d.coinsGiven, coinsFly: d.coinsFly.length, sndOpen: d.sndOpen, sndCoins: d.sndCoins, shards: d.shards, burst: d.burst, coinsDelta: (sc.coinsRun || 0) - coins0, scoreDelta: (sc.score || 0) - score0, livesDelta: sc.hitsLeft - lives0, hud: d.hud }
    };
  }).catch(e => ({ err: String(e) }));
  check('A.gun', gun.shotCount === 1 && gun.a.hp === 3 && gun.a.max === 3 && gun.a.hpMin === 2 && gun.a.hpMax === 3 &&
    gun.a.tex === 'crate_ok' && gun.a.imgTex === 'crate_ok' && gun.a.imgVis === true && gun.a.burst === null &&
    gun.b.hp === 2 && gun.b.tex === 'crate_hurt' && gun.b.imgTex === 'crate_hurt' && gun.b.hits === 1 &&
    gun.b.sndHit >= 1 && gun.b.broken === 0 &&
    gun.c.hp === 1 && gun.c.broken === 0 &&
    gun.d.crate === null && gun.d.broken === 1 && gun.d.lastReward === 'coins' && gun.d.lastReason === 'broken' &&
    gun.d.coinsGiven === 6 && gun.d.coinsFly === 6 && gun.d.sndOpen >= 1 && gun.d.sndCoins === 1 &&
    gun.d.shards > 0 && !!gun.d.burst && gun.d.burst.img === true && gun.d.burst.tex === 'crate_broken' &&
    gun.d.coinsDelta === 6 && gun.d.scoreDelta === 0 && gun.d.livesDelta === 0 && gun.d.hud.mode === 'next', gun);

  // ---- 5. 2-hit crate breaks in two hits -----------------------------------
  const two = await page.evaluate(() => {
    window.__startLevel(3); window.__clean();
    window.__crate({ x: 195, y: 320, hp: 2, reward: 'coins', coins: 3 });
    const a = window.__state().crate.hp;
    const s1 = window.__hit(1);
    const b = s1.crate ? s1.crate.hp : -1;
    const s2 = window.__hit(1);
    return { a: a, b: b, broken: s2.broken, crate: s2.crate, last: s2.lastReward, coins: s2.coinsFly.length };
  }).catch(e => ({ err: String(e) }));
  check('A.twohits', two.a === 2 && two.b === 1 && two.broken === 1 && two.crate === null && two.last === 'coins' && two.coins === 3, two);

  // ---- 6. other weapons: drone, parry arrow, pickup beam, homing missiles --
  const weapons = await page.evaluate(() => {
    const L = window.LDD;
    const sc = window.__sc();
    const out = {};
    // drone bullet (force the wingman on: unlock level is 21)
    const baseLevel = L.droneLevel, baseStats = L.droneStats;
    L.droneLevel = function () { return 1; };
    L.droneStats = function () { return { dmg: 1, spd: 420, cd: 0.9, range: 420 }; };
    window.__startLevel(3); window.__clean();
    window.__crate({ x: 195, y: 300, hp: 2, reward: 'coins', coins: 4 });
    sc._drone.cd = 1e9;
    window.__quiet(2);
    sc._drone.cd = 1e9;
    sc._droneShots.push({ x: 195, y: 332, vx: 0, vy: -300, life: 1.2, dmg: 1 });
    window.__quiet(12);
    const d1 = window.__state();
    sc._drone.cd = 1e9;
    sc._droneShots.push({ x: 195, y: 332, vx: 0, vy: -300, life: 1.2, dmg: 1 });
    window.__quiet(12);
    const d2 = window.__state();
    out.drone = { hp1: d1.crate && d1.crate.hp, broken: d2.broken, cr: d2.crate, droneShots: sc._droneShots.length, active: !!sc._drone.active };
    L.droneLevel = baseLevel; L.droneStats = baseStats;

    // pickup beam (wide hit) + triple are player shots -> checkHits
    window.__startLevel(6 < 3 ? 3 : 7); window.__clean();
    sc.ship.x = 195; sc.ship.y = 460;
    window.__crate({ x: 195, y: 330, hp: 3, reward: 'coins', coins: 4 });
    sc._pk.active = { type: 'beam', left: 5, max: 8 };
    window.__oneShot(); window.__fly(30, []);
    const bm1 = window.__state();
    out.beam = { hp: bm1.crate && bm1.crate.hp, pk: sc._pk.active && sc._pk.active.type, shots: sc.shots.length };

    // pickup homing: missiles target the crate and break it
    window.__startLevel(7); window.__clean();
    sc.ship.x = 195; sc.ship.y = 520;
    const c0 = window.__crate({ x: 195, y: 400, hp: 2, reward: 'coins', coins: 4 });
    sc._pk.active = { type: 'homing', left: 5, max: 10 };
    sc._pk.homingCd = 0; sc._pk.missiles.length = 0;
    window.__quiet(6);
    const hm0 = window.__state();
    let hm = null;
    for (let i = 0; i < 70 && !hm; i++) {
      window.__quiet(1);
      const s = window.__state();
      if (s.broken >= 1) hm = { broken: s.broken, crate: s.crate, missiles: sc._pk.missiles.length, last: s.lastReward };
    }
    sc._pk.active = null; sc._pk.missiles.length = 0;
    out.homing = { c0: c0 && c0.maxHp, launched: hm0 && window.__state().broken, hm: hm };

    // parry arrow reflects into the crate and breaks it
    window.__startLevel(4); window.__clean();
    sc.ship.x = 195; sc.ship.y = 520;
    window.__crate({ x: 195, y: 400, hp: 1, reward: 'coins', coins: 4 });
    const tap = (x, y, t, gap) => {
      const p1 = { id: 31, x: x, y: y, wasTouch: true, downTime: t };
      sc.input.emit('pointerdown', p1); sc.input.emit('pointerup', p1);
      const p2 = { id: 32, x: x, y: y, wasTouch: true, downTime: t + gap };
      sc.input.emit('pointerdown', p2); sc.input.emit('pointerup', p2);
    };
    tap(195, 430, 1000, 140);
    sc.foeShots.push({ x: 195, y: 480, vx: 0, vy: 250, r: 5 });
    window.__step(1);
    const p0 = window.__state();
    const arrow0 = sc._parryShots ? sc._parryShots.length : -1;
    let pr = null;
    for (let i = 0; i < 30 && !pr; i++) {
      window.__quiet(1);
      const s = window.__state();
      if (s.broken >= 1) pr = { broken: s.broken, crate: s.crate, last: s.lastReward, hits: window.LDD.parry.state().hits };
    }
    out.parry = { arrow0: arrow0, arrowEnd: sc._parryShots ? sc._parryShots.length : -1, afterTap: p0.crate && p0.crate.hp, pr: pr };
    return out;
  }).catch(e => ({ err: String(e) }));
  check('A.drone', weapons.drone && weapons.drone.hp1 === 1 && weapons.drone.broken === 1 && weapons.drone.cr === null, weapons.drone);
  check('A.beam', weapons.beam && weapons.beam.hp !== null && weapons.beam.hp < 3 && weapons.beam.pk === 'beam', weapons.beam);
  check('A.homing', weapons.homing && weapons.homing.c0 === 2 && !!weapons.homing.hm && weapons.homing.hm.broken === 1 && weapons.homing.hm.crate === null, weapons.homing);
  check('A.parryhit', weapons.parry && weapons.parry.arrow0 === 1 && weapons.parry.arrowEnd === 0 && weapons.parry.afterTap === 1 && !!weapons.parry.pr && weapons.parry.pr.broken === 1 && weapons.parry.pr.hits >= 1, weapons.parry);

  // ---- 7. enemies pass over the crate and never break it -------------------
  const pass = await page.evaluate(() => {
    const sc = window.__sc();
    window.__startLevel(3); window.__clean();
    sc.ship.x = 60; sc.ship.y = 760;
    window.__crate({ x: 195, y: 330, hp: 2, reward: 'coins', coins: 4 });
    sc.enemies = [window.__fake(195, 330, 40, 16), window.__fake(195, 260, 40, 16)];
    window.__quiet(60, sc.enemies.slice());
    const s = window.__state();
    return { hp: s.crate && s.crate.hp, hits: s.crate && s.crate.hits, broken: s.broken, enemyHp: sc.enemies.map(e => e.hp) };
  }).catch(e => ({ err: String(e) }));
  check('A.enemies', pass.hp === 2 && pass.broken === 0 && pass.enemyHp && pass.enemyHp.every(h => h === 40), pass);

  // ---- 8. rewards: coins, speed buff, gun buff, life -----------------------
  const rew = await page.evaluate(() => {
    const sc = window.__sc(), L = window.LDD;
    const out = {};
    window.__startLevel(3); window.__clean();
    // coins
    const c0 = sc.coinsRun;
    window.__crate({ x: 195, y: 320, hp: 1, reward: 'coins', coins: 7 });
    const cs = window.__hit(1);
    out.coins = { delta: sc.coinsRun - c0, given: cs.coinsGiven, fly: cs.coinsFly.length, kind: cs.lastReward, popup: sc.popups.map(p => p._en || p.text).filter(t => String(t).indexOf('+COINS') >= 0).length };
    // speed buff
    const baseSpd = L.speedMul(), baseCd = L.fireCooldown();
    window.__crate({ x: 195, y: 320, hp: 1, reward: 'buff', buffType: 'speed' });
    const bs = window.__hit(1);
    out.speed = { type: bs.buff && bs.buff.type, left: bs.buff && bs.buff.left, max: bs.buff && bs.buff.max, mul: bs.speedMul, base: baseSpd, ratio: bs.speedMul / baseSpd, cd: bs.fireCd, baseCd: baseCd, kind: bs.lastReward, sndBuff: bs.sndBuff, hud: bs.hud };
    window.__quiet(30);
    const mid = window.__state();
    window.__quiet(7 * 60);
    const end = window.__state();
    out.speedTimed = { midLeft: mid.buff && mid.buff.left, endBuff: end.buff, mulAfter: end.speedMul };
    // gun buff
    window.__crate({ x: 195, y: 320, hp: 1, reward: 'buff', buffType: 'gun' });
    const bg = window.__hit(1);
    out.gun = { type: bg.buff && bg.buff.type, ratio: bg.fireCd / baseCd, mul: bg.speedMul / baseSpd, hud: bg.hud };
    window.__quiet(7 * 60 + 10);
    // life
    sc.hitsLeft = 1;
    window.__crate({ x: 195, y: 320, hp: 1, reward: 'life' });
    const lv = window.__hit(1);
    out.life = { hitsLeft: sc.hitsLeft, given: lv.livesGiven, kind: lv.lastReward, popup: sc.popups.map(p => p._en || p.text).filter(t => String(t).indexOf('LIFE') >= 0).length };
    // capped at the level's own lives
    const cap = sc.livesTotal || sc.levelDef.lives;
    sc.hitsLeft = cap;
    window.__crate({ x: 195, y: 320, hp: 1, reward: 'life' });
    window.__hit(1);
    out.lifeCap = { cap: cap, hitsLeft: sc.hitsLeft };
    return out;
  }).catch(e => ({ err: String(e) }));
  check('A.coins', rew.coins && rew.coins.delta === 7 && rew.coins.given === 7 && rew.coins.fly === 7 && rew.coins.kind === 'coins' && rew.coins.popup >= 1, rew.coins);
  check('A.buff.speed', rew.speed && rew.speed.type === 'speed' && Math.abs(rew.speed.left - 7) < 0.05 && rew.speed.max === 7 &&
    Math.abs(rew.speed.ratio - 1.35) < 0.001 && Math.abs(rew.speed.cd - rew.speed.baseCd) < 0.001 &&
    rew.speed.kind === 'buff' && rew.speed.sndBuff >= 1 && rew.speed.hud.mode === 'buff' && rew.speed.hud.en.indexOf('SPEED') === 0 &&
    rew.speedTimed.midLeft > 6 && rew.speedTimed.midLeft < 6.6 && rew.speedTimed.endBuff === null && Math.abs(rew.speedTimed.mulAfter - rew.speed.base) < 0.001, rew.speed);
  check('A.buff.gun', rew.gun && rew.gun.type === 'gun' && Math.abs(rew.gun.ratio - 0.72) < 0.001 && Math.abs(rew.gun.mul - 1) < 0.001 && rew.gun.hud.en.indexOf('RAPID') === 0, rew.gun);
  check('A.life', rew.life && rew.life.hitsLeft === 2 && rew.life.given === 1 && rew.life.kind === 'life' && rew.life.popup >= 1 &&
    rew.lifeCap && rew.lifeCap.hitsLeft === rew.lifeCap.cap, rew);

  // ---- 9. seeded reward weights (~70 / 25 / 5) -----------------------------
  const wts = await page.evaluate(() => {
    window.__startLevel(3); window.__clean();
    const L = window.LDD.crates;
    const n = 600;
    const cnt = { coins: 0, buff: 0, life: 0 }, buffs = { speed: 0, gun: 0 };
    let coinMin = 99, coinMax = 0;
    for (let i = 0; i < n; i++) {
      const c = L.spawn({ x: 120 + (i % 5) * 36, y: 300, replace: true });
      cnt[c.reward.kind]++;
      if (c.reward.kind === 'coins') { coinMin = Math.min(coinMin, c.reward.coins); coinMax = Math.max(coinMax, c.reward.coins); }
      if (c.reward.kind === 'buff') buffs[c.reward.buff]++;
    }
    return { n: n, cnt: cnt, buffs: buffs, coinMin: coinMin, coinMax: coinMax, R_COIN: L.R_COIN, R_BUFF: L.R_BUFF, CMIN: L.COINS_MIN, CMAX: L.COINS_MAX };
  }).catch(e => ({ err: String(e) }));
  const pc = wts.cnt ? wts.cnt.coins / wts.n : 0, pb = wts.cnt ? wts.cnt.buff / wts.n : 0, pl = wts.cnt ? wts.cnt.life / wts.n : 0;
  check('A.weights', wts.R_COIN === 0.70 && wts.R_BUFF === 0.25 && wts.CMIN === 3 && wts.CMAX === 7 &&
    pc > 0.62 && pc < 0.78 && pb > 0.18 && pb < 0.33 && pl > 0.015 && pl < 0.10 && wts.buffs.speed > 20 && wts.buffs.gun > 20 &&
    wts.coinMin >= 3 && wts.coinMax <= 7 && wts.coinMin === 3 && wts.coinMax === 7, wts);

  // ---- 10. timing: max 1, next after gap, boss blocks, 9 s expiry ----------
  const timing = await page.evaluate(() => {
    const sc = window.__sc(), L = window.LDD.crates;
    window.__startLevel(3); window.__clean();
    sc.ship.x = 60; sc.ship.y = sc.H - 120;
    let t = 0, spawnTimes = [], maxAlive = 0, gapOk = true, lastSpawnT = -1, prevSpawns = 0, aliveAtSpawn = 0;
    for (let i = 0; i < 110 * 60; i++) {
      sc.ship.x = 60; sc.ship.y = sc.H - 120;
      if (sc.campaign) sc.timeLeft = Math.max(sc.timeLeft, 30);
      window.__quiet(1);
      t += 1 / 60;
      const s = window.__state();
      maxAlive = Math.max(maxAlive, s.crate ? 1 : 0);
      if (s.spawns > prevSpawns) {
        if (lastSpawnT >= 0 && (t - lastSpawnT) < 21.9) gapOk = false;
        if (s.broken === 0 && s.expired === 0 && s.spawns > 1) aliveAtSpawn++;
        spawnTimes.push(+t.toFixed(2));
        lastSpawnT = t;
        prevSpawns = s.spawns;
      }
    }
    const afterRun = window.__state();
    // expiry: unbroken crate leaves after 9 s, no penalty
    window.__startLevel(3); window.__clean();
    sc.ship.x = 60; sc.ship.y = sc.H - 120;
    window.__crate({ x: 195, y: 300, hp: 2, reward: 'coins', coins: 5 });
    const coins0 = sc.coinsRun, score0 = sc.score, lives0 = sc.hitsLeft, hits0 = sc.hitsTaken || 0;
    window.__quiet(8 * 60 + 50);                 // 8.83 s: still there
    const s89 = window.__state();
    window.__quiet(15);                          // 9.08 s: gone
    const s91 = window.__state();
    const exp = {
      s89: { crate: !!s89.crate, life: s89.crate && s89.crate.life }, s91: { crate: s91.crate, expired: s91.expired, reason: s91.lastReason, broken: s91.broken },
      coinsDelta: sc.coinsRun - coins0, scoreDelta: sc.score - score0, livesDelta: sc.hitsLeft - lives0, hitsDelta: (sc.hitsTaken || 0) - hits0, snd: s91.sndOpen + s91.sndHit, hud: s91.hud.mode
    };
    // boss on screen: crate waits (level 10 is a boss level)
    window.__startLevel(10); window.__clean();
    sc.spawnCampaignBoss();
    window.__step(2);
    sc._cr.next = 0.2;
    const b0 = window.__state();
    window.__quiet(120);
    const b1 = window.__state();
    const b2 = { boss: b1.boss, crate: b1.crate, spawns: b1.spawns, next0: b0.next, next1: b1.next, level: b1.level, eligible: b1.eligible, blocked: b1.blocked };
    return {
      spawnTimes: spawnTimes, maxAlive: maxAlive, gapOk: gapOk, aliveAtSpawn: aliveAtSpawn, afterRun: { spawns: afterRun.spawns, expired: afterRun.expired },
      gapMin: L.SPAWN_MIN, gapMax: L.SPAWN_MAX, maxOn: L.MAX_ON, life: L.LIFE, exp: exp, boss: b2
    };
  }).catch(e => ({ err: String(e) }));
  check('A.timing', timing.spawnTimes && timing.spawnTimes.length >= 3 && timing.spawnTimes[0] >= 22 && timing.spawnTimes[0] <= 30.05 &&
    timing.gapOk === true && timing.maxAlive === 1 && timing.aliveAtSpawn === 0 &&
    timing.spawnTimes.every((v, i) => i === 0 || (v - timing.spawnTimes[i - 1]) <= 30.1) &&
    timing.maxOn === 1 && timing.life === 9 && timing.afterRun.expired >= 1, timing);
  check('A.expire', timing.exp && timing.exp.s89.crate === true && timing.exp.s89.life < 0.25 && timing.exp.s89.life > 0.1 &&
    timing.exp.s91.crate === null && timing.exp.s91.expired === 1 && timing.exp.s91.reason === 'expire' && timing.exp.s91.broken === 0 &&
    timing.exp.coinsDelta === 0 && timing.exp.scoreDelta === 0 && timing.exp.livesDelta === 0 && timing.exp.snd === 0 &&
    timing.exp.hud === 'next', timing.exp);
  check('A.boss', timing.boss && timing.boss.boss === true && timing.boss.crate === null && timing.boss.spawns === 0 &&
    Math.abs(timing.boss.next1 - timing.boss.next0) < 0.03 && timing.boss.level === 10 && timing.boss.eligible === true && timing.boss.blocked === '', timing.boss);

  // ---- 11. modes: endless allowed; Boss Rush, Weekly, Daily blocked --------
  const modes = await page.evaluate(() => {
    const sc = window.__sc(), L = window.LDD;
    const out = {};
    // endless: crate shows up
    window.__startEndless(); window.__clean();
    sc.ship.x = 60; sc.ship.y = sc.H - 120;
    const e0 = window.__state();
    let eCrate = null, et = 0;
    for (let i = 0; i < 33 * 60 && !eCrate; i++) {
      sc.ship.x = 60; sc.ship.y = sc.H - 120;
      window.__quiet(1);
      et += 1 / 60;
      const s = window.__state();
      if (s.crate) eCrate = { t: +et.toFixed(2), hp: s.crate.maxHp, kind: s.crate.reward.kind, endless: s.endless, eligible: s.eligible };
    }
    out.endless = { s0: { eligible: e0.eligible, blocked: e0.blocked, endless: e0.endless, campaign: e0.campaign }, crate: eCrate };
    // weekly / daily flags
    for (const m of ['weekly', 'daily']) {
      window.__startLevel(4); window.__clean();
      sc.campaign = false; sc.levelNum = 0; sc.levelDef = null; sc.weekly = (m === 'weekly'); sc.daily = (m === 'daily');
      sc._cr.next = 0.05;
      window.__quiet(3);
      const s0 = window.__state();
      window.__quiet(40 * 60);
      const s1 = window.__state();
      out[m] = { eligible: s0.eligible, blocked: s0.blocked, spawns: s1.spawns, crate: s1.crate, hud: s1.hud.on };
    }
    // Boss Rush (real entry)
    const started = L.bossrush.start('dread');
    window.__step(2);
    sc._cr.next = 0.05;
    window.__quiet(3);
    const r0 = window.__state();
    window.__quiet(40 * 60);
    const r1 = window.__state();
    out.bossrush = { started: !!started, eligible: r0.eligible, blocked: r0.blocked, spawns: r1.spawns, crate: r1.crate, hud: r1.hud.on, mode: r0.mode };
    return out;
  }).catch(e => ({ err: String(e) }));
  check('A.endless', modes.endless && modes.endless.s0.eligible === true && modes.endless.s0.blocked === '' && modes.endless.s0.endless === true &&
    !!modes.endless.crate && modes.endless.crate.t >= 22 && modes.endless.crate.t <= 30.05 && modes.endless.crate.endless === true, modes.endless);
  check('A.othermodes', modes.weekly && modes.weekly.eligible === false && modes.weekly.blocked === 'weekly' && modes.weekly.spawns === 0 && modes.weekly.crate === null && modes.weekly.hud === false &&
    modes.daily && modes.daily.eligible === false && modes.daily.blocked === 'daily' && modes.daily.spawns === 0 && modes.daily.crate === null && modes.daily.hud === false &&
    modes.bossrush && modes.bossrush.started === true && modes.bossrush.blocked === 'bossrush' && modes.bossrush.eligible === false &&
    modes.bossrush.spawns === 0 && modes.bossrush.crate === null && modes.bossrush.hud === false && modes.bossrush.mode === 'play', modes);

  // ---- 12. no clash: pickups badge, parry badge, goal bar ------------------
  const clash = await page.evaluate(() => {
    const sc = window.__sc(), L = window.LDD;
    window.__startLevel(4); window.__clean();
    sc.ship.x = 195; sc.ship.y = 520;
    window.__crate({ x: 195, y: 320, hp: 2, reward: 'coins', coins: 4 });
    sc._pk.active = { type: 'triple', left: 8, max: 10 };
    const tap = (x, y, t, gap) => {
      const p1 = { id: 41, x: x, y: y, wasTouch: true, downTime: t };
      sc.input.emit('pointerdown', p1); sc.input.emit('pointerup', p1);
      const p2 = { id: 42, x: x, y: y, wasTouch: true, downTime: t + gap };
      sc.input.emit('pointerdown', p2); sc.input.emit('pointerup', p2);
    };
    tap(195, 430, 1000, 140);
    window.__quiet(2);
    const cr = window.__state(), pk = L.pickups.state(), pr = L.parry.state();
    const gs = L.goal && L.goal.state ? L.goal.state() : { visible: false, bar: { x: 0, y: 0, w: 0, h: 0 } };
    // pickups still work: a triple pickup can be collected and fires 3 bolts
    sc._pk.list.length = 0;
    const g = L.pickups.spawn('triple');
    const item = sc._pk.list[0];
    item.x = item.x0 = sc.ship.x; item.y = sc.ship.y - 4; item.amp = 0;
    window.__step(2);
    window.__oneShot();
    const pkAfter = L.pickups.state();
    return {
      crateHud: cr.hud, pkHud: pk.hud, prHud: pr.hud,
      pkActive: pk.active && pk.active.type, pkSpawned: g && g.type, shots: sc.shots.length,
      goalOn: !!gs.visible, goalBar: gs.bar,
      W: L.W, H: sc.H, crateOn: !!cr.crate, parryActive: pr.active
    };
  }).catch(e => ({ err: String(e) }));
  const ch = clash.crateHud || {}, ph = clash.pkHud || {}, qh = clash.prHud || {};
  check('A.noclash', clash.pkActive === 'triple' && clash.pkSpawned === 'triple' && clash.shots >= 3 && clash.crateOn === true && clash.parryActive === true &&
    ch.on === true && ph.on === true && qh.on === true &&
    ph.y + ph.h <= ch.y && ch.y + ch.h <= 250 &&
    qh.y + (qh.r || 0) <= 92 && ch.x >= 0 && ch.x + ch.w <= clash.W && ch.y > 92 &&
    (!clash.goalOn || (clash.goalBar.x + clash.goalBar.w <= ch.x || ch.x + ch.w <= clash.goalBar.x ||
      clash.goalBar.y + clash.goalBar.h <= ch.y || ch.y + ch.h <= clash.goalBar.y)), clash);

  // ---- 13. reduce flash: calm HUD, softer pulse ----------------------------
  const red = await page.evaluate(() => {
    const sc = window.__sc(), L = window.LDD;
    function sample() {
      window.__startLevel(3); window.__clean();
      window.__crate({ x: 195, y: 320, hp: 2, reward: 'coins', coins: 4 });
      window.__quiet(24);                       // t ~0.4 s: pop-in done, pulse only
      let minW = 1e9, maxW = -1e9;
      for (let i = 0; i < 50; i++) {
        window.__quiet(1);
        const s = window.__state();
        if (s.crate) { minW = Math.min(minW, s.crate.imgW); maxW = Math.max(maxW, s.crate.imgW); }
      }
      const s = window.__state();
      return { spread: maxW - minW, hudCalm: s.hud.calm, reduce: s.reduceFlash };
    }
    L.setReduceFlash(false);
    const off = sample();
    L.setReduceFlash(true);
    const on = sample();
    L.setReduceFlash(false);
    return { off: off, on: on };
  }).catch(e => ({ err: String(e) }));
  check('A.reduceFlash', red.off && red.on && red.off.reduce === false && red.on.reduce === true &&
    red.on.hudCalm === true && red.off.hudCalm === false &&
    red.off.spread > red.on.spread && red.on.spread <= 2.2 && red.off.spread >= 3.5, red);

  // ---- screenshots (412x915): spawn, hurt with ray, break moment -----------
  await page.evaluate(() => {
    const sc = window.__sc();
    window.__startLevel(3); window.__clean(); window.__cleanFx();
    sc.ship.x = 195; sc.ship.y = 540;
    window.__crate({ x: 195, y: 320, hp: 3, reward: 'coins', coins: 6 });
    window.__quiet(20);                       // pop-in done
    // drop the level-start camera flash so the picture is clean
    if (sc.cameras && sc.cameras.main && sc.cameras.main.resetFX) sc.cameras.main.resetFX();
    sc.invulnMs = 1e6; if (sc.power) sc.power.shield = 0;
  });
  await shot(page, 'crates-spawn-412', 110);
  const ss1 = await page.evaluate(() => { const s = window.__state(); return { crate: !!s.crate, tex: s.crate && s.crate.tex, img: s.crate && s.crate.imgW, hud: s.hud.mode }; });

  await page.evaluate(() => {
    const sc = window.__sc();
    window.__startLevel(3); window.__clean(); window.__cleanFx();
    sc.ship.x = 195; sc.ship.y = 540;
    window.__crate({ x: 195, y: 320, hp: 3, reward: 'coins', coins: 6 });
    window.__quiet(20);
    window.__hit(1);                          // first hit -> hurt picture + flash ring
    // drop the level-start camera flash so the picture is clean
    if (sc.cameras && sc.cameras.main && sc.cameras.main.resetFX) sc.cameras.main.resetFX();
    sc.invulnMs = 1e6; if (sc.power) sc.power.shield = 0;
  });
  await shot(page, 'crates-hurt-412', 90);
  const ss2 = await page.evaluate(() => { const s = window.__state(); return { crate: !!s.crate, hp: s.crate && s.crate.hp, tex: s.crate && s.crate.tex, imgTex: s.crate && s.crate.imgTex, flash: s.crate && s.crate.flash }; });

  await page.evaluate(() => {
    const sc = window.__sc();
    window.__startLevel(3); window.__clean(); window.__cleanFx();
    sc.ship.x = 195; sc.ship.y = 540;
    window.__crate({ x: 195, y: 320, hp: 1, reward: 'coins', coins: 6 });
    window.__quiet(20);
    window.__hit(1);                          // breaks: burst frame + shards + coins flying
    window.__step(2);
    // drop the level-start camera flash so the picture is clean
    if (sc.cameras && sc.cameras.main && sc.cameras.main.resetFX) sc.cameras.main.resetFX();
    sc.invulnMs = 1e6; if (sc.power) sc.power.shield = 0;
  });
  await shot(page, 'crates-break-412', 90);
  const ss3 = await page.evaluate(() => { const s = window.__state(); return { crate: s.crate, broken: s.broken, burst: s.burst, shards: s.shards, coinsFly: s.coinsFly.length }; });
  check('A.shots', ss1.crate === true && ss1.tex === 'crate_ok' && ss1.img >= 40 && ss2.crate === true && ss2.hp === 2 && ss2.imgTex === 'crate_hurt' &&
    ss3.crate === null && ss3.broken === 1 && !!ss3.burst && ss3.shards > 0 && ss3.coinsFly > 0, { ss1, ss2, ss3 });

  // ---- 14. i18n: ar / fr / es / en ----------------------------------------
  const i18n = await page.evaluate(() => {
    const sc = window.__sc(), L = window.LDD;
    const want = {
      ar: { '+COINS': '+عملات', 'SPEED': 'السرعة', 'RAPID': 'طلقات سريعة', 'LIFE': 'حياة', 'GIFT': 'هدية' },
      fr: { '+COINS': '+PIÈCES', 'SPEED': 'VITESSE', 'RAPID': 'TIR RAPIDE', 'LIFE': 'VIE', 'GIFT': 'CADEAU' },
      es: { '+COINS': '+MONEDAS', 'SPEED': 'VELOCIDAD', 'RAPID': 'DISPARO RÁPIDO', 'LIFE': 'VIDA', 'GIFT': 'REGALO' },
      en: { '+COINS': '+COINS', 'SPEED': 'SPEED', 'RAPID': 'RAPID', 'LIFE': 'LIFE', 'GIFT': 'GIFT' }
    };
    const out = {};
    for (const lg of ['ar', 'fr', 'es', 'en']) {
      L.setLang(lg);
      window.__startLevel(3); window.__clean();
      window.__crate({ x: 195, y: 320, hp: 1, reward: 'coins', coins: 5 });
      const cs = window.__hit(1);
      let pop = '';
      for (let i = 0; i < sc.popups.length; i++) {
        const p = sc.popups[i];
        if (p._en === '+COINS' || p.text === '+COINS') pop = p.text;
      }
      window.__crate({ x: 195, y: 320, hp: 1, reward: 'buff', buffType: 'speed' });
      const bs = window.__hit(1);
      sc._cr.buff = null;                         // clear the speed buff before the next badge check
      window.__crate({ x: 195, y: 320, hp: 1, reward: 'life' });
      const ls = window.__hit(1);
      let popLife = '';
      for (let i = 0; i < sc.popups.length; i++) {
        const p = sc.popups[i];
        if (p._en === 'LIFE' || p.text === 'LIFE') popLife = p.text;
      }
      out[lg] = {
        t: { '+COINS': L.t('+COINS'), 'SPEED': L.t('SPEED'), 'RAPID': L.t('RAPID'), 'LIFE': L.t('LIFE'), 'GIFT': L.t('GIFT') },
        want: want[lg], pop: pop, popLife: popLife,
        hudBuff: bs.hud.label, hudBuffEn: bs.hud.en, hudNext: ls.hud.label, hudNextEn: ls.hud.en
      };
    }
    L.setLang('en');
    return out;
  }).catch(e => ({ err: String(e) }));
  const i18nOk = ['ar', 'fr', 'es', 'en'].every(lg => {
    const r = i18n[lg];
    if (!r) return false;
    const keys = ['+COINS', 'SPEED', 'RAPID', 'LIFE', 'GIFT'];
    return keys.every(k => r.t[k] === r.want[k] && r.t[k] === r.want[k]) &&
      r.pop === r.want['+COINS'] && r.popLife === r.want['LIFE'] &&
      r.hudBuffEn.indexOf('SPEED') === 0 && r.hudBuff.indexOf(r.want['SPEED']) === 0 &&
      r.hudNextEn.indexOf('GIFT') === 0 && r.hudNext.indexOf(r.want['GIFT']) === 0;
  });
  check('A.i18n', i18nOk && i18n.ar.t['+COINS'] === '+عملات' && i18n.fr.t['+COINS'] === '+PIÈCES' && i18n.es.t['+COINS'] === '+MONEDAS' &&
    i18n.ar.pop === '+عملات' && i18n.fr.popLife === 'VIE' && i18n.es.hudNext.indexOf('REGALO') === 0 && i18n.en.pop === '+COINS', i18n);

  // ---- 15. console errors --------------------------------------------------
  check('A.errors', errors.length === 0, errors);
  await ctx.close();
}

/* ========================================================================== */
/*  B. 1280x800                                                                */
/* ========================================================================== */
{
  const { ctx, page, errors } = await open(browser, 1280, 800);
  const wide = await page.evaluate(() => {
    const sc = window.__sc(), L = window.LDD;
    window.__startLevel(4); window.__clean();
    sc.ship.x = 195; sc.ship.y = 520;
    const s0 = window.__state();
    window.__crate({ x: 195, y: 320, hp: 2, reward: 'buff', buffType: 'speed' });
    window.__quiet(20);
    const a = window.__state();
    window.__hit(1);
    const b = window.__state();
    window.__hit(1);                               // breaks -> SPEED buff
    const c = window.__state();
    window.__crate({ x: 195, y: 320, hp: 3, reward: 'coins', coins: 5 });
    window.__quiet(24);
    const d = window.__state();
    const ws = L.widescreen && L.widescreen.state ? L.widescreen.state() : null;
    return {
      W: L.W, wide: !!(ws && ws.active), allowed0: s0.eligible, blocked0: s0.blocked, next0: s0.next,
      a: { crate: !!a.crate, tex: a.crate && a.crate.tex, img: a.crate && a.crate.imgW, hud: a.hud },
      b: { hp: b.crate && b.crate.hp, tex: b.crate && b.crate.tex },
      c: { broken: c.broken, reward: c.lastReward, buff: c.buff && c.buff.type, ratio: c.buff && c.buff.ratio, hud: c.hud, speedRatio: c.speedMul / (L.crates.SPEED_MUL) },
      d: { crate: d.crate, hud: d.hud, buff: d.buff && d.buff.type, coins: d.coinsGiven }
    };
  }).catch(e => ({ err: String(e) }));
  check('B.wide', wide.W === 390 && wide.wide === true && wide.allowed0 === true && wide.blocked0 === '' && wide.next0 >= 22 && wide.next0 <= 30 &&
    wide.a.crate === true && wide.a.tex === 'crate_ok' && wide.a.img >= 40 && wide.a.hud.on === true && wide.a.hud.mode === 'crate' &&
    wide.b.hp === 1 && wide.b.tex === 'crate_hurt' &&
    wide.c.broken === 1 && wide.c.reward === 'buff' && wide.c.buff === 'speed' && wide.c.hud.mode === 'buff' && wide.c.hud.en.indexOf('SPEED') === 0 &&
    wide.d.crate && wide.d.hud.mode === 'buff' && wide.d.buff === 'speed' && wide.d.hud.x >= 0 && wide.d.hud.x + wide.d.hud.w <= wide.W &&
    wide.d.hud.y > 92 && wide.d.hud.y + wide.d.hud.h <= 250, wide);

  await page.evaluate(() => {
    const sc = window.__sc();
    window.__startLevel(4); window.__clean();
    sc.ship.x = 195; sc.ship.y = 540;
    window.__crate({ x: 195, y: 320, hp: 1, reward: 'buff', buffType: 'speed' });
    window.__quiet(20);
    window.__hit(1);
    window.__cleanFx();
    window.__crate({ x: 195, y: 320, hp: 3, reward: 'coins', coins: 5 });
    window.__quiet(24);
    // drop the level-start camera flash so the picture is clean
    if (sc.cameras && sc.cameras.main && sc.cameras.main.resetFX) sc.cameras.main.resetFX();
    sc.invulnMs = 1e6; if (sc.power) sc.power.shield = 0;
  });
  await shot(page, 'crates-wide-1280', 110);
  const w2 = await page.evaluate(() => { const s = window.__state(); return { crate: !!s.crate, hud: s.hud.mode, buff: s.buff && s.buff.type, wide: !!(window.LDD.widescreen && window.LDD.widescreen.state().active) }; });
  check('B.shot', w2.crate === true && w2.hud === 'buff' && w2.buff === 'speed' && w2.wide === true, w2);
  check('B.errors', errors.length === 0, errors);
  await ctx.close();
}

await browser.close();

const pass = RESULTS.filter(r => r.ok).length;
const bad = RESULTS.filter(r => !r.ok);
console.log('RESULT ' + pass + '/' + RESULTS.length + ' ' + (bad.length ? 'FAIL: ' + bad.map(b => b.group).join(' ') : 'PASS'));
console.log(RESULTS.map(r => r.group + '=' + (r.ok ? 'PASS' : 'FAIL')).join(' '));
process.exit(bad.length ? 1 : 0);
