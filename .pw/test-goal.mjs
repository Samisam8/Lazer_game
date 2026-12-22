/* ============================================================================
 *  Piece 30 — NEXT GOAL BAR test
 *  A. 412x915:
 *     - hidden before level 3 (simple menu rule), no empty gap, no click
 *     - priority 1 ship (<= 60% left), 2 upgrade (coins) + ship XP, 3 legendary
 *       (OPEN button), 4 stars + secret star, 5 clear galaxy, done line
 *     - text and ratio (cur/target, pct) are exact for each priority
 *     - when the goal is reached the bar switches to the next goal
 *     - tap -> shop fleet (right ship) / shop upgrades / legendary showroom /
 *       galaxy map; OPEN -> legendary showroom
 *     - i18n ar/fr/es/en; layout shifts the panels and nothing overlaps
 *     - 0 console errors
 *  B. 1280x800: wide menu with the bar + screenshot.
 *  Run:  node test-goal.mjs   (server on 127.0.0.1:8123 = dist/game)
 * ========================================================================== */
import { chromium } from 'playwright';

const BASE = 'http://127.0.0.1:8123/index.html?x=goal';
const OUT = '/workspace/chats/e719b47b772d575f6b21b24b/shots';
const MONTH = (() => {
  const d = new Date();
  return d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0');
})();
const LEG_ID = ['leg_cyan', 'leg_gold', 'leg_violet'][(new Date().getUTCFullYear() * 12 + new Date().getUTCMonth()) % 3];

function seedScript(opt) {
  return (o) => {
    if (window.top !== window) return;
    try {
      if (localStorage.getItem('__goal_seeded')) return;
      localStorage.setItem('__goal_seeded', '1');
      localStorage.setItem('laserdash.coins.v1', '0');
      localStorage.setItem('laserdash.skins.v1', JSON.stringify({ owned: { v1a: true }, equipped: 'v1a' }));
      localStorage.setItem('laserdash.upgrades.v1', JSON.stringify({ fire: 0, shield: 0, magnet: 0, speed: 0 }));
      localStorage.setItem('laserdash.levels.v1', JSON.stringify({ unlocked: 1, stars: {}, best: {} }));
      localStorage.setItem('laserdash.lang.v1', o.lang || 'en');
      ['flash', 'help', 'ouch', 'tutorial', 'firstfly'].forEach(k => localStorage.setItem('laserdash.' + k + '.v1', '1'));
      localStorage.setItem('laserdash.tips.v1', JSON.stringify({ mini: 1, hex: 1, eye: 1 }));
    } catch (e) { /* ignore */ }
  };
}

// Controllable rewarded-ad double (same as the legendary test).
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
      return new Promise(function (resolve) { setTimeout(function () { resolve(mode === 'finish'); }, 100); });
    }
  };
}

function seedHelpers() {
  const sc = window.__lddGame.scene.scenes[0];
  const L = window.LDD;
  if (sc.helpOpen) sc.hideHelp();
  if (sc.nameOpen) sc.closeName();
  if (sc.introCard) sc.closeIntro();
  if (sc.gateLayer) sc.closeGate(false);
  if (sc.settingsOpen) sc.closeSettings();
  if (L.shipyard.isOpen()) L.shipyard.close();
  window.__lddGame.loop.sleep();
  sc.showMenu();
  sc.refreshMenu();
  window.__goal = function () {
    const st = L.goal.state();
    return {
      kind: st.kind, sub: st.sub || '', text: st.text, value: st.value, n: st.n,
      cur: st.cur, target: st.target, pct: st.pct, ready: !!st.ready,
      action: st.action || '', tab: st.tab || '', button: st.button || '',
      ship: st.ship || '', up: st.up || '', level: st.level || 0, galaxy: st.galaxy || 0,
      visible: st.visible, shift: st.shift, shown: st.shown, shownKind: st.shownKind,
      shownText: st.shownText,
      tVisible: !!(sc.goalT && sc.goalT.visible),
      valText: sc.goalVal ? sc.goalVal.text : '',
      valVisible: !!(sc.goalVal && sc.goalVal.visible),
      openVisible: !!(sc.goalOpenT && sc.goalOpenT.visible),
      openText: sc.goalOpenT ? sc.goalOpenT.text : '',
      barShown: Math.round((sc.goalShown || 0) * 1000) / 1000,
      barTarget: sc.goalTarget || 0,
      tScale: sc.goalT ? Math.round(sc.goalT.scaleX * 100) / 100 : 0,
      layout: {
        weeklyTitle: sc.weeklyTitleT ? sc.weeklyTitleT.y : -1,
        weeklyCap: sc.weeklyBtnT ? sc.weeklyBtnT.y : -1,
        cardTitle: sc.homeCardTitle ? sc.homeCardTitle.y : -1,
        tileLab: sc.tileLabels && sc.tileLabels[0] ? sc.tileLabels[0].lab.y : -1,
        brTitle: sc.brTitleT ? sc.brTitleT.y : -1,
        statVal: sc.statBest ? sc.statBest.y : -1,
        hint: sc.hintTouch ? sc.hintTouch.y : -1,
        H: sc.H, uiOff: sc.uiOff || 0, W: L.W
      },
      shopOpen: L.shipyard.isOpen(), shopTab: L.shipyard.state.tab,
      shopShip: (() => { const l = L.shipyard.ships(); return l[L.shipyard.state.idx] ? l[L.shipyard.state.idx].id : ''; })(),
      legPanel: !!document.querySelector('.sy-leg-card'),
      levelsOpen: !!sc.levelsOpen,
      mode: sc.mode
    };
  };
}

