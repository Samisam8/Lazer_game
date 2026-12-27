import { chromium } from 'playwright';
import fs from 'fs';
const ROOT = '/workspace/chats/e719b47b772d575f6b21b24b';
const GAME = `${ROOT}/dist/game`;
const BASE = 'http://127.0.0.1:8123/index.html?x=pg';
const OFFLINE = 'http://127.0.0.1:8124/index.html?x=pgoff';
let failed = 0, passed = 0;
function check(name, ok, detail) {
  if (ok) { passed++; console.log('PASS ' + name); }
  else { failed++; console.log('FAIL ' + name + ' :: ' + JSON.stringify(detail === undefined ? null : detail).slice(0, 700)); }
}

/* ---------------------------- static checks ---------------------------- */
const html = fs.readFileSync(`${GAME}/index.html`, 'utf8');
const head = html.slice(0, html.indexOf('</head>'));
const firstScript = (head.match(/<script\b[^>]*>/g) || [])[0] || '';
check('index: first script in head is the Playgama Bridge, no async/defer',
  /^<script src="https:\/\/bridge\.playgama\.com\/v2\/stable\/playgama-bridge\.js">$/.test(firstScript), firstScript);
check('index: bridge script tag has no async/defer', !/bridge\.playgama[^>]*(async|defer)/.test(html));
check('index: bridge.initialize is called before game scripts load', /\.initialize\(\)/.test(head) && !/laser-dodge-core\.js/.test(head.slice(0, head.indexOf('initialize'))));
check('index: one script bundle + Phaser, every file uses ?v=12 (no ?v=10 / ?v=9)',
  (html.match(/\?v=12/g) || []).length >= 5 &&
  /'laser-dodge-all\.js\?v=12'/.test(html) && /'assets\/vendor\/phaser\.min\.js\?v=12'/.test(html) &&
  !/:v=10|[?&]v=10/.test(html) && !/[?&]v=9/.test(html),
  (html.match(/\?v=12/g) || []).length);

