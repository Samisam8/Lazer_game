/* ============================================================================
 *  LASER DODGE & DASH — upgrade cards between levels
 *  Win a level, then pick one of three random cards before the next level.
 *  The pick lasts for the whole campaign run (death and replay included) and
 *  is saved in laserdash.cards.v1, so leaving and coming back keeps it.
 *  A new run (a level outside the run, or endless) clears the cards.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var FONT = LDD.FONT;
  var MONO = LDD.MONO;
  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  var KEY = 'laserdash.cards.v1';

  var CARDS = [
    { id: 'rapid', name: 'RAPID FIRE', desc: 'Shots 12% faster', col: COL.cyan },
    { id: 'power', name: 'HEAVY SHOTS', desc: '+15% damage', col: COL.magenta },
    { id: 'shield', name: 'EXTRA PLATING', desc: 'Absorbs one hit', col: COL.ice },
    { id: 'coins', name: 'SALVAGE', desc: '+25% coins', col: COL.gold },
    { id: 'life', name: 'SECOND WIND', desc: 'Survive one fatal hit', col: COL.orb },
    { id: 'magnet', name: 'MAGNET COIL', desc: 'Pulls coins to you', col: COL.cyan },
    { id: 'slow', name: 'CHRONO FIELD', desc: 'Enemies 8% slower', col: COL.violet },
    { id: 'double', name: 'TWIN CANNON', desc: 'Fire two shots', col: COL.laser }
  ];
  var BY_ID = {};
  for (var ci = 0; ci < CARDS.length; ci++) BY_ID[CARDS[ci].id] = CARDS[ci];

  /* ------------------------------------------------------------- storage --- */

  function blank(level) {
    return { level: level || 0, cards: [], pending: null, usedLife: false };
  }

  function load() {
    var o = null;
    try {
      var raw = LDD.safeGet(KEY, '');
      o = raw ? JSON.parse(raw) : null;
    } catch (e) { o = null; }
    if (!o || typeof o !== 'object') return blank(0);
    var st = blank(o.level | 0);
    if (Array.isArray(o.cards)) {
      for (var i = 0; i < o.cards.length; i++) {
        if (BY_ID[o.cards[i]]) st.cards.push(o.cards[i]);
      }
    }
    if (o.pending && typeof o.pending.from === 'number' && Array.isArray(o.pending.offer)) {
      var offer = [];
      for (var j = 0; j < o.pending.offer.length; j++) {
        if (BY_ID[o.pending.offer[j]] && offer.indexOf(o.pending.offer[j]) < 0) {
          offer.push(o.pending.offer[j]);
        }
      }
      if (offer.length === 3) st.pending = { from: o.pending.from, offer: offer };
    }
    st.usedLife = !!o.usedLife;
    return st;
  }

  function save(st) {
    try { LDD.safeSet(KEY, JSON.stringify(st)); } catch (e) { /* storage blocked */ }
  }

  var state = load();

  /* --------------------------------------------------------------- effects --- */

  var run = { list: [], active: false, lifeUsed: false };

  LDD.cards = {
    list: run.list,
    active: false,
    has: function (id) {
      return run.active && run.list.indexOf(id) >= 0;
    },
    count: function (id) {
      if (!run.active) return 0;
      var n = 0;
      for (var i = 0; i < run.list.length; i++) if (run.list[i] === id) n++;
      return n;
    },
    mul: function (id, per) {
      return Math.pow(per, LDD.cards.count(id));
    },
    all: CARDS,
    state: function () { return state; }
  };

  // Fire rate: +12% per card.
  var baseFire = LDD.fireCooldown;
  LDD.fireCooldown = function () {
    var v = baseFire();
    if (run.active) v *= LDD.cards.mul('rapid', 0.88);
    return v;
  };

  // Twin cannon: never fewer than two shots.
  var baseShots = LDD.shotCount;
  LDD.shotCount = function () {
    var n = baseShots();
    if (run.active && LDD.cards.count('double') > 0) n = Math.max(2, n);
    return n;
  };

  // Magnet: a wider pull circle.
  var baseMag = LDD.magnetRadius;
  LDD.magnetRadius = function () {
    var r = baseMag();
    if (run.active) r += 150 * LDD.cards.count('magnet');
    return r;
  };

  // Damage: +15% per card, on every enemy hit.
  var baseHit = GameScene.prototype.hitEnemy;
  GameScene.prototype.hitEnemy = function (e, dmg) {
    if (run.active && dmg < 90) dmg *= LDD.cards.mul('power', 1.15);
    return baseHit.call(this, e, dmg);
  };

  // Slow: the whole enemy step runs 8% slower per card.
  var baseEnemies = GameScene.prototype.updateEnemies;
  GameScene.prototype.updateEnemies = function (dt) {
    if (run.active) dt *= LDD.cards.mul('slow', 0.92);
    return baseEnemies.call(this, dt);
  };

  // Damage cards also shorten boss health, so the bonus shows on the boss bar.
  function scaleBoss(scene) {
    if (!run.active || !scene.boss) return;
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

  // Coins: +25% on the coins collected during the level.
  function boostCoins(scene) {
    if (!run.active) return;
    var m = LDD.cards.mul('coins', 1.25);
    if (m > 1) scene.coinsRun = Math.round(scene.coinsRun * m);
  }
  var baseWin = GameScene.prototype.campaignWin;
  GameScene.prototype.campaignWin = function () {
    boostCoins(this);
    return baseWin.apply(this, arguments);
  };
  var baseFail = GameScene.prototype.campaignFail;
  GameScene.prototype.campaignFail = function () {
    boostCoins(this);
    return baseFail.apply(this, arguments);
  };

  // Shield card: one free hit per level. Life card: one revive per run.
  var baseDamage = GameScene.prototype.damagePlayer;
  GameScene.prototype.damagePlayer = function (dmg, sx, sy) {
    if (this.campaign && this.mode === 'play' && run.active && this.invulnMs <= 0) {
      if (this.power && this.power.shield > 0) return baseDamage.call(this, dmg, sx, sy);
      if (this.cardShield > 0) {
        this.cardShield--;
        this.invulnMs = 500;
        this.ringPulse(this.ship.x, this.ship.y, COL.cyan, 24, 2.6, 320);
        this.showPopup(this.ship.x, this.ship.y - 34, 'SHIELD', COL.cyan);
        this.audio.hit();
        return;
      }
      if (this.hitsLeft <= 1 && LDD.cards.has('life') && !run.lifeUsed) {
        run.lifeUsed = true;
        state.usedLife = true;
        save(state);
        this.hitsLeft = 1;
        this.invulnMs = LDD.INVULN * 1000;
        this.borderFlash = 1;
        this.ringPulse(this.ship.x, this.ship.y, COL.orb, 26, 3, 420);
        this.showPopup(this.ship.x, this.ship.y - 34, 'EXTRA LIFE', COL.orb);
        this.audio.power();
        return;
      }
    }
    return baseDamage.call(this, dmg, sx, sy);
  };

  // Apply the saved cards at the start of every level of the run.
  var baseReset = GameScene.prototype.resetRun;
  GameScene.prototype.resetRun = function (daily, level) {
    baseReset.call(this, daily, level);
    run.list.length = 0;
    run.active = false;
    run.lifeUsed = false;
    if (this.campaign && level && state.level === level) {
      for (var i = 0; i < state.cards.length; i++) run.list.push(state.cards[i]);
      run.active = true;
      run.lifeUsed = !!state.usedLife;
    }
    LDD.cards.active = run.active;
    this.cardShield = run.active ? LDD.cards.count('shield') : 0;
    this.cardLifeUsed = run.lifeUsed;
  };

  // Endless and daily are a new run: the campaign cards go away.
  var baseStartGame = GameScene.prototype.startGame;
  GameScene.prototype.startGame = function (daily, level) {
    if (!level) {
      state = blank(0);
      save(state);
    }
    return baseStartGame.apply(this, arguments);
  };

  /* ---------------------------------------------------------------- offers --- */

  function makeOffer(owned) {
    var pool = [];
    for (var i = 0; i < CARDS.length; i++) {
      var c = CARDS[i];
      if (c.id === 'life' && owned.indexOf('life') >= 0) continue;
      pool.push(c.id);
    }
    for (var j = pool.length - 1; j > 0; j--) {
      var k = Math.floor(Math.random() * (j + 1));
      var t = pool[j]; pool[j] = pool[k]; pool[k] = t;
    }
    return pool.slice(0, 3);
  }

  function isNewGalaxy(n) {
    if (!LDD.levelGalaxy || n <= 1) return false;
    return LDD.levelGalaxy(n) !== LDD.levelGalaxy(n - 1);
  }

  /* ------------------------------------------------------------- picker UI --- */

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

  GameScene.prototype.buildCardPicker = function () {
    if (this.cardLayer) return;
    var self = this;
    var layer = this.add.container(0, 0).setDepth(90).setVisible(false).setAlpha(0);
    var dim = this.add.graphics();
    dim.fillStyle(0x04060f, 0.94);
    dim.fillRect(0, -1200, W, 3000);
    var head = this.add.text(W / 2, 0, 'CHOOSE AN UPGRADE', {
      fontFamily: FONT, fontSize: '24px', fontStyle: 'bold', color: '#bdfbff',
      shadow: { offsetX: 0, offsetY: 0, color: '#2ff3ff', blur: 20, fill: true }
    }).setOrigin(0.5);
    var sub = this.add.text(W / 2, 0, 'PICK ONE CARD \u00B7 IT LASTS FOR THE WHOLE RUN', {
      fontFamily: MONO, fontSize: '9px', fontStyle: 'bold', color: '#7ea6bd'
    }).setOrigin(0.5);
    layer.add([dim, head, sub]);

    this.cardSlots = [];
    for (var i = 0; i < 3; i++) {
      var g = this.add.graphics();
      var icon = this.add.graphics();
      var name = this.add.text(0, 0, '', {
        fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#eafcff'
      }).setOrigin(0, 0.5);
      var desc = this.add.text(0, 0, '', {
        fontFamily: MONO, fontSize: '10px', color: '#9fc0d4'
      }).setOrigin(0, 0.5);
      var tag = this.add.text(0, 0, 'TAP', {
        fontFamily: MONO, fontSize: '8px', fontStyle: 'bold', color: '#5f8ba3'
      }).setOrigin(1, 0.5);
      layer.add([g, icon, name, desc, tag]);
      this.cardSlots.push({ g: g, icon: icon, name: name, desc: desc, tag: tag, cx: W / 2, cy: 0, w: W - 48, h: 104 });
    }

    this.cardFoot = this.add.text(W / 2, 0, '', {
      fontFamily: MONO, fontSize: '9px', fontStyle: 'bold', color: '#5f8ba3'
    }).setOrigin(0.5);
    layer.add(this.cardFoot);

    this.cardLayer = layer;
    this.cardPickerOpen = false;
    this.cardPickCb = null;
    this.cardOffer = [];
    this.layoutCardPicker();
  };

  GameScene.prototype.layoutCardPicker = function () {
    if (!this.cardLayer) return;
    var h = this.H;
    var ch = 104, gap = 14;
    var total = 3 * ch + 2 * gap;
    var y0 = h / 2 - total / 2 + 8;
    this.cardHeadY = y0 - 62;
    this.cardSubY = y0 - 38;
    this.cardLayer.list[1].setPosition(W / 2, this.cardHeadY);
    this.cardLayer.list[2].setPosition(W / 2, this.cardSubY);
    for (var i = 0; i < this.cardSlots.length; i++) {
      var c = this.cardSlots[i];
      c.cy = y0 + i * (ch + gap) + ch / 2;
      c.w = W - 48;
      c.h = ch;
    }
    if (this.cardFoot) this.cardFoot.setPosition(W / 2, y0 + total + 24);
    if (this.cardPickerOpen) this.paintCardPicker();
  };

  GameScene.prototype.paintCardPicker = function () {
    if (!this.cardSlots) return;
    var owned = state.cards;
    for (var i = 0; i < 3; i++) {
      var c = this.cardSlots[i];
      var id = this.cardOffer[i];
      var def = BY_ID[id];
      if (!def) continue;
      var x = c.cx, y = c.cy, w = c.w, h = c.h;
      var col = def.col;
      c.g.clear();
      c.g.fillStyle(0x0c0e12, 0.98);
      c.g.fillRoundedRect(x - w / 2, y - h / 2, w, h, 14);
      c.g.lineStyle(1.6, col, 0.9);
      c.g.strokeRoundedRect(x - w / 2, y - h / 2, w, h, 14);
      c.g.fillStyle(col, 0.9);
      c.g.fillRoundedRect(x - w / 2 + 1, y - h / 2 + 12, 3, h - 24, 1.5);
      drawIcon(c.icon, id, x - w / 2 + 46, y, col);
      var stack = 0;
      for (var k = 0; k < owned.length; k++) if (owned[k] === id) stack++;
      c.name.setText(def.name + (stack > 0 ? '  \u00D7' + (stack + 1) : ''))
        .setPosition(x - w / 2 + 84, y - 18);
      c.desc.setText(def.desc).setPosition(x - w / 2 + 84, y + 8);
      c.tag.setText('TAP').setPosition(x + w / 2 - 14, y - h / 2 + 16);
    }
    var n = state.cards.length;
    this.cardFoot.setText('RUN CARDS: ' + n);
  };

  GameScene.prototype.showCardPicker = function (offer, level, onPick) {
    this.buildCardPicker();
    this.cardOffer = offer.slice(0, 3);
    this.cardPickCb = onPick;
    this.cardPickerLevel = level;
    this.cardPickerOpen = true;
    this.paused = true;
    if (this.resultLayer) this.resultLayer.setVisible(false);
    this.setGroup('result', false);
    this.paintCardPicker();
    this.layoutCardPicker();
    this.cardLayer.setVisible(true).setAlpha(0);
    this.tweens.killTweensOf(this.cardLayer);
    this.tweens.add({ targets: this.cardLayer, alpha: 1, duration: 160 });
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
  };

  GameScene.prototype.clickCardPicker = function (p) {
    if (!this.cardPickerOpen) return false;
    for (var i = 0; i < this.cardSlots.length; i++) {
      var c = this.cardSlots[i];
      if (Math.abs(p.x - c.cx) <= c.w / 2 && Math.abs(p.y - c.cy) <= c.h / 2) {
        var id = this.cardOffer[i];
        var cb = this.cardPickCb;
        if (!id || !cb) return true;
        this.audio.card();
        this.hideCardPicker();
        cb(id);
        return true;
      }
    }
    return true;
  };

  /* ------------------------------------------------------------ run wiring --- */

  GameScene.prototype.pickCard = function (id, level) {
    if (id === 'life') {
      if (state.cards.indexOf('life') < 0) state.cards.push('life');
    } else {
      state.cards.push(id);
    }
    state.level = level;
    state.pending = null;
    save(state);
    this._cardSkip = true;
    this.startLevel(level);
  };

  var baseStartLevel = GameScene.prototype.startLevel;
  GameScene.prototype.startLevel = function (n) {
    if (this._cardSkip) {
      this._cardSkip = false;
      return baseStartLevel.call(this, n);
    }
    if (!n) return baseStartLevel.call(this, n);

    var self = this;
    var advance = this.mode === 'over' && this.levelDone &&
      this.resultLayer && this.resultLayer.visible && n === this.levelNum + 1;

    if (advance) {
      if (this.gateLayer || this.introCard || isNewGalaxy(n)) {
        state.level = n;
        state.pending = null;
        save(state);
        return baseStartLevel.call(this, n);
      }
      var offer = makeOffer(state.cards);
      state.pending = { from: n - 1, offer: offer };
      save(state);
      this.showCardPicker(offer, n, function (id) { self.pickCard(id, n); });
      return;
    }

    if (!state.level || (state.level !== n && state.level !== n - 1)) {
      state = blank(n);
      save(state);
    } else if (state.level === n) {
      if (state.pending) {
        state.pending = null;
        save(state);
      }
    }

    var blocked = !!(this.gateLayer || this.introCard);
    if (!blocked && state.pending && state.pending.from === n - 1) {
      var saved = state.pending.offer;
      this.showCardPicker(saved, n, function (id) { self.pickCard(id, n); });
      return;
    }
    if (!blocked && state.level === n - 1) {
      var fresh = makeOffer(state.cards);
      state.pending = { from: n - 1, offer: fresh };
      save(state);
      this.showCardPicker(fresh, n, function (id) { self.pickCard(id, n); });
      return;
    }
    if (state.pending) {
      state.pending = null;
      save(state);
    }

    state.level = n;
    save(state);
    return baseStartLevel.call(this, n);
  };

  var baseLayout = GameScene.prototype.layout;
  GameScene.prototype.layout = function () {
    baseLayout.call(this);
    if (this.cardLayer) this.layoutCardPicker();
  };

  var baseShowMenu = GameScene.prototype.showMenu;
  GameScene.prototype.showMenu = function () {
    if (this.cardPickerOpen) this.hideCardPicker();
    return baseShowMenu.apply(this, arguments);
  };
})(window.LDD);
