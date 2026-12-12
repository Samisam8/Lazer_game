/* ============================================================================
 *  LASER DODGE & DASH — balance and difficulty
 *  Gentle first minute on a fresh save, silent help after three losses on the
 *  same level, breathing waves, and a NORMAL / HARD / EXPERT pick per level.
 *  New keys only: laserdash.losses.v1, laserdash.tier.v1, laserdash.tips.v1.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var FONT = LDD.FONT;
  var MONO = LDD.MONO;
  var GameScene = LDD.GameScene;

  var LOSS_KEY = 'laserdash.losses.v1';
  var TIER_KEY = 'laserdash.tier.v1';
  var TIERS = [
    { id: 'normal', name: 'NORMAL', mult: 1, colour: COL.cyan },
    { id: 'hard', name: 'HARD', mult: 1.4, colour: COL.gold },
    { id: 'expert', name: 'EXPERT', mult: 1.9, colour: COL.magenta }
  ];

  function readMap(key) {
    try {
      var raw = window.localStorage.getItem(key);
      var o = raw ? JSON.parse(raw) : null;
      return o && typeof o === 'object' ? o : {};
    } catch (e) { return {}; }
  }

  function writeMap(key, o) {
    try { window.localStorage.setItem(key, JSON.stringify(o)); } catch (e) { /* ignore */ }
  }

  LDD.tierOf = function (n) {
    var t = readMap(TIER_KEY)[n];
    return t === 'hard' || t === 'expert' ? t : 'normal';
  };

  LDD.setTier = function (n, t) {
    var m = readMap(TIER_KEY);
    m[n] = t;
    writeMap(TIER_KEY, m);
  };

  function multOf(t) {
    for (var i = 0; i < TIERS.length; i++) if (TIERS[i].id === t) return TIERS[i].mult;
    return 1;
  }

  /* -------------------------------------------------------------- run init -- */

  var baseReset = GameScene.prototype.resetRun;
  GameScene.prototype.resetRun = function (daily, level) {
    baseReset.call(this, daily, level);
    var fresh = LDD.levelTotalStars() === 0 && (this.best || 0) === 0;
    this.gentleT = fresh && !daily ? 60 : 0;
    this.breatheT = 0;
    this.breathePick = null;
    this.softenActive = false;
    this.tier = this.pendingTier || (level ? LDD.tierOf(level) : 'normal');
    this.tierMult = multOf(this.tier);
    this.scoreScaled = false;
    if (this.breatheLabel) this.breatheLabel.setVisible(false);
  };

  var baseUpdate = GameScene.prototype.update;
  GameScene.prototype.update = function (time, delta) {
    baseUpdate.call(this, time, delta);
    if (this.weaponPick) return;
    var dt = Math.min(0.05, delta / 1000);
    if (this.gentleT > 0) this.gentleT = Math.max(0, this.gentleT - dt);
    if (this.breatheT > 0 && this.mode === 'play') {
      this.breatheT = Math.max(0, this.breatheT - dt);
      if (this.breatheLabel) {
        this.breatheLabel.setText('BREATHE  ' + Math.ceil(this.breatheT)).setVisible(true);
      }
      if (this.breathePick) {
        if (Math.hypot(this.ship.x - this.breathePick.x, this.ship.y - this.breathePick.y) < 44) {
          this.takeBreathePick();
        }
      }
      if (this.breatheT <= 0 && this.breatheLabel) {
        this.breatheLabel.setVisible(false);
        if (this.breathePick) this.breathePick = null;
      }
    }
  };

  /* ---------------------------------------------------- gentle first minute -- */

  var baseSpawn = GameScene.prototype.updateSpawning;
  GameScene.prototype.updateSpawning = function (dt) {
    if (this.gentleT > 0 && this.enemies.length >= 2) {
      this.spawnTimer = Math.max(this.spawnTimer, 0.7);
    }
    baseSpawn.call(this, dt);
  };

  var basePick = GameScene.prototype.pickEnemyType;
  GameScene.prototype.pickEnemyType = function () {
    var t = basePick.call(this);
    if (this.gentleT > 0 && (t === 'mantis' || t === 'arachnid' || t === 'aegis' || t === 'cruiser')) return 'viper';
    if (this.wave >= 4 && this.rand() < 0.22) return this.rand() < 0.5 ? 'aegis' : 'arachnid';
    return t;
  };

  /* --------------------------------------------------------- loss softening -- */

  var baseResult = GameScene.prototype.showLevelResult;
  GameScene.prototype.showLevelResult = function (win, reason) {
    var n = this.levelNum || 0;
    var losses = readMap(LOSS_KEY);
    if (n > 0) {
      if (win) {
        losses[n] = 0;
        this.softenActive = false;
      } else {
        losses[n] = (losses[n] || 0) + 1;
      }
      writeMap(LOSS_KEY, losses);
      this.softenActive = (losses[n] || 0) >= 3;
    }

    if (win && this.tierMult > 1) {
      var extra = Math.round((this.levelReward || 0) * (this.tierMult - 1));
      if (extra > 0) LDD.addCoins(extra);
      this.levelReward = (this.levelReward || 0) + extra;
      if (!this.scoreScaled) {
        this.score = Math.round(this.score * this.tierMult);
        this.scoreScaled = true;
      }
    }
    baseResult.call(this, win, reason);

    if (!win && this.resBonus) {
      var tip = reason === 'time'
        ? 'TIP: SHOOT MORE WHILE YOU MOVE.'
        : (this.levelDef && this.levelDef.boss
          ? 'TIP: DASH THROUGH THE SWEEP.'
          : 'TIP: TAP DASH TO SLIP A BEAM.');
      if (this.resBest) this.resBest.setText('');
      this.resBonus.setText(this.resBonus.text + '\n' + tip);
    }
  };

  var baseLevelEnemy = GameScene.prototype.spawnLevelEnemy;
  GameScene.prototype.spawnLevelEnemy = function () {
    if (this.levelNum >= 18 && this.rand() < 0.18) {
      var kind = this.rand() < 0.5 ? 'aegis' : 'arachnid';
      var e = this.spawnEnemy(kind, LDD.laneX(Math.floor(this.rand() * 4)));
      if (e && this.levelDef) e.speed *= this.levelDef.speed;
      return e;
    }
    return baseLevelEnemy.call(this);
  };

  var baseLaser = GameScene.prototype.spawnLevelLaser;
  GameScene.prototype.spawnLevelLaser = function () {
    if (this.softenActive && this.rand() < 0.15) return;
    return baseLaser.call(this);
  };

  /* ----------------------------------------------------------- wave rhythm -- */

  var baseWaves = GameScene.prototype.updateWaves;
  GameScene.prototype.updateWaves = function (dt) {
    var before = this.wave;
    baseWaves.call(this, dt);
    if (this.wave !== before && this.wave % 3 === 0 && !this.boss && !this.mini) {
      this.startBreather();
    }
  };

  GameScene.prototype.startBreather = function () {
    this.breatheT = 5;
    this.enemies.length = 0;
    this.foeShots.length = 0;
    this.lasers.length = 0;
    var heart = this.rand() < 0.45;
    this.breathePick = {
      x: W / 2, y: this.H * 0.5, heart: heart, t: 0
    };
    if (!this.breatheLabel) {
      this.breatheLabel = this.add.text(W / 2, this.H * 0.3, '', {
        fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#bdfbff'
      }).setOrigin(0.5).setDepth(24);
    }
    this.breatheLabel.setText('BREATHE  5').setVisible(true).setAlpha(1);
    this.audio.wave();
    if (LDD.haptic) LDD.haptic(12);
  };

  GameScene.prototype.takeBreathePick = function () {
    var p = this.breathePick;
    if (!p) return;
    this.breathePick = null;
    this.audio.coin();
    if (p.heart) {
      if (this.campaign) {
        this.hitsLeft = Math.min(this.levelDef ? this.levelDef.lives : 3, this.hitsLeft + 1);
        this.shield = this.shieldMax * (this.hitsLeft / (this.levelDef ? this.levelDef.lives : 3));
      } else {
        this.shield = this.shieldMax;
      }
      this.showPopup(this.ship.x, this.ship.y - 30, '+1 LIFE', COL.cyan);
    } else {
      LDD.addCoins(6);
      this.coinsRun += 6;
      this.showPopup(this.ship.x, this.ship.y - 30, '+6 COINS', COL.gold);
    }
    this.ringPulse(this.ship.x, this.ship.y, COL.gold, 12, 4, 380);
  };

  var baseRender = GameScene.prototype.renderEnemies;
  GameScene.prototype.renderEnemies = function () {
    baseRender.call(this);
    if (!this.gBalance) this.gBalance = this.add.graphics().setDepth(7);
    var g = this.gBalance;
    g.clear();
    var p = this.breathePick;
    if (!p || this.mode !== 'play') return;
    var pulse = 1 + 0.12 * Math.sin(this.now / 160);
    g.fillStyle(p.heart ? COL.cyan : COL.gold, 0.16);
    g.fillCircle(p.x, p.y, 34 * pulse);
    g.lineStyle(2, p.heart ? COL.cyan : COL.gold, 0.95);
    g.strokeCircle(p.x, p.y, 20 * pulse);
    g.fillStyle(p.heart ? COL.cyan : COL.gold, 0.95);
    if (p.heart) {
      g.fillCircle(p.x - 5, p.y - 3, 5);
      g.fillCircle(p.x + 5, p.y - 3, 5);
      g.fillTriangle(p.x - 10, p.y, p.x + 10, p.y, p.x, p.y + 11);
    } else {
      g.fillCircle(p.x, p.y, 9);
      g.fillStyle(0x1a1206, 0.8);
      g.fillRect(p.x - 3, p.y - 6, 6, 12);
    }
  };

  /* ------------------------------------------------------------ tier picker -- */

  var baseLevelClick = GameScene.prototype.clickLevel;
  GameScene.prototype.clickLevel = function (p) {
    if (this.tierOpen) { this.tierTap(p); return; }
    var py = p.y - this.uiOff;
    for (var i = 0; i < this.levelCards.length; i++) {
      var c = this.levelCards[i];
      if (p.x >= c.x0 && p.x <= c.x0 + c.w && py >= c.y0 && py <= c.y0 + c.h) {
        if (!LDD.levelOpen(c.n)) { baseLevelClick.call(this, p); return; }
        this.openTier(c.n);
        return;
      }
    }
    baseLevelClick.call(this, p);
  };

  var baseCreate = GameScene.prototype.create;
  GameScene.prototype.create = function () {
    baseCreate.call(this);
    this.buildTierPick();
  };

  GameScene.prototype.buildTierPick = function () {
    var layer = this.add.container(0, 0).setDepth(76).setVisible(false);
    var dim = this.add.graphics();
    dim.fillStyle(0x02030a, 0.9);
    dim.fillRect(0, -1200, W, 3000);
    dim.fillStyle(COL.panel, 0.99);
    dim.fillRoundedRect(18, 206, W - 36, 420, 18);
    dim.lineStyle(1.4, COL.cyan, 0.5);
    dim.strokeRoundedRect(18, 206, W - 36, 420, 18);
    var head = this.add.text(W / 2, 240, 'CHOOSE TIER', {
      fontFamily: FONT, fontSize: '25px', fontStyle: 'bold', color: '#eafcff'
    }).setOrigin(0.5);
    var sub = this.add.text(W / 2, 268, 'LEVEL 1', {
      fontFamily: MONO, fontSize: '10px', color: '#7ea6bd'
    }).setOrigin(0.5);
    var note = this.add.text(W / 2, 288, 'More coins and score. Stars stay the same.', {
      fontFamily: FONT, fontSize: '9.5px', color: '#9fc0d4'
    }).setOrigin(0.5);
    layer.add([dim, head, sub, note]);

    this.tierLayer = layer;
    this.tierHead = sub;
    this.tierRows = [];
    for (var i = 0; i < TIERS.length; i++) {
      var t = TIERS[i];
      var y = 340 + i * 66;
      var g = this.add.graphics();
      var name = this.add.text(44, y - 10, t.name, {
        fontFamily: FONT, fontSize: '17px', fontStyle: 'bold', color: '#eafcff'
      }).setOrigin(0, 0.5);
      var mul = this.add.text(W - 44, y - 10, 'x' + t.mult.toFixed(1) + ' COINS', {
        fontFamily: MONO, fontSize: '9px', color: LDD.hex(t.colour)
      }).setOrigin(1, 0.5);
      var info = this.add.text(44, y + 12, i === 0 ? 'The level as designed.' :
        i === 1 ? 'Faster shots, more foes.' : 'Full speed, big reward.', {
        fontFamily: FONT, fontSize: '9px', color: '#9fc0d4'
      }).setOrigin(0, 0.5);
      layer.add([g, name, mul, info]);
      this.tierRows.push({ id: t.id, colour: t.colour, y: y, g: g, name: name, mul: mul, info: info });
    }

    var startT = this.add.text(W / 2, 560, 'START', {
      fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#eafcff'
    }).setOrigin(0.5);
    var backT = this.add.text(W / 2, 600, 'BACK', {
      fontFamily: MONO, fontSize: '11px', color: '#9fc0d4'
    }).setOrigin(0.5);
    layer.add([startT, backT]);
    this.tierStartT = startT;
    this.tierBackT = backT;
    this.tierPickN = 0;
    this.tierPickId = 'normal';
    this.tierOpen = false;
  };

  GameScene.prototype.paintTier = function () {
    for (var i = 0; i < this.tierRows.length; i++) {
      var r = this.tierRows[i];
      var hot = r.id === this.tierPickId;
      var g = r.g;
      g.clear();
      g.fillStyle(r.colour, hot ? 0.16 : 0.04);
      g.fillRoundedRect(28, r.y - 26, W - 56, 52, 13);
      g.fillStyle(hot ? 0x0e2e42 : 0x081a28, 0.95);
      g.fillRoundedRect(34, r.y - 21, W - 68, 42, 10);
      g.lineStyle(hot ? 2 : 1.3, r.colour, hot ? 1 : 0.55);
      g.strokeRoundedRect(34, r.y - 21, W - 68, 42, 10);
    }
    var gs = this.gTierStart;
    if (!gs) gs = this.gTierStart = this.add.graphics();
    gs.setDepth(77);
    this.tierLayer.add(gs);
    gs.clear();
    gs.fillStyle(COL.cyan, 0.1);
    gs.fillRoundedRect(W / 2 - 150, 534, 300, 50, 14);
    gs.fillStyle(0x0e2e42, 0.97);
    gs.fillRoundedRect(W / 2 - 145, 539, 290, 40, 11);
    gs.lineStyle(1.8, COL.cyan, 0.95);
    gs.strokeRoundedRect(W / 2 - 145, 539, 290, 40, 11);
  };

  GameScene.prototype.openTier = function (n) {
    if (!this.tierLayer) return;
    this.tierOpen = true;
    this.tierPickN = n;
    this.tierPickId = LDD.tierOf(n);
    var d = LDD.levelDef(n);
    this.tierHead.setText('LEVEL ' + n + '  ·  ' + (d ? d.name : ''));
    this.tierLayer.setVisible(true).setAlpha(0);
    this.paintTier();
    this.tweens.add({ targets: this.tierLayer, alpha: 1, duration: 150 });
    this.audio.ui();
  };

  GameScene.prototype.closeTier = function () {
    this.tierOpen = false;
    this.tierLayer.setVisible(false);
  };

  GameScene.prototype.tierTap = function (p) {
    var py = p.y - this.uiOff;
    for (var i = 0; i < this.tierRows.length; i++) {
      var r = this.tierRows[i];
      if (p.x >= 34 && p.x <= W - 34 && py >= r.y - 21 && py <= r.y + 21) {
        this.tierPickId = r.id;
        LDD.setTier(this.tierPickN, r.id);
        this.paintTier();
        this.audio.ui();
        return;
      }
    }
    if (Math.abs(p.x - W / 2) <= 150 && py >= 534 && py <= 584) {
      var n = this.tierPickN;
      this.closeTier();
      this.startTierLevel(n);
      return;
    }
    if (Math.abs(p.x - W / 2) <= 130 && py >= 588 && py <= 614) {
      this.closeTier();
      this.audio.ui();
    }
  };

  GameScene.prototype.startTierLevel = function (n) {
    if (this.tierOpen) this.closeTier();
    this.pendingTier = LDD.tierOf(n);
    this.startLevel(n);
  };

  var baseStart = GameScene.prototype.startLevel;
  GameScene.prototype.startLevel = function (n) {
    this.pendingTier = this.pendingTier || LDD.tierOf(n);
    baseStart.call(this, n);
    this.tier = this.pendingTier;
    this.tierMult = multOf(this.tier);
    this.pendingTier = null;
    if (this.grazeLabel) this.grazeLabel.setVisible(true);
  };

  var baseLayout = GameScene.prototype.layout;
  GameScene.prototype.layout = function () {
    baseLayout.call(this);
    if (this.tierLayer) this.tierLayer.y = this.uiOff;
    if (this.breatheLabel) this.breatheLabel.setPosition(W / 2, this.H * 0.3);
  };
})(window.LDD);
