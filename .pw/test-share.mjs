// Mission 6 — result share card + honest result goal line.
// Runs on 412x915 and 1280x800:
//   A. desktop (no Web Share): SHARE makes a real 1080x1080 PNG, downloads it,
//      verifies the PNG header + size, the card meta (SAKKA LABS, stage, score,
//      best, equipped ship), the "CARD SHARED xN" label and laserdash.shared.v1
//   B. phone (Web Share with files): SHARE calls navigator.share({ files }) with
//      a real image/png file, counter bumps, cancel does not bump
//   C. result goal line: locked profile (finish N stages to unlock the dock),
//      next stage with a saved best (pts to beat), next stage with no best,
//      loss (same stage), non-campaign (real next goal), Arabic
//   D. no login prompt / no dialog, zero console errors
import { chromium } from 'playwright';
import fs from 'fs';

const ROOT = '/workspace/chats/e719b47b772d575f6b21b24b';
const OUT = `${ROOT}/shots`;
const BASE = 'http://127.0.0.1:8123/index.html?x=share';

function seedScript(cfg) {
  return (cfg) => {
    if (window.top !== window) return;
    try {
      localStorage.clear();
      localStorage.setItem('laserdash.coins.v1', '400');
      localStorage.setItem('laserdash.skins.v1', JSON.stringify({ owned: { v1a: true, v1b: true, cyan: true, pulse: true }, equipped: cfg.equipped || 'v1b' }));
      localStorage.setItem('laserdash.upgrades.v1', JSON.stringify({ fire: 1, shield: 1, magnet: 1, speed: 1 }));
      localStorage.setItem('laserdash.levels.v1', JSON.stringify(cfg.levels));
      localStorage.setItem('laserdash.lang.v1', cfg.lang || 'en');
      localStorage.setItem('laserdash.help.v1', '1');
      localStorage.setItem('laserdash.ouch.v1', '1');
      localStorage.setItem('laserdash.gate.v1', '1');
      localStorage.setItem('laserdash.tutorial.v1', '1');
      localStorage.setItem('laserdash.firstfly.v1', '1');
    } catch (e) { /* ignore */ }
  };
}

// stubs installed before the page scripts: mobile share (file) and dialog spies
function shareStubScript(mode) {
  return (mode) => {
    if (window.top !== window) return;
    window.__dialogs = [];
    window.__shared = { calls: [], downloads: 0 };
    const sp = window.prompt, sa = window.alert, sc = window.confirm;
    window.prompt = function () { window.__dialogs.push('prompt'); return null; };
    window.alert = function () { window.__dialogs.push('alert'); };
    window.confirm = function () { window.__dialogs.push('confirm'); return false; };
    void sp; void sa; void sc;
    if (mode === 'file') {
      const shareFn = function (data) {
        const f = data && data.files && data.files[0];
        window.__shared.calls.push({
          title: data && data.title, text: data && data.text, url: data && data.url,
          hasFiles: !!(data && data.files && data.files.length),
          fileCount: (data && data.files && data.files.length) || 0,
          fileName: f ? f.name : '', fileType: f ? f.type : '', fileSize: f ? f.size : 0
        });
        if (window.__shareReject) {
          const err = new Error('cancel');
          err.name = 'AbortError';
          return Promise.reject(err);
        }
        return Promise.resolve();
      };
      try { Object.defineProperty(navigator, 'share', { value: shareFn, configurable: true }); } catch (e) { navigator.share = shareFn; }
      try { Object.defineProperty(navigator, 'canShare', { value: function (d) { return !!(d && d.files && d.files.length); }, configurable: true }); } catch (e) { navigator.canShare = function (d) { return !!(d && d.files && d.files.length); }; }
      try { Object.defineProperty(navigator, 'share', { value: shareFn, configurable: true, writable: true }); } catch (e) { /* ignore */ }
    } else {
      try { Object.defineProperty(navigator, 'share', { value: undefined, configurable: true, writable: true }); } catch (e) { /* ignore */ }
      try { Object.defineProperty(navigator, 'canShare', { value: undefined, configurable: true, writable: true }); } catch (e) { /* ignore */ }
    }
    // count anchor downloads too (the real download event is checked separately)
    const click = HTMLAnchorElement.prototype.click;
    HTMLAnchorElement.prototype.click = function () {
      if (this.hasAttribute('download')) window.__shared.downloads++;
      return click.apply(this, arguments);
    };
  };
}

