import { chromium } from 'playwright';
import fs from 'fs';

const BASE = 'http://127.0.0.1:8123/index.html?x=access';
const OUT = '/workspace/chats/e719b47b772d575f6b21b24b/shots';
const SHARE_URL = 'https://samisam8.github.io/Lazer_game/';
const STAGE_TPL = 'I reached stage {n} in Laser Dodge & Dash with {score} points! Can you beat me?';
const WAVE_TPL = 'I reached wave {n} in Laser Dodge & Dash with {score} points! Can you beat me?';

function initScript(opt) {
  return (opt) => {
    if (window.top !== window) return;
    try {
      if (!localStorage.getItem('__access_seeded') && !opt.keepSeed) {
        localStorage.setItem('__access_seeded', '1');
        localStorage.setItem('laserdash.coins.v1', '0');
        localStorage.setItem('laserdash.skins.v1', JSON.stringify({ owned: { v1a: true }, equipped: 'v1a' }));
        localStorage.setItem('laserdash.upgrades.v1', JSON.stringify({ fire: 0, shield: 0, magnet: 0, speed: 0 }));
        localStorage.setItem('laserdash.levels.v1', JSON.stringify({ unlocked: 120, stars: {}, best: {} }));
        localStorage.setItem('laserdash.lang.v1', opt.lang || 'en');
        localStorage.setItem('laserdash.help.v1', '1');
        localStorage.setItem('laserdash.ouch.v1', '1');
        localStorage.setItem('laserdash.tutorial.v1', '1');
        localStorage.setItem('laserdash.firstfly.v1', '1');
      }
      if (opt.flash !== undefined && !opt.noFlashWrite) localStorage.setItem('laserdash.flash.v1', opt.flash);
      if (opt.share === 'stub') {
        window.__shared = null;
        const sh = function (d) {
          const f = d && d.files && d.files[0];
          window.__shared = { title: d.title, text: d.text, url: d.url, hasFiles: !!(d && d.files && d.files.length), fileName: f ? f.name : '', fileType: f ? f.type : '', fileSize: f ? f.size : 0 };
          return Promise.resolve();
        };
        try { Object.defineProperty(navigator, 'share', { value: sh, configurable: true, writable: true }); } catch (e) { navigator.share = sh; }
        try { Object.defineProperty(navigator, 'canShare', { value: function (d) { return !!(d && d.files && d.files.length); }, configurable: true, writable: true }); } catch (e) { /* ignore */ }
      } else if (opt.share === 'none') {
        window.__copied = [];
        window.__dl = [];
        try { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true, writable: true }); } catch (e) { try { navigator.share = undefined; } catch (e2) {} }
        try { Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true, writable: true }); } catch (e) { /* ignore */ }
        try {
          const c = HTMLAnchorElement.prototype.click;
          HTMLAnchorElement.prototype.click = function () {
            if (this.hasAttribute('download')) window.__dl.push({ name: this.download, href: String(this.href).slice(0, 5) });
            return c.apply(this, arguments);
          };
        } catch (e) { /* ignore */ }
        try {
          Object.defineProperty(navigator, 'clipboard', {
            value: { writeText: function (t) { window.__copied.push(t); return Promise.resolve(); } },
            configurable: true
          });
        } catch (e) {}
      }
    } catch (e) { /* ignore */ }
  };
}

const installHarness = () => {
  const DT = 1000 / 60;
  const g = window.__lddGame;
  const sc = g.scene.scenes[0];
  g.loop.sleep();
  window.__gtime = performance.now();
  window.__step = function (n, noBot) {
    for (let i = 0; i < n; i++) {
      if (!noBot) window.__botTick();
      window.__gtime += DT;
      sc.sys.sceneUpdate.call(sc, window.__gtime, DT);
    }
  };
  window.__botTick = function () {
    if (sc.mode !== 'play' || sc.introT > 0 || sc.levelDone) return;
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
      if (!first && t.y > sc.ship.y - 120 && Math.abs(t.x - sc.ship.x) < 70) {
        target = t.x > sc.ship.x ? t.x - 120 : t.x + 120;
      }
    } else if (sc.orbs && sc.orbs.length) {
      let o = sc.orbs[0];
      for (const q of sc.orbs) if (q.y > o.y) o = q;
      target = o.x;
    }
    target = Math.max(road.x + 24, Math.min(road.right - 24, target));
    sc.ship.x += Math.max(-11, Math.min(11, target - sc.ship.x));
  };
};

