/* ============================================================================
 *  LASER DODGE & DASH — feel and feedback
 *  Capped shake, hit-stop on big kills, floating scores that grow with the
 *  combo, colour bursts per enemy type, bullet and golden-orb trails, a red
 *  vignette on damage and a short white blink on a dying enemy.
 *  Six shared emitters, one fixed text pool and a 300-particle cap.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var MONO = LDD.MONO;
  var GameScene = LDD.GameScene;

  /* ----------------------------------------------------------- shake cap --- */

  var baseShake = LDD.shake;
  LDD.shake = function (scene, dur, mag) {
    baseShake(scene, Math.min(300, dur || 100), Math.min(0.017, mag || 0.004));
  };

  var FXCOL = {
    scout: 0xff3d9a,
    dodger: 0x9dff6b,
    gunship: 0xff9a3c,
    drone: 0xb47bff,
    lasher: 0x35e0c0,
    brute: 0xff6ad5
  };

  /* --------------------------------------------------------------- build --- */

  var baseCreate = GameScene.prototype.create;
  GameScene.prototype.create = function () {
    baseCreate.call(this);
    this.buildJuice();
  };

  GameScene.prototype.buildJuice = function () {
    this.fxBursts = {};

    for (var key in FXCOL) {
      if (!Object.prototype.hasOwnProperty.call(FXCOL, key)) continue;
      this.fxBursts[key] = this.add.particles(0, 0, 'glow', {
        lifespan: { min: 240, max: 560 },
        speed: { min: 40, max: 240 },
        scale: { start: 0.28, end: 0 },
        alpha: { start: 1, end: 0 },
        tint: [FXCOL[key], 0xffffff],
        blendMode: 'ADD',
        emitting: false
      }).setDepth(9);
    }

    // red damage vignette, faded in and out with one tween
    if (!this.redVig) {
      this.redVig = this.add.image(W / 2, this.H / 2, 'vignette')
        .setDisplaySize(W * 1.04, this.H * 1.04)
        .setTint(0xff1730)
        .setAlpha(0)
        .setDepth(16);
    }

    if (!this.gTrail) {
      this.gTrail = this.add.graphics().setDepth(6).setBlendMode(Phaser.BlendModes.ADD);
    }

    this.scoreTexts = [];
    for (var i = 0; i < 10; i++) {
      this.scoreTexts.push(this.add.text(0, 0, '', {
        fontFamily: MONO, fontSize: '14px', fontStyle: 'bold', color: '#eafcff'
      }).setOrigin(0.5).setDepth(91).setVisible(false));
    }
    this.scoreIndex = 0;
    this.juiceOn = true;
  };

  GameScene.prototype.resizeJuice = function () {
    if (this.redVig) {
      this.redVig.setPosition(W / 2, this.H / 2)
        .setDisplaySize(W * 1.04, this.H * 1.04);
    }
  };

  /* -------------------------------------------------------- floating score -- */

  /** A big, readable number at the kill point. Grows with the multiplier. */
  GameScene.prototype.showScore = function (x, y, amount, color) {
    if (!this.scoreTexts) return;
    var t = this.scoreTexts[this.scoreIndex % this.scoreTexts.length];
    this.scoreIndex++;

    var mult = Math.min(8, this.multiplier || 1);
    var size = 13 + mult * 1.9;
    this.tweens.killTweensOf(t);
    t.setText('+' + amount)
      .setFontSize(Math.round(size))
      .setColor(LDD.hex(color || (mult >= 4 ? COL.gold : COL.ice)))
      .setPosition(x, y)
      .setAlpha(1)
      .setScale(0.7)
      .setVisible(true);

    this.tweens.add({
      targets: t, scale: 1.08, duration: 130, ease: 'Back.easeOut'
    });
    this.tweens.add({
      targets: t, y: y - 46, alpha: 0, delay: 120, duration: 620,
      ease: 'Cubic.easeOut',
      onComplete: function () { t.setVisible(false); }
    });
  };

  /* ------------------------------------------------------------ hit punch -- */

  function nowMs() {
    return (window.performance && performance.now) ? performance.now() : Date.now();
  }

  // Hitting an enemy: the short flash and 3 sparks already come from hitEnemy;
  // add a light camera nudge (never with reduce-motion on, at most every 55 ms
  // so rapid fire does not stack into a constant shake).
  var baseHitEnemy = GameScene.prototype.hitEnemy;
  GameScene.prototype.hitEnemy = function (e, dmg) {
    var out = baseHitEnemy.apply(this, arguments);
    if (e && !(LDD.reduceFlashOn && LDD.reduceFlashOn())) {
      var t = nowMs();
      if (!this._hitShakeAt || t - this._hitShakeAt > 55) {
        this._hitShakeAt = t;
        LDD.shake(this, 40, 0.0019);
      }
    }
    return out;
  };

  /* ------------------------------------------------------------ orb pulse -- */

  // Collecting an orb / coin: the short sound comes from collectOrb; add a
  // small size pulse on the ship and the combo line (pure decoration).
  var baseCollectOrb = GameScene.prototype.collectOrb;
  GameScene.prototype.collectOrb = function (orb) {
    baseCollectOrb.apply(this, arguments);
    var self = this;
    if (this.ship && this.tweens && this.ship.scaleX) {
      var sx = this.ship.scaleX, sy = this.ship.scaleY;
      this.tweens.killTweensOf(this.ship);
      this.ship.setScale(sx, sy);
      this.tweens.add({
        targets: this.ship, scaleX: sx * 1.12, scaleY: sy * 1.12,
        duration: 70, yoyo: true, ease: 'Quad.easeOut',
        onComplete: function () { if (self.ship) self.ship.setScale(sx, sy); }
      });
    }
    if (this.comboText && this.tweens) {
      this.tweens.killTweensOf(this.comboText);
      this.comboText.setScale(1);
      this.tweens.add({
        targets: this.comboText, scaleX: 1.2, scaleY: 1.2,
        duration: 80, yoyo: true, ease: 'Quad.easeOut',
        onComplete: function () { if (self.comboText) self.comboText.setScale(1); }
      });
    }
  };

  /* --------------------------------------------------------------- damage -- */

  var baseDamage = GameScene.prototype.damagePlayer;
  GameScene.prototype.damagePlayer = function (dmg, sx, sy) {
    var before = this.campaign ? this.hitsLeft : this.shield;
    var inv = this.invulnMs;
    baseDamage.call(this, dmg, sx, sy);
    var after = this.campaign ? this.hitsLeft : this.shield;
    if (after !== before && this.invulnMs !== inv && this.redVig) {
      this.tweens.killTweensOf(this.redVig);
      this.redVig.setAlpha(0.55);
      this.tweens.add({
        targets: this.redVig, alpha: 0, duration: 380, ease: 'Cubic.easeOut'
      });
      this.hitStop(28);
    }
  };

  /* ----------------------------------------------------------------- kills -- */

  /** Live particles in the shared bursts; keeps the total under about 300. */
  GameScene.prototype.fxCount = function () {
    var n = 0;
    for (var k in this.fxBursts) {
      if (Object.prototype.hasOwnProperty.call(this.fxBursts, k)) {
        n += this.fxBursts[k].getAliveParticleCount();
      }
    }
    return n;
  };

  var baseKill = GameScene.prototype.onKill;
  GameScene.prototype.onKill = function (e) {
    if (e) {
      var col = FXCOL[e.type] || COL.magenta;
      var big = e.type === 'brute';
      if (this.fxBursts && this.fxBursts[e.type] && this.fxCount() < 280) {
        this.fxBursts[e.type].explode(big ? 26 : 12, e.x, e.y);
      }
      LDD.shake(this, big ? 150 : 90, big ? 0.007 : 0.003);
      if (big) this.hitStop(60);
      if (this.audio.comboHit) this.audio.comboHit(this.multiplier);
      this.lastKillColor = col;
    }
    baseKill.call(this, e);
  };

  /* --------------------------------------------------------------- trails -- */

  var baseShots = GameScene.prototype.renderShots;
  GameScene.prototype.renderShots = function () {
    baseShots.call(this);
    var g = this.gTrail;
    if (!g) return;
    g.clear();
    if (this.mode === 'menu') return;

    for (var i = 0; i < this.shots.length; i++) {
      var s = this.shots[i];
      g.lineStyle(2.4, COL.cyan, 0.28);
      g.lineBetween(s.x, s.y + 2, s.x, s.y + 15);
      g.lineStyle(1.2, COL.ice, 0.5);
      g.lineBetween(s.x, s.y + 2, s.x, s.y + 9);
    }
  };

  var baseOrbs = GameScene.prototype.renderOrbs;
  GameScene.prototype.renderOrbs = function () {
    baseOrbs.call(this);
    var g = this.gTrail;
    if (!g) return;
    for (var i = 0; i < this.orbs.length; i++) {
      var o = this.orbs[i];
      if (!o.gold) continue;
      for (var k = 1; k <= 3; k++) {
        g.fillStyle(COL.gold, 0.16 / k);
        g.fillCircle(o.x, o.y - k * 7, o.r * (0.6 - k * 0.1));
      }
    }
  };

  /* -------------------------------------------------------- boss phase ----- */

  /** Called from the bullet hit, so it can never miss the 40% crossing. */
  GameScene.prototype.bossPhaseBreak = function () {
    var b = this.boss;
    if (!b || b.phaseDone || b.hp <= 0 || b.hp >= b.maxHp * 0.4) return;
    b.phaseDone = true;
    this.hitStop(80);
    LDD.shake(this, 220, 0.012);
    this.cameras.main.flash(160, 120, 30, 60);
    this.showPopup(W / 2, this.H * 0.42, 'PHASE BREAK', COL.gold);
    this.audio.boss();
    if (LDD.haptic) LDD.haptic(45);
  };

  var baseBoss = GameScene.prototype.updateBoss;
  GameScene.prototype.updateBoss = function (dt) {
    baseBoss.call(this, dt);
    this.bossPhaseBreak();
  };

  /* ------------------------------------------------------------------ die -- */

  var baseDie = GameScene.prototype.die;
  GameScene.prototype.die = function () {
    LDD.shake(this, 340, 0.016);
    this.hitStop(80);
    baseDie.call(this);
  };

  var baseRenderShip = GameScene.prototype.renderShip;
  GameScene.prototype.renderShip = function () {
    baseRenderShip.call(this);
    if (this.redVig && this.mode !== 'play' && this.redVig.alpha > 0) {
      this.redVig.setAlpha(0);
    }
  };
})(window.LDD);
