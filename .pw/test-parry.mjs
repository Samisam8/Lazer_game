/* ============================================================================
 *  Piece 32 — PARRY (short shield that bounces shots back) test
 *  A. 412x915:
 *     - campaign level 1: parry locked, HUD off, one-time tip not shown, no
 *       clash with the piece 15 drag tutorial;
 *     - level 2: "DOUBLE TAP TO PARRY" tip shows once with a fake finger,
 *       saved in laserdash.parry.v1, auto-hides, never shows again;
 *     - double-tap opens the shield (0.55 s); single / slow / far taps do not;
 *     - cooldown 6 s from opening: blocked during it, HUD ring + seconds,
 *       ready sound when it ends, opens again after;
 *     - a normal shot bounces back along the opposite direction (dmg 1),
 *       +5 score, flash, ting, and damages / kills an enemy;
 *     - enemy body collision is NOT parried (normal damage);
 *     - big boss shots (amber r 7), freeze shots and r 6 plasma pass through;
 *     - off in endless, daily, weekly, Boss Rush and ASSIST;
 *     - keyboard: F and Space open the shield;
 *     - reduce-flash: soft ring, no strong glow;
 *     - i18n ar/fr/es/en (tip text);
 *     - 0 console errors.
 *  B. 1280x800: wide layout: double-tap, HUD in canvas, reflect hits enemy.
 *  Screenshots: parry-shield-412, parry-reflect-412, parry-wide-1280.
 *  Run:  node test-parry.mjs   (server on 127.0.0.1:8123 = dist/game)
 * ========================================================================== */
import { chromium } from 'playwright';

const BASE = 'http://127.0.0.1:8123/index.html?x=parry';
const OUT = '/workspace/chats/e719b47b772d575f6b21b24b/shots';

function seedScript(opt) {
  return (o) => {
    if (window.top !== window) return;
    try {
      if (localStorage.getItem('__pr_seeded')) return;
      localStorage.setItem('__pr_seeded', '1');
      localStorage.setItem('laserdash.coins.v1', '0');
      localStorage.setItem('laserdash.skins.v1', JSON.stringify({ owned: { v1a: true }, equipped: 'v1a' }));
      localStorage.setItem('laserdash.upgrades.v1', JSON.stringify({ fire: 0, shield: 0, magnet: 0, speed: 0 }));
      localStorage.setItem('laserdash.shipxp.v1', '{}');
      localStorage.setItem('laserdash.levels.v1', JSON.stringify({ unlocked: 12, stars: {}, best: { 10: { s: 1500, t: 9 } } }));
      localStorage.setItem('laserdash.lang.v1', o.lang || 'en');
      localStorage.setItem('laserdash.flash.v1', '0');
      localStorage.setItem('laserdash.help.v1', '1');
      localStorage.setItem('laserdash.ouch.v1', '1');
      localStorage.setItem('laserdash.firstfly.v1', '1');
      localStorage.setItem('laserdash.tips.v1', JSON.stringify({ mini: 1, hex: 1, eye: 1 }));
      // NOTE: no laserdash.tutorial.v1 and no laserdash.parry.v1: both are fresh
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
    return sc && sc.ship && window.LDD.parry && window.LDD.tutorial && window.LDD.bossrush &&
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
    // quiet frames: no auto fire, no body damage, regular spawns cleared.
    // foeShots are kept (parry tests place / read them); `keep` enemies stay.
    window.__hold = function (n, keep) {
      const ks = keep ? (Array.isArray(keep) ? keep : [keep]) : [];
      for (let i = 0; i < n; i++) {
        sc.enemies = ks.filter(e => e.hp > 0);
        sc.lasers.length = 0;
        sc.shots.length = 0;
        sc.fireCd = 1e9;
        sc.invulnMs = 1e6;
        if (sc.power) sc.power.shield = 999;
        window.__step(1);
      }
    };
    window.__fake = function (x, y, hp, r) {
      return { type: 'viper', x: x, y: y, r: r || 13, hp: hp || 20, maxHp: hp || 20, points: 100, coin: 0, drop: 0, flash: 0, phase: 0, speed: 0, fireCd: 1e9, freq: 1, amp: 0, baseX: x };
    };
    window.__startLevel = function (n) {
      sc.startLevel(n); window.__step(1); sc.introT = 0; if (sc.introLayer) sc.introLayer.setVisible(false);
      if (sc._bossIntro) { sc.introT = 0; }
      window.__step(2);
    };
    window.__startEndless = function () {
      sc.startGame(false); sc.introT = 0; if (sc.introLayer) sc.introLayer.setVisible(false); window.__step(2);
    };
    window.__tap = function (x, y, t, gap) {
      const p1 = { id: 21, x: x, y: y, wasTouch: true, downTime: t };
      sc.input.emit('pointerdown', p1);
      sc.input.emit('pointerup', p1);
      if (gap !== undefined) {
        const p2 = { id: 22, x: x, y: y, wasTouch: true, downTime: t + gap };
        sc.input.emit('pointerdown', p2);
        sc.input.emit('pointerup', p2);
      }
    };
    window.__state = function () { return window.LDD.parry.state(); };
    window.__clean = function () {
      sc.enemies.length = 0; sc.foeShots.length = 0; sc.warns.length = 0; sc.lasers.length = 0; sc.shots.length = 0;
      if (sc._parryShots) sc._parryShots.length = 0;
    };
  });
  return { ctx, page, errors };
}

