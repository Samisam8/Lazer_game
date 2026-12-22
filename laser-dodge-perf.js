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
 *  Lazy art: boot loads only the home picture, the sky, galaxy 1 and the
 *  equipped ship. Enemies, bosses, map, other ships, galaxies and towers
 *  load in two idle batches after the PLAY screen is visible.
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

  /* ------------------------------------------------------------ lazy art ---- */

  function uniqueFiles(kind) {
    var table = LDD.SPRITE_FILES && LDD.SPRITE_FILES[kind];
    var seen = {};
    var out = [];
    for (var k in table) {
      if (!table.hasOwnProperty(k)) continue;
      if (seen[table[k]]) continue;
      seen[table[k]] = 1;
      out.push(table[k]);
    }
    return out;
  }

  function sheetTask(kind, file) {
    return function (scene) {
      var key = LDD.spriteTextureKey(kind, file);
      if (scene.textures.exists(key)) return false;
      var size = LDD.SPRITE_FRAME[kind];
      scene.load.spritesheet(
        key,
        LDD.asset('assets/sprite/' + LDD.SHEET_FOLDERS[kind] + '/' + file + '.webp'),
        { frameWidth: size, frameHeight: size }
      );
      return true;
    };
  }

  function imageTask(key, src) {
    return function (scene) {
      if (scene.textures.exists(key)) return false;
      scene.load.image(key, LDD.asset(src));
      return true;
    };
  }

  function tasksFor(kind) {
    var files = uniqueFiles(kind);
    var out = [];
    for (var i = 0; i < files.length; i++) out.push(sheetTask(kind, files[i]));
    return out;
  }

  var BATCH1 = [].concat(
    tasksFor('enemy'),
    tasksFor('boss'),
    [imageTask(LDD.DREAD_KEYS.tex, 'assets/sprite/bosses/' + LDD.DREAD_KEYS.file + '.webp')],
    [imageTask('bgMap', 'assets/bg-map.jpg')]
  );

  var BATCH2 = [];
  (function buildBatch2() {
    var kinds = ['ship', 'showroom', 'legendary'];
    for (var i = 0; i < kinds.length; i++) BATCH2 = BATCH2.concat(tasksFor(kinds[i]));
    for (var g = 2; g <= 10; g++) {
      BATCH2.push(imageTask('bgGalaxy' + g, 'assets/bg/galaxy' + g + '.webp'));
    }
    var towers = LDD.TOWER_FILES || [];
    for (var t = 0; t < towers.length; t++) {
      BATCH2.push(imageTask('sp_tower_' + (t + 1), 'assets/tower/' + towers[t] + '.webp'));
    }
    // Wingman drone pictures (tiny files): ready before the player needs them.
    for (var dl = 1; dl <= 3; dl++) {
      BATCH2.push(imageTask('sp_drone_' + dl, 'assets/sprite/drone/drone_' + dl + '.webp'));
    }
  })();

  function loaderBusy(scene) {
    var l = scene.load;
    if (!l) return false;
    if (typeof l.isLoading === 'function') return l.isLoading();
    return !!l.isLoading;
  }

  function runBatch(scene, tasks, done) {
    if (!scene || !scene.load || !scene.sys || !scene.sys.isActive()) {
      if (done) done();
      return;
    }
    if (loaderBusy(scene)) {
      setTimeout(function () { runBatch(scene, tasks, done); }, 70);
      return;
    }
    var added = 0;
    for (var i = 0; i < tasks.length; i++) {
      try { if (tasks[i](scene)) added++; } catch (e) { /* skip one file */ }
    }
    if (!added) {
      if (done) done();
      return;
    }
    scene.load.once('complete', function () { if (done) done(); });
    scene.load.start();
  }

  function scheduleLazy(scene) {
    if (!scene || scene._perfLazyDone) return;
    scene._perfLazyDone = true;

    var kick1 = function () {
      if (scene._perfBatch1Started) return;
      scene._perfBatch1Started = true;
      runBatch(scene, BATCH1, function () {
        var go2 = function () { runBatch(scene, BATCH2, null); };
        if (typeof window.requestIdleCallback === 'function') {
          window.requestIdleCallback(function () { setTimeout(go2, 60); }, { timeout: 700 });
        } else {
          setTimeout(go2, 320);
        }
      });
    };
    scene._perfKick1 = kick1;
    // first paint of the PLAY screen comes first; then start loading
    setTimeout(kick1, 140);
  }

  var baseStartLevel = GameScene.prototype.startLevel;
  if (baseStartLevel) {
    GameScene.prototype.startLevel = function () {
      if (this._perfKick1) this._perfKick1();
      return baseStartLevel.apply(this, arguments);
    };
  }
  var baseStartGame = GameScene.prototype.startGame;
  if (baseStartGame) {
    GameScene.prototype.startGame = function () {
      if (this._perfKick1) this._perfKick1();
      return baseStartGame.apply(this, arguments);
    };
  }

  /* --------------------------------------------------------- scene hooks ---- */

  var baseCreate = GameScene.prototype.create;
  GameScene.prototype.create = function () {
    baseCreate.apply(this, arguments);
    wrapSceneEmitters(this);
    applyVisuals(this);
    scheduleLazy(this);
  };

  var baseUpdate = GameScene.prototype.update;
  GameScene.prototype.update = function (time, delta) {
    baseUpdate.apply(this, arguments);
    monitor(this, delta);
  };
})(window.LDD);
