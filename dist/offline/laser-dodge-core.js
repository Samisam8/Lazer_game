/* ============================================================================
 *  LASER DODGE & DASH — core
 *  Tunables, palette, small helpers, the GameScene shell and run lifecycle.
 *  The play field is a full-screen portrait SPACE HIGHWAY: the logical width
 *  is fixed at 390 and the logical height follows the real window ratio, so
 *  Scale.FIT fills a phone screen edge to edge with no bars.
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
   * 0. ASSET URLS
   * The offline build adds laser-dodge-offline-assets.js before this file.
   * It fills window.LDD_OFFLINE_ASSETS with data URIs so images load on
   * file:// without XHR. On the live site that map is absent and every path
   * is used exactly as before. A missing offline entry is reported, not hidden.
   * ========================================================================== */

  LDD.OFFLINE_MISSING = [];
  LDD.asset = function (src) {
    var map = window.LDD_OFFLINE_ASSETS;
    if (!map) return src;
    if (typeof map[src] === 'string' && map[src]) return map[src];
    if (LDD.OFFLINE_MISSING.indexOf(src) === -1) {
      LDD.OFFLINE_MISSING.push(src);
      console.error('[LDD] Offline build: asset missing from laser-dodge-offline-assets.js: ' + src);
    }
    return src;
  };
  // Offline build: an atlas JSON is stored as a base64 data URI in the asset
  // map. Decode it straight to an object so the atlas loader never needs XHR.
  LDD.offlineJson = function (src) {
    var map = window.LDD_OFFLINE_ASSETS;
    var uri = map && map[src];
    if (typeof uri !== 'string' || uri.indexOf('data:') !== 0) return null;
    var comma = uri.indexOf(',');
    if (comma < 0) return null;
    try {
      var bin = atob(uri.slice(comma + 1));
      var bytes = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      var text = (typeof TextDecoder !== 'undefined') ? new TextDecoder('utf-8').decode(bytes) : bin;
      return JSON.parse(text);
    } catch (e) { return null; }
  };

  /* ==========================================================================
   * 1. TUNABLES
   * ========================================================================== */

  var W = 390;
  var BASE_H = 660;
  var MIN_H = 640;
  var MAX_H = 900;

  var ROAD = { x: 22, w: 346 };
  ROAD.right = ROAD.x + ROAD.w;
  ROAD.lanes = 4;
  var PLAY_TOP = 92;

  var HIT_R = 9.5;
  var SHIP_W = 34;

  var MAX_SPEED = 430;
  var ACCEL = 3000;
  var DAMP = 12;

  var DASH_TIME = 0.16;
  var DASH_SPEED = 980;
  var DASH_CD = 1.3;

  var SHIELD_MAX = 100;
  var HIT_DMG = 34;
  var INVULN = 1.5;

  var FIRE_CD = 0.27;
  var BULLET_SPD = 780;
  var BULLET_R = 3.4;

  var COMBO_WINDOW = 2600;
  var COMBO_STEP = 4;
  var COMBO_MAX = 8;

  var BEST_KEY = 'laserdash.best.v1';
  var NEAR_MARGIN = 28;
  var NEAR_CD = 0.4;
  var NEAR_POINTS = 25;
  var WAVE_TIME = 30;
  var GOLD_CHANCE = 0.16;
  var GOLD_MULT = 5;
  var COIN_DIV = 60;
  var MISSION_MAX = 6;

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
    panel: 0x071320,
    steel: 0x9fb8c8,
    violet: 0xb47bff,
    orange: 0xff9a3c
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

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function hex(n) {
    return '#' + n.toString(16).padStart(6, '0');
  }

  function laneX(i) {
    return ROAD.x + ROAD.w * ((i + 0.5) / ROAD.lanes);
  }

  function distToSegment(px, py, ax, ay, bx, by) {
    var abx = bx - ax;
    var aby = by - ay;
    var len2 = abx * abx + aby * aby;
    var t = len2 > 0 ? ((px - ax) * abx + (py - ay) * aby) / len2 : 0;
    t = clamp(t, 0, 1);
    return Math.hypot(px - (ax + abx * t), py - (ay + aby * t));
  }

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

  function computeH() {
    var w = window.innerWidth || W;
    var h = window.innerHeight || 844;
    if (!(w > 0) || !(h > 0)) return 844;
    // Wide browser window: keep the phone shape (412 x 915) and let the
    // page picture fill the sides. Phones keep the real window ratio.
    if (w >= 900 && w > h) return Math.round(W * 915 / 412);
    return Math.round(clamp(W * (h / w), MIN_H, MAX_H));
  }

  /** Screen shake, unless the player turned it off. */
  function shake(scene, dur, mag) {
    if (safeGet('laserdash.shake.v1', '1') === '0') return;
    scene.cameras.main.shake(dur, mag);
  }

  function shakeOn() {
    return safeGet('laserdash.shake.v1', '1') !== '0';
  }

  function loadBest() {
    var v = readNum(BEST_KEY, 0);
    return v > 0 ? v : 0;
  }

  function saveBest(v) {
    safeSet(BEST_KEY, v);
  }

  /* ==========================================================================
   * 3. SCENE
   * ========================================================================== */

  function GameScene() {
    Phaser.Scene.call(this, { key: 'Game' });
  }

  GameScene.prototype = Object.create(Phaser.Scene.prototype);
  GameScene.prototype.constructor = GameScene;

  /** All layout that depends on the real window height. */
  GameScene.prototype.layout = function () {
    this.H = computeH();
    this.uiOff = Math.max(0, (this.H - BASE_H) / 2);
    if (typeof this.placeShip === 'function') this.placeShip();
    if (typeof this.placeHud === 'function') this.placeHud();
    if (typeof this.placeMenu === 'function') this.placeMenu();
    if (typeof this.placeSkins === 'function') this.placeSkins();
    if (typeof this.drawTop === 'function') this.drawTop();
    if (this.road && this.road.resize) this.road.resize(this.H);
  };

  GameScene.prototype.showMenu = function () {
    this.mode = 'menu';
    this.skinsOpen = false;
    this.showroomOpen = false;
    this.paused = false;

    if (this.menuLayer) this.menuLayer.setVisible(true).setAlpha(1);
    if (this.skinsLayer) this.skinsLayer.setVisible(false);
    if (this.showroomLayer) this.showroomLayer.setVisible(false);
    if (this.overLayer) this.overLayer.setVisible(false).setAlpha(0);
    if (this.pauseLayer) this.pauseLayer.setVisible(false);

    this.setButtons(true);
    this.setGroup('over', false);
    if (typeof this.hideSkins === 'function') this.hideSkins();
    this.refreshMenu();
    this.clearEntities();
    this.setHudVisible(false);
    this.resetShipPos();
    if (this.ship) this.ship.setVisible(false);
    this.drawTop();
  };

  GameScene.prototype.startGame = function (daily, level, weekly) {
    LDD.audio.unlock();
    this.resetRun(!!daily, level, weekly);
    this.mode = 'play';
    this.paused = false;

    if (this.menuLayer) this.menuLayer.setVisible(false);
    if (this.overLayer) this.overLayer.setVisible(false).setAlpha(0);
    if (this.skinsLayer) this.skinsLayer.setVisible(false);
    if (this.showroomLayer) this.showroomLayer.setVisible(false);
    if (this.pauseLayer) this.pauseLayer.setVisible(false);

    this.skinsOpen = false;
    this.setButtons(false);
    this.setGroup('over', false);
    this.setHudVisible(true);
    this.applySkin();
    this.resetShipPos();
    this.ship.setVisible(true).setAlpha(1).setScale(0.4).setDepth(8);

    this.tweens.add({
      targets: this.ship,
      scale: 1,
      duration: 220,
      ease: 'Back.easeOut'
    });

    this.cameras.main.flash(150, 16, 60, 90);
    this.showTutorial();
    this.drawTop();
  };

  GameScene.prototype.resetShipPos = function () {
    if (!this.ship) return;
    this.vx = 0;
    this.vy = 0;
    this.bank = 0;
    this.ship.x = W / 2;
    this.ship.y = this.H - 165;
    this.ship.setRotation(0);
    this.pointer.active = false;
    this.movePointerId = -1;
    if (this.cancelDrag) this.cancelDrag();
  };

  /** Wipe every per-run value. Profile, coins and upgrades are preserved. */
  GameScene.prototype.resetRun = function (daily, level, weekly) {
    this.campaign = !!(level && level > 0);
    this.levelNum = this.campaign ? level : 0;
    this.levelDef = this.campaign ? LDD.LEVELS[level - 1] : null;
    this.weekly = !this.campaign && (!!weekly || !!this._weeklyPending) && !!LDD.weekly;
    this._weeklyPending = false;
    this.weeklyInfo = this.weekly ? LDD.weekly.current() : null;
    this.daily = !this.campaign && !this.weekly && !!daily;
    this.introT = 0;
    this.timeLeft = 0;
    this.timeMax = 1;
    this.hitsLeft = 0;
    this.killTarget = 0;
    this.levelDone = false;
    this.bossQueued = false;
    this.bossCleared = false;
    this.lastTick = 0;
    this.campLaserT = 1.4;
    this.campSpawnT = 0.8;
    this.levelReward = 0;
    this.levelStars = 0;
    this.levelFirst = false;
    this.rng = this.weekly ? LDD.seedRng(this.weeklyInfo.seed)
      : (this.daily ? LDD.seedRng(LDD.dayNumber()) : null);
    this.lrng = this.weekly ? LDD.seedRng(this.weeklyInfo.seed * 31 + 7)
      : (this.daily ? LDD.seedRng(LDD.dayNumber() * 31 + 7) : null);

    this.score = 0;
    this.newBest = false;
    this.combo = 0;
    this.comboTimer = 0;
    this.multiplier = 1;
    this.kills = 0;
    this.streak = 0;
    this.completedWaves = 0;

    this.lasers.length = 0;
    this.orbs.length = 0;
    this.shots.length = 0;
    this.enemies.length = 0;
    this.foeShots.length = 0;
    this.powers.length = 0;
    this.boss = null;
    this.bossQueued = false;
    this.power = { triple: 0, shield: 0, magnet: 0, slow: 0 };

    this.spawnTimer = 1.2;
    this.orbTimer = 0.9;
    this.laserTimer = 5.5;
    // weekly variant: start wave and a small seeded rule tweak (weekly only)
    if (this.weekly && this.weeklyInfo) {
      var wk = this.weeklyInfo;
      this.wave = wk.wave || 1;
      if (wk.mod === 'swarm') this.spawnTimer *= 0.85;
      else if (wk.mod === 'laser') this.laserTimer *= 0.8;
      else if (wk.mod === 'orb') this.orbTimer *= 0.75;
    }

    this.dashCd = 0;
    this.dashT = 0;
    this.invulnMs = 600;
    this.shield = LDD.shieldMax();
    this.shieldMax = LDD.shieldMax();
    this.borderFlash = 0;
    this.fireCd = 0;

    this.runTime = 0;
    this.wave = (this.weekly && this.weeklyInfo && this.weeklyInfo.wave) || 1;
    this.waveTimer = WAVE_TIME;
    this.waveBannerT = 0;
    this.pausedSpawn = 0;
    this.nearCd = 0;
    this.coinsRun = 0;
    this.missionDone = 0;
    this.goldCount = 0;
    this.slowScale = 1;
    this.hitSlowT = 0;
    this.webT = 0;

    var mBest = this.weekly ? (this.weeklyBest || 0) : (this.daily ? this.dailyBest : this.best);
    this.mission = LDD.makeMission(mBest, this.lastMission);
    this.lastMission = this.mission.type;
    this._missionLabel = '';

    this.resetShipPos();
    if (this.weekly) this.newWeeklyBest = false;

    if (this.trail) this.trail.killAll();
    if (this.boom) this.boom.killAll();
    if (this.sparkBurst) this.sparkBurst.killAll();
    if (this.deathBurst) this.deathBurst.killAll();
    if (this.rocketBurst) this.rocketBurst.killAll();

    if (this.popups) {
      for (var i = 0; i < this.popups.length; i++) {
        this.tweens.killTweensOf(this.popups[i]);
        this.popups[i].setVisible(false).setAlpha(0);
      }
    }

    this.cameras.main.resetFX();
    if (this.scoreText) this.scoreText.setText('0');
    if (this.coinsText) this.coinsText.setText('COINS 0');
    if (this.comboText) this.comboText.setVisible(false);
    if (this.waveBanner) this.waveBanner.setVisible(false).setAlpha(0);
    if (this.modeTag) {
      this.modeTag.setVisible(this.daily || this.weekly);
      this.modeTag.setText(this.weekly ? 'WEEKLY' : 'DAILY');
    }
    if (this.gBoss) this.gBoss.clear();
    if (this.bossText) this.bossText.setVisible(false);
    this.updateMissionText();

    if (this.campaign) {
      var d = this.levelDef;
      this.mission = null;
      this.wave = 1;
      this.waveTimer = 999;
      this.timeLeft = d.time;
      this.timeMax = d.time;
      this.hitsLeft = d.lives;
      this.killTarget = d.kills;
      this.introT = 2.0;
      this.shieldMax = LDD.shieldMax();
      this.shield = this.shieldMax;
      this.spawnTimer = 1e9;
      this.laserTimer = 1e9;
      this.orbTimer = 1.2;
      this.modeTag.setVisible(false);
      this.missionText.setVisible(false);
    }
  };

  GameScene.prototype.setHudVisible = function (visible) {
    this.hudOn = visible;
    var list = this.hudItems || [];
    for (var i = 0; i < list.length; i++) list[i].setVisible(visible);
    if (this.modeTag) this.modeTag.setVisible(visible && (this.daily || this.weekly));
    if (this.powerChips) {
      for (var k = 0; k < this.powerChips.length; k++) this.powerChips[k].text.setVisible(false);
    }
    if (!visible) {
      if (this.gHud) this.gHud.clear();
      if (this.gPowers) this.gPowers.clear();
      if (this.gBoss) this.gBoss.clear();
      if (this.gHealth) this.gHealth.clear();
      if (this.gBottom) this.gBottom.clear();
      if (this.bossText) this.bossText.setVisible(false);
    }
  };

  /* ---------------------------------------------------------- publish ------ */

  LDD.W = W;
  LDD.BASE_H = BASE_H;
  LDD.ROAD = ROAD;
  LDD.PLAY_TOP = PLAY_TOP;
  LDD.HIT_R = HIT_R;
  LDD.SHIP_W = SHIP_W;
  LDD.MAX_SPEED = MAX_SPEED;
  LDD.ACCEL = ACCEL;
  LDD.DAMP = DAMP;
  LDD.DASH_TIME = DASH_TIME;
  LDD.DASH_SPEED = DASH_SPEED;
  LDD.DASH_CD = DASH_CD;
  LDD.SHIELD_MAX = SHIELD_MAX;
  LDD.HIT_DMG = HIT_DMG;
  LDD.INVULN = INVULN;
  LDD.FIRE_CD = FIRE_CD;
  LDD.BULLET_SPD = BULLET_SPD;
  LDD.BULLET_R = BULLET_R;
  LDD.COMBO_WINDOW = COMBO_WINDOW;
  LDD.COMBO_STEP = COMBO_STEP;
  LDD.COMBO_MAX = COMBO_MAX;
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
  LDD.shake = shake;
  LDD.shakeOn = shakeOn;
  LDD.loadBest = loadBest;
  LDD.saveBest = saveBest;
  LDD.safeGet = safeGet;
  LDD.safeSet = safeSet;
  LDD.readNum = readNum;
  LDD.readJSON = readJSON;
  LDD.clamp = clamp;
  LDD.hex = hex;
  LDD.laneX = laneX;
  LDD.distToSegment = distToSegment;
  LDD.dashedLine = dashedLine;
  LDD.computeH = computeH;
  LDD.GameScene = GameScene;
})(window.LDD);