async function open(browser, w, h, opt = {}) {
  const ctxOpt = { viewport: { width: w, height: h }, hasTouch: w < 600, isMobile: w < 600, locale: 'en-US' };
  if (opt.reducedMotion) ctxOpt.reducedMotion = opt.reducedMotion;
  const ctx = await browser.newContext(ctxOpt);
  const page = await ctx.newPage();
  await page.route('**/playgama-bridge.js*', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: '/* off in tests */' }));
  const errors = [];
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('Cross-Origin-Opener-Policy')) errors.push(m.text()); });
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
  await page.addInitScript(initScript(opt), opt);
  await page.goto(BASE + '&t=' + Date.now(), { waitUntil: 'load' });
  await page.waitForFunction(() => {
    const g = window.__lddGame;
    return g && g.scene && g.scene.scenes[0] && g.scene.scenes[0].ship && g.scene.scenes[0].scoreText &&
      window.LDD.feel && window.LDD.a11y && window.LDD.share && window.LDD.reduceFlashOn;
  }, null, { timeout: 40000 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('boot')).pointerEvents === 'none', null, { timeout: 15000 });
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    if (sc.helpOpen) sc.hideHelp();
    if (sc.nameOpen) sc.closeName();
    if (sc.introCard) sc.closeIntro();
    if (sc.gateLayer) sc.closeGate(false);
  });
  // Mission 7: galaxy art loads per galaxy and this harness sleeps the game
  // loop, so bring galaxy 1 (DREAD, the boss this test fights) in first.
  await page.evaluate(() => { if (window.LDD && window.LDD.art) window.LDD.art.ensure(1); });
  await page.waitForFunction(() => {
    const sc = window.__lddGame.scene.scenes[0];
    return sc.textures.exists('bgGalaxy1') && sc.textures.exists('bgSpace') &&
      (sc.textures.exists('sp_boss_dread') || sc.textures.exists('sp_boss_dread_clean'));
  }, null, { timeout: 15000 });
  await page.evaluate(installHarness);
  return { ctx, page, errors };
}

async function shot(page, name) {
  await page.evaluate(() => window.__lddGame.loop.wake());
  await page.waitForTimeout(420);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  await page.evaluate(() => window.__lddGame.loop.sleep());
}

async function pressEndButton(page, en) {
  return page.evaluate((lab) => {
    const sc = window.__lddGame.scene.scenes[0];
    const idx = sc._runEnd.buttons.findIndex(b => b.t._en === lab);
    const b = sc._runEnd.buttons[idx];
    if (b) sc.clickButtons({ x: b.x, y: b.y + (sc.uiOff || 0) }, sc.uiOff || 0);
    return idx;
  }, en);
}

async function startWin(page, level = 1) {
  await page.evaluate((lv) => {
    const sc = window.__lddGame.scene.scenes[0];
    sc.startLevel(lv);
    sc.introT = 0;
    if (sc.introLayer) sc.introLayer.setVisible(false);
    window.__step(5, true);
    sc.kills = sc.killTarget;
    window.__step(4, true);
  }, level);
  await page.waitForTimeout(350);
  await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    if (sc.cardPickerOpen) sc.hideCardPicker();
    window.__step(24, true);
  });
}

async function forceLoss(page) {
  await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    sc.introT = 0;
    if (sc.introLayer) sc.introLayer.setVisible(false);
    let guard = 0;
    while (sc.mode === 'play' && guard++ < 20) {
      sc.invulnMs = 0;
      sc.damagePlayer(window.LDD.HIT_DMG, sc.ship.x, sc.ship.y);
    }
  });
  await page.waitForFunction(() => window.LDD.feel.endState().visible, null, { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__step(24, true));
}

const results = [];
function check(name, ok, info) {
  results.push({ name, ok: !!ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : '  ' + JSON.stringify(info === undefined ? null : info)));
}

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });

