/* ============================================================================
 *  LASER DODGE & DASH — CRAZY NIGHTS
 *  Every fifth campaign level (5, 10, 15 ... 110) is a crazy night. The mode
 *  comes from the level number alone (fixed seed), so every player meets the
 *  same night and it can be learned and tested:
 *    DOUBLE SPEED  enemy speed and enemy shots x1.8, shorter timer
 *    INFERNO       part of the enemies glow and shoot extra fire shots
 *    NO DASH       dash and bomb are offline
 *  Reward: score and coins x1.5. A CRAZY badge shows in the HUD and on the
 *  result card. Normal levels, weekly and the campaign RNG stay untouched.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var FONT = LDD.FONT || 'Orbitron, Arial, sans-serif';
  var MONO = LDD.MONO || 'monospace';
  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  var SPEED_MUL = 1.8;        // enemy speed and shot speed in DOUBLE SPEED
  var TIME_MUL = 0.75;        // timer in DOUBLE SPEED (normal levels)
  var BOSS_TIME_MUL = 1;      // boss levels keep their normal timer (boss balance stays the same)
  var BONUS = 1.5;            // score and coin multiplier on a crazy night
  var FIRE_CHANCE = 0.5;      // part of the enemies carry fire in INFERNO
  var FIRE_EVERY = [1.5, 2.2];

  var MODES = ['speed', 'inferno', 'nodash'];
  var NAMES = { speed: 'DOUBLE SPEED', inferno: 'INFERNO', nodash: 'NO DASH' };
  var LINES = {
    speed: 'FAST ENEMIES \u00B7 FAST SHOTS \u00B7 SHORT TIMER',
    inferno: 'FIRE ENEMIES \u00B7 FLAMING SHOTS',
    nodash: 'DASH AND BOMB OFFLINE'
  };
  var FIRE_COL = 0xff7a1e;

  /* ------------------------------------------------------------- pattern --- */

  function isCrazy(n) {
    return n > 0 && n % 5 === 0;
  }

  // k = night number (1 for level 5, 2 for level 10 ...). The step of +k/4
  // mixes the mod-3 cycle so the four test levels 5/10/55/110 give three
  // different modes while the order stays easy to learn.
  function modeFor(n) {
    var k = Math.floor(n / 5);
    var i = (k + Math.floor(k / 4)) % 3;
    return MODES[i];
  }

  function infoFor(n) {
    if (!isCrazy(n)) return null;
    var mode = modeFor(n);
    return {
      level: n,
      seed: n * 7919 + 101,
      mode: mode,
      name: NAMES[mode],
      line: LINES[mode],
      bonus: BONUS,
      speedMul: mode === 'speed' ? SPEED_MUL : 1,
      timeMul: mode === 'speed' ? TIME_MUL : 1
    };
  }

  LDD.crazy = {
    isCrazy: isCrazy,
    modeFor: modeFor,
    info: infoFor,
    MODES: MODES,
    BONUS: BONUS,
    SPEED_MUL: SPEED_MUL,
    TIME_MUL: TIME_MUL,
    BOSS_TIME_MUL: BOSS_TIME_MUL,
    active: function () {
      var g = window.__lddGame;
      var sc = g && g.scene && g.scene.scenes && g.scene.scenes[0];
      return !!(sc && sc.crazy && sc.crazyInfo);
    }
  };

  /* --------------------------------------------------------------- state --- */

  var baseResetRun = GameScene.prototype.resetRun;
  GameScene.prototype.resetRun = function (daily, level, weekly) {
    baseResetRun.apply(this, arguments);
    this.crazy = false;
    this.crazyInfo = null;
    this.crng = null;
    this._crazyBossPre = null;
    this._crazyKeepPanel = false;
    this.crazyBonus = 0;
    if (this._crazyPanel) this._crazyPanel.layer.setVisible(false);
    if (this.campaign && this.levelDef && isCrazy(this.levelNum)) {
      var info = infoFor(this.levelNum);
      this.crazy = true;
      this.crazyInfo = info;
      this.crng = LDD.seedRng(info.seed);
      if (info.mode === 'speed') {
        var mul = this.levelDef.boss ? BOSS_TIME_MUL : TIME_MUL;
        this.timeMax = Math.max(8, Math.round(this.levelDef.time * mul));
        this.timeLeft = this.timeMax;
      }
    }
  };

  /* --------------------------------------------------------- enemy speed --- */

  var baseSpawnLevelEnemy = GameScene.prototype.spawnLevelEnemy;
  GameScene.prototype.spawnLevelEnemy = function () {
    var e = baseSpawnLevelEnemy.apply(this, arguments);
    if (!e || !this.crazy || !this.crazyInfo) return e;
    if (this.crazyInfo.mode === 'speed') {
      e.speed = Math.min(360, (e.speed || 40) * SPEED_MUL);
    } else if (this.crazyInfo.mode === 'inferno') {
      // deterministic per spawn: the same enemies glow on every run
      e.fiery = this.crng() < FIRE_CHANCE;
      e.fireT = 0.7 + this.crng() * 0.9;
    }
    return e;
  };

  // Every enemy shot passes through this pass once: DOUBLE SPEED makes the
  // shots fly faster, INFERNO turns every shot into a flame. (Shots are
  // telegraphed first and added later, so the tag is set when the shot exists.)
  GameScene.prototype.crazyTagShots = function () {
    if (!this.foeShots || !this.crazy || !this.crazyInfo) return;
    var mode = this.crazyInfo.mode;
    if (mode !== 'speed' && mode !== 'inferno') return;
    for (var i = 0; i < this.foeShots.length; i++) {
      var b = this.foeShots[i];
      if (!b || b._crz) continue;
      b._crz = 1;
      if (mode === 'speed') {
        b.vx *= SPEED_MUL;
        b.vy *= SPEED_MUL;
      } else {
        b.col = FIRE_COL;
      }
    }
  };

  /* ------------------------------------------------------------- INFERNO --- */

  var baseUpdateEnemies = GameScene.prototype.updateEnemies;
  GameScene.prototype.updateEnemies = function (dt) {
    baseUpdateEnemies.apply(this, arguments);
    this.crazyTagShots();
    if (!this.crazy || !this.crazyInfo) return;
    if (this.crazyInfo.mode !== 'inferno' || this.mode !== 'play' || !this.crng) return;
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (!e || !e.fiery || e.y < 0) continue;
      e.fireT -= dt;
      if (e.fireT <= 0) {
        e.fireT = FIRE_EVERY[0] + this.crng() * (FIRE_EVERY[1] - FIRE_EVERY[0]);
        if (this.foeShots.length < 40) {
          this.foeShoot(e.x, e.y + 14);
        }
      }
    }
  };

  // fire halo and flame core on the fiery enemies
  var baseRenderEnemies = GameScene.prototype.renderEnemies;
  GameScene.prototype.renderEnemies = function () {
    baseRenderEnemies.apply(this, arguments);
    if (!this.crazy || !this.crazyInfo || this.crazyInfo.mode !== 'inferno' || this.mode === 'menu') return;
    if (!this._crazyFx) this._crazyFx = this.add.graphics().setDepth(6);
    var g = this._crazyFx;
    g.clear();
    var t = this.now || 0;
    var i, e;
    for (i = 0; i < this.enemies.length; i++) {
      e = this.enemies[i];
      if (!e || !e.fiery) continue;
      var pulse = 0.6 + 0.4 * Math.sin(t / 110 + (e.phase || 0));
      g.fillStyle(FIRE_COL, 0.16 + 0.12 * pulse);
      g.fillCircle(e.x, e.y, e.r * 1.75 + 3);
      g.lineStyle(1.8, FIRE_COL, 0.65 + 0.3 * pulse);
      g.strokeCircle(e.x, e.y, e.r * 1.2 + 2);
      g.fillStyle(0xffd257, 0.9);
      g.fillCircle(e.x, e.y, Math.max(2, e.r * 0.34));
    }
    if (this.boss && this.boss.hp > 0) {
      var b = this.boss;
      g.lineStyle(2.4, FIRE_COL, 0.35 + 0.3 * Math.sin(t / 95));
      g.strokeCircle(b.x, b.y, 58 + 4 * Math.sin(t / 130));
    }
  };

  /* -------------------------------------------------------------- NO DASH --- */

  GameScene.prototype.crazyBlock = function (msg) {
    var t = this.now || 0;
    if (this._crazyBlockAt && t - this._crazyBlockAt < 900) return;
    this._crazyBlockAt = t;
    this.showPopup(this.ship.x, this.ship.y - 42, msg, COL.laser);
  };

  var baseDash = GameScene.prototype.tryDash;
  GameScene.prototype.tryDash = function () {
    if (this.crazy && this.crazyInfo && this.crazyInfo.mode === 'nodash') {
      if (this.mode === 'play' && this.introT <= 0) this.crazyBlock('NO DASH');
      return false;
    }
    return baseDash.apply(this, arguments);
  };

  var baseBomb = GameScene.prototype.tryBomb;
  GameScene.prototype.tryBomb = function () {
    if (this.crazy && this.crazyInfo && this.crazyInfo.mode === 'nodash') {
      if (this.mode === 'play' && this.introT <= 0) this.crazyBlock('BOMB OFF');
      return false;
    }
    return baseBomb.apply(this, arguments);
  };

  /* -------------------------------------------------------------- reward --- */

  var baseOnKill = GameScene.prototype.onKill;
  GameScene.prototype.onKill = function (e) {
    var s0 = this.score;
    var c0 = this.coinsRun;
    var out = baseOnKill.apply(this, arguments);
    if (this.crazy && this.crazyInfo) {
      var ds = this.score - s0;
      var dc = this.coinsRun - c0;
      if (ds > 0) this.score += Math.round(ds * (BONUS - 1));
      if (dc > 0) this.coinsRun += Math.round(dc * (BONUS - 1));
    }
    return out;
  };

  var baseKillBoss = GameScene.prototype.killBoss;
  GameScene.prototype.killBoss = function () {
    var pre = { s: this.score, c: this.coinsRun };
    var on = !!(this.crazy && this.crazyInfo);
    if (on) this._crazyBossPre = pre;
    var out = baseKillBoss.apply(this, arguments);
    if (on && this._crazyBossPre) {
      // boss died but the level is not over yet: add the bonus now
      var ds = this.score - pre.s;
      var dc = this.coinsRun - pre.c;
      if (ds > 0) this.score += Math.round(ds * (BONUS - 1));
      if (dc > 0) this.coinsRun += Math.round(dc * (BONUS - 1));
      this._crazyBossPre = null;
    }
    return out;
  };

  var baseCampaignWin = GameScene.prototype.campaignWin;
  GameScene.prototype.campaignWin = function () {
    if (this.crazy && this.crazyInfo && this._crazyBossPre) {
      // the boss kill called campaignWin: bonus the boss score before the
      // bonus score is saved as the new best
      var ds = this.score - this._crazyBossPre.s;
      var dc = this.coinsRun - this._crazyBossPre.c;
      if (ds > 0) this.score += Math.round(ds * (BONUS - 1));
      if (dc > 0) this.coinsRun += Math.round(dc * (BONUS - 1));
      this._crazyBossPre = null;
    }
    var out = baseCampaignWin.apply(this, arguments);
    if (this.crazy && this.crazyInfo) {
      // level reward coins get the same bonus
      var total = this.levelReward || 0;
      var extra = Math.round(total * (BONUS - 1));
      if (extra > 0) {
        LDD.addCoins(extra);
        this.levelReward = total + extra;
        this.crazyBonus = extra;
      }
    }
    return out;
  };

  /* --------------------------------------------------------------- intro --- */

  function ensurePanel(sc) {
    if (sc._crazyPanel) return sc._crazyPanel;
    var layer = sc.add.container(0, 0).setDepth(69).setVisible(false);
    var w = 268;
    var h = 88;
    var g = sc.add.graphics();
    g.fillStyle(0x1a0d04, 0.95);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 11);
    g.lineStyle(1.8, 0xffb347, 0.95);
    g.strokeRoundedRect(-w / 2, -h / 2, w, h, 11);
    g.lineStyle(1, 0xffb347, 0.28);
    g.strokeRoundedRect(-w / 2 + 4, -h / 2 + 4, w - 8, h - 8, 8);
    var title = sc.add.text(0, -h / 2 + 13, 'CRAZY NIGHT', {
      fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#ffb347',
      shadow: { offsetX: 0, offsetY: 0, color: '#ff7b00', blur: 14, fill: true }
    }).setOrigin(0.5);
    var mode = sc.add.text(0, -h / 2 + 35, '', {
      fontFamily: MONO, fontSize: '12px', fontStyle: 'bold', color: '#ffd257'
    }).setOrigin(0.5);
    var line = sc.add.text(0, -h / 2 + 52, '', {
      fontFamily: MONO, fontSize: '7.6px', color: '#ffd9a8', align: 'center',
      wordWrap: { width: w - 24 }
    }).setOrigin(0.5);
    var warn = sc.add.text(0, -h / 2 + 71, '', {
      fontFamily: MONO, fontSize: '7.6px', fontStyle: 'bold', color: '#ff8aa6', align: 'center',
      wordWrap: { width: w - 24 }
    }).setOrigin(0.5);
    layer.add([g, title, mode, line, warn]);
    sc._crazyPanel = { layer: layer, title: title, mode: mode, line: line, warn: warn, w: w, h: h };
    return sc._crazyPanel;
  }

  var baseShowIntro = GameScene.prototype.showIntro;
  GameScene.prototype.showIntro = function () {
    baseShowIntro.apply(this, arguments);
    var sc = this;
    if (sc._crazyPanel) sc._crazyPanel.layer.setVisible(false);
    if (!sc.campaign || !sc.crazy || !sc.crazyInfo || !sc.levelDef) return;
    var d = sc.levelDef;
    var info = sc.crazyInfo;
    var p = ensurePanel(sc);
    p.mode.setText(info.name);
    p.line.setText(info.line);
    p.warn.setText('WARNING \u00B7 REWARD \u00D71.5');
    // top card: above the intro text, or above the boss warning band
    var y = d.boss ? 138 : Math.round(sc.H * 0.3) - 98;
    p.layer.setPosition(W / 2, y).setVisible(true);
    // boss levels: the boss intro calls hideIntro to clear the level card
    if (d.boss) sc._crazyKeepPanel = true;
    // the intro text shows the same shortened timer
    if (info.mode === 'speed' && sc.introObj) {
      sc.introObj.setText('Kill ' + d.kills + ' foes in ' + sc.timeMax + 's. You get ' +
        d.lives + (d.lives === 1 ? ' life.' : ' lives.'));
    }
  };

  var baseHideIntro = GameScene.prototype.hideIntro;
  GameScene.prototype.hideIntro = function () {
    baseHideIntro.apply(this, arguments);
    // a boss intro calls hideIntro to clear the card; the crazy panel stays
    // on top of the boss warning band until the intro time runs out
    if (this._crazyPanel && !this._crazyKeepPanel) {
      this._crazyPanel.layer.setVisible(false);
    }
  };

  /* ----------------------------------------------------------- HUD badge --- */

  var baseCreate = GameScene.prototype.create;
  GameScene.prototype.create = function () {
    baseCreate.apply(this, arguments);
    if (this.crazyTag) return;
    this.crazyTag = this.add.text(16, 76, 'CRAZY \u00D71.5', {
      fontFamily: MONO, fontSize: '10px', fontStyle: 'bold', color: '#1a0d02',
      backgroundColor: '#ffb347', padding: { x: 6, y: 3 }
    }).setDepth(22).setVisible(false);
  };

  var baseUpdateHudText = GameScene.prototype.updateHudText;
  GameScene.prototype.updateHudText = function () {
    baseUpdateHudText.apply(this, arguments);
    if (!this.crazyTag) return;
    var on = !!(this.campaign && this.crazy && this.hudOn && (this.mode === 'play' || this.mode === 'pause'));
    if (this.crazyTag._en !== 'CRAZY \u00D71.5') this.crazyTag.setText('CRAZY \u00D71.5');
    this.crazyTag.setVisible(on);
  };

  var baseRenderHud = GameScene.prototype.renderHud;
  GameScene.prototype.renderHud = function () {
    baseRenderHud.apply(this, arguments);
    if (this.bombLabel && this.bombLabel.visible && this.crazy && this.crazyInfo && this.crazyInfo.mode === 'nodash') {
      this.bombLabel.setText('BOMB OFF').setColor('#8a6a30');
    }
  };

  // keep the panel hidden when the menu opens and when the run ends
  var baseShowMenu = GameScene.prototype.showMenu;
  GameScene.prototype.showMenu = function () {
    if (this._crazyPanel) this._crazyPanel.layer.setVisible(false);
    return baseShowMenu.apply(this, arguments);
  };

  var baseUpdate = GameScene.prototype.update;
  GameScene.prototype.update = function () {
    var out = baseUpdate.apply(this, arguments);
    if (this._crazyPanel && this._crazyPanel.layer.visible && this.mode === 'play' && this.introT <= 0) {
      this._crazyKeepPanel = false;
      this._crazyPanel.layer.setVisible(false);
    }
    return out;
  };
})(window.LDD);
