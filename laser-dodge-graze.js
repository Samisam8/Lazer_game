/* ============================================================================
 *  LASER DODGE & DASH — graze energy
 *  Passing close to an enemy bullet charges a thin energy bar under the HUD.
 *  Each graze sparks and ticks score. A full bar can be spent on a GRAZE
 *  BURST: it clears every enemy bullet and gives a short shield.
 *  Own meter, own key-free state: it resets with each run.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var MONO = LDD.MONO;
  var HIT_R = LDD.HIT_R;
  var GameScene = LDD.GameScene;

  var BAR_X = 16;
  var BAR_Y = 128;
  var BAR_W = 118;
  var BAR_H = 6;
  var GRAZE_R = 34;
  var PER_GRAZE = 0.042;
  var BURST_TIME = 1.1;

  GameScene.prototype.resetGraze = function () {
    this.graze = 0;
    this.grazeFull = false;
    this.burstT = 0;
    this.grazeKills = 0;
  };

  var baseReset = GameScene.prototype.resetRun;
  GameScene.prototype.resetRun = function (daily, level) {
    baseReset.call(this, daily, level);
    this.resetGraze();
  };

  var baseCreate = GameScene.prototype.create;
  GameScene.prototype.create = function () {
    baseCreate.call(this);
    this.gEnergy = this.add.graphics().setDepth(23);
    this.grazeLabel = this.add.text(BAR_X + BAR_W + 8, BAR_Y - 1, 'GRAZE', {
      fontFamily: MONO, fontSize: '7px', color: '#5f8ba3'
    }).setDepth(23).setVisible(false);
    this.grazeTip = this.add.text(BAR_X + BAR_W / 2, BAR_Y + 11, 'FULL  ·  TAP HERE', {
      fontFamily: MONO, fontSize: '7px', color: '#e0b44d'
    }).setOrigin(0.5).setDepth(23).setVisible(false);

    var self = this;
    this.input.on('pointerdown', function (p) {
      if (!self.isTouch || self.mode !== 'play' || !self.grazeFull) return;
      if (p.y >= BAR_Y - 10 && p.y <= BAR_Y + 22 && p.x >= 8 && p.x <= 190) self.spendGraze();
    });
    this.grazeKey = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.E);
  };

  GameScene.prototype.addGraze = function (b) {
    this.graze = Math.min(1, this.graze + PER_GRAZE);
    this.score += 6 * (this.multiplier || 1);
    this.grazeKills++;
    this.sparkBurst.explode(2, b.x, b.y);
    this.showScore(b.x, b.y - 6, 6);
    this.audio.orb(this.combo, false);
    if (this.graze >= 1 && !this.grazeFull) {
      this.grazeFull = true;
      this.showPopup(this.ship.x, this.ship.y - 44, 'GRAZE READY', COL.gold);
    }
  };

  GameScene.prototype.spendGraze = function () {
    if (!this.grazeFull) return;
    this.grazeFull = false;
    this.graze = 0;
    this.burstT = BURST_TIME;
    this.foeShots.length = 0;
    this.score += 250;
    this.ringPulse(this.ship.x, this.ship.y, COL.gold, 26, 8, 560);
    this.ringPulse(this.ship.x, this.ship.y, COL.ice, 14, 5, 420);
    this.cameras.main.flash(180, 90, 70, 20);
    this.showPopup(W / 2, this.H * 0.46, 'GRAZE BURST', COL.gold);
    this.audio.fever();
    if (LDD.haptic) LDD.haptic(25);
  };

  var baseUpdate = GameScene.prototype.update;
  GameScene.prototype.update = function (time, delta) {
    baseUpdate.call(this, time, delta);
    if (this.mode !== 'play' || !this.ship || this.ship.visible === false) return;
    if (this.introT > 0) return;

    if (this.burstT > 0) {
      this.burstT = Math.max(0, this.burstT - delta / 1000);
      this.invulnMs = Math.max(this.invulnMs, 40);
    }

    var hold = HIT_R + 4;
    for (var i = 0; i < this.foeShots.length; i++) {
      var b = this.foeShots[i];
      if (b.grazed) continue;
      var d = Math.hypot(b.x - this.ship.x, b.y - this.ship.y);
      if (d <= GRAZE_R && d > hold) {
        b.grazed = true;
        this.addGraze(b);
      }
    }

    if (this.grazeKey && Phaser.Input.Keyboard.JustDown(this.grazeKey)) this.spendGraze();
  };

  var baseRender = GameScene.prototype.renderHud;
  GameScene.prototype.renderHud = function () {
    baseRender.call(this);
    if (!this.gEnergy) return;
    var g = this.gEnergy;
    g.clear();
    var show = this.mode === 'play' && this.hudOn;
    if (!show) {
      this.grazeLabel.setVisible(false);
      this.grazeTip.setVisible(false);
      return;
    }
    if (this.grazeLabel) this.grazeLabel.setVisible(true);

    g.fillStyle(0x0a1c28, 0.85);
    g.fillRoundedRect(BAR_X, BAR_Y, BAR_W, BAR_H, 3);
    g.lineStyle(1, 0x24566d, 0.7);
    g.strokeRoundedRect(BAR_X, BAR_Y, BAR_W, BAR_H, 3);
    var p = Math.max(0.02, this.graze || 0);
    g.fillStyle(this.grazeFull ? COL.gold : COL.cyan, 0.95);
    g.fillRoundedRect(BAR_X, BAR_Y, BAR_W * p, BAR_H, 3);
    if (this.grazeFull) {
      g.lineStyle(1.4, COL.gold, 0.45 + 0.35 * Math.sin(this.now / 140));
      g.strokeRoundedRect(BAR_X - 2, BAR_Y - 2, BAR_W + 4, BAR_H + 4, 4);
    }
    if (this.grazeTip) this.grazeTip.setVisible(!!this.grazeFull);
  };
})(window.LDD);
