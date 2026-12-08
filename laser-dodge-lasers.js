/* ============================================================================
 *  LASER DODGE & DASH — lasers & boot
 *  Beam geometry, the fair-aim search that keeps every warning dodgeable,
 *  the attack patterns, the drawing of orbs and live beams, and the Phaser
 *  config that starts the game. Loaded last.
 *
 *  Daily runs draw every laser decision from a date-seeded stream (`lrng`),
 *  so the same patterns come up for everyone that day.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var H = LDD.H;
  var ARENA = LDD.ARENA;
  var BEAM_HALF = LDD.BEAM_HALF;
  var COL = LDD.COL;
  var clamp = LDD.clamp;
  var clipLineToRect = LDD.clipLineToRect;
  var dashedLine = LDD.dashedLine;
  var GameScene = LDD.GameScene;

  /* ------------------------------------------------- date-seeded laser RNG -- */

  GameScene.prototype.lrand = function () {
    return this.lrng ? this.lrng() : Math.random();
  };

  GameScene.prototype.lrandBetween = function (a, b) {
    return a + (b - a) * this.lrand();
  };

  GameScene.prototype.lrandPick = function (arr) {
    var i = Math.floor(this.lrand() * arr.length);
    return arr[Math.min(arr.length - 1, Math.max(0, i))];
  };

  /** The on-screen segment of the line (angle, perpendicular offset). */
  GameScene.prototype.beamSegment = function (angle, offset) {
    var dx = Math.cos(angle);
    var dy = Math.sin(angle);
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
   * Pick a random beam line that is never point-blank on the player. Tries a
   * few times for a comfortable gap, then falls back to the roomiest choice.
   */
  GameScene.prototype.bestLine = function (minClearance, offsetRange) {
    var best = null;
    var bestClear = -1;
    for (var i = 0; i < 18; i++) {
      var angle = this.lrand() * Math.PI * 2;
      var offset = this.lrandBetween(-offsetRange, offsetRange);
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
      dead: false,
      near: false
    });
    this.audio.tick();
  };

  /* -------------------------------------------------------- difficulty ----- */

  Object.defineProperty(GameScene.prototype, 'level', {
    get: function () {
      return Math.min(12, Math.floor(this.score / 110));
    }
  });

  Object.defineProperty(GameScene.prototype, 'warnTime', {
    get: function () {
      // Always close to a full second: readability beats difficulty.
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
      var wavePush = (this.wave - 1) * 0.055;
      return Math.max(0.42, 1.55 - this.level * 0.085 - wavePush);
    }
  });

  Object.defineProperty(GameScene.prototype, 'maxLasers', {
    get: function () {
      var extra = Math.floor((this.wave - 1) / 2);
      return Math.min(9, 2 + Math.floor(this.level / 2) + extra);
    }
  });

  GameScene.prototype.spawnPattern = function () {
    var lvl = this.level;
    var wave = this.wave || 1;
    var warn = this.warnTime;
    var fire = this.fireTime;

    var pool = ['single'];
    if (lvl >= 1) pool.push('single', 'pair');
    if (lvl >= 3) pool.push('pair', 'sweep');
    if (lvl >= 5) pool.push('sweep', 'volley');
    if (lvl >= 7) pool.push('volley', 'pair', 'hunt');
    if (wave >= 3) pool.push('pair', 'volley');
    if (wave >= 5) pool.push('hunt');

    var pick = this.lrandPick(pool);

    if (pick === 'single') {
      var l = this.bestLine(100, 160);
      this.addLaser({ angle: l.angle, offset: l.offset, warn: warn, fire: fire });
      return;
    }

    if (pick === 'pair') {
      var a = this.bestLine(110, 130);
      var b = this.bestLine(110, 130);
      this.addLaser({ angle: a.angle, offset: a.offset, warn: warn, fire: fire });
      this.addLaser({ angle: b.angle, offset: b.offset, warn: warn + 60, fire: fire });
      return;
    }

    if (pick === 'sweep') {
      var s = this.bestLine(130, 110);
      var dir = this.lrand() < 0.5 ? -1 : 1;
      this.addLaser({
        angle: s.angle,
        offset: s.offset,
        spin: dir * this.lrandBetween(0.5, 0.95),
        warn: warn,
        fire: fire + 220
      });
      return;
    }

    if (pick === 'volley') {
      var n = lvl >= 9 ? 4 : 3;
      var base = this.lrand() * Math.PI * 2;
      base += this.lrandBetween(0, Math.PI);
      var spin = (this.lrand() < 0.5 ? -1 : 1) * this.lrandBetween(0.5, 0.8);
      var off = this.lrandBetween(-36, 36);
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

    // 'hunt': a beam through the player's current spot. It still gets the
    // full warning and never appears on a crowded screen.
    if (this.lasers.length > 1) {
      var f = this.bestLine(120, 150);
      this.addLaser({ angle: f.angle, offset: f.offset, warn: warn, fire: fire });
      return;
    }

    var ha = this.lrand() * Math.PI * 2;
    var nx = -Math.sin(ha);
    var ny = Math.cos(ha);
    var hOff = (this.player.x - ARENA.cx) * nx + (this.player.y - ARENA.cy) * ny;
    hOff += this.lrandBetween(-18, 18);
    this.addLaser({ angle: ha, offset: hOff, warn: Math.max(1000, warn), fire: fire });
  };

  GameScene.prototype.updateLasers = function (dt) {
    for (var i = this.lasers.length - 1; i >= 0; i--) {
      var L = this.lasers[i];

      if (!L.fired) {
        L.warn -= dt;
        if (L.spin) L.angle += L.spin * dt;
        if (L.warn <= 0) {
          L.fired = true;
          L.fire = L.fireMax;
          L.warn = 0;
          this.borderFlash = Math.max(this.borderFlash, 0.85);
          this.cameras.main.shake(90, this.lasers.length > 3 ? 0.004 : 0.006);
          this.audio.fire();

          var seg = this.beamSegment(L.angle, L.offset);
          if (seg) {
            this.sparkBurst.explode(6, seg.x1, seg.y1);
            this.sparkBurst.explode(6, seg.x2, seg.y2);
          }
        }
      } else {
        L.fire -= dt;
        if (L.spin) L.angle += L.spin * dt;
        if (L.fire <= 0) L.dead = true;
      }

      if (L.dead) this.lasers.splice(i, 1);
    }
  };

  /* --------------------------------------------------------------- RENDER -- */

  GameScene.prototype.renderOrbs = function () {
    var g = this.gLow;
    g.clear();

    for (var i = 0; i < this.orbs.length; i++) {
      var o = this.orbs[i];
      var pulse = 1 + Math.sin(this.now / (o.gold ? 150 : 210) + o.seed) * 0.14;
      var color = o.gold ? COL.gold : (this.fever ? COL.magenta : COL.orb);

      g.fillStyle(color, o.gold ? 0.16 : 0.10);
      g.fillCircle(o.x, o.y, o.r * (o.gold ? 5.0 : 4.0) * pulse);
      g.fillStyle(color, o.gold ? 0.30 : 0.22);
      g.fillCircle(o.x, o.y, o.r * 2.4 * pulse);
      g.fillStyle(color, 0.95);
      g.fillCircle(o.x, o.y, o.r * 0.78 * pulse);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(o.x, o.y, o.r * 0.34);

      g.lineStyle(2, color, 0.55 + 0.3 * Math.sin(this.now / 300 + o.seed));
      g.strokeCircle(o.x, o.y, o.r * 1.85 * pulse);

      if (o.gold) {
        var a = this.now / 420 + o.seed;
        g.lineStyle(2, COL.goldSoft, 0.85);
        for (var k = 0; k < 3; k++) {
          var ang = a + (Math.PI * 2 * k) / 3;
          g.lineBetween(
            o.x + Math.cos(ang) * o.r * 2.2,
            o.y + Math.sin(ang) * o.r * 2.2,
            o.x + Math.cos(ang) * o.r * 3.4,
            o.y + Math.sin(ang) * o.r * 3.4
          );
        }
      }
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
        var t = 1 - clamp(L.warn / L.warnMax, 0, 1);
        var blink = 0.45 + 0.45 * Math.abs(Math.sin(this.now / (70 + 90 * (1 - t))));

        gw.lineStyle(2 + t * 1.6, COL.laser, 0.35 + 0.35 * t);
        dashedLine(gw, seg.x1, seg.y1, seg.x2, seg.y2, 16, 12);

        gw.fillStyle(COL.laser, 0.55 + 0.4 * blink);
        gw.fillCircle(seg.x1, seg.y1, 3.5);
        gw.fillCircle(seg.x2, seg.y2, 3.5);

        gw.lineStyle(1, COL.laserSoft, 0.25 * t);
        gw.lineBetween(seg.x1, seg.y1, seg.x2, seg.y2);
      } else {
        // ---- firing: thick layered beam ---------------------------------
        var fade = clamp(L.fire / 0.09, 0, 1);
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

  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    boot();
  } else {
    window.addEventListener('DOMContentLoaded', boot);
  }

})(window.LDD);
