/* ============================================================================
 *  LASER DODGE & DASH
 *  A neon arena dodger built with Phaser 3 (loaded from a CDN).
 *  Everything is drawn with Phaser Graphics, tweens and particles, and every
 *  sound is generated with WebAudio: no image or audio files at all.
 *
 *  THIS FILE (load it first)
 *    1. Tunables & colour palette
 *    2. Safe storage + small math helpers
 *    3. GameScene: the class shell
 *    4. Run state (start / reset / menu)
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

  var W = 860;
  var H = 860;

  var ARENA = { x: 26, y: 26, w: W - 52, h: H - 52 };
  ARENA.right = ARENA.x + ARENA.w;
  ARENA.bottom = ARENA.y + ARENA.h;
  ARENA.cx = ARENA.x + ARENA.w / 2;
  ARENA.cy = ARENA.y + ARENA.h / 2;

  var PLAYER_R = 13;
  var HIT_R = 9.5;
  var MAX_SPEED = 360;
  var ACCEL = 3400;
  var STOP_DAMP = 13;

  var DASH_TIME = 0.17;
  var DASH_SPEED_START = 1320;
  var DASH_SPEED_END = 560;
  var DASH_CD = 1.25;
  var DASH_IFRAME_EXTRA = 0.12;

  var BEAM_HALF = 8.5;
  var COMBO_WINDOW = 2400;
  var FEVER_COMBO = 5;
  var BEST_KEY = 'laserdash.best.v1';

  var NEAR_MARGIN = 30;      // extra distance that counts as a close call
  var NEAR_CD = 0.45;        // seconds between close-call rewards
  var NEAR_POINTS = 25;      // base bonus, times the combo multiplier
  var WAVE_TIME = 30;        // seconds per wave
  var GOLD_CHANCE = 0.16;    // chance a spawned orb is golden
  var GOLD_MULT = 5;
  var COIN_DIV = 45;         // score needed for one coin at the end of a run
  var MISSION_MAX = 6;       // never queue more than this in one run

  var COL = {
    cyan: 0x2ff3ff,
    ice: 0xbdfbff,
    magenta: 0xff3d9a,
    laser: 0xff2d55,
    laserSoft: 0xff8aa6,
    orb: 0x9dff6b,
    gold: 0xffd257,
    goldSoft: 0xfff3c4,
    coin: 0xffc94d,
    ink: 0x04060f,
    panel: 0x071320
  };

  var FONT = 'Arial, "Helvetica Neue", Helvetica, sans-serif';
  var MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, "Courier New", monospace';

  /* ==========================================================================
   * 2. STORAGE + MATH
   * ========================================================================== */

  function safeGet(key, dflt) {
    try {
      var v = window.localStorage.getItem(key);
      return v === null || typeof v === 'undefined' ? dflt : v;
    } catch (e) {
      return dflt;
    }
  }

  function safeSet(key, value) {
    try {
      window.localStorage.setItem(key, String(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  function readNum(key, dflt) {
    var v = parseInt(safeGet(key, ''), 10);
    return isFinite(v) ? v : dflt;
  }

  function readJSON(key, dflt) {
    var raw = safeGet(key, null);
    if (!raw) return dflt;
    try {
      var v = JSON.parse(raw);
      return v === null || typeof v === 'undefined' ? dflt : v;
    } catch (e) {
      return dflt;
    }
  }

  function loadBest() {
    var v = readNum(BEST_KEY, 0);
    return v > 0 ? v : 0;
  }

  function saveBest(v) {
    safeSet(BEST_KEY, v);
  }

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

  /** Liang-Barsky: clip an infinite line to a rect. */
  function clipLineToRect(ox, oy, dx, dy, rx, ry, rw, rh) {
    var t0 = -1e9;
    var t1 = 1e9;
    var p = [-dx, dx, -dy, dy];
    var q = [ox - rx, rx + rw - ox, oy - ry, ry + rh - oy];

    for (var i = 0; i < 4; i++) {
      if (Math.abs(p[i]) < 1e-9) {
        if (q[i] < 0) return null;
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
    this.setMenuButtons(true);
    this.skinsLayer.setVisible(false);

    this.againButton.container.setVisible(false);
    this.againButton.zone.input.enabled = false;
    this.menuButton.container.setVisible(false);
    this.menuButton.zone.input.enabled = false;
    this.overLayer.setVisible(false).setAlpha(0);

    this.refreshMenu();
    this.hintDesktop.setVisible(!this.isTouch);
    this.hintTouch.setVisible(this.isTouch);
    this.dashBtnLabel.setVisible(false);
    this.setHudVisible(false);
    this.gTop.clear();
    this.drawMuteButton();
  };

  GameScene.prototype.startGame = function (daily) {
    LDD.audio.unlock();
    this.resetRun(!!daily);
    this.mode = 'play';

    this.tweens.add({
      targets: this.menuLayer,
      alpha: 0,
      duration: 160,
      onComplete: function () {
        this.menuLayer.setVisible(false);
      }.bind(this)
    });
    this.setMenuButtons(false);
    this.skinsLayer.setVisible(false);

    this.overLayer.setVisible(false).setAlpha(0);
    this.againButton.container.setVisible(false);
    this.againButton.zone.input.enabled = false;
    this.menuButton.container.setVisible(false);
    this.menuButton.zone.input.enabled = false;

    this.setHudVisible(true);
    this.dashBtnLabel.setVisible(this.isTouch);

    this.player.setScale(0.4);
    this.tweens.add({
      targets: this.player,
      scale: 1,
      duration: 220,
      ease: 'Back.easeOut'
    });

    this.cameras.main.flash(140, 20, 70, 90);
  };

  /** Wipe every per-run value. Best scores and coins are preserved. */
  GameScene.prototype.resetRun = function (daily) {
    this.daily = !!daily;
    this.rng = this.daily ? LDD.seedRng(LDD.dayNumber()) : null;
    // A separate stream for laser decisions keeps the daily pattern stable
    // even though orb placement also draws random numbers.
    this.lrng = this.daily ? LDD.seedRng(LDD.dayNumber() * 31 + 7) : null;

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
    this.invulnMs = 420;
    this.borderFlash = 0;

    this.vx = 0;
    this.vy = 0;
    this.facing = -Math.PI / 2;
    this.pointer.active = false;
    this.movePointerId = -1;
    this.dashPointerId = -1;

    this.runTime = 0;
    this.wave = 1;
    this.waveTimer = WAVE_TIME;
    this.waveBannerT = 0;
    this.nearCd = 0;
    this.coinsRun = 0;
    this.missionDone = 0;
    this.goldCount = 0;

    this.mission = LDD.makeMission(this.daily ? this.dailyBest : this.best, this.lastMission);
    this.lastMission = this.mission.type;

    this.player.setPosition(ARENA.cx, ARENA.cy);
    this.player.setVisible(true).setAlpha(1).setScale(1);
    this.playerGlow.setAlpha(1).setScale(1.15);
    this.applySkin();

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
    this.coinsText.setText('0');
    this.comboText.setVisible(false);
    this.waveBanner.setVisible(false).setAlpha(0);
    this.modeTag.setVisible(this.daily);
    this.updateMissionText();
    this.borderFlash = 0;
  };

  GameScene.prototype.setHudVisible = function (visible) {
    for (var i = 0; i < this.hudItems.length; i++) {
      this.hudItems[i].setVisible(visible);
    }
    if (!visible) {
      this.dashBtnLabel.setVisible(false);
      this.modeTag.setVisible(false);
      this.gHud.clear();
    } else {
      this.modeTag.setVisible(this.daily);
    }
  };

  /* ----------------------------------------------------------------------
   * Publish this file's names on the shared namespace.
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
  LDD.NEAR_MARGIN = NEAR_MARGIN;
  LDD.NEAR_CD = NEAR_CD;
  LDD.NEAR_POINTS = NEAR_POINTS;
  LDD.WAVE_TIME = WAVE_TIME;
  LDD.GOLD_CHANCE = GOLD_CHANCE;
  LDD.GOLD_MULT = GOLD_MULT;
  LDD.COIN_DIV = COIN_DIV;
  LDD.MISSION_MAX = MISSION_MAX;
  LDD.COL = COL;
  LDD.FONT = FONT;
  LDD.MONO = MONO;
  LDD.loadBest = loadBest;
  LDD.saveBest = saveBest;
  LDD.safeGet = safeGet;
  LDD.safeSet = safeSet;
  LDD.readNum = readNum;
  LDD.readJSON = readJSON;
  LDD.clamp = clamp;
  LDD.distToSegment = distToSegment;
  LDD.clipLineToRect = clipLineToRect;
  LDD.dashedLine = dashedLine;
  LDD.hex = hex;
  LDD.GameScene = GameScene;
})(window.LDD);
