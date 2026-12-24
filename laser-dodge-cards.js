/* ============================================================================
 *  LASER DODGE & DASH — run upgrade cards (TACTICAL ORANGE)
 *  Clear a level, then pick one of three random cards right on the win screen.
 *  The pick lasts for the whole run (next levels and replays included) and is
 *  kept only in memory: a new run starts with no cards. Death ends the run,
 *  so the next start is fresh. laserdash.upgrades.v1 (the dock) is untouched.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var FONT = LDD.FONT;
  var MONO = LDD.MONO;
  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  var C = {
    bg0: 0x07080b,
    panel: 0x14171d,
    panelHi: 0x1c2027,
    orange: 0xff7b00,
    amber: 0xffb700,
    gold: 0xffd257,
    text: '#f3f5f8',
    grey: '#8a94a6',
    orangeHex: '#ff7b00',
    amberHex: '#ffb700'
  };

  // Ten balanced run cards. max = how many times it can be picked in one run.
  var CARDS = [
    { id: 'rapid', name: 'RAPID FIRE', desc: 'Shots 12% faster', max: 4 },
    { id: 'power', name: 'HEAVY SHOTS', desc: '+15% damage', max: 4 },
    { id: 'hull', name: 'EXTRA HULL', desc: '+20 max shield', max: 3 },
    { id: 'speed', name: 'AFTERBURNER', desc: 'Ship 10% faster', max: 3 },
    { id: 'shield', name: 'EXTRA PLATING', desc: 'Blocks one hit each level', max: 2 },
    { id: 'coins', name: 'SALVAGE', desc: '+20% coins', max: 3 },
    { id: 'magnet', name: 'MAGNET COIL', desc: 'Pulls orbs from farther', max: 2 },
    { id: 'slow', name: 'CHRONO FIELD', desc: 'Enemies 7% slower', max: 3 },
    { id: 'double', name: 'TWIN CANNON', desc: 'Fire two shots', max: 1 },
    { id: 'life', name: 'SECOND WIND', desc: 'Survive one fatal hit', max: 1 }
  ];
  var BY_ID = {};
  for (var ci = 0; ci < CARDS.length; ci++) BY_ID[CARDS[ci].id] = CARDS[ci];

  /* ------------------------------------------------------------ run state --- */

  // Memory only: nothing here is written to storage.
  var run = { cards: [], level: 0, lifeUsed: false, dead: false };
  var lastOfferKey = '';

  LDD.cards = {
    list: run.cards,
    all: CARDS,
    max: function (id) { return BY_ID[id] ? BY_ID[id].max : 0; },
    has: function (id) { return run.cards.indexOf(id) >= 0; },
    count: function (id) {
      var n = 0;
      for (var i = 0; i < run.cards.length; i++) if (run.cards[i] === id) n++;
      return n;
    },
    // add one card to the current run (e.g. a DAILY CHEST reward); respects
    // the card's max stacks, so a full card just gives nothing extra.
    grant: function (id) {
      if (!BY_ID[id]) return false;
      if (LDD.cards.count(id) >= BY_ID[id].max) return false;
      if (run.cards.length >= 40) return false;
      run.cards.push(id);
      return true;
    },
    mul: function (id, per) { return Math.pow(per, LDD.cards.count(id)); },
    run: function () { return run; }
  };

  /* --------------------------------------------------------------- effects --- */

  var baseFire = LDD.fireCooldown;
  LDD.fireCooldown = function () {
    return baseFire() * LDD.cards.mul('rapid', 0.88);
  };

  var baseShots = LDD.shotCount;
  LDD.shotCount = function () {
    var n = baseShots();
    if (LDD.cards.count('double') > 0) n = Math.max(2, n);
    return n;
  };

  var baseMag = LDD.magnetRadius;
  LDD.magnetRadius = function () {
    return baseMag() + 110 * LDD.cards.count('magnet');
  };

  var baseShieldMax = LDD.shieldMax;
  LDD.shieldMax = function () {
    return baseShieldMax() + 20 * LDD.cards.count('hull');
  };

  var baseSpeed = LDD.speedMul;
  LDD.speedMul = function () {
    return baseSpeed() * LDD.cards.mul('speed', 1.10);
  };

  // Damage: +15% per stack on every enemy hit.
  var baseHit = GameScene.prototype.hitEnemy;
  GameScene.prototype.hitEnemy = function (e, dmg) {
    if (dmg < 90) dmg *= LDD.cards.mul('power', 1.15);
    return baseHit.call(this, e, dmg);
  };

  // Slow: the enemy step runs 7% slower per stack.
  var baseEnemies = GameScene.prototype.updateEnemies;
  GameScene.prototype.updateEnemies = function (dt) {
    return baseEnemies.call(this, dt * LDD.cards.mul('slow', 0.93));
  };

  // Damage stacks also shorten boss health, so the bonus shows on the boss bar.
  function scaleBoss(scene) {
    if (!scene.boss) return;
    var m = LDD.cards.mul('power', 1.15);
    if (m <= 1) return;
    scene.boss.maxHp = Math.max(1, Math.round(scene.boss.maxHp / m));
    scene.boss.hp = scene.boss.maxHp;
  }
  var baseCampBoss = GameScene.prototype.spawnCampaignBoss;
  if (baseCampBoss) {
    GameScene.prototype.spawnCampaignBoss = function () {
      baseCampBoss.apply(this, arguments);
      scaleBoss(this);
    };
  }
  var baseBoss = GameScene.prototype.spawnBoss;
  if (baseBoss) {
    GameScene.prototype.spawnBoss = function () {
      baseBoss.apply(this, arguments);
      scaleBoss(this);
    };
  }

  // Coins: +20% per stack on the coins collected during the level.
  function boostCoins(scene) {
    var m = LDD.cards.mul('coins', 1.20);
    if (m > 1) scene.coinsRun = Math.round(scene.coinsRun * m);
  }

  // Shield card: blocks one hit per stack each level. Life card: one revive.
  var baseDamage = GameScene.prototype.damagePlayer;
  GameScene.prototype.damagePlayer = function (dmg, sx, sy) {
    if (this.campaign && this.mode === 'play' && this.invulnMs <= 0) {
      if (this.power && this.power.shield > 0) return baseDamage.call(this, dmg, sx, sy);
      if (this.cardShield > 0) {
        this.cardShield--;
        this.invulnMs = 500;
        this.ringPulse(this.ship.x, this.ship.y, C.orange, 24, 2.6, 320);
        this.showPopup(this.ship.x, this.ship.y - 34, 'SHIELD', C.orange);
        this.audio.hit();
        return;
      }
      if (this.hitsLeft <= 1 && LDD.cards.has('life') && !run.lifeUsed) {
        run.lifeUsed = true;
        this.hitsLeft = 1;
        this.invulnMs = LDD.INVULN * 1000;
        this.borderFlash = 1;
        this.ringPulse(this.ship.x, this.ship.y, C.amber, 26, 3, 420);
        this.showPopup(this.ship.x, this.ship.y - 34, 'EXTRA LIFE', C.amber);
        this.audio.power();
        return;
      }
    }
    return baseDamage.call(this, dmg, sx, sy);
  };

  /* ------------------------------------------------------------ run wiring --- */

  // A new run starts on: a level outside the chain (not current, not next),
  // endless/daily, or any start after a death. Cards never cross runs.
  var baseStartLevel = GameScene.prototype.startLevel;
  GameScene.prototype.startLevel = function (n) {
    if (!n) {
      run.cards.length = 0;
      run.level = 0;
      run.lifeUsed = false;
      run.dead = false;
      return baseStartLevel.apply(this, arguments);
    }
    var keep = !run.dead && run.level > 0 && (n === run.level || n === run.level + 1);
    if (!keep) {
      run.cards.length = 0;
      run.lifeUsed = false;
    }
    run.dead = false;
    run.level = n;
    return baseStartLevel.apply(this, arguments);
  };

  var baseStartGame = GameScene.prototype.startGame;
  GameScene.prototype.startGame = function (daily, level) {
    if (!level) {
      run.cards.length = 0;
      run.level = 0;
      run.lifeUsed = false;
      run.dead = false;
    }
    return baseStartGame.apply(this, arguments);
  };

  var baseReset = GameScene.prototype.resetRun;
  GameScene.prototype.resetRun = function (daily, level) {
    baseReset.call(this, daily, level);
    this.cardShield = this.campaign ? LDD.cards.count('shield') : 0;
  };

  var baseWin = GameScene.prototype.campaignWin;
  GameScene.prototype.campaignWin = function () {
    boostCoins(this);
    var out = baseWin.apply(this, arguments);
    // Right on the win screen: offer the cards before the player can leave.
    if (this.campaign && this.levelDone && this.mode === 'over' && this.levelNum > 0 &&
      !this.cardPickerOpen && !this.gateLayer && !this.introCard) {
      var offer = makeOffer();
      if (offer.length) this.showCardPicker(offer, this.levelNum);
    }
    return out;
  };

  var baseFail = GameScene.prototype.campaignFail;
  GameScene.prototype.campaignFail = function () {
    boostCoins(this);
    run.dead = true;
    return baseFail.apply(this, arguments);
  };

  /* ---------------------------------------------------------------- offers --- */

  function makeOffer() {
    var pool = [];
    for (var i = 0; i < CARDS.length; i++) {
      if (LDD.cards.count(CARDS[i].id) < CARDS[i].max) pool.push(CARDS[i].id);
    }
    var offer = [];
    for (var tries = 0; tries < 10; tries++) {
      for (var j = pool.length - 1; j > 0; j--) {
        var k = Math.floor(Math.random() * (j + 1));
        var t = pool[j]; pool[j] = pool[k]; pool[k] = t;
      }
      offer = pool.slice(0, Math.min(3, pool.length));
      var key = offer.slice().sort().join(',');
      if (key !== lastOfferKey || pool.length <= 3) {
        lastOfferKey = key;
        break;
      }
    }
    return offer;
  }

  /* ----------------------------------------------------------------- icons --- */

  function drawIcon(g, id, x, y, col) {
    g.clear();
    g.lineStyle(2.4, col, 1);
    g.fillStyle(col, 0.16);
    var i, yy;
    if (id === 'rapid') {
      for (i = 0; i < 3; i++) {
        yy = y - 11 + i * 10;
        g.beginPath();
        g.moveTo(x - 10, yy);
        g.lineTo(x, yy + 8);
        g.lineTo(x + 10, yy);
        g.strokePath();
      }
    } else if (id === 'power') {
      g.fillCircle(x, y, 13);
      g.strokeCircle(x, y, 13);
      g.lineStyle(2, col, 0.9);
      g.lineBetween(x, y - 20, x, y - 14);
      g.lineBetween(x, y + 14, x, y + 20);
      g.lineBetween(x - 20, y, x - 14, y);
      g.lineBetween(x + 14, y, x + 20, y);
      g.fillStyle(0xffffff, 0.9);
      g.fillCircle(x, y, 4.5);
    } else if (id === 'hull') {
      g.beginPath();
      g.moveTo(x, y - 17);
      g.lineTo(x + 14, y - 9);
      g.lineTo(x + 14, y + 4);
      g.lineTo(x, y + 17);
      g.lineTo(x - 14, y + 4);
      g.lineTo(x - 14, y - 9);
      g.closePath();
      g.fillPath();
      g.strokePath();
      g.lineStyle(2.6, col, 1);
      g.lineBetween(x - 6, y, x + 6, y);
      g.lineBetween(x, y - 6, x, y + 6);
    } else if (id === 'speed') {
      g.lineStyle(2.8, col, 1);
      for (i = 0; i < 2; i++) {
        var ox = x - 8 + i * 11;
        g.beginPath();
        g.moveTo(ox, y - 11);
        g.lineTo(ox + 9, y);
        g.lineTo(ox, y + 11);
        g.strokePath();
      }
      g.lineStyle(1.6, col, 0.6);
      g.lineBetween(x - 14, y - 14, x - 14, y + 14);
    } else if (id === 'shield') {
      g.beginPath();
      g.moveTo(x, y - 16);
      g.lineTo(x + 13, y - 8);
      g.lineTo(x + 10, y + 10);
      g.lineTo(x, y + 17);
      g.lineTo(x - 10, y + 10);
      g.lineTo(x - 13, y - 8);
      g.closePath();
      g.fillPath();
      g.strokePath();
      g.lineStyle(1.6, col, 0.8);
      g.lineBetween(x, y - 9, x, y + 9);
    } else if (id === 'coins') {
      g.fillCircle(x - 5, y + 4, 10);
      g.strokeCircle(x - 5, y + 4, 10);
      g.fillCircle(x + 6, y - 4, 10);
      g.strokeCircle(x + 6, y - 4, 10);
      g.fillStyle(0xffffff, 0.85);
      g.fillCircle(x + 6, y - 4, 3);
    } else if (id === 'life') {
      g.fillCircle(x, y, 14);
      g.strokeCircle(x, y, 14);
      g.fillStyle(col, 0.9);
      g.fillRect(x - 2.5, y - 8, 5, 16);
      g.fillRect(x - 8, y - 2.5, 16, 5);
    } else if (id === 'magnet') {
      g.beginPath();
      g.arc(x, y - 2, 12, Math.PI, 0, false);
      g.strokePath();
      g.lineStyle(5, col, 1);
      g.lineBetween(x - 12, y - 2, x - 12, y + 10);
      g.lineBetween(x + 12, y - 2, x + 12, y + 10);
      g.lineStyle(2, 0xffffff, 0.8);
      g.lineBetween(x - 12, y + 10, x - 12, y + 14);
      g.lineBetween(x + 12, y + 10, x + 12, y + 14);
    } else if (id === 'slow') {
      g.fillCircle(x, y, 14);
      g.strokeCircle(x, y, 14);
      g.lineStyle(2, col, 1);
      g.lineBetween(x, y, x, y - 8);
      g.lineBetween(x, y, x + 7, y + 3);
      g.fillStyle(0xffffff, 0.9);
      g.fillCircle(x, y, 2.4);
    } else if (id === 'double') {
      g.fillRoundedRect(x - 11, y - 14, 7, 24, 2);
      g.strokeRoundedRect(x - 11, y - 14, 7, 24, 2);
      g.fillRoundedRect(x + 4, y - 14, 7, 24, 2);
      g.strokeRoundedRect(x + 4, y - 14, 7, 24, 2);
      g.lineStyle(2, col, 0.9);
      g.lineBetween(x - 14, y + 12, x + 14, y + 12);
    }
  }

  /* ------------------------------------------------------------- picker UI --- */

  GameScene.prototype.buildCardPicker = function () {
    if (this.cardLayer) return;
    var layer = this.add.container(0, 0).setDepth(90).setVisible(false).setAlpha(0);
    var dim = this.add.graphics();
    dim.fillStyle(C.bg0, 1);
    dim.fillRect(0, -1200, W, 3000);
    // tactical grid and orange wash
    var i;
    dim.lineStyle(1, C.orange, 0.05);
    for (i = 0; i < 16; i++) dim.lineBetween(8 + i * 26, -40, 8 + i * 26, 720);
    for (i = 0; i < 28; i++) dim.lineBetween(0, -40 + i * 26, W, -40 + i * 26);
    dim.fillStyle(C.orange, 0.06);
    dim.fillRect(0, -40, W, 4);
    dim.fillRect(0, 676, W, 4);

    var cap = this.add.text(W / 2, 0, 'RUN CARDS', {
      fontFamily: MONO, fontSize: '9px', fontStyle: 'bold', color: C.orangeHex,
      letterSpacing: 3
    }).setOrigin(0.5);
    var head = this.add.text(W / 2, 0, 'CHOOSE AN UPGRADE', {
      fontFamily: FONT, fontSize: '24px', fontStyle: 'bold', color: C.text,
      shadow: { offsetX: 0, offsetY: 0, color: '#ff7b00', blur: 18, fill: true }
    }).setOrigin(0.5);
    var sub = this.add.text(W / 2, 0, 'PICK ONE CARD · IT LASTS FOR THE WHOLE RUN', {
      fontFamily: MONO, fontSize: '9px', fontStyle: 'bold', color: C.grey
    }).setOrigin(0.5);
    layer.add([dim, cap, head, sub]);
    this.cardCap = cap;
    this.cardHead = head;
    this.cardSub = sub;

    this.cardSlots = [];
    for (i = 0; i < 3; i++) {
      var g = this.add.graphics();
      var iconBg = this.add.graphics();
      var icon = this.add.graphics();
      var num = this.add.text(0, 0, '', {
        fontFamily: MONO, fontSize: '9px', fontStyle: 'bold', color: C.orangeHex
      }).setOrigin(0, 0.5);
      var name = this.add.text(0, 0, '', {
        fontFamily: FONT, fontSize: '17px', fontStyle: 'bold', color: C.text
      }).setOrigin(0, 0.5);
      var desc = this.add.text(0, 0, '', {
        fontFamily: MONO, fontSize: '10px', color: C.grey
      }).setOrigin(0, 0.5);
      var tag = this.add.text(0, 0, 'TAP', {
        fontFamily: MONO, fontSize: '8px', fontStyle: 'bold', color: C.amberHex
      }).setOrigin(1, 0.5);
      var pips = this.add.graphics();
      layer.add([g, iconBg, icon, num, name, desc, tag, pips]);
      this.cardSlots.push({
        g: g, iconBg: iconBg, icon: icon, num: num, name: name, desc: desc, tag: tag, pips: pips,
        cx: W / 2, cy: 0, w: W - 44, h: 106
      });
    }

    // SKIP: leave without a card
    var skipG = this.add.graphics();
    var skipT = this.add.text(W / 2, 0, 'SKIP', {
      fontFamily: MONO, fontSize: '10px', fontStyle: 'bold', color: C.amberHex, letterSpacing: 1
    }).setOrigin(0.5);
    layer.add([skipG, skipT]);
    this.cardSkipG = skipG;
    this.cardSkipT = skipT;

    this.cardLayer = layer;
    this.cardPickerOpen = false;
    this.cardPickCb = null;
    this.cardOffer = [];
    this.layoutCardPicker();
  };

  GameScene.prototype.layoutCardPicker = function () {
    if (!this.cardLayer) return;
    var h = this.H;
    var n = Math.max(1, Math.min(3, this.cardOffer.length || 3));
    var ch = 106, gap = 14;
    var total = n * ch + (n - 1) * gap;
    var y0 = Math.round(h / 2 - total / 2 + 6);
    this.cardHeadY = y0 - 66;
    this.cardCapY = y0 - 98;
    this.cardSubY = y0 - 42;
    this.cardCap.setPosition(W / 2, this.cardCapY);
    this.cardHead.setPosition(W / 2, this.cardHeadY);
    this.cardSub.setPosition(W / 2, this.cardSubY);
    for (var i = 0; i < this.cardSlots.length; i++) {
      var c = this.cardSlots[i];
      c.cy = y0 + i * (ch + gap) + ch / 2;
      c.w = W - 44;
      c.h = ch;
    }
    this.cardSkipY = y0 + total + 32;
    this.cardSkip = { cx: W / 2, cy: this.cardSkipY, w: 140, h: 30 };
    this.cardSkipT.setPosition(W / 2, this.cardSkipY);
    this.paintCardSkip();
  };

  GameScene.prototype.paintCardSkip = function () {
    if (!this.cardSkipG || !this.cardSkip) return;
    var s = this.cardSkip;
    var g = this.cardSkipG;
    g.clear();
    g.fillStyle(0x120d08, 0.9);
    g.fillRoundedRect(s.cx - s.w / 2, s.cy - s.h / 2, s.w, s.h, 10);
    g.lineStyle(1.3, C.orange, 0.65);
    g.strokeRoundedRect(s.cx - s.w / 2, s.cy - s.h / 2, s.w, s.h, 10);
  };

  GameScene.prototype.paintCardPicker = function () {
    if (!this.cardSlots) return;
    var n = this.cardOffer.length;
    for (var i = 0; i < this.cardSlots.length; i++) {
      var c = this.cardSlots[i];
      var id = this.cardOffer[i];
      var def = BY_ID[id];
      var on = !!def && i < n;
      c.g.setVisible(on);
      c.iconBg.setVisible(on);
      c.icon.setVisible(on);
      c.num.setVisible(on);
      c.name.setVisible(on);
      c.desc.setVisible(on);
      c.tag.setVisible(on);
      c.pips.setVisible(on);
      if (!on) continue;
      var x = c.cx, y = c.cy, w = c.w, h = c.h;
      var col = C.orange;

      c.g.clear();
      // card body with cut corners
      var x0 = x - w / 2, y0 = y - h / 2, cut = 12;
      c.g.fillStyle(0x0a0c10, 0.6);
      c.g.fillRoundedRect(x0 - 4, y0 - 4, w + 8, h + 8, 16);
      c.g.fillStyle(C.panel, 0.99);
      c.g.beginPath();
      c.g.moveTo(x0 + cut, y0);
      c.g.lineTo(x0 + w - cut, y0);
      c.g.lineTo(x0 + w, y0 + cut);
      c.g.lineTo(x0 + w, y0 + h - cut);
      c.g.lineTo(x0 + w - cut, y0 + h);
      c.g.lineTo(x0 + cut, y0 + h);
      c.g.lineTo(x0, y0 + h - cut);
      c.g.lineTo(x0, y0 + cut);
      c.g.closePath();
      c.g.fillPath();
      c.g.lineStyle(1.8, col, 0.9);
      c.g.strokePath();
      // orange bar on the left + corner accents
      c.g.fillStyle(col, 0.95);
      c.g.fillRoundedRect(x0 + 1, y0 + 14, 4, h - 28, 2);
      c.g.lineStyle(2, C.amber, 0.9);
      c.g.lineBetween(x0 + cut, y0, x0 + cut + 22, y0);
      c.g.lineBetween(x0 + w - cut - 22, y0 + h, x0 + w - cut, y0 + h);

      // icon medallion
      var ix = x0 + 52;
      c.iconBg.clear();
      c.iconBg.fillStyle(0x0b0e13, 0.95);
      c.iconBg.fillCircle(ix, y, 30);
      c.iconBg.lineStyle(1.6, col, 0.9);
      c.iconBg.strokeCircle(ix, y, 30);
      c.iconBg.lineStyle(1, C.amber, 0.35);
      c.iconBg.strokeCircle(ix, y, 25);
      drawIcon(c.icon, id, ix, y, col);

      var owned = LDD.cards.count(id);
      c.num.setText('0' + (i + 1)).setPosition(x0 + 20, y0 + 16);
      c.tag.setText('TAP').setPosition(x0 + w - 16, y0 + 16);
      c.name.setText(def.name + (owned > 0 ? '  ×' + (owned + 1) : ''))
        .setPosition(x0 + 96, y - 20);
      c.desc.setText(def.desc).setPosition(x0 + 96, y + 6);

      // stack pips (owned filled amber, rest dark)
      c.pips.clear();
      var px = x0 + 96;
      for (var p = 0; p < def.max; p++) {
        c.pips.fillStyle(p < owned ? C.amber : 0x231a10, 1);
        c.pips.fillRoundedRect(px, y + 24, 10, 5, 2);
        px += 13;
      }
    }
  };

  GameScene.prototype.showCardPicker = function (offer, level, onPick) {
    this.buildCardPicker();
    this.cardOffer = offer.slice(0, 3);
    this.cardPickCb = onPick || null;
    this.cardPickerLevel = level || 0;
    this.cardPickerOpen = true;
    this.paused = true;
    this.layoutCardPicker();
    this.paintCardPicker();
    this.cardLayer.setVisible(true).setAlpha(0);
    this.tweens.killTweensOf(this.cardLayer);
    this.tweens.add({ targets: this.cardLayer, alpha: 1, duration: 100 });
    this.audio.ui();
  };

  GameScene.prototype.hideCardPicker = function () {
    this.cardPickerOpen = false;
    this.cardPickCb = null;
    this.paused = false;
    if (this.cardLayer) {
      this.tweens.killTweensOf(this.cardLayer);
      this.cardLayer.setVisible(false).setAlpha(0);
    }
    // the win screen underneath is usable again
    if (this.resultLayer && this.resultLayer.visible && this.mode === 'over') {
      this.setGroup('result', true);
    }
  };

  GameScene.prototype.clickCardPicker = function (p) {
    if (!this.cardPickerOpen) return false;
    var i, c;
    for (i = 0; i < this.cardSlots.length; i++) {
      c = this.cardSlots[i];
      if (Math.abs(p.x - c.cx) <= c.w / 2 && Math.abs(p.y - c.cy) <= c.h / 2) {
        var id = this.cardOffer[i];
        if (!id) return true;
        var cb = this.cardPickCb;
        this.audio.card();
        this.hideCardPicker();
        if (cb) cb(id);
        else this.gainCard(id);
        return true;
      }
    }
    var s = this.cardSkip;
    if (s && Math.abs(p.x - s.cx) <= s.w / 2 && Math.abs(p.y - s.cy) <= s.h / 2) {
      this.hideCardPicker();
      this.audio.ui();
      return true;
    }
    return true;
  };

  /** Add the picked card to this run and refresh the HUD row at once. */
  GameScene.prototype.gainCard = function (id) {
    var def = BY_ID[id];
    if (!def) return;
    if (LDD.cards.count(id) >= def.max) return;
    run.cards.push(id);
    if (this.paintRunHud) this.paintRunHud(true);
  };

  /* ---------------------------------------------------------------- HUD row --- */

  GameScene.prototype.buildRunHud = function () {
    if (this.runHudLayer) return;
    var layer = this.add.container(0, 0).setDepth(24).setVisible(false);
    var bg = this.add.graphics();
    layer.add(bg);
    this.runHudBg = bg;
    this.runHudIcons = [];
    this.runHudCounts = [];
    for (var i = 0; i < CARDS.length; i++) {
      var ic = this.add.graphics();
      var cnt = this.add.text(0, 0, '', {
        fontFamily: MONO, fontSize: '8px', fontStyle: 'bold', color: '#ffd257'
      }).setOrigin(0.5);
      layer.add([ic, cnt]);
      ic.setVisible(false);
      cnt.setVisible(false);
      this.runHudIcons.push(ic);
      this.runHudCounts.push(cnt);
    }
    this.runHudLayer = layer;
    this.runHudSig = '';
  };

  /** Small orange icon chips under the health card: one per card in the run. */
  GameScene.prototype.paintRunHud = function (force) {
    if (!this.mode || this.mode !== 'play' || this.levelNum <= 0 || !run.cards.length ||
      this.cardPickerOpen || this.introCard || this.gateLayer || this.levelDone) {
      if (this.runHudLayer && this.runHudLayer.visible) this.runHudLayer.setVisible(false);
      return;
    }
    this.buildRunHud();
    var sig = run.cards.join(',') + '|' + this.H + '|' + (LDD.lang ? LDD.lang() : '');
    if (!force && sig === this.runHudSig) {
      if (!this.runHudLayer.visible) this.runHudLayer.setVisible(true);
      return;
    }
    this.runHudSig = sig;
    var items = [];
    var seen = {};
    for (var i = 0; i < run.cards.length; i++) {
      var id = run.cards[i];
      if (seen[id] === undefined) {
        seen[id] = items.length;
        items.push({ id: id, n: 1 });
      } else {
        items[seen[id]].n++;
      }
    }
    var H = this.H;
    var x0 = 12;
    var y0 = Math.round(H * 0.39) + 66;
    var size = 26, gap = 5;
    var bg = this.runHudBg;
    bg.clear();
    for (var k = 0; k < this.runHudIcons.length; k++) {
      this.runHudIcons[k].setVisible(false);
      this.runHudCounts[k].setVisible(false);
    }
    for (var j = 0; j < items.length; j++) {
      var it = items[j];
      var bx = x0 + j * (size + gap);
      bg.fillStyle(0x120d08, 0.86);
      bg.fillRoundedRect(bx, y0, size, size, 7);
      bg.lineStyle(1.3, C.orange, 0.85);
      bg.strokeRoundedRect(bx, y0, size, size, 7);
      bg.fillStyle(C.orange, 0.9);
      bg.fillRoundedRect(bx + 1, y0 + 5, 2, size - 10, 1);
      var ic = this.runHudIcons[j];
      ic.clear();
      ic.setPosition(bx + size / 2, y0 + size / 2).setScale(0.56).setVisible(true);
      drawIcon(ic, it.id, 0, 0, C.orange);
      var cnt = this.runHudCounts[j];
      if (it.n > 1) {
        cnt.setText('×' + it.n).setPosition(bx + size - 2, y0 + 2).setVisible(true);
      }
    }
    this.runHudLayer.setVisible(true);
  };

  /* -------------------------------------------------------------- wrappers --- */

  var baseLayout = GameScene.prototype.layout;
  GameScene.prototype.layout = function () {
    baseLayout.call(this);
    if (this.cardLayer) this.layoutCardPicker();
    if (this.runHudLayer) this.runHudSig = '';
  };

  var baseShowMenu = GameScene.prototype.showMenu;
  GameScene.prototype.showMenu = function () {
    if (this.cardPickerOpen) this.hideCardPicker();
    if (this.runHudLayer) this.runHudLayer.setVisible(false);
    return baseShowMenu.apply(this, arguments);
  };

  var baseUpdate = GameScene.prototype.update;
  GameScene.prototype.update = function (time, delta) {
    baseUpdate.call(this, time, delta);
    if (this.runHudLayer || (this.mode === 'play' && run.cards.length)) this.paintRunHud(false);
  };
})(window.LDD);