const installHarness = () => {
  const DT = 1000 / 60;
  const g = window.__lddGame;
  const sc = g.scene.scenes[0];
  g.loop.sleep();
  window.__gtime = 0;
  window.__step = function (n) {
    for (let i = 0; i < n; i++) {
      window.__gtime += DT;
      sc.sys.sceneUpdate.call(sc, window.__gtime, DT);
    }
  };
};

function pngInfo(buf) {
  if (!buf || buf.length < 24) return null;
  const sig = buf.slice(0, 8).toString('hex');
  if (sig !== '89504e470d0a1a0a') return null;
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20), bytes: buf.length };
}

async function open(browser, w, h, cfg) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, isMobile: w < 600, locale: 'en-US', acceptDownloads: true });
  const page = await ctx.newPage();
  await page.route('**/playgama-bridge.js*', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: '/* off in tests */' }));
  const errors = [];
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('Cross-Origin-Opener-Policy')) errors.push(m.text()); });
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
  await page.addInitScript(shareStubScript(cfg.share || 'none'), cfg.share || 'none');
  await page.addInitScript(seedScript(cfg), cfg);
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => {
    const g = window.__lddGame;
    return g && g.scene && g.scene.scenes[0] && g.scene.scenes[0].ship && window.LDD.share && window.LDD.feel && window.LDD.resultGoal;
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

async function cleanPicker(page) {
  await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    if (sc.cardPickerOpen && sc.hideCardPicker) sc.hideCardPicker();
    window.__step(20);
  });
}

async function winLevel(page, n) {
  await page.evaluate((n) => {
    const sc = window.__lddGame.scene.scenes[0];
    sc.startLevel(n);
    sc.introT = 0;
    if (sc.introLayer) sc.introLayer.setVisible(false);
    window.__step(3);
    sc.kills = sc.killTarget;
    for (let i = 0; i < 40 && sc.mode === 'play'; i++) window.__step(1);
  }, n);
  await page.waitForFunction(() => window.LDD.feel.endState().visible, null, { timeout: 8000 });
  await page.waitForTimeout(260);
  await cleanPicker(page);
}

async function loseLevel(page, n) {
  await page.evaluate((n) => {
    const sc = window.__lddGame.scene.scenes[0];
    sc.startLevel(n);
    sc.introT = 0;
    if (sc.introLayer) sc.introLayer.setVisible(false);
    window.__step(2);
    let guard = 0;
    while (sc.mode === 'play' && guard++ < 20) {
      sc.invulnMs = 0;
      sc.damagePlayer(window.LDD.HIT_DMG, sc.ship.x, sc.ship.y);
    }
  }, n);
  await page.waitForFunction(() => window.LDD.feel.endState().visible, null, { timeout: 8000 });
  await page.waitForTimeout(260);
  await cleanPicker(page);
}

async function clickShare(page) {
  await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const es = window.LDD.feel.endState();
    const b = es.buttons.find(x => x.visible && /^(SHARE|CARD SHARED|\u0634\u0627\u0631\u0643|\u0634\u0627\u0631\u0643\u062A)/.test(x.label));
    sc.clickButtons({ x: b.x, y: b.y + (sc.uiOff || 0) }, sc.uiOff || 0);
  });
}

async function readEnd(page) {
  return page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const cfg = sc._runEnd;
    return {
      es: window.LDD.feel.endState(),
      goalY: cfg.goalT.y, stageY: cfg.stage.y, titleY: cfg.title.y,
      goalVisible: cfg.goalT.visible, goalSize: parseFloat(cfg.goalT.style.fontSize), goalWidth: cfg.goalT.width,
      screenW: window.LDD.W,
      result: window.LDD.resultGoal(sc, cfg.layout ? cfg.layout.win : true),
      shared: window.__shared, dialogs: window.__dialogs,
      loginText: /login|sign[ -]?in|تسجيل الدخول|إنشاء حساب/i.test(document.body.innerText || '')
    };
  });
}

const results = [];
function check(name, pass, detail) {
  results.push({ name, pass: !!pass, detail });
  console.log((pass ? 'PASS ' : 'FAIL ') + name + (detail !== undefined ? '  ' + JSON.stringify(detail) : ''));
}

const LOCKED = { unlocked: 1, stars: {}, best: {} };
const OPEN = { unlocked: 4, stars: { 1: 3, 2: 3, 3: 3 }, best: { 2: { s: 1200, t: 3 }, 4: { s: 500, t: 2 } } };
const NOBEST = { unlocked: 4, stars: { 1: 3, 2: 3, 3: 3 }, best: {} };

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });

