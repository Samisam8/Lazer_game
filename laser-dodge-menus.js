/* ============================================================================
 *  LASER DODGE & DASH — menus & input
 *  Buttons, the start screen (PLAY / DAILY / SKINS, coins and top five), the
 *  game-over card, the persistent mute button, and every input path.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var H = LDD.H;
  var ARENA = LDD.ARENA;
  var COL = LDD.COL;
  var FONT = LDD.FONT;
  var MONO = LDD.MONO;
  var GameScene = LDD.GameScene;

  /** Crisp neon button: graphics + label + its own hit zone. */
  GameScene.prototype.createButton = function (label, cy, onClick, opts) {
    var self = this;
    opts = opts || {};
    var bw = opts.w || 320;
    var bh = opts.h || 76;
    var size = opts.size || 28;
    var tint = opts.color || COL.cyan;

    var container = this.add.container(W / 2, cy).setDepth(58);
    var g = this.add.graphics();
    var txt = this.add.text(0, 0, label, {
      fontFamily: FONT, fontSize: size + 'px', fontStyle: 'bold', color: '#eafcff'
    }).setOrigin(0.5);

    function paint(hover, down) {
      container.setScale(down ? 0.97 : 1);
      g.clear();
      g.fillStyle(tint, hover ? 0.10 : 0.05);
      g.fillRoundedRect(-bw / 2 - 7, -bh / 2 - 7, bw + 14, bh + 14, 22);
      g.fillStyle(hover ? 0x0d2c40 : 0x081a28, 0.95);
      g.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 16);
      g.lineStyle(3, hover ? 0xbdfbff : tint, 1);
      g.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, 16);
    }

    paint(false, false);
    container.add([g, txt]);

    var zone = this.add.zone(W / 2, cy, bw + 14, bh + 14)
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })
      .setDepth(59);

    zone.on('pointerover', function () { paint(true, false); });
    zone.on('pointerout', function () { paint(false, false); });
    zone.on('pointerdown', function () { paint(true, true); });
    zone.on('pointerup', function () {
      paint(true, false);
      self.tweens.add({
        targets: container,
        scale: { from: 0.92, to: 1 },
        duration: 180,
        ease: 'Back.easeOut'
      });
      LDD.audio.unlock();
      LDD.audio.ui();
      onClick();
    });

    return { container: container, zone: zone, paint: paint };
  };

  GameScene.prototype.buildMenu = function () {
    var self = this;
    var layer = this.add.container(0, 0).setDepth(55);

    var wash = this.add.graphics();
    wash.fillStyle(COL.ink, 0.70);
    wash.fillRect(0, 0, W, H);
    layer.add(wash);

    var titleGlow = this.add.image(W / 2, 120, 'glow')
      .setScale(4.0).setTint(COL.cyan).setAlpha(0.18)
      .setBlendMode(Phaser.BlendModes.ADD);

    var title = this.add.text(W / 2, 104, 'LASER', {
      fontFamily: FONT, fontSize: '58px', fontStyle: 'bold', color: '#eafcff',
      shadow: { offsetX: 0, offsetY: 0, color: '#2ff3ff', blur: 24, fill: true }
    }).setOrigin(0.5);

    var title2 = this.add.text(W / 2, 152, 'DODGE & DASH', {
      fontFamily: FONT, fontSize: '26px', fontStyle: 'bold', color: LDD.hex(COL.magenta),
      shadow: { offsetX: 0, offsetY: 0, color: '#ff3d9a', blur: 22, fill: true }
    }).setOrigin(0.5);

    var sub = this.add.text(W / 2, 192, 'Dodge the beams. Collect the energy. Chain the fever.', {
      fontFamily: FONT, fontSize: '15px', color: '#9fc0d4', align: 'center'
    }).setOrigin(0.5);

    var bestText = this.add.text(W / 2 - 108, 462, 'BEST  0', {
      fontFamily: MONO, fontSize: '16px', color: '#7ea6bd'
    }).setOrigin(0.5);

    var dailyText = this.add.text(W / 2 + 110, 462, 'DAILY  0', {
      fontFamily: MONO, fontSize: '16px', color: '#ff9ec4'
    }).setOrigin(0.5);

    var panel = this.add.graphics();
    panel.fillStyle(0x061320, 0.82);
    panel.fillRoundedRect(W / 2 - 232, 486, 464, 208, 16);
    panel.lineStyle(1, 0x1d4a5c, 0.9);
    panel.strokeRoundedRect(W / 2 - 232, 486, 464, 208, 16);

    var boardHead = this.add.text(W / 2, 502, 'LOCAL TOP 5', {
      fontFamily: MONO, fontSize: '12px', color: '#5f8ba3'
    }).setOrigin(0.5, 0);

    var board = this.add.text(W / 2, 526, 'NO SCORES YET', {
      fontFamily: MONO, fontSize: '14px', color: '#9fc0d4',
      align: 'center', lineSpacing: 5
    }).setOrigin(0.5, 0);

    var coinsText = this.add.text(W / 2, 668, 'COINS  0', {
      fontFamily: MONO, fontSize: '15px', color: '#e0b44d'
    }).setOrigin(0.5);

    var hint = this.add.text(W / 2, 716,
      'ARROWS / WASD  move      SPACE / SHIFT  dash      M  mute', {
        fontFamily: MONO, fontSize: '13px', color: '#7ea6bd', align: 'center'
      }).setOrigin(0.5);

    var hintTouch = this.add.text(W / 2, 716,
      'DRAG anywhere to move  ·  tap DASH to burst', {
        fontFamily: MONO, fontSize: '13px', color: '#7ea6bd', align: 'center'
      }).setOrigin(0.5);

    layer.add([titleGlow, title, title2, sub, bestText, dailyText, panel, boardHead, board, coinsText, hint, hintTouch]);

    this.menuLayer = layer;
    this.menuBestText = bestText;
    this.menuDailyText = dailyText;
    this.menuCoinsText = coinsText;
    this.menuLeaderText = board;
    this.hintDesktop = hint;
    this.hintTouch = hintTouch;

    this.playButton = this.createButton('PLAY', 258, function () {
      self.startGame(false);
    }, { w: 340, h: 72 });

    this.dailyButton = this.createButton('DAILY', 344, function () {
      self.startGame(true);
    }, { w: 340, h: 68, color: COL.magenta });

    this.skinsButton = this.createButton('SKINS & COINS', 424, function () {
      self.openSkins();
    }, { w: 300, h: 52, size: 20 });

    this.menuButtons = [this.playButton, this.dailyButton, this.skinsButton];

    this.tweens.add({
      targets: titleGlow,
      alpha: 0.32,
      scale: 4.6,
      duration: 1800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
  };

  GameScene.prototype.setMenuButtons = function (on) {
    var list = this.menuButtons || [];
    for (var i = 0; i < list.length; i++) {
      list[i].container.setVisible(on);
      list[i].zone.setVisible(on);
      list[i].zone.input.enabled = on;
    }
  };

  GameScene.prototype.refreshMenu = function () {
    this.menuBestText.setText('BEST  ' + this.best);
    this.menuDailyText.setText('DAILY  ' + LDD.profile.daily);
    this.menuCoinsText.setText('COINS  ' + LDD.profile.coins);
    this.menuLeaderText.setText(LDD.leaderText());
    this.menuLeaderText.setFontSize(14);
  };

  GameScene.prototype.buildGameOver = function () {
    var self = this;
    var layer = this.add.container(0, 0).setDepth(70).setVisible(false).setAlpha(0);

    var dim = this.add.graphics();
    dim.fillStyle(COL.ink, 0.88);
    dim.fillRect(0, 0, W, H);
    layer.add(dim);

    var panel = this.add.graphics();
    panel.fillStyle(COL.panel, 0.96);
    panel.fillRoundedRect(W / 2 - 268, 104, 536, 638, 22);
    panel.lineStyle(2, COL.laser, 0.7);
    panel.strokeRoundedRect(W / 2 - 268, 104, 536, 638, 22);
    layer.add(panel);

    var head = this.add.text(W / 2, 146, 'GAME OVER', {
      fontFamily: FONT, fontSize: '42px', fontStyle: 'bold', color: LDD.hex(COL.laser),
      shadow: { offsetX: 0, offsetY: 0, color: '#ff2d55', blur: 22, fill: true }
    }).setOrigin(0.5);

    var scoreTag = this.add.text(W / 2, 200, 'SCORE', {
      fontFamily: MONO, fontSize: '12px', color: '#5f8ba3'
    }).setOrigin(0.5);

    var scoreVal = this.add.text(W / 2, 236, '0', {
      fontFamily: MONO, fontSize: '50px', fontStyle: 'bold', color: '#eafcff'
    }).setOrigin(0.5);

    var bestVal = this.add.text(W / 2, 280, 'BEST 0', {
      fontFamily: MONO, fontSize: '16px', color: '#7ea6bd'
    }).setOrigin(0.5);

    var newBest = this.add.text(W / 2, 304, 'NEW BEST!', {
      fontFamily: MONO, fontSize: '16px', fontStyle: 'bold', color: LDD.hex(COL.magenta)
    }).setOrigin(0.5).setVisible(false);

    var coinsVal = this.add.text(W / 2, 332, 'COINS +0', {
      fontFamily: MONO, fontSize: '16px', color: '#e0b44d'
    }).setOrigin(0.5);

    var boardHead = this.add.text(W / 2, 366, 'LOCAL TOP 5', {
      fontFamily: MONO, fontSize: '11px', color: '#5f8ba3'
    }).setOrigin(0.5);

    var board = this.add.text(W / 2, 388, 'NO SCORES YET', {
      fontFamily: MONO, fontSize: '13px', color: '#9fc0d4',
      align: 'center', lineSpacing: 4
    }).setOrigin(0.5, 0);

    layer.add([head, scoreTag, scoreVal, bestVal, newBest, coinsVal, boardHead, board]);

    this.overLayer = layer;
    this.overScore = scoreVal;
    this.overBest = bestVal;
    this.overNewBest = newBest;
    this.overCoins = coinsVal;
    this.overBoard = board;

    this.againButton = this.createButton('PLAY AGAIN', 590, function () {
      self.startGame(self.daily);
    }, { w: 340, h: 64 });
    this.againButton.container.setDepth(72);
    this.againButton.zone.setDepth(73);
    this.againButton.container.setVisible(false);
    this.againButton.zone.setVisible(false);

    this.menuButton = this.createButton('MENU', 668, function () {
      self.showMenu();
    }, { w: 200, h: 48, size: 18 });
    this.menuButton.container.setDepth(72);
    this.menuButton.zone.setDepth(73);
    this.menuButton.container.setVisible(false);
    this.menuButton.zone.setVisible(false);
  };

  /* ----------------------------------------------------------- mute icon --- */

  GameScene.prototype.buildTopBar = function () {
    this.gTop = this.add.graphics().setDepth(84);
    this.drawMuteButton();
  };

  GameScene.prototype.drawMuteButton = function () {
    var g = this.gTop;
    if (!g) return;
    g.clear();
    var x = ARENA.right - 28;
    var y = ARENA.y + 26;
    var on = !this.audio.isMuted();
    var col = on ? COL.ice : 0x6d8798;

    g.fillStyle(0x06131d, 0.75);
    g.fillCircle(x, y, 17);
    g.lineStyle(2, on ? COL.cyan : 0x37505f, 0.9);
    g.strokeCircle(x, y, 17);

    // speaker cone
    g.fillStyle(col, 0.95);
    g.fillRoundedRect(x - 9, y - 3, 4, 6, 1);
    g.fillTriangle(x - 5, y - 8, x + 2, y - 3, x - 5, y + 2);
    g.fillTriangle(x - 5, y - 2, x + 2, y + 3, x - 5, y + 8);

    if (on) {
      g.lineStyle(2, col, 0.85);
      g.beginPath();
      g.arc(x + 3, y, 5, -0.65, 0.65);
      g.strokePath();
      g.beginPath();
      g.arc(x + 3, y, 9, -0.65, 0.65);
      g.strokePath();
    } else {
      g.lineStyle(2.5, COL.laser, 0.95);
      g.lineBetween(x - 11, y + 10, x + 11, y - 10);
    }
  };

  GameScene.prototype.toggleMute = function () {
    this.audio.toggleMute();
    this.drawMuteButton();
  };

  GameScene.prototype.hitMuteButton = function (p) {
    return Phaser.Math.Distance.Between(
      p.x, p.y, ARENA.right - 28, ARENA.y + 26
    ) <= 27;
  };

  /* ==========================================================================
   * INPUT
   * ========================================================================== */

  GameScene.prototype.bindInput = function () {
    var self = this;

    if (this.input.mouse) this.input.mouse.disableContextMenu();

    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys({
      up: Phaser.Input.Keyboard.KeyCodes.W,
      down: Phaser.Input.Keyboard.KeyCodes.S,
      left: Phaser.Input.Keyboard.KeyCodes.A,
      right: Phaser.Input.Keyboard.KeyCodes.D,
      space: Phaser.Input.Keyboard.KeyCodes.SPACE,
      shift: Phaser.Input.Keyboard.KeyCodes.SHIFT,
      enter: Phaser.Input.Keyboard.KeyCodes.ENTER,
      mute: Phaser.Input.Keyboard.KeyCodes.M
    });

    this.input.keyboard.addCapture([
      Phaser.Input.Keyboard.KeyCodes.SPACE,
      Phaser.Input.Keyboard.KeyCodes.UP,
      Phaser.Input.Keyboard.KeyCodes.DOWN,
      Phaser.Input.Keyboard.KeyCodes.LEFT,
      Phaser.Input.Keyboard.KeyCodes.RIGHT
    ]);

    this.input.on('pointerdown', function (p) {
      self.isTouch = self.isTouch || p.wasTouch === true;
      self.audio.unlock();

      // The mute button sits above every screen.
      if (self.hitMuteButton(p)) {
        self.toggleMute();
        return;
      }

      if (self.mode === 'play') {
        if (self.isTouch && self.hitDashButton(p)) {
          self.dashPointerId = p.id;
          self.tryDash();
          return;
        }
        self.movePointerId = p.id;
        self.pointer.active = true;
        self.pointer.x = p.x;
        self.pointer.y = p.y;
      }
    });

    this.input.on('pointermove', function (p) {
      if (self.mode !== 'play') return;
      if (p.isDown && p.id === self.movePointerId) {
        self.pointer.x = p.x;
        self.pointer.y = p.y;
        self.pointer.active = true;
      }
    });

    var release = function (p) {
      if (p.id === self.movePointerId) {
        self.movePointerId = -1;
        self.pointer.active = false;
      }
      if (p.id === self.dashPointerId) self.dashPointerId = -1;
    };
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);
    this.input.on('gameout', function () {
      self.pointer.active = false;
      self.movePointerId = -1;
    });

    this.game.events.on('blur', function () {
      self.pointer.active = false;
      self.movePointerId = -1;
      self.vx = 0;
      self.vy = 0;
    });

    this.input.keyboard.on('keydown', function () {
      self.audio.unlock();
    });
  };

  GameScene.prototype.hitDashButton = function (p) {
    var dbx = ARENA.right - 58;
    var dby = ARENA.bottom - 58;
    return Phaser.Math.Distance.Between(p.x, p.y, dbx, dby) <= 58;
  };

  GameScene.prototype.handleActions = function () {
    var dashPressed =
      Phaser.Input.Keyboard.JustDown(this.keys.space) ||
      Phaser.Input.Keyboard.JustDown(this.keys.shift);
    var confirmPressed =
      Phaser.Input.Keyboard.JustDown(this.keys.enter) ||
      Phaser.Input.Keyboard.JustDown(this.keys.space);

    if (Phaser.Input.Keyboard.JustDown(this.keys.mute)) {
      this.toggleMute();
    }

    if (this.mode === 'play') {
      if (dashPressed) this.tryDash();
    } else if (confirmPressed && !this.skinsOpen) {
      this.startGame(this.mode === 'over' ? this.daily : false);
    }
  };

})(window.LDD);
