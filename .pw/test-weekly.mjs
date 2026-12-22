import { chromium } from 'playwright';

const BASE = 'http://127.0.0.1:8123/index.html?x=weekly';
const OUT = '/workspace/chats/e719b47b772d575f6b21b24b/shots';

function isoWeekKey(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const day = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - day);
  const y = t.getUTCFullYear();
  const y0 = new Date(Date.UTC(y, 0, 1));
  const w = Math.ceil((((t - y0) / 86400000) + 1) / 7);
  return y + '-W' + String(w).padStart(2, '0');
}

function seedScript(opt) {
  return (opt) => {
    if (window.top !== window) return;
    try {
      if (localStorage.getItem('__wk_seeded')) return;
      localStorage.setItem('__wk_seeded', '1');
      localStorage.setItem('laserdash.coins.v1', String(opt.coins || 0));
      localStorage.setItem('laserdash.skins.v1', JSON.stringify({ owned: { v1a: true }, equipped: 'v1a' }));
      localStorage.setItem('laserdash.upgrades.v1', JSON.stringify({ fire: 0, shield: 0, magnet: 0, speed: 0 }));
      localStorage.setItem('laserdash.levels.v1', JSON.stringify({ unlocked: opt.unlocked || 30, stars: {}, best: {} }));
      localStorage.setItem('laserdash.lang.v1', opt.lang || 'en');
      localStorage.setItem('laserdash.help.v1', '1');
      localStorage.setItem('laserdash.ouch.v1', '1');
      localStorage.setItem('laserdash.tutorial.v1', '1');
      localStorage.setItem('laserdash.firstfly.v1', '1');
      if (opt.weekly !== undefined) localStorage.setItem('laserdash.weekly.v1', JSON.stringify(opt.weekly));
      // native Web Share mock (records calls)
      window.__shared = [];
      if (opt.share === 'native') {
        navigator.share = function (d) { window.__shared.push(d); return Promise.resolve(); };
      }
      window.__copied = [];
      if (opt.share === 'copy') {
        try { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true }); } catch (e) {}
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
  window.__step = function (n) {
    for (let i = 0; i < n; i++) {
      window.__gtime += DT;
      sc.sys.sceneUpdate.call(sc, window.__gtime, DT);
    }
  };
};

async function open(browser, w, h, opt) {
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
    return sc && sc.ship && sc.scoreText && sc.weeklyG && window.LDD.weekly && window.LDD.setLang && window.LDD.shipyard;
  }, null, { timeout: 40000 });
  await page.waitForTimeout(700);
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
  await page.evaluate(installHarness);
  return { ctx, page, errors };
}

async function clickLog(page, lx, ly) {
  const m = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const c = document.querySelector('canvas').getBoundingClientRect();
    return { cx: c.x, cy: c.y, cw: c.width, ch: c.height, W: window.LDD.W, H: sc.H, off: sc.uiOff || 0 };
  });
  const sx = m.cx + (lx / m.W) * m.cw;
  const sy = m.cy + ((ly + m.off) / m.H) * m.ch;
  await page.mouse.click(sx, sy);
  await page.evaluate(() => window.__step(3));
  await page.waitForTimeout(140);
}

async function shot(page, name) {
  await page.evaluate(() => window.__lddGame.loop.wake());
  await page.waitForTimeout(420);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  await page.evaluate(() => window.__lddGame.loop.sleep());
}

async function menuTexts(page) {
  return page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const L = window.LDD.weekly;
    const labels = L.labels;
    return {
      title: sc.weeklyTitleT && sc.weeklyTitleT.text,
      sub: sc.weeklySubT && sc.weeklySubT.text,
      best: sc.weeklyBestT && sc.weeklyBestT.text,
      left: sc.weeklyLeftT && sc.weeklyLeftT.text,
      btn: sc.weeklyBtnT && sc.weeklyBtnT.text,
      btnRect: labels.btn, panelRect: labels.panel,
      panelVisible: !!(sc.weeklyG && sc.weeklyG.visible),
      menuVisible: !!(sc.menuLayer && sc.menuLayer.visible),
      mode: sc.mode, weeklyOpen: !!sc.weeklyOpen,
      cur: L.current()
    };
  });
}

