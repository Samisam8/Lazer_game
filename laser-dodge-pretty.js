/* ============================================================================
 *  LASER DODGE & DASH — art polish and feel
 *  Deep nebula layers, a soft vignette, richer blasts, a glowing engine,
 *  thin HUD frames, and the moment-to-moment juice: a short hit-stop on boss
 *  hits, a red flash when hurt, and a wave-clear beat. All Graphics/Text.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var MONO = LDD.MONO;
  var GameScene = LDD.GameScene;

  var baseCreate = GameScene.prototype.create;
  GameScene.prototype.create = function () {
    baseCreate.call(this);
    this.buildPretty();
  };

  GameScene.prototype.buildPretty = function () {
    this.hitStopT = 0;

    // soft vignette, built once into a canvas texture
    if (!this.textures.exists('vignette')) {
      var size = 160;
      var tex = this.textures.createCanvas('vignette', size, size);
      var ctx = tex.context;
      var grad = ctx.createRadialGradient(80, 80, 26, 80, 80, 84);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.62, 'rgba(0,0,0,0.10)');
      grad.addColorStop(1, 'rgba(0,0,0,0.55)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      tex.refresh();
    }

    if (!this.vignette) {
      this.vignette = this.add.image(W / 2, this.H / 2, 'vignette')
        .setDisplaySize(W * 1.04, this.H * 1.04)
        .setDepth(15)
        .setAlpha(0.9);
    }

    if (!this.nebLayers) {
      this.nebLayers = [];
      var specs = [
        { x: 0.22, y: 0.18, s: 6.2, c: COL.violet, a: 0.07 },
        { x: 0.82, y: 0.52, s: 7.0, c: COL.magenta, a: 0.05 },
        { x: 0.36, y: 0.82, s: 6.6, c: COL.cyan, a: 0.045 }
      ];
      for (var i = 0; i < specs.length; i++) {
        var s = specs[i];
        var img = this.add.image(W * s.x, this.H * s.y, 'glow')
          .setScale(s.s)
          .setTint(s.c)
          .setAlpha(s.a)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(0.5);
        this.tweens.add({
          targets: img,
          y: img.y + 26,
          alpha: s.a * 0.55,
          duration: 5200 + i * 1400,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut'
        });
        this.nebLayers.push(img);
      }
    }

    if (!this.alienBurst) {
      this.alienBurst = this.add.particles(0, 0, 'glow', {
        lifespan: { min: 280, max: 640 },
        speed: { min: 50, max: 260 },
        scale: { start: 0.3, end: 0 },
        alpha: { start: 1, end: 0 },
        tint: [0xb47bff, 0x35e0c0, 0xff6ad5, 0xffffff],
        blendMode: 'ADD',
        emitting: false
      }).setDepth(9);
    }

    if (!this.gEngine) {
      this.gEngine = this.add.graphics().setDepth(7).setBlendMode(Phaser.BlendModes.ADD);
    }
    if (!this.gPanel) {
      this.gPanel = this.add.graphics().setDepth(21);
    }
  };

  GameScene.prototype.resizePretty = function () {
    if (this.vignette) {
      this.vignette.setPosition(W / 2, this.H / 2).setDisplaySize(W * 1.04, this.H * 1.04);
    }
    if (this.nebLayers) {
      var xs = [0.22, 0.82, 0.36];
      var ys = [0.18, 0.52, 0.82];
      for (var i = 0; i < this.nebLayers.length; i++) {
        this.nebLayers[i].setPosition(W * xs[i], this.H * ys[i]);
      }
    }
  };

  /* ------------------------------------------------------------ hit-stop --- */

  GameScene.prototype.hitStop = function (ms) {
    this.hitStopT = Math.max(this.hitStopT || 0, Math.min(90, ms) / 1000);
  };

  var baseUpdate = GameScene.prototype.update;
  GameScene.prototype.update = function (time, delta) {
    if (this.hitStopT > 0) {
      this.hitStopT -= Math.min(delta, 50) / 1000;
      baseUpdate.call(this, time, Math.max(2, delta * 0.16));
      return;
    }
    baseUpdate.call(this, time, delta);
  };

  /* ---------------------------------------------------------- shockwave ---- */

  GameScene.prototype.shockwave = function (x, y, color, size) {
    var s = size || 40;
    this.ringPulse(x, y, color, s * 0.25, 2.4, 420);
    this.ringPulse(x, y, 0xffffff, s * 0.12, 3.2, 300);
  };

  /* --------------------------------------------------------- ship shading -- */

  var baseDrawShip = GameScene.prototype.drawShip;
  GameScene.prototype.drawShip = function () {
    baseDrawShip.call(this);
    var g = this.shipBody;
    var sk = this.skin || LDD.equippedSkin();

    g.fillStyle(0xffffff, 0.13);
    g.fillTriangle(0, -20.5, -2.2, -6, 0, -3);
    g.lineStyle(1, 0xffffff, 0.22);
    g.lineBetween(-6.4, -9, -8.4, 3);

    g.fillStyle(sk.core, 0.30);
    g.fillEllipse(2.6, -6.6, 2.2, 5.2);

    g.fillStyle(0x000000, 0.30);
    g.fillTriangle(0, 12, -3, 9, 3, 9);
    g.lineStyle(1, sk.body, 0.55);
    g.lineBetween(-6.6, 12.5, -2.6, 12.5);
    g.lineBetween(2.6, 12.5, 6.6, 12.5);
  };

  var baseRenderShip = GameScene.prototype.renderShip;
  GameScene.prototype.renderShip = function () {
    baseRenderShip.call(this);
    var g = this.gEngine;
    if (!g) return;
    g.clear();
    if (!this.ship.visible || this.mode === 'over') return;

    var sk = this.skin || LDD.equippedSkin();
    var flick = 0.65 + 0.35 * Math.abs(Math.sin(this.now / 90));
    var boost = this.dashT > 0 ? 1.7 : 1;
    var y = this.ship.y + 18;

    g.fillStyle(sk.core, 0.16 * flick);
    g.fillCircle(this.ship.x - 10, y, 10 * boost);
    g.fillCircle(this.ship.x + 10, y, 10 * boost);
    g.fillStyle(sk.body, 0.45 * flick);
    g.fillCircle(this.ship.x - 10, y, 4.6 * boost);
    g.fillCircle(this.ship.x + 10, y, 4.6 * boost);
    g.fillStyle(0xffffff, 0.55 * flick);
    g.fillCircle(this.ship.x, y - 1, 2.2);
  };

  /* ------------------------------------------------------------- feedback -- */

  var baseDamage = GameScene.prototype.damagePlayer;
  GameScene.prototype.damagePlayer = function (dmg, sx, sy) {
    var before = this.campaign ? this.hitsLeft : this.shield;
    var inv = this.invulnMs;
    baseDamage.call(this, dmg, sx, sy);
    var after = this.campaign ? this.hitsLeft : this.shield;
    if (after !== before && this.invulnMs !== inv) {
      this.cameras.main.flash(110, 120, 14, 34);
      this.shockwave(this.ship.x, this.ship.y, COL.laser, 52);
    }
  };

  var baseOrb = GameScene.prototype.collectOrb;
  GameScene.prototype.collectOrb = function (orb) {
    baseOrb.call(this, orb);
    if (this.power.magnet > 0) {
      this.ringPulse(this.ship.x, this.ship.y, COL.gold, 26, 2.8, 320);
    }
  };

  var baseWaves = GameScene.prototype.updateWaves;
  GameScene.prototype.updateWaves = function (dt) {
    var before = this.wave;
    baseWaves.call(this, dt);
    if (this.wave > before && !this.boss) {
      this.score += 120;
      this.ringPulse(this.ship.x, this.ship.y, COL.ice, 16, 5, 440);
      this.shockwave(this.ship.x, this.ship.y, COL.cyan, 56);
      this.showPopup(this.ship.x, this.ship.y - 46, 'WAVE CLEAR  +120', COL.gold);
    }
  };

  var baseRenderHud = GameScene.prototype.renderHud;
  GameScene.prototype.renderHud = function () {
    baseRenderHud.call(this);
    var g = this.gPanel;
    if (!g) return;
    g.clear();
    if (!this.hudOn || this.mode === 'over' || this.mode === 'menu') return;

    // slim frames give the HUD a clear hierarchy
    g.fillStyle(0x02030a, 0.5);
    g.fillRoundedRect(9, 5, 138, 62, 9);
    g.lineStyle(1, COL.cyan, 0.22);
    g.strokeRoundedRect(9, 5, 138, 62, 9);
    g.fillStyle(COL.cyan, 0.7);
    g.fillRect(9, 5, 2, 62);

    g.lineStyle(1, COL.cyan, 0.18);
    g.strokeRoundedRect(W - 124, 5, 115, 30, 9);
    g.fillStyle(0x02030a, 0.45);
    g.fillRoundedRect(W - 124, 5, 115, 30, 9);
    g.lineStyle(1, COL.gold, 0.35);
    g.lineBetween(W - 116, 5, W - 22, 5);
  };
})(window.LDD);
