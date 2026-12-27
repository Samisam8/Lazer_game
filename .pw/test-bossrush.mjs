/* ============================================================================
 *  Piece 24 — BOSS RUSH test
 *  A. 412x915: locked before the first boss, unlocked after a campaign boss
 *     win, entry from the menu panel (direct with one boss), boss pick board
 *     (image + name + best), 30 s run against one boss with no other foes,
 *     no CRAZY / WEEKLY influence, win + reward + save, reload persistence,
 *     RETRY / MENU, loss by time and by lives, i18n ar/fr/es/en, 0 errors.
 *  B. 1280x800: panel, board with art, intro, play, result card.
 *  Run:  node test-bossrush.mjs   (server on 127.0.0.1:8123 = dist/game)
 * ========================================================================== */
import { chromium } from 'playwright';

const BASE = 'http://127.0.0.1:8123/index.html?x=bossrush';
const OUT = '/workspace/chats/e719b47b772d575f6b21b24b/shots';

function seedScript(opt) {
  return (o) => {
    if (window.top !== window) return;
    try {
      if (localStorage.getItem('__br_seeded')) return;
      localStorage.setItem('__br_seeded', '1');
      localStorage.setItem('laserdash.coins.v1', '0');
      localStorage.setItem('laserdash.skins.v1', JSON.stringify({ owned: { v1a: true }, equipped: 'v1a' }));
      localStorage.setItem('laserdash.upgrades.v1', JSON.stringify({ fire: 0, shield: 0, magnet: 0, speed: 0 }));
      localStorage.setItem('laserdash.levels.v1', JSON.stringify({ unlocked: o.unlocked || 110, stars: {}, best: o.best || {} }));
      localStorage.setItem('laserdash.lang.v1', o.lang || 'en');
      localStorage.setItem('laserdash.help.v1', '1');
      localStorage.setItem('laserdash.ouch.v1', '1');
      localStorage.setItem('laserdash.tutorial.v1', '1');
      localStorage.setItem('laserdash.firstfly.v1', '1');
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
  await page.route('**/playgama-bridge.js*', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: '/* off in tests */' }));
  await page.addInitScript(seedScript(opt), opt);
  await page.goto(BASE + '&t=' + Date.now(), { waitUntil: 'load' });
  await page.waitForFunction(() => {
    const g = window.__lddGame;
    const sc = g && g.scene && g.scene.scenes[0];
    return sc && sc.ship && sc.brTag && window.LDD.bossrush && window.LDD.bossIntro && window.LDD.LEVELS && window.LDD.LEVELS.length >= 110 && window.LDD.setLang && window.LDD.feel;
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
    window.__step = function (n) {
      for (let i = 0; i < n; i++) {
        window.__gtime += DT;
        sc.sys.sceneUpdate.call(sc, window.__gtime, DT);
      }
    };
    window.__protect = function (n) {
      for (let i = 0; i < n; i++) { sc.invulnMs = 1e6; if (sc.power) sc.power.shield = 999; window.__step(1); }
    };
    // protected frames with the player gun held off (fireCd stays huge)
    window.__calm = function (n) {
      for (let i = 0; i < n; i++) { sc.fireCd = 1e9; sc.invulnMs = 1e6; if (sc.power) sc.power.shield = 999; window.__step(1); }
    };
    // menu click helpers (physical y = base y + uiOff)
    window.__home = function (x, y) { sc.clickHome({ x: x, y: y + (sc.uiOff || 0) }); };
    window.__btn = function (x, y) { sc.clickButtons({ x: x, y: y + (sc.uiOff || 0) }, sc.uiOff || 0); };
  });
  // Random boss phases (piece 34): a random plan may summon adds. Pin a plan
  // without SUMMON here so the "no other foes" checks below stay exact; Boss
  // Rush with random plans is covered by test-bossphases.mjs.
  await page.evaluate(() => { if (window.LDD && window.LDD.bossphases) window.LDD.bossphases.force(['spread', 'spiral', 'charge']); });
  return { ctx, page, errors };
}

async function shot(page, name) {
  await page.evaluate(() => window.__lddGame.loop.wake());
  await page.waitForTimeout(420);
  await page.screenshot({ path: `${OUT}/${name}.png` });
  await page.evaluate(() => window.__lddGame.loop.sleep());
}