async function ready(page) {
  await page.waitForFunction(() => {
    const g = window.__lddGame;
    const sc = g && g.scene && g.scene.scenes[0];
    return !!(sc && sc.ship && window.LDD.goal && window.LDD.shipyard && window.LDD.legendary &&
      window.LDD.shipxp && window.LDD.setLang && sc.goalG && sc.weeklyTitleT && sc.homeCardTitle);
  }, null, { timeout: 45000 });
  await page.waitForTimeout(700);
  await page.evaluate(seedHelpers);
  await page.waitForTimeout(150);
}

async function open(browser, w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, isMobile: w < 600, locale: 'en-US' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('Cross-Origin-Opener-Policy')) errors.push(m.text()); });
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
  await page.route('**/poki-sdk.js*', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: '/* stub */' }));
  await page.addInitScript(pokiStub);
  await page.addInitScript(seedScript({ lang: 'en' }));
  await page.goto(BASE + '&t=' + Date.now(), { waitUntil: 'load' });
  await ready(page);
  await page.waitForFunction(() => !!(window.LDD.ads && window.LDD.ads.rewardedAvailable && window.LDD.ads.rewardedAvailable()), null, { timeout: 8000 }).catch(() => {});
  return { ctx, page, errors };
}

/** Write a full saved state and reload the page on it. */
async function loadState(page, st) {
  await page.evaluate((s) => {
    try {
      localStorage.setItem('laserdash.coins.v1', String(s.coins || 0));
      localStorage.setItem('laserdash.skins.v1', JSON.stringify({ owned: s.owned || { v1a: true }, equipped: s.equipped || 'v1a' }));
      const up = Object.assign({ fire: 0, shield: 0, magnet: 0, speed: 0 }, s.upgrades || {});
      localStorage.setItem('laserdash.upgrades.v1', JSON.stringify(up));
      localStorage.setItem('laserdash.levels.v1', JSON.stringify({ unlocked: s.unlocked || 1, stars: s.stars || {}, best: s.best || {} }));
      if (s.xp) localStorage.setItem('laserdash.shipxp.v1', JSON.stringify(s.xp));
      else localStorage.removeItem('laserdash.shipxp.v1');
      if (s.leg) localStorage.setItem('laserdash.legendary.v1', JSON.stringify(s.leg));
      else localStorage.removeItem('laserdash.legendary.v1');
      localStorage.setItem('laserdash.lang.v1', s.lang || 'en');
    } catch (e) { /* ignore */ }
  }, st);
  await page.goto(BASE + '&t=' + Date.now(), { waitUntil: 'load' });
  await ready(page);
}