async function boardTexts(page) {
  return page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    return {
      open: !!sc.weeklyOpen,
      visible: !!(sc.weeklyBoardLayer && sc.weeklyBoardLayer.visible),
      title: sc.wbdTitle && sc.wbdTitle.text,
      sub: sc.wbdSub && sc.wbdSub.text,
      best: sc.wbdBest && sc.wbdBest.text,
      head: sc.wbdHead && sc.wbdHead.text,
      note: sc.wbdNote && sc.wbdNote.text,
      list: sc.wbdList && sc.wbdList.text,
      play: sc.wbdPlayT && sc.wbdPlayT.text,
      close: sc.wbdCloseT && sc.wbdCloseT.text
    };
  });
}

async function overTexts(page) {
  return page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    return {
      mode: sc.mode, weekly: !!sc.weekly, campaign: !!sc.campaign, daily: !!sc.daily,
      overVisible: !!(sc.overLayer && sc.overLayer.visible),
      head: sc.overHead && sc.overHead.text,
      best: sc.overBest && sc.overBest.text,
      newBest: sc.overNewBest && sc.overNewBest.text,
      newBestVis: !!(sc.overNewBest && sc.overNewBest.visible),
      boardHead: sc.overBoardHead && sc.overBoardHead.text,
      board: sc.overBoard && sc.overBoard.text,
      boardFont: sc.overBoard && sc.overBoard.style.fontSize,
      shareLabel: sc.overShareBtn && sc.overShareBtn.t.text,
      shareVis: !!(sc.overShareBtn && sc.overShareBtn.t.visible),
      shareActive: !!(sc.overShareBtn && sc.overShareBtn.active),
      score: sc.score, tag: sc.modeTag && sc.modeTag.text, tagVis: !!(sc.modeTag && sc.modeTag.visible)
    };
  });
}

async function forceOver(page, score) {
  await page.evaluate((score) => {
    const sc = window.__lddGame.scene.scenes[0];
    sc.introT = 0;
    if (sc.introLayer) sc.introLayer.setVisible(false);
    if (typeof score === 'number') sc.score = score;
    sc.runTime = 42;
    let guard = 0;
    while (sc.mode === 'play' && guard++ < 60) {
      sc.invulnMs = 0;
      if (sc.power) sc.power.shield = 0;
      sc.damagePlayer(window.LDD.HIT_DMG, sc.ship.x, sc.ship.y);
    }
    window.__step(20);
  }, score);
  await page.waitForFunction(() => window.LDD.feel && window.LDD.feel.endState && window.LDD.feel.endState().visible, null, { timeout: 9000 });
  await page.evaluate(() => window.__step(24));
  await page.waitForTimeout(120);
}

async function endCard(page) {
  return page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const cfg = sc._runEnd;
    if (!cfg) return null;
    const btns = cfg.buttons.map((b, i) => ({ i, x: b.x, y: b.y, w: b.w, h: b.h, label: b.t.text, visible: !!b.visible, disabled: !!b.disabled }));
    return {
      visible: !!(cfg.layer && cfg.layer.visible), title: cfg.title.text, stage: cfg.stage.text,
      score: cfg.score.text, best: cfg.best.text, extra: cfg.extra.text, coins: cfg.coins.text,
      btns, share: btns[4], retry: btns[1], menu: btns[2],
      overVisible: !!(sc.overLayer && sc.overLayer.visible), mode: sc.mode
    };
  });
}

async function clickEndBtn(page, i) {
  const p = await page.evaluate((i) => {
    const b = window.__lddGame.scene.scenes[0]._runEnd.buttons[i];
    return { x: b.x, y: b.y };
  }, i);
  await clickLog(page, p.x, p.y);
  await page.waitForTimeout(220);
}

const browser = await chromium.launch();
const results = {};