// The test loop is asleep, so Phaser's keyboard plugin does not tick by itself:
// tick its queue by hand around each key press (clear stale events first).
async function keyTap(page, key) {
  await page.evaluate(() => { window.__sc().input.keyboard.manager.queue.length = 0; });
  await page.keyboard.down(key);
  const r = await page.evaluate(() => {
    const sc = window.__sc();
    sc.input.keyboard.update();
    window.__step(1);
    const s = window.__state();
    return { active: s.active, uses: s.uses, src: s.lastSource, cd: s.cd, left: s.left, blockedCount: s.blockedCount };
  });
  await page.evaluate(() => { window.__sc().input.keyboard.manager.queue.length = 0; });
  await page.keyboard.up(key);
  await page.evaluate(() => { window.__sc().input.keyboard.update(); });
  return r;
}

async function shot(page, name, wake, sleepAfter) {
  // the sleeping loop only advances 1-2 frames per wake in headless: enough to
  // render the scene list (all parry graphics are already built by __step)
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

  // ---- 1. level 1: parry locked, no tip, drag tutorial owns the screen -----
  const low = await page.evaluate(() => {
    window.__startLevel(1);
    window.__hold(4);
    const s = window.__state();
    const tut = window.LDD.tutorial.state();
    window.__tap(195, 430, 1000, 150);
    window.__hold(1);
    const s2 = window.__state();
    return {
      allowed: s.allowed, blocked: s.blocked, level: s.level, hud: s.hud.on, tip: s.tip,
      tutActive: !!tut.active, after: { active: s2.active, uses: s2.uses, hud: s2.hud.on },
      key: window.LDD.safeGet(window.LDD.parry.KEY, '')
    };
  });
  check('A.low', low.allowed === false && low.blocked === 'level' && low.level === 1 && low.hud === false &&
    low.tip.active === false && low.tip.shown === 0 && low.tip.saved === false && low.key === '' &&
    low.tutActive === true && low.after.active === false && low.after.uses === 0 && low.after.hud === false, low);

  // ---- 2. first open at level 2: tip once with finger, saved, auto-hides --
  const tip = await page.evaluate(() => {
    const sc = window.__sc();
    window.__startLevel(2);
    window.__hold(6);
    const s0 = window.__state();
    const g = sc._parryG;
    const fingerDrawn = !!(sc._parryTipUi && sc._parryTipUi.g && sc._parryTipUi.g.commandBuffer && sc._parryTipUi.g.commandBuffer.length > 10);
    window.__hold(260);   // ~4.33 s: still visible
    const s1 = window.__state();
    window.__hold(20);    // past 4.6 s: auto hidden
    const s2 = window.__state();
    // next runs: never again (level 2 and level 3)
    window.__startLevel(2);
    window.__hold(30);
    const s3 = window.__state();
    window.__startLevel(3);
    window.__hold(30);
    const s4 = window.__state();
    return {
      s0: { allowed: s0.allowed, tip: s0.tip, layer: s0.tip.layer, x: s0.tip.x, W: window.LDD.W },
      fingerDrawn: fingerDrawn,
      s1: { active: s1.tip.active, t: s1.tip.t },
      s2: { active: s2.tip.active, end: s2.tip.endReason, saved: s2.tip.saved, key: s2.tip.key },
      s3: { active: s3.tip.active, shown: s3.tip.shown, saved: s3.tip.saved },
      s4: { active: s4.tip.active, shown: s4.tip.shown, saved: s4.tip.saved, level: s4.level }
    };
  });
  let tipKey = null;
  try { tipKey = JSON.parse(tip.s2.key); } catch (e) { tipKey = null; }
  check('A.tip', tip.s0.allowed === true && tip.s0.tip.active === true && tip.s0.tip.layer === true &&
    tip.s0.tip.text === 'DOUBLE TAP TO PARRY' && tip.s0.tip.en === 'DOUBLE TAP TO PARRY' &&
    tip.s0.tip.tutorialActive === false && tip.s0.tip.shown === 1 && tip.s0.tip.saved === true &&
    Math.abs(tip.s0.tip.x - tip.s0.W / 2) < 1 && tip.fingerDrawn === true &&
    tip.s1.active === true && tip.s2.active === false && tip.s2.end === 'time' &&
    !!tipKey && tipKey.tip === 1 &&
    tip.s3.active === false && tip.s3.shown === 0 && tip.s3.saved === true &&
    tip.s4.active === false && tip.s4.shown === 0 && tip.s4.saved === true && tip.s4.level === 3, tip);

  // ---- 3. gestures: single / slow / far taps do nothing, double-tap opens --
  const gest = await page.evaluate(() => {
    window.__startLevel(4);
    window.__hold(2);
    const s0 = window.__state();
    window.__tap(195, 430, 1000);                 // single tap
    window.__hold(1);
    const single = window.__state();
    window.__tap(195, 430, 2000);                 // two taps, 400 ms apart (too slow)
    window.__tap(195, 430, 2400);
    window.__hold(1);
    const slow = window.__state();
    window.__tap(120, 430, 3000);                 // two taps, 90 px apart (too far)
    window.__tap(210, 430, 3120);
    window.__hold(1);
    const far = window.__state();
    window.__tap(195, 430, 4000, 150);            // real double-tap
    const open = window.__state();
    window.__hold(1);
    const opened1 = window.__state();
    return {
      s0: { allowed: s0.allowed, blocked: s0.blocked, level: s0.level, tutorialActive: s0.tip.tutorialActive },
      single: { active: single.active, uses: single.uses },
      slow: { active: slow.active, uses: slow.uses },
      far: { active: far.active, uses: far.uses },
      open: { active: open.active, uses: open.uses, left: open.left, cd: open.cd, cdMax: open.cdMax, src: open.lastSource, sndOpen: open.sndOpen, attempts: open.attempts },
      opened1: { active: opened1.active, left: opened1.left, hud: opened1.hud, ring: opened1.ring, flashT: opened1.flashT }
    };
  });
  const sh = gest.opened1.hud, rg = gest.opened1.ring;
  check('A.doubletap', gest.s0.allowed === true && gest.s0.blocked === '' && gest.s0.level === 4 &&
    gest.s0.tutorialActive === false &&
    gest.single.active === false && gest.single.uses === 0 &&
    gest.slow.active === false && gest.slow.uses === 0 &&
    gest.far.active === false && gest.far.uses === 0 &&
    gest.open.active === true && gest.open.uses === 1 && Math.abs(gest.open.left - 0.55) < 0.001 &&
    Math.abs(gest.open.cd - 6) < 0.001 && Math.abs(gest.open.cdMax - 6) < 0.001 &&
    gest.open.src === 'tap' && gest.open.sndOpen === 1 && gest.open.attempts === 1 &&
    gest.opened1.active === true && gest.opened1.left < 0.55 && gest.opened1.left > 0.52 &&
    sh.on === true && sh.active === true && sh.ready === false &&
    rg.on === true && rg.crescent === true && rg.alpha > 0.3 && rg.x > 100 && rg.x < 300, gest);

  // ---- 4. duration: exactly 0.55 s ----------------------------------------
  const dur = await page.evaluate(() => {
    window.__startLevel(4);
    window.__clean();
    window.__hold(2);
    window.__tap(195, 430, 5000, 140);
    const a = window.__state();
    window.__hold(30);                 // 0.50 s
    const mid = window.__state();
    window.__hold(2);                  // 0.533 s
    const late = window.__state();
    window.__hold(2);                  // 0.566 s -> closed
    const end = window.__state();
    return {
      a: { active: a.active, left: a.left, dur: a.dur },
      mid: { active: mid.active, left: mid.left },
      late: { active: late.active, left: late.left },
      end: { active: end.active, left: end.left, reason: end.lastEndReason, cd: end.cd }
    };
  });
  check('A.duration', dur.a.active === true && Math.abs(dur.a.left - 0.55) < 0.001 && dur.a.dur === 0.55 &&
    dur.mid.active === true && dur.mid.left > 0.04 && dur.mid.left < 0.06 &&
    dur.late.active === true && dur.late.left > 0.01 && dur.late.left < 0.03 &&
    dur.end.active === false && dur.end.left === 0 && dur.end.reason === 'time' &&
    Math.abs(dur.end.cd - 5.433) < 0.05, dur);

  // ---- 5. cooldown: 6 s, blocks during it, HUD ring, ready sound ----------
  const cd = await page.evaluate(() => {
    window.__startLevel(4);
    window.__clean();
    window.__hold(2);
    window.__tap(195, 430, 6000, 140);
    window.__hold(1);                        // t = 0.0167
    const a = window.__state();
    window.__hold(34);                       // t = 0.583 -> shield closed, cd ~5.42
    const closed = window.__state();
    window.__tap(195, 430, 7000, 120);       // blocked tap
    window.__hold(1);
    const blocked1 = window.__state();
    window.__hold(78);                       // t ~1.9
    const hudA = window.__state();
    window.__hold(108);                      // t ~3.7
    const hudB = window.__state();
    window.__hold(111);                      // t ~5.55 -> cd ~0.45 left
    const lateT = window.__state();
    const txtLate = window.__sc().parryTxt ? { vis: window.__sc().parryTxt.visible, text: window.__sc().parryTxt.text } : null;
    window.__tap(195, 430, 8000, 120);       // still blocked
    window.__hold(1);
    const blocked2 = window.__state();
    const cdLate = lateT.cd;
    window.__hold(Math.ceil((cdLate + 0.06) * 60));
    const ready = window.__state();
    const txt = window.__sc().parryTxt ? { vis: window.__sc().parryTxt.visible, text: window.__sc().parryTxt.text } : null;
    window.__tap(195, 430, 9000, 130);       // opens again after cooldown
    window.__hold(1);
    const again = window.__state();
    return {
      a: { cd: a.cd, cdMax: a.cdMax, hud: a.hud },
      closed: { active: closed.active, cd: closed.cd, uses: closed.uses },
      blocked1: { active: blocked1.active, cd: blocked1.cd, uses: blocked1.uses, blockedCount: blocked1.blockedCount },
      hudA: hudA.hud, hudB: hudB.hud,
      lateT: { cd: lateT.cd, ready: lateT.ready, hud: lateT.hud, txt: txtLate },
      blocked2: { active: blocked2.active, uses: blocked2.uses, blockedCount: blocked2.blockedCount, sndReady: blocked2.sndReady },
      ready: { cd: ready.cd, ready: ready.ready, sndReady: ready.sndReady, hud: ready.hud, txt: txt },
      again: { active: again.active, uses: again.uses, left: again.left, cd: again.cd, blockedCount: again.blockedCount }
    };
  });
  check('A.cooldown', Math.abs(cd.a.cd - 5.983) < 0.05 && cd.a.cdMax === 6 &&
    cd.closed.active === false && cd.closed.cd > 5.3 && cd.closed.cd < 5.5 && cd.closed.uses === 1 &&
    cd.blocked1.active === false && cd.blocked1.uses === 1 && cd.blocked1.blockedCount === 1 &&
    cd.hudA.on === true && cd.hudA.ready === false && cd.hudA.active === false && cd.hudA.ratio > 0.66 && cd.hudA.ratio < 0.71 &&
    cd.hudB.on === true && cd.hudB.ratio < cd.hudA.ratio && cd.hudB.ratio > 0.36 && cd.hudB.ratio < 0.41 &&
    cd.lateT.cd > 0.3 && cd.lateT.cd < 0.6 && cd.lateT.ready === false && cd.lateT.hud.ready === false &&
    cd.lateT.txt && cd.lateT.txt.vis === true && /^\d\.\d$/.test(cd.lateT.txt.text) &&
    cd.blocked2.active === false && cd.blocked2.uses === 1 && cd.blocked2.blockedCount === 2 && cd.blocked2.sndReady === 0 &&
    cd.ready.cd === 0 && cd.ready.ready === true && cd.ready.sndReady === 1 && cd.ready.hud.ready === true &&
    cd.ready.txt && cd.ready.txt.vis === false &&
    cd.again.active === true && cd.again.uses === 2 && Math.abs(cd.again.cd - 6) < 0.06 && cd.again.blockedCount === 2, cd);

  // ---- 6. reflect: normal shot bounces back (dmg 1, +5), hurts an enemy ----
  const ref = await page.evaluate(() => {
    const sc = window.__sc();
    window.__startLevel(4);
    window.__clean();
    window.__hold(2);
    sc.ship.x = 195; sc.ship.y = 520;
    const shotsBefore = sc.foeShots.length;
    window.__tap(195, 430, 1000, 140);
    const score0 = sc.score;
    sc.foeShots.push({ x: 195, y: 480, vx: 0, vy: 250, r: 5 });   // 40 px above ship
    window.__hold(1);
    const p = window.__state();
    const enemy = window.__fake(195, 440, 5, 13);
    const hp0 = enemy.hp, kills0 = sc.kills || 0, score1 = sc.score;
    window.__hold(8, enemy);                                       // arrow flies up and hits
    const e1 = enemy.hp;
    const p2 = window.__state();
    const kills1 = sc.kills || 0;
    // second parry with a lethal enemy (wait out the cooldown)
    window.__hold(370);
    const readyNow = window.__state().ready;
    window.__clean();
    window.__tap(195, 430, 5000, 140);
    const score2 = sc.score;
    const enemy2 = window.__fake(195, 440, 1, 13);
    const kills2 = sc.kills || 0;
    sc.foeShots.push({ x: 195, y: 482, vx: 0, vy: 250, r: 5 });
    window.__hold(1);
    window.__hold(10, enemy2);
    const p3 = window.__state();
    const kills3 = sc.kills || 0;
    return {
      shotsBefore: shotsBefore,
      p: { active: p.active, hits: p.hits, shots: p.shots, foeShots: sc.foeShots.length, scoreDelta: p.hud ? 0 : 0, flashT: p.flashT, ring: p.ring, sndTing: p.sndTing },
      score0: score0, score1: score1,
      hit: { hp0: hp0, hp1: e1, kills0: kills0, kills1: kills1, reflectedHits: p2.reflectedHits, shotsLeft: p2.shots.length, scoreDelta: score1 - score0 },
      second: { readyNow: readyNow, hp: enemy2.hp, kills2: kills2, kills3: kills3, scoreDelta: sc.score - score1, scoreGain2: sc.score - score2, reflectedHits: p3.reflectedHits, shots: p3.shots.length, active: p3.active }
    };
  });
  const rp = ref.p;
  check('A.reflect', rp.active === true && rp.hits === 1 && rp.shots.length === 1 &&
    Math.abs(rp.shots[0].vx) < 0.01 && Math.abs(rp.shots[0].vy + 250) < 0.01 && rp.shots[0].dmg === 1 &&
    rp.shots[0].life > 2.9 && rp.foeShots === 0 && rp.flashT > 0 && rp.ring.flash === true && rp.ring.flashR >= 36 &&
    rp.sndTing === 1 && ref.score1 - ref.score0 === 5 &&
    ref.hit.hp1 === 4 && ref.hit.kills1 === ref.hit.kills0 && ref.hit.reflectedHits === 1 && ref.hit.shotsLeft === 0 &&
    ref.second.readyNow === true && ref.second.kills3 === ref.second.kills2 + 1 && ref.second.scoreDelta > 5 && ref.second.scoreGain2 > 100 &&
    ref.second.reflectedHits === 2 && ref.second.shots === 0, ref);

  // ---- 7. big boss shots (amber), freeze and r 6 plasma pass through ------
  const big = await page.evaluate(() => {
    const sc = window.__sc();
    const L = window.LDD;
    window.__startLevel(4);
    window.__clean();
    window.__hold(2);
    sc.ship.x = 195; sc.ship.y = 520;
    sc.foeShoot(230, 470, 0, 250, true);                 // boss volley: big (passes 35 px beside the ship)
    const warn = sc.warns[sc.warns.length - 1];
    const warnBig = !!(warn && warn.big), warnCol = warn ? warn.col : 0;
    window.__hold(27);                                   // warn 0.4 s -> shot
    const shot = sc.foeShots.find(f => f.big) || null;
    const s0 = window.__state();
    window.__tap(195, 430, 1000, 140);                   // shield opens
    const score0 = sc.score;
    window.__hold(8);
    const s1 = window.__state();
    const scoreMid = sc.score;
    const stillBig = sc.foeShots.filter(f => f.big).length;
    window.__hold(20);
    const stillAfter = sc.foeShots.filter(f => f.big).length;
    // freeze shot and big alien plasma (r 6) inside the shield radius
    window.__clean();
    const sc2 = window.__state();
    const score1 = sc.score;
    sc.foeShots.push({ x: 230, y: 505, vx: 0, vy: 20, r: 5, freeze: true });
    sc.foeShots.push({ x: 230, y: 500, vx: 0, vy: 20, r: 6, col: 0xb47bff });
    window.__hold(2);
    const s2 = window.__state();
    return {
      warnBig: warnBig, warnCol: warnCol,
      shot: shot ? { big: shot.big, r: shot.r, col: shot.col, x: +shot.x.toFixed(1), y: +shot.y.toFixed(1) } : null,
      parryableBig: shot ? L.parry.parryable(shot) : true,
      parryableNormal: L.parry.parryable({ r: 5, vx: 1, vy: 1 }),
      parryableFreeze: L.parry.parryable({ r: 5, freeze: true }),
      parryablePlasma: L.parry.parryable({ r: 6 }),
      s0: { allowed: s0.allowed, flashT: s0.flashT }, active: s1.active,
      hits: s1.hits, hits2: s2.hits, reflected: s2.reflectedHits, shots: s2.shots.length,
      scoreDelta: scoreMid - score0, scoreDelta2: sc.score - score1,
      stillBig: stillBig, stillAfter: stillAfter, foeShotsNow: sc.foeShots.length
    };
  });
  check('A.bigshot', big.warnBig === true && big.warnCol === 0xffb020 && !!big.shot && big.shot.big === true &&
    big.shot.r === 7 && big.shot.col === 0xffb020 &&
    big.parryableBig === false && big.parryableNormal === true && big.parryableFreeze === false && big.parryablePlasma === false &&
    big.s0.allowed === true && big.active === true && big.hits === 0 && big.stillBig === 1 && big.stillAfter === 1 &&
    big.scoreDelta === 0 && big.hits2 === 0 && big.scoreDelta2 === 0 && big.reflected === 0 && big.shots === 0 && big.foeShotsNow === 2, big);

  // ---- 8. enemy body collision is NOT parried (normal damage) -------------
  const body = await page.evaluate(() => {
    const sc = window.__sc();
    window.__startLevel(4);
    window.__clean();
    window.__hold(2);
    window.__tap(195, 430, 1000, 140);
    window.__hold(1);
    const shield = window.__state();
    sc.ship.x = 195; sc.ship.y = 520;
    const lives0 = sc.hitsLeft;
    sc.invulnMs = 0;
    if (sc.power) sc.power.shield = 0;
    sc.fireCd = 1e9; sc.lasers.length = 0;
    sc.enemies = [window.__fake(195, 528, 50, 13)];       // overlapping the ship body
    window.__step(1);
    const s = window.__state();
    return {
      shieldActive: shield.active, lives0: lives0, lives1: sc.hitsLeft, hits: s.hits, reflected: s.reflectedHits,
      shots: s.shots.length, stillActive: s.active, score: sc.score - 0, enemyGone: sc.enemies.length === 0
    };
  });
  check('A.body', body.shieldActive === true && body.lives1 === body.lives0 - 1 && body.hits === 0 &&
    body.reflected === 0 && body.shots === 0 && body.stillActive === true && body.enemyGone === true, body);

  // ---- 9. other modes: endless, daily, weekly, Boss Rush, ASSIST -----------
  const modes = await page.evaluate(() => {
    const L = window.LDD, sc = window.__sc(), out = {};
    // endless
    window.__startEndless();
    window.__clean();
    window.__hold(2);
    let s = window.__state();
    const e0 = { allowed: s.allowed, blocked: s.blocked, campaign: s.campaign, endless: s.endless, mode: s.mode };
    window.__tap(195, 430, 1000, 140);
    window.__hold(1);
    s = window.__state();
    out.endless = { e0: e0, active: s.active, uses: s.uses, hud: s.hud.on, tip: s.tip.active };
    // daily / weekly: campaign off, run mode play
    window.__startLevel(4); window.__clean();
    sc.campaign = false; sc.levelNum = 0; sc.levelDef = null; sc.daily = true; sc.weekly = false;
    window.__hold(1);
    s = window.__state();
    const d0 = { allowed: s.allowed, blocked: s.blocked };
    window.__tap(195, 430, 2000, 140); window.__hold(1);
    s = window.__state();
    out.daily = { d0: d0, active: s.active, uses: s.uses, hud: s.hud.on };
    window.__startLevel(4); window.__clean();
    sc.campaign = false; sc.levelNum = 0; sc.levelDef = null; sc.weekly = true; sc.daily = false;
    window.__hold(1);
    s = window.__state();
    const w0 = { allowed: s.allowed, blocked: s.blocked };
    window.__tap(195, 430, 3000, 140); window.__hold(1);
    s = window.__state();
    out.weekly = { w0: w0, active: s.active, uses: s.uses, hud: s.hud.on };
    // ASSIST: campaign flag on
    window.__startLevel(4); window.__clean();
    sc.assist = true;
    window.__hold(1);
    s = window.__state();
    const a0 = { allowed: s.allowed, blocked: s.blocked };
    window.__tap(195, 430, 4000, 140); window.__hold(1);
    s = window.__state();
    out.assist = { a0: a0, active: s.active, uses: s.uses, hud: s.hud.on };
    sc.assist = false;
    // Boss Rush (real entry)
    const br = L.bossrush.start('dread');
    window.__clean();
    window.__hold(2);
    s = window.__state();
    const b0 = { allowed: s.allowed, blocked: s.blocked, mode: s.mode, br: L.bossrush.state().mode };
    window.__tap(195, 430, 5000, 140); window.__hold(1);
    s = window.__state();
    out.bossrush = { started: !!br, b0: b0, active: s.active, uses: s.uses, hud: s.hud.on };
    return out;
  });
  check('A.endless', modes.endless.e0.allowed === false && modes.endless.e0.blocked === 'endless' &&
    modes.endless.e0.campaign === false && modes.endless.e0.endless === true && modes.endless.e0.mode === 'play' &&
    modes.endless.active === false && modes.endless.uses === 0 && modes.endless.hud === false && modes.endless.tip === false, modes.endless);
  check('A.othermodes', modes.daily.d0.blocked === 'daily' && modes.daily.d0.allowed === false && modes.daily.active === false && modes.daily.uses === 0 && modes.daily.hud === false &&
    modes.weekly.w0.blocked === 'weekly' && modes.weekly.w0.allowed === false && modes.weekly.active === false && modes.weekly.uses === 0 && modes.weekly.hud === false &&
    modes.assist.a0.blocked === 'assist' && modes.assist.a0.allowed === false && modes.assist.active === false && modes.assist.uses === 0 && modes.assist.hud === false &&
    modes.bossrush.started === true && modes.bossrush.b0.blocked === 'bossrush' && modes.bossrush.b0.allowed === false && modes.bossrush.b0.mode === 'play' &&
    modes.bossrush.active === false && modes.bossrush.uses === 0 && modes.bossrush.hud === false, modes);

  // ---- 10. keyboard: F and Space open the shield --------------------------
  await page.evaluate(() => { window.__startLevel(4); window.__clean(); window.__hold(2); });
  const kf = await keyTap(page, 'KeyF');
  const kfAfter = await page.evaluate(() => { window.__hold(40); const b = window.__state(); return { active: b.active, uses: b.uses, cd: b.cd }; });
  const kf2 = await keyTap(page, 'KeyF');                  // still cooling down
  await page.evaluate(() => { window.__startLevel(4); window.__clean(); window.__hold(2); });
  const ksp = await keyTap(page, 'Space');
  check('A.keyboard', kf.active === true && kf.uses === 1 && kf.src === 'key' && kf.cd > 5.9 && kf.cd <= 6 && Math.abs(kf.left - 0.533) < 0.01 &&
    kfAfter.active === false && kfAfter.uses === 1 && kfAfter.cd < 5.6 &&
    kf2.active === false && kf2.uses === 1 && kf2.blockedCount === 1 &&
    ksp.active === true && ksp.uses === 1 && ksp.src === 'key' && Math.abs(ksp.left - 0.533) < 0.01, { kf, kfAfter, kf2, ksp });

  // ---- 11. reduce flash: soft ring, no strong glow -------------------------
  const red = await page.evaluate(() => {
    const L = window.LDD, sc = window.__sc();
    window.__startLevel(4); window.__clean(); window.__hold(2);
    sc.ship.x = 195; sc.ship.y = 520;
    L.setReduceFlash(true);
    window.__tap(195, 430, 1000, 140);
    window.__hold(1);
    const on = window.__state();
    L.setReduceFlash(false);
    window.__hold(1);
    const off = window.__state();
    // flash ring with reduce-flash on: fresh run, shot touching the shield
    L.setReduceFlash(true);
    window.__startLevel(4); window.__clean(); window.__hold(2);
    sc.ship.x = 195; sc.ship.y = 520;
    window.__tap(195, 430, 2000, 140);
    window.__hold(1);
    sc.foeShots.push({ x: 195, y: 490, vx: 0, vy: 100, r: 5 });
    window.__hold(1);
    const onFlash = window.__state();
    L.setReduceFlash(false);
    return {
      reduceOn: L.reduceFlashOn() === false, on: { ring: on.ring, hud: on.hud }, off: { ring: off.ring, hud: off.hud },
      onFlash: { ring: onFlash.ring, flashT: onFlash.flashT }
    };
  });
  check('A.reduceFlash', red.reduceOn === true &&
    red.on.ring.on === true && red.on.ring.calm === true && red.on.ring.alpha <= 0.40 &&
    red.on.hud.on === true && red.on.hud.calm === true &&
    red.off.ring.on === true && red.off.ring.calm === false && red.off.ring.alpha >= 0.5 &&
    red.off.hud.calm === false &&
    red.onFlash.ring.flash === true && red.onFlash.flashT > 0, red);

  // ---- screenshots (412x915): shield crescent, then a successful parry ----
  await page.evaluate(() => {
    const sc = window.__sc();
    window.__startLevel(4); window.__clean(); window.__hold(2);
    sc.ship.x = 195; sc.ship.y = 540;
    window.__tap(195, 430, 1000, 140);
    window.__step(1);
    sc.parry.left = 3;                                   // hold the shield open for the screenshot
    window.__step(1);
    sc.invulnMs = 1e6; if (sc.power) sc.power.shield = 0; // drop the harness shield chip
  });
  await shot(page, 'parry-shield-412', 110);

  await page.evaluate(() => {
    const sc = window.__sc();
    window.__startLevel(4); window.__clean(); window.__hold(2);
    sc.ship.x = 195; sc.ship.y = 540;
    sc.enemies = [window.__fake(120, 250, 50, 13), window.__fake(270, 230, 50, 13), window.__fake(195, 360, 60, 13)];
    window.__tap(195, 430, 1000, 140);
    window.__step(1);
    sc.parry.left = 3;
    sc.foeShots.push({ x: 195, y: 500, vx: 0, vy: 250, r: 5 });   // touches the shield on the next step
    window.__step(1);                                    // reflected arrow born, flash starts
    window.__step(1);
    sc.invulnMs = 1e6; if (sc.power) sc.power.shield = 0;
  });
  await shot(page, 'parry-reflect-412', 110);
  const shotState = await page.evaluate(() => {
    const s = window.__state();
    return { hits: s.hits, shots: s.shots.length, reflected: s.reflectedHits, flashT: s.flashT, ring: s.ring, hud: s.hud.on };
  });
  check('A.shots', shotState.hits >= 1 && shotState.ring.flash === true && shotState.hud === true && shotState.flashT > 0, shotState);

  // ---- 12. i18n: tip text in ar / fr / es / en ----------------------------
  const i18n = await page.evaluate(() => {
    const L = window.LDD, out = {};
    const want = { ar: 'دبل تاب للصدّ', fr: 'DOUBLE TAP POUR PARER', es: 'DOBLE TOQUE PARA PARAR', en: 'DOUBLE TAP TO PARRY' };
    for (const lg of ['ar', 'fr', 'es', 'en']) {
      try { localStorage.removeItem(L.parry.KEY); } catch (e) { /* ignore */ }
      L.setLang(lg);
      window.__startLevel(2);
      window.__hold(3);
      const s = L.parry.state();
      out[lg] = { text: s.tip.text, active: s.tip.active, want: want[lg], t: L.t('DOUBLE TAP TO PARRY'), saved: s.tip.saved, en: s.tip.en };
    }
    L.setLang('en');
    return out;
  });
  check('A.i18n', ['ar', 'fr', 'es', 'en'].every(lg => {
    const r = i18n[lg];
    return r.active === true && r.saved === true && r.en === 'DOUBLE TAP TO PARRY' && r.want === r.t && r.text === r.want;
  }) && i18n.ar.text !== i18n.en.text && i18n.fr.text === 'DOUBLE TAP POUR PARER' && i18n.es.text === 'DOBLE TOQUE PARA PARAR', i18n);

  // ---- 13. console errors --------------------------------------------------
  check('A.errors', errors.length === 0, errors);
  await ctx.close();
}

