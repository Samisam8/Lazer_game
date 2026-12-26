// Mission 6 — the first minute (fresh player, levels 1).
// Checks on 412x915 and 1280x800:
//   A. PLAY press -> play at once (introT 0, timer + world ticking, no long tutorial screen)
//   B. one small hint at the bottom edge (clear of the play field), 8 s, other hint hidden
//   C. first enemy appears at ~1.5 s, first orb at ~3.0 s, first kill before 10 s
//   D. hint hides as soon as the player moves and is saved (never returns)
//   E. a single tap skips the hint for this run (not saved; returns next run)
//   F. no input for 8 s hides the hint (saved)
//   G. zero console errors + screenshots
import { chromium } from 'playwright';
import fs from 'fs';

const ROOT = '/workspace/chats/e719b47b772d575f6b21b24b';
const OUT = `${ROOT}/shots`;
const BASE = 'http://127.0.0.1:8123/index.html?x=firstminute';
const DT = 1000 / 60;

function seedScript() {
  return () => {
    if (window.top !== window) return;
    try {
      localStorage.setItem('laserdash.coins.v1', '0');
      localStorage.setItem('laserdash.skins.v1', JSON.stringify({ owned: { v1a: true }, equipped: 'v1a' }));
      localStorage.setItem('laserdash.upgrades.v1', JSON.stringify({ fire: 0, shield: 0, magnet: 0, speed: 0 }));
      localStorage.setItem('laserdash.levels.v1', JSON.stringify({ unlocked: 1, stars: {}, best: {} }));
      localStorage.setItem('laserdash.lang.v1', 'en');
      localStorage.setItem('laserdash.help.v1', '1');
      localStorage.setItem('laserdash.ouch.v1', '1');
      localStorage.setItem('laserdash.gate.v1', '1');
      localStorage.setItem('laserdash.firstfly.v1', '0');
      localStorage.removeItem('laserdash.tutorial.v1');
    } catch (e) { /* ignore */ }
  };
}

const installHarness = () => {
  const DT = 1000 / 60;
  const g = window.__lddGame;
  const sc = g.scene.scenes[0];
  g.loop.sleep();
  window.__gclock = 0;
  window.__gtime = 0;
  window.__playAt = null;
  window.__m = { foeAt: null, orbAt: null, killAt: null, scoreAt: null, hintGoneAt: null, hintGoneReason: null, hintSaved: null, orbQuick: false, foeInfo: null };

  window.__botTick = function () {
    if (sc.mode !== 'play' || sc.introT > 0) return;
    const road = window.LDD.ROAD;
    let target = sc.ship.x;
    let dodge = null;
    for (const hz of (sc.lasers || [])) {
      if (hz.kind === 'lane' && Math.abs(sc.ship.x - hz.x) < 48) {
        dodge = hz.x < window.LDD.W / 2 ? road.right - 30 : road.x + 30;
      }
      if (hz.kind === 'sweep' && hz.fired && Math.abs(sc.ship.y - hz.y) < 64 &&
          sc.ship.x > hz.x - 20 && sc.ship.x < hz.x + hz.len + 20) {
        dodge = sc.ship.x < hz.x + hz.len / 2 ? road.x + 28 : road.right - 28;
      }
    }
    if (dodge !== null) {
      target = dodge;
    } else if (sc.enemies && sc.enemies.length) {
      const first = sc.enemies.find(e => e.quickFirst);
      let t = first || sc.enemies[0];
      if (!first) for (const e of sc.enemies) if (e.y > t.y) t = e;
      target = t.x;
    } else if (sc.orbs && sc.orbs.length) {
      let o = sc.orbs[0];
      for (const q of sc.orbs) if (q.y > o.y) o = q;
      target = o.x;
    }
    target = Math.max(road.x + 24, Math.min(road.right - 24, target));
    sc.ship.x += Math.max(-11, Math.min(11, target - sc.ship.x));
  };

  window.__step = function (n, noBot) {
    for (let i = 0; i < n; i++) {
      if (!noBot) window.__botTick();
      window.__gtime += DT;
      window.__gclock += DT;
      sc.sys.sceneUpdate.call(sc, window.__gtime, DT);
      const ms = window.__playAt === null ? null : window.__gclock - window.__playAt;
      const m = window.__m;
      if (ms !== null) {
        if (m.foeAt === null && sc.enemies && sc.enemies.length > 0) {
          m.foeAt = Math.round(ms);
          const e = sc.enemies[0];
          m.foeInfo = { count: sc.enemies.length, hp: e.hp, quickFirst: !!e.quickFirst, y: Math.round(e.y) };
        }
        if (m.orbAt === null && sc.orbs && sc.orbs.length > 0) {
          m.orbAt = Math.round(ms);
          m.orbQuick = !!sc.orbs[0].quickFirst;
        }
        if (m.killAt === null && sc.kills > 0) m.killAt = Math.round(ms);
        if (m.scoreAt === null && sc.score > 0) m.scoreAt = Math.round(ms);
        if (m.hintGoneAt === null) {
          const st = window.LDD.tutorial.state();
          if (!st.active && st.reason) {
            // skip the 'mode'/'reset' reasons: only count real hides
            if (st.reason === 'drag' || st.reason === 'tap' || st.reason === 'timeout') {
              m.hintGoneAt = Math.round(ms);
              m.hintGoneReason = st.reason;
              m.hintSaved = !!st.saved;
            }
          }
        }
      }
    }
    return window.__gclock;
  };
};

