/* ============================================================================
 *  LASER DODGE & DASH — skins & coins screen
 *  Four ships, bought with coins earned in runs, missions and close calls.
 *  The choice is saved and re-applied on every reload.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var ARENA = LDD.ARENA;
  var COL = LDD.COL;
  var FONT = LDD.FONT;
  var MONO = LDD.MONO;
  var GameScene = LDD.GameScene;

  var CARD_W = 340;
  var CARD_H = 150;

  GameScene.prototype.buildSkins = function () {
    var self = this;
    var layer = this.add.container(0, 0).setDepth(65).setVisible(false);

    var dim = this.add.graphics();
    dim.fillStyle(COL.ink, 0.94);
    dim.fillRect(0, 0, W, W);
    layer.add(dim);

    var panel = this.add.graphics();
    panel.fillStyle(COL.panel, 0.97);
    panel.fillRoundedRect(46, 74, W - 92, W - 148, 22);
    panel.lineStyle(2, COL.cyan, 0.5);
    panel.strokeRoundedRect(46, 74, W - 92, W - 148, 22);
    layer.add(panel);

    var title = this.add.text(W / 2, 112, 'SKINS', {
      fontFamily: FONT, fontSize: '38px', fontStyle: 'bold', color: '#eafcff',
      shadow: { offsetX: 0, offsetY: 0, color: '#2ff3ff', blur: 18, fill: true }
    }).setOrigin(0.5);

    var coins = this.add.text(W / 2, 154, 'COINS  0', {
      fontFamily: MONO, fontSize: '18px', color: '#e0b44d'
    }).setOrigin(0.5);

    var hint = this.add.text(W / 2, 190, 'Earn coins from score, missions and close calls.', {
      fontFamily: MONO, fontSize: '13px', color: '#7ea6bd'
    }).setOrigin(0.5);

    layer.add([title, coins, hint]);

    this.skinsLayer = layer;
    this.skinsCoinsText = coins;
    this.skinCards = [];

    for (var i = 0; i < LDD.SKINS.length; i++) {
      var sk = LDD.SKINS[i];
      var col = i % 2;
      var row = Math.floor(i / 2);
      var cx = W / 2 + (col === 0 ? -CARD_W / 2 - 12 : CARD_W / 2 + 12);
      var cy = 300 + row * (CARD_H + 34);

      var g = this.add.graphics();
      var name = this.add.text(cx - CARD_W / 2 + 78, cy - 44, sk.name, {
        fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: '#eafcff'
      }).setOrigin(0, 0.5);

      var price = this.add.text(cx - CARD_W / 2 + 78, cy - 8, '', {
        fontFamily: MONO, fontSize: '14px', color: '#7ea6bd'
      }).setOrigin(0, 0.5);

      var state = this.add.text(cx - CARD_W / 2 + 78, cy + 26, '', {
        fontFamily: MONO, fontSize: '14px', fontStyle: 'bold', color: '#9fc0d4'
      }).setOrigin(0, 0.5);

      var swatch = this.add.graphics();
      swatch.fillStyle(sk.body, 0.18);
      swatch.fillCircle(cx - CARD_W / 2 + 40, cy, 30);
      swatch.fillStyle(sk.body, 0.95);
      swatch.fillCircle(cx - CARD_W / 2 + 40, cy, 14);
      swatch.lineStyle(3, sk.core, 1);
      swatch.strokeCircle(cx - CARD_W / 2 + 40, cy, 20);

      layer.add([g, swatch, name, price, state]);

      var zone = this.add.zone(cx, cy, CARD_W, CARD_H)
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true })
        .setDepth(66)
        .setVisible(false);
      zone.setData('skinId', sk.id);
      zone.on('pointerup', function () {
        self.pickSkin(this.getData('skinId'));
      });

      this.skinCards.push({
        skin: sk, cx: cx, cy: cy, g: g, price: price, state: state, zone: zone
      });
    }

    this.skinsBack = this.createButton('BACK', W - 132, function () {
      self.closeSkins();
    }, { w: 190, h: 52, size: 18 });
    this.skinsBack.container.setDepth(68);
    this.skinsBack.zone.setDepth(69);
    this.skinsBack.container.setVisible(false);
    this.skinsBack.zone.setVisible(false);
    this.skinsHint = this.add.text(W / 2, W - 196, 'Coins are saved on this device.', {
      fontFamily: MONO, fontSize: '12px', color: '#5f8ba3'
    }).setOrigin(0.5).setDepth(67).setVisible(false);
  };

  GameScene.prototype.paintSkinCard = function (card) {
    var g = card.g;
    var sk = card.skin;
    var isOwned = LDD.skinOwned(sk.id);
    var isOn = LDD.profile.equipped === sk.id;
    var x = card.cx - CARD_W / 2;
    var y = card.cy - CARD_H / 2;

    g.clear();
    g.fillStyle(isOn ? sk.body : 0x081a28, isOn ? 0.12 : 0.85);
    g.fillRoundedRect(x, y, CARD_W, CARD_H, 16);
    g.lineStyle(isOn ? 3 : 1.5, isOn ? sk.body : 0x1d4a5c, isOn ? 1 : 0.8);
    g.strokeRoundedRect(x, y, CARD_W, CARD_H, 16);

    if (isOn) {
      card.state.setText('EQUIPPED').setColor('#eafcff');
    } else if (isOwned) {
      card.state.setText('TAP TO EQUIP').setColor('#9fc0d4');
    } else {
      card.state.setText('BUY').setColor('#e0b44d');
    }

    card.price.setText(
      sk.price === 0 ? 'STARTER SHIP' :
        (isOwned ? 'OWNED' : sk.price + ' COINS')
    ).setColor(isOwned || sk.price === 0 ? '#7ea6bd' : '#e0b44d');
  };

  GameScene.prototype.refreshSkins = function () {
    this.skinsCoinsText.setText('COINS  ' + LDD.profile.coins);
    for (var i = 0; i < this.skinCards.length; i++) {
      this.paintSkinCard(this.skinCards[i]);
    }
  };

  GameScene.prototype.setSkinsVisible = function (on) {
    this.skinsLayer.setVisible(on);
    this.skinsBack.container.setVisible(on);
    this.skinsBack.zone.setVisible(on);
    this.skinsBack.zone.input.enabled = on;
    this.skinsHint.setVisible(on);
    for (var i = 0; i < this.skinCards.length; i++) {
      this.skinCards[i].zone.setVisible(on);
      this.skinCards[i].zone.input.enabled = on;
    }
  };

  GameScene.prototype.openSkins = function () {
    this.skinsOpen = true;
    this.setMenuButtons(false);
    this.refreshSkins();
    this.setSkinsVisible(true);
  };

  GameScene.prototype.closeSkins = function () {
    this.skinsOpen = false;
    this.setSkinsVisible(false);
    this.setMenuButtons(true);
    this.refreshMenu();
  };

  GameScene.prototype.pickSkin = function (id) {
    var sk = LDD.getSkin(id);
    if (!sk) return;

    if (LDD.profile.equipped === id) {
      LDD.audio.ui();
      return;
    }

    if (LDD.skinOwned(id)) {
      LDD.equipSkin(id);
      this.applySkin();
      LDD.audio.ui();
      this.refreshSkins();
      return;
    }

    if (LDD.buySkin(id)) {
      this.applySkin();
      LDD.audio.coin();
      this.refreshSkins();
      this.showPopup(this.skinsCoinsText.x, this.skinsCoinsText.y + 26,
        sk.name + ' READY', sk.body);
      return;
    }

    var need = sk.price - LDD.profile.coins;
    LDD.audio.close();
    this.showPopup(this.skinsCoinsText.x, this.skinsCoinsText.y + 26,
      'NEED ' + need + ' MORE', COL.laser);
  };

})(window.LDD);