const cfgPath = `${GAME}/playgama-bridge-config.json`;
let cfg = null;
try { cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')); } catch (e) { /* fail below */ }
check('config: playgama-bridge-config.json is valid JSON next to index.html', !!cfg, cfg);
check('config: interstitial minimum delay + rewarded placements present',
  !!cfg && cfg.advertisement && typeof cfg.advertisement.minimumDelayBetweenInterstitial === 'number' &&
  cfg.advertisement.minimumDelayBetweenInterstitial > 0 &&
  Array.isArray(cfg.advertisement.rewarded.placements) && cfg.advertisement.rewarded.placements.length >= 3 &&
  Array.isArray(cfg.advertisement.interstitial.placements) && cfg.advertisement.interstitial.placements.length >= 3, cfg && cfg.advertisement);

const rootFiles = fs.readdirSync(GAME).filter(f => /\.(html|js|css|json)$/.test(f));
const badPoki = rootFiles.filter(f => /poki/i.test(fs.readFileSync(`${GAME}/${f}`, 'utf8')));
check('game files: no Poki references left', badPoki.length === 0, badPoki);
check('game files: laser-dodge-poki.js is gone', !fs.existsSync(`${GAME}/laser-dodge-poki.js`));
check('game files: playgama adapter exists', fs.existsSync(`${GAME}/laser-dodge-playgama.js`));
const offlineHtml = fs.readFileSync(`${ROOT}/dist/offline/index.html`, 'utf8');
check('offline: no network bridge tag, no cache keys, asset map before boot',
  !/https?:\/\//.test(offlineHtml.replace(/xmlns[^"]*"/g, '')) && !/\?v=/.test(offlineHtml) &&
  offlineHtml.indexOf('laser-dodge-offline-assets.js') > 0, offlineHtml.slice(0, 300));

/* ---------------------------- browser helpers -------------------------- */
function bridgeScript(opts) {
  // opts: { init: 'ok'|'fail'|'reject', audio: bool, saved: {key: value}, lbType }
  return `window.__pg = { msgs: [], sets: [], dels: [], rewarded: [], inter: [], ls: {}, ads: { rewardedSupported: true, interSupported: true } };
  window.bridge = (function () {
    var O = ${JSON.stringify(opts)};
    var ls = {};
    function emit(ev, v) { (ls[ev] || []).slice().forEach(function (fn) { try { fn(v); } catch (e) {} }); }
    function on(ev, fn) { (ls[ev] = ls[ev] || []).push(fn); }
    var b = {
      initialize: function () {
        if (O.init === 'fail') return Promise.reject(new Error('init failed'));
        if (O.init === 'reject') return Promise.reject(new Error('init failed'));
        return Promise.resolve();
      },
      EVENT_NAME: { REWARDED_STATE_CHANGED: 'rewarded_state_changed', INTERSTITIAL_STATE_CHANGED: 'interstitial_state_changed', AUDIO_STATE_CHANGED: 'audio_state_changed', PAUSE_STATE_CHANGED: 'pause_state_changed' },
      platform: {
        isAudioEnabled: O.audio !== false, isPaused: false, language: 'en',
        sendMessage: function (m) { window.__pg.msgs.push(m); return Promise.resolve(); },
        on: on
      },
      advertisement: {
        isInterstitialSupported: O.interSupported !== false,
        isRewardedSupported: O.rewardedSupported !== false,
        showInterstitial: function (p) {
          window.__pg.inter.push(p);
          emit('interstitial_state_changed', 'opened');
          setTimeout(function () { emit('interstitial_state_changed', 'closed'); }, 40);
        },
        showRewarded: function (p) {
          window.__pg.rewarded.push(p);
          emit('rewarded_state_changed', 'opened');
          setTimeout(function () {
            if (O.adMode === 'fail') { emit('rewarded_state_changed', 'failed'); return; }
            if (O.adMode === 'closed') { emit('rewarded_state_changed', 'closed'); return; }
            emit('rewarded_state_changed', 'rewarded');
            emit('rewarded_state_changed', 'closed');
          }, 40);
        },
        on: on
      },
      storage: {
        get: function (keys) {
          window.__pg.getKeys = (keys || []).slice();
          var o = {};
          (keys || []).forEach(function (k) { o[k] = (O.saved && Object.prototype.hasOwnProperty.call(O.saved, k)) ? O.saved[k] : null; });
          return Promise.resolve(o);
        },
        set: function (ks, vs) { window.__pg.sets.push({ k: ks.slice ? ks.slice() : ks, v: vs }); return Promise.resolve(); },
        delete: function (ks) { window.__pg.dels.push(ks.slice ? ks.slice() : ks); return Promise.resolve(); }
      },
      leaderboards: {
        type: O.lbType || 'not_available',
        setScore: function (id, s) { window.__pg.lbScores = window.__pg.lbScores || []; window.__pg.lbScores.push({ id: id, s: s }); return Promise.resolve(); },
        getEntries: function (id) { return Promise.resolve([{ id: 'p1', name: 'NOVA', score: 4321, rank: 1 }]); }
      },
      __emit: emit
    };
    return b;
  })();`;
}

async function open(browser, url, opts, viewport, touch, noBridge) {
  const ctx = await browser.newContext({ viewport: viewport || { width: 412, height: 915 }, hasTouch: !!touch, isMobile: !!touch, locale: 'en-US' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error' && !/Cross-Origin-Opener-Policy/.test(m.text())) errors.push(m.text()); });
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
  await page.route('**/playgama-bridge.js*', r => r.fulfill({ status: 200, contentType: 'application/javascript',
    body: noBridge ? '/* no bridge */' : bridgeScript(opts || {}) }));
  await page.addInitScript(() => {
    try {
      if (localStorage.getItem('__pg_seeded')) return;
      localStorage.setItem('__pg_seeded', '1');
      localStorage.setItem('laserdash.levels.v1', JSON.stringify({ unlocked: 5, stars: {}, best: {} }));
      localStorage.setItem('laserdash.skins.v1', JSON.stringify({ owned: { v1a: true }, equipped: 'v1a' }));
      localStorage.setItem('laserdash.upgrades.v1', JSON.stringify({ fire: 0, shield: 0, magnet: 0, speed: 0 }));
      localStorage.setItem('laserdash.coins.v1', '500');
      localStorage.setItem('laserdash.lang.v1', 'en');
      ['help', 'ouch', 'tutorial', 'firstfly', 'parry', 'tips'].forEach(k => {
        if (k === 'parry') localStorage.setItem('laserdash.parry.v1', JSON.stringify({ tip: 1 }));
        else if (k === 'tips') localStorage.setItem('laserdash.tips.v1', JSON.stringify({ mini: 1, hex: 1, eye: 1 }));
        else localStorage.setItem('laserdash.' + k + '.v1', '1');
      });
    } catch (e) {}
  });
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => {
    const g = window.__lddGame;
    return g && g.scene && g.scene.scenes[0] && g.scene.scenes[0].ship && window.LDD && window.LDD.ads;
  }, null, { timeout: 45000 });
  await page.waitForTimeout(2300);
  return { ctx, page, errors };
}

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] });

