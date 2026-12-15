/* ============================================================================
 *  LASER DODGE & DASH — galaxy intro and the galaxy gate
 *  The gate has two steps: a short rewarded ad (Poki SDK when it exists, a
 *  5-second placeholder otherwise) and the new ship for that galaxy. Nothing
 *  is ever blocked: a missing SDK, an ad error or too few coins all let the
 *  player go on. State: laserdash.galaxy.v1 (intro, gate, seen).
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var FONT = LDD.FONT;
  var MONO = LDD.MONO;
  var GameScene = LDD.GameScene;

  var DEPTH = 95;

  /* ------------------------------------------------------------ Poki stub --- */

  /** Calls the real rewarded ad if present. Resolves true on success or error. */
  LDD.rewardedAd = function () {
    return new Promise(function (resolve) {
      var sdk = window.PokiSDK;
      if (!sdk || typeof sdk.rewardedBreak !== 'function') {
        resolve(true);
        return;
      }
      var settled = false;
      var finish = function () {
        if (settled) return;
        settled = true;
        resolve(true);
      };
      // Never wait forever, even if the SDK forgets a callback.
      setTimeout(finish, 15000);
      try {
        var p = sdk.rewardedBreak({
          adStarted: function () {},
          adFinished: finish,
          adFailed: finish
        });
        if (p && typeof p.then === 'function') p.then(finish, finish);
      } catch (e) {
        finish();
      }
    });
  };

  /* --------------------------------------------------------------- helpers --- */

  function coinLine(scene, x, y) {
    return scene.add.text(x, y, 'COINS ' + LDD.fmt(LDD.profile.coins), {
      fontFamily: MONO, fontSize: '9px', color: '#ffd257'
    }).setOrigin(0.5);
  }

  function shipEdge(sk) {
    if (!sk) return 'NO BONUS';
    var out = [];
    if (sk.hull) out.push('+' + sk.hull + ' HULL');
    if (sk.fire) out.push('+' + Math.round(sk.fire * 100) + '% FIRE RATE');
    return out.length ? out.join('  \u00B7  ') : 'NO BONUS';
  }

  function shipPitch(sk) {
    if (!sk) return '';
    if (sk.hull && sk.fire) return 'Tougher hull and faster guns than the last galaxy ship.';
    if (sk.hull) return 'Its hull takes more hits than any earlier galaxy ship.';
    if (sk.fire) return 'Its guns fire faster than any earlier galaxy ship.';
    return '';
  }

  /* --------------------------------------------------------- galaxy intro --- */

  GameScene.prototype.showGalaxyIntro = function (g) {
    if (this.introCard || g < 1 || g > 10) return;
    var d = LDD.galaxyDef(g);
    var self = this;
    var layer = this.add.container(0, this.uiOff).setDepth(DEPTH);
    var gfx = this.add.graphics();
    gfx.fillStyle(0x02050c, 0.9);
    gfx.fillRect(0, -200, W, 1200);
    gfx.fillStyle(0x050d16, 0.99);
    gfx.fillRoundedRect(18, 120, W - 36, 380, 18);
    gfx.lineStyle(1.6, COL.gold, 0.85);
    gfx.strokeRoundedRect(18, 120, W - 36, 380, 18);
    layer.add(gfx);
    layer.add(this.add.text(W / 2, 158, 'GALAXY ' + g, {
      fontFamily: MONO, fontSize: '10px', color: '#9fd8e8'
    }).setOrigin(0.5));
    layer.add(this.add.text(W / 2, 196, d.name, {
      fontFamily: FONT, fontSize: '24px', fontStyle: 'bold', color: '#ffd166',
      shadow: { offsetX: 0, offsetY: 0, color: '#ffb800', blur: 14, fill: true },
      align: 'center', wordWrap: { width: W - 80 }
    }).setOrigin(0.5));
    layer.add(this.add.text(W / 2, 246, d.line, {
      fontFamily: MONO, fontSize: '9px', color: '#dbeafe', align: 'center',
      wordWrap: { width: W - 80 }
    }).setOrigin(0.5));
    layer.add(this.add.text(W / 2, 300, 'TIP', {
      fontFamily: MONO, fontSize: '8px', color: '#7ea6bd'
    }).setOrigin(0.5));
    layer.add(this.add.text(W / 2, 330, d.tip, {
      fontFamily: MONO, fontSize: '9px', color: '#9ddcf0', align: 'center',
      wordWrap: { width: W - 90 }
    }).setOrigin(0.5));
    layer.add(this.add.text(W / 2, 392, 'LEVELS ' + LDD.galaxyRange(g).from + '-' +
      LDD.galaxyRange(g).to + '  \u00B7  ' + LDD.galaxyRange(g).count + ' NODES', {
      fontFamily: MONO, fontSize: '8px', color: '#5f8ba3'
    }).setOrigin(0.5));

    var bg = this.add.graphics();
    bg.fillStyle(0x7a4a06, 0.95);
    bg.fillRoundedRect(W / 2 - 100, 430, 200, 36, 11);
    bg.lineStyle(1.4, COL.gold, 1);
    bg.strokeRoundedRect(W / 2 - 100, 430, 200, 36, 11);
    layer.add(bg);
    layer.add(this.add.text(W / 2, 448, 'ENTER', {
      fontFamily: FONT, fontSize: '13px', fontStyle: 'bold', color: '#ffe9b0'
    }).setOrigin(0.5));
    this.introBtn = { x: W / 2 - 100, y: 430, w: 200, h: 36, g: g };
    this.introCard = layer;   // self kept for the close hook
    this.introGalaxy = g;
  };

  /* ------------------------------------------------------------ gate shell --- */

  GameScene.prototype.openGate = function (g) {
    if (this.gateLayer || g < 2 || g > 10) return;
    this.gateGalaxy = g;
    this.gateStep = 1;
    this.buildGate();
    this.startGateAd();
  };

  GameScene.prototype.buildGate = function () {
    var self = this;
    var g = this.gateGalaxy;
    if (this.gateLayer) this.gateLayer.destroy(true);
    var layer = this.add.container(0, this.uiOff).setDepth(DEPTH);
    this.gateLayer = layer;

    var gfx = this.add.graphics();
    gfx.fillStyle(0x02050c, 0.92);
    gfx.fillRect(0, -200, W, 1200);
    gfx.fillStyle(0x050d16, 0.99);
    gfx.fillRoundedRect(14, 56, W - 28, 548, 18);
    gfx.lineStyle(1.6, COL.cyan, 0.8);
    gfx.strokeRoundedRect(14, 56, W - 28, 548, 18);
    gfx.fillStyle(0x081824, 1);
    gfx.fillRoundedRect(14, 56, W - 28, 46, 16);
    gfx.lineStyle(1, COL.gold, 0.5);
    gfx.lineBetween(28, 102, W - 28, 102);
    gfx.lineStyle(1.6, COL.steel, 0.9);
    gfx.strokeCircle(W - 32, 79, 14);
    gfx.lineBetween(W - 37, 74, W - 27, 84);
    gfx.lineBetween(W - 27, 74, W - 37, 84);
    layer.add(gfx);
    layer.add(this.add.text(28, 68, 'GALAXY GATE', {
      fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#e6fbff'
    }));
    layer.add(this.add.text(28, 86, 'GALAXY ' + g + ' \u00B7 ' + LDD.galaxyDef(g).name, {
      fontFamily: MONO, fontSize: '8px', color: '#7ea6bd'
    }));

    if (this.gateStep === 1) {
      var done = LDD.gateInfo(g).ad;
      layer.add(this.add.text(W / 2, 140, 'SUPPORT THE GAME', {
        fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#ffd166'
      }).setOrigin(0.5));
      layer.add(this.add.text(W / 2, 176,
        'A short ad keeps Laser Dodge & Dash free.\nNo ad? No problem. This gate opens anyway.', {
          fontFamily: MONO, fontSize: '9px', color: '#dbeafe', align: 'center',
          lineSpacing: 5, wordWrap: { width: W - 80 }
        }).setOrigin(0.5));
      this.gateCount = this.add.text(W / 2, 268, done ? 'READY' : '5', {
        fontFamily: FONT, fontSize: '52px', fontStyle: 'bold', color: '#bdfbff',
        shadow: { offsetX: 0, offsetY: 0, color: '#00f0ff', blur: 18, fill: true }
      }).setOrigin(0.5);
      layer.add(this.gateCount);
      layer.add(this.add.text(W / 2, 310, done ? 'AD ALREADY CLAIMED FOR THIS GATE' : 'AD PLAYING', {
        fontFamily: MONO, fontSize: '8px', color: '#7ea6bd'
      }).setOrigin(0.5));
      this.gateBtn = { x: 34, y: 452, w: W - 68, h: 42, on: !!done, label: done ? 'GO ON' : 'CLAIM AND GO ON' };
      layer.add(this.add.text(W / 2, 474, 'PLEASE WAIT', {
        fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: '#7f8fa3'
      }).setOrigin(0.5).setName('gateBtnLabel'));
      layer.add(this.add.text(W / 2, 560, 'THE GAME NEVER BLOCKS. THE GATE OPENS WHEN THE AD ENDS.', {
        fontFamily: MONO, fontSize: '7px', color: '#55707f', align: 'center',
        wordWrap: { width: W - 60 }
      }).setOrigin(0.5));
      this.paintGateBtn();
      if (done) this.gateAdReady = true;
    } else {
      var info = LDD.gateInfo(g);
      var sk = info.ship;
      layer.add(this.add.text(W / 2, 136, 'NEW SHIP', {
        fontFamily: MONO, fontSize: '9px', color: '#9fd8e8'
      }).setOrigin(0.5));
      layer.add(this.add.text(W / 2, 176, sk ? sk.name : 'SHIP', {
        fontFamily: FONT, fontSize: '28px', fontStyle: 'bold', color: '#eafcff',
        shadow: { offsetX: 0, offsetY: 0, color: '#00f0ff', blur: 16, fill: true }
      }).setOrigin(0.5));
      var sw = this.add.graphics();
      if (sk) {
        sw.fillStyle(sk.body, 0.18);
        sw.fillCircle(W / 2, 232, 26);
        sw.fillStyle(sk.body, 0.95);
        sw.fillCircle(W / 2, 232, 11);
        sw.lineStyle(2.2, sk.core, 1);
        sw.strokeCircle(W / 2, 232, 18);
      }
      layer.add(sw);
      layer.add(this.add.text(W / 2, 274, 'EDGE: ' + shipEdge(sk), {
        fontFamily: MONO, fontSize: '9px', color: '#9dff6b'
      }).setOrigin(0.5));
      layer.add(this.add.text(W / 2, 298, shipPitch(sk), {
        fontFamily: MONO, fontSize: '8px', color: '#9fc0d4', align: 'center',
        wordWrap: { width: W - 80 }
      }).setOrigin(0.5));
      var price = info.price;
      layer.add(this.add.text(W / 2, 334, info.owned ? 'OWNED' : 'PRICE ' + LDD.fmt(price) + ' COINS', {
        fontFamily: FONT, fontSize: '14px', fontStyle: 'bold', color: '#ffd257'
      }).setOrigin(0.5));
      layer.add(coinLine(this, W / 2, 360));
      this.gateBuy = !info.owned && LDD.profile.coins < price;
      layer.add(this.add.text(W / 2, 386, info.owned ? 'READY TO FLY' :
        this.gateBuy ? 'STILL SHORT: REPLAY LEVEL ' + (LDD.galaxyRange(g).from - 1) + ' FOR COINS' : 'TAP TO BUY', {
          fontFamily: MONO, fontSize: '8px',
          color: this.gateBuy ? '#ff9db8' : '#9dff6b', align: 'center',
          wordWrap: { width: W - 70 }
        }).setOrigin(0.5));

      this.gateBtn = { x: 34, y: 424, w: W - 68, h: 42, on: true,
        label: info.owned ? 'CONTINUE TO GALAXY ' + g : 'BUY FOR ' + LDD.fmt(price) + ' COINS' };
      layer.add(this.add.text(W / 2, 446, this.gateBtn.label, {
        fontFamily: FONT, fontSize: '13px', fontStyle: 'bold', color: '#ffe9b0'
      }).setOrigin(0.5).setName('gateBtnLabel'));
      this.gateBackBtn = { x: 34, y: 476, w: W - 68, h: 34 };
      layer.add(this.add.text(W / 2, 493, info.owned ? 'BACK TO MAP' : 'NOT NOW  \u00B7  BACK TO MAP', {
        fontFamily: FONT, fontSize: '11px', fontStyle: 'bold', color: '#9fb6c8'
      }).setOrigin(0.5));
      layer.add(this.add.text(W / 2, 556,
        'SHIPS STAY IN THE HANGAR. YOU CAN BUY THIS ONE LATER.', {
          fontFamily: MONO, fontSize: '7px', color: '#55707f', align: 'center',
          wordWrap: { width: W - 60 }
        }).setOrigin(0.5));
      this.paintGateBtn();
    }
  };

  GameScene.prototype.paintGateBtn = function () {
    if (!this.gateLayer) return;
    var b = this.gateBtn;
    var g = this.gateGfx;
    if (!g) {
      g = this.add.graphics();
      this.gateLayer.addAt(g, 1);
      this.gateGfx = g;
    }
    g.clear();
    g.fillStyle(b.on ? 0x7a4a06 : 0x0d1a26, 0.95);
    g.fillRoundedRect(b.x, b.y, b.w, b.h, 10);
    g.lineStyle(1.4, b.on ? COL.gold : 0x24384a, 0.95);
    g.strokeRoundedRect(b.x, b.y, b.w, b.h, 10);
    if (this.gateBackBtn) {
      var c = this.gateBackBtn;
      g.fillStyle(0x0b1928, 0.95);
      g.fillRoundedRect(c.x, c.y, c.w, c.h, 9);
      g.lineStyle(1, 0x24505f, 0.9);
      g.strokeRoundedRect(c.x, c.y, c.w, c.h, 9);
    }
    var lab = this.gateLayer.getByName('gateBtnLabel');
    if (lab) {
      lab.setText(b.on ? b.label : 'PLEASE WAIT').setColor(b.on ? '#ffe9b0' : '#7f8fa3');
    }
  };

  GameScene.prototype.startGateAd = function () {
    var self = this;
    var g = this.gateGalaxy;
    if (LDD.gateInfo(g).ad) { this.gateAdReady = true; this.paintGateBtn(); return; }
    this.gateAdReady = false;
    var left = 5;
    this.gateTimer = this.time.addEvent({
      delay: 1000, repeat: 4,
      callback: function () {
        left -= 1;
        if (self.gateCount) self.gateCount.setText(String(left));
        if (left <= 0) self.gateAdOver = true;
        self.tryGateReady();
      }
    });
    LDD.rewardedAd().then(function () {
      self.gateAdOver = true;
      self.tryGateReady();
    });
  };

  GameScene.prototype.tryGateReady = function () {
    if (!this.gateAdOver) return;
    this.gateAdReady = true;
    if (this.gateCount) this.gateCount.setText('READY');
    this.paintGateBtn();
  };

  GameScene.prototype.closeGate = function (openMap) {
    var g = this.gateGalaxy;
    LDD.markGateSeen(g);
    if (this.gateTimer) { this.gateTimer.remove(); this.gateTimer = null; }
    if (this.gateLayer) { this.gateLayer.destroy(true); this.gateLayer = null; }
    this.gateGfx = null;
    this.gateAdOver = false;
    this.gateAdReady = false;
    if (openMap) {
      this.openLevels();
      this.mapGalaxy = g;
      this.paintLevels();
    }
  };

  GameScene.prototype.closeIntro = function () {
    LDD.markIntro(this.introGalaxy);
    if (this.introCard) { this.introCard.destroy(true); this.introCard = null; }
    this.introBtn = null;
  };

  GameScene.prototype.clickGate = function (p) {
    var py = p.y - this.uiOff;
    if (this.introCard) {
      var ib = this.introBtn;
      if (ib && p.x >= ib.x && p.x <= ib.x + ib.w && py >= ib.y && py <= ib.y + ib.h) {
        this.audio.ui();
        this.closeIntro();
      }
      return;
    }
    if (Math.hypot(p.x - (W - 32), py - 79) <= 24) {
      this.audio.close();
      this.closeGate(true);
      return true;
    }
    var b = this.gateBtn;
    if (!b || p.x < b.x || p.x > b.x + b.w || py < b.y || py > b.y + b.h) {
      return false;
    }
    this.audio.ui();
    if (this.gateStep === 1) {
      if (!this.gateAdReady) return true;
      LDD.markGate(this.gateGalaxy, { ad: 1 });
      this.gateStep = 2;
      this.gateGfx = null;
      this.buildGate();
      return true;
    }
    var info = LDD.gateInfo(this.gateGalaxy);
    if (!info.owned) {
      if (LDD.profile.coins < info.price) {
        this.audio.close();
        LDD.toast(this, 'NEED ' + LDD.fmt(info.price - LDD.profile.coins) + ' MORE COINS', COL.laser);
        return true;
      }
      LDD.addCoins(-info.price);
      LDD.unlockSkin(info.ship.id);
      LDD.equipSkin(info.ship.id);
      LDD.markGate(this.gateGalaxy, { ship: 1, done: 1 });
      this.audio.mission();
      LDD.toast(this, info.ship.name + ' READY  \u00B7  ' + shipEdge(info.ship), COL.gold);
      this.gateGfx = null;
      this.buildGate();
      return true;
    }
    LDD.markGate(this.gateGalaxy, { done: 1 });
    this.closeGate(true);
    return true;
  };

  /* ----------------------------------------------------------------- hooks --- */

  var baseWin = GameScene.prototype.campaignWin;
  GameScene.prototype.campaignWin = function () {
    baseWin.call(this);
    var n = this.levelNum;
    var g = LDD.levelGalaxy(n);
    var r = LDD.galaxyRange(g);
    if (n !== r.to || g >= 10) return;
    var self = this;
    var next = g + 1;
    if (!LDD.galaxyUnlocked(next)) return;
    if (LDD.galaxySave().seen[next]) return;
    this.time.delayedCall(1400, function () {
      if (self.mode !== 'over' && self.mode !== 'menu') return;
      if (self.gateLayer) return;
      self.openGate(next);
    });
  };

  var baseShow = GameScene.prototype.showMenu;
  GameScene.prototype.showMenu = function () {
    baseShow.call(this);
    var self = this;
    var g = LDD.currentGalaxy();
    if (this.gateLayer || this.introCard) return;
    if (LDD.introPending(g)) {
      this.time.delayedCall(400, function () {
        if (self.mode === 'menu' && !self.introCard && !self.gateLayer && !self.levelsOpen) {
          self.showGalaxyIntro(g);
        }
      });
    }
  };
})(window.LDD);