const RESULTS = [];
const fmtNum = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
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

  // ---- 1. locked before the first boss -----------------------------------
  const locked0 = await page.evaluate(() => {
    const L = window.LDD;
    const st = L.bossrush.state();
    return {
      mode: st.mode, active: st.active, unlocked: st.unlockedCount,
      panel: st.panel, data: L.bossrush.data(), saved: localStorage.getItem('laserdash.bossrush.v1'),
      list: L.bossrush.unlocked(), startRes: L.bossrush.start('dread'), startMode: L.bossrush.state().mode
    };
  });
  await shot(page, 'bossrush-menu-locked-412');
  const lockedTap = await page.evaluate(() => {
    const L = window.LDD;
    window.__home(206, 581);
    const st = L.bossrush.state();
    return { mode: st.mode, active: st.active, boardOpen: st.boardOpen, panel: st.panel, saved: localStorage.getItem('laserdash.bossrush.v1') };
  });
  const lockedOk = locked0.mode === 'menu' && locked0.active === false && locked0.unlocked === 0 &&
    locked0.panel && locked0.panel.visible === true && locked0.panel.title === 'BOSS RUSH' && locked0.panel.sub === 'LOCKED UNTIL FIRST BOSS' &&
    locked0.panel.btn === 'LOCKED' && locked0.list.length === 0 && locked0.startRes === false && locked0.startMode === 'menu' &&
    locked0.saved === null && Object.keys(locked0.data).length === 0 &&
    lockedTap.mode === 'menu' && lockedTap.active === false && lockedTap.boardOpen === false &&
    lockedTap.panel.sub === 'BEAT YOUR FIRST BOSS TO UNLOCK' && lockedTap.panel.btn === 'LOCKED' && lockedTap.saved === null;
  check('A.locked', lockedOk, { locked0, lockedTap });

  // ---- 2. unlock after beating the first campaign boss (level 10) --------
  const campaignWin = await page.evaluate(() => {
    const L = window.LDD;
    const sc = window.__lddGame.scene.scenes[0];
    const realBoss10 = L.levelDef(10).boss;
    const realLives10 = L.levelDef(10).lives;
    sc.startLevel(10);
    window.__step(1);
    sc.introT = 0;
    window.__step(2);
    const brActive = !!(sc.bossRush && sc.bossRush.active);
    const before = { coins: L.profile.coins };
    sc.kills = Math.max(0, sc.killTarget - L.levelDef(10).bossKills);   // boss level also asks for a few regular kills
    sc.killBoss();
    window.__step(2);
    const raw = JSON.parse(localStorage.getItem('laserdash.levels.v1') || 'null');
    const out = {
      realBoss10, realLives10, brActive,
      mode: sc.mode, levelDone: sc.levelDone, best10: raw && raw.best && raw.best['10'],
      levelStars: sc.levelStars, unlockedRaw: raw && raw.unlocked,
      unlockedBosses: L.bossrush.unlocked().map(b => b.key), brSaved: localStorage.getItem('laserdash.bossrush.v1')
    };
    // clean the campaign win screens and return to the menu
    if (sc.cardPickerOpen && sc.hideCardPicker) sc.hideCardPicker();
    if (sc.gateLayer && sc.closeGate) sc.closeGate(false);
    if (sc._runEnd) { sc.tweens.killTweensOf(sc._runEnd.layer); sc._runEnd.layer.setVisible(false); sc._runEndActive = false; }
    sc.showMenu();
    window.__step(1);
    out.panel = L.bossrush.state().panel;
    out.unlockedCount = L.bossrush.state().unlockedCount;
    return out;
  });
  const unlockOk = campaignWin.brActive === false && campaignWin.mode === 'over' && campaignWin.levelDone === true &&
    campaignWin.best10 && campaignWin.best10.s > 0 && campaignWin.unlockedRaw >= 11 &&
    campaignWin.unlockedBosses.length === 1 && campaignWin.unlockedBosses[0] === 'dread' && campaignWin.brSaved === null &&
    campaignWin.unlockedCount === 1 && campaignWin.panel && campaignWin.panel.sub === 'ONE BOSS \u00B7 30 SECONDS  \u00B7  BOSSES 1/11' &&
    campaignWin.panel.btn === 'PLAY';
  check('A.unlock', unlockOk, campaignWin);

  // ---- 3. entry from the menu: one boss = straight in, short boss intro --
  const intro = await page.evaluate(() => {
    const L = window.LDD;
    const sc = window.__lddGame.scene.scenes[0];
    window.__home(206, 581);
    window.__step(20);            // still inside the 0.8 s intro: clock frozen
    const st = L.bossrush.state();
    return {
      st, hpFor10: L.bossrush.hpFor(10), realLives10: L.levelDef(10).lives,
      realTime: L.levelDef(10).time, realBoss: L.levelDef(10).boss,
      crazyPanel: !!(sc._crazyPanel && sc._crazyPanel.layer.visible),
      crazyTag: !!(sc.crazyTag && sc.crazyTag.visible),
      introT: sc.introT
    };
  });
  await shot(page, 'bossrush-intro-412');
  const introRun = intro.st.run || {};
  const introOk = intro.st.active === true && intro.st.mode === 'play' && intro.st.boardOpen === false &&
    introRun.key === 'dread' && introRun.n === 10 && introRun.levelDef &&
    introRun.campaign === true && introRun.crazy === false && introRun.weekly === false &&
    introRun.levelDef.time === 30 && introRun.levelDef.kills === 1 && introRun.levelDef.boss === intro.hpFor10 &&
    intro.hpFor10 < intro.realBoss && introRun.levelDef.lives === intro.realLives10 &&
    introRun.levelDef.maxFoes === 0 && introRun.levelDef.maxBeams === 0 && introRun.levelDef.spawnEvery >= 1e8 &&
    introRun.levelDef.final === false && introRun.levelDef.bossAliens === false &&
    introRun.timeLeft === 30 && introRun.timeMax === 30 &&
    introRun.intro && introRun.intro.active === true && introRun.intro.short === true && introRun.intro.dur === 0.8 &&
    introRun.intro.name === 'DREADNOUGHT' && introRun.intro.key === 'dread' &&
    introRun.hud.hudOn === true && introRun.hud.wave === 'BOSS RUSH' && introRun.hud.kills === 'BOSS ' + intro.hpFor10 + '/' + intro.hpFor10 &&
    introRun.hud.time === '0:30' && intro.st.tag && intro.st.tag.visible === true && intro.st.tag.text === 'BOSS RUSH' &&
    intro.crazyPanel === false && intro.crazyTag === false;
  check('A.intro', introOk, intro);

  // ---- 4. the run: one boss, no other foes, 30 s clock -------------------
  const play = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const L = window.LDD;
    window.__calm(65);                          // finish the 0.8 s intro + 1 s: boss spawns
    const started = L.bossrush.state();
    let enemiesMax = 0, spawnsBlocked = 0;
    for (let i = 0; i < 150; i++) {
      sc.fireCd = 1e9; sc.invulnMs = 1e6; if (sc.power) sc.power.shield = 999;
      window.__step(1);
      if (sc.enemies.length > enemiesMax) enemiesMax = sc.enemies.length;
    }
    const mid = L.bossrush.state();
    const before = { e: sc.enemies.length };
    const eNull = sc.spawnLevelEnemy();
    const lRes = sc.spawnLevelLaser();
    const aNull = sc.spawnAlien('viper', 195);
    return {
      introActive: started.run.intro.active,
      bossAfterIntro: started.run.boss,
      midRun: mid.run,
      enemiesMax, before, eNull, lRes, aNull,
      cr: { crazy: sc.crazy, crazyInfo: sc.crazyInfo, crng: sc.crng === null, rng: sc.rng === null, lrng: sc.lrng === null },
      enemies: sc.enemies.length,
      foeShots: sc.foeShots.length,
      bossNow: mid.run.boss,
      lvl: mid.run.levelDef
    };
  });
  await shot(page, 'bossrush-play-412');
  const playOk = play.introActive === false && play.bossAfterIntro && play.bossAfterIntro.key === 'dread' &&
    play.bossAfterIntro.maxHp === intro.hpFor10 && play.bossAfterIntro.hp === intro.hpFor10 &&
    play.enemiesMax === 0 && play.before.e === 0 && play.eNull === null && play.lRes === undefined && play.aNull === null &&
    play.enemies === 0 && play.bossNow && play.bossNow.key === 'dread' && play.bossNow.maxHp === intro.hpFor10 &&
    play.midRun.timeLeft > 25 && play.midRun.timeLeft < 29.5 && play.midRun.timeMax === 30 &&
    play.midRun.levelDef.time === 30 && play.midRun.levelDef.kills === 1 &&
    play.cr.crazy === false && play.cr.crazyInfo === null && play.cr.crng === true && play.cr.rng === true && play.cr.lrng === true;
  check('A.run', playOk, play);

  // long sample (6 more seconds): still no regular enemies, timer keeps running
  const longRun = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const L = window.LDD;
    let enemiesMax = 0, seen = 0;
    const t0 = L.bossrush.state().run.timeLeft;
    for (let i = 0; i < 360; i++) {
      sc.fireCd = 1e9; sc.invulnMs = 1e6; if (sc.power) sc.power.shield = 999;
      window.__step(1);
      if (sc.enemies.length > enemiesMax) enemiesMax = sc.enemies.length;
      if (sc.foeShots.length > 0 || (sc.lasers && sc.lasers.length > 0)) seen++;
    }
    const st = L.bossrush.state();
    return {
      enemiesMax, seen, t0, t1: st.run.timeLeft, mode: st.mode, done: st.ended,
      boss: st.run.boss, dmg: st.run.dmg, hp: st.run.hp, maxHp: st.run.maxHp,
      aliens: sc.spawnAlien('hornet', 195)
    };
  });
  const longOk = longRun.enemiesMax === 0 && longRun.mode === 'play' && longRun.done === false &&
    longRun.t1 < longRun.t0 - 5 && longRun.t1 > longRun.t0 - 7 && longRun.boss && longRun.aliens === null;
  check('A.longRun', longOk, longRun);

  // ---- 5. win: real shot on the boss, reward, save, no campaign / XP -----
  const win = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const L = window.LDD;
    const today = (() => { const d = new Date(); const p = n => (n < 10 ? '0' : '') + n; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); })();
    const coins0 = L.profile.coins;
    const levels0 = localStorage.getItem('laserdash.levels.v1');
    const xp0 = localStorage.getItem('laserdash.shipxp.v1');
    const st0 = L.bossrush.state();
    const maxHp = st0.run.maxHp;
    const b = sc.boss;
    b.hp = 1;
    sc.shots.push({ x: b.x, y: b.y, vx: 0, vy: 0 });
    sc.checkHits();                   // hp 1 -> 0: killBoss -> campaignWin (boss rush path)
    window.__step(20);                // result card fade
    const st = L.bossrush.state();
    const raw = JSON.parse(localStorage.getItem('laserdash.bossrush.v1') || 'null');
    return {
      today, maxHp, st, raw,
      levels0, levels1: localStorage.getItem('laserdash.levels.v1'),
      xp0, xp1: localStorage.getItem('laserdash.shipxp.v1'),
      coins0, coins1: L.profile.coins,
      scScore: sc.score, scMode: sc.mode, levelDone: sc.levelDone,
      hudOn: !!sc.hudOn, tag: sc.brTag ? { vis: !!sc.brTag.visible, text: sc.brTag.text } : null,
      expectedScore: L.bossrush.scoreFor(maxHp, st.run.timeLeft, true),
      expectedCoins: L.bossrush.coinsFor(L.bossrush.scoreFor(maxHp, st.run.timeLeft, true), true)
    };
  });
  await shot(page, 'bossrush-result-412');
  const r = win.st.result || {};
  const runW = win.st.run;
  const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const winOk = win.scMode === 'over' && win.levelDone === true && runW.win === true && runW.ended === true &&
    win.st.resultVisible === true && win.st.active === true &&
    runW.score === win.expectedScore && runW.dmg === win.maxHp && runW.coins === win.expectedCoins &&
    win.expectedScore === win.maxHp * 10 + Math.round(runW.timeLeft * 50) + 200 &&
    r.visible === true && r.title === 'BOSS RUSH' && r.head === 'BOSS DOWN!' && r.badge === 'BOSS RUSH' &&
    r.score === fmt(runW.score) && r.best === 'BEST ' + fmt(runW.score) && r.newBest === true &&
    r.coins === 'COINS +' + runW.coins && r.stats.indexOf('DAMAGE 100%') >= 0 && r.stats.indexOf('TIME LEFT ') >= 0 &&
    r.retry === 'RETRY' && r.menu === 'MENU' &&
    win.raw && win.raw.dread && win.raw.dread.best === runW.score && win.raw.dread.date === win.today &&
    Object.keys(win.raw).length === 1 &&
    win.levels1 === win.levels0 && win.xp1 === win.xp0 && win.coins1 - win.coins0 === runW.coins &&
    win.hudOn === false && win.tag && win.tag.vis === false &&
    runW.crazy === false && runW.weekly === false;
  check('A.win', winOk, win);

  // ---- 6. reload: the save survives and the panel lists the boss ---------
  await page.reload({ waitUntil: 'load' });
  await page.waitForFunction(() => {
    const g = window.__lddGame;
    const sc = g && g.scene && g.scene.scenes[0];
    return sc && sc.ship && sc.brTag && window.LDD.bossrush && window.LDD.bossIntro && window.LDD.LEVELS && window.LDD.setLang;
  }, null, { timeout: 45000 });
  await page.waitForTimeout(900);
  await page.evaluate(() => {
    const DT = 1000 / 60;
    const g = window.__lddGame;
    const sc = g.scene.scenes[0];
    if (sc.helpOpen) sc.hideHelp();
    if (sc.nameOpen) sc.closeName();
    if (sc.introCard) sc.closeIntro();
    if (sc.gateLayer) sc.closeGate(false);
    if (sc.levelsOpen) sc.closeLevels();
    if (sc.settingsOpen) sc.closeSettings();
    g.loop.sleep();
    window.__gtime = performance.now();
    window.__step = function (n) { for (let i = 0; i < n; i++) { window.__gtime += DT; sc.sys.sceneUpdate.call(sc, window.__gtime, DT); } };
    window.__protect = function (n) { for (let i = 0; i < n; i++) { sc.invulnMs = 1e6; if (sc.power) sc.power.shield = 999; window.__step(1); } };
    window.__calm = function (n) { for (let i = 0; i < n; i++) { sc.fireCd = 1e9; sc.invulnMs = 1e6; if (sc.power) sc.power.shield = 999; window.__step(1); } };
    window.__home = function (x, y) { sc.clickHome({ x: x, y: y + (sc.uiOff || 0) }); };
    window.__btn = function (x, y) { sc.clickButtons({ x: x, y: y + (sc.uiOff || 0) }, sc.uiOff || 0); };
  });
  const reload = await page.evaluate(() => {
    const L = window.LDD;
    const st = L.bossrush.state();
    const raw = JSON.parse(localStorage.getItem('laserdash.bossrush.v1') || 'null');
    return { panel: st.panel, unlocked: st.unlockedCount, list: L.bossrush.unlocked(), best: L.bossrush.best('dread'), rec: L.bossrush.record('dread'), raw };
  });
  const reloadOk = reload.panel && reload.panel.sub === 'ONE BOSS \u00B7 30 SECONDS  \u00B7  BOSSES 1/11' && reload.panel.btn === 'PLAY' &&
    reload.unlocked === 1 && reload.list[0].key === 'dread' && reload.list[0].name === 'DREADNOUGHT' &&
    reload.best === win.raw.dread.best && reload.rec && reload.rec.date === win.today && reload.raw.dread.best === win.raw.dread.best;
  check('A.reload', reloadOk, reload);

  // ---- 7. RETRY (same boss, lower score keeps the best) + MENU ------------
  const retry = await page.evaluate(() => {
    const L = window.LDD;
    const sc = window.__lddGame.scene.scenes[0];
    window.__home(206, 581);          // one unlocked boss -> straight in
    window.__calm(65);                // intro + boss spawn
    window.__calm(660);               // burn 11 s so the second score is lower
    const b = sc.boss;
    b.hp = 1;
    sc.shots.push({ x: b.x, y: b.y, vx: 0, vy: 0 });
    sc.checkHits();
    window.__step(20);
    const st = L.bossrush.state();
    const out = { firstBest: L.bossrush.best('dread'), run: st.run, result: st.result };
    // RETRY button
    const b1 = st.result.retryBox;
    window.__btn(b1.cx, b1.cy);
    window.__step(2);
    const s2 = L.bossrush.state();
    out.afterRetry = {
      active: s2.active, mode: s2.mode, key: s2.run && s2.run.key, n: s2.run && s2.run.n,
      timeLeft: s2.run && s2.run.timeLeft, resultVisible: s2.resultVisible, ended: s2.ended,
      intro: s2.run && s2.run.intro, tagVis: s2.tag && s2.tag.visible
    };
    // finish the retry and click MENU on its result (burn 11 s: lower score)
    window.__calm(65);
    window.__calm(700);
    const bb = sc.boss;
    bb.hp = 1;
    sc.shots.push({ x: bb.x, y: bb.y, vx: 0, vy: 0 });
    sc.checkHits();
    window.__step(20);
    const s3 = L.bossrush.state();
    out.third = { win: s3.run.win, score: s3.run.score, best: s3.run.best, newBest: s3.run.newBest, resultBest: s3.result.best };
    const b2 = s3.result.menuBox;
    window.__btn(b2.cx, b2.cy);
    window.__step(2);
    const s4 = L.bossrush.state();
    out.afterMenu = { mode: s4.mode, active: s4.active, resultVisible: s4.resultVisible, boardOpen: s4.boardOpen, panel: s4.panel, tagVis: s4.tag && s4.tag.visible };
    return out;
  });
  const retryOk = retry.run.win === true && retry.run.newBest === false && retry.run.best === retry.firstBest &&
    retry.result.newBest === false && retry.result.best === 'BEST ' + fmt(retry.firstBest) &&
    retry.run.score < retry.firstBest &&
    retry.afterRetry.active === true && retry.afterRetry.mode === 'play' && retry.afterRetry.key === 'dread' && retry.afterRetry.n === 10 &&
    Math.abs(retry.afterRetry.timeLeft - 30) < 0.05 && retry.afterRetry.resultVisible === false && retry.afterRetry.ended === false &&
    retry.afterRetry.intro && retry.afterRetry.intro.active === true && retry.afterRetry.intro.short === true &&
    retry.third.win === true && retry.third.newBest === false && retry.third.best === retry.firstBest && retry.third.resultBest === 'BEST ' + fmt(retry.firstBest) &&
    retry.afterMenu.mode === 'menu' && retry.afterMenu.active === false && retry.afterMenu.resultVisible === false &&
    retry.afterMenu.boardOpen === false && retry.afterMenu.panel && retry.afterMenu.panel.visible === true && retry.afterMenu.tagVis === false;
  check('A.retryMenu', retryOk, retry);

  // ---- 8. loss by time ----------------------------------------------------
  const loseTime = await page.evaluate(() => {
    const L = window.LDD;
    const sc = window.__lddGame.scene.scenes[0];
    const best0 = L.bossrush.best('dread');
    const coins0 = L.profile.coins;
    const levels0 = localStorage.getItem('laserdash.levels.v1');
    const xp0 = localStorage.getItem('laserdash.shipxp.v1');
    const started = L.bossrush.start('dread');
    window.__calm(65);
    sc.boss.hp = sc.boss.maxHp - 35;
    window.__calm(1);
    sc.timeLeft = 0.25;
    window.__calm(40);
    window.__step(20);
    const st = L.bossrush.state();
    return {
      started, best0, coins0, st, run: st.run, result: st.result,
      coins1: L.profile.coins, best1: L.bossrush.best('dread'),
      raw: JSON.parse(localStorage.getItem('laserdash.bossrush.v1') || 'null'),
      levelsSame: localStorage.getItem('laserdash.levels.v1') === levels0,
      xpSame: localStorage.getItem('laserdash.shipxp.v1') === xp0,
      scMode: sc.mode
    };
  });
  await shot(page, 'bossrush-lose-time-412');
  const lt = loseTime;
  const ltOk = lt.started === true && lt.scMode === 'over' && lt.st.resultVisible === true &&
    lt.run.win === false && lt.run.reason === 'time' && lt.run.ended === true &&
    Math.abs(lt.run.dmg - 35) < 1 && Math.abs(lt.run.timeLeft) < 1 &&
    lt.run.score === Math.round(lt.run.dmg * 10) && lt.run.coins === Math.floor(lt.run.score / 100) &&
    lt.result.head === 'OUT OF TIME' && lt.result.title === 'BOSS RUSH' && lt.result.badge === 'BOSS RUSH' &&
    lt.result.newBest === false && lt.result.best === 'BEST ' + fmt(lt.best0) &&
    lt.result.score === fmt(lt.run.score) && lt.result.coins === 'COINS +' + lt.run.coins &&
    lt.result.stats.indexOf('TIME LEFT 0s') >= 0 && lt.result.stats.indexOf('DAMAGE ' + Math.round((lt.run.dmg / lt.run.maxHp) * 100) + '%') >= 0 &&
    lt.best1 === lt.best0 && lt.raw.dread.best === lt.best0 && lt.coins1 - lt.coins0 === lt.run.coins &&
    lt.levelsSame === true && lt.xpSame === true;
  check('A.loseTime', ltOk, lt);

  // ---- 9. loss by lives (RETRY from the fail card) ------------------------
  const loseLives = await page.evaluate(() => {
    const L = window.LDD;
    const sc = window.__lddGame.scene.scenes[0];
    const best0 = L.bossrush.best('dread');
    const coins0 = L.profile.coins;
    const lb = L.bossrush.state().result.retryBox;
    window.__btn(lb.cx, lb.cy);
    window.__step(2);
    const retryState = L.bossrush.state();
    window.__calm(65);
    sc.boss.hp = sc.boss.maxHp - 20;
    window.__calm(2);
    const lives0 = sc.hitsLeft;
    let guard = 0;
    while (sc.hitsLeft > 0 && guard++ < 12) {
      sc.invulnMs = 0; sc.power.shield = 0;
      sc.damagePlayer(1, sc.ship.x, sc.ship.y);
    }
    window.__step(20);
    const st = L.bossrush.state();
    const out = {
      retryKey: retryState.run && retryState.run.key, retryActive: retryState.active,
      lives0, hitsLeft: sc.hitsLeft, scMode: sc.mode, best0, coins0,
      coins1: L.profile.coins, best1: L.bossrush.best('dread'),
      st, run: st.run, result: st.result, shipVis: !!(sc.ship && sc.ship.visible),
      raw: JSON.parse(localStorage.getItem('laserdash.bossrush.v1') || 'null')
    };
    // back to the menu for the next steps
    const mb = st.result.menuBox;
    window.__btn(mb.cx, mb.cy);
    window.__step(2);
    return out;
  });
  await shot(page, 'bossrush-lose-lives-412');
  const ll = loseLives;
  const llOk = ll.retryKey === 'dread' && ll.retryActive === true && ll.lives0 >= 3 && ll.hitsLeft === 0 && ll.scMode === 'over' &&
    ll.run.win === false && ll.run.reason === 'lives' && ll.run.ended === true &&
    Math.abs(ll.run.dmg - 20) < 1 && ll.run.score === Math.round(ll.run.dmg * 10) &&
    ll.run.coins === Math.floor(ll.run.score / 100) &&
    ll.result.head === 'SHIP DOWN' && ll.result.newBest === false && ll.result.best === 'BEST ' + fmt(ll.best0) &&
    ll.result.stats.indexOf('DAMAGE ' + Math.round((ll.run.dmg / ll.run.maxHp) * 100) + '%') >= 0 &&
    ll.best1 === ll.best0 && ll.raw.dread.best === ll.best0 && ll.coins1 - ll.coins0 === ll.run.coins &&
    ll.shipVis === false;
  check('A.loseLives', llOk, ll);

  // ---- 10. boss pick board: image + name + best; card starts the boss ----
  const board = await page.evaluate(() => {
    const L = window.LDD;
    const sc = window.__lddGame.scene.scenes[0];
    const raw = JSON.parse(localStorage.getItem('laserdash.levels.v1') || 'null');
    raw.best['20'] = { s: 999, t: 5 };
    raw.best['40'] = { s: 1500, t: 9 };
    localStorage.setItem('laserdash.levels.v1', JSON.stringify(raw));
    L.loadLevels();
    sc.showMenu();
    window.__step(1);
    const s0 = L.bossrush.state();
    window.__home(206, 581);
    window.__step(2);
    const s1 = L.bossrush.state();
    const cards = s1.cards.map(c => ({
      key: c.key, n: c.n, name: c.name, best: c.best, tex: c.tex,
      texOk: !!c.tex && sc.textures.exists(c.tex), x: c.x, y: c.y, w: c.w, h: c.h
    }));
    const bp = L.bossrush.labels.board;
    return {
      s0panel: s0.panel, unlocked: s1.unlockedCount, boardOpen: s1.boardOpen,
      board: s1.board, cards, bp, W: L.W, bestDread: L.bossrush.best('dread')
    };
  });
  await shot(page, 'bossrush-board-412');
  // Mission 7: boss pictures load on demand (BOSS RUSH board), so wake the
  // loop until the cards carry their picture, then read the repainted cards.
  await page.evaluate(() => window.__lddGame.loop.wake());
  await page.waitForFunction(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const c = sc._brCards || [];
    return c.length > 0 && c.every(x => x.tex && sc.textures.exists(x.tex));
  }, null, { timeout: 12000 }).catch(() => {});
  await page.waitForTimeout(150);
  await page.evaluate(() => window.__lddGame.loop.sleep());
  board.cards = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    return (sc._brCards || []).map(c => ({
      key: c.key, n: c.n, name: c.name ? c.name.text : '', best: c.best ? c.best.text : '', tex: c.tex,
      texOk: !!c.tex && sc.textures.exists(c.tex), x: c.rect.x, y: c.rect.y, w: c.rect.w, h: c.rect.h
    }));
  });
  const cardsOk = board.cards.length === 3 && board.cards[0].key === 'dread' && board.cards[1].key === 'ignis' && board.cards[2].key === 'bio' &&
    board.cards[0].name === 'DREADNOUGHT' && board.cards[1].name === 'IGNIS CORE' && board.cards[2].name === 'BIO-MATRIARCH' &&
    board.cards[0].best === 'BEST ' + fmt(board.bestDread) && board.bestDread > 0 &&
    board.cards[1].best === 'BEST 0' && board.cards[2].best === 'BEST 0' &&
    board.cards.every(c => c.texOk === true) &&
    board.cards.every(c => c.x >= board.bp.x && c.x + c.w <= board.bp.x + board.bp.w && c.y >= board.bp.y && c.y + c.h <= board.bp.y + board.bp.h) &&
    board.s0panel.sub === 'ONE BOSS \u00B7 30 SECONDS  \u00B7  BOSSES 3/11' &&
    board.boardOpen === true && board.board.visible === true && board.board.title === 'BOSS RUSH' &&
    board.board.sub === 'SELECT BOSS' && board.board.close === 'CLOSE' && board.unlocked === 3;
  check('A.board', cardsOk, board);

  const boardFlow = await page.evaluate(() => {
    const L = window.LDD;
    const sc = window.__lddGame.scene.scenes[0];
    window.__home(4, 320);                  // outside tap closes the board
    window.__step(1);
    const closed = L.bossrush.state();
    window.__home(206, 581);                // panel opens the board again
    window.__step(1);
    const reopened = L.bossrush.state();
    // card 2: BIO-MATRIARCH (level 40, boss that summons aliens in the campaign)
    const c = reopened.cards[2];
    window.__home(c.x + c.w / 2, c.y + c.h / 2);
    window.__step(2);
    const started = L.bossrush.state();
    window.__calm(65);
    const play = L.bossrush.state();
    // dash still works (level 40 is a CRAZY night in the campaign)
    sc.dashCd = 0; sc.dashT = 0;
    const dashRes = sc.tryDash();
    window.__step(1);
    const out = {
      hp40: L.bossrush.hpFor(40),
      closedOpen: closed.boardOpen, closedMode: closed.mode, closedPanel: closed.panel,
      reopenedOpen: reopened.boardOpen,
      key: started.run && started.run.key, n: started.run && started.run.n,
      intro: started.run && started.run.intro,
      lvl: play.run.levelDef, boss: play.run.boss, crazy: play.run.crazy,
      enemies: sc.enemies.length, alienNull: sc.spawnAlien('viper', 195),
      dashRes, dashT: sc.dashT
    };
    // finish: leave to the menu
    L.bossrush.state;
    window.__btn; sc.showMenu(); window.__step(1);
    out.menuMode = L.bossrush.state().mode;
    return out;
  });
  const bf = boardFlow;
  const bfOk = bf.closedOpen === false && bf.closedMode === 'menu' && bf.closedPanel.visible === true &&
    bf.reopenedOpen === true && bf.key === 'bio' && bf.n === 40 &&
    bf.intro && bf.intro.active === true && bf.intro.short === true && bf.intro.name === 'BIO-MATRIARCH' && bf.intro.key === 'bio' &&
    bf.lvl.n === 40 && bf.lvl.time === 30 && bf.lvl.boss === bf.hp40 && bf.lvl.bossAliens === false && bf.lvl.final === false &&
    bf.boss && bf.boss.key === 'bio' && bf.boss.maxHp === bf.hp40 &&
    bf.crazy === false && bf.enemies === 0 && bf.alienNull === null &&
    bf.dashRes !== false && bf.dashT > 0 && bf.menuMode === 'menu';
  check('A.boardFlow', bfOk, bf);

  // ---- 11. i18n in ar / fr / es / en -------------------------------------
  const i18n = {};
  for (const lang of ['ar', 'fr', 'es', 'en']) {
    i18n[lang] = await page.evaluate(async (lg) => {
      const L = window.LDD;
      const sc = window.__lddGame.scene.scenes[0];
      L.setLang(lg);
      await new Promise(r => setTimeout(r, 80));
      sc.showMenu();
      window.__step(1);
      const menu = L.bossrush.state().panel;
      window.__home(206, 581);
      window.__step(1);
      const s1 = L.bossrush.state();
      const board = s1.board;
      const cb = board.closeBox;
      window.__home(cb.cx, cb.cy);
      window.__step(1);
      // quick win for the result texts
      L.bossrush.start('dread');
      window.__calm(65);
      const b = sc.boss;
      b.hp = 1;
      sc.shots.push({ x: b.x, y: b.y, vx: 0, vy: 0 });
      sc.checkHits();
      window.__step(20);
      const res = L.bossrush.state().result;
      return {
        menu: { title: menu.title, sub: menu.sub, btn: menu.btn },
        board: { title: board.title, sub: board.sub, close: board.close },
        result: { title: res.title, head: res.head, badge: res.badge, best: res.best, coins: res.coins, stats: res.stats, retry: res.retry, menu: res.menu }
      };
    }, lang);
    if (lang === 'ar') {
      await page.evaluate(() => window.__step(10));
      await shot(page, 'bossrush-result-ar-412');
    }
    await page.evaluate(() => {
      const sc = window.__lddGame.scene.scenes[0];
      sc.showMenu();
      window.__step(1);
    });
  }
  await page.evaluate(() => window.LDD.setLang('en'));
  const i18nOk = {
    ar: i18n.ar.menu.title === 'اندفاع الزعماء' && i18n.ar.menu.btn === 'العب' &&
      i18n.ar.menu.sub.indexOf('زعيم واحد') === 0 && i18n.ar.menu.sub.indexOf('الزعماء 3/11') > 0 &&
      i18n.ar.board.title === 'اندفاع الزعماء' && i18n.ar.board.sub === 'اختر زعيم' && i18n.ar.board.close === 'إغلاق' &&
      i18n.ar.result.title === 'اندفاع الزعماء' && i18n.ar.result.head === 'الزعيم سقط!' && i18n.ar.result.badge === 'اندفاع الزعماء' &&
      i18n.ar.result.retry === 'إعادة' && i18n.ar.result.menu === 'القائمة' &&
      i18n.ar.result.best.indexOf('الأفضل ') === 0 && i18n.ar.result.coins.indexOf('العملات +') === 0 &&
      i18n.ar.result.stats.indexOf('الضرر 100%') === 0 && i18n.ar.result.stats.indexOf('الوقت المتبقي ') > 0,
    fr: i18n.fr.menu.title === 'BOSS RUSH' && i18n.fr.menu.btn === 'JOUER' &&
      i18n.fr.menu.sub.indexOf('UN BOSS \u00B7 30 SECONDES') === 0 && i18n.fr.menu.sub.indexOf('BOSS 3/11') > 0 &&
      i18n.fr.board.sub === 'CHOISIR UN BOSS' && i18n.fr.board.close === 'FERMER' &&
      i18n.fr.result.head === 'BOSS À TERRE !' && i18n.fr.result.retry === 'RÉESSAYER' && i18n.fr.result.menu === 'MENU' &&
      i18n.fr.result.best.indexOf('MEILLEUR ') === 0 && i18n.fr.result.coins.indexOf('PIÈCES +') === 0 &&
      i18n.fr.result.stats.indexOf('DÉGÂTS 100%') === 0 && i18n.fr.result.stats.indexOf('TEMPS RESTANT ') > 0,
    es: i18n.es.menu.title === 'FIEBRE DE JEFES' && i18n.es.menu.btn === 'JUGAR' &&
      i18n.es.menu.sub.indexOf('UN JEFE \u00B7 30 SEGUNDOS') === 0 && i18n.es.menu.sub.indexOf('JEFES 3/11') > 0 &&
      i18n.es.board.title === 'FIEBRE DE JEFES' && i18n.es.board.sub === 'ELIGE UN JEFE' && i18n.es.board.close === 'CERRAR' &&
      i18n.es.result.head === '¡JEFE DERROTADO!' && i18n.es.result.badge === 'FIEBRE DE JEFES' &&
      i18n.es.result.retry === 'REINTENTAR' && i18n.es.result.menu === 'MENÚ' &&
      i18n.es.result.best.indexOf('MEJOR ') === 0 && i18n.es.result.coins.indexOf('MONEDAS +') === 0 &&
      i18n.es.result.stats.indexOf('DAÑO 100%') === 0 && i18n.es.result.stats.indexOf('TIEMPO RESTANTE ') > 0,
    en: i18n.en.menu.title === 'BOSS RUSH' && i18n.en.menu.sub.indexOf('ONE BOSS \u00B7 30 SECONDS') === 0 &&
      i18n.en.menu.btn === 'PLAY' && i18n.en.board.sub === 'SELECT BOSS' && i18n.en.board.close === 'CLOSE' &&
      i18n.en.result.head === 'BOSS DOWN!' && i18n.en.result.badge === 'BOSS RUSH' &&
      i18n.en.result.retry === 'RETRY' && i18n.en.result.menu === 'MENU' &&
      i18n.en.result.best.indexOf('BEST ') === 0 && i18n.en.result.coins.indexOf('COINS +') === 0 &&
      i18n.en.result.stats.indexOf('DAMAGE 100%') === 0 && i18n.en.result.stats.indexOf('TIME LEFT ') > 0
  };
  check('A.i18n', i18nOk.ar && i18nOk.fr && i18nOk.es && i18nOk.en, { i18n, i18nOk });
  check('A.errors', errors.length === 0, errors.slice(0, 5));
  RESULTS.push({ group: 'A.errorsCount', ok: errors.length === 0 });
  await ctx.close();
}

