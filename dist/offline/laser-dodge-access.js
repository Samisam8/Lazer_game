/* ============================================================================
 *  LASER DODGE & DASH — reduce flashing (accessibility)
 *  One saved switch, laserdash.flash.v1 ('1' on, '0' off). A fresh profile
 *  follows the device setting prefers-reduced-motion: reduce.
 *  When it is on:
 *    - every camera flash becomes one calm, short colour wash that fades out
 *      once (no hard white frame, no repeated pulse),
 *    - screen shake is cut to about a fifth of its normal strength,
 *    - the boss entry warning band/border, the boss name scale and the boss
 *      frame aura stop pulsing; they use steady colours instead. The fast
 *      pulses removed are 3.34 Hz (warning band, 21 rad/s) and 4.46 Hz (boss
 *      name, 28 rad/s); both are above 3 Hz and are listed in
 *      LDD.a11y.highHzSources. With the switch off the game is unchanged.
 *  Gameplay logic (timers, enemies, score, damage) is not touched.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var KEY = 'laserdash.flash.v1';
  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  function prefReduce() {
    try {
      return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) { return false; }
  }

  var cached = null;
  function compute() {
    var v = LDD.safeGet(KEY, null);
    if (v === '1' || v === '0') return v;
    return prefReduce() ? '1' : '0';
  }
  // Read storage once and keep the value in memory: the update loop asks often.
  function stored() {
    if (cached === null) cached = compute();
    return cached;
  }
  function refresh() { cached = compute(); }

  LDD.FLASH_KEY = KEY;
  LDD.reduceFlashOn = function () { return stored() === '1'; };
  LDD.setReduceFlash = function (on) {
    cached = on ? '1' : '0';
    LDD.safeSet(KEY, cached);
  };
  try {
    window.addEventListener('storage', function (e) { if (!e || e.key === KEY) refresh(); });
  } catch (e) { /* no storage events */ }

  /* Fast pulses found in the game (rad/s). Anything over 3 Hz is listed. */
  var SOURCES = { bossWarningBand: 21, bossName: 28, bossAura: 15 };
  var highHz = [];
  for (var src in SOURCES) {
    if (!Object.prototype.hasOwnProperty.call(SOURCES, src)) continue;
    var hz = SOURCES[src] / (2 * Math.PI);
    if (hz > 3) highHz.push({ source: src, hz: +hz.toFixed(2) });
  }

  var stats = { normal: 0, soft: 0, shakeScaled: 0, lastFlash: null };

  /* ------------------------------------------------------- soft flash wash --- */

  function layerOf(sc) {
    if (!sc._softGlowLayer) sc._softGlowLayer = sc.add.graphics().setDepth(28);
    return sc._softGlowLayer;
  }

  function onSoftFlash(sc, dur, r, g, b) {
    var col = ((Math.round(r) & 255) << 16) | ((Math.round(g) & 255) << 8) | (Math.round(b) & 255);
    sc._softFlash = { col: col, t: 0, dur: 0.55, peak: 0.085 };
    stats.soft++;
    stats.lastFlash = { r: r, g: g, b: b, dur: dur, soft: true };
  }

  function drawSoftFlash(sc, dt) {
    var sf = sc._softFlash;
    var layer = sc._softGlowLayer;
    if (!sf) {
      if (layer && layer.__on) { layer.clear(); layer.__on = false; }
      return;
    }
    sf.t += dt;
    var k = Math.min(1, sf.t / sf.dur);
    if (k >= 1) {
      sc._softFlash = null;
      if (layer) { layer.clear(); layer.__on = false; }
      return;
    }
    if (!layer) layer = layerOf(sc);
    var W = LDD.W;
    var H = sc.H || 844;
    var a = sf.peak * (1 - k) * (1 - k);
    layer.clear();
    layer.fillStyle(sf.col, a);
    layer.fillRect(0, 0, W, H);
    layer.lineStyle(8, sf.col, Math.min(0.32, a * 3.8));
    layer.strokeRoundedRect(3, 3, W - 6, H - 6, 12);
    layer.__on = true;
  }

  /* -------------------------------------------------------- camera flash ---- */

  function patchCamera(sc) {
    var cam = sc.cameras && sc.cameras.main;
    if (!cam || cam.__flashSafe) return;
    cam.__flashSafe = true;
    var baseFlash = cam.flash.bind(cam);
    cam.flash = function (duration, red, green, blue, force) {
      if (!LDD.reduceFlashOn()) {
        stats.normal++;
        stats.lastFlash = { r: red, g: green, b: blue, dur: duration, soft: false };
        return baseFlash(duration, red, green, blue, force);
      }
      onSoftFlash(sc, duration, red, green, blue);
      return cam;
    };
  }

  var baseCreate = GameScene.prototype.create;
  GameScene.prototype.create = function () {
    baseCreate.call(this);
    refresh();
    patchCamera(this);
  };

  var baseUpdate = GameScene.prototype.update;
  GameScene.prototype.update = function (time, delta) {
    if (!(this.cameras && this.cameras.main && this.cameras.main.__flashSafe)) patchCamera(this);
    baseUpdate.call(this, time, delta);
    drawSoftFlash(this, Math.min(delta || 16, 50) / 1000);
  };

  /* ------------------------------------------------------------ shake -------- */

  var prevShake = LDD.shake;
  LDD.shake = function (scene, dur, mag) {
    if (LDD.reduceFlashOn()) {
      stats.shakeScaled++;
      return prevShake(scene, (dur || 100) * 0.5, (mag || 0.004) * 0.18);
    }
    return prevShake(scene, dur, mag);
  };

  /* ------------------------------------------------------------------ api --- */

  LDD.a11y = {
    KEY: KEY,
    sources: SOURCES,
    highHzSources: highHz,
    state: function (scene) {
      var sc = scene || (window.__lddGame && window.__lddGame.scene && window.__lddGame.scene.scenes && window.__lddGame.scene.scenes[0]);
      var cam = sc && sc.cameras && sc.cameras.main;
      var sf = sc && sc._softFlash;
      var reduce = LDD.reduceFlashOn();
      return {
        reduce: reduce,
        stored: LDD.safeGet(KEY, null),
        cached: cached,
        prefReduce: prefReduce(),
        softActive: !!sf,
        softAlpha: sf ? +(sf.peak * Math.pow(1 - Math.min(1, sf.t / sf.dur), 2)).toFixed(3) : 0,
        camFlashRunning: !!(cam && cam.flashEffect && cam.flashEffect.isRunning),
        auraMode: (sc && sc._bossAuraMode) || 'off',
        highHz: reduce ? [] : highHz,
        stats: { normal: stats.normal, soft: stats.soft, shakeScaled: stats.shakeScaled },
        lastFlash: stats.lastFlash
      };
    }
  };
})(window.LDD);