/* ========================================================================== */
/*  A. 412x915 — seed, menu panel, board open/close, play, result, share      */
/* ========================================================================== */
{
  const { ctx, page, errors } = await open(browser, 412, 915, { share: 'native', unlocked: 30 });

  // ---- 1. seed: ISO week, stable inside a week, changes next week --------
  const seed = await page.evaluate(() => {
    const L = window.LDD.weekly;
    const mon = L.info(new Date(2026, 11, 14));   // Mon 2026-12-14
    const fri = L.info(new Date(2026, 11, 18));
    const sun = L.info(new Date(2026, 11, 20));
    const next = L.info(new Date(2026, 11, 21));  // Mon 2026-12-21
    const y26 = L.info(new Date(2026, 11, 31));
    const y27 = L.info(new Date(2027, 0, 4));
    const again = L.info(new Date(2026, 11, 20));
    return {
      mon, fri, sun, next, y26, y27, again,
      cur: L.current(), now: Date.now(),
      names: L.challenges.map(c => c.name), mods: L.challenges.map(c => c.mod),
      onlineStub: { enabled: L.online.enabled, fetch: typeof L.online.fetch, submit: typeof L.online.submit },
      checkName: L.challenges.indexOf(L.challenges.find(c => c.name === mon.name)) >= 0
    };
  });
  const seedOk = seed.mon.key === '2026-W51' && seed.mon.seed === 202651 && seed.mon.week === 51 &&
    seed.fri.seed === seed.mon.seed && seed.sun.seed === seed.mon.seed &&
    seed.fri.key === seed.mon.key && seed.sun.key === seed.mon.key &&
    seed.sun.name === seed.mon.name && seed.sun.wave === seed.mon.wave && seed.sun.mod === seed.mon.mod &&
    seed.next.key === '2026-W52' && seed.next.seed === 202652 && seed.next.seed !== seed.mon.seed &&
    seed.again.seed === seed.sun.seed && JSON.stringify(seed.again) === JSON.stringify(seed.sun) &&
    seed.mon.seed === seed.mon.year * 100 + seed.mon.week && seed.mon.wave >= 1 && seed.mon.wave <= 3 &&
    seed.names.indexOf(seed.mon.name) >= 0 && seed.mods.indexOf(seed.mon.mod) >= 0 &&
    seed.cur.key === isoWeekKey(new Date()) && seed.cur.seed === seed.cur.year * 100 + seed.cur.week &&
    seed.y27.key === '2027-W01' && seed.y27.seed !== seed.y26.seed &&
    seed.onlineStub.enabled === false && seed.onlineStub.fetch === 'function' && seed.onlineStub.submit === 'function';

  // ---- 2. menu panel ------------------------------------------------------
  const m0 = await menuTexts(page);
  await shot(page, 'weekly-menu-412');
  const cur = m0.cur;
  const dayLeft = cur.daysLeft <= 1 ? '1 DAY LEFT' : cur.daysLeft + ' DAYS LEFT';
  const panelOk = m0.mode === 'menu' && m0.panelVisible === true && m0.title === 'WEEKLY CHALLENGE' &&
    m0.sub === 'WEEK ' + cur.week + '  \u00B7  ' + cur.name && m0.best === 'YOUR BEST 0' &&
    m0.left === dayLeft && m0.btn === 'PLAY WEEKLY' &&
    m0.panelRect.y > 192 && (m0.panelRect.y + m0.panelRect.h) < 284 &&   // between PLAY and LEVELS card
    m0.panelRect.x >= 0 && (m0.panelRect.x + m0.panelRect.w) <= 390;

  // ---- 3. open board (tap panel), close (CLOSE / outside), play from board -
  await clickLog(page, 110, 300);
  const b0 = await boardTexts(page);
  await shot(page, 'weekly-board-empty-412');
  const boardOpenOk = b0.open === true && b0.visible === true && b0.title === 'WEEKLY CHALLENGE' &&
    b0.sub.indexOf('WEEK ' + cur.week) === 0 && b0.sub.indexOf(cur.name) >= 0 &&
    b0.best === 'YOUR BEST 0' && b0.head === 'LOCAL LEADERBOARD' && b0.note === 'THIS DEVICE' &&
    b0.list === 'NO SCORES YET' && b0.play === 'PLAY WEEKLY' && b0.close === 'CLOSE';
  await clickLog(page, 195, 540);  // CLOSE button
  const b1 = await boardTexts(page);
  const closeOk = b1.open === false && b1.visible === false;
  await clickLog(page, 110, 300);   // open again
  await clickLog(page, 30, 610);    // tap outside the card
  const b2 = await boardTexts(page);
  const outsideOk = b2.open === false && b2.visible === false;

  // ---- 4. enter the challenge from the menu button ------------------------
  await clickLog(page, 240 + 62, 276 + 22);   // PLAY WEEKLY in the panel
  await page.waitForTimeout(150);
  const inRun = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const L = window.LDD.weekly;
    return {
      mode: sc.mode, weekly: sc.weekly, daily: sc.daily, campaign: sc.campaign,
      wave: sc.wave, rng: !!sc.rng, seed: sc.weeklyInfo && sc.weeklyInfo.seed,
      curSeed: L.seed(), key: sc.weeklyInfo && sc.weeklyInfo.key, mod: sc.weeklyInfo && sc.weeklyInfo.mod,
      tag: sc.modeTag && sc.modeTag.text, tagVis: !!(sc.modeTag && sc.modeTag.visible),
      missionNaN: /NaN/.test(String(sc.missionText && sc.missionText.text)) || /NaN/.test(String(sc.mission && sc.mission.text)),
      mission: sc.mission && sc.mission.text,
      weeklyOpen: !!sc.weeklyOpen, results: L.results().length, oldBest: sc.best
    };
  });
  const enterOk = inRun.mode === 'play' && inRun.weekly === true && inRun.daily === false && inRun.campaign === false &&
    inRun.wave === cur.wave && inRun.rng === true && inRun.seed === cur.seed && inRun.curSeed === cur.seed &&
    inRun.key === cur.key && inRun.mod === cur.mod && inRun.tag === 'WEEKLY' && inRun.tagVis === true &&
    inRun.missionNaN === false && inRun.weeklyOpen === false;
  await page.evaluate(() => window.__step(45));
  await shot(page, 'weekly-play-412');

  // ---- 5. weekly determinism: same seed -> same spawns; normal endless differs
  const det = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const sig = () => {
      const out = [];
      for (const e of sc.enemies) out.push(e.type + '@' + e.x.toFixed(1) + ',' + e.y.toFixed(1));
      out.push('|');
      for (const o of sc.orbs) out.push(o.x.toFixed(1) + ',' + o.y.toFixed(1));
      out.push('|');
      for (const l of sc.lasers) out.push((l.kind || 'x') + '@' + (l.x || 0).toFixed(1));
      out.push('|');
      for (const p of sc.powers) out.push(p.type + '@' + p.x.toFixed(1) + ',' + p.y.toFixed(1));
      return out.join(';');
    };
    const run = (weekly) => {
      if (weekly) sc.startWeekly(); else sc.startGame(false);
      sc.introT = 0;
      if (sc.introLayer) sc.introLayer.setVisible(false);
      const frames = [40, 80, 120, 160, 200, 240, 280, 320];
      const snaps = [];
      for (let f = 1; f <= 320; f++) {
        sc.invulnMs = 1e6;
        if (sc.power) sc.power.shield = 999;
        window.__step(1);
        if (frames.indexOf(f) >= 0) snaps.push(sig());
      }
      return { snaps, weekly: sc.weekly, seed: sc.weeklyInfo && sc.weeklyInfo.seed, wave: sc.wave, count: snaps.join('|').length };
    };
    const w1 = run(true);
    const w2 = run(true);
    const n1 = run(false);
    return { w1, w2, n1 };
  });
  const detOk = det.w1.weekly === true && det.w2.weekly === true && det.n1.weekly === false &&
    det.w1.seed === cur.seed && det.w2.seed === cur.seed &&
    det.w1.snaps.join('#') === det.w2.snaps.join('#') && det.w1.count > 40 &&
    det.w1.snaps.join('#') !== det.n1.snaps.join('#');

  // ---- 6. result screen: record, leaderboard, share (native) --------------
  await page.evaluate(() => { const sc = window.__lddGame.scene.scenes[0]; if (!sc.weekly || sc.mode !== 'play') { sc.startWeekly(); sc.introT = 0; if (sc.introLayer) sc.introLayer.setVisible(false); } });
  await forceOver(page, 4200);
  const o1 = await overTexts(page);
  const e1 = await endCard(page);
  const saved1 = await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('laserdash.weekly.v1') || 'null');
    return { raw, results: window.LDD.weekly.results(), best: window.LDD.weekly.best(), week: window.LDD.weekly.current().key };
  });
  await shot(page, 'weekly-result-412');
  const today = await page.evaluate(() => { const d = new Date(); const p = n => (n < 10 ? '0' : '') + n; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); });
  const r0 = saved1.results[0];
  const resultOk = o1.mode === 'over' && o1.head === 'WEEKLY CHALLENGE' &&
    o1.boardHead === 'LOCAL LEADERBOARD' && /^1\.\s+4,200\s+\d\d:\d\d\s+\d{4}-\d\d-\d\d$/.test(o1.board) &&
    o1.board.indexOf(today) >= 0 && e1 && e1.visible === true && e1.overVisible === false &&
    e1.title === 'WEEKLY CHALLENGE' && e1.stage === 'WEEK ' + cur.week + ' · ' + cur.name &&
    e1.score === '4,200' && e1.best === 'WEEKLY BEST 4,200' &&
    e1.share.visible === true && e1.share.disabled === false && e1.share.label === 'SHARE' &&
    e1.retry.visible === true && e1.retry.label === 'RETRY' && e1.menu.visible === true &&
    saved1.raw && saved1.raw.week === saved1.week && saved1.raw.results.length === 1 &&
    saved1.raw.results[0].s === 4200 && saved1.best === 4200 &&
    r0 && r0.s === 4200 && r0.t === 42 && r0.d === today;

  await clickEndBtn(page, 4);
  await page.waitForTimeout(200);
  const sh1 = await page.evaluate(() => ({
    shared: window.__shared.slice(), copied: window.__copied.slice(),
    last: window.LDD.share.last(), label: window.__lddGame.scene.scenes[0]._runEnd.buttons[4].t.text
  }));
  await page.waitForTimeout(2400);
  const sh1b = await page.evaluate(() => window.__lddGame.scene.scenes[0]._runEnd.buttons[4].t.text);
  const expectedShare = 'LASER DODGE & DASH \u2014 Weekly Challenge: 4200 pts (Week ' + cur.week + ')';
  const shareNativeOk = sh1.shared.length === 1 && sh1.shared[0].text === expectedShare &&
    sh1.shared[0].url === 'https://samisam8.github.io/Lazer_game/' &&
    sh1.last && sh1.last.mode === 'share' && sh1.last.payload.text === expectedShare &&
    sh1.last.payload.url === 'https://samisam8.github.io/Lazer_game/' &&
    sh1.copied.length === 0 && sh1.label === 'SHARE' && sh1b === 'SHARE';

  // ---- 7. RETRY stays weekly, MENU back -> panel shows best ----------------
  await clickEndBtn(page, 1);   // RETRY
  await page.waitForTimeout(140);
  const again = await page.evaluate(() => { const sc = window.__lddGame.scene.scenes[0]; return { mode: sc.mode, weekly: sc.weekly, daily: sc.daily, seed: sc.weeklyInfo && sc.weeklyInfo.seed }; });
  await page.evaluate(() => { window.__step(10); });
  await forceOver(page, 1000);
  await clickEndBtn(page, 2);   // MENU
  await page.waitForTimeout(220);
  const m1 = await menuTexts(page);
  await shot(page, 'weekly-menu-best-412');
  const replayOk = again.mode === 'play' && again.weekly === true && again.daily === false && again.seed === cur.seed &&
    m1.mode === 'menu' && m1.best === 'YOUR BEST 4,200' && m1.title === 'WEEKLY CHALLENGE';

  // ---- 8. leaderboard: sorting, best 8, same-second tie by time -----------
  const lb = await page.evaluate(() => {
    const L = window.LDD.weekly;
    const before = L.results().map(r => r.s);
    const added = [1200, 5000, 4200, 300, 9999, 2500, 4200, 777, 6500, 1800];
    for (const s of added) L.record(s, 10 + (s % 60));
    L.record(0, 5);           // zero is ignored
    const res = L.results();
    const raw = JSON.parse(localStorage.getItem('laserdash.weekly.v1') || 'null');
    const sorted = res.every((r, i) => i === 0 || res[i - 1].s > r.s || (res[i - 1].s === r.s && res[i - 1].t <= r.t));
    const lines = L.boardText().split('\n');
    return {
      before, res, raw, sorted, lines,
      len: res.length, best: L.best(),
      lineOk: lines.length === res.length && lines[0] === '1.  9,999   ' + ('00:' + String(10 + (9999 % 60)).slice(-2)).replace(/\d\d$/, m => m) || lines[0].indexOf('1.  9,999') === 0,
      allHaveTimeDate: res.every(r => /^\d\d:\d\d$/.test((() => { const t = Math.max(0, Math.round(r.t)); return (t < 600 ? '0' : '') + Math.floor(t / 60) + ':' + (t % 60 < 10 ? '0' : '') + (t % 60); })()) && /^\d{4}-\d\d-\d\d$/.test(r.d)),
      fmtTimeOk: lines.every((ln, i) => {
        const t = res[i].t; const m = Math.floor(t / 60), s = t % 60;
        const tt = (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
        return ln.indexOf(String(i + 1) + '.  ') === 0 && ln.indexOf(tt) > 0 && ln.indexOf(res[i].d) > 0;
      })
    };
  });
  const lbOk = lb.len === 8 && lb.best === 9999 && lb.sorted === true &&
    lb.res[0].s === 9999 && lb.res.filter(r => r.s === 4200).length === 3 &&
    lb.raw.results.length === 8 && lb.raw.results[0].s === 9999 && lb.fmtTimeOk === true &&
    lb.res.every(r => r.d && r.d.length === 10) && lb.lines.length === 8;

  // ---- 9. i18n: 4 languages on panel + board ------------------------------
  const langs = {};
  for (const lang of ['ar', 'fr', 'es', 'en']) {
    langs[lang] = await page.evaluate(async (lg) => {
      const L = window.LDD;
      const sc = window.__lddGame.scene.scenes[0];
      L.setLang(lg);
      await new Promise(r => setTimeout(r, 80));
      const menu = { title: sc.weeklyTitleT.text, sub: sc.weeklySubT.text, best: sc.weeklyBestT.text, left: sc.weeklyLeftT.text, btn: sc.weeklyBtnT.text };
      sc.openWeeklyBoard();
      await new Promise(r => setTimeout(r, 60));
      const board = { title: sc.wbdTitle.text, head: sc.wbdHead.text, best: sc.wbdBest.text, play: sc.wbdPlayT.text, close: sc.wbdCloseT.text, note: sc.wbdNote.text, nameOpen: !!sc.nameOpen, visible: !!(sc.weeklyBoardLayer && sc.weeklyBoardLayer.visible) };
      return { menu, board };
    }, lang);
    if (lang === 'ar') { await page.waitForTimeout(250); await shot(page, 'weekly-board-ar-412'); }
  }
  await page.evaluate(() => { const sc = window.__lddGame.scene.scenes[0]; if (sc.weeklyOpen) sc.closeWeeklyBoard(); window.LDD.setLang('en'); });
  const i18nOk = {
    ar: langs.ar.menu.title === 'تحدي الأسبوع' && langs.ar.menu.btn === 'العب تحدي الأسبوع' &&
      langs.ar.menu.sub.indexOf('الأسبوع') === 0 && /باقي/.test(langs.ar.menu.left) &&
      langs.ar.menu.best.indexOf('أفضل نتيجتك') === 0 && langs.ar.board.head === 'ترتيب جهازك' && langs.ar.board.play === 'العب تحدي الأسبوع',
    fr: langs.fr.menu.title === 'DÉFI DE LA SEMAINE' && langs.fr.menu.btn === 'JOUER LE DÉFI' &&
      langs.fr.menu.sub.indexOf('SEMAINE') === 0 && /JOUR/.test(langs.fr.menu.left) && langs.fr.board.head === 'CLASSEMENT LOCAL',
    es: langs.es.menu.title === 'RETO SEMANAL' && langs.es.menu.btn === 'JUGAR EL RETO' &&
      langs.es.menu.sub.indexOf('SEMANA') === 0 && /DÍA/.test(langs.es.menu.left) && langs.es.board.head === 'CLASIFICACIÓN LOCAL',
    en: langs.en.menu.title === 'WEEKLY CHALLENGE' && langs.en.menu.btn === 'PLAY WEEKLY' &&
      langs.en.menu.best === 'YOUR BEST 9,999' && langs.en.board.head === 'LOCAL LEADERBOARD'
  };
  const boardClean = ['ar', 'fr', 'es', 'en'].every(l => langs[l].board.visible === true && langs[l].board.nameOpen === false);
  results.small = {
    seed, seedOk, m0, panelOk, cur, b0, boardOpenOk, closeOk, outsideOk,
    inRun, enterOk, det: { wOk: det.w1.snaps.join('#') === det.w2.snaps.join('#'), normalDiff: det.w1.snaps.join('#') !== det.n1.snaps.join('#'), wSeed: det.w1.seed, wCount: det.w1.count },
    detOk, o1, e1, saved1, resultOk, sh1, sh1b, expectedShare, shareNativeOk, again, m1, replayOk, lb, lbOk, langs, i18nOk, boardClean, errors
  };
  results.small.ok = seedOk && panelOk && boardOpenOk && closeOk && outsideOk && enterOk && detOk && resultOk &&
    shareNativeOk && replayOk && lbOk && i18nOk.ar && i18nOk.fr && i18nOk.es && i18nOk.en && boardClean && errors.length === 0;
  await ctx.close();
}