/* ============================ A. SETTINGS + SAVE ============================ */
{
  const { ctx, page, errors } = await open(browser, 412, 915, { share: 'none', noFlashWrite: true });
  const before = await page.evaluate(() => {
    const s = window.__lddGame.scene.scenes[0];
    s.openSettings();
    const labels = [];
    const walk = (o) => { if (!o) return; if (o.list) o.list.forEach(walk); if (o._en) labels.push(o._en); };
    walk(s.settingsLayer);
    s.paintSettings();
    return {
      hasRow: labels.indexOf('REDUCE FLASHING') >= 0,
      labels: labels,
      btnSec: s.menuFlashBtn && s.menuFlashBtn.t._en,
      btnText: s.menuFlashBtn && s.menuFlashBtn.t.text,
      on: window.LDD.reduceFlashOn(),
      key: localStorage.getItem('laserdash.flash.v1'),
      visible: s.settingsLayer.visible,
      perfBtnY: s.menuPerfBtn && s.menuPerfBtn.cy,
      flashBtnY: s.menuFlashBtn && s.menuFlashBtn.cy,
      closeY: s.settingsCloseBtn && s.settingsCloseBtn.cy
    };
  });
  check('A1 settings: REDUCE FLASHING row next to PERFORMANCE, OFF on a fresh desktop profile',
    before.hasRow && before.btnText === 'OFF' && before.btnSec === 'OFF' && before.on === false &&
    before.visible && before.flashBtnY > before.perfBtnY, before);
  await shot(page, 'access-settings-412');

  const on = await page.evaluate(() => {
    const s = window.__lddGame.scene.scenes[0];
    const b = s.menuFlashBtn;
    s.clickButtons({ x: b.cx, y: b.cy }, 0);
    return { btn: b.t._en, text: b.t.text, on: window.LDD.reduceFlashOn(), key: localStorage.getItem('laserdash.flash.v1') };
  });
  check('A2 settings: tap switches ON and saves laserdash.flash.v1=1', on.btn === 'ON' && on.text === 'ON' && on.on === true && on.key === '1', on);

  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => {
    const g = window.__lddGame;
    return g && g.scene && g.scene.scenes[0] && g.scene.scenes[0].ship && window.LDD.a11y;
  }, null, { timeout: 40000 });
  await page.waitForFunction(() => getComputedStyle(document.getElementById('boot')).pointerEvents === 'none', null, { timeout: 15000 });
  await page.waitForTimeout(400);
  const afterReload = await page.evaluate(() => {
    const s = window.__lddGame.scene.scenes[0];
    if (s.helpOpen) s.hideHelp();
    if (s.introCard) s.closeIntro();
    s.openSettings();
    return { text: s.menuFlashBtn.t.text, sec: s.menuFlashBtn.t._en, on: window.LDD.reduceFlashOn(), key: localStorage.getItem('laserdash.flash.v1'), st: window.LDD.a11y.state().reduce };
  });
  check('A3 settings: ON survives a reload', afterReload.on === true && afterReload.key === '1' && afterReload.text === 'ON' && afterReload.sec === 'ON' && afterReload.st === true, afterReload);

  await page.evaluate(installHarness);
  const off = await page.evaluate(() => {
    const s = window.__lddGame.scene.scenes[0];
    const b = s.menuFlashBtn;
    s.clickButtons({ x: b.cx, y: b.cy }, 0);
    const r = { btn: b.t._en, text: b.t.text, on: window.LDD.reduceFlashOn(), key: localStorage.getItem('laserdash.flash.v1') };
    s.closeSettings();
    return r;
  });
  check('A4 settings: tap again switches OFF and saves 0', off.btn === 'OFF' && off.text === 'OFF' && off.on === false && off.key === '0', off);

  const i18n = await page.evaluate(() => {
    const s = window.__lddGame.scene.scenes[0];
    const out = {};
    for (const l of ['ar', 'fr', 'es']) {
      window.LDD.setLang(l);
      s.paintSettings();
      out[l] = { row: window.LDD.t('REDUCE FLASHING'), share: window.LDD.t('SHARE SCORE'), copied: window.LDD.t('COPIED ✓') };
    }
    window.LDD.setLang('en');
    return out;
  });
  check('A5 i18n: REDUCE FLASHING / SHARE SCORE / COPIED in ar, fr, es',
    i18n.ar.row === 'تقليل الوميض' && i18n.ar.share === 'شارك نتيجتك' && i18n.ar.copied === 'تنسخ ✓' &&
    i18n.fr.row === 'RÉDUIRE LES FLASHES' && i18n.fr.share === 'PARTAGER LE SCORE' && i18n.fr.copied === 'COPIÉ ✓' &&
    i18n.es.row === 'REDUCIR DESTELLOS' && i18n.es.share === 'COMPARTIR PUNTUACIÓN' && i18n.es.copied === 'COPIADO ✓', i18n);
  check('A6 zero console errors (settings page)', errors.length === 0, errors);
  await ctx.close();
}

/* ============================ A7. prefers-reduced-motion ============================ */
{
  const { ctx, page, errors } = await open(browser, 412, 915, { reducedMotion: 'reduce', share: 'none', noFlashWrite: true });
  const st = await page.evaluate(() => ({ on: window.LDD.reduceFlashOn(), pref: window.LDD.a11y.state().prefReduce, st: window.LDD.a11y.state().reduce }));
  check('A7 fresh profile follows prefers-reduced-motion: reduce', st.on === true && st.pref === true && st.st === true, st);
  check('A7b zero console errors (reduced-motion page)', errors.length === 0, errors);
  await ctx.close();
}