for (const [w, h, tag] of [[412, 915, '412'], [1280, 800, '1280']]) {
  /* ================= A. desktop: download path + goal lines ================= */
  {
    const { ctx, page, errors } = await open(browser, w, h, { levels: OPEN, equipped: 'v1b', share: 'none' });
    const names = await page.evaluate(() => ({
      l2: window.LDD.LEVELS[1].name, l4: window.LDD.LEVELS[3].name,
      ship: window.LDD.equippedSkin().name, shipId: window.LDD.equippedSkin().id,
      systems: window.LDD.systemsUnlocked()
    }));
    check(tag + ' seed: profile unlocked, v1b ship equipped', names.systems === true && names.shipId === 'v1b' && /CATAMARAN/i.test(names.ship), names);

    // --- goal: win stage 3 -> next stage 4 with a saved best (500 -> 501 to beat)
    await winLevel(page, 3);
    let r = await readEnd(page);
    const exp3 = 'NEXT STAGE: 4 ' + names.l4 + ' \u2014 501 PTS TO BEAT';
    check(tag + ' goal after L3 win: next stage 4 with real best (500 -> 501 pts to beat)',
      r.es.title === 'LEVEL CLEAR' && r.es.goalEn === exp3 && r.es.goal === exp3 && r.result.en === exp3 &&
      r.es.goalInfo.kind === 'next' && r.es.goalInfo.target === 4 && r.es.goalInfo.best === 500 && r.es.goalInfo.value === 501 &&
      r.result.value === 501 && r.result.ready === true,
      { goal: r.es.goal, exp: exp3, info: r.es.goalInfo });

    check(tag + ' goal line sits on the card: under the stage line, above the rule, visible, fits the panel',
      r.goalVisible === true && r.goalY > r.stageY && r.goalY > r.titleY && r.goalY < 145 && r.goalWidth <= r.screenW - 50,
      { goalY: r.goalY, stageY: r.stageY, width: r.goalWidth, size: r.goalSize });

    check(tag + ' result card has a SHARE button (label SHARE)',
      r.es.share.visible === true && r.es.share.en === 'SHARE' && r.es.share.label === 'SHARE' && r.es.share.icon === true,
      r.es.share);

    await shot(page, `m6-result-goal-${tag}`);

    // --- SHARE -> PNG download
    const before = await page.evaluate(() => ({ count: window.LDD.share.count(), key: window.LDD.safeGet('laserdash.shared.v1', null) }));
    const dlPromise = page.waitForEvent('download', { timeout: 20000 });
    await clickShare(page);
    const dl = await dlPromise;
    const file = `${OUT}/m6-card-${tag}.png`;
    await dl.saveAs(file);
    const info = pngInfo(fs.readFileSync(file));
    check(tag + ' SHARE (no Web Share) downloads a real PNG 1080x1080 with bytes > 0',
      info && info.w === 1080 && info.h === 1080 && info.bytes > 20000 && dl.suggestedFilename() === 'lazer-dodge-card.png',
      { info, name: dl.suggestedFilename(), file });

    const after = await page.evaluate(async () => {
      await new Promise(r => setTimeout(r, 250));
      const sc = window.__lddGame.scene.scenes[0];
      const st = window.LDD.share.state();
      const es = window.LDD.feel.endState();
      return {
        st, esShare: es.share, key: window.LDD.safeGet('laserdash.shared.v1', null),
        cfg: { goalEn: window.LDD.feel.endState().goalEn, best: es.best, score: es.score, stage: es.stage },
        lastDataUrlPrefix: st.last && st.last.card ? st.last.card.dataUrl.slice(0, 22) : '',
        downloads: window.__shared.downloads, calls: window.__shared.calls.length, dialogs: window.__dialogs
      };
    });
    check(tag + ' card meta: SAKKA LABS, stage, score, best, equipped ship, link, no login',
      after.st.last && after.st.last.meta &&
      after.st.last.meta.brand === 'SAKKA LABS' && after.st.last.meta.game === 'LASER DODGE & DASH' &&
      /^STAGE 3 \u00B7 /.test(after.st.last.meta.stage) && after.st.last.meta.score === after.cfg.score &&
      /^BEST \d/.test(after.cfg.best) && after.st.last.meta.ship === names.ship && after.st.last.meta.shipId === 'v1b' &&
      after.st.last.meta.logoLoaded === true && after.st.last.meta.shipLoaded === true &&
      after.st.last.meta.url === 'https://samisam8.github.io/Lazer_game/' &&
      after.st.last.meta.width === 1080 && after.st.last.meta.height === 1080 && after.st.last.meta.login === false,
      { meta: after.st.last && after.st.last.meta });

    check(tag + ' card blob: 1080x1080 PNG bytes match the downloaded file, data URL is a PNG',
      after.st.last.w === 1080 && after.st.last.h === 1080 && after.st.last.bytes === info.bytes &&
      after.st.last.card.w === 1080 && after.st.last.card.h === 1080 &&
      after.lastDataUrlPrefix === 'data:image/png;base64,',
      { bytes: after.st.last.bytes, fileBytes: info.bytes, prefix: after.lastDataUrlPrefix });

    check(tag + ' SHARE bumps the local counter: laserdash.shared.v1 = 1, label CARD SHARED x1',
      before.count === 0 && after.key === '1' && after.st.count === 1 && after.st.last.mode === 'download' &&
      after.st.last.downloaded === true && after.esShare.label === 'CARD SHARED \u00d71' &&
      after.esShare.en === 'CARD SHARED \u00d71' && after.esShare.count === 1 && after.downloads === 1,
      { key: after.key, label: after.esShare.label, mode: after.st.last.mode });

    check(tag + ' no login text, no prompt/alert/confirm during share',
      after.dialogs.length === 0 && after.calls === 0 && r.loginText === false && r.es.share.state.login === false,
      { dialogs: after.dialogs, loginText: r.loginText });

    // second share: counter 2
    const dl2Promise = page.waitForEvent('download', { timeout: 20000 });
    await clickShare(page);
    const dl2 = await dl2Promise;
    await dl2.saveAs(`${OUT}/m6-card2-${tag}.png`);
    await page.waitForTimeout(200);
    const two = await page.evaluate(() => ({
      st: window.LDD.share.state(), key: window.LDD.safeGet('laserdash.shared.v1', null),
      es: window.LDD.feel.endState().share, count: window.__shared.downloads
    }));
    check(tag + ' second SHARE: counter 2, label CARD SHARED x2, key stored as 2',
      two.key === '2' && two.st.count === 2 && two.es.label === 'CARD SHARED \u00d72' && two.es.en === 'CARD SHARED \u00d72' && two.count === 2,
      { key: two.key, label: two.es.label, count: two.count });

    // --- goal: win stage 1 -> next stage 2 with real best 1200 -> 1201
    await winLevel(page, 1);
    r = await readEnd(page);
    const exp1 = 'NEXT STAGE: 2 ' + names.l2 + ' \u2014 1,201 PTS TO BEAT';
    check(tag + ' goal after L1 win: next stage 2 with real best 1200 -> 1,201 pts to beat',
      r.es.goalEn === exp1 && r.es.goal === exp1 && r.es.goalInfo.target === 2 && r.es.goalInfo.best === 1200 && r.result.value === 1201,
      { goal: r.es.goal, exp: exp1, info: r.es.goalInfo });

    // --- goal: loss on stage 2 -> same stage, best 1200 -> 1,201
    await loseLevel(page, 2);
    r = await readEnd(page);
    check(tag + ' goal after L2 loss: retry stage 2, 1,201 pts to beat its best',
      r.es.title === 'SHIP DOWN' && r.es.goalEn === exp1 && r.es.goalInfo.kind === 'next' && r.es.goalInfo.target === 2 &&
      r.es.goalInfo.best === 1200 && r.result.value === 1201,
      { goal: r.es.goal, title: r.es.title, info: r.es.goalInfo });

    // --- goal: non-campaign (endless) -> real next goal from LDD.goal.compute()
    const nc = await page.evaluate(() => {
      const sc = window.__lddGame.scene.scenes[0];
      sc.campaign = false; sc.levelNum = 0; sc.levelDef = null; sc.weekly = false; sc.daily = false;
      window.LDD.feel.show(false, 'lives');
      const es = window.LDD.feel.endState();
      const g = window.LDD.goal.compute();
      return { goal: es.goal, goalEn: es.goalEn, kind: es.goalInfo && es.goalInfo.kind, goalKind: g.kind, text: g.text, stateText: g.text };
    });
    check(tag + ' goal outside campaign: real next goal from LDD.goal.compute()',
      nc.kind === 'goal' && nc.goal === 'NEXT GOAL: ' + nc.text && nc.goalEn === 'NEXT GOAL: ' + nc.text && nc.text.length > 0,
      { goal: nc.goal, kind: nc.kind });

    // --- Arabic goal + card text stays English on the card
    await page.evaluate(() => window.LDD.setLang('ar'));
    await winLevel(page, 3);
    r = await readEnd(page);
    const arGoal = await page.evaluate(() => {
      const sc = window.__lddGame.scene.scenes[0];
      return window.LDD.resultGoal(sc, true).text;
    });
    check(tag + ' Arabic result: goal line is the Arabic next-stage line, same real numbers',
      /^\u0627\u0644\u0645\u0631\u062d\u0644\u0629 \u0627\u0644\u062c\u0627\u064a\u0629: 4 /.test(r.es.goal) &&
      r.es.goal.indexOf('501') >= 0 && r.es.goal === arGoal && r.es.goalEn === exp3 &&
      r.es.goalInfo.target === 4 && r.es.goalInfo.value === 501,
      { goal: r.es.goal, exp: exp3 });
    await shot(page, `m6-result-goal-ar-${tag}`);
    await page.evaluate(() => window.LDD.setLang('en'));

    check(tag + ' zero console errors (A)', errors.length === 0, errors);
    await ctx.close();
  }

  /* ================= B. fresh locked profile: unlock line ================= */
  {
    const { ctx, page, errors } = await open(browser, w, h, { levels: LOCKED, equipped: 'v1a', share: 'none' });
    await winLevel(page, 1);
    const r = await readEnd(page);
    const sysBefore = await page.evaluate(() => window.LDD.systemsUnlocked());
    check(tag + ' fresh profile after L1 win: "FINISH 1 MORE STAGE TO UNLOCK THE DOCK" (systems still locked)',
      r.es.title === 'LEVEL CLEAR' && r.es.goalEn === 'FINISH 1 MORE STAGE TO UNLOCK THE DOCK' &&
      r.es.goal === 'FINISH 1 MORE STAGE TO UNLOCK THE DOCK' && r.es.goalInfo.kind === 'unlock' &&
      r.es.goalInfo.value === 1 && r.es.goalInfo.ready === false && sysBefore === false,
      { goal: r.es.goal, info: r.es.goalInfo, systems: sysBefore });
    await shot(page, `m6-result-locked-${tag}`);

    // win stage 2: systems unlock now -> the line switches to the real next stage
    await winLevel(page, 2);
    const r2 = await readEnd(page);
    const sysAfter = await page.evaluate(() => window.LDD.systemsUnlocked());
    check(tag + ' after L2 win the dock unlock line is gone and the next-stage line shows (truthful switch)',
      sysAfter === true && r2.es.goalInfo.kind === 'next' && r2.es.goalInfo.target === 3 &&
      r2.es.goalEn === 'NEXT STAGE: 3 ' + (await page.evaluate(() => window.LDD.LEVELS[2].name)) + ' \u2014 NO BEST YET',
      { goal: r2.es.goal, info: r2.es.goalInfo, systems: sysAfter });
    check(tag + ' zero console errors (B)', errors.length === 0, errors);
    await ctx.close();
  }

  /* ================= C. phone: Web Share with the PNG file ================= */
  {
    const { ctx, page, errors } = await open(browser, w, h, { levels: NOBEST, equipped: 'v1b', share: 'file' });
    const names = await page.evaluate(() => ({ l4: window.LDD.LEVELS[3].name, ship: window.LDD.equippedSkin().name }));
    await winLevel(page, 3);
    let r = await readEnd(page);
    const expNoBest = 'NEXT STAGE: 4 ' + names.l4 + ' \u2014 NO BEST YET';
    check(tag + ' goal with no saved best on the next stage: "NEXT STAGE: 4 ... — NO BEST YET"',
      r.es.goalEn === expNoBest && r.es.goal === expNoBest && r.es.goalInfo.kind === 'next' &&
      r.es.goalInfo.best === 0 && r.es.goalInfo.value === 0 && r.es.goalInfo.target === 4 && r.result.ready === true,
      { goal: r.es.goal, info: r.es.goalInfo });

    await clickShare(page);
    await page.waitForTimeout(500);
    const sh = await page.evaluate(() => ({
      shared: window.__shared, st: window.LDD.share.state(), es: window.LDD.feel.endState().share,
      key: window.LDD.safeGet('laserdash.shared.v1', null), dialogs: window.__dialogs,
      pngDim: (() => { const l = window.LDD.share.last(); return l && l.card ? [l.card.w, l.card.h, l.card.bytes] : null; })(),
      shareError: (window.LDD.share.last() || {}).shareError || '', canShareType: typeof navigator.canShare, shareType: typeof navigator.share, canRes: (() => { try { return navigator.canShare({ files: [new File([new Blob([new Uint8Array(10)], { type: 'image/png' })], 'a.png', { type: 'image/png' })] }); } catch (e) { return String(e); } })()
    }));
    const call = sh.shared.calls[0];
    check(tag + ' Web Share API gets the PNG file: navigator.share({ files: [image/png 1080 card] })',
      sh.shared.calls.length === 1 && sh.shared.downloads === 0 && call.hasFiles === true && call.fileCount === 1 &&
      call.fileName === 'lazer-dodge-card.png' && call.fileType === 'image/png' && call.fileSize > 20000 &&
      call.title === 'Laser Dodge & Dash' && /stage 3/i.test(call.text) &&
      sh.st.last.mode === 'share' && sh.st.last.shared === true && sh.st.last.fileShared === true &&
      sh.pngDim && sh.pngDim[0] === 1080 && sh.pngDim[1] === 1080 && sh.pngDim[2] === call.fileSize,
      { call, downloads: sh.shared.downloads, mode: sh.st.last.mode, pngDim: sh.pngDim, shareError: sh.shareError, canShareType: sh.canShareType, shareType: sh.shareType, canRes: sh.canRes });

    check(tag + ' after file share: counter 1, label CARD SHARED x1, key laserdash.shared.v1 = 1',
      sh.key === '1' && sh.st.count === 1 && sh.es.label === 'CARD SHARED \u00d71' && sh.es.count === 1,
      { key: sh.key, label: sh.es.label, count: sh.st.count });

    await shot(page, `m6-result-shared-${tag}`);

    // cancel: no bump, no download
    const cancel = await page.evaluate(async () => {
      window.__shareReject = true;
      const sc = window.__lddGame.scene.scenes[0];
      const es = window.LDD.feel.endState();
      const b = es.buttons.find(x => x.visible && /^(SHARE|CARD SHARED|\u0634\u0627\u0631\u0643)/.test(x.label));
      sc.clickButtons({ x: b.x, y: b.y + (sc.uiOff || 0) }, sc.uiOff || 0);
      await new Promise(r => setTimeout(r, 400));
      window.__shareReject = false;
      const l = window.LDD.share.last();
      return { key: window.LDD.safeGet('laserdash.shared.v1', null), count: window.LDD.share.count(), cancelled: !!l.cancelled, mode: l.mode, downloads: window.__shared.downloads };
    });
    check(tag + ' cancelled share: no counter bump, no download, marked cancelled',
      cancel.key === '1' && cancel.count === 1 && cancel.cancelled === true && cancel.downloads === 0,
      cancel);

    // Arabic: label + counter in Arabic
    await page.evaluate(() => window.LDD.setLang('ar'));
    await winLevel(page, 3);
    r = await readEnd(page);
    const arNoBest = 'المرحلة الجاية: 4 ' + names.l4 + ' — ما عندكش رقم بعد';
    check(tag + ' Arabic no-best line: "المرحلة الجاية: 4 ... — ما عندكش رقم بعد"',
      r.es.goal === arNoBest && r.es.goalEn === expNoBest && r.es.goalInfo.best === 0,
      { goal: r.es.goal, exp: arNoBest });
    await clickShare(page);
    await page.waitForTimeout(500);
    const arShare = await page.evaluate(() => ({
      key: window.LDD.safeGet('laserdash.shared.v1', null), st: window.LDD.share.count(),
      es: window.LDD.feel.endState().share, calls: window.__shared.calls.length
    }));
    check(tag + ' Arabic share: label "شاركت بطاقتك ×2", counter 2',
      arShare.key === '2' && arShare.st === 2 && /^شاركت بطاقتك ×2$/.test(arShare.es.label) && arShare.calls === 3,
      { key: arShare.key, label: arShare.es.label, calls: arShare.calls });
    check(tag + ' zero console errors (C)', errors.length === 0, errors);
    await ctx.close();
  }
}

await browser.close();
fs.writeFileSync(`${OUT}/share-result.json`, JSON.stringify(results, null, 2));
const passed = results.filter(r => r.pass).length;
console.log(`\n${passed}/${results.length} checks passed`);
console.log(results.every(r => r.pass) ? 'ALL PASS' : 'FAIL');
process.exit(results.every(r => r.pass) ? 0 : 1);