/* ========================================================================== */
/*  B. 412x915 — new week rollover: archive (max 4), board reset                */
/* ========================================================================== */
{
  const old = {
    week: '2026-W48',
    results: [{ s: 5000, t: 30, d: '2026-11-25' }, { s: 100, t: 5, d: '2026-11-25' }],
    archive: [
      { week: '2026-W47', best: 4700, results: [{ s: 4700, t: 20, d: '2026-11-18' }] },
      { week: '2026-W46', best: 4600, results: [{ s: 4600, t: 20, d: '2026-11-11' }] },
      { week: '2026-W45', best: 4500, results: [{ s: 4500, t: 20, d: '2026-11-04' }] },
      { week: '2026-W44', best: 4400, results: [{ s: 4400, t: 20, d: '2026-10-28' }] }
    ]
  };
  const { ctx, page, errors } = await open(browser, 412, 915, { weekly: old, share: 'copy' });
  const roll = await page.evaluate(() => {
    const L = window.LDD.weekly;
    const d = L.data();
    const raw = JSON.parse(localStorage.getItem('laserdash.weekly.v1') || 'null');
    return { week: d.week, results: d.results, archive: d.archive, rawWeek: raw.week, rawResults: raw.results, rawArchive: raw.archive, cur: L.current().key };
  });
  const rollOk = roll.week === roll.cur && roll.results.length === 0 && roll.rawResults.length === 0 &&
    roll.archive.length === 4 && roll.archive[0].week === '2026-W48' && roll.archive[0].best === 5000 &&
    roll.archive[0].results.length === 2 && roll.archive[1].week === '2026-W47' &&
    roll.archive[3].week === '2026-W45' && roll.archive.every(a => a.week !== '2026-W44') &&
    roll.rawArchive.length === 4;
  const m = await menuTexts(page);
  const menuResetOk = m.best === 'YOUR BEST 0';
  await shot(page, 'weekly-rollover-menu-412');
  // archive from an empty old week adds nothing
  const emptyOld = await page.evaluate(() => {
    localStorage.setItem('laserdash.weekly.v1', JSON.stringify({ week: '2026-W40', results: [], archive: [] }));
    return true;
  });
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => { const sc = window.__lddGame && window.__lddGame.scene.scenes[0]; return sc && sc.weeklyG && window.LDD.weekly; }, null, { timeout: 40000 });
  await page.waitForTimeout(600);
  const roll2 = await page.evaluate(() => { const d = window.LDD.weekly.data(); return { week: d.week, results: d.results.length, archive: d.archive.length, cur: window.LDD.weekly.current().key }; });
  const emptyArchiveOk = emptyOld && roll2.week === roll2.cur && roll2.results === 0 && roll2.archive === 0;
  results.rollover = { roll, rollOk, menuResetOk, roll2, emptyArchiveOk, errors };
  results.rollover.ok = rollOk && menuResetOk && emptyArchiveOk && errors.length === 0;
  await ctx.close();
}