/* ============================ B. REDUCE FLASHING ON ============================ */
{
  const { ctx, page, errors } = await open(browser, 412, 915, { flash: '1', share: 'none' });
  const onState = await page.evaluate(() => window.LDD.a11y.state());
  check('B1 reduce ON: active, stored 1, high-Hz pulse list hidden', onState.reduce === true && onState.stored === '1' && onState.highHz.length === 0, onState);
  const hzList = await page.evaluate(() => window.LDD.a11y.highHzSources.map(h => h.source + ':' + h.hz));
  check('B2 the two >3 Hz pulses are known and removed when ON (boss warning 3.34 Hz, boss name 4.46 Hz)',
    hzList.includes('bossWarningBand:3.34') && hzList.includes('bossName:4.46'), hzList);

  // camera flash -> calm wash, no hard white flash
  const soft = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const before = window.LDD.a11y.state().stats.soft;
    sc.cameras.main.flash(150, 255, 255, 255);
    window.__step(1, true);
    const st = window.LDD.a11y.state();
    return { before, st, layerOn: !!(sc._softGlowLayer && sc._softGlowLayer.__on), depth: sc._softGlowLayer && sc._softGlowLayer.depth };
  });
  check('B3 reduce ON: camera flash is replaced by a soft fade (flashEffect not running, alpha <= 9%)',
    soft.st.camFlashRunning === false && soft.st.softActive === true && soft.st.softAlpha > 0 && soft.st.softAlpha <= 0.09 &&
    soft.st.lastFlash && soft.st.lastFlash.soft === true && soft.st.stats.soft === soft.before + 1 && soft.layerOn && soft.depth < 40, soft);
  // after ~0.7s of frames the wash is gone (fades once)
  const faded = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    window.__step(48, true);
    return { st: window.LDD.a11y.state(), layerOn: !!(sc._softGlowLayer && sc._softGlowLayer.__on) };
  });
  check('B4 reduce ON: soft wash fades out once and clears', faded.st.softActive === false && faded.st.softAlpha === 0 && faded.layerOn === false && faded.st.camFlashRunning === false, faded);

  // second, coloured flash (explosion-style) -> still soft only
  const soft2 = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const b = window.LDD.a11y.state().stats.soft;
    sc.cameras.main.flash(160, 255, 120, 30);
    window.__step(4, true);
    return { st: window.LDD.a11y.state(), b };
  });
  check('B5 reduce ON: a coloured flash (explosion) is also soft, never a camera flash',
    soft2.st.stats.soft === soft2.b + 1 && soft2.st.stats.normal === 0 && soft2.st.camFlashRunning === false && soft2.st.softActive === true, soft2);

  // shake is cut down
  const shakeOn = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const cam = sc.cameras.main;
    const b = window.LDD.a11y.state().stats.shakeScaled;
    if (cam.shakeEffect && cam.shakeEffect.reset) cam.shakeEffect.reset();
    window.LDD.shake(sc, 300, 0.016);
    return { scaled: window.LDD.a11y.state().stats.shakeScaled - b, dur: cam.shakeEffect ? cam.shakeEffect.duration : -1, inten: cam.shakeEffect ? (cam.shakeEffect.intensity ? cam.shakeEffect.intensity.x : -1) : -1 };
  });
  check('B6 reduce ON: shake scaled to half the time and ~18% of the strength',
    shakeOn.scaled === 1 && Math.abs(shakeOn.dur - 150) < 1 && Math.abs(shakeOn.inten - 0.016 * 0.18) < 0.0005, shakeOn);

  // boss intro (level 10 = DREAD? pick any boss level): deterministic frames
  const intro = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    window.LDD.setLang('en');
    sc.startLevel(10);
    window.__step(2, true);
    const pulses = [];
    const camRun = [];
    const tvals = [];
    for (let i = 0; i < 9; i++) {
      window.__step(6, true);
      const bi = window.LDD.bossIntro.state();
      if (bi.active) { pulses.push(bi.pulse); tvals.push(bi.t); camRun.push(window.LDD.a11y.state().camFlashRunning); }
    }
    const mid = window.LDD.bossIntro.state();
    const st = window.LDD.a11y.state();
    // step through the name phase and to the end of the intro
    let guard = 0;
    let sawName = false, camDuringName = false, softAtName = st.stats.soft;
    while (guard++ < 400 && window.LDD.bossIntro.state().active) {
      window.__step(1, true);
      const b2 = window.LDD.bossIntro.state();
      if (b2.phase === 'name' || b2.named) {
        if (!sawName) { sawName = true; softAtName = window.LDD.a11y.state().stats.soft; }
        if (window.LDD.a11y.state().camFlashRunning) camDuringName = true;
      }
    }
    window.__step(2, true);
    return { pulses, tvals, camRun, mid, end: window.LDD.bossIntro.state(), st: window.LDD.a11y.state(), sawName, camDuringName, softAtName, boss: !!sc.boss, bossHp: sc.boss ? sc.boss.hp : 0, mode: sc.mode, level: sc.levelNum };
  });
  const pulseSet = new Set(intro.pulses);
  check('B7 boss intro with reduce ON: warning band/name/border pulse is flat (pulse always 0.5, calm true)',
    intro.pulses.length >= 4 && pulseSet.size === 1 && intro.pulses[0] === 0.5 && intro.mid.calm === true, intro);
  check('B8 boss intro with reduce ON: no camera flash runs during warning or name (soft washes only)',
    intro.camRun.every(v => v === false) && intro.camDuringName === false && intro.st.camFlashRunning === false && intro.softAtName >= 2 && intro.st.stats.normal === 0,
    { camRun: intro.camRun, camDuringName: intro.camDuringName, softAtName: intro.softAtName, st: intro.st.stats });
  check('B9 boss intro still reaches the boss fight (state, boss present)', intro.boss === true && intro.bossHp > 0 && intro.mode === 'play' && intro.level === 10, intro);

  // aura steady during the boss fight + boss picture does not flicker
  const aura = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    window.__step(30, true);
    const mode = window.LDD.a11y.state().auraMode;
    const alphas = [];
    for (let i = 0; i < 8; i++) { window.__step(7, true); alphas.push(sc.bossArt ? +sc.bossArt.alpha.toFixed(3) : -1); }
    return { mode, alphas, au: sc.bossArt ? !!sc.bossArt.__au : false };
  });
  check('B10 boss fight with reduce ON: steady frame aura, boss picture alpha constant 1 (no flicker)',
    aura.mode === 'steady' && aura.alphas.every(a => a === 1) && aura.au === false, aura);

  // gameplay keeps going: bot steps, score and runTime advance, enemies still flash/take hits
  const play = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const rt0 = sc.runTime, hp0 = sc.boss ? sc.boss.hp : 0;
    window.__step(120, false);
    const mid = { rt: sc.runTime, score: sc.score, mode: sc.mode, kills: sc.kills, hp: sc.boss ? sc.boss.hp : 0, enemiesSeen: (sc._enemiesSeen || 0) };
    window.__step(240, false);
    return { rt0, hp0, mid, end: { rt: sc.runTime, score: sc.score, mode: sc.mode, kills: sc.kills, hp: sc.boss ? sc.boss.hp : 0, soft: window.LDD.a11y.state().stats.soft, normal: window.LDD.a11y.state().stats.normal } };
  });
  check('B11 gameplay unchanged with reduce ON: time, hits and score advance, boss takes damage, no normal flashes',
    play.end.rt > play.rt0 + 5 && play.end.kills > 0 && play.end.score > 0 && play.end.hp < play.hp0 && play.end.normal === 0, play);

  await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    sc.startLevel(10);
    window.__step(2, true);
    window.__step(24, true);
  });
  await shot(page, 'access-boss-intro-reduced-412');
  check('B12 zero console errors (reduce ON page)', errors.length === 0, errors);
  await ctx.close();
}