async function clickL(page, lx, ly) {
  const m = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const c = document.querySelector('canvas').getBoundingClientRect();
    return { cx: c.x, cy: c.y, cw: c.width, ch: c.height, W: window.LDD.W, H: sc.H, off: sc.uiOff || 0 };
  });
  const sx = m.cx + (lx / m.W) * m.cw;
  const sy = m.cy + ((ly + m.off) / m.H) * m.ch;
  await page.mouse.click(sx, sy);
  await page.waitForTimeout(320);
}

async function shot(page, name) {
  await page.waitForTimeout(450);
  await page.screenshot({ path: `${OUT}/${name}.png` });
}

const RESULTS = [];
function check(group, ok, info) {
  RESULTS.push({ group, ok: !!ok });
  if (!ok) console.log('FAIL', group, JSON.stringify(info));
}
function near(a, b, eps) { return Math.abs(a - b) <= (eps || 0.002); }
const UP_ALL = { fire: 10, shield: 10, magnet: 10, speed: 10 };
const LEG_OWNED = { month: MONTH, owned: { [LEG_ID]: true }, seen: {} };
const BEST_ALL = (n) => {
  const o = {};
  for (let i = 1; i <= n; i++) o[i] = { s: 1500, t: 20, h: 1 };
  return o;
};

const browser = await chromium.launch();

