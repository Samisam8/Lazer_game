/* ============================================================================
 *  Piece 29 — LEGENDARY SHIP OF THE MONTH test
 *  A. 412x915: showroom panel in NEON SHIPYARD (LEGENDARY SHIP, ship name,
 *     THIS MONTH ONLY, days left, +10% coins, UNLOCK); no rewarded ->
 *     button hidden + "Not available now"; dismiss / reject -> nothing;
 *     rewarded finish -> owned + equipped + sprite in play + save key
 *     laserdash.legendary.v1; reload keeps it; month seed is fixed and the
 *     next month gives another ship while old ships stay owned/equippable;
 *     +10% run coins only with the legendary ship (score, stars same);
 *     i18n ar/fr/es/en; 0 console errors.
 *  B. 1280x800: wide panel + unlock + ship in play.
 *  Run:  node test-legendary.mjs   (server on 127.0.0.1:8123 = dist/game)
 * ========================================================================== */
import { chromium } from 'playwright';

const BASE = 'http://127.0.0.1:8123/index.html?x=legendary';
const OUT = '/workspace/chats/e719b47b772d575f6b21b24b/shots';

const PNG = {
  leg_cyan: 'lg3_astral_leviathan', leg_gold: 'lg1_solar_emperor', leg_violet: 'lg2_void_sovereign'
};
const NAME = {
  leg_cyan: 'ASTRAL LEVIATHAN', leg_gold: 'SOLAR EMPEROR', leg_violet: 'VOID SOVEREIGN'
};

function seedScript(opt) {
  return (o) => {
    if (window.top !== window) return;
    try {
      if (localStorage.getItem('__lg_seeded')) return;
      localStorage.setItem('__lg_seeded', '1');
      localStorage.setItem('laserdash.coins.v1', '0');
      localStorage.setItem('laserdash.skins.v1', JSON.stringify({ owned: { v1a: true }, equipped: 'v1a' }));
      localStorage.setItem('laserdash.upgrades.v1', JSON.stringify({ fire: 0, shield: 0, magnet: 0, speed: 0 }));
      localStorage.setItem('laserdash.levels.v1', JSON.stringify({ unlocked: 110, stars: {}, best: {} }));
      localStorage.setItem('laserdash.lang.v1', o.lang || 'en');
      localStorage.setItem('laserdash.flash.v1', '0');
      localStorage.setItem('laserdash.help.v1', '1');
      localStorage.setItem('laserdash.ouch.v1', '1');
      localStorage.setItem('laserdash.tutorial.v1', '1');
      localStorage.setItem('laserdash.firstfly.v1', '1');
      localStorage.setItem('laserdash.tips.v1', JSON.stringify({ mini: 1, hex: 1, eye: 1 }));
      // today's missions fixed to three neutral ones, so no mission coin payout
      // lands in the middle of the coin-bonus checks
      const d = new Date();
      const p2 = (n) => (n < 10 ? '0' : '') + n;
      const day = d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
      localStorage.setItem('laserdash.missions.v1', JSON.stringify({
        d: day,
        list: [
          { id: 'kill', t: 25, p: 0, done: 0, c: 0 },
          { id: 'orb', t: 20, p: 0, done: 0, c: 0 },
          { id: 'graze', t: 13, p: 0, done: 0, c: 0 }
        ],
        w: { k: '', p: 0, c: 0 }
      }));
    } catch (e) { /* ignore */ }
  };
}

// A controllable rewarded-ad double.  window.__ad.mode:
//   'finish'  -> rewardedBreak resolves true
//   'dismiss' -> resolves false
//   'reject'  -> rejects
function pokiStub() {
  window.__ad = { mode: 'finish', calls: 0 };
  window.PokiSDK = {
    init: function () { return Promise.resolve(); },
    gameLoadingFinished: function () {},
    gameplayStart: function () {},
    gameplayStop: function () {},
    commercialBreak: function () { return Promise.resolve(); },
    rewardedBreak: function () {
      window.__ad.calls++;
      var mode = window.__ad.mode;
      if (mode === 'reject') return Promise.reject(new Error('ad error'));
      return new Promise(function (resolve) { setTimeout(function () { resolve(mode === 'finish'); }, 120); });
    }
  };
}

async function ready(page) {
  await page.waitForFunction(() => {
    const g = window.__lddGame;
    const sc = g && g.scene && g.scene.scenes[0];
    return sc && sc.ship && window.LDD.legendary && window.LDD.shipyard && window.LDD.legendary.state &&
      window.LDD.setLang && window.LDD.shipKey &&
      sc.textures.exists(window.LDD.shipKey('leg_cyan'));
  }, null, { timeout: 45000 });
  await page.waitForTimeout(900);
  await page.evaluate(seedHelpers);
  // the ad SDK may still be initialising; wait for rewarded availability
  await page.waitForFunction(() => !!(window.LDD.ads && window.LDD.ads.rewardedAvailable && window.LDD.ads.rewardedAvailable()), null, { timeout: 8000 }).catch(() => {});
}

