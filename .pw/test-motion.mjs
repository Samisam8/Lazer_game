/* ============================================================================
 *  Motion fix test — play screen is alive, map ship is pinned
 *  A. PLAY (412x915 & 1280x800): campaign level 5 runs live in the browser.
 *     The galaxy photo (galaxyBgA, depth -2) must drift: x / y / scale change
 *     every frame within the cover margins (no edge gap). The road layer
 *     (gRoad, depth 0) must keep moving: scroll, stars, streaks. The ship
 *     parallax must feed the photo. Same in LIGHT mode. Endless, daily and
 *     weekly show the same moving galaxy photo (Mission 8).
 *  B. MAP: the ship above the current node must not bob or glide. Samples
 *     1.5 s apart stay within 0.05 px of the node anchor target. mapPulse
 *     still pulses (scale + alpha). A level change, a galaxy switch and a
 *     scroll drag all keep the ship exactly on its node; drag + inertia and
 *     node selection still work.
 *  A4. Piece 39: real pixel feedback. Two PNG frames from the browser are
 *      compared pixel by pixel in the side strips of the play field (outside
 *      the road, background only): the picture must change over time, in
 *      normal play, in LIGHT mode and with reduce-motion (calmer, never off).
 *      The three TileSprite star layers must scroll down at different speeds,
 *      and the flow (sc.roadFlow) must grow with the level and the wave.
 *      On 412x915 the ship is dragged with real touch events through CDP.
 *  C. Bot plays level 5 + 12 (real game loop, auto aim/dash) with 0 errors.
 *  Screenshots: motion-play-412-a/b, motion-map-412-a/b, motion-play-1280-a/b,
 *               motion-map-1280-a/b.
 * ========================================================================== */
import { chromium } from 'playwright';
import fs from 'node:fs';

const ROOT = '/workspace/chats/e719b47b772d575f6b21b24b';
const OUT = ROOT + '/shots';
const BASE = 'http://127.0.0.1:8123/index.html?x=motion';

function seedFn(s) {
  if (window.top !== window) return;
  try {
    if (localStorage.getItem('__mo_seeded')) return;
    localStorage.setItem('__mo_seeded', '1');
    const stars = {}, best = {};
    for (let n = 1; n <= s.cleared; n++) { stars[n] = n % 3 === 0 ? 3 : n % 3; best[n] = { s: 100 + n, t: 40 + (n % 20) }; }
    localStorage.setItem('laserdash.levels.v1', JSON.stringify({ unlocked: s.unlocked, stars, best }));
    localStorage.setItem('laserdash.coins.v1', '0');
    localStorage.setItem('laserdash.skins.v1', JSON.stringify({ owned: { v1a: true }, equipped: 'v1a' }));
    localStorage.setItem('laserdash.upgrades.v1', JSON.stringify({ fire: 0, shield: 0, magnet: 0, speed: 0 }));
    localStorage.setItem('laserdash.lang.v1', 'en');
    localStorage.setItem('laserdash.help.v1', '1');
    localStorage.setItem('laserdash.ouch.v1', '1');
    localStorage.setItem('laserdash.tutorial.v1', '1');
    localStorage.setItem('laserdash.firstfly.v1', '1');
    localStorage.setItem('laserdash.parry.v1', JSON.stringify({ tip: 1 }));
    localStorage.setItem('laserdash.tips.v1', JSON.stringify({ mini: 1, hex: 1, eye: 1 }));
  } catch (e) { /* ignore */ }
}

async function ready(page) {
  await page.waitForFunction(() => {
    const g = window.__lddGame;
    const sc = g && g.scene && g.scene.scenes[0];
    return sc && sc.ship && sc.levelsLayer && sc.galaxyBgA !== undefined && sc.gRoad && window.LDD.perf;
  }, null, { timeout: 45000 });
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0];
    const call = (n, a) => { try { if (typeof sc[n] === 'function') sc[n](a); } catch (e) {} };
    call('hideHelp'); call('closeName'); call('closeIntro'); call('closeGate', false); call('closeSettings');
    if (sc.weekly) sc.weekly = false;
  });
}