/* ========================================================================== */
/*  A. 412x915                                                                */
/* ========================================================================== */
{
  const { ctx, page, errors } = await open(browser, 412, 915);

  /* ---- A.hidden: before level 3 the bar is not there ---------------------- */
  await loadState(page, { coins: 100, unlocked: 2, stars: { 1: 3 }, best: { 1: { s: 900, t: 20 } } });
  let g = await page.evaluate(() => window.__goal());
  await clickL(page, 195, 227);
  let g2 = await page.evaluate(() => window.__goal());
  check('A.hidden', g.visible === false && g.shift === 0 && g.tVisible === false && g.shown === false &&
    g.valVisible === false && g.openVisible === false &&
    g.layout.weeklyTitle === 208 && g.layout.cardTitle === 312 && g.layout.tileLab === 472 &&
    g.layout.brTitle === 506 && g.layout.statVal === 568,
    { g: { visible: g.visible, shift: g.shift, tVisible: g.tVisible, layout: g.layout } });
  check('A.hidden.click', g2.shopOpen === false && g2.levelsOpen === false && g2.mode === 'menu', g2);

  /* ---- A.p1: shop ship within 60% ------------------------------------------ */
  await loadState(page, { coins: 100, unlocked: 3, stars: { 1: 3, 2: 3 } });
  g = await page.evaluate(() => window.__goal());
  check('A.p1', g.kind === 'ship' && g.ship === 'v1b' && g.text === '50 COINS TO CATAMARAN RACER' &&
    g.value === '100/150' && g.cur === 100 && g.target === 150 && g.n === 50 &&
    near(g.pct, 100 / 150) && g.action === 'shop' && g.tab === 'fleet' && g.button === '' &&
    g.visible === true && g.shift === 60 && g.tVisible === true && g.openVisible === false &&
    g.shown === true && g.shownText === '50 COINS TO CATAMARAN RACER' && g.valText === '100/150',
    { g });
  check('A.p1.layout', g.layout.weeklyTitle === 268 && near(g.layout.weeklyCap, 276 + 22) &&
    g.layout.cardTitle === 372 && g.layout.tileLab === 532 && g.layout.brTitle === 566 &&
    g.layout.statVal === 628 && g.layout.hint === 668 &&
    g.layout.hint + 6 < g.layout.H - g.layout.uiOff,
    g.layout);
  await page.evaluate(() => window.__lddGame.loop.wake());
  await shot(page, 'goal-menu-412');
  await page.evaluate(() => window.__lddGame.loop.sleep());
  const bar = await page.evaluate(() => window.__goal());
  check('A.p1.fill', near(bar.barTarget, 100 / 150) && bar.barShown > 0.5 && bar.tScale === 1, { bar });

  /* ---- A.i18n: 4 languages -------------------------------------------------- */
  const langs = {};
  for (const lg of ['ar', 'fr', 'es', 'en']) {
    langs[lg] = await page.evaluate((l) => {
      window.LDD.setLang(l);
      const sc = window.__lddGame.scene.scenes[0];
      sc.refreshMenu();
      const g = window.__goal();
      return { text: g.text, shown: g.shownText, tVisible: g.tVisible, val: g.valText, scale: g.tScale };
    }, lg);
  }
  // Arabic menu screenshot (bar at the top) and back to English
  await page.evaluate(() => {
    window.LDD.setLang('ar');
    window.__lddGame.scene.scenes[0].refreshMenu();
    window.__lddGame.loop.wake();
  });
  await shot(page, 'goal-menu-ar-412');
  await page.evaluate(() => {
    window.__lddGame.loop.sleep();
    window.LDD.setLang('en');
    window.__lddGame.scene.scenes[0].refreshMenu();
  });
  await page.waitForTimeout(120);
  check('A.i18n', langs.en.text === '50 COINS TO CATAMARAN RACER' &&
    langs.ar.text === 'باقي 50 عملة لـCATAMARAN RACER' && langs.ar.shown === langs.ar.text &&
    langs.fr.text === '50 PIÈCES POUR CATAMARAN RACER' && langs.fr.shown === langs.fr.text &&
    langs.es.text === '50 MONEDAS PARA CATAMARAN RACER' && langs.es.shown === langs.es.text &&
    langs.en.shown === langs.en.text && langs.ar.val === '100/150' && langs.fr.val === '100/150' &&
    langs.ar.tVisible && langs.fr.tVisible && langs.es.tVisible && langs.en.tVisible &&
    [langs.ar, langs.fr, langs.es, langs.en].every(x => x.scale > 0.5 && x.scale <= 1),
    langs);

  /* ---- A.p2: next upgrade (coins) ------------------------------------------- */
  await loadState(page, { coins: 10, unlocked: 3, stars: { 1: 3, 2: 3 } });
  g = await page.evaluate(() => window.__goal());
  check('A.p2', g.kind === 'upgrade' && g.sub === 'upgrade' && g.up === 'magnet' &&
    g.text === '80 COINS TO UPGRADE MAGNET' && g.value === '10/90' && g.cur === 10 && g.target === 90 &&
    g.n === 80 && near(g.pct, 10 / 90) && g.action === 'shop' && g.tab === 'upgrades',
    { g });

  /* ---- A.p2xp: upgrades maxed, ship XP next level ---------------------------- */
  await loadState(page, { coins: 0, unlocked: 3, upgrades: UP_ALL, xp: { v1a: { xp: 1200, lvl: 1 } } });
  g = await page.evaluate(() => window.__goal());
  check('A.p2xp', g.kind === 'upgrade' && g.sub === 'xp' && g.text === '300 XP TO LV 2' &&
    g.value === '1,200/1,500' && g.cur === 1200 && g.target === 1500 && g.n === 300 &&
    near(g.pct, 0.8) && g.action === 'shop',
    { g });

  /* ---- A.p3: legendary ship of the month waiting (OPEN) ---------------------- */
  await loadState(page, { coins: 0, unlocked: 3, upgrades: UP_ALL });
  // make sure rewarded ads are offered with the stub
  await page.waitForFunction(() => !!(window.LDD.ads && window.LDD.ads.rewardedAvailable && window.LDD.ads.rewardedAvailable()), null, { timeout: 8000 }).catch(() => {});
  g = await page.evaluate(() => window.__goal());
  check('A.p3', g.kind === 'legendary' && g.text === 'LEGENDARY SHIP IS WAITING' && g.button === 'OPEN' &&
    g.openVisible === true && g.openText === 'OPEN' && g.action === 'legendary' && g.pct === 1 &&
    g.value === '9 DAYS LEFT' && /^\d+ DAYS? LEFT$/.test(g.valText),
    { g });
  await page.evaluate(() => window.__lddGame.loop.wake());
  await shot(page, 'goal-legend-412');
  await page.evaluate(() => window.__lddGame.loop.sleep());

  /* ---- A.click: bar and OPEN go to the right places -------------------------- */
  // 1. P1 ship -> fleet tab on that ship
  await loadState(page, { coins: 100, unlocked: 3, stars: { 1: 3, 2: 3 } });
  await clickL(page, 150, 227);
  g = await page.evaluate(() => window.__goal());
  check('A.click.ship', g.shopOpen === true && g.shopTab === 'fleet' && g.shopShip === 'v1b' && g.mode === 'menu', { g });
  await page.evaluate(() => { window.LDD.shipyard.close(); });
  await page.waitForTimeout(250);

  // 2. P2 upgrade -> upgrades tab
  await loadState(page, { coins: 10, unlocked: 3 });
  await clickL(page, 150, 227);
  g = await page.evaluate(() => window.__goal());
  check('A.click.upgrade', g.shopOpen === true && g.shopTab === 'upgrades', { g });
  await page.evaluate(() => { window.LDD.shipyard.close(); });
  await page.waitForTimeout(250);

  // 3. P4 star -> galaxy map
  await loadState(page, { coins: 0, unlocked: 4, upgrades: UP_ALL, stars: { 1: 3, 2: 3, 3: 3, 4: 1 }, best: BEST_ALL(3), leg: LEG_OWNED });
  g = await page.evaluate(() => window.__goal());
  check('A.p4', g.kind === 'star' && g.text === 'LEVEL 4: 2 STARS LEFT' && g.value === '1/3' &&
    g.cur === 1 && g.target === 3 && g.n === 2 && near(g.pct, 1 / 3) && g.action === 'map' && g.level === 4,
    { g });
  await clickL(page, 150, 227);
  g = await page.evaluate(() => window.__goal());
  check('A.click.map', g.levelsOpen === true && g.shopOpen === false, { g });
  await page.evaluate(() => window.__lddGame.scene.scenes[0].closeLevels());
  await page.waitForTimeout(250);

  // 4. P3 legendary -> OPEN button and the bar itself open the showroom
  await loadState(page, { coins: 0, unlocked: 3, upgrades: UP_ALL });
  await page.waitForFunction(() => !!(window.LDD.ads && window.LDD.ads.rewardedAvailable && window.LDD.ads.rewardedAvailable()), null, { timeout: 8000 }).catch(() => {});
  await clickL(page, 332, 217);   // OPEN button centre
  g = await page.evaluate(() => window.__goal());
  check('A.click.open', g.shopOpen === true && g.shopTab === 'showroom' && g.legPanel === true, { g });
  await page.evaluate(() => { window.LDD.shipyard.close(); });
  await page.waitForTimeout(250);
  await clickL(page, 150, 227);   // the bar itself
  g = await page.evaluate(() => window.__goal());
  check('A.click.legend', g.shopOpen === true && g.shopTab === 'showroom' && g.legPanel === true, { g });
  await page.evaluate(() => { window.LDD.shipyard.close(); });
  await page.waitForTimeout(250);

  /* ---- A.after: the goal switches when it is reached ------------------------- */
  // P1 -> buy the ship -> next goal is the cheapest upgrade
  await loadState(page, { coins: 100, unlocked: 3, stars: { 1: 3, 2: 3 } });
  const before = await page.evaluate(() => window.__goal().text);
  const afterBuy = await page.evaluate(() => {
    const L = window.LDD, sc = window.__lddGame.scene.scenes[0];
    L.addCoins(50);
    const bought = L.buySkin('v1b');
    sc.refreshMenu();
    return Object.assign({ bought }, window.__goal());
  });
  check('A.after.ship', before === '50 COINS TO CATAMARAN RACER' && afterBuy.bought === true &&
    afterBuy.kind === 'upgrade' && afterBuy.text === '90 COINS TO UPGRADE MAGNET' &&
    afterBuy.value === '0/90' && afterBuy.shownText === '90 COINS TO UPGRADE MAGNET',
    { before, afterBuy });
  await page.evaluate(() => window.__lddGame.loop.wake());
  await shot(page, 'goal-after-412');
  await page.evaluate(() => window.__lddGame.loop.sleep());

  // P4 stars -> level 4 gets its 3 stars -> next goal is level 5
  await loadState(page, { coins: 0, unlocked: 4, upgrades: UP_ALL, stars: { 1: 3, 2: 3, 3: 3, 4: 1 }, best: BEST_ALL(3), leg: LEG_OWNED });
  const chain = await page.evaluate(() => {
    const L = window.LDD, sc = window.__lddGame.scene.scenes[0];
    const a = window.__goal();
    L.recordLevel(4, 3, 900, 20, false);
    sc.refreshMenu();
    const b = window.__goal();
    return {
      a: a.text,
      b: { kind: b.kind, text: b.text, value: b.value, pct: b.pct, level: b.level, shown: b.shownText }
    };
  });
  check('A.after.star', chain.a === 'LEVEL 4: 2 STARS LEFT' &&
    chain.b.kind === 'star' && chain.b.text === 'LEVEL 5: 3 STARS LEFT' &&
    chain.b.value === '0/3' && chain.b.pct === 0 && chain.b.level === 5 &&
    chain.b.shown === 'LEVEL 5: 3 STARS LEFT',
    chain);

  // last level, 3 stars everywhere, one secret star missing -> SECRET STAR -> done
  const stars110 = {}, bestAll110 = BEST_ALL(110);
  for (let i = 1; i <= 110; i++) stars110[i] = 3;
  const bestNoH = JSON.parse(JSON.stringify(bestAll110));
  delete bestNoH[110].h;
  await loadState(page, { coins: 0, unlocked: 110, upgrades: UP_ALL, leg: LEG_OWNED, stars: stars110, best: bestNoH });
  const sec = await page.evaluate(() => {
    const L = window.LDD, sc = window.__lddGame.scene.scenes[0];
    const a = window.__goal();
    L.recordHiddenStar(110);
    sc.refreshMenu();
    const b = window.__goal();
    return { a: { kind: a.kind, text: a.text, value: a.value, pct: a.pct, level: a.level }, b: { kind: b.kind, text: b.text } };
  });
  check('A.after.secret', sec.a.kind === 'secret' && sec.a.text === 'LEVEL 110: SECRET STAR' &&
    sec.a.value === '3/3' && sec.a.pct === 1 && sec.a.level === 110 &&
    sec.b.kind === 'done' && sec.b.text === 'ALL GOALS DONE',
    sec);

  /* ---- A.p5: clear galaxy ---------------------------------------------------- */
  await loadState(page, {
    coins: 0, unlocked: 5, upgrades: UP_ALL, leg: LEG_OWNED,
    stars: { 1: 3, 2: 3, 3: 3, 4: 3, 5: 3 }, best: BEST_ALL(5)
  });
  g = await page.evaluate(() => window.__goal());
  check('A.p5', g.kind === 'galaxy' && g.text === 'CLEAR GALAXY 1' && g.value === '5/20' &&
    g.cur === 5 && g.target === 20 && g.n === 15 && near(g.pct, 0.25) && g.action === 'map' && g.galaxy === 1,
    { g });

  /* ---- A.done: everything done -> simple line, nothing to press ------------- */
  const starsAll = {}, bestAll = BEST_ALL(110);
  for (let i = 1; i <= 110; i++) starsAll[i] = 3;
  await loadState(page, { coins: 0, unlocked: 110, upgrades: UP_ALL, leg: LEG_OWNED, stars: starsAll, best: bestAll });
  g = await page.evaluate(() => window.__goal());
  const doneClick = await (async () => {
    await clickL(page, 150, 227);
    return page.evaluate(() => window.__goal());
  })();
  check('A.done', g.kind === 'done' && g.text === 'ALL GOALS DONE' && g.value === '' && g.action === '' &&
    g.tVisible === true && g.openVisible === false && g.shown === true && g.button === '',
    { g });
  check('A.done.click', doneClick.shopOpen === false && doneClick.levelsOpen === false && doneClick.mode === 'menu', doneClick);

  /* ---- A.layout: no overlap, screenshot of the done bar ---------------------- */
  await page.evaluate(() => window.__lddGame.loop.wake());
  await shot(page, 'goal-done-412');
  await page.evaluate(() => window.__lddGame.loop.sleep());

  /* ---- A.open: i18n of OPEN + legendary + star texts ------------------------- */
  await loadState(page, { coins: 0, unlocked: 3, upgrades: UP_ALL });
  await page.waitForFunction(() => !!(window.LDD.ads && window.LDD.ads.rewardedAvailable && window.LDD.ads.rewardedAvailable()), null, { timeout: 8000 }).catch(() => {});
  const trLeg = {};
  for (const lg of ['ar', 'fr', 'es', 'en']) {
    trLeg[lg] = await page.evaluate((l) => {
      window.LDD.setLang(l);
      const sc = window.__lddGame.scene.scenes[0];
      sc.refreshMenu();
      const g = window.__goal();
      return { text: g.text, open: g.openText, openVisible: g.openVisible, val: g.valText };
    }, lg);
  }
  check('A.i18n.leg', trLeg.ar.text === 'المركبة الأسطورية تستنى' && trLeg.ar.open === 'افتح' &&
    trLeg.fr.text === 'LE VAISSEAU LÉGENDAIRE VOUS ATTEND' && trLeg.fr.open === 'OUVRIR' &&
    trLeg.es.text === 'LA NAVE LEGENDARIA TE ESPERA' && trLeg.es.open === 'ABRIR' &&
    trLeg.en.text === 'LEGENDARY SHIP IS WAITING' && trLeg.en.open === 'OPEN' &&
    trLeg.ar.openVisible && trLeg.fr.openVisible && trLeg.es.openVisible && trLeg.en.openVisible,
    trLeg);

  await loadState(page, { coins: 0, unlocked: 4, upgrades: UP_ALL, stars: { 1: 3, 2: 3, 3: 3, 4: 1 }, best: BEST_ALL(3), leg: LEG_OWNED });
  const trStar = {};
  for (const lg of ['ar', 'fr', 'es', 'en']) {
    trStar[lg] = await page.evaluate((l) => {
      window.LDD.setLang(l);
      const sc = window.__lddGame.scene.scenes[0];
      sc.refreshMenu();
      return window.__goal().text;
    }, lg);
  }
  check('A.i18n.star', trStar.en === 'LEVEL 4: 2 STARS LEFT' && trStar.ar === 'المرحلة 4: باقي 2 نجوم' &&
    trStar.fr === 'NIVEAU 4 : 2 ÉTOILES RESTANTES' && trStar.es === 'NIVEL 4: QUEDAN 2 ESTRELLAS',
    trStar);

  // pages do not conflict: WEEKLY panel and BOSS RUSH panel still react where they are drawn
  await loadState(page, { coins: 100, unlocked: 8, stars: { 1: 3, 2: 3, 3: 3, 4: 3, 5: 3, 6: 3, 7: 3 }, best: BEST_ALL(7) });
  const panels = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const w = { g: !!sc.weeklyG, y: sc.weeklyTitleT.y };
    const b = { g: !!sc.brG, y: sc.brTitleT.y };
    return { w, b, shift: window.LDD.goal.shift() };
  });
  check('A.panels', panels.shift === 60 && panels.w.y === 268 && panels.b.y === 566, panels);

  check('A.errors', errors.length === 0, errors);
  await ctx.close();
}