async function open(browser, w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, isMobile: w < 600, locale: 'en-US' });
  const page = await ctx.newPage();
  await page.route('**/playgama-bridge.js*', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: '/* off in tests */' }));
  const errors = [];
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('Cross-Origin-Opener-Policy')) errors.push(m.text()); });
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
  await page.addInitScript(seedScript());
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => {
    const g = window.__lddGame;
    return g && g.scene && g.scene.scenes[0] && g.scene.scenes[0].ship && window.LDD.tutorial && window.LDD.share;
  }, null, { timeout: 40000 });
  await page.waitForTimeout(1000);
  await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    if (sc.helpOpen) sc.hideHelp();
    if (sc.nameOpen) sc.closeName();
    if (sc.introCard) sc.closeIntro();
    if (sc.gateLayer) sc.closeGate(false);
  });
  await page.evaluate(async () => {
    const sc = window.__lddGame.scene.scenes[0];
    const t0 = performance.now();
    while (performance.now() - t0 < 6000) {
      if (sc.introCard) { sc.closeIntro(); break; }
      if (!window.LDD.introPending || !window.LDD.introPending(window.LDD.currentGalaxy())) break;
      await new Promise(r => setTimeout(r, 100));
    }
  });
  await page.evaluate(installHarness);
  return { ctx, page, errors };
}

async function shot(page, name) {
  await page.evaluate(() => window.__lddGame.loop.wake());
  await page.waitForTimeout(450);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  await page.evaluate(() => window.__lddGame.loop.sleep());
}

const results = [];
function check(name, pass, detail) {
  results.push({ name, pass: !!pass, detail });
  console.log((pass ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  ' + JSON.stringify(detail) : ''));
}

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });

for (const [w, h, tag] of [[412, 915, '412'], [1280, 800, '1280']]) {
  /* ---------- A/B/C/D: fresh player, full first minute ---------- */
  {
    const { ctx, page, errors } = await open(browser, w, h);
    const start = await page.evaluate(() => {
      const sc = window.__lddGame.scene.scenes[0];
      const t0 = sc.timeLeft;
      window.__playAt = window.__gclock;
      sc.clickHome({ x: window.LDD.W / 2, y: (sc.uiOff || 0) + 161 });
      window.__step(1, true);
      const st = window.LDD.tutorial.state();
      return {
        mode: sc.mode, campaign: !!sc.campaign, level: sc.levelNum,
        introT: sc.introT, introVisible: !!(sc.introLayer && sc.introLayer.visible),
        t0, tAfter: sc.timeLeft, state: st,
        firstHint: !!sc._firstHint,
        oldHintVisible: !!(sc._firstHint && sc._firstHint.visible),
        firstfly: window.LDD.safeGet('laserdash.firstfly.v1', '0'),
        tutorialKey: window.LDD.safeGet('laserdash.tutorial.v1', '0'),
        firstMinute: window.LDD.firstMinute,
        screenH: st.screenH
      };
    });

    check(tag + ' PLAY -> play starts at once (mode play, introT 0, intro hidden)',
      start.mode === 'play' && start.campaign && start.level === 1 && start.introT === 0 && start.introVisible === false,
      { mode: start.mode, level: start.level, introT: start.introT });

    check(tag + ' one small hint: "DRAG TO MOVE", 8 s, the old hint stays hidden',
      start.state.active && start.state.text === 'DRAG TO MOVE' && start.state.duration === 8 &&
      start.state.remaining > 7.8 && start.firstHint === false && start.oldHintVisible === false &&
      start.state.oldHintVisible === false && start.firstfly === '1' && start.state.key === '0',
      { text: start.state.text, remaining: start.state.remaining, firstfly: start.firstfly });

    const b = start.state.bounds;
    check(tag + ' hint is small and at the bottom edge, clear of the play field',
      b && b.top > start.screenH * 0.9 && b.bottom <= start.screenH && (b.right - b.left) < 300 && (b.bottom - b.top) <= 40 &&
      b.left >= 22 && b.right <= 368,
      { bounds: b, screenH: start.screenH });

    await shot(page, `m6-firstminute-hint-${tag}`);

    // step through the first ~10 s with the bot: hint stays up until the ship
    // moves (bot goes for the first orb), so keep the first 2.9 s hint-only still
    // by stepping without the bot, then hand over to the bot.
    const run = await page.evaluate(() => {
      const sc = window.__lddGame.scene.scenes[0];
      // the screenshot above woke the real loop for a moment: re-anchor the
      // play clock on the real level timer so event times stay exact
      const elapsed = sc.levelDef.time - sc.timeLeft;
      window.__playAt = window.__gclock - elapsed * 1000;
      window.__m = { foeAt: null, orbAt: null, killAt: null, scoreAt: null, hintGoneAt: null, hintGoneReason: null, hintSaved: null, orbQuick: false, foeInfo: null };
      // 2.6 s: no input at all (a player still reading the hint)
      window.__step(156, true);
      const idle = { state: window.LDD.tutorial.state(), m: JSON.parse(JSON.stringify(window.__m)), t: sc.timeLeft, cap: sc.levelDef.time };
      // then the player moves: bot flies to the first orb / enemy
      for (let i = 0; i < 460; i++) window.__step(1);
      return {
        idle,
        m: JSON.parse(JSON.stringify(window.__m)),
        end: {
          mode: sc.mode, kills: sc.kills, score: sc.score, timeLeft: +sc.timeLeft.toFixed(2),
          state: window.LDD.tutorial.state(),
          key: window.LDD.safeGet('laserdash.tutorial.v1', '0'),
          enemies: sc.enemies.length, orbs: sc.orbs.length
        }
      };
    });

    check(tag + ' play is not frozen: timer + world run during the hint (2.6 s idle)',
      run.idle.state.active === true && (run.idle.cap - run.idle.t) > 2.3 && run.idle.m.foeAt !== null && run.idle.state.age > 2.5,
      { timerRun: +(run.idle.cap - run.idle.t).toFixed(2), idleAge: run.idle.state.age });

    check(tag + ' first enemy appears at ~1.5 s (not earlier, not later)',
      run.idle.m.foeAt !== null && run.idle.m.foeAt >= 1400 && run.idle.m.foeAt <= 1950 && run.idle.m.foeInfo && run.idle.m.foeInfo.quickFirst === true,
      { foeAt: run.idle.m.foeAt, foeInfo: run.idle.m.foeInfo });

    check(tag + ' first orb appears at ~3.0 s (2.9 - 3.4 s)',
      run.m.orbAt !== null && run.m.orbAt >= 2900 && run.m.orbAt <= 3400,
      { orbAt: run.m.orbAt, quick: run.m.orbQuick });

    check(tag + ' first small success (kill + score) before 10 s',
      run.m.killAt !== null && run.m.killAt > run.m.foeAt && run.m.killAt < 10000 &&
      run.m.scoreAt !== null && run.m.scoreAt < 10000 && run.end.kills > 0 && run.end.score > 0,
      { killAt: run.m.killAt, scoreAt: run.m.scoreAt, kills: run.end.kills, score: run.end.score });

    check(tag + ' hint hides as soon as the player moves and is saved (never returns)',
      run.m.hintGoneAt !== null && run.m.hintGoneReason === 'drag' && run.m.hintSaved === true &&
      run.end.state.active === false && run.end.key === '1' && run.end.state.key === '1',
      { goneAt: run.m.hintGoneAt, reason: run.m.hintGoneReason, key: run.end.key });

    // re-entry after a real move: no hint again
    const again = await page.evaluate(() => {
      const sc = window.__lddGame.scene.scenes[0];
      sc.startLevel(1);
      window.__step(4, true);
      return window.LDD.tutorial.state();
    });
    check(tag + ' hint never returns after the player moved', again.active === false && !!(again.reason === 'drag' || again.reason === 'timeout' || again.key === '1') && again.key === '1',
      { active: again.active, key: again.key });

    if (tag === '412') await shot(page, `m6-firstminute-play-${tag}`);
    check(tag + ' zero console errors (A)', errors.length === 0, errors);
    await ctx.close();
  }

  /* ---------- E: a single tap skips the hint for this run ---------- */
  {
    const { ctx, page, errors } = await open(browser, w, h);
    const tap = await page.evaluate(() => {
      const sc = window.__lddGame.scene.scenes[0];
      sc.startLevel(1);
      window.__step(3, true);
      const before = window.LDD.tutorial.state();
      sc.dragDown({ id: 21, x: 150, y: 560 });
      window.__step(2, true);
      sc.dragUp({ id: 21, x: 150, y: 560 });
      window.__step(2, true);
      const after = window.LDD.tutorial.state();
      const layerGone = !sc._tutorialLayer;
      // next run: comes back (tap was not a real move)
      sc.startLevel(1);
      window.__step(3, true);
      const again = window.LDD.tutorial.state();
      return { before: before.active, after, layerGone, again: again.active, key: window.LDD.safeGet('laserdash.tutorial.v1', '0') };
    });
    check(tag + ' a single tap skips the hint (reason tap, not saved, comes back next run)',
      tap.before === true && tap.after.active === false && tap.after.reason === 'tap' && tap.after.saved === false &&
      tap.layerGone && tap.again === true && tap.key === '0',
      { after: tap.after, again: tap.again, key: tap.key });
    check(tag + ' zero console errors (E)', errors.length === 0, errors);
    await ctx.close();
  }

  /* ---------- F: 8 s timeout hides + saves, play never stops ---------- */
  {
    const { ctx, page, errors } = await open(browser, w, h);
    const run = await page.evaluate(() => {
      const sc = window.__lddGame.scene.scenes[0];
      sc.startLevel(1);
      window.__step(2, true);
      const t0 = sc.timeLeft;
      window.__step(450, true); // 7.5 s
      const mid = { state: window.LDD.tutorial.state(), t: sc.timeLeft };
      window.__step(40, true);  // 8.17 s
      const done = { state: window.LDD.tutorial.state(), t: sc.timeLeft, mode: sc.mode, layer: !!sc._tutorialLayer, introT: sc.introT };
      sc.startLevel(1);
      window.__step(4, true);
      const again = window.LDD.tutorial.state();
      return { t0, mid, done, again };
    });
    check(tag + ' timeout: visible at 7.5 s, hidden at 8 s, saved, play ran on',
      run.mid.state.active === true && run.mid.state.remaining > 0.3 && run.mid.state.remaining < 0.7 &&
      run.done.state.active === false && run.done.state.reason === 'timeout' && run.done.state.saved === true &&
      run.done.state.key === '1' && run.done.layer === false && run.done.mode === 'play' && run.done.introT === 0 &&
      (run.t0 - run.done.t) > 7.8 && run.again.active === false,
      { midRemaining: run.mid.state.remaining, done: run.done.state, timeDelta: +(run.t0 - run.done.t).toFixed(2) });
    check(tag + ' zero console errors (F)', errors.length === 0, errors);
    await ctx.close();
  }
}

await browser.close();
fs.writeFileSync(`${OUT}/firstminute-result.json`, JSON.stringify(results, null, 2));
const passed = results.filter(r => r.pass).length;
console.log(`\n${passed}/${results.length} checks passed`);
console.log(results.every(r => r.pass) ? 'ALL PASS' : 'FAIL');
process.exit(results.every(r => r.pass) ? 0 : 1);
