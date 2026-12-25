/* ============================================================================
 *  LASER DODGE & DASH — hazards and boot
 *  Two fair laser hazards live on the highway:
 *    lane  : a vertical beam fills one lane for half a second
 *    sweep : a moving horizontal beam slides across part of the track
 *  A third kind (free) carries its own segment and is used by alien lashers.
 *  All show a dotted warning first. Loaded last, so it also holds the boot.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var ROAD = LDD.ROAD;
  var PLAY_TOP = LDD.PLAY_TOP;
  var BEAM_HALF = 8.5;
  var COL = LDD.COL;
  var clamp = LDD.clamp;
  var dashedLine = LDD.dashedLine;
  var laneX = LDD.laneX;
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

  /* --------------------------------------------------------------- hazards -- */

  GameScene.prototype.addHazard = function (o) {
    var warn = (o.warn || 1000) / 1000;
    var h = {
      kind: o.kind || 'lane',
      x: o.x || laneX(0),
      y: o.y || this.H * 0.6,
      len: o.len || ROAD.w * 0.6,
      dir: o.dir || 1,
      warn: warn,
      warnMax: warn,
      fire: 0,
      fireMax: (o.fire || 520) / 1000,
      fired: false,
      seg: o.seg || null,
      near: false
    };
    this.lasers.push(h);
    this.audio.tick();
    return h;
  };

  /** The segment used for drawing and collisions. */
  GameScene.prototype.hazardSeg = function (h) {
    if (h.seg) return h.seg;
    if (h.kind === 'lane') {
      return { x1: h.x, y1: PLAY_TOP - 6, x2: h.x, y2: this.H };
    }
    return { x1: h.x, y1: h.y, x2: h.x + h.len, y2: h.y };
  };

  GameScene.prototype.spawnLaserPattern = function () {
    var early = this.wave <= 1 && this.runTime < 30;
    var lvl = this.level;
    var warn = this.warnTime;

    if (early) {
      this.addHazard({ kind: 'lane', x: laneX(Math.floor(this.lrand() * 4)), warn: 1150 });
      return;
    }

    var roll = this.lrand();
    if (this.wave >= 3 && roll < 0.42) {
      var fromLeft = this.lrand() < 0.5;
      var len = ROAD.w * (0.42 + this.lrand() * 0.2);
      this.addHazard({
        kind: 'sweep',
        x: fromLeft ? ROAD.x + 4 : ROAD.right - len - 4,
        y: this.lrandBetween(this.H * 0.42, this.H - 120),
        len: len,
        dir: fromLeft ? 1 : -1,
        warn: warn,
        fire: 1250
      });
      return;
    }

    // one lane, sometimes two lanes with a clear gap between them
    var a = Math.floor(this.lrand() * 4);
    this.addHazard({ kind: 'lane', x: laneX(a), warn: warn, fire: 560 });
    if (lvl >= 4 && this.lrand() < 0.4) {
      var b = (a + 2) % 4;
      this.addHazard({ kind: 'lane', x: laneX(b), warn: warn + 90, fire: 560 });
    }
  };

  /** Extra sweep beams for the boss fight. */
  GameScene.prototype.spawnLaserSweep = function () {
    var len = ROAD.w * 0.46;
    var y1 = this.lrandBetween(this.H * 0.5, this.H * 0.66);
    var fromLeft = this.lrand() < 0.5;
    this.addHazard({
      kind: 'sweep',
      x: fromLeft ? ROAD.x + 4 : ROAD.right - len - 4,
      y: y1,
      len: len,
      dir: fromLeft ? 1 : -1,
      warn: 1000,
      fire: 1200
    });
    var y2 = y1 + 150;
    if (y2 < this.H - 90) {
      this.addHazard({
        kind: 'sweep',
        x: fromLeft ? ROAD.right - len - 4 : ROAD.x + 4,
        y: y2,
        len: len,
        dir: fromLeft ? -1 : 1,
        warn: 1280,
        fire: 1200
      });
    }
  };

  GameScene.prototype.updateLasers = function (dt) {
    for (var i = this.lasers.length - 1; i >= 0; i--) {
      var h = this.lasers[i];

      if (!h.fired) {
        h.warn -= dt;
        if (h.warn <= 0) {
          h.fired = true;
          h.fire = h.fireMax;
          h.warn = 0;
          this.borderFlash = Math.max(this.borderFlash, 0.7);
          LDD.shake(this, 90, 0.004);
          this.audio.fire();
          var seg = this.hazardSeg(h);
          this.sparkBurst.explode(5, seg.x1, seg.y1);
          this.sparkBurst.explode(5, seg.x2, seg.y2);
        }
      } else {
        h.fire -= dt;
        if (h.kind === 'sweep') {
          h.x += h.dir * 340 * dt;
        }
        if (h.fire <= 0) this.lasers.splice(i, 1);
      }
    }
  };

  Object.defineProperty(GameScene.prototype, 'level', {
    get: function () {
      return Math.min(11, Math.floor(this.score / 850));
    }
  });

  Object.defineProperty(GameScene.prototype, 'warnTime', {
    get: function () {
      return Math.max(880, 1120 - this.level * 18);
    }
  });

  Object.defineProperty(GameScene.prototype, 'spawnInterval', {
    get: function () {
      return Math.max(1.15, 2.6 - this.wave * 0.11 - this.level * 0.04);
    }
  });

  Object.defineProperty(GameScene.prototype, 'maxLasers', {
    get: function () {
      return Math.min(4, 1 + Math.floor(this.wave / 2));
    }
  });

  /* ---------------------------------------------------------------- RENDER -- */

  GameScene.prototype.renderOrbs = function () {
    if (!this.gLow) {
      this.gLow = this.add.graphics().setDepth(4).setBlendMode(Phaser.BlendModes.ADD);
    }
    var g = this.gLow;
    g.clear();

    for (var i = 0; i < this.orbs.length; i++) {
      var o = this.orbs[i];
      var pulse = 1 + Math.sin(this.now / (o.gold ? 150 : 210) + o.seed) * 0.14;
      var color = o.gold ? COL.gold : COL.orb;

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
    if (!this.gWarn) {
      this.gWarn = this.add.graphics().setDepth(7);
      this.gBeam = this.add.graphics().setDepth(7).setBlendMode(Phaser.BlendModes.ADD);
    }
    var gw = this.gWarn;
    var gb = this.gBeam;
    gw.clear();
    gb.clear();

    for (var i = 0; i < this.lasers.length; i++) {
      var h = this.lasers[i];
      var seg = this.hazardSeg(h);

      if (!h.fired) {
        var t = 1 - clamp(h.warn / h.warnMax, 0, 1);
        var blink = 0.5 + 0.5 * Math.abs(Math.sin(this.now / (60 + 80 * (1 - t))));

        if (h.kind === 'lane') {
          gw.fillStyle(COL.laser, 0.04 + 0.07 * t);
          gw.fillRect(h.x - BEAM_HALF * 1.8, seg.y1, BEAM_HALF * 3.6, seg.y2 - seg.y1);
          gw.lineStyle(2 + t * 1.6, COL.laser, 0.30 + 0.4 * t);
          dashedLine(gw, seg.x1, seg.y1, seg.x2, seg.y2, 14, 12);
        } else {
          gw.lineStyle(2 + t * 1.4, COL.laser, 0.30 + 0.4 * t);
          dashedLine(gw, seg.x1, seg.y1, seg.x2, seg.y2, 13, 10);
          if (h.kind === 'sweep') {
            var ax = h.dir > 0 ? seg.x2 : seg.x1;
            gw.fillStyle(COL.laser, 0.35 + 0.4 * blink);
            gw.fillTriangle(ax, h.y, ax - h.dir * 12, h.y - 6, ax - h.dir * 12, h.y + 6);
          }
        }

        gw.fillStyle(COL.laser, 0.5 + 0.4 * blink);
        gw.fillCircle(seg.x1, seg.y1, 3.4);
        gw.fillCircle(seg.x2, seg.y2, 3.4);
      } else {
        var fade = clamp(h.fire / 0.09, 0, 1);
        var flick = 0.86 + Math.random() * 0.14;
        var w = BEAM_HALF * 2;

        gb.lineStyle(w * 3.4, COL.laser, 0.08 * fade * flick);
        gb.lineBetween(seg.x1, seg.y1, seg.x2, seg.y2);
        gb.lineStyle(w * 1.75, COL.laser, 0.30 * fade * flick);
        gb.lineBetween(seg.x1, seg.y1, seg.x2, seg.y2);
        gb.lineStyle(w * 0.85, COL.laserSoft, 0.62 * fade * flick);
        gb.lineBetween(seg.x1, seg.y1, seg.x2, seg.y2);
        gb.lineStyle(Math.max(2, w * 0.28), 0xffffff, 0.95 * fade * flick);
        gb.lineBetween(seg.x1, seg.y1, seg.x2, seg.y2);

        gb.fillStyle(0xffffff, 0.8 * fade);
        gb.fillCircle(seg.x1, seg.y1, 6);
        gb.fillCircle(seg.x2, seg.y2, 6);
      }
    }

    if (typeof this.renderPowers === 'function') this.renderPowers();
  };

  /* ==========================================================================
   * BOOT
   * ========================================================================== */

  var config = {
    type: Phaser.AUTO,
    parent: 'game',
    backgroundColor: '#02030a',
    width: W,
    height: LDD.computeH(),
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: W,
      height: LDD.computeH()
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
      function lddBootGame() {
        if (window.__lddGame) return;
        window.__lddGame = new Phaser.Game(config);
      }
      if (window.LDD_PG) {
        if (window.LDD_SCRIPTS_READY) lddBootGame();
        else window.addEventListener('ldd:scripts-ready', lddBootGame);
      } else {
        lddBootGame();
      }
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