/* ============================ C. REDUCE FLASHING OFF ============================ */
{
  const { ctx, page, errors } = await open(browser, 412, 915, { flash: '0', share: 'none' });
  const normalFlash = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const b = window.LDD.a11y.state().stats.normal;
    sc.cameras.main.flash(150, 255, 255, 255);
    const st = window.LDD.a11y.state();
    return { b, st, soft: !!sc._softGlowLayer && !!sc._softGlowLayer.__on };
  });
  check('C1 reduce OFF: camera flash is the normal hard flash (flashEffect running, no soft wash)',
    normalFlash.st.reduce === false && normalFlash.st.camFlashRunning === true && normalFlash.st.stats.normal === normalFlash.b + 1 &&
    normalFlash.st.softActive === false && normalFlash.soft === false && normalFlash.st.lastFlash.soft === false, normalFlash);
  const hzOff = await page.evaluate(() => window.LDD.a11y.state().highHz.map(h => h.source + ':' + h.hz));
  check('C2 reduce OFF: highHz lists the 3.34 Hz and 4.46 Hz pulses', hzOff.length === 2 && hzOff.includes('bossWarningBand:3.34') && hzOff.includes('bossName:4.46'), hzOff);

  const shakeOff = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const cam = sc.cameras.main;
    if (cam.flashEffect && cam.flashEffect.reset) cam.flashEffect.reset();
    if (cam.shakeEffect && cam.shakeEffect.reset) cam.shakeEffect.reset();
    const b = window.LDD.a11y.state().stats.shakeScaled;
    window.LDD.shake(sc, 300, 0.016);
    return { scaled: window.LDD.a11y.state().stats.shakeScaled - b, dur: cam.shakeEffect ? cam.shakeEffect.duration : -1, inten: cam.shakeEffect ? (cam.shakeEffect.intensity ? cam.shakeEffect.intensity.x : -1) : -1 };
  });
  check('C3 reduce OFF: shake is full strength (300 ms, 0.016)', shakeOff.scaled === 0 && Math.abs(shakeOff.dur - 300) < 1 && Math.abs(shakeOff.inten - 0.016) < 0.0005, shakeOff);

  const introOff = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    sc.startLevel(10);
    window.__step(2, true);
    const pulses = [], camRun = [];
    for (let i = 0; i < 9; i++) {
      window.__step(6, true);
      const bi = window.LDD.bossIntro.state();
      if (bi.active) { pulses.push(bi.pulse); camRun.push(window.LDD.a11y.state().camFlashRunning); }
    }
    return { pulses, camRun, calm: window.LDD.bossIntro.state().calm, st: window.LDD.a11y.state() };
  });
  const uniq = new Set(introOff.pulses.map(p => p.toFixed(2)));
  check('C4 boss intro with reduce OFF: warning pulse keeps pulsing (not calm) and camera flash still fires',
    introOff.pulses.length >= 4 && uniq.size >= 3 && introOff.calm === false && introOff.camRun.some(v => v === true) && introOff.st.stats.normal >= 1, introOff);
  const auraOff = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    let guard = 0;
    while (guard++ < 400 && window.LDD.bossIntro.state().active) window.__step(1, true);
    if (sc.cameras && sc.cameras.main && sc.cameras.main.flashEffect && sc.cameras.main.flashEffect.reset) sc.cameras.main.flashEffect.reset();
    window.__step(20, true);
    const mode = window.LDD.a11y.state().auraMode;
    const alphas = [];
    for (let i = 0; i < 8; i++) { window.__step(3, true); alphas.push(sc.bossArt ? +sc.bossArt.alpha.toFixed(3) : -1); }
    return { mode, alphas, uniq: new Set(alphas).size };
  });
  check('C5 boss fight with reduce OFF: pulsing aura and flickering boss picture as before',
    auraOff.mode === 'pulse' && auraOff.uniq >= 2, auraOff);
  check('C6 zero console errors (reduce OFF page)', errors.length === 0, errors);
  await ctx.close();
}