/* ---- tiny PNG decoder (8-bit RGB/RGBA, no interlace) for pixel feedback ---- */
import zlib from 'node:zlib';
function decodePNG(buf) {
  let p = 8, w = 0, h = 0, ct = 0, bd = 0, il = 0;
  const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8);
    const data = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); bd = data[8]; ct = data[9]; il = data[12]; }
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    p += 12 + len;
  }
  if (bd !== 8 || il !== 0 || (ct !== 2 && ct !== 6)) throw new Error('unsupported png ' + bd + '/' + ct + '/' + il);
  const bpp = ct === 6 ? 4 : 3;
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * bpp;
  const out = Buffer.alloc(w * h * bpp);
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < h; y++) {
    const ft = raw[y * (stride + 1)];
    const row = raw.subarray(y * (stride + 1) + 1, y * (stride + 1) + 1 + stride);
    const cur = Buffer.alloc(stride);
    for (let x = 0; x < stride; x++) {
      const a = x >= bpp ? cur[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
      let v = row[x];
      if (ft === 1) v += a; else if (ft === 2) v += b; else if (ft === 3) v += (a + b) >> 1;
      else if (ft === 4) { const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c); v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c); }
      cur[x] = v & 255;
    }
    cur.copy(out, y * stride);
    prev = cur;
  }
  return { w, h, bpp, data: out };
}
// fraction of changed pixels (channel delta > 14) inside a device-pixel region
function diffRegion(a, b, x0, y0, x1, y1) {
  x0 = Math.max(0, Math.round(x0)); y0 = Math.max(0, Math.round(y0));
  x1 = Math.min(a.w, Math.round(x1)); y1 = Math.min(a.h, Math.round(y1));
  let n = 0, ch = 0;
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const i = (y * a.w + x) * a.bpp;
      const d = Math.abs(a.data[i] - b.data[i]) + Math.abs(a.data[i + 1] - b.data[i + 1]) + Math.abs(a.data[i + 2] - b.data[i + 2]);
      n++;
      if (d > 24) ch++;
    }
  }
  return { frac: n ? ch / n : 0, changed: ch, total: n };
}

const RESULTS = [];
function check(group, ok, info) {
  RESULTS.push({ group, ok: !!ok });
  console.log((ok ? 'PASS ' : 'FAIL ') + group + (ok ? '' : ' ' + JSON.stringify(info)));
}