/* ========================================================================== */
/*  B. 1280x800                                                               */
/* ========================================================================== */
{
  const { ctx, page, errors } = await open(browser, 1280, 800);
  await loadState(page, { coins: 100, unlocked: 3, stars: { 1: 3, 2: 3 } });
  const g = await page.evaluate(() => window.__goal());
  await page.evaluate(() => window.__lddGame.loop.wake());
  await shot(page, 'goal-wide-1280');
  await page.evaluate(() => window.__lddGame.loop.sleep());
  check('B.wide', g.kind === 'ship' && g.text === '50 COINS TO CATAMARAN RACER' && g.shown === true &&
    g.tVisible === true && g.openVisible === false && g.layout.weeklyTitle === 268 &&
    g.layout.cardTitle === 372 && g.layout.tileLab === 532 && g.layout.brTitle === 566 &&
    g.layout.statVal === 628 && g.layout.hint === 668 &&
    g.layout.hint + 6 < g.layout.H - g.layout.uiOff &&
    g.tScale === 1,
    { g });
  check('B.errors', errors.length === 0, errors);
  await ctx.close();
}

await browser.close();

const GROUPS = [];
for (const r of RESULTS) if (!GROUPS.includes(r.group)) GROUPS.push(r.group);
const fails = GROUPS.filter(gp => RESULTS.some(r => r.group === gp && !r.ok));
const passCount = GROUPS.length - fails.length;
console.log('RESULT ' + passCount + '/' + GROUPS.length + ' PASS  ' +
  GROUPS.map(gp => gp + '=' + (fails.includes(gp) ? 'FAIL' : 'PASS')).join(' '));
process.exit(fails.length ? 1 : 0);
