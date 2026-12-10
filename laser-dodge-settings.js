/* ============================================================================
 *  LASER DODGE & DASH — settings row, auto-fire and haptics
 *  Four saved switches under the start menu: DRAG, AUTO-FIRE, SHAKE, SOUND.
 *  New keys only: laserdash.auto.v1 (sound and shake keep their old keys).
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var MONO = LDD.MONO;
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

  /* ------------------------------------------------------------- settings -- */

  GameScene.prototype.buildSettings = function () {
    var self = this;
    if (!this.menuLayer || this.settingsBuilt) return;
    this.settingsBuilt = true;

    var row = this.add.text(W / 2, 508, 'SETTINGS', {
      fontFamily: MONO, fontSize: '8px', color: '#5f8ba3'
    }).setOrigin(0.5);
    this.menuLayer.add(row);
    this.settingsTitle = row;

    var mk = function (label, x, y, colour, fn) {
      var b = self.addButton(self.menuLayer, label, x, y, 168, 22, fn, {
        size: 8.5, color: colour
      });
      b.group = 'menu';
      return b;
    };

    this.menuDragBtn = mk('DRAG: RELATIVE', 105, 526, COL.cyan, function () {
      var next = self.isRelative() ? 'on' : 'rel';
      LDD.setDragMode(next);
      self.dragMode = next;
      self.paintSettings();
      LDD.audio.ui();
    });

    this.menuAutoBtn = mk('AUTO-FIRE: ON', 285, 526, COL.orb, function () {
      self.autoFire = !self.autoFire;
      LDD.setAutoFire(self.autoFire);
      self.paintSettings();
      LDD.audio.ui();
    });

    this.menuShakeBtn = mk('SHAKE: ON', 105, 554, COL.violet, function () {
      LDD.safeSet('laserdash.shake.v1', LDD.shakeOn() ? '0' : '1');
      self.paintSettings();
      LDD.audio.ui();
    });

    this.menuSoundBtn = mk('SOUND: ON', 285, 554, COL.gold, function () {
      self.audio.toggleMute();
      self.drawTop();
      self.paintSettings();
    });

    this.paintSettings();
  };

  GameScene.prototype.paintSettings = function () {
    if (this.menuDragBtn) {
      this.menuDragBtn.t.setText('DRAG: ' + (this.isRelative() ? 'RELATIVE' : 'ON SHIP'));
    }
    if (this.menuAutoBtn) {
      this.menuAutoBtn.t.setText('AUTO-FIRE: ' + (this.autoFire ? 'ON' : 'OFF'));
    }
    if (this.menuShakeBtn) {
      this.menuShakeBtn.t.setText('SHAKE: ' + (LDD.shakeOn() ? 'ON' : 'OFF'));
    }
    if (this.menuSoundBtn) {
      this.menuSoundBtn.t.setText('SOUND: ' + (this.audio.isMuted() ? 'OFF' : 'ON'));
    }
  };

  var baseMenu = GameScene.prototype.buildMenu;
  GameScene.prototype.buildMenu = function () {
    baseMenu.call(this);
    this.buildSettings();
  };

  var baseLayout = GameScene.prototype.layout;
  GameScene.prototype.layout = function () {
    baseLayout.call(this);
    if (this.settingsTitle) this.settingsTitle.setPosition(W / 2, 508);
  };

  /* ------------------------------------------------------------ auto-fire -- */

  var baseShooting = GameScene.prototype.updateShooting;
  GameScene.prototype.updateShooting = function (dt) {
    if (!this.autoFire) {
      var manual = this.fireHeld || (this.keys.space && this.keys.space.isDown);
      if (!manual) return;
    }
    baseShooting.call(this, dt);
  };

  /* --------------------------------------------------------------- haptics -- */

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
