// Piece 14 — boss entry sequence (WARNING -> boss name -> fight), phone 412x915 and wide 1280x800.
// Fixed 60 Hz harness: drives the real scene update, checks freeze, names, retry,
// normal levels (16/23), haptic, sound/mute, boss kill + win, wide panel, Arabic.
import { chromium } from 'playwright';

const BASE = 'http://127.0.0.1:8123/index.html?x=bossintro';
const OUT = '/workspace/chats/e719b47b772d575f6b21b24b/shots';
const DT = 1000 / 60;

function seedScript() {
  return () => {
    if (window.top !== window) return;
    try {
      window.__vib = [];
      try {
        Object.defineProperty(navigator, 'vibrate', {
          configurable: true,
          value: function (p) { window.__vib.push(p); return true; }
        });
      } catch (e) { /* ignore */ }
      if (localStorage.getItem('__bossintro_seeded')) return;
      localStorage.setItem('__bossintro_seeded', '1');
      localStorage.setItem('laserdash.coins.v1', '0');
      localStorage.setItem('laserdash.skins.v1', JSON.stringify({ owned: { v1a: true }, equipped: 'v1a' }));
      localStorage.setItem('laserdash.upgrades.v1', JSON.stringify({ fire: 0, shield: 0, magnet: 0, speed: 0 }));
      localStorage.setItem('laserdash.levels.v1', JSON.stringify({ unlocked: 110, stars: {}, best: {} }));
      localStorage.setItem('laserdash.lang.v1', 'en');
      localStorage.setItem('laserdash.help.v1', '1');
      localStorage.setItem('laserdash.ouch.v1', '1');
      localStorage.setItem('laserdash.tutorial.v1', '1');
      localStorage.setItem('laserdash.haptic.v1', '1');
      localStorage.setItem('laserdash.gate.v1', '1');
      localStorage.setItem('laserdash.cards.v1', JSON.stringify({ list: [], seen: 99 }));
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

async function open(browser, w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, isMobile: w < 600, locale: 'en-US' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('Cross-Origin-Opener-Policy')) errors.push(m.text()); });
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
  await page.addInitScript(seedScript());
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => {
    const g = window.__lddGame;
    return g && g.scene && g.scene.scenes[0] && g.scene.scenes[0].ship && window.LDD.bossIntro;
  }, null, { timeout: 40000 });
  await page.waitForTimeout(1000);
  await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    if (sc.helpOpen) sc.hideHelp();
    if (sc.nameOpen) sc.closeName();
    if (sc.introCard) sc.closeIntro();
    if (sc.gateLayer) sc.closeGate(false);
    window.LDD.setLang('en');
  });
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
  const { ctx, page, errors } = await open(browser, w, h);
  const wide = tag === '1280';

  /* ---- 1. first entry to level 10: full warning, freeze, name, boss ---- */
  const s1 = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    window.__vib.length = 0;
    const a = sc.audio;
    const p0 = a.status().plays;
    sc.startLevel(10);
    const st0 = window.LDD.bossIntro.state();
    const snap = {
      st0,
      introT: +sc.introT.toFixed(2),
      introLayerVisible: !!(sc.introLayer && sc.introLayer.visible),
      bossLayerVisible: !!(sc._bossIntroLayer && sc._bossIntroLayer.visible),
      timeLeft: +sc.timeLeft.toFixed(2), timeMax: sc.timeMax,
      enemies: sc.enemies.length, lasers: sc.lasers.length, shots: sc.shots.length,
      boss: !!sc.boss, mode: sc.mode,
      vib: window.__vib.slice(), playsDelta: a.status().plays - p0
    };
    // 0.33 s in: still warning, still frozen
    window.__step(20);
    const mid = {
      st: window.LDD.bossIntro.state(),
      timeLeft: +sc.timeLeft.toFixed(2), enemies: sc.enemies.length, lasers: sc.lasers.length,
      shots: sc.shots.length, boss: !!sc.boss
    };
    // walk to the name phase
    let nameSnap = null, frames = 20;
    for (let i = 0; i < 90 && !nameSnap; i++) {
      window.__step(1); frames++;
      const s = window.LDD.bossIntro.state();
      if (s.phase === 'name') {
        nameSnap = {
          st: s, timeLeft: +sc.timeLeft.toFixed(2), enemies: sc.enemies.length,
          lasers: sc.lasers.length, shots: sc.shots.length, boss: !!sc.boss,
          nameObj: sc._bossIntroUi ? sc._bossIntroUi.nameText.text : null,
          nameAlpha: sc._bossIntroUi ? +sc._bossIntroUi.nameText.alpha.toFixed(2) : 0
        };
      }
    }
    // let the intro run out
    let doneAt = null;
    for (let i = 0; i < 120; i++) {
      window.__step(1); frames++;
      if (!window.LDD.bossIntro.state().active) { doneAt = frames; break; }
    }
    const after = {
      active: window.LDD.bossIntro.state().active,
      layer: !!sc._bossIntroLayer,
      introT: +sc.introT.toFixed(2), timeLeft: +sc.timeLeft.toFixed(2),
      doneAt, mode: sc.mode
    };
    window.__step(4);
    const fight = {
      boss: !!sc.boss, key: sc.boss ? sc.boss.key : null, name: sc.boss ? sc.boss.name : null,
      entering: !!(sc.boss && sc.boss.entering), timeLeft: +sc.timeLeft.toFixed(2),
      aura: !!(sc._bossAuraLayer && sc._bossAuraLayer.visible)
    };
    return { snap, mid, nameSnap, after, fight };
  });

  check(tag + ' L10 warning shows at start', s1.snap.st0.active && s1.snap.st0.phase === 'warning' &&
    s1.snap.st0.warningText === 'WARNING' && s1.snap.bossLayerVisible && !s1.snap.introLayerVisible, s1.snap.st0);
  check(tag + ' L10 full sequence duration 1.5-2.5s', s1.snap.st0.dur >= 1.5 && s1.snap.st0.dur <= 2.5 && Math.abs(s1.snap.introT - s1.snap.st0.dur) < 0.05, { dur: s1.snap.st0.dur, introT: s1.snap.introT });
  check(tag + ' L10 frozen during warning (timer, no foes/shots/boss)', s1.mid.st.active && s1.mid.timeLeft === s1.snap.timeLeft &&
    s1.mid.enemies === 0 && s1.mid.lasers === 0 && s1.mid.shots === 0 && !s1.mid.boss, s1.mid);
  check(tag + ' L10 boss name DREADNOUGHT appears, still frozen', !!s1.nameSnap && s1.nameSnap.nameObj === 'DREADNOUGHT' &&
    s1.nameSnap.st.phase === 'name' && s1.nameSnap.timeLeft === s1.snap.timeLeft && s1.nameSnap.enemies === 0 &&
    s1.nameSnap.lasers === 0 && s1.nameSnap.shots === 0 && !s1.nameSnap.boss && s1.nameSnap.nameAlpha > 0, s1.nameSnap);
  check(tag + ' L10 intro ends ~dur, combat resumes, boss spawns', !s1.after.active && !s1.after.layer && s1.after.mode === 'play' &&
    s1.after.doneAt >= Math.floor(2.2 * 60) && s1.after.doneAt <= Math.ceil(2.2 * 60) + 3, s1.after);
  check(tag + ' L10 no timer lost during intro', Math.abs(s1.fight.timeLeft - s1.snap.timeLeft) < 0.25, { before: s1.snap.timeLeft, after: s1.fight.timeLeft });
  check(tag + ' L10 boss DREADNOUGHT spawned after intro', s1.fight.boss && s1.fight.key === 'dread' && s1.fight.name === 'DREADNOUGHT', s1.fight);
  check(tag + ' L10 haptic + sound on warning', s1.snap.vib.length >= 1 && Array.isArray(s1.snap.vib[0]) && s1.snap.vib[0].length >= 2 && s1.snap.playsDelta >= 2, { vib: s1.snap.vib, playsDelta: s1.snap.playsDelta });
  check(tag + ' L10 boss aura pulse layer visible in fight', s1.fight.aura, s1.fight);

  /* ---- 2. retry of the same level: short sequence ---- */
  const s2 = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    sc.startLevel(10);
    const st = window.LDD.bossIntro.state();
    let doneAt = null, frames = 0;
    for (let i = 0; i < 160; i++) {
      window.__step(1); frames++;
      if (!window.LDD.bossIntro.state().active) { doneAt = frames; break; }
    }
    window.__step(4);
    return { st, doneAt, boss: !!sc.boss, key: sc.boss ? sc.boss.key : null };
  });
  check(tag + ' L10 retry plays short warning (0.8s) and still fights', s2.st.active && s2.st.short && s2.st.dur === 0.8 && s2.st.name === 'DREADNOUGHT' &&
    s2.doneAt >= 40 && s2.doneAt <= 55 && s2.boss && s2.key === 'dread', s2);

  /* ---- 3. normal levels 16 and 23: no warning ---- */
  for (const n of [16, 23]) {
    const sn = await page.evaluate((n) => {
      const sc = window.__lddGame.scene.scenes[0];
      sc.startLevel(n);
      const atStart = { active: window.LDD.bossIntro.state().active, layer: !!sc._bossIntroLayer, introVisible: !!(sc.introLayer && sc.introLayer.visible) };
      let everActive = atStart.active;
      for (let i = 0; i < 220; i++) {
        window.__step(1);
        if (window.LDD.bossIntro.state().active) everActive = true;
      }
      return { n, atStart, everActive, boss: !!sc.boss, mode: sc.mode, level: sc.levelNum, timeLeft: +sc.timeLeft.toFixed(1) };
    }, n);
    check(tag + ` L${n} (no boss) shows no warning`, !sn.atStart.active && !sn.atStart.layer && !sn.everActive && !sn.boss && sn.level === n, sn);
  }

  /* ---- 4. level 20: IGNIS CORE, full sequence ---- */
  const s4 = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    window.__vib.length = 0;
    sc.startLevel(20);
    const st = window.LDD.bossIntro.state();
    let doneAt = null, frames = 0;
    for (let i = 0; i < 200; i++) {
      window.__step(1); frames++;
      if (!window.LDD.bossIntro.state().active) { doneAt = frames; break; }
    }
    window.__step(4);
    return { st, doneAt, nameObj: sc._bossIntroUi ? null : true, boss: !!sc.boss, key: sc.boss ? sc.boss.key : null, name: sc.boss ? sc.boss.name : null, vib: window.__vib.slice() };
  });
  check(tag + ' L20 warning + IGNIS CORE + boss after full intro', s4.st.active && s4.st.dur === 2.2 && s4.st.name === 'IGNIS CORE' &&
    s4.doneAt >= 130 && s4.doneAt <= 136 && s4.boss && s4.key === 'ignis' && s4.name === 'IGNIS CORE' && s4.vib.length >= 2, s4);

  /* ---- 5. wide panel reflects warning + boss name (1280); phone no panel ---- */
  const s5a = await page.evaluate(async () => {
    const sc = window.__lddGame.scene.scenes[0];
    window.__vib.length = 0;
    sc.startLevel(30);
    await new Promise(r => setTimeout(r, 260));
    const ws = window.LDD.widescreen.state();
    const titleEl = document.querySelector('#widescreen .ws-title');
    const res = {
      active: ws.active, kicker: ws.kicker, title: ws.title, sub: ws.sub,
      titleBoss: !!(titleEl && titleEl.classList.contains('boss')),
      rootBoss: !!document.querySelector('#widescreen.boss-intro'),
      st: window.LDD.bossIntro.state()
    };
    // finish the intro and check the panel returns to the normal stage card
    for (let i = 0; i < 200 && window.LDD.bossIntro.state().active; i++) window.__step(1);
    window.__step(4);
    await new Promise(r => setTimeout(r, 260));
    const ws2 = window.LDD.widescreen.state();
    res.afterKicker = ws2.kicker;
    res.afterTitle = ws2.title;
    res.afterBossClass = !!(document.querySelector('#widescreen .ws-title.boss'));
    res.afterRootBoss = !!document.querySelector('#widescreen.boss-intro');
    return res;
  });
  if (wide) {
    check(tag + ' wide panel shows WARNING + CRYOLITH during intro', s5a.active && s5a.kicker === 'WARNING' && s5a.title === 'CRYOLITH' &&
      s5a.sub === 'BOSS APPROACHING' && s5a.titleBoss && s5a.rootBoss, s5a);
    check(tag + ' wide panel returns to stage card after intro', s5a.afterKicker !== 'WARNING' && /STAGE 30/.test(s5a.afterKicker) &&
      !s5a.afterBossClass && !s5a.afterRootBoss && s5a.st.name === 'CRYOLITH', s5a);
  } else {
    check(tag + ' no wide panel on phone; canvas still names CRYOLITH', !s5a.active && s5a.st.active && s5a.st.name === 'CRYOLITH', { active: s5a.active, name: s5a.st.name });
  }

  /* ---- 6. haptic + sound settings ---- */
  const s6 = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const L = window.LDD;
    const a = sc.audio;
    const out = {};
    // haptic off -> no vibrate
    L.setHaptic(false);
    window.__vib.length = 0;
    sc.startLevel(40);
    out.vibOff = window.__vib.length;
    out.stOff = L.bossIntro.state().name;
    // haptic on -> vibrate on warning and on name
    L.setHaptic(true);
    window.__vib.length = 0;
    sc.startLevel(50);
    for (let i = 0; i < 130; i++) window.__step(1);
    out.vibOn = window.__vib.slice();
    // muted -> no new sounds; unmuted -> sounds
    L.setHaptic(true);
    const pM = a.status().plays;
    a.setMuted(true);
    a.warning(false);
    a.reveal();
    out.mutedDelta = a.status().plays - pM;
    out.mutedFlag = a.isMuted();
    a.setMuted(false);
    const pU = a.status().plays;
    a.warning(false);
    a.reveal();
    out.unmutedDelta = a.status().plays - pU;
    // finish current intro
    for (let i = 0; i < 200 && L.bossIntro.state().active; i++) window.__step(1);
    return out;
  });
  check(tag + ' haptic off: no vibration on warning', s6.vibOff === 0 && s6.stOff === 'BIO-MATRIARCH', { vibOff: s6.vibOff, name: s6.stOff });
  check(tag + ' haptic on: vibrates on warning and on name reveal', s6.vibOn.length >= 2 && s6.vibOn.every(p => Array.isArray(p) || typeof p === 'number'), s6.vibOn);
  check(tag + ' sound respects mute and volume path', s6.mutedFlag === true && s6.mutedDelta === 0 && s6.unmutedDelta >= 4, { mutedDelta: s6.mutedDelta, unmutedDelta: s6.unmutedDelta });

  /* ---- 7. boss dies -> win recorded (level 10, retry path short) ---- */
  const s7 = await page.evaluate(async () => {
    const sc = window.__lddGame.scene.scenes[0];
    const L = window.LDD;
    L.setHaptic(true);
    sc.startLevel(10);
    for (let i = 0; i < 220 && !(L.bossIntro.state().active === false && sc.boss); i++) window.__step(1);
    const before = { boss: !!sc.boss, cleared: !!sc.bossCleared, mode: sc.mode, done: !!sc.levelDone, target: sc.killTarget, kills: sc.kills };
    sc.kills = sc.killTarget;
    if (sc.boss) sc.killBoss();
    await new Promise(r => setTimeout(r, 420));
    window.__step(20);
    const es = L.feel.endState();
    return {
      before,
      after: {
        boss: !!sc.boss, cleared: !!sc.bossCleared, mode: sc.mode, done: !!sc.levelDone,
        stars: L.levelStars(10), endVisible: !!(es && es.visible), endTitle: es ? es.title : ''
      }
    };
  });
  check(tag + ' L10 boss kill -> bossCleared, win recorded', s7.before.boss && !s7.before.cleared && !s7.before.done &&
    !s7.after.boss && s7.after.cleared && s7.after.done && s7.after.mode === 'over' && s7.after.stars >= 1 && s7.after.endVisible, s7);

  /* ---- 8. i18n ar/fr/es/en ---- */
  const s8 = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const L = window.LDD;
    const out = { dict: {} };
    out.dict.en = [L.t('WARNING'), L.t('BOSS APPROACHING'), L.t('GET READY')];
    L.setLang('ar');
    out.dict.ar = [L.t('WARNING'), L.t('BOSS APPROACHING'), L.t('GET READY')];
    sc.startLevel(60);
    out.arSt = L.bossIntro.state();
    out.arObjs = sc._bossIntroUi ? [sc._bossIntroUi.warnText.text, sc._bossIntroUi.warnSub.text, sc._bossIntroUi.nameText.text, sc._bossIntroUi.nameSub.text] : null;
    L.setLang('fr');
    out.dict.fr = [L.t('WARNING'), L.t('BOSS APPROACHING'), L.t('GET READY')];
    sc.startLevel(70);
    out.frObjs = sc._bossIntroUi ? [sc._bossIntroUi.warnText.text, sc._bossIntroUi.nameSub.text, sc._bossIntroUi.nameText.text] : null;
    L.setLang('es');
    out.dict.es = [L.t('WARNING'), L.t('BOSS APPROACHING'), L.t('GET READY')];
    sc.startLevel(80);
    out.esObjs = sc._bossIntroUi ? [sc._bossIntroUi.warnText.text, sc._bossIntroUi.nameSub.text, sc._bossIntroUi.nameText.text] : null;
    L.setLang('en');
    return out;
  });
  check(tag + ' i18n WARNING/approaching/ready in en/ar/fr/es', s8.dict.en[0] === 'WARNING' &&
    s8.dict.ar[0] === 'تحذير' && s8.dict.ar[1] === 'الزعيم قادم' && s8.dict.ar[2] === 'استعد' &&
    s8.dict.fr[0] === 'ALERTE' && s8.dict.fr[1] === 'BOSS EN APPROCHE' &&
    s8.dict.es[0] === 'ALERTA' && s8.dict.es[1] === 'JEFE ACERCÁNDOSE', s8.dict);
  check(tag + ' Arabic boss intro text (RTL string) + real boss name', s8.arSt.active && s8.arObjs && s8.arObjs[0] === 'تحذير' &&
    s8.arObjs[1] === 'الزعيم قادم' && s8.arObjs[2] === 'VOID SINGULARITY' && s8.arObjs[3] === 'استعد', { arSt: s8.arSt, arObjs: s8.arObjs });
  check(tag + ' French and Spanish boss intro text', s8.frObjs && s8.frObjs[0] === 'ALERTE' && s8.frObjs[1] === 'PRÊT ?' && s8.frObjs[2] === 'NEBULA MEDUSA' &&
    s8.esObjs && s8.esObjs[0] === 'ALERTA' && s8.esObjs[1] === '¿LISTO?' && s8.esObjs[2] === 'CHRONO SPHINX', { fr: s8.frObjs, es: s8.esObjs });

  /* ---- 9. level 110 final boss name + endless DREADNOUGHT ---- */
  const s9 = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const L = window.LDD;
    sc.startLevel(110);
    const st110 = L.bossIntro.state();
    // skip the intro quickly (as a test would) and check the boss arrives
    sc.introT = 0.001;
    window.__step(6);
    const boss110 = sc.boss ? { key: sc.boss.key, name: sc.boss.name, final: !!sc.boss.final } : null;
    // endless: clear campaign state then trigger wave 10 boss
    sc.mode = 'menu';
    sc.startGame(true, 0);
    sc.mode = 'play';
    sc.introT = 0;
    sc.wave = 9;
    sc.waveTimer = 0.01;
    window.__step(4);
    const endSt = L.bossIntro.state();
    sc.introT = 0.001;
    window.__step(6);
    const endBoss = sc.boss ? { key: sc.boss.key || 'dread', name: sc.boss.name || 'DREADNOUGHT' } : null;
    return { st110, boss110, endSt, endBoss, wave: sc.wave };
  });
  check(tag + ' L110 shows OMEGA SERAPH + final boss arrives', s9.st110.active && s9.st110.name === 'OMEGA SERAPH' &&
    s9.boss110 && s9.boss110.key === 'omega' && s9.boss110.name === 'OMEGA SERAPH' && s9.boss110.final, s9);
  check(tag + ' endless wave 10: DREADNOUGHT warning + boss', s9.endSt.active && s9.endSt.endless && s9.endSt.name === 'DREADNOUGHT' &&
    s9.endBoss && s9.endBoss.key === 'dread', { endSt: s9.endSt, endBoss: s9.endBoss, wave: s9.wave });

  check(tag + ' zero console errors', errors.length === 0, errors.slice(0, 5));

  await ctx.close();
}

await browser.close();
const fails = results.filter(r => !r.pass);
console.log(fails.length ? `BOSS INTRO: ${fails.length} FAIL of ${results.length}` : `BOSS INTRO: ALL ${results.length} CHECKS PASS`);
process.exit(fails.length ? 1 : 0);
