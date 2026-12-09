/* ============================================================================
 *  LASER DODGE & DASH — menus, buttons and every input path
 *  Buttons are drawn with Graphics and hit-tested by hand, which keeps touch
 *  and mouse working the same way. Layout uses a 390x660 base that is
 *  centred in the real window, so nothing ever sits under a phone notch.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var BASE_H = LDD.BASE_H;
  var COL = LDD.COL;
  var FONT = LDD.FONT;
  var MONO = LDD.MONO;
  var GameScene = LDD.GameScene;

  /* --------------------------------------------------------------- button -- */

  GameScene.prototype.addButton = function (layer, label, cx, cy, w, h, onClick, opts) {
    opts = opts || {};
    var color = opts.color || COL.cyan;
    var size = opts.size || 22;
    var g = this.add.graphics();
    var t = this.add.text(cx, cy, label, {
      fontFamily: FONT, fontSize: size + 'px', fontStyle: 'bold', color: '#eafcff'
    }).setOrigin(0.5);

    function paint(hot) {
      g.clear();
      g.fillStyle(color, hot ? 0.14 : 0.05);
      g.fillRoundedRect(cx - w / 2 - 6, cy - h / 2 - 6, w + 12, h + 12, 20);
      g.fillStyle(hot ? 0x0e2e42 : 0x081a28, 0.96);
      g.fillRoundedRect(cx - w / 2, cy - h / 2, w, h, 14);
      g.lineStyle(2.5, hot ? 0xbdfbff : color, 1);
      g.strokeRoundedRect(cx - w / 2, cy - h / 2, w, h, 14);
    }

    paint(false);
    layer.add([g, t]);

    var btn = {
      cx: cx, cy: cy, w: w + 12, h: h + 12, g: g, t: t,
      onClick: onClick, active: true, paint: paint
    };
    this.buttons.push(btn);
    return btn;
  };

  GameScene.prototype.hitButton = function (btn, px, py) {
    return btn.active &&
      px >= btn.cx - btn.w / 2 && px <= btn.cx + btn.w / 2 &&
      py >= btn.cy - btn.h / 2 && py <= btn.cy + btn.h / 2;
  };

  GameScene.prototype.setGroup = function (group, on) {
    for (var i = 0; i < this.buttons.length; i++) {
      var b = this.buttons[i];
      if (b.group !== group) continue;
      b.active = on;
      b.g.setVisible(on);
      b.t.setVisible(on);
    }
  };

  GameScene.prototype.setButtons = function (on) {
    this.setGroup('menu', on);
    if (!on) this.setGroup('over', false);
  };

  /* ----------------------------------------------------------- start menu -- */

  GameScene.prototype.buildMenu = function () {
    var self = this;
    this.buttons = [];
    var layer = this.add.container(0, 0).setDepth(55);

    var wash = this.add.graphics();
    wash.fillStyle(COL.ink, 0.72);
    wash.fillRect(0, -1200, W, 3000);
    layer.add(wash);

    var glow = this.add.image(W / 2, 74, 'glow')
      .setScale(3.6).setTint(COL.cyan).setAlpha(0.16)
      .setBlendMode(Phaser.BlendModes.ADD);

    var title = this.add.text(W / 2, 58, 'LASER', {
      fontFamily: FONT, fontSize: '46px', fontStyle: 'bold', color: '#eafcff',
      shadow: { offsetX: 0, offsetY: 0, color: '#2ff3ff', blur: 22, fill: true }
    }).setOrigin(0.5);

    var title2 = this.add.text(W / 2, 96, 'DODGE & DASH', {
      fontFamily: FONT, fontSize: '19px', fontStyle: 'bold', color: LDD.hex(COL.magenta),
      shadow: { offsetX: 0, offsetY: 0, color: '#ff3d9a', blur: 18, fill: true }
    }).setOrigin(0.5);

    var sub = this.add.text(W / 2, 122, 'Fly the space highway. Shoot. Dodge the beams.', {
      fontFamily: FONT, fontSize: '11px', color: '#9fc0d4', align: 'center'
    }).setOrigin(0.5);

    var bestText = this.add.text(88, 372, 'BEST  0', {
      fontFamily: MONO, fontSize: '13px', color: '#7ea6bd'
    }).setOrigin(0.5);

    var dailyText = this.add.text(300, 372, 'DAILY  0', {
      fontFamily: MONO, fontSize: '13px', color: '#ff9ec4'
    }).setOrigin(0.5);

    var panel = this.add.graphics();
    panel.fillStyle(0x061320, 0.85);
    panel.fillRoundedRect(32, 388, 326, 146, 14);
    panel.lineStyle(1, 0x1d4a5c, 0.9);
    panel.strokeRoundedRect(32, 388, 326, 146, 14);

    var boardHead = this.add.text(W / 2, 396, 'LOCAL TOP 5', {
      fontFamily: MONO, fontSize: '10px', color: '#5f8ba3'
    }).setOrigin(0.5, 0);

    var board = this.add.text(W / 2, 414, 'NO SCORES YET', {
      fontFamily: MONO, fontSize: '11px', color: '#9fc0d4',
      align: 'center', lineSpacing: 4
    }).setOrigin(0.5, 0);

    var coinsText = this.add.text(W / 2, 552, 'COINS  0', {
      fontFamily: MONO, fontSize: '14px', color: '#e0b44d'
    }).setOrigin(0.5);

    var hint = this.add.text(W / 2, 588,
      'WASD / ARROWS move   SPACE fire   SHIFT dash   M mute',
      { fontFamily: MONO, fontSize: '9px', color: '#7ea6bd', align: 'center' }
    ).setOrigin(0.5);

    var hintTouch = this.add.text(W / 2, 588,
      'DRAG to fly   HOLD FIRE   TAP DASH',
      { fontFamily: MONO, fontSize: '10px', color: '#7ea6bd', align: 'center' }
    ).setOrigin(0.5);

    layer.add([glow, title, title2, sub, bestText, dailyText, panel, boardHead, board, coinsText, hint, hintTouch]);

    this.menuLayer = layer;
    this.menuBestText = bestText;
    this.menuDailyText = dailyText;
    this.menuCoinsText = coinsText;
    this.menuLeaderText = board;
    this.hintDesktop = hint;
    this.hintTouch = hintTouch;

    this.playBtn = this.addButton(layer, 'PLAY', W / 2, 186, 300, 62, function () {
      self.startGame(false);
    }, { size: 26 });
    this.playBtn.group = 'menu';

    this.levelsBtn = this.addButton(layer, 'LEVELS', 105, 258, 152, 50, function () {
      self.openLevels();
    }, { size: 18, color: COL.gold });
    this.levelsBtn.group = 'menu';

    this.dailyBtn = this.addButton(layer, 'DAILY RUN', 285, 258, 152, 50, function () {
      self.startGame(true);
    }, { size: 15, color: COL.magenta });
    this.dailyBtn.group = 'menu';

    this.skinsBtn = this.addButton(layer, 'SKINS & COINS', W / 2, 322, 260, 42, function () {
      self.openSkins();
    }, { size: 16 });
    this.skinsBtn.group = 'menu';

    this.tweens.add({
      targets: glow,
      alpha: 0.3,
      scale: 4.1,
      duration: 1900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
  };

  GameScene.prototype.placeMenu = function () {
    if (!this.menuLayer) return;
    this.menuLayer.y = this.uiOff;
    if (this.overLayer) this.overLayer.y = this.uiOff;
    this.hintDesktop.setVisible(!this.isTouch);
    this.hintTouch.setVisible(this.isTouch);
  };

  GameScene.prototype.refreshMenu = function () {
    if (!this.menuBestText) return;
    this.menuBestText.setText('BEST  ' + this.best);
    this.menuDailyText.setText('DAILY  ' + LDD.profile.daily);
    this.menuCoinsText.setText('COINS  ' + LDD.profile.coins);
    this.menuLeaderText.setText(LDD.leaderText());
  };

  /* ------------------------------------------------------------ game over -- */

  GameScene.prototype.buildGameOver = function () {
    var self = this;
    var layer = this.add.container(0, 0).setDepth(70).setVisible(false).setAlpha(0);

    var dim = this.add.graphics();
    dim.fillStyle(COL.ink, 0.86);
    dim.fillRect(0, -1200, W, 3000);
    layer.add(dim);

    var panel = this.add.graphics();
    panel.fillStyle(COL.panel, 0.98);
    panel.fillRoundedRect(20, 26, 350, 610, 18);
    panel.lineStyle(2, COL.laser, 0.7);
    panel.strokeRoundedRect(20, 26, 350, 610, 18);
    layer.add(panel);

    var head = this.add.text(W / 2, 62, 'GAME OVER', {
      fontFamily: FONT, fontSize: '32px', fontStyle: 'bold', color: LDD.hex(COL.laser),
      shadow: { offsetX: 0, offsetY: 0, color: '#ff2d55', blur: 20, fill: true }
    }).setOrigin(0.5);

    var scoreTag = this.add.text(W / 2, 100, 'SCORE', {
      fontFamily: MONO, fontSize: '10px', color: '#5f8ba3'
    }).setOrigin(0.5);

    var scoreVal = this.add.text(W / 2, 132, '0', {
      fontFamily: MONO, fontSize: '40px', fontStyle: 'bold', color: '#eafcff'
    }).setOrigin(0.5);

    var bestVal = this.add.text(W / 2, 168, 'BEST 0', {
      fontFamily: MONO, fontSize: '13px', color: '#7ea6bd'
    }).setOrigin(0.5);

    var newBest = this.add.text(W / 2, 188, 'NEW BEST!', {
      fontFamily: MONO, fontSize: '12px', fontStyle: 'bold', color: LDD.hex(COL.magenta)
    }).setOrigin(0.5).setVisible(false);

    var coinsVal = this.add.text(W / 2, 210, 'COINS +0', {
      fontFamily: MONO, fontSize: '13px', color: '#e0b44d'
    }).setOrigin(0.5);

    var stats = this.add.text(W / 2, 230, '', {
      fontFamily: MONO, fontSize: '10px', color: '#9fc0d4'
    }).setOrigin(0.5);

    var boardHead = this.add.text(W / 2, 256, 'LOCAL TOP 5', {
      fontFamily: MONO, fontSize: '10px', color: '#5f8ba3'
    }).setOrigin(0.5);

    var board = this.add.text(W / 2, 274, 'NO SCORES YET', {
      fontFamily: MONO, fontSize: '11px', color: '#9fc0d4',
      align: 'center', lineSpacing: 4
    }).setOrigin(0.5, 0);

    layer.add([head, scoreTag, scoreVal, bestVal, newBest, coinsVal, stats, boardHead, board]);

    this.overLayer = layer;
    this.overScore = scoreVal;
    this.overBest = bestVal;
    this.overNewBest = newBest;
    this.overCoins = coinsVal;
    this.overStats = stats;
    this.overBoard = board;

    this.againBtn = this.addButton(layer, 'PLAY AGAIN', W / 2, 412, 290, 56, function () {
      self.startGame(self.daily);
    }, { size: 21 });
    this.againBtn.group = 'over';

    this.menuBtn = this.addButton(layer, 'MENU', W / 2, 478, 180, 42, function () {
      self.showMenu();
    }, { size: 15 });
    this.menuBtn.group = 'over';

    this.setGroup('over', false);
  };

  GameScene.prototype.showOverButtons = function () {
    this.setGroup('over', true);
    this.overLayer.setVisible(true).setAlpha(0);
    this.tweens.killTweensOf(this.overLayer);
    this.tweens.add({ targets: this.overLayer, alpha: 1, duration: 200 });
  };

  /* ------------------------------------------------------ top bar / mute --- */

  GameScene.prototype.buildTopBar = function () {
    this.gTop = this.add.graphics().setDepth(84);
    this.drawTop();
  };

  GameScene.prototype.drawTop = function () {
    var g = this.gTop;
    if (!g) return;
    g.clear();
    var x = W - 62;
    var y = 26;
    var on = !this.audio.isMuted();
    var col = on ? COL.ice : 0x6d8798;

    g.fillStyle(0x06131d, 0.75);
    g.fillCircle(x, y, 14);
    g.lineStyle(1.8, on ? COL.cyan : 0x37505f, 0.9);
    g.strokeCircle(x, y, 14);

    g.fillStyle(col, 0.95);
    g.fillRoundedRect(x - 7, y - 2.5, 3, 5, 1);
    g.fillTriangle(x - 4, y - 6, x + 1, y - 2.5, x - 4, y + 1.5);
    g.fillTriangle(x - 4, y - 1.5, x + 1, y + 2, x - 4, y + 6);

    if (on) {
      g.lineStyle(1.6, col, 0.85);
      g.beginPath();
      g.arc(x + 2, y, 4, -0.65, 0.65);
      g.strokePath();
      g.beginPath();
      g.arc(x + 2, y, 7.5, -0.65, 0.65);
      g.strokePath();
    } else {
      g.lineStyle(2, COL.laser, 0.95);
      g.lineBetween(x - 9, y + 8, x + 9, y - 8);
    }
  };

  GameScene.prototype.toggleMute = function () {
    this.audio.toggleMute();
    this.drawTop();
  };

})(window.LDD);
