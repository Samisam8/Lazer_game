/* ============================================================================
 *  LASER DODGE & DASH — BOMB button
 *  One charge, ready at the start of a run. It slows every enemy and clears
 *  their shots for a moment. Every 12 kills refills it. Sits at the bottom
 *  right, thumb-sized, never over the ship.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var MONO = LDD.MONO;
  var GameScene = LDD.GameScene;

  var NEED = 12;
  var SLOW_TIME = 2.8;

  GameScene.prototype.resetBomb = function () {
    this.bombReady = true;
    this.bombKills = 0;
    this.bombNeed = NEED;
    this.bombT = 0;
    this.bombPulse = 0;
  };

  var baseReset = GameScene.prototype.resetRun;
  GameScene.prototype.resetRun = function (daily, level) {
    baseReset.call(this, daily, level);
    this.resetBomb();
  };

  var baseCreate = GameScene.prototype.create;
  GameScene.prototype.create = function () {
    baseCreate.call(this);
    if (!this.resetBomb) this.resetBomb();
    if (!this.bombLabel) {
      this.bombLabel = this.add.text(W - 62, this.H - 48, 'BOMB [1]', {
        fontFamily: MONO, fontSize: '10px', fontStyle: 'bold', color: '#ffd9e4'
      }).setOrigin(0.5).setDepth(30).setVisible(false);
    }
  };

  GameScene.prototype.tryBomb = function () {
    if (this.mode !== 'play' || !this.bombReady || this.introT > 0) return false;
    this.bombReady = false;
    this.bombKills = 0;
    this.bombT = SLOW_TIME;
    this.pausedSpawn = Math.max(this.pausedSpawn, 0.35);

    this.foeShots.length = 0;
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e.flash !== undefined) e.flash = Math.max(e.flash, 0.12);
    }

    this.ringPulse(this.ship.x, this.ship.y, COL.ice, 20, 9, 620);
    this.ringPulse(this.ship.x, this.ship.y, COL.cyan, 10, 6, 480);
    this.cameras.main.flash(200, 80, 150, 180);
    LDD.shake(this, 260, 0.013);
    this.audio.bigBoom();
    this.audio.fire();
    this.showPopup(W / 2, this.H * 0.44, 'BOMB  TIME SLOW', COL.cyan);
    if (LDD.haptic) LDD.haptic(40);
    return true;
  };

  var baseKill = GameScene.prototype.onKill;
  GameScene.prototype.onKill = function (e) {
    baseKill.call(this, e);
    if (this.bombReady) return;
    this.bombKills += 1;
    if (this.bombKills >= this.bombNeed) {
      this.bombReady = true;
      this.bombKills = 0;
      this.showPopup(this.ship.x, this.ship.y - 52, 'BOMB READY', COL.gold);
      this.audio.power();
    }
  };

  var baseEnemies = GameScene.prototype.updateEnemies;
  GameScene.prototype.updateEnemies = function (dt) {
    if (this.bombT > 0 && this.mode === 'play') {
      this.bombT = Math.max(0, this.bombT - dt);
      baseEnemies.call(this, dt * 0.3);
      return;
    }
    baseEnemies.call(this, dt);
  };

  GameScene.prototype.hitBomb = function (p) {
    return Math.hypot(p.x - (W - 62), p.y - (this.H - 70)) <= 52;
  };

  GameScene.prototype.placeBomb = function () {
    if (this.bombLabel) this.bombLabel.setPosition(W - 62, this.H - 48);
  };

  var baseLayout = GameScene.prototype.layout;
  GameScene.prototype.layout = function () {
    baseLayout.call(this);
    this.placeBomb();
  };

  var baseRender = GameScene.prototype.renderHud;
  GameScene.prototype.renderHud = function () {
    baseRender.call(this);
    if (!this.gBomb) this.gBomb = this.add.graphics().setDepth(21);
    var g = this.gBomb;
    g.clear();
    var show = this.isTouch && this.mode === 'play' && this.hudOn;
    if (this.bombLabel) {
      this.bombLabel.setPosition(W - 62, this.H - 48)
        .setDepth(30)
        .setText(this.bombReady ? 'BOMB [1]' : 'BOMB [' + Math.max(0, this.bombNeed - this.bombKills) + ']')
        .setVisible(show);
    }
    if (!show) return;

    var cx = W - 62;
    var cy = this.H - 70;
    var ready = this.bombReady;

    g.fillStyle(ready ? 0x1b0a20 : 0x12070f, ready ? 0.72 : 0.5);
    g.fillCircle(cx, cy, 44);
    g.lineStyle(ready ? 2.8 : 2, ready ? COL.magenta : 0x6b3345, ready ? 0.95 : 0.7);
    g.strokeCircle(cx, cy, 44);

    if (!ready) {
      var p = Math.min(1, this.bombKills / this.bombNeed);
      g.lineStyle(4, COL.gold, 0.5);
      g.beginPath();
      g.arc(cx, cy, 45, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p);
      g.strokePath();
    }

    // bomb glyph
    g.fillStyle(ready ? COL.ice : 0x6d8798, ready ? 0.95 : 0.6);
    g.fillCircle(cx, cy - 8, 11);
    g.lineStyle(2, ready ? COL.ice : 0x6d8798, ready ? 0.95 : 0.6);
    g.lineBetween(cx + 5, cy - 17, cx + 11, cy - 23);
    g.fillStyle(ready ? COL.gold : 0x8a6a30, 1);
    g.fillCircle(cx + 12, cy - 24, 2.6);

    if (ready) {
      g.lineStyle(1.4, COL.magenta, 0.5 + 0.3 * Math.sin(this.now / 180));
      g.strokeCircle(cx, cy, 47);
    }
  };
})(window.LDD);
