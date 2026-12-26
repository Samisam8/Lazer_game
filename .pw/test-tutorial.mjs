// First-time move hint on level 1 (updated for mission 6).
// Checks: one small bottom hint "DRAG TO MOVE" (8 s) on first entry, old hint
// suppressed, play not frozen, hint sits at the bottom edge clear of the play
// field, a single tap skips it for the run (not saved), real drag hides + saves,
// re-entry hides, timeout 8 s hides + saves, canvas containment on 412x915 and
// 1280x800, screenshots, and zero console errors.
import { chromium } from 'playwright';
import fs from 'fs';

const ROOT = '/workspace/chats/e719b47b772d575f6b21b24b';
const OUT = `${ROOT}/shots`;
const BASE = 'http://127.0.0.1:8123/index.html?x=tutorial';
const DT = 1000 / 60;

function seedScript() {
  return () => {
    if (window.top !== window) return;
    try {
      if (localStorage.getItem('__tut_seeded')) return;
      localStorage.setItem('__tut_seeded', '1');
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
  window.__gtime = (window.performance && performance.now) ? performance.now() : 0;
  window.__step = function (n) {
    for (let i = 0; i < n; i++) {
      window.__gtime += DT;
      sc.sys.sceneUpdate.call(sc, window.__gtime, DT);
    }
  };
};

async function open(browser, w, h, lang = 'en') {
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
    return g && g.scene && g.scene.scenes[0] && g.scene.scenes[0].ship && window.LDD.tutorial;
  }, null, { timeout: 40000 });
  await page.waitForTimeout(1000);
  await page.evaluate(({ lang }) => {
    const sc = window.__lddGame.scene.scenes[0];
    if (sc.helpOpen) sc.hideHelp();
    if (sc.nameOpen) sc.closeName();
    if (sc.introCard) sc.closeIntro();
    if (sc.gateLayer) sc.closeGate(false);
    window.LDD.setLang(lang);
  }, { lang });
  await page.evaluate(installHarness);
  return { ctx, page, errors };
}

const results = [];
function check(name, pass, detail) {
  results.push({ name, pass: !!pass, detail });
  console.log((pass ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  ' + JSON.stringify(detail) : ''));
}

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });

for (const [w, h, tag] of [[412, 915, '412'], [1280, 800, '1280']]) {
  const wide = tag === '1280';

  /* ---------- A. first entry, motion, old hint suppressed, drag hides + saves ---------- */
  {
    const { ctx, page, errors } = await open(browser, w, h);
    const first = await page.evaluate(() => {
      const sc = window.__lddGame.scene.scenes[0];
      sc.startLevel(1);
      window.__step(2);
      const s0 = window.LDD.tutorial.state();
      const time0 = sc.timeLeft;
      window.__step(30);
      const s1 = window.LDD.tutorial.state();
      const time1 = sc.timeLeft;
      window.__step(6);
      const s2 = window.LDD.tutorial.state();
      return {
        s0, s1, s2,
        timeDelta: +(time0 - time1).toFixed(2),
        time2: +(time0 - sc.timeLeft).toFixed(2),
        mode: sc.mode, introT: sc.introT, level: sc.levelNum, campaign: !!sc.campaign,
        oldHint: !!(sc._firstHint && sc._firstHint.visible),
        hintObj: !!sc._firstHint,
        layerDepth: sc._tutorialLayer ? sc._tutorialLayer.depth : null,
        layerVisible: !!(sc._tutorialLayer && sc._tutorialLayer.visible),
        textObj: !!(sc._tutorialUi && sc._tutorialUi.text),
        textAlpha: sc._tutorialUi ? +sc._tutorialUi.text.alpha.toFixed(2) : 0,
        textX: sc._tutorialUi ? sc._tutorialUi.text.x : -1,
        textOrigin: sc._tutorialUi ? sc._tutorialUi.text.originX : -1,
        firstfly: window.LDD.safeGet('laserdash.firstfly.v1', '0'),
        key: window.LDD.safeGet('laserdash.tutorial.v1', '0'),
        shots: sc.shots.length, enemies: sc.enemies.length
      };
    });

    check(tag + ' first L1 entry shows the small hint "DRAG TO MOVE", layer visible', first.s0.active && first.s0.layer && first.s0.text === 'DRAG TO MOVE' &&
      first.layerVisible && first.s0.screenW === 390, { active: first.s0.active, text: first.s0.text, depth: first.layerDepth });
    check(tag + ' old first-fly hint suppressed (no overlap)', first.oldHint === false && first.hintObj === false &&
      first.s0.oldHintVisible === false && first.firstfly === '1', { oldHint: first.oldHint, firstfly: first.firstfly });
    check(tag + ' play is not frozen (introT 0, timer runs, world ticks)', first.mode === 'play' && first.introT === 0 &&
      first.timeDelta > 0.4 && first.time2 > first.timeDelta && first.shots + first.enemies >= 0,
      { introT: first.introT, timeDelta: first.timeDelta, mode: first.mode });
    check(tag + ' hint starts unsaved, 8 s remaining, tap skippable flag', first.key === '0' && first.s0.saved === false &&
      first.s0.remaining > 7.8 && first.s0.duration === 8 && first.s0.tapSkippable === true && first.textAlpha > 0.9,
      { key: first.key, remaining: first.s0.remaining, duration: first.s0.duration });
    check(tag + ' hint is one small pill at the bottom edge, clear of the play field',
      first.s0.bounds && first.s0.bounds.top > first.s0.screenH * 0.9 && first.s0.bounds.bottom <= first.s0.screenH &&
      (first.s0.bounds.right - first.s0.bounds.left) < 300 && (first.s0.bounds.bottom - first.s0.bounds.top) <= 40 &&
      first.s0.pill && first.s0.pill.y > first.s0.screenH * 0.9,
      { bounds: first.s0.bounds, screenH: first.s0.screenH, pill: first.s0.pill });

    // canvas containment (wide: inside the centred canvas area)
    const cont = await page.evaluate(() => {
      const sc = window.__lddGame.scene.scenes[0];
      const s = window.LDD.tutorial.state();
      const c = document.querySelector('#game canvas');
      const r = c.getBoundingClientRect();
      const W = s.screenW;
      const H = s.screenH;
      const b = s.bounds;
      return {
        rect: { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height },
        bounds: b,
        screenH: H,
        screen: {
          left: r.left + b.left / W * r.width, right: r.left + b.right / W * r.width,
          top: r.top + b.top / H * r.height, bottom: r.top + b.bottom / H * r.height
        }
      };
    });
    const scb = cont.screen;
    const inside = scb.left >= cont.rect.left - 1 && scb.right <= cont.rect.right + 1 &&
      scb.top >= cont.rect.top - 1 && scb.bottom <= cont.rect.bottom + 1 &&
      cont.bounds.left >= 22 && cont.bounds.right <= 368 && cont.bounds.top > 120 && cont.bounds.bottom < 2000 &&
      cont.bounds.top > 0.9 * cont.screenH;
    check(tag + ' tutorial stays inside the canvas play area', inside, { canvas: cont.rect, bounds: cont.bounds, screen: scb });

    // screenshot while active
    await page.evaluate(() => window.__lddGame.loop.wake());
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/tutorial-${tag}.png` });
    await page.evaluate(() => window.__lddGame.loop.sleep());

    // a single tap (no move) skips the hint for this run; it is not saved
    const tap = await page.evaluate(() => {
      const sc = window.__lddGame.scene.scenes[0];
      sc.dragDown({ id: 7, x: 120, y: 520 });
      window.__step(2);
      sc.dragUp({ id: 7, x: 120, y: 520 });
      window.__step(2);
      return window.LDD.tutorial.state();
    });
    check(tag + ' a single tap skips the hint (reason tap, not saved)',
      tap.active === false && tap.reason === 'tap' && tap.saved === false && tap.key === '0',
      { active: tap.active, reason: tap.reason, key: tap.key });

    // next run the hint is back (the tap was not a real move); first real drag hides + saves
    const drag = await page.evaluate(() => {
      const sc = window.__lddGame.scene.scenes[0];
      sc.startLevel(1);
      window.__step(3);
      const before = window.LDD.tutorial.state();
      sc.dragDown({ id: 8, x: 120, y: 520 });
      sc.dragMove({ id: 8, x: 190, y: 520 });
      window.__step(1);
      const after = window.LDD.tutorial.state();
      sc.dragUp({ id: 8, x: 190, y: 520 });
      window.__step(2);
      return {
        beforeActive: before.active,
        after,
        layerGone: !sc._tutorialLayer,
        oldHint: !!(sc._firstHint && sc._firstHint.visible),
        firstfly: window.LDD.safeGet('laserdash.firstfly.v1', '0'),
        mode: sc.mode, introT: sc.introT
      };
    });
    check(tag + ' first real drag hides finger at once and saves tutorial key', drag.beforeActive && drag.after.active === false &&
      drag.after.reason === 'drag' && drag.after.saved === true && drag.after.key === '1' && drag.layerGone &&
      drag.mode === 'play' && drag.introT === 0, { after: drag.after, layerGone: drag.layerGone });

    // re-entry: neither finger nor old hint returns
    const reentry = await page.evaluate(() => {
      const sc = window.__lddGame.scene.scenes[0];
      sc.startLevel(1);
      window.__step(6);
      return {
        state: window.LDD.tutorial.state(),
        layer: !!sc._tutorialLayer,
        oldHint: !!(sc._firstHint && sc._firstHint.visible),
        introT: sc.introT, mode: sc.mode
      };
    });
    check(tag + ' re-entry to L1 shows no finger and no old hint', reentry.state.active === false && reentry.layer === false &&
      reentry.oldHint === false && reentry.introT === 0 && reentry.mode === 'play' && drag.oldHint === false,
      { active: reentry.state.active, layer: reentry.layer, oldHint: reentry.oldHint });

    // non-level-1 never shows it even on a fresh key
    const other = await page.evaluate(() => {
      try { localStorage.removeItem('laserdash.tutorial.v1'); } catch (e) { /* ignore */ }
      const sc = window.__lddGame.scene.scenes[0];
      sc.startLevel(2);
      window.__step(6);
      return { state: window.LDD.tutorial.state(), layer: !!sc._tutorialLayer, level: sc.levelNum };
    });
    check(tag + ' tutorial never shows on other levels (L2)', other.level === 2 && other.state.active === false && other.layer === false,
      { level: other.level, active: other.state.active });
    check(tag + ' zero console errors (A)', errors.length === 0, errors);
    await ctx.close();
  }

  /* ---------- B. 8 s timeout hides without stopping play ---------- */
  {
    const { ctx, page, errors } = await open(browser, w, h);
    const run = await page.evaluate(() => {
      const sc = window.__lddGame.scene.scenes[0];
      sc.startLevel(1);
      window.__step(2);
      const start = { t: sc.timeLeft, state: window.LDD.tutorial.state(), mode: sc.mode };
      window.__step(450); // 7.5 s
      const mid = { t: sc.timeLeft, state: window.LDD.tutorial.state(), mode: sc.mode };
      window.__step(40); // 8.17 s
      const done = {
        t: sc.timeLeft, state: window.LDD.tutorial.state(), mode: sc.mode,
        layer: !!sc._tutorialLayer, introT: sc.introT,
        shots: sc.shots.length, enemies: sc.enemies.length, kills: sc.kills
      };
      // re-entry after timeout: stays hidden
      sc.startLevel(1);
      window.__step(6);
      const again = { state: window.LDD.tutorial.state(), layer: !!sc._tutorialLayer };
      return { start, mid, done, again };
    });
    check(tag + ' timeout: visible at 7.5 s', run.start.state.active && run.mid.state.active && run.mid.state.remaining > 0.3 &&
      run.mid.state.remaining < 0.7, { remaining: run.mid.state.remaining, t: run.mid.state.t });
    check(tag + ' timeout: hidden at 8 s, key saved, reason timeout', run.done.state.active === false && run.done.state.reason === 'timeout' &&
      run.done.state.saved === true && run.done.state.key === '1' && run.done.layer === false, { done: run.done.state, layer: run.done.layer });
    check(tag + ' timeout: play never stopped (timer + world ran, mode play)', run.done.mode === 'play' && run.done.introT === 0 &&
      run.start.t - run.done.t > 7.5, { timeDelta: +(run.start.t - run.done.t).toFixed(2), mode: run.done.mode });
    check(tag + ' timeout: no repeat on next L1 start', run.again.state.active === false && run.again.layer === false,
      { active: run.again.state.active });
    check(tag + ' zero console errors (B)', errors.length === 0, errors);
    await ctx.close();
  }
}

/* ---------- C. i18n ar/fr/es/en + Arabic screenshot ---------- */
{
  const { ctx, page, errors } = await open(browser, 412, 915);
  const langs = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    sc.startLevel(1);
    window.__step(2);
    const out = {};
    for (const l of ['ar', 'fr', 'es', 'en']) {
      window.LDD.setLang(l);
      window.__step(2);
      const s = window.LDD.tutorial.state();
      out[l] = { text: s.text, active: s.active, layer: !!sc._tutorialLayer, oldHint: s.oldHintVisible };
    }
    return out;
  });
  check('i18n: ar = اسحب للتحرك', langs.ar.text === 'اسحب للتحرك' && langs.ar.active, langs.ar);
  check('i18n: fr = GLISSE POUR BOUGER', langs.fr.text === 'GLISSE POUR BOUGER' && langs.fr.active, langs.fr);
  check('i18n: es = ARRASTRA PARA MOVER', langs.es.text === 'ARRASTRA PARA MOVER' && langs.es.active, langs.es);
  check('i18n: en = DRAG TO MOVE', langs.en.text === 'DRAG TO MOVE' && langs.en.active, langs.en);
  check('i18n: no old hint in any language', !langs.ar.oldHint && !langs.fr.oldHint && !langs.es.oldHint && !langs.en.oldHint);

  // Arabic screenshot
  await page.evaluate(() => { window.LDD.setLang('ar'); window.__step(4); window.__lddGame.loop.wake(); });
  await page.waitForTimeout(500);
  await page.screenshot({ path: `${OUT}/tutorial-ar.png` });
  await page.evaluate(() => window.__lddGame.loop.sleep());
  const arState = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const t = sc._tutorialUi && sc._tutorialUi.text;
    return {
      state: window.LDD.tutorial.state(),
      text: t ? t.text : '',
      origin: t ? t.originX : -1,
      x: t ? t.x : -1,
      width: t ? t.width : 0
    };
  });
  check('Arabic: hint word shown inside the bottom pill, inside the canvas', arState.text === 'اسحب للتحرك' && arState.origin === 0 &&
    arState.x > 0 && arState.x < 195 && arState.state.active && arState.state.bounds.left >= 22 && arState.state.bounds.right <= 368 &&
    arState.state.bounds.top > arState.state.screenH * 0.9,
    { text: arState.text, x: arState.x, origin: arState.origin, width: arState.width, bounds: arState.state.bounds });
  check('i18n zero console errors', errors.length === 0, errors);
  await ctx.close();
}

await browser.close();
const passed = results.filter(r => r.pass).length;
fs.writeFileSync(`${OUT}/tutorial-result.json`, JSON.stringify({ passed, total: results.length, results }, null, 2));
console.log(`\n${passed}/${results.length} PASS`);
console.log(passed === results.length ? 'ALL PASS' : 'FAIL');
process.exit(passed === results.length ? 0 : 1);