/* ========================================================================== */
/*  C. 1280x800 — panel, board, weekly run, result, SHARE copy fallback        */
/* ========================================================================== */
{
  const { ctx, page, errors } = await open(browser, 1280, 800, { share: 'copy', unlocked: 45 });
  const m = await menuTexts(page);
  const cur = m.cur;
  await shot(page, 'weekly-menu-1280');
  await clickLog(page, 110, 300);
  const b = await boardTexts(page);
  await shot(page, 'weekly-board-1280');
  await clickLog(page, 195, 494);   // PLAY WEEKLY inside the board
  await page.waitForTimeout(160);
  const run = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    return { mode: sc.mode, weekly: sc.weekly, seed: sc.weeklyInfo && sc.weeklyInfo.seed, wave: sc.wave, open: !!sc.weeklyOpen };
  });
  const enterOk = run.mode === 'play' && run.weekly === true && run.seed === cur.seed && run.wave === cur.wave && run.open === false;
  await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    sc.introT = 0; if (sc.introLayer) sc.introLayer.setVisible(false);
    for (let i = 0; i < 120; i++) { sc.invulnMs = 1e6; if (sc.power) sc.power.shield = 999; window.__step(1); }
  });
  await forceOver(page, 1234);
  const o = await overTexts(page);
  const e = await endCard(page);
  await shot(page, 'weekly-result-1280');
  await clickEndBtn(page, 4);
  await page.waitForTimeout(220);
  const sh = await page.evaluate(() => ({
    copied: window.__copied.slice(), last: window.LDD.share.last(),
    label: window.__lddGame.scene.scenes[0]._runEnd.buttons[4].t.text
  }));
  const expected = 'LASER DODGE & DASH \u2014 Weekly Challenge: 1234 pts (Week ' + cur.week + ')';
  const copyText = expected + '\nhttps://samisam8.github.io/Lazer_game/';
  const shareCopyOk = (sh.copied.length === 0 || (sh.copied.length === 1 && sh.copied[0] === copyText)) &&
    sh.last && sh.last.mode === 'copy' && sh.last.copyOk === true && sh.last.copiedText === copyText &&
    sh.label === 'COPIED \u2713' && o.board.indexOf('1,234') >= 0 && o.boardHead === 'LOCAL LEADERBOARD' && o.head === 'WEEKLY CHALLENGE' &&
    e && e.visible === true && e.title === 'WEEKLY CHALLENGE' && e.best === 'WEEKLY BEST 1,234' &&
    e.stage === 'WEEK ' + cur.week + ' · ' + cur.name && e.share.visible === true && e.share.label === 'SHARE';
  const panelOk = m.mode === 'menu' && m.title === 'WEEKLY CHALLENGE' && m.sub.indexOf('WEEK ' + cur.week) === 0 &&
    m.best === 'YOUR BEST 0' && m.btn === 'PLAY WEEKLY' && /DAY/.test(m.left);
  const boardOk = b.open === true && b.head === 'LOCAL LEADERBOARD' && b.list === 'NO SCORES YET';
  results.wide = { m, cur, b, panelOk, boardOk, run, enterOk, o, e, sh, expected, shareCopyOk, errors };
  results.wide.ok = panelOk && boardOk && enterOk && shareCopyOk && errors.length === 0;
  await ctx.close();
}

