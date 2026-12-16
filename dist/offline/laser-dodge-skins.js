/* ============================================================================
 *  LASER DODGE & DASH — skins, coins and ship upgrades
 *  Five ships (the last is a boss reward) and three upgrade lines bought with
 *  coins. Everything is saved, so purchases survive a reload.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var FONT = LDD.FONT;
  var MONO = LDD.MONO;
  var GameScene = LDD.GameScene;

  GameScene.prototype.buildSkins = function () {
    var self = this;
    var layer = this.add.container(0, 0).setDepth(65).setVisible(false);

    var dim = this.add.graphics();
    dim.fillStyle(COL.ink, 0.95);
    dim.fillRect(0, -1200, W, 3000);
    layer.add(dim);

    var panel = this.add.graphics();
    panel.fillStyle(COL.panel, 0.98);
    panel.fillRoundedRect(16, 16, W - 32, 628, 20);
    panel.lineStyle(2, COL.cyan, 0.45);
    panel.strokeRoundedRect(16, 16, W - 32, 628, 20);
    layer.add(panel);

    var title = this.add.text(W / 2, 40, 'SKINS & COINS', {
      fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#eafcff',
      shadow: { offsetX: 0, offsetY: 0, color: '#2ff3ff', blur: 16, fill: true }
    }).setOrigin(0.5);

    var coins = this.add.text(W / 2, 68, 'COINS  0', {
      fontFamily: MONO, fontSize: '14px', color: '#e0b44d'
    }).setOrigin(0.5);

    var ships = this.add.text(36, 88, 'SHIPS', {
      fontFamily: MONO, fontSize: '10px', color: '#5f8ba3'
    });

    layer.add([title, coins, ships]);

    this.skinsLayer = layer;
    this.skinsCoinsText = coins;
    this.skinCards = [];

    var positions = [
      { x: 104, y: 158 }, { x: 286, y: 158 },
      { x: 104, y: 208 }, { x: 286, y: 208 },
      { x: 104, y: 258 }, { x: 286, y: 258 },
      { x: 104, y: 308 }, { x: 286, y: 308 }
    ];
    this.skinPage = 0;

    for (var i = 0; i < LDD.SKINS.length; i++) {
      var sk = LDD.SKINS[i];
      if (sk.showroom || LDD.isHiddenSkin(sk)) continue;
      var slot = this.skinCards.length;
      var pos = positions[slot % 8];
      var cw = 176;
      var ch = 48;
      var x0 = pos.x - cw / 2;
      var y0 = pos.y - ch / 2;

      var g = this.add.graphics();
      var name = this.add.text(x0 + 54, pos.y - 16, (sk.tier ? 'T' + sk.tier + ' ' : '') + sk.name, {
        fontFamily: FONT, fontSize: '13px', fontStyle: 'bold', color: '#eafcff'
      }).setOrigin(0, 0.5);

      var stats = this.add.text(x0 + 54, pos.y + 0, '', {
        fontFamily: MONO, fontSize: '8px', color: '#7ea6bd'
      }).setOrigin(0, 0.5);

      var state = this.add.text(x0 + 54, pos.y + 14, '', {
        fontFamily: MONO, fontSize: '9px', fontStyle: 'bold', color: '#9fc0d4'
      }).setOrigin(0, 0.5);

      var swatch = this.add.graphics();
      swatch.fillStyle(sk.body, 0.16);
      swatch.fillCircle(x0 + 27, pos.y, 21);
      swatch.fillStyle(sk.body, 0.95);
      swatch.fillCircle(x0 + 27, pos.y, 9);
      swatch.lineStyle(2, sk.core, 1);
      swatch.strokeCircle(x0 + 27, pos.y, 14);

      layer.add([g, swatch, name, stats, state]);

      this.skinCards.push({
        id: sk.id, skin: sk, page: Math.floor(slot / 8), x0: x0, y0: y0, w: cw, h: ch,
        g: g, name: name, stats: stats, state: state, swatch: swatch
      });
    }

    // page arrows for the 17-ship hangar
    this.skinPageG = this.add.graphics();
    this.skinPageText = this.add.text(W / 2, 348, '1 / 3', {
      fontFamily: MONO, fontSize: '9px', color: '#9fc0d4'
    }).setOrigin(0.5);
    layer.add([this.skinPageG, this.skinPageText]);
    this.skinPageBtns = [
      { x: 52, y: 336, w: 44, h: 24, dir: -1 },
      { x: W - 96, y: 336, w: 44, h: 24, dir: 1 }
    ];

    var upHead = this.add.text(36, 368, 'UPGRADES', {
      fontFamily: MONO, fontSize: '10px', color: '#5f8ba3'
    });
    layer.add(upHead);

    this.upRows = [];
    for (var u = 0; u < LDD.UPGRADES.length; u++) {
      var up = LDD.UPGRADES[u];
      var ry = 386 + u * 40;
      var ug = this.add.graphics();
      var un = this.add.text(44, ry + 8, up.name, {
        fontFamily: MONO, fontSize: '12px', color: '#dff6ff', fontStyle: 'bold'
      });
      var ud = this.add.text(44, ry + 24, up.note, {
        fontFamily: MONO, fontSize: '8.5px', color: '#6d92a8'
      });
      var uprice = this.add.text(W - 44, ry + 16, '', {
        fontFamily: MONO, fontSize: '11px', color: '#e0b44d'
      }).setOrigin(1, 0.5);
      var upips = this.add.graphics();

      layer.add([ug, un, ud, uprice, upips]);
      this.upRows.push({
        id: up.id, g: ug, pips: upips, price: uprice,
        x: 36, y: ry, w: W - 72, h: 38
      });
    }

    this.shakeBtn = this.addButton(layer, 'SHAKE: ON', W / 2, 524, 176, 26, function () {
      LDD.safeSet('laserdash.shake.v1', LDD.shakeOn() ? '0' : '1');
      self.shakeBtn.t.setText('SHAKE: ' + (LDD.shakeOn() ? 'ON' : 'OFF'));
      LDD.audio.ui();
    }, { size: 10 });
    this.shakeBtn.group = 'skins';

    this.skinsBack = this.addButton(layer, 'BACK', W / 2, 560, 160, 38, function () {
      self.closeSkins();
    }, { size: 14 });
    this.skinsBack.group = 'skins';

    this.showroomBtn = this.addButton(layer, 'SHOWROOM', W / 2, 606, 160, 30, function () {
      self.openShowroom();
    }, { size: 11, color: COL.violet });
    this.showroomBtn.group = 'skins';

    this.setGroup('skins', false);

    this.buildShowroom();
    this.paintSkins();
  };

  GameScene.prototype.paintSkins = function () {
    var i;
    var pages = Math.max(1, Math.ceil(this.skinCards.length / 8));
    this.skinPage = Math.max(0, Math.min(pages - 1, this.skinPage || 0));
    for (i = 0; i < this.skinCards.length; i++) {
      var c = this.skinCards[i];
      var sk = c.skin;
      var shown = c.page === this.skinPage;
      c.g.setVisible(shown);
      c.name.setVisible(shown);
      c.stats.setVisible(shown);
      c.state.setVisible(shown);
      c.swatch.setVisible(shown);
      if (!shown) continue;
      var isOwned = LDD.skinOwned(sk.id);
      var isOn = LDD.profile.equipped === sk.id;

      c.g.clear();
      c.g.fillStyle(isOn ? sk.body : 0x081a28, isOn ? 0.14 : 0.85);
      c.g.fillRoundedRect(c.x0, c.y0, c.w, c.h, 14);
      c.g.lineStyle(isOn ? 2.5 : 1.2, isOn ? sk.body : 0x1d4a5c, isOn ? 1 : 0.85);
      c.g.strokeRoundedRect(c.x0, c.y0, c.w, c.h, 14);

      if (isOn) {
        c.state.setText('EQUIPPED').setColor('#eafcff');
      } else if (isOwned) {
        c.state.setText('TAP TO EQUIP').setColor('#9fc0d4');
      } else if (sk.boss) {
        c.state.setText('BOSS REWARD').setColor('#b47bff');
      } else {
        c.state.setText('BUY').setColor('#e0b44d');
      }

      c.stats.setText(
        'HP +' + (sk.hull || 0) + '  SHD ' + (100 + (sk.hull || 0)) + '  WPN x' + (sk.shots || 1) +
        (sk.price ? ('   ' + sk.price + ' C') : '')
      ).setColor('#7ea6bd');
    }

    for (i = 0; i < this.upRows.length; i++) {
      var r = this.upRows[i];
      var lvl = LDD.upgLevel(r.id);
      var price = LDD.upgPrice(r.id);

      r.g.clear();
      r.g.fillStyle(0x081a28, 0.9);
      r.g.fillRoundedRect(r.x, r.y, r.w, r.h, 10);
      r.g.lineStyle(1.2, lvl > 0 ? COL.cyan : 0x1d4a5c, lvl > 0 ? 0.7 : 0.6);
      r.g.strokeRoundedRect(r.x, r.y, r.w, r.h, 10);

      r.pips.clear();
      for (var p = 0; p < 3; p++) {
        var px = r.x + 196 + p * 17;
        r.pips.fillStyle(p < lvl ? COL.cyan : 0x14303f, 1);
        r.pips.fillRoundedRect(px, r.y + 13, 12, 12, 3);
        r.pips.lineStyle(1, p < lvl ? COL.ice : 0x24566d, 0.8);
        r.pips.strokeRoundedRect(px, r.y + 13, 12, 12, 3);
      }

      r.price.setText(price ? price + ' COINS' : 'MAX')
        .setColor(price ? '#e0b44d' : '#5f8ba3');
    }

    this.skinsCoinsText.setText('COINS  ' + LDD.profile.coins);
    if (this.skinPageG) {
      var pg = this.skinPageG;
      pg.clear();
      for (var b = 0; b < this.skinPageBtns.length; b++) {
        var pb = this.skinPageBtns[b];
        var on = b === 0 ? this.skinPage > 0 : this.skinPage < pages - 1;
        pg.fillStyle(0x081a28, 0.9);
        pg.fillRoundedRect(pb.x, pb.y, pb.w, pb.h, 7);
        pg.lineStyle(1.2, on ? COL.cyan : 0x1d4a5c, on ? 0.9 : 0.6);
        pg.strokeRoundedRect(pb.x, pb.y, pb.w, pb.h, 7);
        pg.lineStyle(2, on ? COL.ice : 0x24566d, 1);
        var mx = pb.x + pb.w / 2;
        var my = pb.y + pb.h / 2;
        pg.beginPath();
        pg.moveTo(mx + 3 * pb.dir, my - 5);
        pg.lineTo(mx - 3 * pb.dir, my);
        pg.lineTo(mx + 3 * pb.dir, my + 5);
        pg.strokePath();
      }
      this.skinPageText.setText((this.skinPage + 1) + ' / ' + pages);
    }
    if (this.shakeBtn) {
      this.shakeBtn.t.setText('SHAKE: ' + (LDD.shakeOn() ? 'ON' : 'OFF'));
    }
  };

  GameScene.prototype.setSkinsVisible = function (on) {
    this.skinsLayer.setVisible(on);
    this.setGroup('skins', on);
  };

  GameScene.prototype.openSkins = function () {
    this.skinsOpen = true;
    this.setButtons(false);
    this.paintSkins();
    this.setSkinsVisible(true);
  };

  GameScene.prototype.hideSkins = function () {
    this.skinsOpen = false;
    if (this.skinsLayer) this.setSkinsVisible(false);
  };

  GameScene.prototype.closeSkins = function () {
    this.hideSkins();
    this.setButtons(true);
    this.refreshMenu();
  };

  GameScene.prototype.placeSkins = function () {
    if (this.skinsLayer) this.skinsLayer.y = this.uiOff;
  };

  GameScene.prototype.clickSkins = function (p) {
    var py = p.y - this.uiOff;
    var i;

    for (i = 0; i < this.skinPageBtns.length; i++) {
      var pb = this.skinPageBtns[i];
      if (p.x >= pb.x && p.x <= pb.x + pb.w && py >= pb.y && py <= pb.y + pb.h) {
        this.skinPage += pb.dir;
        LDD.audio.ui();
        this.paintSkins();
        return;
      }
    }

    for (i = 0; i < this.skinCards.length; i++) {
      var c = this.skinCards[i];
      if (c.page !== this.skinPage) continue;
      if (p.x >= c.x0 && p.x <= c.x0 + c.w && py >= c.y0 && py <= c.y0 + c.h) {
        this.pickSkin(c.id);
        return;
      }
    }

    for (i = 0; i < this.upRows.length; i++) {
      var r = this.upRows[i];
      if (p.x >= r.x && p.x <= r.x + r.w && py >= r.y && py <= r.y + r.h) {
        this.pickUpgrade(r.id);
        return;
      }
    }

    this.clickButtons(p, this.uiOff);
  };

  GameScene.prototype.pickSkin = function (id) {
    var sk = LDD.getSkin(id);
    if (!sk || LDD.isHiddenSkin(sk)) return;

    if (LDD.profile.equipped === id) {
      LDD.audio.ui();
      return;
    }

    if (LDD.skinOwned(id)) {
      LDD.equipSkin(id);
      this.applySkin();
      LDD.audio.ui();
      this.paintSkins();
      return;
    }

    if (sk.boss) {
      LDD.audio.close();
      this.showPopup(W / 2, 520 + this.uiOff, 'BEAT WAVE 5 TO UNLOCK', COL.violet);
      return;
    }

    if (LDD.buySkin(id)) {
      this.applySkin();
      LDD.audio.coin();
      this.paintSkins();
      this.showPopup(W / 2, 520 + this.uiOff, sk.name + ' READY', sk.body);
      return;
    }

    var need = sk.price - LDD.profile.coins;
    LDD.audio.close();
    this.showPopup(W / 2, 520 + this.uiOff, 'NEED ' + need + ' MORE', COL.laser);
  };

  GameScene.prototype.pickUpgrade = function (id) {
    var price = LDD.upgPrice(id);
    if (!price) {
      LDD.audio.close();
      this.showPopup(W / 2, 520 + this.uiOff, 'MAX LEVEL', COL.steel);
      return;
    }
    if (LDD.buyUpgrade(id)) {
      LDD.audio.power();
      if (this.mode !== 'play') this.shieldMax = LDD.shieldMax();
      this.paintSkins();
      this.showPopup(W / 2, 520 + this.uiOff, 'UPGRADED', COL.cyan);
      return;
    }
    LDD.audio.close();
    this.showPopup(W / 2, 520 + this.uiOff, 'NEED ' + (price - LDD.profile.coins) + ' MORE', COL.laser);
  };
  /* ------------------------------------------------------------- showroom -- */

  GameScene.prototype.buildShowroom = function () {
    var self = this;
    var layer = this.add.container(0, 0).setDepth(66).setVisible(false);

    var dim = this.add.graphics();
    dim.fillStyle(COL.ink, 0.95);
    dim.fillRect(0, -1200, W, 3000);
    layer.add(dim);

    var panel = this.add.graphics();
    panel.fillStyle(COL.panel, 0.98);
    panel.fillRoundedRect(16, 16, W - 32, 628, 20);
    panel.lineStyle(2, COL.violet, 0.45);
    panel.strokeRoundedRect(16, 16, W - 32, 628, 20);
    layer.add(panel);

    var title = this.add.text(W / 2, 40, 'SHOWROOM', {
      fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#eafcff',
      shadow: { offsetX: 0, offsetY: 0, color: '#9d4edd', blur: 16, fill: true }
    }).setOrigin(0.5);
    var coins = this.add.text(W / 2, 68, 'COINS  0', {
      fontFamily: MONO, fontSize: '14px', color: '#e0b44d'
    }).setOrigin(0.5);
    layer.add([title, coins]);
    this.showroomCoinsText = coins;

    this.showroomCards = [];
    var positions = [
      { x: 104, y: 150 }, { x: 286, y: 150 },
      { x: 104, y: 260 }, { x: 286, y: 260 },
      { x: 104, y: 370 }, { x: 286, y: 370 }
    ];

    var showroomSkins = [];
    for (var i = 0; i < LDD.SKINS.length; i++) if (LDD.SKINS[i].showroom) showroomSkins.push(LDD.SKINS[i]);

    for (var j = 0; j < showroomSkins.length; j++) {
      var sk = showroomSkins[j];
      var pos = positions[j % positions.length];
      var cw = 176, ch = 96;
      var x0 = pos.x - cw / 2, y0 = pos.y - ch / 2;
      var g = this.add.graphics();
      var name = this.add.text(x0 + 8, pos.y - 30, sk.name, {
        fontFamily: FONT, fontSize: '11px', fontStyle: 'bold', color: '#eafcff'
      }).setOrigin(0, 0.5);
      var stats = this.add.text(x0 + 8, pos.y - 10, '', {
        fontFamily: MONO, fontSize: '8px', color: '#7ea6bd'
      }).setOrigin(0, 0.5);
      var cond = this.add.text(x0 + 8, pos.y + 6, '', {
        fontFamily: MONO, fontSize: '8px', color: '#9fc0d4'
      }).setOrigin(0, 0.5);
      var state = this.add.text(pos.x, pos.y + 34, '', {
        fontFamily: MONO, fontSize: '10px', fontStyle: 'bold', color: '#e0b44d'
      }).setOrigin(0.5);
      var swatch = this.add.graphics();
      swatch.fillStyle(sk.body, 0.16);
      swatch.fillCircle(x0 + 27, pos.y - 30, 16);
      swatch.fillStyle(sk.body, 0.95);
      swatch.fillCircle(x0 + 27, pos.y - 30, 7);
      swatch.lineStyle(2, sk.core, 1);
      swatch.strokeCircle(x0 + 27, pos.y - 30, 11);

      layer.add([g, swatch, name, stats, cond, state]);
      this.showroomCards.push({
        id: sk.id, skin: sk, x0: x0, y0: y0, w: cw, h: ch,
        g: g, name: name, stats: stats, cond: cond, state: state, swatch: swatch
      });
    }

    this.showroomBack = this.addButton(layer, 'BACK', W / 2, 560, 160, 38, function () {
      self.closeShowroom();
    }, { size: 14 });
    this.showroomBack.group = 'showroom';
    this.setGroup('showroom', false);

    this.showroomLayer = layer;
    this.paintShowroom();
  };

  GameScene.prototype.paintShowroom = function () {
    var i;
    if (this.showroomCoinsText) this.showroomCoinsText.setText('COINS  ' + LDD.profile.coins);
    for (i = 0; i < this.showroomCards.length; i++) {
      var c = this.showroomCards[i];
      var sk = c.skin;
      var reached = (LDD.levelsGot().unlocked || 1) >= (sk.unlockLevel || 1);
      var owned = LDD.skinOwned(sk.id);
      var equipped = LDD.profile.equipped === sk.id;

      c.g.clear();
      c.g.fillStyle(equipped ? sk.body : 0x081a28, equipped ? 0.14 : 0.85);
      c.g.fillRoundedRect(c.x0, c.y0, c.w, c.h, 14);
      c.g.lineStyle(equipped ? 2.5 : 1.2, equipped ? sk.body : 0x1d4a5c, equipped ? 1 : 0.85);
      c.g.strokeRoundedRect(c.x0, c.y0, c.w, c.h, 14);

      c.stats.setText('HP +' + (sk.hull || 0) + '  SHD ' + (100 + (sk.hull || 0)) + '  WPN x' + (sk.shots || 1)).setColor('#7ea6bd');
      c.cond.setText(reached ? 'UNLOCKED AT LVL ' + sk.unlockLevel : 'REACH LEVEL ' + sk.unlockLevel).setColor(reached ? '#9dff6b' : '#ff8aa6');

      if (equipped) {
        c.state.setText('EQUIPPED').setColor('#eafcff');
      } else if (owned) {
        c.state.setText('TAP TO USE').setColor('#9fc0d4');
      } else if (reached) {
        c.state.setText('WATCH AD TO UNLOCK').setColor('#ffb800');
      } else {
        c.state.setText('LOCKED').setColor('#ff2d55');
      }
    }
  };

  GameScene.prototype.setShowroomVisible = function (on) {
    if (this.showroomLayer) this.showroomLayer.setVisible(on);
    this.setGroup('showroom', on);
  };

  GameScene.prototype.openShowroom = function () {
    this.showroomOpen = true;
    this.skinsOpen = false;
    if (this.skinsLayer) this.setSkinsVisible(false);
    this.paintShowroom();
    this.setShowroomVisible(true);
  };

  GameScene.prototype.closeShowroom = function () {
    this.showroomOpen = false;
    if (this.showroomLayer) this.setShowroomVisible(false);
    if (this.skinsLayer) this.setSkinsVisible(true);
    this.paintSkins();
  };

  GameScene.prototype.placeShowroom = function () {
    if (this.showroomLayer) this.showroomLayer.y = this.uiOff;
  };

  var basePlaceSkins = GameScene.prototype.placeSkins;
  GameScene.prototype.placeSkins = function () {
    basePlaceSkins.call(this);
    if (typeof this.placeShowroom === 'function') this.placeShowroom();
  };

  GameScene.prototype.clickShowroom = function (p) {
    var py = p.y - this.uiOff;
    for (var i = 0; i < this.showroomCards.length; i++) {
      var c = this.showroomCards[i];
      if (p.x >= c.x0 && p.x <= c.x0 + c.w && py >= c.y0 && py <= c.y0 + c.h) {
        this.pickShowroom(c.id);
        return;
      }
    }
    this.clickButtons(p, this.uiOff);
  };

  GameScene.prototype.pickShowroom = function (id) {
    var sk = LDD.getSkin(id);
    if (!sk) return;
    var reached = (LDD.levelsGot().unlocked || 1) >= (sk.unlockLevel || 1);
    if (LDD.profile.equipped === id) { LDD.audio.ui(); return; }
    if (LDD.skinOwned(id)) {
      LDD.equipSkin(id);
      this.applySkin();
      LDD.audio.ui();
      this.paintShowroom();
      this.showPopup(W / 2, 520 + this.uiOff, sk.name + ' READY', sk.body);
      return;
    }
    if (!reached) {
      LDD.audio.close();
      this.showPopup(W / 2, 520 + this.uiOff, 'REACH LEVEL ' + sk.unlockLevel, COL.laser);
      return;
    }
    // fake ad unlock
    if (LDD.unlockSkin(id)) {
      LDD.equipSkin(id);
      this.applySkin();
      LDD.audio.coin();
      this.paintShowroom();
      this.showPopup(W / 2, 520 + this.uiOff, sk.name + ' UNLOCKED', sk.body);
      return;
    }
    LDD.audio.close();
  };

})(window.LDD);