/* ---------------------------- 1. successful init ----------------------- */
{
  const saved = { 'laserdash.coins.v1': '7777' };
  const { ctx, page, errors } = await open(browser, BASE + '&ok=1', { init: 'ok', saved, adMode: 'reward' }, { width: 412, height: 915 }, true);
  const init = await page.evaluate(() => ({
    keys: window.__pg.getKeys, coins: window.LDD.profile.coins, stored: localStorage.getItem('laserdash.coins.v1'),
    avail: window.LDD.ads.available, rew: window.LDD.ads.rewardedAvailable(), msgs: window.__pg.msgs.slice(),
    ready: window.LDD_PG.ready
  }));
  check('init ok: bridge.initialize resolved and adapter is ready', init.ready === true && init.avail === true && init.rew === true, init);
  check('storage: one storage.get call with all laserdash.* keys at startup', Array.isArray(init.keys) && init.keys.length >= 40 && init.keys.every(k => k.indexOf('laserdash.') === 0), init.keys && init.keys.length);
  check('storage: bridge value restored before the game reads it (coins 7777)', init.coins === 7777 && init.stored === '7777', init);
  check('messages: in_game_loading_started and game_ready sent', init.msgs.includes('in_game_loading_started') && init.msgs.includes('game_ready'), init.msgs);

  // write -> debounced storage.set (one call, batch)
  await page.evaluate(() => {
    localStorage.setItem('laserdash.coins.v1', '8123');
    localStorage.setItem('laserdash.best.v1', '4567');
  });
  // the flush is debounced (150 ms): wait for the batched call (a slow VM can
  // delay the timer past a fixed 350 ms sleep)
  await page.waitForFunction(() => {
    const st = (window.__pg && window.__pg.sets) || [];
    return st.some(x => x.k.includes('laserdash.coins.v1') && x.k.includes('laserdash.best.v1'));
  }, null, { timeout: 4000 }).catch(() => {});
  await page.waitForTimeout(120);
  const st = await page.evaluate(() => window.__pg.sets.slice());
  const batch = st.find(x => x.k.includes('laserdash.coins.v1') && x.k.includes('laserdash.best.v1'));
  check('storage: write goes to bridge.storage.set in one batched call',
    !!batch && batch.v[batch.k.indexOf('laserdash.coins.v1')] === '8123' && batch.v[batch.k.indexOf('laserdash.best.v1')] === '4567' && st.length <= 8, st);

  // rewarded: rewarded state grants; closed/failed does not
  const r1 = await page.evaluate(() => window.LDD.ads.rewarded('revive'));
  const r2 = await page.evaluate(async () => {
    // make stub end in closed (no reward)
    const orig = window.bridge.advertisement.showRewarded;
    window.bridge.advertisement.showRewarded = function (p) {
      window.__pg.rewarded.push(p);
      window.bridge.__emit('rewarded_state_changed', 'opened');
      setTimeout(function () { window.bridge.__emit('rewarded_state_changed', 'closed'); }, 30);
    };
    const res = await window.LDD.ads.rewarded('double_coins');
    window.bridge.advertisement.showRewarded = orig;
    return res;
  });
  check('rewarded: true only for state rewarded, false for closed', r1 === true && r2 === false, { r1, r2 });
  const rewCalls = await page.evaluate(() => window.__pg.rewarded.slice());
  check('rewarded: placement passed through', rewCalls.includes('revive') && rewCalls.includes('double_coins'), rewCalls);

  // interstitial supported
  const inter = await page.evaluate(() => window.LDD.ads.interstitial('level_completed'));
  const interCalls = await page.evaluate(() => window.__pg.inter.slice());
  check('interstitial: supported call resolves true with placement', inter === true && interCalls.includes('level_completed'), { inter, interCalls });

  // gameplay messages around a run
  await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    sc.showMenu(); sc.startGame(false, 1); if (sc.introCard) sc.closeIntro(); sc.invulnMs = 1e9;
  });
  await page.waitForTimeout(400);
  const g1 = await page.evaluate(() => window.__pg.msgs.slice());
  check('messages: gameplay_started sent when a run starts', g1.includes('gameplay_started'), g1);
  await page.evaluate(() => { const sc = window.__lddGame.scene.scenes[0]; sc.campaignWin ? sc.campaignWin() : null; });
  await page.waitForTimeout(200);
  const g2 = await page.evaluate(() => ({ msgs: window.__pg.msgs.slice(), inter: window.__pg.inter.slice() }));
  check('messages: gameplay_stopped + interstitial on level win', g2.msgs.includes('gameplay_stopped') && g2.inter.includes('level_completed'), g2);

  // pause + audio state events
  const ev = await page.evaluate(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    window.bridge.__emit('pause_state_changed', true);
    await sleep(120);
    const sc = window.__lddGame.scene.scenes[0];
    const pausedLoop = sc.scene.isPaused();
    window.bridge.__emit('pause_state_changed', false);
    await sleep(120);
    const resumed = !sc.scene.isPaused();
    window.bridge.__emit('audio_state_changed', false);
    await sleep(50);
    window.bridge.__emit('audio_state_changed', true);
    await sleep(30);
    return { pausedLoop, resumed };
  });
  check('pause: PAUSE_STATE_CHANGED pauses and resumes the game loop', ev.pausedLoop === true && ev.resumed === true, ev);

  // achievement message
  const ach = await page.evaluate(async () => {
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const before = window.__pg.msgs.filter(m => m === 'player_got_achievement').length;
    localStorage.setItem('laserdash.ach.v1', JSON.stringify({ u: {}, k: 0, r: 0, w: 0, c: 0, o: 0, g: 0, b: 0, t: 0, sk: 0, run: '' }));
    window.LDD.profile.coins = 5000;
    window.LDD.checkAch(window.__lddGame.scene.scenes[0], false);
    await sleep(50);
    return { before, after: window.__pg.msgs.filter(m => m === 'player_got_achievement').length };
  });
  check('achievement: player_got_achievement sent when an achievement unlocks', ach.after > ach.before, ach);

  // leaderboards not available -> no setScore, local board stays
  const lb = await page.evaluate(() => ({ type: window.bridge.leaderboards.type, scores: window.__pg.lbScores || [] }));
  check('leaderboards: not_available makes no platform calls', lb.scores.length === 0, lb);
  check('errors: zero console errors (init ok, 412x915 touch)', errors.length === 0, errors);
  await page.screenshot({ path: `${ROOT}/shots/pg-412.png` });
  await ctx.close();
}