async function open(browser, w, h, opt = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, isMobile: w < 600, locale: 'en-US' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('Cross-Origin-Opener-Policy')) errors.push(m.text()); });
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
  await page.route('**/poki-sdk.js*', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: '/* stub */' }));
  await page.addInitScript(pokiStub);
  await page.addInitScript(seedScript(opt), opt);
  await page.goto(BASE + '&t=' + Date.now(), { waitUntil: 'load' });
  await ready(page);
  return { ctx, page, errors };
}

function seedHelpers() {
  const sc = window.__lddGame.scene.scenes[0];
  const L = window.LDD;
  if (sc.helpOpen) sc.hideHelp();
  if (sc.nameOpen) sc.closeName();
  if (sc.introCard) sc.closeIntro();
  if (sc.gateLayer) sc.closeGate(false);
  if (sc.settingsOpen) sc.closeSettings();
  const DT = 1000 / 60;
  const g = window.__lddGame;
  g.loop.sleep();
  window.__gtime = performance.now();
  window.__step = function (n) {
    for (let i = 0; i < n; i++) {
      window.__gtime += DT;
      sc.sys.sceneUpdate.call(sc, window.__gtime, DT);
    }
  };
  window.__hideEnd = function () {
    if (sc._runEnd) { sc.tweens.killTweensOf(sc._runEnd.layer); sc._runEnd.layer.setVisible(false).setAlpha(0); }
    if (sc._endTimer) { clearTimeout(sc._endTimer); sc._endTimer = 0; }
    sc._endSeq = (sc._endSeq || 0) + 1;
    sc._runEndActive = false;
    if (sc.resultLayer) sc.resultLayer.setVisible(false).setAlpha(0);
  };
  window.__protect = function () {
    sc.invulnMs = 1e6; sc.fireCd = 1e9; if (sc.power) sc.power.shield = 999;
  };
  window.__openShop = function (tab) {
    if (L.shipyard.isOpen()) L.shipyard.setTab(tab || 'showroom');
    else { sc.openSkins(); L.shipyard.setTab(tab || 'showroom'); }
  };
  window.__runStart = function (daily) {
    if (L.shipyard.isOpen()) L.shipyard.close();
    window.__hideEnd();
    sc.showMenu(); window.__step(1);
    sc.startGame(!!daily);
    window.__step(1);
    sc.introT = 0; if (sc.introLayer) sc.introLayer.setVisible(false);
    window.__step(1);
    window.__protect();
    if (sc.nameOpen) sc.closeName();
    sc.autoFire = false; sc.fireHeld = false;
    sc.spawnTimer = 999; sc.orbTimer = 999; sc.laserTimer = 999;
    sc.enemies.length = 0;
    window.__step(1);
  };
  window.__campStart = function (lvl) {
    if (L.shipyard.isOpen()) L.shipyard.close();
    window.__hideEnd();
    sc.showMenu(); window.__step(1);
    sc.startLevel(lvl); window.__step(1);
    sc.introT = 0; if (sc.introLayer) sc.introLayer.setVisible(false);
    window.__step(1);
    window.__protect();
    if (sc.nameOpen) sc.closeName();
    sc.autoFire = false; sc.fireHeld = false;
    sc.spawnTimer = 999; sc.laserTimer = 999;
    sc.enemies.length = 0;
    window.__step(1);
  };
  window.__card = function () {
    const c = sc._runEnd;
    if (!c) return null;
    return {
      active: !!sc._runEndActive, visible: !!(c.layer && c.layer.visible),
      title: c.title ? c.title.text : '', score: c.score ? c.score.text : '',
      coins: c.coins ? c.coins.text : '', coinVal: c.coinVal || 0,
      stage: c.stage ? c.stage.text : '', best: c.best ? c.best.text : ''
    };
  };
  window.__leg = function () {
    const root = document.getElementById('shipyard');
    const q = (s) => root && root.querySelector(s);
    const txt = (s) => { const el = q(s); return el ? el.textContent.trim() : null; };
    const btn = q('.sy-leg-btn');
    const st = L.legendary.state();
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem('laserdash.legendary.v1') || 'null'); } catch (e) { raw = null; }
    return {
      open: !!(root && root.classList.contains('open')),
      tab: L.shipyard.state.tab,
      card: !!q('.sy-leg-card'),
      legId: q('.sy-leg-card') ? q('.sy-leg-card').getAttribute('data-leg') : null,
      kicker: txt('.sy-leg-kicker'), only: txt('.sy-leg-only'), name: txt('.sy-leg-name'),
      stats: txt('.sy-leg-stats'), bonus: txt('.sy-leg-bonus'), days: txt('.sy-leg-days'),
      img: q('.sy-leg-img i') ? q('.sy-leg-img i').style.backgroundImage : '',
      hasBtn: !!btn, btn: btn ? btn.textContent.trim() : null,
      btnAct: btn ? btn.getAttribute('data-act') : null, btnDisabled: btn ? btn.disabled : null,
      note: txt('.sy-leg-note'),
      mine: Array.from(root.querySelectorAll('.sy-leg-chip')).map(e => ({
        id: e.getAttribute('data-id'), text: e.textContent.trim(), disabled: e.disabled
      })),
      equipped: L.profile.equipped,
      owned: Object.keys(L.profile.owned).filter(k => L.profile.owned[k]),
      art: sc.shipArtKey || '', artVisible: !!(sc.shipArt && sc.shipArt.visible),
      shipTex: !!(sc.textures.exists(L.shipKey(L.profile.equipped))),
      state: st, raw
    };
  };
}