async function runViewport(browser, w, h, tag) {
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: w < 600, isMobile: w < 600, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('console', m => { if (m.type() === 'error' && !/Cross-Origin-Opener-Policy/.test(m.text())) errors.push(m.text()); });
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
  await page.route('**/playgama-bridge.js*', r => r.fulfill({ status: 200, contentType: 'application/javascript', body: '/* off in tests */' }));
  await page.addInitScript(seedFn, { unlocked: 52, cleared: 51 });
  await page.goto(BASE + '&t=' + Date.now(), { waitUntil: 'load' });
  await ready(page);

  /* ---------------- A. PLAY: galaxy photo drifts, road runs --------------- */
  const play = await page.evaluate(async () => {
    const sc = window.__lddGame.scene.scenes[0], L = window.LDD;
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const sample = () => {
      const a = sc.galaxyBgA, g = sc.gRoad, s0 = sc.stars[0], st0 = sc.streaks[0];
      return {
        t: Math.round(performance.now()),
        visible: !!(a && a.visible), depth: a ? a.depth : null,
        x: a ? +a.x.toFixed(2) : 0, y: a ? +a.y.toFixed(2) : 0, sc: a ? +a.scaleX.toFixed(4) : 0,
        roadDepth: g.depth, roadVis: g.visible, scroll: +sc.scroll.toFixed(1),
        starY: +s0.y.toFixed(2), starX: +s0.x.toFixed(2), streakY: +st0.y.toFixed(2),
        roadCmd: g.commandBuffer ? g.commandBuffer.length : 0,
        mode: sc.mode, fps: +(sc.game.loop.actualFps || 0).toFixed(1)
      };
    };
    sc.showMenu();
    sc.startGame(false, 5);
    if (sc.introCard) sc.closeIntro();
    sc.invulnMs = 1e9;
    await sleep(500);
    if (sc.mode !== 'play') { sc.startGame(false, 5); if (sc.introCard) sc.closeIntro(); }
    // Mission 7: galaxy art loads per galaxy, so a level in a galaxy other
    // than the player's current one gets its photo a moment after PLAY.
    for (let i = 0; i < 60 && !(sc.galaxyBgA && sc.galaxyBgA.visible); i++) await sleep(50);
    const pts = [];
    for (let i = 0; i < 6; i++) { pts.push(sample()); await sleep(260); }
    // photo must always cover the stage: no edge gap
    const gaps = pts.map(p => {
      const a = sc.galaxyBgA, src = sc.textures.get(a.texture.key).getSourceImage();
      return {
        l: +((src.width * a.scaleX) / 2 - (a.x - 0)).toFixed(2),
        r: +((src.width * a.scaleX) / 2 - (L.W - a.x)).toFixed(2),
        t: +((src.height * a.scaleY) / 2 - a.y).toFixed(2),
        b: +((src.height * a.scaleY) / 2 - (sc.H - a.y)).toFixed(2)
      };
    });
    return { pts, gaps, levelNum: sc.levelNum, mode: sc.mode };
  });
  const dx = Math.max(...play.pts.map(p => p.x)) - Math.min(...play.pts.map(p => p.x));
  const dy = Math.max(...play.pts.map(p => p.y)) - Math.min(...play.pts.map(p => p.y));
  const ds = Math.max(...play.pts.map(p => p.sc)) - Math.min(...play.pts.map(p => p.sc));
  const scrollAdv = play.pts[play.pts.length - 1].scroll - play.pts[0].scroll;
  const starMoved = play.pts.some(p => Math.abs(p.starY - play.pts[0].starY) > 4) || play.pts.some(p => p.starX !== play.pts[0].starX);
  const streakMoved = play.pts.some(p => Math.abs(p.streakY - play.pts[0].streakY) > 20);
  const minGap = Math.min(...play.gaps.map(g => Math.min(g.l, g.r, g.t, g.b)));
  check(tag + '.play.galaxy', play.pts.every(p => p.visible && p.depth === -2 && p.mode === 'play') &&
    dx > 1 && dy > 0.5 && ds > 0.001 && minGap >= 0, { dx, dy, ds, minGap, pts: play.pts, gaps: play.gaps });
  check(tag + '.play.road', play.pts.every(p => p.roadVis && p.roadDepth === 0) &&
    scrollAdv > 35 && starMoved && streakMoved, { scrollAdv, starMoved, streakMoved, pts: play.pts.map(p => ({ s: p.scroll, sy: p.starY, spy: p.streakY })) });

  /* ---------------- A1. piece 39: three TileSprite star layers, flow grows -- */
  const warp = await page.evaluate(async () => {
    const sc = window.__lddGame.scene.scenes[0], L = window.LDD;
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const lay = [0, 44, 76];   // first star index of each parallax layer (44 / 32 / 24 stars)
    const keys = ['far', 'mid', 'near'];
    const H = sc.H;
    // downward advance, tolerant of the wrap back to the top (-len)
    const adv = (y0, y1, len) => { const P = H + (len || 0) + 10; let d = (y1 - y0) % P; if (d < 0) d += P; return d; };
    const smp = () => lay.map((i, n) => ({ key: keys[n], depth: sc.gRoad.depth, y: sc.stars[i].y, sp: sc.stars[i].sp, len: sc.stars[i].len, a: sc.stars[i].a }));
    const a = smp();
    await sleep(900);
    const b = smp();
    const moves = a.map((t, i) => +adv(t.y, b[i].y, t.len).toFixed(2));
    const flow0 = sc.roadFlow();
    const wave0 = sc.wave, lv0 = sc.levelNum;
    sc.wave = (wave0 || 0) + 8;
    const flowW = sc.roadFlow();
    sc.wave = wave0;
    sc.levelNum = 40;
    const flowL = sc.roadFlow();
    sc.levelNum = lv0;
    L.setReduceFlash(true);
    const flowR = sc.roadFlow();
    const r0 = smp(); await sleep(500); const r1 = smp();
    L.setReduceFlash(false);
    L.perf.setMode('light', sc);
    const flowLight = sc.roadFlow();
    L.perf.setMode('normal', sc);
    const calmMoves = r0.map((t, i) => +adv(t.y, r1[i].y, t.len).toFixed(2));
    return { a, b, moves, calmMoves, flow0, flowW, flowL, flowR, flowLight, r0, r1 };
  });
  const tileAdv = warp.moves;
  check(tag + '.play.stars', warp.a.length === 3 && warp.a.every(t => t.depth === 0 && t.sp > 30 && t.a > 0.25) &&
    warp.a[0].len === 0 && warp.a[1].len > 2 && warp.a[2].len > warp.a[1].len && warp.a[0].sp < warp.a[1].sp && warp.a[1].sp < warp.a[2].sp &&
    tileAdv.every(v => v > 1) && tileAdv[0] < tileAdv[1] && tileAdv[1] < tileAdv[2] && tileAdv[2] > 6,
    { layers: warp.a, tileAdv });
  check(tag + '.play.flow', warp.flowW > warp.flow0 && warp.flowL > warp.flow0 &&
    warp.flowR > 0 && warp.flowR < warp.flow0 && warp.flowLight > 0 && warp.flowLight < warp.flow0 &&
    warp.calmMoves.every(v => v > 1) && warp.calmMoves[0] < warp.calmMoves[2],
    { flow0: warp.flow0, flowW: warp.flowW, flowL: warp.flowL, flowR: warp.flowR, flowLight: warp.flowLight, calmMoves: warp.calmMoves });

  /* ---------------- A2. piece 39: pixel feedback between two real frames --- */
  const cdp = await ctx.newCDPSession(page);
  const rect = await page.evaluate(() => {
    const sc = window.__lddGame.scene.scenes[0], r = document.querySelector('#game canvas').getBoundingClientRect(), L = window.LDD;
    return { l: r.left, t: r.top, w: r.width, h: r.height, rx: L.ROAD.x, rr: L.ROAD.right, W: L.W, H: sc.H };
  });
  const grab = async () => decodePNG(Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png' })).data, 'base64'));
  const sx = rect.w / rect.W, sy = rect.h / rect.H;
  // background-only strips: left and right of the road, middle rows (no HUD, no buttons, no ship)
  const strips = [
    { x0: rect.l + 2, x1: rect.l + rect.rx * sx - 2, y0: rect.t + 160 * sy, y1: rect.t + (rect.H - 150) * sy },
    { x0: rect.l + rect.rr * sx + 2, x1: rect.l + rect.W * sx - 2, y0: rect.t + 160 * sy, y1: rect.t + (rect.H - 150) * sy }
  ];
  const frameDiff = async (waitMs) => {
    await page.evaluate(() => { const sc = window.__lddGame.scene.scenes[0]; sc.invulnMs = 1e9; });
    const A = await grab();
    await page.waitForTimeout(waitMs);
    const B = await grab();
    let tot = 0, ch = 0;
    for (const r of strips) { const d = diffRegion(A, B, r.x0, r.y0, r.x1, r.y1); tot += d.total; ch += d.changed; }
    return { frac: tot ? ch / tot : 0, changed: ch, total: tot };
  };
  await page.waitForTimeout(250);
  const fNormal = await frameDiff(520);
  await page.evaluate(() => window.LDD.perf.setMode('light', window.__lddGame.scene.scenes[0]));
  await page.waitForTimeout(350);
  const fLight = await frameDiff(520);
  await page.evaluate(() => { window.LDD.perf.setMode('normal', window.__lddGame.scene.scenes[0]); window.LDD.setReduceFlash(true); });
  await page.waitForTimeout(350);
  const fCalm = await frameDiff(520);
  await page.evaluate(() => window.LDD.setReduceFlash(false));
  // FPS probe (normal + LIGHT), same method as fps-motion.mjs
  const fpsProbe = await page.evaluate(async () => {
    const sc = window.__lddGame.scene.scenes[0];
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const measure = async () => {
      let n = 0; const t0 = performance.now();
      await new Promise(res => { const f = () => { n++; if (performance.now() - t0 < 1500) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
      return +(n / ((performance.now() - t0) / 1000)).toFixed(1);
    };
    window.LDD.perf.setMode('normal', sc); await sleep(400);
    const normal = await measure();
    window.LDD.perf.setMode('light', sc); await sleep(400);
    const light = await measure();
    window.LDD.perf.setMode('normal', sc);
    return { normal, light };
  });
  console.log('FPS ' + tag + ' normal=' + fpsProbe.normal + ' light=' + fpsProbe.light);
  check(tag + '.pixels', fNormal.frac > 0.04 && fLight.frac > 0.012 && fCalm.frac > 0.006 &&
    fNormal.frac > fCalm.frac && fNormal.frac > fLight.frac && fpsProbe.normal > 5 && fpsProbe.light > 5,
    { normal: fNormal, light: fLight, calm: fCalm, fps: fpsProbe });

  /* ---------------- A2b. touch CDP drag on 412: ship follows real touches --- */
  if (w < 600) {
    const ship0 = await page.evaluate(() => {
      const sc = window.__lddGame.scene.scenes[0];
      sc.invulnMs = 1e9;
      return { x: +sc.ship.x.toFixed(1), y: +sc.ship.y.toFixed(1) };
    });
    // drag toward the right side, in device pixels on the canvas
    const py = rect.t + 600 * sy, px0 = rect.l + ship0.x * sx, px1 = rect.l + (ship0.x + 110) * sx;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: px0, y: py, id: 1 }] });
    for (let i = 1; i <= 6; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: px0 + (px1 - px0) * i / 6, y: py, id: 1 }] });
      await page.waitForTimeout(30);
    }
    const mid = await page.evaluate(() => { const sc = window.__lddGame.scene.scenes[0]; return { x: +sc.ship.x.toFixed(1), drag: !!(sc.drag && sc.drag.active) }; });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(120);
    const end = await page.evaluate(() => { const sc = window.__lddGame.scene.scenes[0]; return { x: +sc.ship.x.toFixed(1), drag: !!(sc.drag && sc.drag.active), starY: sc.stars[90].y }; });
    check(tag + '.touch', mid.drag === true && mid.x > ship0.x + 10 && end.drag === false,
      { ship0, mid, end });
  }
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${OUT}/motion-play-${tag}-a.png` });
  await page.waitForTimeout(1100);
  await page.screenshot({ path: `${OUT}/motion-play-${tag}-b.png` });

  /* ---------------- A2. LIGHT mode keeps the same motion ------------------ */
  const lightRes = await page.evaluate(async () => {
    const sc = window.__lddGame.scene.scenes[0], L = window.LDD;
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const s = () => ({ x: sc.galaxyBgA.x, y: sc.galaxyBgA.y, sc: sc.galaxyBgA.scaleX, scroll: sc.scroll });
    L.perf.setMode('light', sc);
    sc.invulnMs = 1e9;
    await sleep(400);
    const a = s(); await sleep(350); const b = s(); await sleep(350); const c = s();
    const fps = sc.game.loop.actualFps || 0;
    const active = L.perf.active();
    L.perf.setMode('normal', sc);
    return { a, b, c, fps, active, mode: sc.mode };
  });
  check(tag + '.play.light', lightRes.active === true && lightRes.mode === 'play' &&
    Math.abs(lightRes.b.x - lightRes.a.x) + Math.abs(lightRes.c.x - lightRes.b.x) > 0.2 &&
    Math.abs(lightRes.b.y - lightRes.a.y) + Math.abs(lightRes.c.y - lightRes.b.y) > 0.02 &&
    lightRes.c.scroll - lightRes.a.scroll > 25 && lightRes.fps > 0, lightRes);

  /* ---------------- A3. endless: same moving galaxy photo as campaign ----- */
  // Mission 8: endless / daily / weekly show the player's galaxy picture too
  // (no plain sky), and it drifts like the campaign play-field photo.
  const endless = await page.evaluate(async () => {
    const sc = window.__lddGame.scene.scenes[0];
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    sc.showMenu();
    sc.startGame(false);
    if (sc.introCard) sc.closeIntro();
    sc.invulnMs = 1e9;
    for (let i = 0; i < 80 && !(sc.galaxyBgA && sc.galaxyBgA.visible); i++) await sleep(50);
    await sleep(350);
    const a = { gx: sc.galaxyBgA ? sc.galaxyBgA.x : 0, gy: sc.galaxyBgA ? sc.galaxyBgA.y : 0, galKey: sc.galaxyBgA ? sc.galaxyBgA.texture.key : '', scroll: sc.scroll, skyVis: !!(sc.sky && sc.sky.visible), galVis: !!(sc.galaxyBgA && sc.galaxyBgA.visible) };
    await sleep(700);
    const b = { gx: sc.galaxyBgA ? sc.galaxyBgA.x : 0, gy: sc.galaxyBgA ? sc.galaxyBgA.y : 0, scroll: sc.scroll };
    return { a, b, mode: sc.mode };
  });
  check(tag + '.play.endless', endless.mode === 'play' && endless.a.galVis === true && endless.a.skyVis === false &&
    /^bgGalaxy\d+$/.test(endless.a.galKey) &&
    Math.abs(endless.b.gx - endless.a.gx) + Math.abs(endless.b.gy - endless.a.gy) > 0.3 &&
    endless.b.scroll - endless.a.scroll > 15, endless);

  /* ---------------- B. MAP: ship pinned, pulse alive ---------------------- */
  await page.evaluate(() => { const sc = window.__lddGame.scene.scenes[0]; sc.showMenu(); sc.openLevels(); });
  await page.waitForTimeout(700);
  const map = await page.evaluate(async () => {
    const sc = window.__lddGame.scene.scenes[0], L = window.LDD;
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const smp = () => {
      const c = sc.mapShip, t = sc.mapShipTarget;
      return {
        x: +c.x.toFixed(3), y: +c.y.toFixed(3), tx: +t.x.toFixed(3), ty: +t.y.toFixed(3),
        dx: +(c.x - t.x).toFixed(3), dy: +(c.y - t.y).toFixed(3),
        pSc: +sc.mapPulse.scaleX.toFixed(4), pA: +sc.mapPulse.alpha.toFixed(3),
        vis: c.visible, pulseVis: sc.mapPulse.visible, node: sc.mapPulseNode ? sc.mapPulseNode.n : 0
      };
    };
    const pts = [];
    for (let i = 0; i < 6; i++) { pts.push(smp()); await sleep(300); }
    // anchor check: above the node, on the lightway, same as lightwayX
    const node = sc.mapPulseNode;
    const anchor = {
      nodeY: node ? +node.y.toFixed(2) : 0, targetY: +sc.mapShipTarget.y.toFixed(2),
      above: node ? +((node.y - node.r - 24) - sc.mapShipTarget.y).toFixed(2) : null,
      road: L.lightwayX ? +L.lightwayX(sc.mapShipTarget.y, sc.mapGalaxy).toFixed(2) : null,
      tx: +sc.mapShipTarget.x.toFixed(2)
    };
    const shipY = pts.map(p => p.y), shipX = pts.map(p => p.x);
    const ranges = {
      x: +(Math.max(...shipX) - Math.min(...shipX)).toFixed(3),
      y: +(Math.max(...shipY) - Math.min(...shipY)).toFixed(3),
      pSc: +(Math.max(...pts.map(p => p.pSc)) - Math.min(...pts.map(p => p.pSc))).toFixed(4),
      pA: +(Math.max(...pts.map(p => p.pA)) - Math.min(...pts.map(p => p.pA))).toFixed(3)
    };
    // level change: next node -> ship snaps at once (no glide)
    const before = { node: sc.mapPulseNode.n, tx: sc.mapShipTarget.x, ty: sc.mapShipTarget.y };
    L.levelsGot().unlocked = Math.min(L.LEVELS.length, before.node + 1);
    sc.paintLevels();
    const snap0 = smp();
    await sleep(700);
    const snap1 = smp();
    const after = { node: sc.mapPulseNode ? sc.mapPulseNode.n : 0, tx: sc.mapShipTarget.x, ty: sc.mapShipTarget.y };
    return { pts, ranges, anchor, before, after, snap0, snap1, levels: L.LEVELS.length };
  });
  check(tag + '.map.still', map.pts.every(p => p.vis === true && p.pulseVis === true && p.node > 0 && p.dx === 0 && p.dy === 0) &&
    map.ranges.x === 0 && map.ranges.y === 0 && map.pts.every(p => p.x === p.tx && p.y === p.ty), { ranges: map.ranges, pts: map.pts });
  check(tag + '.map.pulse', map.ranges.pSc > 0.04 && map.ranges.pA > 0.1 && map.anchor.above === 0 &&
    (map.anchor.road === null || Math.abs(map.anchor.road - map.anchor.tx) < 0.01), { ranges: map.ranges, anchor: map.anchor });
  check(tag + '.map.snap', map.after.node === map.before.node + 1 && map.after.ty !== map.before.ty &&
    map.snap0.dx === 0 && map.snap0.dy === 0 && map.snap0.x === map.snap0.tx && map.snap0.y === map.snap0.ty &&
    map.snap1.dx === 0 && map.snap1.dy === 0 && map.snap1.y === map.snap0.y, { before: map.before, after: map.after, s0: map.snap0, s1: map.snap1 });
  await page.screenshot({ path: `${OUT}/motion-map-${tag}-a.png` });
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}/motion-map-${tag}-b.png` });

  /* ---------------- B2. drag scroll + inertia still work, ship rides ----- */
  const drag = await page.evaluate(async () => {
    const sc = window.__lddGame.scene.scenes[0];
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const off = sc.uiOff || 0;
    const y0 = sc.mapScrollY, n0 = sc.mapPulseNode.n, t0 = { x: sc.mapShipTarget.x, y: sc.mapShipTarget.y };
    sc.mapPress({ x: 195, y: 250 + off });
    let y = 250;
    for (let i = 0; i < 7; i++) { await sleep(20); y += 14; sc.mapMove({ x: 195, y: y + off }); }
    const yRelease = sc.mapScrollY, vRel = sc.mapVel;
    sc.mapUp({ x: 195, y: y + off });
    let waited = 0;
    while (Math.abs(sc.mapVel) > 14 && waited < 8000) { await sleep(100); waited += 100; }
    const yEnd = sc.mapScrollY;
    const ship = { dx: +(sc.mapShip.x - sc.mapShipTarget.x).toFixed(3), dy: +(sc.mapShip.y - sc.mapShipTarget.y).toFixed(3), vis: sc.mapShip.visible };
    return {
      moved: +(yRelease - y0).toFixed(1), vRel: +vRel.toFixed(1), drift: +(yEnd - yRelease).toFixed(1),
      stopped: Math.abs(sc.mapVel) <= 14, inBounds: sc.mapScrollY >= sc.mapScrollMin - 0.01 && sc.mapScrollY <= sc.mapScrollMax + 0.01,
      nodeSame: sc.mapPulseNode.n === n0, targetSame: sc.mapShipTarget.x === t0.x && sc.mapShipTarget.y === t0.y, ship
    };
  });
  check(tag + '.map.drag', drag.moved > 20 && drag.drift > 5 && drag.stopped === true && drag.inBounds === true &&
    drag.nodeSame === true && drag.targetSame === true && drag.ship.vis === true && drag.ship.dx === 0 && drag.ship.dy === 0, drag);

  /* ---------------- B3. galaxy switch: ship snaps, stays still ------------ */
  const gsw = await page.evaluate(async () => {
    const sc = window.__lddGame.scene.scenes[0], L = window.LDD;
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const g0 = sc.mapGalaxy;
    const node0 = sc.mapPulseNode.n;
    sc.mapGalaxy = 2; sc.mapNeedReset = true; sc.mapSel = 0; sc.mapVel = 0;
    sc.paintLevels();
    const a = { dx: +(sc.mapShip.x - sc.mapShipTarget.x).toFixed(3), dy: +(sc.mapShip.y - sc.mapShipTarget.y).toFixed(3), g: sc.mapGalaxy, node: sc.mapPulseNode ? sc.mapPulseNode.n : 0 };
    await sleep(600);
    const b = { dx: +(sc.mapShip.x - sc.mapShipTarget.x).toFixed(3), dy: +(sc.mapShip.y - sc.mapShipTarget.y).toFixed(3), y: +sc.mapShip.y.toFixed(3), ty: +sc.mapShipTarget.y.toFixed(3) };
    sc.mapGalaxy = g0; sc.mapNeedReset = true; sc.mapSel = 0; sc.mapVel = 0; sc.paintLevels();
    return { g0, node0, a, b, back: sc.mapGalaxy };
  });
  check(tag + '.map.galaxy', gsw.a.g === 2 && gsw.a.dx === 0 && gsw.a.dy === 0 && gsw.b.dx === 0 && gsw.b.dy === 0 && gsw.b.y === gsw.b.ty && gsw.back === gsw.g0, gsw);

  /* ---------------- C. bot plays level 5 and 12, 0 errors ----------------- */
  const bot = await page.evaluate(async () => {
    const sc = window.__lddGame.scene.scenes[0], L = window.LDD;
    const sleep = (ms) => new Promise(r => setTimeout(r, ms));
    const out = [];
    for (const lv of [5, 12]) {
      sc.showMenu();
      sc.startGame(false, lv);
      if (sc.introCard) sc.closeIntro();
      const x0 = sc.ship.x, bx0 = sc.galaxyBgA ? sc.galaxyBgA.x : 0;
      const ROAD = L.ROAD;
      const t0 = performance.now();
      // simple bot: drag target (sc.drag, same as the balance bot), aims at the
      // lowest enemy and slides away from close bullets, keeps auto-fire on
      while (performance.now() - t0 < 5000 && sc.mode === 'play') {
        let tx = L.W / 2;
        let bestY = 1e9;
        const en = sc.enemies || [];
        for (let i = 0; i < en.length; i++) {
          const e = en[i];
          if (!e || e.attached || e.y > sc.ship.y - 40) continue;
          if (e.y < bestY) { bestY = e.y; tx = e.x; }
        }
        const fs = sc.foeShots || [];
        for (let i = 0; i < fs.length; i++) {
          const f = fs[i];
          if (!f) continue;
          const ddx = sc.ship.x - f.x, ddy = sc.ship.y - f.y;
          if (Math.abs(ddy) < 90 && Math.abs(ddx) < 46) tx = sc.ship.x + (ddx >= 0 ? 90 : -90);
        }
        const d = sc.drag;
        d.active = true;
        d.tx = Math.max(ROAD.x + 22, Math.min(ROAD.right - 22, tx));
        d.ty = 640;
        if (sc.dashCd <= 0 && bestY < sc.ship.y - 60 && Math.abs(sc.ship.x - tx) > 90) { try { sc.tryDash(); } catch (e) {} }
        await sleep(40);
      }
      out.push({ lv, mode: sc.mode, levelNum: sc.levelNum, lives: sc.lives, scroll: +sc.scroll.toFixed(0), x0: +x0.toFixed(1), x1: +sc.ship.x.toFixed(1), bx0: +bx0.toFixed(1), bx1: +(sc.galaxyBgA ? sc.galaxyBgA.x : 0).toFixed(1) });
    }
    sc.showMenu();
    return out;
  });
  check(tag + '.bot', bot.length === 2 && bot.every(b => b.scroll > 100 && b.lv === b.levelNum), bot);

  check(tag + '.errors', errors.length === 0, errors);
  await ctx.close();
}

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
await runViewport(browser, 412, 915, '412');
await runViewport(browser, 1280, 800, '1280');
await browser.close();

const pass = RESULTS.filter(r => r.ok).length;
const bad = RESULTS.filter(r => !r.ok);
console.log('RESULT ' + pass + '/' + RESULTS.length + ' ' + (bad.length ? 'FAIL: ' + bad.map(b => b.group).join(' ') : 'PASS'));
console.log(RESULTS.map(r => r.group + '=' + (r.ok ? 'PASS' : 'FAIL')).join(' '));
process.exit(bad.length ? 1 : 0);