/* ---------------------------- 2. leaderboards in_game ------------------ */
{
  const { ctx, page, errors } = await open(browser, BASE + '&lb=1', { init: 'ok', lbType: 'in_game' }, { width: 1280, height: 800 }, false);
  await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    sc.showMenu(); sc.startGame(false, 1); if (sc.introCard) sc.closeIntro(); sc.invulnMs = 1e9;
    sc.score = 9876;
    sc.campaignWin();
  });
  await page.waitForTimeout(300);
  const scores = await page.evaluate(() => window.__pg.lbScores || []);
  check('leaderboards: in_game submits score after a run (setScore main)', scores.some(x => x.id === 'main' && x.s >= 9876), scores);
  const board = await page.evaluate(async () => {
    const sc = window.__lddGame.scene.scenes[0];
    sc.showMenu();
    if (sc.closeIntro) sc.closeIntro();
    sc.openBoard();
    await new Promise(r => setTimeout(r, 250));
    const texts = [];
    if (sc.boardLayer) {
      (function walk(list) { (list || []).forEach(o => { if (o && typeof o.text === 'string') texts.push(o.text); if (o && o.list) walk(o.list); }); })(sc.boardLayer.list);
    }
    return { open: !!sc.boardOpen, remote: !!sc._remoteBoard, texts };
  });
  check('leaderboards: in_game renders platform entries in the board panel', board.open && board.remote &&
    board.texts.some(t => /NOVA/.test(t)) && board.texts.some(t => /4,?321/.test(t)), board);
  check('errors: zero console errors (in_game board, 1280x800)', errors.length === 0, errors);
  await page.screenshot({ path: `${ROOT}/shots/pg-1280.png` });
  await ctx.close();
}

