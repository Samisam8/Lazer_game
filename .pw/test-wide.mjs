import { chromium } from 'playwright';
import fs from 'fs';

const BASE = 'http://127.0.0.1:8123/index.html?x=wide';
const OUT = '/workspace/chats/e719b47b772d575f6b21b24b/shots';

const seedScript = () => {
  if (window.top !== window) return;
  try {
    if (localStorage.getItem('__wide_seeded')) return;
    localStorage.setItem('__wide_seeded', '1');
    localStorage.setItem('laserdash.coins.v1', '5000');
    localStorage.setItem('laserdash.skins.v1', JSON.stringify({ owned: { v1a: true }, equipped: 'v1a' }));
    localStorage.setItem('laserdash.upgrades.v1', JSON.stringify({ fire: 3, shield: 2, speed: 1, magnet: 4 }));
    localStorage.setItem('laserdash.levels.v1', JSON.stringify({ unlocked: 1, stars: {}, best: {} }));
    localStorage.setItem('laserdash.lang.v1', 'en');
    localStorage.setItem('laserdash.help.v1', '1');
    localStorage.setItem('laserdash.ouch.v1', '1');
    localStorage.setItem('laserdash.tutorial.v1', '1');
    localStorage.setItem('laserdash.firstfly.v1', '1');
    localStorage.setItem('laserdash.best.v1', '265');
  } catch (e) { /* ignore */ }
};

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

async function open(browser, w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, isMobile: w < 600, locale: 'en-US' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error' && !m.text().includes('Cross-Origin-Opener-Policy')) errors.push(m.text()); });
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
  await page.addInitScript(seedScript);
  await page.goto(BASE, { waitUntil: 'load' });
  await page.waitForFunction(() => {
    const g = window.__lddGame;
    return g && g.scene && g.scene.scenes[0] && g.scene.scenes[0].ship && g.scene.scenes[0].scoreText &&
      window.LDD.feel && window.LDD.cards && window.LDD.widescreen;
  }, null, { timeout: 40000 });
  await page.waitForTimeout(1200);
  await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    if (sc.helpOpen) sc.hideHelp();
    if (sc.nameOpen) sc.closeName();
    if (sc.introCard) sc.closeIntro();
    if (sc.gateLayer) sc.closeGate(false);
    if (sc.levelsOpen) sc.closeLevels();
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

async function readAll(page) {
  return page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const ws = window.LDD.widescreen.state();
    const root = document.getElementById('widescreen');
    const c = document.querySelector('#game canvas');
    const r = c.getBoundingClientRect();
    const lp = document.querySelector('.ws-left');
    const rp = document.querySelector('.ws-right');
    const lr = lp ? lp.getBoundingClientRect() : null;
    const rr = rp ? rp.getBoundingClientRect() : null;
    return {
      ws,
      rootDisplay: root ? getComputedStyle(root).display : 'none',
      rootOn: !!(root && root.classList.contains('on')),
      canvas: { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height },
      leftRect: lr ? { left: lr.left, right: lr.right, width: lr.width, height: lr.height } : null,
      rightRect: rr ? { left: rr.left, right: rr.right, width: rr.width, height: rr.height } : null,
      innerW: window.innerWidth, innerH: window.innerHeight,
      LDDW: window.LDD.W, roadW: window.LDD.ROAD.w, H: sc.H,
      mode: sc.mode, level: sc.levelNum, score: sc.score,
      fmtScore: window.LDD.fmt(sc.score),
      fmtCoins: window.LDD.fmt(window.LDD.profile.coins),
      muted: sc.audio.isMuted(), haptic: window.LDD.hapticOn(),
      dashCd: sc.dashCd,
      end: window.LDD.feel.endState()
    };
  });
}

async function pressEndButton(page, labelEn) {
  await page.evaluate((lab) => {
    const sc = window.__lddGame.scene.scenes[0];
    const b = sc._runEnd.buttons.find(x => x.t._en === lab);
    if (b) sc.clickButtons({ x: b.x, y: b.y + (sc.uiOff || 0) }, sc.uiOff || 0);
  }, labelEn);
}

const results = [];
const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });

for (const [w, h, tag] of [[412, 915, '412'], [1280, 800, '1280'], [1920, 1080, '1920'], [1440, 900, '1440']]) {
  const { ctx, page, errors } = await open(browser, w, h);
  const expectWide = w >= 900 && w > h * 1.2;
  const chk = {};

  // ---- menu ----
  const menu = await readAll(page);
  await shot(page, `wide-menu-${tag}`);
  chk.wideFlag = menu.ws.active === expectWide;
  chk.rootShown = expectWide ? (menu.rootDisplay !== 'none' && menu.rootOn) : (menu.rootDisplay === 'none' && !menu.rootOn);
  chk.canvasFullHeight = Math.abs(menu.canvas.height - h) <= 1.5 && Math.abs(menu.canvas.top) <= 1;
  chk.canvasCentered = Math.abs((menu.canvas.left + menu.canvas.right) / 2 - w / 2) <= 1.5;
  chk.worldUnchanged = menu.LDDW === 390 && menu.roadW === 346;
  if (expectWide) {
    chk.sidesFilled = menu.leftRect && menu.rightRect &&
      Math.abs(menu.leftRect.left) <= 1 && Math.abs(menu.leftRect.width - menu.canvas.left) <= 2 &&
      Math.abs(menu.rightRect.right - w) <= 1 && Math.abs(menu.rightRect.width - (w - menu.canvas.right)) <= 2 &&
      menu.leftRect.height >= h - 1 && menu.rightRect.height >= h - 1;
    chk.noOverlap = menu.leftRect.right <= menu.canvas.left + 1.5 && menu.rightRect.left >= menu.canvas.right - 1.5;
    chk.menuPanel = /^BEST /.test(menu.ws.title) && menu.ws.coins === menu.fmtCoins &&
      menu.ws.fourth === '0/330' && /^LEVEL 1/.test(menu.ws.sub) && /^GALAXY 1/.test(menu.ws.kicker) &&
      menu.ws.upgrades.join(',') === '3/10,2/10,1/10,4/10' && menu.ws.pauseVisible === false && menu.ws.dashVisible === false;
  } else {
    chk.phoneCanvas = Math.abs(menu.canvas.left) <= 1 && Math.abs(menu.canvas.width - w) <= 1.5 &&
      Math.abs(menu.canvas.height - h) <= 1.5 && menu.leftRect.width === 0 && menu.rightRect.width === 0;
  }

  // ---- start level 1 and play with the bot ----
  await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    sc.clickHome({ x: window.LDD.W / 2, y: (sc.uiOff || 0) + 161 });
  });
  // step ~4 game seconds so the run is live, then read the play panel
  await page.evaluate(() => window.__step(240));
  await page.waitForTimeout(150);   // the wide panel refreshes on a 120 ms timer
  const play = await readAll(page);
  await shot(page, `wide-play-${tag}`);
  chk.playMode = play.mode === 'play' && play.level === 1;
  if (expectWide) {
    chk.playPanel = /^STAGE 1/.test(play.ws.kicker) && /^GALAXY 1/.test(play.ws.sub) &&
      play.ws.score === play.fmtScore && play.ws.fourth === '3/3' && play.ws.pauseVisible && play.ws.dashVisible &&
      /\/6 KILLS/.test(play.ws.extra) && /TIME \d+s/.test(play.ws.extra) &&
      play.ws.pauseLabel === 'PAUSE' && /SOUND  ON/.test(play.ws.soundLabel) && /VIBRATION ON/.test(play.ws.hapticLabel);
  }

  // ---- panel buttons (wide only) ----
  if (expectWide) {
    await page.click('.ws-left [data-act="pause"]');
    const paused = await page.evaluate(() => {
      const sc = window.__lddGame.scene.scenes[0];
      return { mode: sc.mode, ws: window.LDD.widescreen.state() };
    });
    await page.click('.ws-left [data-act="pause"]');
    const resumed = await page.evaluate(() => {
      const sc = window.__lddGame.scene.scenes[0];
      return { mode: sc.mode, ws: window.LDD.widescreen.state() };
    });
    await page.click('.ws-left [data-act="sound"]');
    const snd1 = await page.evaluate(() => {
      const sc = window.__lddGame.scene.scenes[0];
      return { muted: sc.audio.isMuted(), label: window.LDD.widescreen.state().soundLabel };
    });
    await page.click('.ws-left [data-act="sound"]');
    const snd2 = await page.evaluate(() => {
      const sc = window.__lddGame.scene.scenes[0];
      return { muted: sc.audio.isMuted(), label: window.LDD.widescreen.state().soundLabel };
    });
    await page.click('.ws-left [data-act="haptic"]');
    const vib1 = await page.evaluate(() => ({ on: window.LDD.hapticOn(), label: window.LDD.widescreen.state().hapticLabel }));
    await page.click('.ws-left [data-act="haptic"]');
    const vib2 = await page.evaluate(() => ({ on: window.LDD.hapticOn(), label: window.LDD.widescreen.state().hapticLabel }));
    await page.click('.ws-left [data-act="dash"]');
    const dash = await page.evaluate(() => {
      const sc = window.__lddGame.scene.scenes[0];
      return { cd: sc.dashCd, mode: sc.mode };
    });
    chk.pauseBtn = paused.mode === 'pause' && paused.ws.pauseLabel === 'RESUME' && resumed.mode === 'play' && resumed.ws.pauseLabel === 'PAUSE';
    chk.soundBtn = snd1.muted === true && /OFF/.test(snd1.label) && snd2.muted === false && /ON/.test(snd2.label);
    chk.hapticBtn = vib1.on === false && /OFF/.test(vib1.label) && vib2.on === true && /ON/.test(vib2.label);
    chk.dashBtn = dash.mode === 'play' && dash.cd > 0;
  }

  // ---- finish level 1 with the bot -> win screen ----
  await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    for (let i = 0; i < 6000 && sc.mode === 'play'; i++) window.__step(1);
  });
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    if (sc.cardPickerOpen) sc.hideCardPicker();
    window.__step(20, true);
  });
  await shot(page, `wide-win-${tag}`);
  const win = await readAll(page);
  chk.winEnd = win.mode === 'over' && win.end.visible && win.end.title === 'LEVEL CLEAR';
  if (expectWide) {
    chk.winPanel = win.ws.title === 'LEVEL CLEAR' && /^STAGE 1/.test(win.ws.kicker) &&
      win.ws.score === win.end.score && win.ws.fourth === '3/3' && win.ws.extra === '6/6' &&
      win.ws.pauseVisible === false && win.ws.dashVisible === false;
  }

  // NEXT -> level 2 starts
  await pressEndButton(page, 'NEXT');
  await page.evaluate(() => window.__step(30, true));
  await page.waitForTimeout(220);
  const afterNext = await readAll(page);
  chk.next = afterNext.mode === 'play' && afterNext.level === 2 && afterNext.end.visible === false;
  if (expectWide) chk.nextPanel = /^STAGE 2/.test(afterNext.ws.kicker) && afterNext.ws.fourth === '3/3';

  // force a loss on level 2 -> loss screen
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
  await page.waitForFunction(() => window.LDD.feel.endState().visible, null, { timeout: 5000 });
  await page.evaluate(() => window.__step(20, true));
  await shot(page, `wide-loss-${tag}`);
  const loss = await readAll(page);
  chk.lossEnd = loss.mode === 'over' && loss.end.visible && loss.end.title === 'SHIP DOWN';
  if (expectWide) {
    chk.lossPanel = loss.ws.title === 'SHIP DOWN' && /^STAGE 2/.test(loss.ws.kicker) &&
      loss.ws.score === loss.end.score && loss.ws.fourth === '0/3';
  }

  // RETRY -> same level restarts
  await pressEndButton(page, 'RETRY');
  await page.waitForTimeout(220);
  const afterRetry = await readAll(page);
  chk.retry = afterRetry.mode === 'play' && afterRetry.level === 2 && afterRetry.end.visible === false && afterRetry.score === 0;

  chk.noErrors = errors.length === 0;
  const failed = Object.keys(chk).filter(k => !chk[k]);
  if (failed.length) console.log('FAILED', tag, failed, JSON.stringify({ menu: menu.ws, play: play.ws, win: win.ws, loss: loss.ws, canvas: menu.canvas, left: menu.leftRect, right: menu.rightRect }));
  results.push({
    tag, expectWide, pass: failed.length === 0, failed,
    canvas: menu.canvas, left: menu.leftRect, right: menu.rightRect,
    menu: menu.ws, play: play.ws, win: win.ws, loss: loss.ws,
    afterNext: { mode: afterNext.mode, level: afterNext.level, kicker: afterNext.ws.kicker },
    afterRetry: { mode: afterRetry.mode, level: afterRetry.level, score: afterRetry.score },
    errors
  });
  await ctx.close();
}

await browser.close();
fs.writeFileSync(`${OUT}/wide-result.json`, JSON.stringify(results, null, 2));
for (const r of results) console.log(r.tag, 'wide=' + r.expectWide, 'pass=' + r.pass, r.failed.length ? 'failed=' + r.failed.join(',') : '');
console.log(results.every(r => r.pass) ? 'ALL PASS' : 'FAIL');
process.exit(results.every(r => r.pass) ? 0 : 1);