/* ============================ D. SHARE — Web Share present (412) ============================ */
{
  const { ctx, page, errors } = await open(browser, 412, 915, { share: 'stub', noFlashWrite: true });
  await startWin(page, 1);
  const win = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    return {
      es: window.LDD.feel.endState(),
      shareBtn: (() => { const b = sc._runEnd.buttons[4]; return b ? { en: b.t._en, text: b.t.text, visible: b.visible, icon: !!sc._runEnd.shareIconOn, x: b.x, y: b.y, w: b.w, h: b.h } : null; })(),
      others: sc._runEnd.buttons.slice(0, 4).map(b => ({ en: b.t._en, text: b.t.text, visible: b.visible })),
      score: sc.score, level: sc.levelNum
    };
  });
  check('D1 win card: SHARE button visible with icon, NEXT/RETRY/MENU kept',
    win.shareBtn && win.shareBtn.text === 'SHARE' && win.shareBtn.visible && win.shareBtn.icon &&
    win.shareBtn.w >= 280 && win.shareBtn.h >= 36 &&
    win.others.some(b => b.en === 'NEXT' && b.visible) && win.others.some(b => b.en === 'RETRY' && b.visible) && win.others.some(b => b.en === 'MENU' && b.visible), win);
  await shot(page, 'access-share-win-412');

  await pressEndButton(page, 'SHARE');
  await page.waitForTimeout(150);
  const shared = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    return {
      shared: window.__shared, last: window.LDD.share.last(), copied: window.__copied || [], key: window.LDD.safeGet('laserdash.shared.v1', null),
      card: (window.LDD.share.last() || {}).card ? { w: window.LDD.share.last().card.w, h: window.LDD.share.last().card.h, bytes: window.LDD.share.last().card.bytes } : null,
      label: sc._runEnd.buttons[4].t.text, en: sc._runEnd.buttons[4].t._en, score: window.LDD.fmt(sc.score), es: window.LDD.feel.endState().share
    };
  });
  const expWinText = STAGE_TPL.replace('{n}', '1').replace('{score}', shared.score);
  check('D2 Web Share: navigator.share called with the 1080 PNG file, title and short text',
    shared.shared && shared.shared.title === 'Laser Dodge & Dash' && shared.shared.text === expWinText &&
    shared.shared.hasFiles === true && shared.shared.fileName === 'lazer-dodge-card.png' && shared.shared.fileType === 'image/png' &&
    shared.shared.fileSize > 20000 && shared.card && shared.card.w === 1080 && shared.card.h === 1080 && shared.card.bytes === shared.shared.fileSize &&
    shared.last.mode === 'share' && shared.last.shared === true && shared.last.fileShared === true && shared.last.copied === false &&
    shared.last.payload.url === SHARE_URL && shared.copied.length === 0 && shared.label === 'CARD SHARED ×1' && shared.en === 'CARD SHARED ×1' &&
    shared.es.last.mode === 'share' && shared.key === '1',
    { shared, expWinText });

  // press NEXT then force a loss -> share button on the loss card
  await pressEndButton(page, 'NEXT');
  await forceLoss(page);
  const loss = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    return {
      es: window.LDD.feel.endState(),
      shareBtn: (() => { const b = sc._runEnd.buttons[4]; return b ? { en: b.t._en, text: b.t.text, visible: b.visible, icon: !!sc._runEnd.shareIconOn, w: b.w, h: b.h } : null; })(),
      others: sc._runEnd.buttons.slice(0, 4).map(b => ({ en: b.t._en, text: b.t.text, visible: b.visible })),
      score: sc.score, level: sc.levelNum, mode: sc.mode
    };
  });
  check('D3 loss card: SHARE visible with icon next to RETRY/MENU (NEXT hidden)',
    loss.es.title === 'SHIP DOWN' && loss.shareBtn && loss.shareBtn.text === 'SHARE' && loss.shareBtn.visible && loss.shareBtn.icon &&
    loss.shareBtn.w >= 280 && loss.others.some(b => b.en === 'RETRY' && b.visible) && loss.others.some(b => b.en === 'MENU' && b.visible) &&
    !loss.others.some(b => b.en === 'NEXT' && b.visible), loss);
  await shot(page, 'access-share-loss-412');

  await pressEndButton(page, 'SHARE');
  await page.waitForTimeout(150);
  const lossShared = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    return { shared: window.__shared, last: window.LDD.share.last(), score: window.LDD.fmt(sc.score), level: sc.levelNum };
  });
  const expLossText = STAGE_TPL.replace('{n}', String(loss.level)).replace('{score}', lossShared.score);
  check('D4 loss card share: shares the PNG file with the level reached and the score',
    lossShared.shared && lossShared.shared.text === expLossText && lossShared.shared.hasFiles === true && lossShared.shared.fileType === 'image/png' &&
    lossShared.shared.fileSize > 20000 && lossShared.last.mode === 'share' && lossShared.last.payload.url === SHARE_URL,
    { lossShared, expLossText });
  check('D5 zero console errors (share stub page)', errors.length === 0, errors);
  await ctx.close();
}

