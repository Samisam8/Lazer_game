/* ============================================================================
 *  LASER DODGE & DASH — menus & input
 *  The neon buttons, the start screen, the game-over card, and every input
 *  path: keyboard, pointer drag and the on-screen DASH button.
 *
 *  Plain classic script (no modules, no build step): it runs from file:// and
 *  from any static host. Load order is fixed in index.html and every file
 *  shares the one global `LDD` namespace.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  // Everything shared with the other files arrives through the LDD
  // namespace. These are the same bindings (ARENA and COL by reference), so
  // nothing is duplicated and behaviour matches the single-file build.
  var W = LDD.W;
  var H = LDD.H;
  var ARENA = LDD.ARENA;
  var COL = LDD.COL;
  var FONT = LDD.FONT;
  var MONO = LDD.MONO;
  var hex = LDD.hex;
  var GameScene = LDD.GameScene;

  /** Build a crisp neon button (graphics + label + its own hit zone). */
  GameScene.prototype.createButton = function (label, cy, onClick) {
    var self = this;
    var bw = 300;
    var bh = 84;

    var container = this.add.container(W / 2, cy).setDepth(60);
    var g = this.add.graphics();
    var txt = this.add.text(0, 0, label, {
      fontFamily: FONT,
      fontSize: '30px',
      fontStyle: 'bold',
      color: '#eafcff'
    }).setOrigin(0.5);

    function paint(hover, down) {
      var scale = down ? 0.97 : 1;
      g.clear();
      // outer glow
      g.fillStyle(COL.cyan, hover ? 0.10 : 0.05);
      g.fillRoundedRect(-bw / 2 - 8, -bh / 2 - 8, bw + 16, bh + 16, 24);
      // body
      g.fillStyle(hover ? 0x0d2c40 : 0x081a28, 0.95);
      g.fillRoundedRect(-bw / 2, -bh / 2, bw, bh, 18);
      // border
      g.lineStyle(3, hover ? 0xbdfbff : COL.cyan, 1);
      g.strokeRoundedRect(-bw / 2, -bh / 2, bw, bh, 18);
      container.setScale(scale);
    }

    paint(false, false);
    container.add([g, txt]);

    var zone = this.add.zone(W / 2, cy, bw + 16, bh + 16)
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })
      .setDepth(61);

    zone.on('pointerover', function () {
      paint(true, false);
    });
    zone.on('pointerout', function () {
      paint(false, false);
    });
    zone.on('pointerdown', function () {
      paint(true, true);
    });
    zone.on('pointerup', function () {
      paint(true, false);
      self.tweens.add({
        targets: container,
        scale: { from: 0.92, to: 1 },
        duration: 180,
        ease: 'Back.easeOut'
      });
      onClick();
    });

    return { container: container, zone: zone, paint: paint };
  };

  GameScene.prototype.buildMenu = function () {
    var self = this;
    var layer = this.add.container(0, 0).setDepth(55);

    // Soft dark wash so the title always reads over the grid.
    var wash = this.add.graphics();
    wash.fillStyle(COL.ink, 0.62);
    wash.fillRect(0, 0, W, H);
    layer.add(wash);

    var titleGlow = this.add.image(W / 2, 268, 'glow')
      .setScale(4.2)
      .setTint(COL.cyan)
      .setAlpha(0.18)
      .setBlendMode(Phaser.BlendModes.ADD);

    var title = this.add.text(W / 2, 250, 'LASER', {
      fontFamily: FONT,
      fontSize: '78px',
      fontStyle: 'bold',
      color: '#eafcff',
      shadow: { offsetX: 0, offsetY: 0, color: '#2ff3ff', blur: 26, fill: true }
    }).setOrigin(0.5);

    var title2 = this.add.text(W / 2, 322, 'DODGE & DASH', {
      fontFamily: FONT,
      fontSize: '40px',
      fontStyle: 'bold',
      color: hex(COL.magenta),
      shadow: { offsetX: 0, offsetY: 0, color: '#ff3d9a', blur: 26, fill: true }
    }).setOrigin(0.5);

    var sub = this.add.text(W / 2, 386, 'Dodge the beams. Collect the energy. Chain the fever.', {
      fontFamily: FONT,
      fontSize: '19px',
      color: '#9fc0d4',
      align: 'center'
    }).setOrigin(0.5);

    var hint = this.add.text(W / 2, 566,
      'ARROWS / WASD  ·  move        SPACE / SHIFT  ·  dash', {
        fontFamily: MONO,
        fontSize: '16px',
        color: '#7ea6bd',
        align: 'center'
      }).setOrigin(0.5);

    var hintTouch = this.add.text(W / 2, 566,
      'DRAG anywhere to move  ·  tap DASH to burst', {
        fontFamily: MONO,
        fontSize: '16px',
        color: '#7ea6bd',
        align: 'center'
      }).setOrigin(0.5);

    var bestText = this.add.text(W / 2, 612, 'BEST  ' + this.best, {
      fontFamily: MONO,
      fontSize: '18px',
      color: '#5f8ba3'
    }).setOrigin(0.5);

    layer.add([titleGlow, title, title2, sub, hint, hintTouch, bestText]);

    this.menuLayer = layer;
    this.menuBestText = bestText;
    this.hintDesktop = hint;
    this.hintTouch = hintTouch;

    this.playButton = this.createButton('PLAY', 470, function () {
      self.startGame();
    });
    this.playButton.container.setDepth(58);
    this.playButton.zone.setDepth(59);

    this.tweens.add({
      targets: titleGlow,
      alpha: 0.32,
      scale: 4.8,
      duration: 1800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
  };

  GameScene.prototype.buildGameOver = function () {
    var self = this;
    var layer = this.add.container(0, 0).setDepth(70).setVisible(false).setAlpha(0);

    var dim = this.add.graphics();
    dim.fillStyle(COL.ink, 0.86);
    dim.fillRect(0, 0, W, H);
    layer.add(dim);

    var panel = this.add.graphics();
    panel.fillStyle(COL.panel, 0.95);
    panel.fillRoundedRect(W / 2 - 260, 214, 520, 432, 22);
    panel.lineStyle(2, COL.laser, 0.7);
    panel.strokeRoundedRect(W / 2 - 260, 214, 520, 432, 22);
    layer.add(panel);

    var head = this.add.text(W / 2, 282, 'GAME OVER', {
      fontFamily: FONT,
      fontSize: '46px',
      fontStyle: 'bold',
      color: hex(COL.laser),
      shadow: { offsetX: 0, offsetY: 0, color: '#ff2d55', blur: 24, fill: true }
    }).setOrigin(0.5);

    var scoreTag = this.add.text(W / 2, 356, 'SCORE', {
      fontFamily: MONO,
      fontSize: '12px',
      color: '#5f8ba3'
    }).setOrigin(0.5);

    var scoreVal = this.add.text(W / 2, 402, '0', {
      fontFamily: MONO,
      fontSize: '58px',
      fontStyle: 'bold',
      color: '#eafcff'
    }).setOrigin(0.5);

    var bestVal = this.add.text(W / 2, 462, 'BEST 0', {
      fontFamily: MONO,
      fontSize: '18px',
      color: '#7ea6bd'
    }).setOrigin(0.5);

    var newBest = this.add.text(W / 2, 502, 'NEW BEST!', {
      fontFamily: MONO,
      fontSize: '18px',
      fontStyle: 'bold',
      color: hex(COL.magenta)
    }).setOrigin(0.5).setVisible(false);

    layer.add([head, scoreTag, scoreVal, bestVal, newBest]);

    this.overLayer = layer;
    this.overScore = scoreVal;
    this.overBest = bestVal;
    this.overNewBest = newBest;

    this.againButton = this.createButton('PLAY AGAIN', 588, function () {
      self.startGame();
    });
    // Buttons live above the over-layer.
    this.againButton.container.setDepth(72);
    this.againButton.zone.setDepth(73);
    this.againButton.container.setVisible(false);
  };


  /* ==========================================================================
   * 7. INPUT
   * ========================================================================== */

  GameScene.prototype.bindInput = function () {
    var self = this;

    // Mouse / touch: right-click menu off, extra pointers for move + dash.
    if (this.input.mouse) this.input.mouse.disableContextMenu();

    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys({
      up: Phaser.Input.Keyboard.KeyCodes.W,
      down: Phaser.Input.Keyboard.KeyCodes.S,
      left: Phaser.Input.Keyboard.KeyCodes.A,
      right: Phaser.Input.Keyboard.KeyCodes.D,
      space: Phaser.Input.Keyboard.KeyCodes.SPACE,
      shift: Phaser.Input.Keyboard.KeyCodes.SHIFT,
      enter: Phaser.Input.Keyboard.KeyCodes.ENTER
    });

    // Stop the page scrolling on arrows / space.
    this.input.keyboard.addCapture([
      Phaser.Input.Keyboard.KeyCodes.SPACE,
      Phaser.Input.Keyboard.KeyCodes.UP,
      Phaser.Input.Keyboard.KeyCodes.DOWN,
      Phaser.Input.Keyboard.KeyCodes.LEFT,
      Phaser.Input.Keyboard.KeyCodes.RIGHT
    ]);

    // ---- pointer (mouse + touch share the same path) ----------------------
    this.input.on('pointerdown', function (p) {
      self.isTouch = self.isTouch || p.wasTouch === true;

      if (self.mode === 'play') {
        // Ignore presses that land on the DASH button.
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

    // Phaser pauses on blur; make sure nothing keeps moving on return.
    this.game.events.on('blur', function () {
      self.pointer.active = false;
      self.movePointerId = -1;
      self.vx = 0;
      self.vy = 0;
    });
  };

  /** Manual hit-test for the circular DASH button (matches renderHud). */
  GameScene.prototype.hitDashButton = function (p) {
    var dbx = ARENA.right - 58;
    var dby = ARENA.bottom - 58;
    return Phaser.Math.Distance.Between(p.x, p.y, dbx, dby) <= 58;
  };

  /** Keyboard actions that aren't movement — polled once per frame. */
  GameScene.prototype.handleActions = function () {
    var dashPressed =
      Phaser.Input.Keyboard.JustDown(this.keys.space) ||
      Phaser.Input.Keyboard.JustDown(this.keys.shift);
    var confirmPressed =
      Phaser.Input.Keyboard.JustDown(this.keys.enter) ||
      Phaser.Input.Keyboard.JustDown(this.keys.space);

    if (this.mode === 'play') {
      if (dashPressed) this.tryDash();
    } else if (confirmPressed) {
      // Menu / game-over: space or enter starts a run.
      if (this.mode === 'menu' || this.mode === 'over') this.startGame();
    }
  };

})(window.LDD);
