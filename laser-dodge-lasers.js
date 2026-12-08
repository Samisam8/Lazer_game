/* ============================================================================
 *  LASER DODGE & DASH — lasers & boot
 *  Beam geometry, the fair-aim search that keeps every warning dodgeable,
 *  the attack patterns, the drawing of orbs and live beams, and the Phaser
 *  config that starts the game. Loaded last.
 *
 *  Plain classic script (no modules, no build step): it runs from file:// and
 *  from any static host. Load order is fixed in index.html and every file
 *  shares the one global `LDD` namespace.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  // Everything shared with the other files arrives through the LDD
  // namespace. These are the same bindings (ARENA and COL by reference), so
  // nothing is duplicated and behaviour matches the single-file build.
  var W = LDD.W;
  var H = LDD.H;
  var ARENA = LDD.ARENA;
  var BEAM_HALF = LDD.BEAM_HALF;
  var COL = LDD.COL;
  var clamp = LDD.clamp;
  var clipLineToRect = LDD.clipLineToRect;
  var dashedLine = LDD.dashedLine;
  var GameScene = LDD.GameScene;

  /** The on-screen segment of the line (angle, perpendicular offset). */
  GameScene.prototype.beamSegment = function (angle, offset) {
    var dx = Math.cos(angle);
    var dy = Math.sin(angle);
    // Offset perpendicular to the line's direction, from the arena centre.
    var px = ARENA.cx - Math.sin(angle) * offset;
    var py = ARENA.cy + Math.cos(angle) * offset;
    return clipLineToRect(px, py, dx, dy, ARENA.x, ARENA.y, ARENA.w, ARENA.h);
  };

  /** Perpendicular distance from the player to a hypothetical beam line. */
  GameScene.prototype.lineClearance = function (angle, offset) {
    var nx = -Math.sin(angle);
    var ny = Math.cos(angle);
    var d = (this.player.x - ARENA.cx) * nx + (this.player.y - ARENA.cy) * ny - offset;
    return Math.abs(d);
  };

  /**
   * Pick a random beam line that is never point-blank on the player.
   * Tries a few times for a comfortable gap; falls back to the roomiest
   * candidate so a spawn can never be skipped.
   */
  GameScene.prototype.bestLine = function (minClearance, offsetRange) {
    var best = null;
    var bestClear = -1;
    for (var i = 0; i < 18; i++) {
      var angle = Math.random() * Math.PI * 2;
      var offset = Phaser.Math.FloatBetween(-offsetRange, offsetRange);
      var clear = this.lineClearance(angle, offset);
      if (clear > bestClear) {
        bestClear = clear;
        best = { angle: angle, offset: offset };
      }
      if (clear >= minClearance) break;
    }
    return best;
  };

  GameScene.prototype.addLaser = function (opts) {
    var warnSec = (opts.warn || 1000) / 1000;
    this.lasers.push({
      angle: opts.angle,
      offset: opts.offset || 0,
      spin: opts.spin || 0,
      warn: warnSec,
      warnMax: warnSec,
      fire: 0,
      fireMax: (opts.fire || 260) / 1000,
      fired: false,
      dead: false
    });
  };

  /** Difficulty curve, driven purely by score. */
  Object.defineProperty(GameScene.prototype, 'level', {
    get: function () {
      return Math.min(12, Math.floor(this.score / 110));
    }
  });

  Object.defineProperty(GameScene.prototype, 'warnTime', {
    get: function () {
      // Always close to a full second — readability beats difficulty.
      return Math.max(850, 1000 - this.level * 12);
    }
  });

  Object.defineProperty(GameScene.prototype, 'fireTime', {
    get: function () {
      return 240 + this.level * 12;
    }
  });

  Object.defineProperty(GameScene.prototype, 'spawnInterval', {
    get: function () {
      return Math.max(0.52, 1.55 - this.level * 0.085);
    }
  });

  Object.defineProperty(GameScene.prototype, 'maxLasers', {
    get: function () {
      return Math.min(8, 2 + Math.floor(this.level / 2));
    }
  });

  GameScene.prototype.spawnPattern = function () {
    var lvl = this.level;
    var warn = this.warnTime;
    var fire = this.fireTime;

    // Unlocked patterns grow with score.
    var pool = ['single'];
    if (lvl >= 1) pool.push('single', 'pair');
    if (lvl >= 3) pool.push('pair', 'sweep');
    if (lvl >= 5) pool.push('sweep', 'volley');
    if (lvl >= 7) pool.push('volley', 'pair', 'hunt');

    var pick = Phaser.Utils.Array.GetRandom(pool);

    if (pick === 'single') {
      var l = this.bestLine(100, 160);
      this.addLaser({ angle: l.angle, offset: l.offset, warn: warn, fire: fire });
      return;
    }

    if (pick === 'pair') {
      // Two crossing beams, both with a fair gap around the player.
      var a = this.bestLine(110, 130);
      var b = this.bestLine(110, 130);
      this.addLaser({ angle: a.angle, offset: a.offset, warn: warn, fire: fire });
      this.addLaser({ angle: b.angle, offset: b.offset, warn: warn + 60, fire: fire });
      return;
    }

    if (pick === 'sweep') {
      // Rotating beam: the warning line visibly drifts, so the sweep is
      // telegraphed rather than surprising.
      var s = this.bestLine(130, 110);
      var dir = Math.random() < 0.5 ? -1 : 1;
      this.addLaser({
        angle: s.angle,
        offset: s.offset,
        spin: dir * Phaser.Math.FloatBetween(0.5, 0.95),
        warn: warn,
        fire: fire + 220
      });
      return;
    }

    if (pick === 'volley') {
      // A pinwheel of beams through the middle, slowly rotating.
      var n = lvl >= 9 ? 4 : 3;
      var base = Math.random() * Math.PI * 2;
      base += Phaser.Math.FloatBetween(0, Math.PI); // shift the spokes
      var spin = (Math.random() < 0.5 ? -1 : 1) * Phaser.Math.FloatBetween(0.5, 0.8);
      var off = Phaser.Math.FloatBetween(-36, 36);
      for (var i = 0; i < n; i++) {
        this.addLaser({
          angle: base + (Math.PI * 2 * i) / n,
          offset: off,
          spin: spin,
          warn: warn + 80,
          fire: fire + 260
        });
      }
      return;
    }

    // 'hunt' — a beam that passes through the player's current position.
    // It only appears at high scores and never alongside a busy screen, and
    // it still gets the full warning, so there is always time to step aside.
    if (this.lasers.length > 1) {
      var f = this.bestLine(120, 150);
      this.addLaser({ angle: f.angle, offset: f.offset, warn: warn, fire: fire });
      return;
    }

    var ha = Math.random() * Math.PI * 2;
    var nx = -Math.sin(ha);
    var ny = Math.cos(ha);
    var hOff = (this.player.x - ARENA.cx) * nx + (this.player.y - ARENA.cy) * ny;
    hOff += Phaser.Math.FloatBetween(-18, 18);
    this.addLaser({ angle: ha, offset: hOff, warn: Math.max(1000, warn), fire: fire });
  };

  GameScene.prototype.updateLasers = function (dt) {
    for (var i = this.lasers.length - 1; i >= 0; i--) {
      var L = this.lasers[i];

      if (!L.fired) {
        L.warn -= dt;
        if (L.spin) L.angle += L.spin * dt;
        if (L.warn <= 0) {
          // ---- ignition ---------------------------------------------------
          L.fired = true;
          L.fire = L.fireMax;
          L.warn = 0;
          this.borderFlash = Math.max(this.borderFlash, 0.85);
          this.cameras.main.shake(90, this.lasers.length > 3 ? 0.004 : 0.006);

          var seg = this.beamSegment(L.angle, L.offset);
          if (seg) {
            this.sparkBurst.explode(6, seg.x1, seg.y1);
            this.sparkBurst.explode(6, seg.x2, seg.y2);
          }
        }
      } else {
        L.fire -= dt;
        if (L.spin) L.angle += L.spin * dt;
        if (L.fire <= 0) {
          L.dead = true;
        }
      }

      if (L.dead) this.lasers.splice(i, 1);
    }
  };


  GameScene.prototype.renderOrbs = function () {
    var g = this.gLow;
    g.clear();

    for (var i = 0; i < this.orbs.length; i++) {
      var o = this.orbs[i];
      var pulse = 1 + Math.sin(this.now / 210 + o.seed) * 0.14;
      var color = this.fever ? COL.magenta : COL.orb;

      g.fillStyle(color, 0.10);
      g.fillCircle(o.x, o.y, o.r * 4.0 * pulse);
      g.fillStyle(color, 0.22);
      g.fillCircle(o.x, o.y, o.r * 2.4 * pulse);
      g.fillStyle(color, 0.95);
      g.fillCircle(o.x, o.y, o.r * 0.78 * pulse);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(o.x, o.y, o.r * 0.34);

      g.lineStyle(2, color, 0.55 + 0.3 * Math.sin(this.now / 300 + o.seed));
      g.strokeCircle(o.x, o.y, o.r * 1.85 * pulse);
    }
  };

  GameScene.prototype.renderLasers = function () {
    var gw = this.gWarn;
    var gb = this.gBeam;
    gw.clear();
    gb.clear();

    for (var i = 0; i < this.lasers.length; i++) {
      var L = this.lasers[i];
      var seg = this.beamSegment(L.angle, L.offset);
      if (!seg) continue;

      if (!L.fired) {
        // ---- warning: thin, pulsing, dotted line ------------------------
        var t = 1 - clamp(L.warn / L.warnMax, 0, 1); // 0 at start, 1 at fire
        var blink = 0.45 + 0.45 * Math.abs(Math.sin(this.now / (70 + 90 * (1 - t))));

        gw.lineStyle(2 + t * 1.6, COL.laser, 0.35 + 0.35 * t);
        dashedLine(gw, seg.x1, seg.y1, seg.x2, seg.y2, 16, 12);

        // end markers + a faint full-length hint
        gw.fillStyle(COL.laser, 0.55 + 0.4 * blink);
        gw.fillCircle(seg.x1, seg.y1, 3.5);
        gw.fillCircle(seg.x2, seg.y2, 3.5);

        // a "charge" blot that grows as the beam is about to fire
        gw.lineStyle(1, COL.laserSoft, 0.25 * t);
        gw.lineBetween(seg.x1, seg.y1, seg.x2, seg.y2);
      } else {
        // ---- firing: thick layered beam ---------------------------------
        var fade = clamp(L.fire / 0.09, 0, 1); // quick fade-out at the end
        var flick = 0.85 + Math.random() * 0.15;
        var w = BEAM_HALF * 2;

        gb.lineStyle(w * 4.0, COL.laser, 0.07 * fade * flick);
        gb.lineBetween(seg.x1, seg.y1, seg.x2, seg.y2);

        gb.lineStyle(w * 1.9, COL.laser, 0.30 * fade * flick);
        gb.lineBetween(seg.x1, seg.y1, seg.x2, seg.y2);

        gb.lineStyle(w * 0.9, COL.laserSoft, 0.55 * fade * flick);
        gb.lineBetween(seg.x1, seg.y1, seg.x2, seg.y2);

        gb.lineStyle(Math.max(2, w * 0.30), 0xffffff, 0.95 * fade * flick);
        gb.lineBetween(seg.x1, seg.y1, seg.x2, seg.y2);

        // hot tips so the beam reads as a burning line, not a stroke
        gb.fillStyle(0xffffff, 0.8 * fade);
        gb.fillCircle(seg.x1, seg.y1, 7);
        gb.fillCircle(seg.x2, seg.y2, 7);
      }
    }
  };


  /* ==========================================================================
   * BOOT
   * ========================================================================== */

  var config = {
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#04060f',
    width: W,
    height: H,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: W,
      height: H
    },
    render: {
      antialias: true,
      powerPreference: 'high-performance'
    },
    input: {
      activePointers: 3
    },
    scene: [GameScene]
  };

  function boot() {
    try {
      window.__lddGame = new Phaser.Game(config);
    } catch (err) {
      console.error('[LDD] Failed to start Phaser:', err);
      var fb = document.getElementById('fallback');
      if (fb) fb.hidden = false;
    }
  }

  // Boot as soon as the DOM is ready (this script sits at the end of <body>,
  // but the readyState check keeps it safe if that ever changes).
  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    boot();
  } else {
    window.addEventListener('DOMContentLoaded', boot);
  }

})(window.LDD);