/* ---------------------------- 3. initialize fails -> fallback ---------- */
{
  const { ctx, page, errors } = await open(browser, BASE + '&fail=1', { init: 'fail' }, { width: 412, height: 915 }, true);
  const fallback = await page.evaluate(async () => {
    const L = window.LDD;
    const inter = await L.ads.interstitial('level_completed');
    const rew = await L.ads.rewarded('revive');
    return {
      ready: window.LDD_PG.ready, avail: L.ads.available, rewAvail: L.ads.rewardedAvailable(),
      inter, rew, msgs: window.__pg.msgs.slice(), coins: L.profile.coins,
      boot: document.getElementById('boot').style.display, hasShip: !!window.__lddGame.scene.scenes[0].ship
    };
  });
  check('init fail: game boots with no SDK and storage falls back to localStorage',
    fallback.ready === false && fallback.avail === false && fallback.rewAvail === false && fallback.hasShip === true && fallback.coins === 500, fallback);
  check('init fail: ads resolve false at once, no platform calls, no gameplay blocks',
    fallback.inter === false && fallback.rew === false && fallback.msgs.length === 0, fallback);
  // game still plays
  await page.evaluate(() => { const sc = window.__lddGame.scene.scenes[0]; sc.showMenu(); sc.startGame(false, 1); if (sc.introCard) sc.closeIntro(); sc.invulnMs = 1e9; });
  await page.waitForTimeout(500);
  const play = await page.evaluate(() => ({ mode: window.__lddGame.scene.scenes[0].mode, paused: window.__lddGame.scene.scenes[0].scene.isPaused() }));
  check('init fail: game plays normally without the Bridge', play.mode === 'play' && play.paused === false, play);
  check('errors: zero console errors (init fail fallback)', errors.length === 0, errors);
  await ctx.close();
}

/* ---------------------------- 4. no bridge script at all ---------------- */
{
  const { ctx, page, errors } = await open(browser, BASE + '&none=1', null, { width: 412, height: 915 }, true, true);
  const noBridge = await page.evaluate(() => ({
    ready: window.LDD_PG.ready, avail: window.LDD.ads.available, rew: window.LDD.ads.rewardedAvailable(),
    coins: window.LDD.profile.coins, ship: !!window.__lddGame.scene.scenes[0].ship
  }));
  check('no bridge: game boots and plays with localStorage only',
    noBridge.ready === false && noBridge.avail === false && noBridge.rew === false && noBridge.ship === true && noBridge.coins === 500, noBridge);
  check('errors: zero console errors (no bridge)', errors.length === 0, errors);
  await ctx.close();
}

/* ---------------------------- 5. audio disabled at start ---------------- */
{
  const { ctx, page, errors } = await open(browser, BASE + '&mute=1', { init: 'ok', audio: false }, { width: 412, height: 915 }, true);
  const au = await page.evaluate(() => ({ enabled: window.LDD_PG.audioEnabled, state: window.LDD.audio.status().state }));
  check('audio: platform.isAudioEnabled=false mutes audio at startup', au.enabled === false && (au.state === 'suspended' || au.state === 'none' || au.state === 'interrupted'), au);
  check('errors: zero console errors (audio off)', errors.length === 0, errors);
  await ctx.close();
}

/* ---------------------------- 6. offline copy -------------------------- */
{
  const { ctx, page, errors } = await open(browser, OFFLINE, null, { width: 412, height: 915 }, true, true);
  const off = await page.evaluate(() => ({
    ready: window.LDD_PG.ready, ship: !!window.__lddGame.scene.scenes[0].ship, coins: window.LDD.profile.coins,
    map: !!window.LDD_OFFLINE_ASSETS
  }));
  check('offline: builds boot without bridge or network', off.ready === false && off.ship === true && off.coins === 500 && off.map === true, off);
  check('errors: zero console errors (offline)', errors.length === 0, errors);
  await ctx.close();
}

await browser.close();
console.log(`\nRESULT playgama: passed=${passed} failed=${failed}`);
process.exit(failed ? 1 : 0);
