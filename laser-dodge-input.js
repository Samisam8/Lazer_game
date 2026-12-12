/* ============================================================================
 *  LASER DODGE & DASH — every input path
 *  Touch: drag anywhere to fly, tap to fire, hold FIRE, tap DASH, pause.
 *  Keyboard: WASD / arrows, Space fire, Shift dash, M mute, Esc pause, Enter.
 *  Losing focus pauses the run.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var GameScene = LDD.GameScene;

  function near(px, py, x, y, r) {
    return Math.hypot(px - x, py - y) <= r;
  }

  GameScene.prototype.hitMute = function (p) {
    return near(p.x, p.y, W - 72, 28, 22);
  };

  GameScene.prototype.hitPause = function (p) {
    // 26 px radius so a thumb that lands just beside the icon still counts
    return near(p.x, p.y, W - 28, 28, 26);
  };

  GameScene.prototype.hitDash = function (p) {
    return near(p.x, p.y, 62, this.H - 70, 50);
  };

  GameScene.prototype.hitFire = function (p) {
    return near(p.x, p.y, W - 62, this.H - 60, 48);
  };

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
      esc: Phaser.Input.Keyboard.KeyCodes.ESC,
      mute: Phaser.Input.Keyboard.KeyCodes.M
    });

    this.input.keyboard.addCapture([
      Phaser.Input.Keyboard.KeyCodes.SPACE,
      Phaser.Input.Keyboard.KeyCodes.UP,
      Phaser.Input.Keyboard.KeyCodes.DOWN,
      Phaser.Input.Keyboard.KeyCodes.LEFT,
      Phaser.Input.Keyboard.KeyCodes.RIGHT,
      Phaser.Input.Keyboard.KeyCodes.SHIFT
    ]);

    this.input.on('pointerdown', function (p) {
      self.isTouch = self.isTouch || p.wasTouch === true;
      self.audio.unlock();
      self.paintSettings();

      if (self.settingsOpen) {
        self.clickSettings(p);
        return;
      }
      if (self.mode !== 'menu' && self.hitMute(p)) {
        self.toggleMute();
        return;
      }
      if (self.mode === 'menu' && self.hitHelp(p)) {
        self.showHelp();
        return;
      }
      if (self.hitPause(p) && (self.mode === 'play' || self.mode === 'pause')) {
        if (self.mode === 'play') self.pauseGame();
        else self.resumeGame();
        return;
      }

      if (self.introCard || self.gateLayer) {
        self.clickGate(p);
        return;
      }

      if (self.mode === 'pause') {
        if (self.clickPause) self.clickPause(p);
        return;
      }

      if (self.mode === 'play') {
        if (self.isTouch && self.hitDash(p)) {
          self.dashPointerId = p.id;
          self.tryDash();
          return;
        }
        if (self.isTouch && self.hitBomb(p)) {
          self.tryBomb();
          return;
        }
        self.dragDown(p);
        return;
      }

      if (self.mode === 'over' && !self.skinsOpen) {
        self.clickButtons(p, self.uiOff);
        return;
      }

      if (self.mode === 'menu') {
        if (self.helpOpen) {
          self.clickButtons(p, self.uiOff);
        } else if (self.settingsOpen) {
          self.clickSettings(p);
        } else if (self.skinsOpen) {
          self.clickSkins(p);
        } else if (self.showroomOpen) {
          self.clickShowroom(p);
        } else if (self.levelsOpen) {
          self.clickLevel(p);
          if (self.levelsOpen) {
            self._mapSwipeX = p.x;
            self._mapSwipeMoved = false;
          }
        } else if (self.retClick && self.retClick(p)) {
          /* handled by streak, missions, achievements, board or prestige */
        } else if (!(self.clickHome && self.clickHome(p))) {
          self.clickButtons(p, self.uiOff);
        }
      }
    });

    this.input.on('pointermove', function (p) {
      if (self.mode === 'play' && p.isDown) self.dragMove(p);
      if (self.levelsOpen && self._mapSwipeX != null && p.isDown) {
        if (Math.abs(p.x - self._mapSwipeX) > 30) self._mapSwipeMoved = true;
      }
    });

    var release = function (p) {
      if (self.levelsOpen && self._mapSwipeMoved && self._mapSwipeX != null) {
        var dx = p.x - self._mapSwipeX;
        if (Math.abs(dx) > 40) {
          var cur = self.mapGalaxy || 1;
          var next = dx < 0 ? cur + 1 : cur - 1;
          if (next >= 1 && next <= 10 && LDD.galaxyUnlocked(next)) {
            self.mapGalaxy = next;
            if (typeof self.paintLevels === 'function') self.paintLevels();
            LDD.audio.ui();
          }
        }
      }
      self._mapSwipeX = null;
      self._mapSwipeMoved = false;
      if (self.mode === 'play') self.dragUp(p);
      if (p.id === self.dashPointerId) self.dashPointerId = -1;
      if (p.id === self.firePointerId) {
        self.firePointerId = -1;
        self.fireHeld = false;
      }
    };
    this.input.on('pointerup', release);
    this.input.on('pointerupoutside', release);
    this.input.on('gameout', function () {
      self.cancelDrag();
      self.fireHeld = false;
    });

    this.game.events.on('blur', function () {
      self.cancelDrag();
      self.fireHeld = false;
      if (self.mode === 'play') self.pauseGame();
    });

    document.addEventListener('visibilitychange', function () {
      if (document.hidden && self.mode === 'play') self.pauseGame();
    });

    window.addEventListener('resize', function () {
      var w = window.innerWidth;
      var h = window.innerHeight;
      if (!(w > 0) || !(h > 0)) return;
      self.scale.setGameSize(390, LDD.computeH());
      self.layout();
    });

    this.input.keyboard.on('keydown', function () {
      self.audio.unlock();
    });
  };

  GameScene.prototype.clickButtons = function (p, off) {
    var py = p.y - off;
    for (var i = 0; i < this.buttons.length; i++) {
      var b = this.buttons[i];
      if (this.hitButton(b, p.x, py)) {
        LDD.audio.ui();
        b.onClick();
        return true;
      }
    }
    return false;
  };

  GameScene.prototype.pauseGame = function () {
    if (this.mode !== 'play') return;
    this.mode = 'pause';
    this.fireHeld = false;
    this.paused = true;
    this.cancelDrag();
    if (this.layoutPause) this.layoutPause();
    if (this.paintPause) this.paintPause();
    if (this.pauseLayer) this.pauseLayer.setVisible(true);
    this.audio.pause();
  };

  GameScene.prototype.resumeGame = function () {
    if (this.mode !== 'pause') return;
    this.mode = 'play';
    this.paused = false;
    if (this.pauseLayer) this.pauseLayer.setVisible(false);
    LDD.audio.unlock();
    this.audio.ui();
  };

  GameScene.prototype.paintPause = function () {
    if (!this.pauseBtns) return;
    var off = this.audio.isMuted();
    for (var i = 0; i < this.pauseBtns.length; i++) {
      var b = this.pauseBtns[i];
      if (b.id === 'sound') {
        var label = off ? 'SOUND  OFF' : 'SOUND  ON';
        if (b.text._en !== label) b.text.setText(label);
        b.text.setColor(off ? '#94a3b8' : '#ff8aa6');
      }
    }
  };

  /** Pause overlay buttons: resume, restart, map, sound, plus the gear. */
  GameScene.prototype.clickPause = function (p) {
    var g = this.pauseGear;
    if (g && Math.hypot(p.x - g.x, p.y - g.y) <= g.r + 8) {
      this.openSettings();
      return true;
    }
    var list = this.pauseBtns || [];
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
        if (b.id === 'resume') {
          this.resumeGame();
        } else if (b.id === 'restart') {
          this.restartLevel();
        } else if (b.id === 'map') {
          this.exitToMap();
        } else if (b.id === 'sound') {
          this.toggleMute();
          this.paintPause();
        }
        return true;
      }
    }
    return true;
  };

  GameScene.prototype.restartLevel = function () {
    if (this.pauseLayer) this.pauseLayer.setVisible(false);
    this.paused = false;
    this.settingsOpen = false;
    if (this.settingsLayer) this.settingsLayer.setVisible(false);
    LDD.audio.ui();
    if (this.campaign && this.levelNum) this.startLevel(this.levelNum);
    else this.startGame(this.daily);
  };

  GameScene.prototype.exitToMap = function () {
    if (this.pauseLayer) this.pauseLayer.setVisible(false);
    this.paused = false;
    this.settingsOpen = false;
    if (this.settingsLayer) this.settingsLayer.setVisible(false);
    LDD.audio.ui();
    var wasCampaign = !!this.campaign;
    this.mode = 'menu';
    this.showMenu();
    if (wasCampaign && typeof this.openLevels === 'function') this.openLevels();
  };

  GameScene.prototype.handleActions = function () {
    if (Phaser.Input.Keyboard.JustDown(this.keys.mute)) this.toggleMute();

    if (Phaser.Input.Keyboard.JustDown(this.keys.esc)) {
      if (this.settingsOpen) this.closeSettings();
      else if (this.mode === 'play') this.pauseGame();
      else if (this.mode === 'pause') this.resumeGame();
      else if (this.helpOpen) this.hideHelp();
    }

    if (this.mode === 'play') {
      if (Phaser.Input.Keyboard.JustDown(this.keys.shift)) this.tryDash();
    } else if (this.mode === 'menu' || this.mode === 'over') {
      if (!this.skinsOpen && !this.levelsOpen && !this.helpOpen &&
        Phaser.Input.Keyboard.JustDown(this.keys.enter)) {
        this.startGame(this.mode === 'over' ? this.daily : false);
      }
    }
  };
})(window.LDD);