/* ========================================================================== */
/*  B. 1280x800                                                                */
/* ========================================================================== */
{
  const { ctx, page, errors } = await open(browser, 1280, 800, { best: { 10: { s: 1200, t: 6 }, 20: { s: 800, t: 4 } } });

  const menu = await page.evaluate(() => {
    const L = window.LDD;
    const st = L.bossrush.state();
    return {
      panel: st.panel, unlocked: st.unlockedCount, labels: L.bossrush.labels,
      ws: L.widescreen && L.widescreen.state ? L.widescreen.state() : null,
      H: st.H, uiOff: st.uiOff
    };
  });
  await shot(page, 'bossrush-menu-1280');
  const menuOk = menu.panel && menu.panel.visible === true && menu.panel.title === 'BOSS RUSH' &&
    menu.panel.sub === 'ONE BOSS \u00B7 30 SECONDS  \u00B7  BOSSES 2/11' && menu.panel.btn === 'PLAY' && menu.unlocked === 2 &&
    menu.labels.panel.y >= 492 && menu.labels.panel.y + menu.labels.panel.h <= 556 &&
    menu.labels.panel.x >= 0 && menu.labels.panel.x + menu.labels.panel.w <= 412;

  const board = await page.evaluate(() => {
    const L = window.LDD;
    const sc = window.__lddGame.scene.scenes[0];
    window.__home(206, 581);
    window.__step(2);
    const st = L.bossrush.state();
    return {
      open: st.boardOpen, board: st.board,
      cards: st.cards.map(c => ({ key: c.key, name: c.name, best: c.best, tex: c.tex, texOk: !!c.tex && sc.textures.exists(c.tex), x: c.x, y: c.y, w: c.w, h: c.h })),
      W: L.W, H: sc.H, uiOff: sc.uiOff, layerY: sc.brBoardLayer ? sc.brBoardLayer.y : -1
    };
  });
  // Mission 7: wait for the on-demand boss pictures, then read the repainted cards.
  await page.evaluate(() => window.__lddGame.loop.wake());
  await page.waitForFunction(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const c = sc._brCards || [];
    return c.length > 0 && c.every(x => x.tex && sc.textures.exists(x.tex));
  }, null, { timeout: 12000 }).catch(() => {});
  await page.waitForTimeout(150);
  await page.evaluate(() => window.__lddGame.loop.sleep());
  board.cards = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    return (sc._brCards || []).map(c => ({
      key: c.key, n: c.n, name: c.name ? c.name.text : '', best: c.best ? c.best.text : '', tex: c.tex,
      texOk: !!c.tex && sc.textures.exists(c.tex), x: c.rect.x, y: c.rect.y, w: c.rect.w, h: c.rect.h
    }));
  });
  await shot(page, 'bossrush-board-1280');
  const boardWOk = board.open === true && board.board.visible === true && board.board.title === 'BOSS RUSH' &&
    board.board.sub === 'SELECT BOSS' && board.cards.length === 2 &&
    board.cards[0].key === 'dread' && board.cards[0].name === 'DREADNOUGHT' && board.cards[1].key === 'ignis' &&
    board.cards[0].texOk === true && board.cards[1].texOk === true &&
    board.cards[0].best === 'BEST 0' && board.cards[1].best === 'BEST 0' &&
    board.cards.every(c => c.x >= board.board.rect.x && c.x + c.w <= board.board.rect.x + board.board.rect.w) &&
    board.layerY === board.uiOff;

  const run = await page.evaluate(() => {
    const L = window.LDD;
    const sc = window.__lddGame.scene.scenes[0];
    const st0 = L.bossrush.state();
    const c = st0.cards[1];                   // IGNIS CORE (level 20)
    window.__home(c.x + c.w / 2, c.y + c.h / 2);
    window.__step(20);
    const intro = L.bossrush.state();
    window.__calm(150);
    const play = L.bossrush.state();
    const out = {
      hp20: L.bossrush.hpFor(20),
      intro: { active: intro.run.intro.active, short: intro.run.intro.short, dur: intro.run.intro.dur, name: intro.run.intro.name, key: intro.run.key },
      play: { mode: play.run ? play.mode : '', key: play.run.key, n: play.run.n, boss: play.run.boss, timeLeft: play.run.timeLeft, hud: play.run.hud, tag: play.tag, lvl: play.run.levelDef, crazy: play.run.crazy },
      enemies: sc.enemies.length
    };
    return out;
  });
  await page.evaluate(() => window.__calm(30));
  await shot(page, 'bossrush-intro-1280-play');
  const runWOk = run.intro.active === true && run.intro.short === true && run.intro.dur === 0.8 && run.intro.name === 'IGNIS CORE' &&
    run.play.key === 'ignis' && run.play.n === 20 && run.play.boss && run.play.boss.key === 'ignis' && run.play.boss.maxHp === run.hp20 &&
    run.play.timeLeft < 28 && run.play.timeLeft > 24 && run.play.lvl.time === 30 && run.play.lvl.boss === run.hp20 &&
    run.play.hud.wave === 'BOSS RUSH' && run.play.hud.kills === 'BOSS ' + run.hp20 + '/' + run.hp20 &&
    run.play.tag && run.play.tag.visible === true && run.play.tag.text === 'BOSS RUSH' && run.enemies === 0 && run.play.crazy === false;

  const result = await page.evaluate(() => {
    const L = window.LDD;
    const sc = window.__lddGame.scene.scenes[0];
    const before = L.bossrush.best('ignis');
    const coins0 = L.profile.coins;
    const b = sc.boss;
    b.hp = 1;
    sc.shots.push({ x: b.x, y: b.y, vx: 0, vy: 0 });
    sc.checkHits();
    window.__step(20);
    const st = L.bossrush.state();
    return {
      before, coins0, coins1: L.profile.coins, run: st.run, result: st.result, visible: st.resultVisible,
      layerY: sc._brResult.layer.y, uiOff: sc.uiOff, H: sc.H, W: L.W,
      ws: L.widescreen && L.widescreen.state ? L.widescreen.state() : null
    };
  });
  await shot(page, 'bossrush-result-1280');
  const resW = result.result;
  const resWOk = result.visible === true && result.run.win === true && result.before === 0 &&
    result.run.newBest === true && result.run.best === result.run.score &&
    resW.title === 'BOSS RUSH' && resW.head === 'BOSS DOWN!' && resW.badge === 'BOSS RUSH' &&
    resW.score === fmtNum(result.run.score) && resW.best === 'BEST ' + fmtNum(result.run.score) && resW.newBest === true &&
    resW.coins === 'COINS +' + result.run.coins && resW.stats.indexOf('DAMAGE 100%') === 0 &&
    result.coins1 - result.coins0 === result.run.coins &&
    resW.retry === 'RETRY' && resW.menu === 'MENU' &&
    resW.retryBox.cy + result.uiOff <= result.H && resW.menuBox.cy + result.uiOff <= result.H &&
    result.layerY === result.uiOff && result.ws && result.ws.active === true;

  check('B.wide', menuOk && boardWOk && runWOk && resWOk && errors.length === 0, { menu, board, run, result, errors: errors.slice(0, 5) });
  await ctx.close();
}

await browser.close();

const FLAT = ['A.locked', 'A.unlock', 'A.intro', 'A.run', 'A.longRun', 'A.win', 'A.reload', 'A.retryMenu', 'A.loseTime', 'A.loseLives', 'A.board', 'A.boardFlow', 'A.i18n', 'A.errors', 'B.wide'];
const by = {};
for (const r of RESULTS) if (!(r.group in by)) by[r.group] = by[r.group] !== false && r.ok;
const flat = FLAT.map(g => g + '=' + (by[g] ? 'PASS' : 'FAIL'));
const pass = FLAT.filter(g => by[g]).length;

console.log('RESULT ' + pass + '/' + FLAT.length + ' PASS  ' + flat.join(' '));
process.exit(pass === FLAT.length ? 0 : 1);
