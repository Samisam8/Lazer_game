/* ============================================================================
 *  LASER DODGE & DASH
 *  A neon arena dodger built with Phaser 3 (loaded from a CDN).
 *
 *  Everything you see is drawn with Phaser Graphics, tweens and particles —
 *  there is not a single image or audio file in this project.
 *
 *  THIS FILE (load it first)
 *    1. Tunables & colour palette
 *    2. Small math helpers
 *    3. GameScene: the class shell
 *    4. Run state (start / reset / death)
 *
 *  The rest of the scene lives in the other four files. All of them build on
 *  the GameScene prototype and read the values published at the bottom of this
 *  one:
 *    laser-dodge-arena.js    setup: textures, arena, player, HUD
 *    laser-dodge-menus.js    buttons, menu & game-over overlays, input
 *    laser-dodge-play.js     update loop, movement, dash, orbs, combo
 *    laser-dodge-lasers.js   laser geometry & patterns, effects, boot
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  if (typeof Phaser === 'undefined') {
    var fb = document.getElementById('fallback');
    if (fb) fb.hidden = false;
    console.error('[LDD] Phaser 3 failed to load from the CDN.');
    return;
  }

  /* ==========================================================================
   * 1. TUNABLES
   * ========================================================================== */

  // Fixed logical resolution. Phaser's Scale.FIT letterboxes it into whatever
  // window we get, so every coordinate below is resolution-independent.
  var W = 860;
  var H = 860;

  // The closed arena the player is trapped in.
  var ARENA = { x: 26, y: 26, w: W - 52, h: H - 52 };
  ARENA.right = ARENA.x + ARENA.w;
  ARENA.bottom = ARENA.y + ARENA.h;
  ARENA.cx = ARENA.x + ARENA.w / 2;
  ARENA.cy = ARENA.y + ARENA.h / 2;

  var PLAYER_R = 13;      // visual radius
  var HIT_R = 9.5;        // forgiving hitbox (smaller than the visuals)
  var MAX_SPEED = 360;    // px / second
  var ACCEL = 3400;       // px / second^2 — snappy ramp-up
  var STOP_DAMP = 13;     // exponential damping when no key is held

  var DASH_TIME = 0.17;              // seconds of burst movement
  var DASH_SPEED_START = 1320;
  var DASH_SPEED_END = 560;
  var DASH_CD = 1.25;                // seconds before dashing again
  var DASH_IFRAME_EXTRA = 0.12;      // grace period after the burst ends

  var BEAM_HALF = 8.5;               // deadly half-width of a fired beam
  var COMBO_WINDOW = 2400;           // ms between pickups to keep a combo
  var FEVER_COMBO = 5;               // combo count that unlocks Fever Mode
  var BEST_KEY = 'laserdash.best.v1';

  var COL = {
    cyan: 0x2ff3ff,
    ice: 0xbdfbff,
    magenta: 0xff3d9a,
    laser: 0xff2d55,
    laserSoft: 0xff8aa6,
    orb: 0x9dff6b,
    ink: 0x04060f,
    panel: 0x071320
  };

  var FONT = 'Arial, "Helvetica Neue", Helvetica, sans-serif';
  var MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Courier New", monospace';

  // ---- persistence (never let a locked-down browser break the game) --------
  function loadBest() {
    try {
      var v = parseInt(window.localStorage.getItem(BEST_KEY), 10);
      return isFinite(v) && v > 0 ? v : 0;
    } catch (e) {
      return 0;
    }
  }

  function saveBest(v) {
    try {
      window.localStorage.setItem(BEST_KEY, String(v));
    } catch (e) {
      /* storage blocked (private mode / file:// in some browsers) — ignore */
    }
  }

  /* ==========================================================================
   * 2. MATH HELPERS
   * ========================================================================== */

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  /** Distance from a point to the segment (ax,ay)-(bx,by). */
  function distToSegment(px, py, ax, ay, bx, by) {
    var abx = bx - ax;
    var aby = by - ay;
    var len2 = abx * abx + aby * aby;
    var t = len2 > 0 ? ((px - ax) * abx + (py - ay) * aby) / len2 : 0;
    t = clamp(t, 0, 1);
    return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
  }

  /**
   * Clip an infinite line (origin + direction, parametrised by t) to a rect.
   * Liang–Barsky. Returns {x1,y1,x2,y2} in world space, or null if it misses.
   */
  function clipLineToRect(ox, oy, dx, dy, rx, ry, rw, rh) {
    var t0 = -1e9;
    var t1 = 1e9;
    var p = [-dx, dx, -dy, dy];
    var q = [ox - rx, rx + rw - ox, oy - ry, ry + rh - oy];

    for (var i = 0; i < 4; i++) {
      if (Math.abs(p[i]) < 1e-9) {
        if (q[i] < 0) return null; // parallel and outside
      } else {
        var t = q[i] / p[i];
        if (p[i] < 0) {
          if (t > t1) return null;
          if (t > t0) t0 = t;
        } else {
          if (t < t0) return null;
          if (t < t1) t1 = t;
        }
      }
    }
    if (t0 > t1) return null;
    return {
      x1: ox + dx * t0,
      y1: oy + dy * t0,
      x2: ox + dx * t1,
      y2: oy + dy * t1
    };
  }

  /** Draw a dashed line with a Graphics object (lineStyle must be set). */
  function dashedLine(g, x1, y1, x2, y2, dash, gap) {
    var dx = x2 - x1;
    var dy = y2 - y1;
    var len = Math.hypot(dx, dy);
    if (len < 1) return;
    var ux = dx / len;
    var uy = dy / len;
    var d = 0;
    while (d < len) {
      var e = Math.min(d + dash, len);
      g.lineBetween(x1 + ux * d, y1 + uy * d, x1 + ux * e, y1 + uy * e);
      d = e + gap;
    }
  }

  function hex(n) {
    return '#' + n.toString(16).padStart(6, '0');
  }

  /* ==========================================================================
   * 3. SCENE
   * ========================================================================== */

  function GameScene() {
    Phaser.Scene.call(this, { key: 'Game' });
  }

  GameScene.prototype = Object.create(Phaser.Scene.prototype);
  GameScene.prototype.constructor = GameScene;

  /* ==========================================================================
   * 4. RUN STATE
   * ========================================================================== */

  GameScene.prototype.showMenu = function () {
    this.mode = 'menu';
    this.menuLayer.setVisible(true).setAlpha(1);
    this.playButton.container.setVisible(true);
    this.playButton.zone.setVisible(true);
    this.playButton.paint(false, false);
    this.playButton.zone.input.enabled = true;

    this.againButton.container.setVisible(false);
    this.againButton.zone.input.enabled = false;
    this.overLayer.setVisible(false).setAlpha(0);

    this.menuBestText.setText('BEST  ' + this.best);
    this.hintDesktop.setVisible(!this.isTouch);
    this.hintTouch.setVisible(this.isTouch);
    this.dashBtnLabel.setVisible(false);
    this.setHudVisible(false);
  };

  GameScene.prototype.startGame = function () {
    this.resetRun();
    this.mode = 'play';

    // Fade overlays out fast — the game is already running underneath.
    this.tweens.add({
      targets: this.menuLayer,
      alpha: 0,
      duration: 160,
      onComplete: function () {
        this.menuLayer.setVisible(false);
      }.bind(this)
    });
    this.playButton.container.setVisible(false);
    this.playButton.zone.setVisible(false);
    this.playButton.zone.input.enabled = false;

    this.overLayer.setVisible(false).setAlpha(0);
    this.againButton.container.setVisible(false);
    this.againButton.zone.input.enabled = false;

    this.setHudVisible(true);
    this.dashBtnLabel.setVisible(this.isTouch);

    // A little entrance pop.
    this.player.setScale(0.4);
    this.tweens.add({
      targets: this.player,
      scale: 1,
      duration: 220,
      ease: 'Back.easeOut'
    });

    this.cameras.main.flash(140, 20, 70, 90);
  };

  /** Wipe every per-run value. Best score is deliberately preserved. */
  GameScene.prototype.resetRun = function () {
    this.score = 0;
    this.newBest = false;
    this.combo = 0;
    this.comboTimer = 0;
    this.multiplier = 1;
    this.fever = false;

    this.lasers.length = 0;
    this.orbs.length = 0;
    this.spawnTimer = 1.15;
    this.orbTimer = 0.85;

    this.dashCd = 0;
    this.dashT = 0;
    this.invulnMs = 420; // small spawn grace so nothing is instantly unfair
    this.borderFlash = 0;

    this.vx = 0;
    this.vy = 0;
    this.facing = -Math.PI / 2;
    this.pointer.active = false;
    this.movePointerId = -1;
    this.dashPointerId = -1;

    this.player.setPosition(ARENA.cx, ARENA.cy);
    this.player.setVisible(true).setAlpha(1).setScale(1);
    this.playerGlow.setAlpha(1).setScale(1.15);
    this.playerCore.setStrokeStyle(3, 0x6ff9ff, 1);

    this.trailCool.killAll();
    this.trailHot.killAll();
    this.pickBurst.killAll();
    this.sparkBurst.killAll();
    this.deathBurst.killAll();
    this.dust.killAll();

    for (var i = 0; i < this.popups.length; i++) {
      this.tweens.killTweensOf(this.popups[i]);
      this.popups[i].setVisible(false).setAlpha(0);
    }

    this.cameras.main.resetFX();
    this.scoreText.setText('0');
    this.bestText.setText('BEST ' + this.best);
    this.comboText.setVisible(false);
    this.borderFlash = 0;
  };

  GameScene.prototype.setHudVisible = function (visible) {
    for (var i = 0; i < this.hudItems.length; i++) {
      this.hudItems[i].setVisible(visible);
    }
    if (!visible) this.dashBtnLabel.setVisible(false);
    if (!visible) this.gHud.clear();
  };

  GameScene.prototype.die = function () {
    if (this.mode !== 'play') return;
    this.mode = 'over';
    this.pointer.active = false;

    var px = this.player.x;
    var py = this.player.y;

    this.deathBurst.explode(64, px, py);
    this.ringPulse(px, py, COL.ice, 10, 8, 520);
    this.ringPulse(px, py, COL.magenta, 6, 13, 700);
    this.player.setVisible(false);

    this.cameras.main.shake(340, 0.016);
    this.cameras.main.flash(220, 90, 12, 40);

    // Best score.
    if (this.score > this.best) {
      this.best = this.score;
      this.newBest = true;
      saveBest(this.best);
    }

    // Overlay appears immediately (a 180 ms fade reads as instant).
    this.overScore.setText(String(this.score));
    this.overBest.setText('BEST ' + this.best);
    this.overNewBest.setVisible(this.newBest);

    this.overLayer.setVisible(true).setAlpha(0);
    this.againButton.container.setVisible(true);
    this.againButton.zone.input.enabled = true;
    this.againButton.container.setAlpha(0);

    this.tweens.add({
      targets: this.overLayer,
      alpha: 1,
      duration: 180
    });
    this.tweens.add({
      targets: this.againButton.container,
      alpha: 1,
      duration: 220,
      delay: 60
    });

    this.dashBtnLabel.setVisible(false);
  };


  /* ----------------------------------------------------------------------
   * Publish this file's names on the shared namespace so the files loaded
   * after it can use them.
   * -------------------------------------------------------------------- */
  LDD.W = W;
  LDD.H = H;
  LDD.ARENA = ARENA;
  LDD.PLAYER_R = PLAYER_R;
  LDD.HIT_R = HIT_R;
  LDD.MAX_SPEED = MAX_SPEED;
  LDD.ACCEL = ACCEL;
  LDD.STOP_DAMP = STOP_DAMP;
  LDD.DASH_TIME = DASH_TIME;
  LDD.DASH_SPEED_START = DASH_SPEED_START;
  LDD.DASH_SPEED_END = DASH_SPEED_END;
  LDD.DASH_CD = DASH_CD;
  LDD.DASH_IFRAME_EXTRA = DASH_IFRAME_EXTRA;
  LDD.BEAM_HALF = BEAM_HALF;
  LDD.COMBO_WINDOW = COMBO_WINDOW;
  LDD.FEVER_COMBO = FEVER_COMBO;
  LDD.BEST_KEY = BEST_KEY;
  LDD.COL = COL;
  LDD.FONT = FONT;
  LDD.MONO = MONO;
  LDD.loadBest = loadBest;
  LDD.saveBest = saveBest;
  LDD.clamp = clamp;
  LDD.distToSegment = distToSegment;
  LDD.clipLineToRect = clipLineToRect;
  LDD.dashedLine = dashedLine;
  LDD.hex = hex;
  LDD.GameScene = GameScene;
})(window.LDD);