async function waitCard(page) {
  await page.waitForFunction(() => {
    const sc = window.__lddGame.scene.scenes[0];
    return sc._runEndActive && sc._runEnd && sc._runEnd.layer.visible;
  }, null, { timeout: 8000 });
  await page.evaluate(() => window.__lddGame.loop.wake());
  try {
    await page.waitForFunction(() => {
      const sc = window.__lddGame.scene.scenes[0];
      const c = sc._runEnd;
      return !!(c && c.layer.visible && c.layer.alpha >= 0.97);
    }, null, { timeout: 9000 });
  } catch (e) { /* slow frame under load */ }
  await page.waitForTimeout(160);
  await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    if (sc.nameOpen) sc.closeName();
    window.__lddGame.loop.sleep();
  });
}

async function shot(page, name) {
  await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    if (sc.nameOpen) sc.closeName();
    window.__lddGame.loop.wake();
  });
  await page.waitForTimeout(700);
  await page.evaluate(() => window.__lddGame.loop.sleep());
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
  const cur0 = await page.evaluate(() => {
    const L = window.LDD;
    const d = new Date();
    const expDays = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate() - d.getUTCDate();
    const expMonth = d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0');
    const c = L.legendary.current();
    return {
      c: { id: c.id, name: c.name, month: c.month, daysLeft: c.daysLeft, owned: c.owned, available: c.available, bonus: c.coinBonus },
      expDays, expMonth, mul: L.coinMul(), bonus0: L.coinBonus(100), order: L.legendary.ORDER,
      pickNow: L.legendary.pickForMonth(expMonth), pickNow2: L.legendary.pickForMonth(expMonth),
      state0: L.legendary.state()
    };
  });

  // ---- 1. showroom panel ----------------------------------------------------
  const panel = await page.evaluate(() => {
    window.__openShop('showroom');
    return window.__leg();
  });
  await page.waitForTimeout(200);
  await shot(page, 'legend-panel-412');
  const c = cur0.c;
  const panelOk = cur0.order.length >= 3 && cur0.order.indexOf(c.id) >= 0 && c.name === NAME[c.id] &&
    c.month === cur0.expMonth && c.daysLeft === cur0.expDays && c.owned === false && c.available === true &&
    c.bonus === 0.1 && cur0.pickNow === c.id && cur0.pickNow2 === c.id && cur0.mul === 1 && cur0.bonus0 === 100 &&
    panel.open === true && panel.tab === 'showroom' && panel.card === true && panel.legId === c.id &&
    panel.kicker === 'LEGENDARY SHIP' && panel.only === 'THIS MONTH ONLY' && panel.name === c.name &&
    panel.days === c.daysLeft + ' DAYS LEFT' && panel.bonus === '+10% COINS IN RUNS' &&
    panel.img.indexOf('assets/sprite/legendary/' + PNG[c.id] + '.webp') >= 0 &&
    panel.hasBtn === true && panel.btn === 'UNLOCK' && panel.btnAct === 'unlock' && panel.btnDisabled === false &&
    panel.note === null && panel.mine.length === 0 &&
    panel.raw && panel.raw.month === c.month && panel.raw.owned && Object.keys(panel.raw.owned).length === 0 &&
    panel.state.owned.length === 0 && panel.state.current.id === c.id && panel.state.seen.indexOf(c.month) >= 0;
  check('A.panel', panelOk, { cur0, panel });

  // ---- 2. rewarded not available: button hidden + "Not available now" -------
  const norew = await page.evaluate(async () => {
    const L = window.LDD;
    const fn = window.PokiSDK.rewardedBreak;
    window.PokiSDK.rewardedBreak = undefined;
    L.shipyard.renderLegend();
    const snap = window.__leg();
    const res = await L.legendary.requestUnlock();
    const after = window.__leg();
    window.PokiSDK.rewardedBreak = fn;
    L.shipyard.renderLegend();
    const back = window.__leg();
    return { snap, res, after, back, avail: L.ads.rewardedAvailable() };
  });
  const norewOk = norew.snap.hasBtn === false && norew.snap.btn === null && norew.snap.note === 'Not available now' &&
    norew.snap.state.current.available === false && norew.res === 'unavailable' &&
    norew.after.owned.indexOf(c.id) < 0 && norew.after.equipped === 'v1a' && norew.after.raw &&
    Object.keys(norew.after.raw.owned || {}).length === 0 &&
    norew.back.hasBtn === true && norew.back.btn === 'UNLOCK' && norew.back.note === null && norew.avail === true;
  check('A.norew', norewOk, norew);

  // ---- 3. ad dismissed: nothing changes -------------------------------------
  const dismissRes = await page.evaluate(() => { window.__ad.mode = 'dismiss'; window.__ad.calls = 0; return null; });
  await page.waitForTimeout(60);
  await page.click('.sy-leg-btn');
  await page.waitForTimeout(450);
  const dismiss = await page.evaluate(() => ({ snap: window.__leg(), calls: window.__ad.calls }));
  const dismissOk = dismiss.calls === 1 && dismiss.snap.owned.indexOf(c.id) < 0 && dismiss.snap.equipped === 'v1a' &&
    dismiss.snap.hasBtn === true && dismiss.snap.btn === 'UNLOCK' && dismiss.snap.raw &&
    Object.keys(dismiss.snap.raw.owned || {}).length === 0 && dismiss.snap.state.owned.length === 0 &&
    dismiss.snap.art !== 'sp_legendary_' + PNG[c.id] && dismiss.snap.state.coinMul === 1;
  check('A.dismiss', dismissOk, dismiss);

  // ---- 4. rewarded finished: owned + equipped + sprite in play --------------
  await page.evaluate(() => { window.__ad.mode = 'finish'; window.__ad.calls = 0; });
  await page.click('.sy-leg-btn');
  await page.waitForTimeout(500);
  const unlocked = await page.evaluate(() => ({ snap: window.__leg(), calls: window.__ad.calls, toast: (document.querySelector('.sy-toast') || {}).textContent || '', powned: window.LDD.profile.owned }));
  await shot(page, 'legend-unlocked-412');
  const texKey = 'sp_legendary_' + PNG[c.id];
  const unlockedOk = unlocked.calls === 1 && unlocked.snap.owned.indexOf(c.id) >= 0 &&
    unlocked.snap.equipped === c.id && unlocked.snap.shipTex === true &&
    unlocked.snap.art === texKey && unlocked.snap.hasBtn === true && unlocked.snap.btn === 'EQUIPPED' &&
    unlocked.snap.btnDisabled === true && unlocked.snap.note === null &&
    unlocked.snap.raw && unlocked.snap.raw.month === c.month && unlocked.snap.raw.owned[c.id] === true &&
    unlocked.snap.state.owned.indexOf(c.id) >= 0 && unlocked.snap.state.coinMul === 1.1 &&
    unlocked.toast.indexOf(c.name + ' UNLOCKED') >= 0 &&
    unlocked.powned[c.id] === true;
  check('A.unlock', unlockedOk, unlocked);

  // ---- 5. +10% coins only with the legendary ship ---------------------------
  const coinDiv = await page.evaluate(() => window.LDD.COIN_DIV);
  const runA = await page.evaluate(() => {
    const L = window.LDD, sc = window.__lddGame.scene.scenes[0];
    window.__runStart(false);
    const eq = L.profile.equipped;
    const before = L.profile.coins;
    const mul = L.coinMul();
    sc.score = 600; sc.kills = 0; sc.coinsRun = 0;
    sc.die(); window.__step(2);
    return { eq, before, mul, coinDiv: L.COIN_DIV };
  });
  await waitCard(page);
  const cardA = await page.evaluate(() => ({ card: window.__card(), coins: window.LDD.profile.coins, scores: window.LDD.profile.scores.slice(), best: window.LDD.profile.best || 0 }));
  const expA = Math.round(Math.floor(600 / coinDiv) * 1.1);
  const baseA = Math.floor(600 / coinDiv);
  const runAOk = runA.eq === c.id && runA.mul === 1.1 && Math.floor(600 / coinDiv) === 10 &&
    cardA.coins - runA.before === expA && expA === Math.round(baseA * 1.1) && expA !== baseA &&
    cardA.card.coinVal === expA && cardA.card.score === '600' &&
    cardA.scores.length >= 1 && cardA.scores[0].s === 600;

  const runB = await page.evaluate(() => {
    const L = window.LDD, sc = window.__lddGame.scene.scenes[0];
    window.__hideEnd(); sc.showMenu(); window.__step(1);
    L.equipSkin('v1a'); sc.applySkin();
    const eq1 = L.profile.equipped, art1 = sc.shipArtKey, mul1 = L.coinMul();
    window.__runStart(false);
    const before = L.profile.coins;
    sc.score = 600; sc.kills = 0; sc.coinsRun = 0;
    sc.die(); window.__step(2);
    return { eq1, art1, mul1, before };
  });
  await waitCard(page);
  const cardB = await page.evaluate(() => ({ card: window.__card(), coins: window.LDD.profile.coins, scores: window.LDD.profile.scores.slice() }));
  const baseB = Math.floor(600 / coinDiv);
  const runBOk = runB.eq1 === 'v1a' && runB.mul1 === 1 && runB.art1 === 'sp_ship_s1_cyan_interceptor' &&
    cardB.coins - runB.before === baseB && cardB.card.coinVal === baseB &&
    cardB.card.score === '600' && cardB.scores[0].s === 600;

  // campaign: level 4 with the normal ship, level 6 with the legendary ship
  const campB = await page.evaluate(() => {
    const L = window.LDD, sc = window.__lddGame.scene.scenes[0];
    window.__hideEnd(); sc.showMenu(); window.__step(1);
    window.__campStart(6);
    const before = L.profile.coins;
    sc.score = 800;
    window.__step(1);
    sc.campaignWin(); window.__step(2);
    return { before, level: 6, eq: L.profile.equipped };
  });
  await waitCard(page);
  const campBCard = await page.evaluate(() => ({ card: window.__card(), coins: window.LDD.profile.coins, lr: window.__lddGame.scene.scenes[0].levelReward, stars: window.LDD.levelBest(6), got: window.__lddGame.scene.scenes[0].levelStars }));
  const campA = await page.evaluate(() => {
    const L = window.LDD, sc = window.__lddGame.scene.scenes[0];
    window.__hideEnd(); sc.showMenu(); window.__step(1);
    L.equipSkin(L.legendary.current().id); sc.applySkin();
    window.__campStart(4);
    const before = L.profile.coins;
    sc.score = 900;
    window.__step(1);
    sc.campaignWin(); window.__step(2);
    return { before, level: 4, eq: L.profile.equipped, art: sc.shipArtKey };
  });
  await waitCard(page);
  const campACard = await page.evaluate(() => ({ card: window.__card(), coins: window.LDD.profile.coins, lr: window.__lddGame.scene.scenes[0].levelReward, got: window.__lddGame.scene.scenes[0].levelStars, best: window.LDD.levelBest(4) }));
  // level 6 normal: reward = 20 + 6*4 + 3*10 + 40 = 114; level 4 legendary: 106 -> +10% = round(116.6) = 117
  const campOk = campB.eq === 'v1a' && campBCard.coins - campB.before === 114 && campBCard.card.coinVal === 114 &&
    campBCard.lr === 114 && campBCard.got === 3 && campBCard.stars && campBCard.stars.s === 800 &&
    campA.eq === c.id && campA.art === texKey && campACard.coins - campA.before === Math.round(106 * 1.1) &&
    campACard.card.coinVal === Math.round(106 * 1.1) && campACard.lr === Math.round(106 * 1.1) &&
    campACard.got === 3 && campACard.best && campACard.best.s === 900;
  check('A.coins', runAOk && runBOk && campOk, { runA, cardA: { coinVal: cardA.card.coinVal, score: cardA.card.score, scores: cardA.scores[0] }, runB, cardB: { coinVal: cardB.card.coinVal, scores: cardB.scores[0] }, campB, campBCard: { lr: campBCard.lr, got: campBCard.got, coinVal: campBCard.card.coinVal, delta: campBCard.coins - campB.before }, campA, campACard: { lr: campACard.lr, got: campACard.got, coinVal: campACard.card.coinVal, delta: campACard.coins - campA.before } });

  // ---- 6. reload keeps the unlock + equipped legendary ship -----------------
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => {
    const g = window.__lddGame;
    const sc = g && g.scene && g.scene.scenes[0];
    return sc && sc.ship && window.LDD.legendary && window.LDD.shipyard &&
      sc.textures.exists(window.LDD.shipKey('leg_cyan'));
  }, null, { timeout: 45000 });
  await page.waitForTimeout(900);
  await page.evaluate(seedHelpers);
  const reload = await page.evaluate(() => {
    const L = window.LDD, sc = window.__lddGame.scene.scenes[0];
    const st0 = L.legendary.state();
    const boot = { equipped: L.profile.equipped, art: sc.shipArtKey || '', artVisible: !!(sc.shipArt && sc.shipArt.visible), mul: L.coinMul(), bonus: L.coinBonus(100) };
    window.__openShop('showroom');
    return { st0, boot, snap: window.__leg() };
  });
  await shot(page, 'legend-reload-412');
  const reloadOk = reload.st0.owned.indexOf(c.id) >= 0 && reload.st0.current.owned === true && reload.st0.coinMul === 1.1 &&
    reload.boot.equipped === c.id && reload.boot.art === texKey && reload.boot.artVisible === true &&
    reload.boot.mul === 1.1 && reload.boot.bonus === 110 && reload.snap.btn === 'EQUIPPED' &&
    reload.snap.owned.indexOf(c.id) >= 0 && reload.snap.shipTex === true && reload.snap.note === null;
  check('A.persist', reloadOk, reload);

  // in-play screenshot with the legendary ship (equipped after reload)
  const play = await page.evaluate(() => {
    const L = window.LDD, sc = window.__lddGame.scene.scenes[0];
    window.__runStart(false);
    window.__step(30);
    return { eq: L.profile.equipped, art: sc.shipArtKey || '', vis: !!(sc.shipArt && sc.shipArt.visible), tex: sc.shipArt ? sc.shipArt.texture.key : '', frame: sc.shipArt ? sc.shipArt.frame.name : -1, mode: sc.mode, mul: L.coinMul() };
  });
  await shot(page, 'legend-play-412');
  const playOk = play.eq === c.id && play.art === texKey && play.vis === true && play.tex === texKey &&
    play.mode === 'play' && play.mul === 1.1;
  check('A.play', playOk, play);
  await page.evaluate(() => { const sc = window.__lddGame.scene.scenes[0]; window.__hideEnd(); sc.showMenu(); window.__step(2); });

  // ---- 7. i18n ar / fr / es / en --------------------------------------------
  const EXP = {
    en: { kicker: 'LEGENDARY SHIP', only: 'THIS MONTH ONLY', days: 'DAYS LEFT', bonus: '+10% COINS IN RUNS', unlock: 'UNLOCK', na: 'Not available now' },
    ar: { kicker: 'المركبة الأسطورية', only: 'هاد الشهر فقط', days: 'يوم باقي', bonus: '+10% عملات فالجولات', unlock: 'افتح', na: 'ماشي متاح دابا' },
    fr: { kicker: 'VAISSEAU LÉGENDAIRE', only: 'CE MOIS SEULEMENT', days: 'JOURS RESTANTS', bonus: '+10% DE PIÈCES EN COURSE', unlock: 'DÉBLOQUER', na: 'PAS DISPONIBLE POUR LE MOMENT' },
    es: { kicker: 'NAVE LEGENDARIA', only: 'SOLO ESTE MES', days: 'DÍAS RESTANTES', bonus: '+10% MONEDAS EN PARTIDA', unlock: 'DESBLOQUEAR', na: 'NO DISPONIBLE AHORA' }
  };
  const i18n = {};
  for (const lang of ['ar', 'fr', 'es', 'en']) {
    i18n[lang] = await page.evaluate(async (lg) => {
      const L = window.LDD;
      L.setLang(lg);
      await new Promise(r => setTimeout(r, 80));
      window.__openShop('showroom');
      L.shipyard.renderLegend();
      const snap = window.__leg();
      return {
        kicker: snap.kicker, only: snap.only, days: snap.days, bonus: snap.bonus, name: snap.name,
        btn: snap.btn, eq: L.t('EQUIPPED'), unlock: L.t('UNLOCK'), na: L.t('Not available now'), dayNum: L.legendary.daysLeft()
      };
    }, lang);
    if (lang === 'ar') { await page.waitForTimeout(150); await shot(page, 'legend-panel-ar-412'); }
  }
  await page.evaluate(async () => {
    window.LDD.setLang('en');
    await new Promise(r => setTimeout(r, 80));
    window.LDD.shipyard.renderLegend();
  });
  const i18nOk = ['ar', 'fr', 'es', 'en'].every(lg => {
    const x = i18n[lg], e = EXP[lg];
    return x.kicker === e.kicker && x.only === e.only && x.bonus === e.bonus &&
      x.unlock === e.unlock && x.na === e.na && x.name === c.name &&
      x.days === x.dayNum + ' ' + e.days && x.btn === x.eq && x.eq.length > 0;
  }) && i18n.ar.btn !== i18n.en.btn && i18n.fr.btn !== i18n.en.btn && i18n.es.btn !== i18n.en.btn;
  check('A.i18n', i18nOk, i18n);

  // ---- 8. month seed: fixed, another ship next month, old ship stays owned --
  const FAKE = Date.parse('2027-01-10T12:00:00.000Z');
  const mon = await page.evaluate((FAKE) => {
    const L = window.LDD;
    const sy = L.shipyard;
    const oldId = L.legendary.current().id;
    const p = k => L.legendary.pickForMonth(k);
    const picks = { dec: p('2026-12'), jan: p('2027-01'), feb: p('2027-02'), mar: p('2027-03'), janAgain: p('2027-01'), jan2028: p('2028-01') };
    const days = {
      jan10: L.legendary.daysLeft(new Date('2027-01-10T12:00:00Z')),
      dec31: L.legendary.daysLeft(new Date('2026-12-31T12:00:00Z')),
      feb1: L.legendary.daysLeft(new Date('2027-02-01T00:00:00Z')),
      feb28: L.legendary.daysLeft(new Date('2027-02-28T00:00:00Z'))
    };
    L.legendary._setNow(FAKE);
    sy.setTab('showroom');
    const cur = L.legendary.current();
    const snap = window.__leg();
    const oldChip = document.querySelector('.sy-leg-chip[data-id="' + oldId + '"]');
    return {
      oldId, picks, days, cur: { id: cur.id, name: cur.name, month: cur.month, daysLeft: cur.daysLeft, owned: cur.owned },
      snap, hasOldChip: !!oldChip, oldChipTxt: oldChip ? oldChip.textContent.trim() : null,
      stored: L.legendary.state().storedMonth, ownedSt: L.legendary.state().owned
    };
  }, FAKE);
  await page.waitForTimeout(150);
  await shot(page, 'legend-month-412');
  const order = cur0.order;
  const idxOf = id => order.indexOf(id);
  const janIdx = idxOf(mon.picks.jan);
  const seedOk = order.length === 3 && Object.values(mon.picks).every(id => order.indexOf(id) >= 0) &&
    mon.picks.jan === mon.picks.janAgain && mon.picks.dec === cur0.c.id &&
    mon.picks.dec !== mon.picks.jan && mon.picks.jan !== mon.picks.feb && mon.picks.feb !== mon.picks.mar &&
    mon.picks.mar === mon.picks.dec && idxOf(mon.picks.feb) === (janIdx + 1) % 3 &&
    idxOf(mon.picks.jan) === (idxOf(mon.picks.dec) + 1) % 3 && mon.picks.jan2028 === mon.picks.jan &&
    mon.days.jan10 === 21 && mon.days.dec31 === 0 && mon.days.feb1 === 27 && mon.days.feb28 === 0;
  const monSnapOk = mon.cur.month === '2027-01' && mon.cur.id === mon.picks.jan && mon.cur.name === NAME[mon.picks.jan] &&
    mon.cur.daysLeft === 21 && mon.cur.owned === false &&
    mon.stored === '2027-01' && mon.ownedSt.indexOf(mon.oldId) >= 0 &&
    mon.snap.legId === mon.picks.jan && mon.snap.name === NAME[mon.picks.jan] &&
    mon.snap.kicker === 'LEGENDARY SHIP' && mon.snap.only === 'THIS MONTH ONLY' &&
    mon.snap.days === '21 DAYS LEFT' && mon.snap.hasBtn === true && mon.snap.btn === 'UNLOCK' &&
    mon.hasOldChip === true && mon.oldChipTxt === NAME[mon.oldId] + ' \u00B7 EQUIPPED' &&
    mon.snap.raw.month === '2027-01' && mon.snap.mine.length === 1 && mon.snap.mine[0].id === mon.oldId && mon.snap.mine[0].disabled === true;
  check('A.month', seedOk && monSnapOk, { mon, seedOk, monSnapOk });

  // unlock the new month's ship, then the old chip becomes usable again
  await page.evaluate((id) => { window.__ad.mode = 'finish'; window.__ad.calls = 0; }, mon.oldId);
  await page.click('.sy-leg-btn');
  await page.waitForTimeout(500);
  const newUnlock = await page.evaluate(() => ({ snap: window.__leg(), owned: window.LDD.legendary.ownedList(), calls: window.__ad.calls, raw: JSON.parse(localStorage.getItem('laserdash.legendary.v1') || 'null') }));
  await page.click('.sy-leg-chip[data-id="' + mon.oldId + '"]');
  await page.waitForTimeout(250);
  const oldEquip = await page.evaluate(() => ({ snap: window.__leg(), mul: window.LDD.coinMul() }));
  const rolloverOk = newUnlock.calls === 1 && newUnlock.snap.equipped === mon.picks.jan &&
    newUnlock.snap.owned.indexOf(mon.picks.jan) >= 0 && newUnlock.snap.owned.indexOf(mon.oldId) >= 0 &&
    newUnlock.snap.btn === 'EQUIPPED' && newUnlock.owned.indexOf(mon.picks.jan) >= 0 &&
    newUnlock.owned.indexOf(mon.oldId) >= 0 && newUnlock.raw.month === '2027-01' &&
    newUnlock.raw.owned[mon.picks.jan] === true && newUnlock.raw.owned[mon.oldId] === true &&
    oldEquip.snap.equipped === mon.oldId && oldEquip.snap.shipTex === true &&
    oldEquip.snap.art === 'sp_legendary_' + PNG[mon.oldId] && oldEquip.mul === 1.1 &&
    oldEquip.snap.state.owned.indexOf(mon.picks.jan) >= 0 && oldEquip.snap.state.owned.indexOf(mon.oldId) >= 0 &&
    oldEquip.snap.btn === 'EQUIP' && oldEquip.snap.mine.length === 1 &&
    oldEquip.snap.mine[0].id === mon.oldId && oldEquip.snap.mine[0].disabled === true &&
    oldEquip.snap.mine[0].text === NAME[mon.oldId] + ' \u00B7 EQUIPPED';
  check('A.rollover', rolloverOk, { newUnlock: { eq: newUnlock.snap.equipped, owned: newUnlock.owned, btn: newUnlock.snap.btn, calls: newUnlock.calls, rawMonth: newUnlock.raw.month }, oldEquip: { eq: oldEquip.snap.equipped, tex: oldEquip.snap.shipTex, art: oldEquip.snap.art, mul: oldEquip.mul, mine: oldEquip.snap.mine } });

  // back to the real clock
  await page.evaluate(() => {
    const L = window.LDD;
    L.legendary._setNow(null);
    L.legendary.ensureMonth();
    if (L.shipyard.isOpen()) L.shipyard.close();
  });

  check('A.errors', errors.length === 0, errors.slice(0, 5));
  await ctx.close();
}