await browser.close();

let pass = 0, total = 0;
const flat = [];
function count(name, ok) { total++; if (ok) pass++; flat.push(name + '=' + (ok ? 'PASS' : 'FAIL')); }
count('A.seed', results.small.seedOk);
count('A.panel', results.small.panelOk);
count('A.board', results.small.boardOpenOk && results.small.closeOk && results.small.outsideOk);
count('A.enter', results.small.enterOk);
count('A.determinism', results.small.detOk);
count('A.result', results.small.resultOk);
count('A.shareNative', results.small.shareNativeOk);
count('A.replay', results.small.replayOk);
count('A.leaderboard', results.small.lbOk);
count('A.i18n', results.small.i18nOk.ar && results.small.i18nOk.fr && results.small.i18nOk.es && results.small.i18nOk.en);
count('B.rollover', results.rollover.ok);
count('C.wide', results.wide.ok);

const errs = [].concat(results.small.errors, results.rollover.errors, results.wide.errors);
const detail = {
  seedOk: results.small.seedOk,
  seed: { mon: results.small.seed.mon, next: results.small.seed.next },
  panelOk: results.small.panelOk, m0: { title: results.small.m0.title, sub: results.small.m0.sub, best: results.small.m0.best, left: results.small.m0.left, btn: results.small.m0.btn },
  board: { openOk: results.small.boardOpenOk, closeOk: results.small.closeOk, outsideOk: results.small.outsideOk, b0: results.small.b0 },
  inRun: results.small.inRun, enterOk: results.small.enterOk, detOk: results.small.detOk, det: results.small.det,
  resultOk: results.small.resultOk, o1: results.small.o1, e1: results.small.e1, saved1: results.small.saved1,
  share: { sh1: { shared: results.small.sh1.shared, copied: results.small.sh1.copied, label: results.small.sh1.label, last: results.small.sh1.last }, back: results.small.sh1b, expected: results.small.expectedShare, ok: results.small.shareNativeOk },
  replay: { again: results.small.again, m1: { best: results.small.m1.best, title: results.small.m1.title }, ok: results.small.replayOk },
  lb: { len: results.small.lb.len, best: results.small.lb.best, sorted: results.small.lb.sorted, scores: results.small.lb.res.map(r => r.s), lines: results.small.lb.lines, fmtTimeOk: results.small.lb.fmtTimeOk, ok: results.small.lbOk },
  i18nOk: results.small.i18nOk, langs: { ar: results.small.langs.ar, fr: results.small.langs.fr, es: results.small.langs.es, en: results.small.langs.en },
  rollover: results.rollover,
  wide: { ok: results.wide.ok, panelOk: results.wide.panelOk, boardOk: results.wide.boardOk, enterOk: results.wide.enterOk, shareCopyOk: results.wide.shareCopyOk, o: results.wide.o, e: results.wide.e, sh: results.wide.sh, copied: results.wide.sh.copied }
};
console.log(JSON.stringify(detail, null, 1));
console.log('errors:', errs.length, errs.slice(0, 5));
console.log('RESULT ' + pass + '/' + total + ' PASS  ' + flat.join(' '));
process.exit(pass === total && errs.length === 0 ? 0 : 1);
