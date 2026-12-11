/* ============================================================================
 *  LASER DODGE & DASH — settings modal, auto-fire and haptics
 *  Four real saved switches in a modal: CONTROL MODE, AUTO-FIRE, SHAKE, SOUND.
 *  New keys only: laserdash.auto.v1 (sound and shake keep their old keys).
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var C = { bg: 0x070b14, cyan: 0x00f0ff, pink: 0xff2a7a, gold: 0xffb800, purple: 0x9d4edd };
  var MONO = LDD.MONO;
  var DISPLAY = 'Orbitron, Arial, "Helvetica Neue", Helvetica, sans-serif';
  var GameScene = LDD.GameScene;

  var AUTO_KEY = 'laserdash.auto.v1';

  LDD.AUTO_KEY = AUTO_KEY;

  LDD.autoFireOn = function () {
    return LDD.safeGet(AUTO_KEY, '1') !== '0';
  };

  LDD.setAutoFire = function (on) {
    LDD.safeSet(AUTO_KEY, on ? '1' : '0');
  };

  LDD.haptic = function (pattern) {
    try {
      if (navigator && typeof navigator.vibrate === 'function') navigator.vibrate(pattern);
    } catch (e) { /* not supported: stay silent */ }
  };

  var baseCreate = GameScene.prototype.create;
  GameScene.prototype.create = function () {
    baseCreate.call(this);
    this.autoFire = LDD.autoFireOn();
    this.paintSettings();
  };

  var ROWS = [190, 250, 310, 370];

  /* -------------------------------------------------------------- settings --- */

  GameScene.prototype.buildSettings = function () {
    var self = this;
    if (this.settingsBuilt) return;
    this.settingsBuilt = true;

    var layer = this.add.container(0, 0).setDepth(88).setVisible(false);
    var dim = this.add.graphics();
    dim.fillStyle(0x050811, 0.94);
    dim.fillRect(0, -1400, W, 3400);
    var panel = this.add.graphics();
    panel.fillStyle(C.bg, 0.98);
    panel.fillRoundedRect(20, 78, W - 40, 500, 18);
    panel.lineStyle(1.6, C.cyan, 0.65);
    panel.strokeRoundedRect(20, 78, W - 40, 500, 18);
    var head = this.add.text(42, 104, 'SETTINGS', {
      fontFamily: DISPLAY, fontSize: '18px', fontStyle: 'bold', color: '#ffb800',
      shadow: { offsetX: 0, offsetY: 0, color: '#ffb800', blur: 12, fill: true }
    });
    var closeX = this.add.text(W - 44, 104, '\u00d7', {
      fontFamily: DISPLAY, fontSize: '22px', fontStyle: 'bold', color: '#ffffff'
    }).setOrigin(1, 0);
    var rule = this.add.graphics();
    rule.lineStyle(1, 0xffffff, 0.16);
    rule.lineBetween(42, 132, W - 42, 132);
    layer.add([dim, panel, head, closeX, rule]);

    var labels = ['CONTROL MODE', 'AUTO-FIRE', 'SCREEN SHAKE', 'SOUND FX'];
    for (var i = 0; i < labels.length; i++) {
      var y = ROWS[i];
      var lab = this.add.text(42, y - 7, labels[i], {
        fontFamily: MONO, fontSize: '10px', fontStyle: 'bold', color: '#cbd5e1'
      });
      var sep = this.add.graphics();
      sep.lineStyle(1, 0xffffff, 0.08);
      sep.lineBetween(42, y + 26, W - 42, y + 26);
      layer.add([lab, sep]);
    }

    var mk = function (label, y, colour, fn) {
      var b = self.addButton(layer, label, W - 112, y, 148, 38, fn, {
        size: 10, color: colour
      });
      b.group = 'settings';
      b.t.setOrigin(0.5);
      return b;
    };

    this.menuDragBtn = mk('RELATIVE', ROWS[0], COL.cyan, function () {
      var next = self.isRelative() ? 'on' : 'rel';
      LDD.setDragMode(next);
      self.dragMode = next;
      self.paintSettings();
      LDD.audio.ui();
    });

    this.menuAutoBtn = mk('ON', ROWS[1], COL.orb, function () {
      self.autoFire = !self.autoFire;
      LDD.setAutoFire(self.autoFire);
      self.paintSettings();
      LDD.audio.ui();
    });

    this.menuShakeBtn = mk('ON', ROWS[2], COL.violet, function () {
      LDD.safeSet('laserdash.shake.v1', LDD.shakeOn() ? '0' : '1');
      self.paintSettings();
      LDD.audio.ui();
    });

    this.menuSoundBtn = mk('ON', ROWS[3], C.gold, function () {
      self.audio.toggleMute();
      self.drawTop();
      self.paintSettings();
      LDD.audio.ui();
    });

    this.settingsCloseBtn = this.addButton(layer, 'CLOSE', W / 2, 536, 200, 40, function () {
      self.closeSettings();
    }, { size: 12, color: C.cyan });
    this.settingsCloseBtn.group = 'settings';
    this.setGroup('settings', false);
    this.settingsLayer = layer;
    this.paintSettings();
  };

  GameScene.prototype.openSettings = function () {
    if (!this.settingsLayer) this.buildSettings();
    this.settingsOpen = true;
    this.setButtons(false);
    this.setGroup('settings', true);
    this.paintSettings();
    this.settingsLayer.setVisible(true).setAlpha(0);
    this.tweens.add({ targets: this.settingsLayer, alpha: 1, duration: 140 });
  };

  GameScene.prototype.closeSettings = function () {
    this.settingsOpen = false;
    if (this.settingsLayer) this.settingsLayer.setVisible(false);
    this.setGroup('settings', false);
    if (this.mode === 'menu' && !this.skinsOpen && !this.levelsOpen && !this.helpOpen) {
      this.setButtons(true);
    }
    this.refreshMenu();
  };

  GameScene.prototype.clickSettings = function (p) {
    this.clickButtons(p, this.uiOff);
  };

  GameScene.prototype.paintSettings = function () {
    if (this.menuDragBtn) {
      this.menuDragBtn.t.setText(this.isRelative() ? 'RELATIVE' : 'ON SHIP');
    }
    if (this.menuAutoBtn) {
      this.menuAutoBtn.t.setText(this.autoFire ? 'ON' : 'OFF');
      this.menuAutoBtn.t.setColor(this.autoFire ? '#9dff6b' : '#94a3b8');
    }
    if (this.menuShakeBtn) {
      this.menuShakeBtn.t.setText(LDD.shakeOn() ? 'ON' : 'OFF');
      this.menuShakeBtn.t.setColor(LDD.shakeOn() ? '#9dff6b' : '#94a3b8');
    }
    if (this.menuSoundBtn) {
      var off = this.audio.isMuted();
      this.menuSoundBtn.t.setText(off ? 'OFF' : 'ON');
      this.menuSoundBtn.t.setColor(off ? '#94a3b8' : '#9dff6b');
    }
  };

  var baseMenu = GameScene.prototype.buildMenu;
  GameScene.prototype.buildMenu = function () {
    baseMenu.call(this);
    this.buildSettings();
  };

  /* ------------------------------------------------------------- auto-fire --- */

  var baseShooting = GameScene.prototype.updateShooting;
  GameScene.prototype.updateShooting = function (dt) {
    if (!this.autoFire) {
      var manual = this.fireHeld || (this.keys.space && this.keys.space.isDown);
      if (!manual) return;
    }
    baseShooting.call(this, dt);
  };

  /* --------------------------------------------------------------- haptics --- */

  var baseDash = GameScene.prototype.tryDash;
  GameScene.prototype.tryDash = function () {
    var was = this.dashT;
    baseDash.call(this);
    if (!was && this.dashT > 0) LDD.haptic(15);
  };

  var baseDamage = GameScene.prototype.damagePlayer;
  GameScene.prototype.damagePlayer = function (dmg, sx, sy) {
    var before = this.campaign ? this.hitsLeft : this.shield;
    var inv = this.invulnMs;
    baseDamage.call(this, dmg, sx, sy);
    var after = this.campaign ? this.hitsLeft : this.shield;
    if (after !== before && this.invulnMs !== inv) LDD.haptic(30);
  };
})(window.LDD);