/* ========================================================================== */
/*  B. 1280x800                                                                */
/* ========================================================================== */
{
  const { ctx, page, errors } = await open(browser, 1280, 800);
  const curW = await page.evaluate(() => window.LDD.legendary.current());
  const panelW = await page.evaluate(() => {
    window.__openShop('showroom');
    return { snap: window.__leg(), ws: window.LDD.widescreen.state(), wsActive: window.LDD.widescreen.active() };
  });
  await page.waitForTimeout(200);
  await shot(page, 'legend-wide-1280');
  await page.evaluate(() => { window.__ad.mode = 'finish'; window.__ad.calls = 0; });
  await page.click('.sy-leg-btn');
  await page.waitForTimeout(500);
  const unlockW = await page.evaluate(() => ({ snap: window.__leg(), calls: window.__ad.calls }));
  const playW = await page.evaluate(() => {
    const L = window.LDD, sc = window.__lddGame.scene.scenes[0];
    window.__runStart(false);
    window.__step(30);
    return { art: sc.shipArtKey || '', vis: !!(sc.shipArt && sc.shipArt.visible), frame: sc.shipArt ? sc.shipArt.frame.name : -1, ws: L.widescreen.state(), wsActive: L.widescreen.active(), mul: L.coinMul(), mode: sc.mode };
  });
  await shot(page, 'legend-play-wide-1280');
  const texKey = 'sp_legendary_' + PNG[curW.id];
  const wideOk = curW.available === true && curW.owned === false &&
    panelW.snap.card === true && panelW.snap.legId === curW.id && panelW.snap.name === NAME[curW.id] &&
    panelW.snap.kicker === 'LEGENDARY SHIP' && panelW.snap.only === 'THIS MONTH ONLY' &&
    panelW.snap.days === curW.daysLeft + ' DAYS LEFT' && panelW.snap.bonus === '+10% COINS IN RUNS' &&
    panelW.snap.hasBtn === true && panelW.snap.btn === 'UNLOCK' && panelW.snap.note === null &&
    unlockW.calls === 1 && unlockW.snap.owned.indexOf(curW.id) >= 0 && unlockW.snap.equipped === curW.id &&
    unlockW.snap.btn === 'EQUIPPED' && unlockW.snap.shipTex === true &&
    playW.art === texKey && playW.vis === true && playW.mode === 'play' && playW.mul === 1.1 &&
    playW.wsActive === true && playW.ws && playW.ws.active === true &&
    errors.length === 0;
  check('B.wide', wideOk, { panelW: { legId: panelW.snap.legId, name: panelW.snap.name, btn: panelW.snap.btn, ws: panelW.ws }, unlockW: { calls: unlockW.calls, eq: unlockW.snap.equipped, owned: unlockW.snap.owned }, playW, errors: errors.slice(0, 5) });
  await ctx.close();
}

await browser.close();

const FLAT = ['A.panel', 'A.norew', 'A.dismiss', 'A.unlock', 'A.coins', 'A.persist', 'A.play', 'A.i18n', 'A.month', 'A.rollover', 'A.errors', 'B.wide'];
const by = {};
for (const r of RESULTS) if (!(r.group in by)) by[r.group] = by[r.group] !== false && r.ok;
const flat = FLAT.map(g => g + '=' + (by[g] ? 'PASS' : 'FAIL'));
const pass = FLAT.filter(g => by[g]).length;
console.log('RESULT ' + pass + '/' + FLAT.length + ' PASS  ' + flat.join(' '));
process.exit(pass === FLAT.length ? 0 : 1);
