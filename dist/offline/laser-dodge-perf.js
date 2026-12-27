/* ============================================================================
 *  LASER DODGE & DASH — weak-phone performance mode + lazy art loading
 *  Auto: watches the average FPS during the first seconds of play. Under
 *  about 45 fps (or a low-memory device) it turns on LIGHT mode once and
 *  saves it. The player can switch LIGHT / NORMAL in SETTINGS; the choice
 *  is saved under laserdash.perf.v1.
 *
 *  LIGHT mode keeps every rule, damage number and spawn the same. It only
 *  changes presentation: fewer particles, no big additive glow layers, and
 *  a draw cap on shots and enemies (logic lists are untouched).
 *
 *  Lazy art (galaxy by galaxy) lives in laser-dodge-artlazy.js (mission 7).
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  var KEY = 'laserdash.perf.v1';
  var PARTICLE_SCALE = 0.4;   // about 50% or less of every burst
  var SHOT_CAP = 24;          // max shots drawn in LIGHT mode
  var ENEMY_CAP = 16;         // max enemies drawn in LIGHT mode
  var SAMPLE_MS = 2400;       // first seconds of real play
  var LOW_FPS = 45;

  var active = false;
  var info = {
    mode: 'auto', stored: 'auto', avgFps: 0, frames: 0, elapsed: 0,
    sampled: false, lowEnd: false, reason: 'normal'
  };

  function storedMode() {
    var v = '';
    try { v = LDD.safeGet(KEY, ''); } catch (e) { v = ''; }
    return v === 'light' ? 'light' : v === 'normal' ? 'normal' : 'auto';
  }

  function isLowEnd() {
    try {
      var mem = navigator.deviceMemory;
      var cores = navigator.hardwareConcurrency;
      if (typeof mem === 'number' && mem > 0 && mem <= 2) return true;
      if (typeof cores === 'number' && cores > 0 && cores <= 1) return true;
    } catch (e) { /* no navigator hint: rely on FPS */ }
    return false;
  }

  function currentScene() {
    try {
      var g = window.__lddGame;
      var s = g && g.scene && g.scene.scenes && g.scene.scenes[0];
      if (s && s.sys && s.sys.isActive && s.sys.isActive()) return s;
      return s || null;
    } catch (e) { return null; }
  }

  /* ------------------------------------------------------------- visuals --- */

  function wrapEmitter(em) {
    if (!em || em.__perfWrap || typeof em.emitParticle !== 'function') return;
    em.__perfWrap = true;
    var orig = em.emitParticle;
    em.emitParticle = function (count, x, y) {
      if (active) {
        if (count === undefined) count = 1;
        if (count <= 1) {
          // one-particle trail: draw about every other frame instead
          var now = (typeof performance !== 'undefined' && performance.now)
            ? performance.now() : Date.now();
          if (now - (this.__perfLast || 0) < 48) return 0;
          this.__perfLast = now;
          count = 1;
        } else {
          count = Math.max(1, Math.round(count * PARTICLE_SCALE));
        }
      }
      return orig.call(this, count, x, y);
    };
  }

  function wrapSceneEmitters(scene) {
    if (!scene) return;
    var names = ['trail', 'boom', 'sparkBurst', 'pickBurst', 'deathBurst', 'rocketBurst', 'alienBurst'];
    for (var i = 0; i < names.length; i++) wrapEmitter(scene[names[i]]);
    if (scene.fxBursts) {
      for (var k in scene.fxBursts) {
        if (Object.prototype.hasOwnProperty.call(scene.fxBursts, k)) wrapEmitter(scene.fxBursts[k]);
      }
    }
  }

  function applyVisuals(scene) {
    if (!scene) return;
    var on = active;
    if (scene.nebLayers) {
      for (var i = 0; i < scene.nebLayers.length; i++) {
        if (scene.nebLayers[i]) scene.nebLayers[i].setVisible(!on);
      }
    }
    // additive glow layers cost overdraw; the plain shapes stay readable
    if (scene.gTrail) scene.gTrail.setVisible(!on);
    if (scene.gEngine) scene.gEngine.setVisible(!on);
  }

  function enterLight(reason, scene) {
    active = true;
    info.mode = 'light';
    info.reason = reason;
    try { LDD.safeSet(KEY, 'light'); } catch (e) { /* keep running */ }
    info.stored = 'light';
    if (scene) applyVisuals(scene);
  }

  /* ------------------------------------------------------------- settings --- */

  function setMode(mode, scene) {
    if (mode !== 'light' && mode !== 'normal') return;
    active = mode === 'light';
    info.mode = mode;
    info.reason = 'manual';
    info.stored = mode;
    try { LDD.safeSet(KEY, mode); } catch (e) { /* keep running */ }
    var sc = scene || currentScene();
    if (sc) applyVisuals(sc);
  }

  LDD.perf = {
    KEY: KEY,
    shotCap: SHOT_CAP,
    enemyCap: ENEMY_CAP,
    particleScale: PARTICLE_SCALE,
    active: function () { return active; },
    setMode: setMode,
    toggle: function (scene) { setMode(active ? 'normal' : 'light', scene); return active; },
    state: function () {
      return {
        active: active,
        mode: info.mode,
        stored: storedMode(),
        avgFps: info.avgFps,
        frames: info.frames,
        elapsed: Math.round(info.elapsed),
        sampled: info.sampled,
        lowEnd: info.lowEnd,
        reason: info.reason,
        shotCap: SHOT_CAP,
        enemyCap: ENEMY_CAP,
        particleScale: PARTICLE_SCALE,
        lastDraw: (currentScene() && currentScene()._perfLastDraw) || null
      };
    }
  };

  // Start in the saved mode, or in LIGHT when the device says it is weak.
  (function bootMode() {
    var m = storedMode();
    info.stored = m;
    info.lowEnd = isLowEnd();
    if (m === 'normal') {
      active = false;
      info.mode = 'normal';
      info.reason = 'saved';
    } else if (m === 'light') {
      active = true;
      info.mode = 'light';
      info.reason = 'saved';
    } else if (info.lowEnd) {
      active = true;
      info.mode = 'light';
      info.reason = 'device';
      try { LDD.safeSet(KEY, 'light'); } catch (e) {}
      info.stored = 'light';
    } else {
      active = false;
      info.mode = 'auto';
      info.reason = 'normal';
    }
  })();

  /* --------------------------------------------------------- render limits -- */

  var baseShots = GameScene.prototype.renderShots;
  GameScene.prototype.renderShots = function () {
    if (active && this.shots && this.shots.length > SHOT_CAP) {
      var all = this.shots;
      this.shots = all.slice(0, SHOT_CAP);
      try {
        baseShots.call(this);
      } finally {
        this.shots = all;
      }
      var ld = this._perfLastDraw || (this._perfLastDraw = { shots: 0, enemies: 0 });
      ld.shots = SHOT_CAP;
      return;
    }
    baseShots.call(this);
    if (active) {
      var d = this._perfLastDraw || (this._perfLastDraw = { shots: 0, enemies: 0 });
      d.shots = this.shots ? this.shots.length : 0;
    }
  };

  var baseEnemies = GameScene.prototype.renderEnemies;
  GameScene.prototype.renderEnemies = function () {
    if (active && this.enemies && this.enemies.length > ENEMY_CAP) {
      var all = this.enemies;
      this.enemies = all.slice(0, ENEMY_CAP);
      try {
        baseEnemies.call(this);
      } finally {
        this.enemies = all;
      }
      var ld = this._perfLastDraw || (this._perfLastDraw = { shots: 0, enemies: 0 });
      ld.enemies = ENEMY_CAP;
      return;
    }
    baseEnemies.call(this);
    if (active) {
      var d = this._perfLastDraw || (this._perfLastDraw = { shots: 0, enemies: 0 });
      d.enemies = this.enemies ? this.enemies.length : 0;
    }
  };

  var baseShockwave = GameScene.prototype.shockwave;
  if (baseShockwave) {
    GameScene.prototype.shockwave = function (x, y, color, size) {
      if (active) {
        var s = size || 40;
        this.ringPulse(x, y, color, s * 0.25, 2.4, 420);
        return;
      }
      baseShockwave.call(this, x, y, color, size);
    };
  }

  var prevShake = LDD.shake;
  LDD.shake = function (scene, dur, mag) {
    if (active) {
      if (!LDD.shakeOn()) return;
      prevShake(scene, Math.min(300, (dur || 100) * 0.6), Math.min(0.017, (mag || 0.004) * 0.5));
      return;
    }
    prevShake(scene, dur, mag);
  };

  /* ----------------------------------------------------------- FPS monitor -- */

  var monStart = 0;

  function monitor(scene, delta) {
    if (info.mode !== 'auto' || info.sampled) return;
    if (!scene || scene.mode !== 'play' || scene.paused || scene.introT > 0) {
      monStart = 0;
      return;
    }
    if (typeof document !== 'undefined' && document.hidden) { monStart = 0; return; }
    // Real wall-clock time, not the smoothed game delta: a slow phone can
    // report 16.67 ms while it really draws 25 frames per second.
    var now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
    if (!monStart) { monStart = now; info.frames = 0; info.elapsed = 0; return; }
    info.frames++;
    info.elapsed = now - monStart;
    if (info.elapsed < SAMPLE_MS) return;
    var fps = info.frames * 1000 / info.elapsed;
    info.avgFps = Math.round(fps * 10) / 10;
    info.sampled = true;
    if (fps < LOW_FPS) enterLight('fps', scene);
  }

  /* --------------------------------------------------------- scene hooks ---- */

  var baseCreate = GameScene.prototype.create;
  GameScene.prototype.create = function () {
    baseCreate.apply(this, arguments);
    wrapSceneEmitters(this);
    applyVisuals(this);
  };

  var baseUpdate = GameScene.prototype.update;
  GameScene.prototype.update = function (time, delta) {
    baseUpdate.apply(this, arguments);
    monitor(this, delta);
  };
})(window.LDD);