/* ========================================================================== */
/*  B. 1280x800                                                                */
/* ========================================================================== */
{
  const { ctx, page, errors } = await open(browser, 1280, 800);
  await page.evaluate(() => {
    // make sure the tip key is saved so the wide screenshot is clean
    window.LDD.safeSet(window.LDD.parry.KEY, JSON.stringify({ tip: 1 }));
  });
  const wide = await page.evaluate(() => {
    const L = window.LDD, sc = window.__sc();
    window.__startLevel(4);
    window.__clean();
    window.__hold(2);
    sc.ship.x = 195; sc.ship.y = 540;
    const s0 = window.__state();
    window.__tap(195, 430, 1000, 140);
    window.__hold(1);
    const s1 = window.__state();
    const enemy = window.__fake(195, 440, 5, 13);
    sc.foeShots.push({ x: 195, y: 500, vx: 0, vy: 250, r: 5 });
    window.__step(1);
    const s2 = window.__state();
    window.__hold(12, enemy);
    const s3 = window.__state();
    const ws = L.widescreen && L.widescreen.state ? L.widescreen.state() : null;
    return {
      W: L.W, wide: !!(ws && ws.active), canvasW: ws && ws.canvasRect ? ws.canvasRect.width : 0,
      allowed0: s0.allowed, level: s0.level,
      open: { active: s1.active, left: s1.left, cd: s1.cd, hud: s1.hud, ring: s1.ring },
      shots: s2.shots, hits2: s2.hits,
      hit: { hp: enemy.hp, reflected: s3.reflectedHits, shotsLeft: s3.shots.length }
    };
  });
  check('B.wide', wide.W === 390 && wide.wide === true && wide.allowed0 === true && wide.level === 4 &&
    wide.open.active === true && wide.open.hud.on === true && wide.open.hud.x - wide.open.hud.r >= 0 && wide.open.hud.x + wide.open.hud.r <= wide.W &&
    wide.open.hud.y - wide.open.hud.r >= 0 && wide.open.ring.on === true &&
    wide.shots.length === 1 && Math.abs(wide.shots[0].vy + 250) < 0.01 && wide.shots[0].dmg === 1 &&
    wide.hits2 === 1 && wide.hit.hp === 4 && wide.hit.reflected === 1 && wide.hit.shotsLeft === 0, wide);

  await page.evaluate(() => {
    const sc = window.__sc();
    window.__startLevel(4); window.__clean(); window.__hold(2);
    sc.ship.x = 195; sc.ship.y = 540;
    sc.enemies = [window.__fake(120, 250, 50, 13), window.__fake(270, 230, 50, 13), window.__fake(195, 360, 60, 13)];
    window.__tap(195, 430, 1000, 140);
    window.__step(1);
    sc.parry.left = 3;
    sc.foeShots.push({ x: 195, y: 500, vx: 0, vy: 250, r: 5 });
    window.__step(1);
    window.__step(1);
    sc.invulnMs = 1e6; if (sc.power) sc.power.shield = 0;
  });
  await shot(page, 'parry-wide-1280', 110);
  const w2 = await page.evaluate(() => { const s = window.__state(); return { hits: s.hits, hud: s.hud.on, ring: s.ring.on, wide: !!(window.LDD.widescreen && window.LDD.widescreen.state().active) }; });
  check('B.shot', w2.hits >= 1 && w2.hud === true && w2.ring === true && w2.wide === true, w2);
  check('B.errors', errors.length === 0, errors);
  await ctx.close();
}

await browser.close();

const pass = RESULTS.filter(r => r.ok).length;
const bad = RESULTS.filter(r => !r.ok);
console.log('RESULT ' + pass + '/' + RESULTS.length + ' ' + (bad.length ? 'FAIL: ' + bad.map(b => b.group).join(' ') : 'PASS'));
console.log(RESULTS.map(r => r.group + '=' + (r.ok ? 'PASS' : 'FAIL')).join(' '));
process.exit(bad.length ? 1 : 0);
