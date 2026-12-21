/* ============================================================================
 *  LASER DODGE & DASH — settings modal, auto-fire and haptics
 *  Saved switches: CONTROL MODE, AUTO-FIRE, SHAKE, VIBRATION, SOUND, LANGUAGE,
 *  VOLUME, CLEAR PROGRESS, PERFORMANCE and REDUCE FLASHING. Keys: laserdash.auto.v1,
 *  laserdash.lang.v1, laserdash.haptic.v1, laserdash.vol.v1, laserdash.flash.v1
 *  (sound and shake keep their old keys).
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var C = { bg: 0x070b14, cyan: 0x00f0ff, pink: 0xff2a7a, gold: 0xffb800, purple: 0x9d4edd, laser: 0xff2d55 };
  var MONO = LDD.MONO;
  var DISPLAY = 'Orbitron, Arial, "Helvetica Neue", Helvetica, sans-serif';
  var GameScene = LDD.GameScene;

  var AUTO_KEY = 'laserdash.auto.v1';
  var HAPTIC_KEY = 'laserdash.haptic.v1';

  LDD.AUTO_KEY = AUTO_KEY;
  LDD.HAPTIC_KEY = HAPTIC_KEY;

  LDD.hapticOn = function () {
    return LDD.safeGet(HAPTIC_KEY, '1') !== '0';
  };

  LDD.setHaptic = function (on) {
    LDD.safeSet(HAPTIC_KEY, on ? '1' : '0');
  };

  LDD.autoFireOn = function () {
    return LDD.safeGet(AUTO_KEY, '1') !== '0';
  };

  LDD.setAutoFire = function (on) {
    LDD.safeSet(AUTO_KEY, on ? '1' : '0');
  };

  // One switch for every buzz in the game. A phone without vibration is fine.
  LDD.haptic = function (pattern) {
    if (!LDD.hapticOn()) return;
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

  var ROWS = [136, 176, 216, 256, 296, 336, 376, 416, 456, 496, 536, 576];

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
    panel.fillRoundedRect(20, 70, W - 40, 588, 18);
    panel.lineStyle(1.6, C.cyan, 0.65);
    panel.strokeRoundedRect(20, 70, W - 40, 588, 18);
    var head = this.add.text(42, 96, 'SETTINGS', {
      fontFamily: DISPLAY, fontSize: '18px', fontStyle: 'bold', color: '#ffb800',
      shadow: { offsetX: 0, offsetY: 0, color: '#ffb800', blur: 12, fill: true }
    });
    var closeX = this.add.text(W - 44, 96, '\u00d7', {
      fontFamily: DISPLAY, fontSize: '22px', fontStyle: 'bold', color: '#ffffff'
    }).setOrigin(1, 0);
    var rule = this.add.graphics();
    rule.lineStyle(1, 0xffffff, 0.16);
    rule.lineBetween(42, 124, W - 42, 124);
    layer.add([dim, panel, head, closeX, rule]);

    var labels = ['CONTROL MODE', 'AUTO-FIRE', 'SCREEN SHAKE', 'VIBRATION', 'SOUND FX',
      'LANGUAGE', 'VOLUME', 'CLEAR PROGRESS', 'PERFORMANCE', 'REDUCE FLASHING', 'ASSIST OFFERS', 'GHOST'];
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

    this.menuHapticBtn = mk('ON', ROWS[3], COL.violet, function () {
      LDD.setHaptic(!LDD.hapticOn());
      self.paintSettings();
      LDD.audio.ui();
      if (LDD.hapticOn()) LDD.haptic(12);
    });

    this.menuSoundBtn = mk('ON', ROWS[4], C.gold, function () {
      self.audio.toggleMute();
      self.drawTop();
      self.paintSettings();
      LDD.audio.ui();
    });

    this.menuLangBtn = mk('ENGLISH', ROWS[5], C.cyan, function () {
      LDD.toggleLang();
      self.paintSettings();
      LDD.audio.ui();
    });

    this.menuVolBtn = mk('100%', ROWS[6], COL.orb, function () {
      var steps = [0.25, 0.5, 0.75, 1];
      var cur = self.audio.getVolume ? self.audio.getVolume() : 1;
      var i = 0;
      for (var s = 0; s < steps.length; s++) if (Math.abs(steps[s] - cur) < 0.02) i = s;
      self.audio.setVolume(steps[(i + 1) % steps.length]);
      self.paintSettings();
      LDD.audio.ui();
    });

    this.menuClearBtn = mk('CLEAR', ROWS[7], C.laser, function () {
      var now = Date.now();
      if (!self._clearArm || now - self._clearArm > 4000) {
        self._clearArm = now;
        self.paintSettings();
        LDD.audio.ui();
        return;
      }
      self._clearArm = 0;
      LDD.clearProgress();
    });

    this.menuPerfBtn = mk('NORMAL', ROWS[8], COL.orb, function () {
      var on = LDD.perf ? !LDD.perf.active() : false;
      if (LDD.perf) LDD.perf.setMode(on ? 'light' : 'normal', self);
      self.paintSettings();
      LDD.audio.ui();
    });

    this.menuFlashBtn = mk('OFF', ROWS[9], COL.cyan, function () {
      var on = !(LDD.reduceFlashOn && LDD.reduceFlashOn());
      if (LDD.setReduceFlash) LDD.setReduceFlash(on);
      self.paintSettings();
      LDD.audio.ui();
    });

    this.menuAssistBtn = mk('ON', ROWS[10], COL.cyan, function () {
      var on = LDD.adaptive && LDD.adaptive.offersOn ? !LDD.adaptive.offersOn() : !self.assistOffersOn;
      self.assistOffersOn = on;
      if (LDD.adaptive && LDD.adaptive.setOffers) LDD.adaptive.setOffers(on);
      self.paintSettings();
      LDD.audio.ui();
    });

    this.menuGhostBtn = mk('ON', ROWS[11], COL.cyan, function () {
      var gOn = LDD.ghost && LDD.ghost.on ? !LDD.ghost.on() : !self.ghostOn;
      self.ghostOn = gOn;
      if (LDD.ghost && LDD.ghost.setOn) LDD.ghost.setOn(gOn);
      self.paintSettings();
      LDD.audio.ui();
    });

    this.settingsCloseBtn = this.addButton(layer, 'CLOSE', W / 2, 620, 200, 40, function () {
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
    if (this.paintPause) this.paintPause();
    this.refreshMenu();
  };

  GameScene.prototype.clickSettings = function (p) {
    // the settings layer is not shifted like the menu layer
    this.clickButtons(p, 0);
  };

  LDD.clearProgress = function () {
    try {
      var keys = [];
      for (var i = 0; i < window.localStorage.length; i++) {
        var k = window.localStorage.key(i);
        if (k && k.indexOf('laserdash.') === 0) keys.push(k);
      }
      for (var j = 0; j < keys.length; j++) window.localStorage.removeItem(keys[j]);
    } catch (e) { /* storage blocked: nothing to clear */ }
    window.location.reload();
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
    if (this.menuHapticBtn) {
      var hzOn = LDD.hapticOn();
      this.menuHapticBtn.t.setText(hzOn ? 'ON' : 'OFF');
      this.menuHapticBtn.t.setColor(hzOn ? '#9dff6b' : '#94a3b8');
    }
    if (this.menuSoundBtn) {
      var off = this.audio.isMuted();
      this.menuSoundBtn.t.setText(off ? 'OFF' : 'ON');
      this.menuSoundBtn.t.setColor(off ? '#94a3b8' : '#9dff6b');
    }
    if (this.menuLangBtn) {
      var lang = LDD.lang();
      this.menuLangBtn.t.setText(
        lang === 'ar' ? 'ARABIC' : lang === 'fr' ? 'FRENCH' :
        lang === 'es' ? 'SPANISH' : 'ENGLISH');
    }
    if (this.menuVolBtn) {
      var vol = this.audio.getVolume ? this.audio.getVolume() : 1;
      this.menuVolBtn.t.setText(Math.round(vol * 100) + '%');
    }
    if (this.menuClearBtn) {
      var armed = this._clearArm && Date.now() - this._clearArm <= 4000;
      this.menuClearBtn.t.setText(armed ? 'TAP AGAIN' : 'CLEAR');
      this.menuClearBtn.t.setColor(armed ? '#ff8aa6' : '#eafcff');
    }
    if (this.menuPerfBtn) {
      var perfLight = !!(LDD.perf && LDD.perf.active());
      this.menuPerfBtn.t.setText(perfLight ? 'LIGHT' : 'NORMAL');
      this.menuPerfBtn.t.setColor(perfLight ? '#ffb800' : '#9dff6b');
    }
    if (this.menuFlashBtn) {
      var flashSafe = !!(LDD.reduceFlashOn && LDD.reduceFlashOn());
      this.menuFlashBtn.t.setText(flashSafe ? 'ON' : 'OFF');
      this.menuFlashBtn.t.setColor(flashSafe ? '#9dff6b' : '#94a3b8');
    }
    if (this.menuAssistBtn) {
      var offersOn = !!(LDD.adaptive && LDD.adaptive.offersOn ? LDD.adaptive.offersOn() : this.assistOffersOn !== false);
      this.menuAssistBtn.t.setText(offersOn ? 'ON' : 'OFF');
      this.menuAssistBtn.t.setColor(offersOn ? '#9dff6b' : '#94a3b8');
    }
    if (this.menuGhostBtn) {
      var ghostOn = !!(LDD.ghost && LDD.ghost.on ? LDD.ghost.on() : this.ghostOn !== false);
      this.menuGhostBtn.t.setText(ghostOn ? 'ON' : 'OFF');
      this.menuGhostBtn.t.setColor(ghostOn ? '#9dff6b' : '#94a3b8');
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
