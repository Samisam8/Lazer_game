/* ============================================================================
 *  LASER DODGE & DASH — start screen, help card and comfort settings
 *  Four labelled buttons with one line each, a stat strip, sound and help at
 *  the top right, and a how-to card that also opens on the first run.
 *  Nothing here scrolls: every row fits 390x660 and so 360x640 too.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var FONT = LDD.FONT;
  var MONO = LDD.MONO;
  var GameScene = LDD.GameScene;

  var HELP_KEY = 'laserdash.help.v1';

  GameScene.prototype.buildMenu = function () {
    var self = this;
    this.buttons = [];
    var layer = this.add.container(0, 0).setDepth(55);

    var wash = this.add.graphics();
    wash.fillStyle(COL.ink, 0.58);
    wash.fillRect(0, -1200, W, 3000);
    layer.add(wash);

    var glow = this.add.image(W / 2, 148, 'glow')
      .setScale(3.2).setTint(COL.cyan).setAlpha(0.16)
      .setBlendMode(Phaser.BlendModes.ADD);

    var title = this.add.text(W / 2, 44, 'LASER', {
      fontFamily: FONT, fontSize: '42px', fontStyle: 'bold', color: '#eafcff',
      shadow: { offsetX: 0, offsetY: 0, color: '#2ff3ff', blur: 20, fill: true }
    }).setOrigin(0.5);

    var title2 = this.add.text(W / 2, 80, 'DODGE & DASH', {
      fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: LDD.hex(COL.magenta),
      shadow: { offsetX: 0, offsetY: 0, color: '#ff3d9a', blur: 16, fill: true }
    }).setOrigin(0.5);

    var tag = this.add.text(W / 2, 100, 'One thumb. A highway of lasers.', {
      fontFamily: FONT, fontSize: '10px', color: '#8fb4c6'
    }).setOrigin(0.5);

    var emblem = this.add.graphics();
    this.drawMenuShip(emblem, W / 2, 150);

    layer.add([glow, title, title2, tag, emblem]);

    this.tweens.add({
      targets: emblem,
      y: 8,
      duration: 2800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });

    this.menuLayer = layer;
    this.menuGlow = glow;

    var rows = [
      { t: 'PLAY', s: 'Endless — survive as long as you can', c: COL.cyan, fn: function () { self.startGame(false); } },
      { t: 'LEVELS', s: '24 levels with clear goals', c: COL.gold, fn: function () { self.openLevels(); } },
      { t: 'DAILY RUN', s: 'Same run for everyone today', c: COL.magenta, fn: function () { self.startGame(true); } },
      { t: 'SKINS & COINS', s: 'Ships and upgrades', c: COL.violet, fn: function () { self.openSkins(); } }
    ];

    this.menuRows = [];
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      var b = this.addButton(layer, r.t, W / 2, 208 + i * 62, 292, 54, r.fn, {
        size: 16, color: r.c, sub: r.s
      });
      b.group = 'menu';
      this.menuRows.push(b);
    }

    // stat strip
    var strip = this.add.graphics();
    strip.fillStyle(0x061320, 0.88);
    strip.fillRoundedRect(34, 446, 322, 54, 12);
    strip.lineStyle(1, 0x1d4a5c, 0.9);
    strip.strokeRoundedRect(34, 446, 322, 54, 12);
    strip.lineStyle(1, 0x1d4a5c, 0.7);
    strip.lineBetween(141, 454, 141, 492);
    strip.lineBetween(250, 454, 250, 492);
    layer.add(strip);

    var mk = function (x, label, colour) {
      var lab = self.add.text(x, 452, label, {
        fontFamily: MONO, fontSize: '8px', color: '#5f8ba3'
      }).setOrigin(0.5);
      var val = self.add.text(x, 464, '0', {
        fontFamily: MONO, fontSize: '15px', fontStyle: 'bold', color: colour
      }).setOrigin(0.5);
      layer.add([lab, val]);
      return val;
    };
    this.statBest = mk(88, 'BEST', '#eafcff');
    this.statCoins = mk(195, 'COINS', '#e0b44d');
    this.statStars = mk(303, 'STARS', '#9dff6b');

    // settings pills
    this.dragBtn = this.addButton(layer, 'DRAG: RELATIVE', 105, 520, 168, 24, function () {
      var next = self.isRelative() ? 'on' : 'rel';
      LDD.setDragMode(next);
      self.dragMode = next;
      self.paintSettings();
      LDD.audio.ui();
    }, { size: 9, color: COL.cyan });
    this.dragBtn.group = 'menu';

    this.shakeBtn = this.addButton(layer, 'SHAKE: ON', 285, 520, 168, 24, function () {
      LDD.safeSet('laserdash.shake.v1', LDD.shakeOn() ? '0' : '1');
      self.paintSettings();
      LDD.audio.ui();
    }, { size: 9, color: COL.violet });
    this.shakeBtn.group = 'menu';

    var hint = this.add.text(W / 2, 556, 'DRAG ANYWHERE TO FLY  ·  TAP OR HOLD TO FIRE', {
      fontFamily: MONO, fontSize: '9px', color: '#7ea6bd'
    }).setOrigin(0.5);
    var hint2 = this.add.text(W / 2, 572, 'DASH BUTTON AT BOTTOM LEFT  ·  TAP ? FOR HELP', {
      fontFamily: MONO, fontSize: '8.5px', color: '#5f8ba3'
    }).setOrigin(0.5);
    layer.add([hint, hint2]);

    this.hintDesktop = hint;
    this.hintTouch = hint2;

    this.tweens.add({
      targets: glow,
      alpha: 0.3,
      scale: 3.7,
      duration: 2200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });

    this.buildHelp();
    this.paintSettings();
  };

  /** A calm ship emblem, drawn once into the menu graphics. */
  GameScene.prototype.drawMenuShip = function (g, x, y) {
    var sk = LDD.equippedSkin();
    g.fillStyle(sk.body, 0.07);
    g.fillCircle(x, y, 54);
    g.lineStyle(1, sk.body, 0.25);
    g.strokeCircle(x, y, 42);

    g.fillStyle(sk.trim, 0.95);
    g.fillTriangle(x - 30, y + 24, x - 12, y - 2, x - 12, y + 21);
    g.fillTriangle(x + 30, y + 24, x + 12, y - 2, x + 12, y + 21);

    g.fillStyle(sk.trim, 1);
    g.fillRoundedRect(x - 22, y + 12, 10, 18, 3);
    g.fillRoundedRect(x + 12, y + 12, 10, 18, 3);

    g.fillStyle(0x07131d, 1);
    g.beginPath();
    g.moveTo(x, y - 34);
    g.lineTo(x - 9, y - 13);
    g.lineTo(x - 14, y + 7);
    g.lineTo(x - 12, y + 22);
    g.lineTo(x - 5, y + 15);
    g.lineTo(x, y + 21);
    g.lineTo(x + 5, y + 15);
    g.lineTo(x + 12, y + 22);
    g.lineTo(x + 14, y + 7);
    g.lineTo(x + 9, y - 13);
    g.closePath();
    g.fillPath();
    g.lineStyle(2.6, sk.body, 1);
    g.strokePath();

    g.fillStyle(sk.core, 0.95);
    g.fillEllipse(x, y - 7, 12, 20);
    g.fillStyle(0xffffff, 0.85);
    g.fillEllipse(x - 2, y - 11, 4, 7);

    g.fillStyle(sk.core, 0.9);
    g.fillCircle(x - 26, y + 21, 2.4);
    g.fillCircle(x + 26, y + 21, 2.4);

    g.fillStyle(sk.body, 0.5);
    g.fillTriangle(x - 14, y + 30, x - 9, y + 30, x - 11.5, y + 44);
    g.fillTriangle(x + 14, y + 30, x + 9, y + 30, x + 11.5, y + 44);
  };

  GameScene.prototype.paintSettings = function () {
    if (this.dragBtn) this.dragBtn.t.setText('DRAG: ' + (this.isRelative() ? 'RELATIVE' : 'ON SHIP'));
    if (this.shakeBtn) this.shakeBtn.t.setText('SHAKE: ' + (LDD.shakeOn() ? 'ON' : 'OFF'));
  };

  /* ------------------------------------------------------------ help card -- */

  GameScene.prototype.buildHelp = function () {
    var self = this;
    var layer = this.add.container(0, 0).setDepth(78).setVisible(false);

    var dim = this.add.graphics();
    dim.fillStyle(COL.ink, 0.9);
    dim.fillRect(0, -1200, W, 3000);

    var panel = this.add.graphics();
    panel.fillStyle(COL.panel, 0.99);
    panel.fillRoundedRect(22, 118, W - 44, 400, 18);
    panel.lineStyle(1.5, COL.cyan, 0.55);
    panel.strokeRoundedRect(22, 118, W - 44, 400, 18);

    var head = this.add.text(W / 2, 142, 'HOW TO PLAY', {
      fontFamily: FONT, fontSize: '21px', fontStyle: 'bold', color: '#eafcff'
    }).setOrigin(0.5);

    var lines = [
      { k: 'DRAG ANYWHERE', v: 'The ship moves with your thumb, not under it.' },
      { k: 'TAP OR HOLD', v: 'Tap to fire once. Hold to fire faster.' },
      { k: 'DASH BUTTON', v: 'Bottom left. Short burst, no damage.' },
      { k: 'TAKE THE FIRES', v: 'Dodge beams. Fly into orbs to score.' },
      { k: 'PAUSE', v: 'Top right. Sound is the left icon.' }
    ];

    var items = [dim, panel, head];
    for (var i = 0; i < lines.length; i++) {
      var y = 182 + i * 44;
      var k = this.add.text(44, y, lines[i].k, {
        fontFamily: MONO, fontSize: '10px', fontStyle: 'bold', color: LDD.hex(COL.cyan)
      });
      var v = this.add.text(44, y + 14, lines[i].v, {
        fontFamily: FONT, fontSize: '10px', color: '#9fc0d4'
      });
      items.push(k, v);
    }

    var mode = this.add.text(44, 404, 'DRAG MODE', {
      fontFamily: MONO, fontSize: '10px', fontStyle: 'bold', color: LDD.hex(COL.gold)
    });
    var modeV = this.add.text(44, 418, 'Tap DRAG on the menu to switch to the old on-ship feel.', {
      fontFamily: FONT, fontSize: '9.5px', color: '#9fc0d4'
    });
    items.push(mode, modeV);
    layer.add(items);

    this.helpLayer = layer;
    this.helpCloseBtn = this.addButton(layer, 'CLOSE', W / 2, 486, 200, 40, function () {
      self.hideHelp();
    }, { size: 14 });
    this.helpCloseBtn.group = 'help';
    this.setGroup('help', false);
  };

  GameScene.prototype.showHelp = function () {
    if (!this.helpLayer) return;
    this.helpOpen = true;
    this.setButtons(false);
    this.setGroup('help', true);
    this.helpLayer.setVisible(true).setAlpha(0);
    this.tweens.add({ targets: this.helpLayer, alpha: 1, duration: 160 });
  };

  GameScene.prototype.hideHelp = function () {
    if (!this.helpLayer) return;
    this.helpOpen = false;
    this.setGroup('help', false);
    this.helpLayer.setVisible(false);
    if (this.mode === 'menu' && !this.skinsOpen && !this.levelsOpen) this.setButtons(true);
    this.refreshMenu();
  };

  GameScene.prototype.hitHelp = function (p) {
    return this.mode === 'menu' && !this.helpOpen &&
      Math.hypot(p.x - (W - 26), p.y - 26) <= 24;
  };

  GameScene.prototype.maybeFirstHelp = function () {
    if (LDD.safeGet(HELP_KEY, '0') === '1') return;
    LDD.safeSet(HELP_KEY, '1');
    var self = this;
    this.tweens.add({
      targets: {}, alpha: 0, duration: 260,
      onComplete: function () { if (self.mode === 'menu') self.showHelp(); }
    });
  };

  /* ------------------------------------------------------------- refresh --- */

  GameScene.prototype.placeMenu = function () {
    if (!this.menuLayer) return;
    this.menuLayer.y = this.uiOff;
    if (this.overLayer) this.overLayer.y = this.uiOff;
    if (this.helpLayer) this.helpLayer.y = this.uiOff;
  };

  GameScene.prototype.refreshMenu = function () {
    if (!this.statBest) return;
    this.statBest.setText(LDD.fmt(this.best));
    this.statCoins.setText(LDD.fmt(LDD.profile.coins));
    this.statStars.setText(LDD.levelTotalStars() + '/' + (LDD.LEVELS ? LDD.LEVELS.length * 3 : 48));
    this.paintSettings();
  };

  var baseShowMenu = GameScene.prototype.showMenu;
  GameScene.prototype.showMenu = function () {
    baseShowMenu.call(this);
    this.paintSettings();
    if (this.helpLayer) this.helpLayer.setVisible(false);
    this.helpOpen = false;
    if (this.nebLayers) this.setButtons(true);
    this.maybeFirstHelp();
  };

  var baseLayout = GameScene.prototype.layout;
  GameScene.prototype.layout = function () {
    baseLayout.call(this);
    if (typeof this.resizePretty === 'function') this.resizePretty();
    if (this.vignette) this.vignette.setDepth(15);
  };
})(window.LDD);
