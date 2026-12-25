/* ============================================================================
 *  LASER DODGE & DASH — buttons, the result panel and the top bar
 *  Buttons are Graphics plus Text and are hit-tested by hand, so touch and
 *  mouse behave the same. The start screen lives in laser-dodge-start.js.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var FONT = LDD.FONT;
  var MONO = LDD.MONO;
  var GameScene = LDD.GameScene;

  /* --------------------------------------------------------------- button -- */

  GameScene.prototype.addButton = function (layer, label, cx, cy, w, h, onClick, opts) {
    opts = opts || {};
    var color = opts.color || COL.cyan;
    var size = opts.size || 22;
    var sub = opts.sub || '';
    var g = this.add.graphics();
    var t = this.add.text(cx, cy - (sub ? 8 : 0), label, {
      fontFamily: FONT, fontSize: size + 'px', fontStyle: 'bold', color: '#eafcff'
    }).setOrigin(0.5);
    var t2 = null;
    if (sub) {
      t2 = this.add.text(cx, cy + 14, sub, {
        fontFamily: FONT, fontSize: '12px', color: '#8fb4c6'
      }).setOrigin(0.5);
    }

    function paint(hot) {
      g.clear();
      g.fillStyle(color, hot ? 0.14 : 0.05);
      g.fillRoundedRect(cx - w / 2 - 5, cy - h / 2 - 5, w + 10, h + 10, 18);
      g.fillStyle(hot ? 0x0e2e42 : 0x081a28, 0.96);
      g.fillRoundedRect(cx - w / 2, cy - h / 2, w, h, 13);
      g.lineStyle(1.6, hot ? 0xbdfbff : color, 1);
      g.strokeRoundedRect(cx - w / 2, cy - h / 2, w, h, 13);
      g.fillStyle(color, hot ? 1 : 0.8);
      g.fillRoundedRect(cx - w / 2 + 1, cy - h / 2 + 8, 2.6, h - 16, 1.3);
    }

    paint(false);
    layer.add([g, t]);
    if (t2) layer.add(t2);

    var btn = {
      cx: cx, cy: cy, w: w + 10, h: h + 10, g: g, t: t, sub: t2,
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
      if (b.sub) b.sub.setVisible(on);
    }
  };

  GameScene.prototype.setButtons = function (on) {
    this.setGroup('menu', on);
    if (!on) this.setGroup('over', false);
  };

  /* ------------------------------------------------------------ game over -- */

  GameScene.prototype.buildGameOver = function () {
    var self = this;
    var layer = this.add.container(0, 0).setDepth(70).setVisible(false).setAlpha(0);

    var dim = this.add.graphics();
    dim.fillStyle(COL.ink, 0.88);
    dim.fillRect(0, -1200, W, 3000);
    layer.add(dim);

    var panel = this.add.graphics();
    panel.fillStyle(COL.panel, 0.98);
    panel.fillRoundedRect(20, 26, 350, 610, 18);
    panel.lineStyle(1.4, COL.laser, 0.75);
    panel.strokeRoundedRect(20, 26, 350, 610, 18);
    layer.add(panel);

    var head = this.add.text(W / 2, 62, 'GAME OVER', {
      fontFamily: FONT, fontSize: '32px', fontStyle: 'bold', color: LDD.hex(COL.laser),
      shadow: { offsetX: 0, offsetY: 0, color: '#ff2d55', blur: 20, fill: true }
    }).setOrigin(0.5);

    var scoreTag = this.add.text(W / 2, 100, 'SCORE', {
      fontFamily: MONO, fontSize: '12px', fontStyle: 'bold', color: '#7ea6bd'
    }).setOrigin(0.5);

    var scoreVal = this.add.text(W / 2, 136, '0', {
      fontFamily: MONO, fontSize: '44px', fontStyle: 'bold', color: '#eafcff'
    }).setOrigin(0.5);

    var bestVal = this.add.text(W / 2, 172, 'BEST 0', {
      fontFamily: MONO, fontSize: '16px', fontStyle: 'bold', color: '#9fc0d4'
    }).setOrigin(0.5);

    var newBest = this.add.text(W / 2, 194, 'NEW BEST!', {
      fontFamily: MONO, fontSize: '14px', fontStyle: 'bold', color: LDD.hex(COL.magenta)
    }).setOrigin(0.5).setVisible(false);

    var coinsVal = this.add.text(W / 2, 214, 'COINS +0', {
      fontFamily: MONO, fontSize: '16px', fontStyle: 'bold', color: '#ffd257'
    }).setOrigin(0.5);

    var stats = this.add.text(W / 2, 236, '', {
      fontFamily: MONO, fontSize: '13px', color: '#9fc0d4'
    }).setOrigin(0.5);

    var boardHead = this.add.text(W / 2, 264, 'TOP 5', {
      fontFamily: MONO, fontSize: '12px', color: '#7ea6bd'
    }).setOrigin(0.5);

    var board = this.add.text(W / 2, 282, '', {
      fontFamily: MONO, fontSize: '13px', color: '#9fc0d4',
      align: 'center', lineSpacing: 4
    }).setOrigin(0.5, 0);

    layer.add([head, scoreTag, scoreVal, bestVal, newBest, coinsVal, stats, boardHead, board]);

    this.overLayer = layer;
    this.overHead = head;
    this.overBoardHead = boardHead;
    this.overScore = scoreVal;
    this.overBest = bestVal;
    this.overNewBest = newBest;
    this.overCoins = coinsVal;
    this.overStats = stats;
    this.overBoard = board;

    this.againBtn = this.addButton(layer, 'PLAY AGAIN', W / 2, 424, 300, 56, function () {
      if (self.weekly && self.startWeekly) self.startWeekly();
      else self.startGame(self.daily);
    }, { size: 22 });
    this.againBtn.group = 'over';

    this.menuBtn = this.addButton(layer, 'MENU', W / 2, 492, 200, 46, function () {
      self.showMenu();
    }, { size: 18 });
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
    // Mission 5: the fresh menu keeps only PLAY, MY FLEET and SETTINGS.
    if (this.mode === 'menu' && LDD.systemsUnlocked && !LDD.systemsUnlocked()) return;
    var x = W - 62;
    var y = 26;
    var on = !this.audio.isMuted();
    var col = on ? COL.ice : 0x6d8798;

    g.fillStyle(0x06131d, 0.75);
    g.fillCircle(x, y, 14);
    g.lineStyle(1.5, on ? COL.cyan : 0x37505f, 0.9);
    g.strokeCircle(x, y, 14);

    g.fillStyle(col, 0.95);
    g.fillRoundedRect(x - 7, y - 2.5, 3, 5, 1);
    g.fillTriangle(x - 4, y - 6, x + 1, y - 2.5, x - 4, y + 1.5);
    g.fillTriangle(x - 4, y - 1.5, x + 1, y + 2, x - 4, y + 6);

    if (on) {
      g.lineStyle(1.5, col, 0.85);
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

    // help glyph sits to the right of sound on the start screen (after level 3)
    if (this.mode === 'menu' && (!LDD.systemsUnlocked || LDD.systemsUnlocked())) {
      g.fillStyle(0x06131d, 0.75);
      g.fillCircle(W - 26, y, 14);
      g.lineStyle(1.5, COL.gold, 0.85);
      g.strokeCircle(W - 26, y, 14);
      g.lineStyle(2, COL.gold, 0.95);
      g.beginPath();
      g.arc(W - 26, y - 2, 4.4, Math.PI * 1.05, Math.PI * 2.15);
      g.strokePath();
      g.lineBetween(W - 26, y + 2, W - 26, y + 5);
      g.fillStyle(COL.gold, 1);
      g.fillCircle(W - 26, y + 9, 1.6);
    }
  };

  GameScene.prototype.toggleMute = function () {
    this.audio.toggleMute();
    this.drawTop();
  };
})(window.LDD);