/* ============================ E. SHARE — clipboard fallback (412) ============================ */
{
  const { ctx, page, errors } = await open(browser, 412, 915, { share: 'none', noFlashWrite: true });
  const env = await page.evaluate(() => ({ hasShare: typeof navigator.share === 'function', hasClip: !!(navigator.clipboard && navigator.clipboard.writeText) }));
  check('E0 fallback page really has no navigator.share (clipboard stub in place)', env.hasShare === false && env.hasClip === true, env);

  await startWin(page, 1);
  const pre = await page.evaluate(() => ({
    share: window.LDD.feel.endState().share, score: window.LDD.fmt(window.__lddGame.scene.scenes[0].score),
    initSvg: (() => { const sc = window.__lddGame.scene.scenes[0]; const g = sc._runEnd.shareIcon; return { dir: g ? 'ok' : 'no', x: g ? +g.x.toFixed(1) : -1 }; })()
  }));
  check('E1 win card: SHARE button with icon on a page without navigator.share', pre.share.visible && pre.share.label === 'SHARE' && pre.share.icon === true, pre);

  await pressEndButton(page, 'SHARE');
  await page.waitForTimeout(300);
  const dl1 = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const l = window.LDD.share.last();
    return { dl: window.__dl.slice(), last: l, label: sc._runEnd.buttons[4].t.text, en: sc._runEnd.buttons[4].t._en, es: window.LDD.feel.endState().share, shared: window.__shared, key: window.LDD.safeGet('laserdash.shared.v1', null) };
  });
  check('E2 fallback (no Web Share): downloads the 1080 PNG card, marks the last share as download',
    dl1.dl.length === 1 && dl1.dl[0].name === 'lazer-dodge-card.png' && dl1.dl[0].href === 'blob:' &&
    dl1.last.mode === 'download' && dl1.last.downloaded === true && dl1.last.bytes > 20000 &&
    dl1.last.card && dl1.last.card.w === 1080 && dl1.last.card.h === 1080 && dl1.last.card.meta.brand === 'SAKKA LABS' &&
    dl1.last.payload.url === SHARE_URL && dl1.shared == null, dl1);
  check('E3 share: button shows CARD SHARED x1 with the icon still drawn, counter key = 1',
    dl1.label === 'CARD SHARED ×1' && dl1.en === 'CARD SHARED ×1' && dl1.es.label === 'CARD SHARED ×1' && dl1.es.icon === true && dl1.key === '1', dl1);
  await shot(page, 'access-share-copied-412');
  await page.waitForTimeout(2700);
  const reverted = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    return { label: sc._runEnd.buttons[4].t.text, en: sc._runEnd.buttons[4].t._en, es: window.LDD.feel.endState().share };
  });
  check('E4 share label reverts to SHARE after about 2.6 seconds, icon kept, counter stays saved',
    reverted.label === 'SHARE' && reverted.en === 'SHARE' && reverted.es.label === 'SHARE' && reverted.es.icon === true && reverted.es.count === 1, reverted);

  // a fresh end card resets the label too; second share -> counter 2
  await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    if (sc.cardPickerOpen) sc.hideCardPicker();
  });
  await pressEndButton(page, 'RETRY');
  await forceLoss(page);
  await pressEndButton(page, 'SHARE');
  await page.waitForTimeout(300);
  const dl2 = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    return { dl: window.__dl.slice(), label: sc._runEnd.buttons[4].t.text, score: window.LDD.fmt(sc.score), level: sc.levelNum, last: window.LDD.share.last(), key: window.LDD.safeGet('laserdash.shared.v1', null) };
  });
  const expLoss = STAGE_TPL.replace('{n}', String(dl2.level)).replace('{score}', dl2.score);
  check('E5 loss card second share: PNG downloaded again, text carries level + score, counter 2',
    dl2.dl.length === 2 && dl2.dl[1].name === 'lazer-dodge-card.png' && dl2.last.mode === 'download' && dl2.last.downloaded === true &&
    dl2.last.payload.text === expLoss && dl2.last.payload.url === SHARE_URL && dl2.label === 'CARD SHARED ×2' && dl2.key === '2', { dl2, expLoss });
  check('E6 zero console errors (fallback page)', errors.length === 0, errors);
  await ctx.close();
}

/* ============================ F. i18n + 1280 ============================ */
{
  const { ctx, page, errors } = await open(browser, 1280, 800, { share: 'stub', noFlashWrite: true });
  // desktop: settings screenshot with the new row ON
  await page.evaluate(() => {
    const s = window.__lddGame.scene.scenes[0];
    s.openSettings();
    s.clickButtons({ x: s.menuFlashBtn.cx, y: s.menuFlashBtn.cy }, 0);
  });
  await shot(page, 'access-settings-1280');
  await page.evaluate(() => {
    const s = window.__lddGame.scene.scenes[0];
    s.closeSettings();
  });

  await startWin(page, 1);
  const win1280 = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const b = sc._runEnd.buttons[4];
    return { es: window.LDD.feel.endState().share, btn: { en: b.t._en, text: b.t.text, visible: b.visible, x: b.x, y: b.y, w: b.w, h: b.h }, score: window.LDD.fmt(sc.score), ws: !!window.LDD.widescreen && window.LDD.widescreen.state().on };
  });
  check('F1 1280x800: settings row saved ON, win card SHARE visible with icon and inside the card',
    win1280.es.visible && win1280.es.icon && win1280.btn.visible && win1280.btn.text === 'SHARE' &&
    win1280.btn.w >= 280 && win1280.btn.x + win1280.btn.w / 2 <= 390 && win1280.es.label === 'SHARE', win1280);
  await shot(page, 'access-share-win-1280');
  await pressEndButton(page, 'SHARE');
  await page.waitForTimeout(150);
  const sh1280 = await page.evaluate(() => ({ shared: window.__shared, last: window.LDD.share.last() }));
  const exp1280 = STAGE_TPL.replace('{n}', '1').replace('{score}', win1280.score);
  check('F2 1280x800: share sends the same text with the PNG file', sh1280.shared && sh1280.shared.text === exp1280 && sh1280.shared.hasFiles === true && sh1280.shared.fileType === 'image/png' && sh1280.shared.fileSize > 20000 && sh1280.last.mode === 'share' && sh1280.last.payload.url === SHARE_URL, sh1280);

  // loss on 1280
  await pressEndButton(page, 'NEXT');
  await forceLoss(page);
  const loss1280 = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const b = sc._runEnd.buttons[4];
    return { es: window.LDD.feel.endState(), btn: { en: b.t._en, visible: b.visible, w: b.w, h: b.h, y: b.y }, others: sc._runEnd.buttons.slice(0, 4).map(x => ({ en: x.t._en, visible: x.visible })) };
  });
  check('F3 1280x800: loss card shows SHARE with icon next to RETRY/MENU',
    loss1280.es.title === 'SHIP DOWN' && loss1280.es.share.visible && loss1280.es.share.icon && loss1280.es.share.label === 'SHARE' &&
    loss1280.btn.w >= 280 && loss1280.others.some(x => x.en === 'RETRY' && x.visible) && loss1280.others.some(x => x.en === 'MENU' && x.visible), loss1280);
  await shot(page, 'access-share-loss-1280');

  // Arabic end card on the same desktop page
  await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    window.LDD.setLang('ar');
    sc.startLevel(1);
    sc.introT = 0;
    if (sc.introLayer) sc.introLayer.setVisible(false);
    window.__step(5, true);
    sc.kills = sc.killTarget;
    window.__step(4, true);
  });
  await page.waitForTimeout(350);
  await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    if (sc.cardPickerOpen) sc.hideCardPicker();
    window.__step(24, true);
  });
  const ar = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const b = sc._runEnd.buttons[4];
    window.__shareAr = null;
    return { es: window.LDD.feel.endState().share, label: b.t.text, en: b.t._en, w: b.w, score: window.LDD.fmt(sc.score) };
  });
  check('F4 Arabic win card: button text شارك with icon', ar.label === 'شارك' && ar.en === 'SHARE' && ar.es.visible && ar.es.icon && ar.w >= 280, ar);
  await shot(page, 'access-share-win-ar-1280');
  await pressEndButton(page, 'SHARE');
  await page.waitForTimeout(150);
  const arShared = await page.evaluate(() => {
    const p = window.LDD.share.last().payload;
    const expStage = window.LDD.t('I reached stage {n} in Laser Dodge & Dash with {score} points! Can you beat me?').replace('{n}', '1').replace('{score}', window.LDD.fmt(window.__lddGame.scene.scenes[0].score));
    return { shared: window.__shared, payload: p, expStage };
  });
  check('F5 Arabic share: text وصلت للمرحلة 1 فـ Laser Dodge & Dash بـ … نقطة! تقدر تفوتني؟ + link',
    arShared.shared && arShared.shared.text === arShared.expStage && arShared.shared.text.indexOf('وصلت للمرحلة 1 فـ Laser Dodge & Dash') === 0 &&
    arShared.shared.text.indexOf('نقطة! تقدر تفوتني؟') > 0 && arShared.shared.hasFiles === true && arShared.shared.fileType === 'image/png' && arShared.shared.title === 'Laser Dodge & Dash', arShared);

  const tpl = await page.evaluate(() => {
    const fake = { campaign: true, levelNum: 4, levelDef: { n: 4 }, score: 1234 };
    const fakeWave = { campaign: false, wave: 7, score: 987 };
    const out = {};
    for (const l of ['fr', 'es']) {
      window.LDD.setLang(l);
      out[l] = { stage: window.LDD.share.payload(fake).text, wave: window.LDD.share.payload(fakeWave).text, label: window.LDD.t('SHARE'), copied: window.LDD.t('COPIED ✓'), row: window.LDD.t('REDUCE FLASHING') };
    }
    window.LDD.setLang('en');
    return out;
  });
  check('F6 French and Spanish share texts (stage + wave templates) + labels',
    tpl.fr.stage.indexOf("J'ai atteint le niveau 4 dans Laser Dodge & Dash avec ") === 0 && tpl.fr.stage.indexOf('points ! Tu peux faire mieux ?') > 0 &&
    tpl.fr.wave.indexOf("J'ai atteint la vague 7 dans Laser Dodge & Dash avec ") === 0 &&
    tpl.es.stage.indexOf('¡Llegué a la etapa 4 en Laser Dodge & Dash con ') === 0 && tpl.es.stage.indexOf('puntos! ¿Puedes superarme?') > 0 &&
    tpl.es.wave.indexOf('¡Llegué a la oleada 7 en Laser Dodge & Dash con ') === 0 &&
    tpl.fr.label === 'PARTAGER' && tpl.fr.copied === 'COPIÉ ✓' && tpl.es.label === 'COMPARTIR' && tpl.es.row === 'REDUCIR DESTELLOS', tpl);

  const url = await page.evaluate(() => ({ u: window.LDD.SHARE_URL, s: window.LDD.share.url }));
  check('F7 game link constant is the live GitHub Pages URL', url.u === SHARE_URL && url.s === SHARE_URL, url);
  check('F8 zero console errors (1280 page)', errors.length === 0, errors);
  await ctx.close();
}

await browser.close();

const pass = results.filter(r => r.ok).length;
const fail = results.filter(r => !r.ok);
console.log(`\n${fail.length === 0 ? 'ALL PASS' : 'FAILURES'} ${pass}/${results.length}`);
if (fail.length) { fail.forEach(f => console.log('  FAILED: ' + f.name)); process.exit(1); }
