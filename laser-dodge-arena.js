/* ============================================================================
 *  LASER DODGE & DASH — arena & player
 *  Generated textures, the star field, the arena graphics, the player, the
 *  particle emitters and the expanding ring effect. HUD drawing lives in
 *  laser-dodge-hud.js.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var H = LDD.H;
  var ARENA = LDD.ARENA;
  var PLAYER_R = LDD.PLAYER_R;
  var COL = LDD.COL;

  var GameScene = LDD.GameScene;

  GameScene.prototype.create = function () {
    LDD.loadProfile();

    this.now = 0;
    this.mode = 'menu';
    this.score = 0;
    this.best = LDD.loadBest();
    this.dailyBest = LDD.profile.daily;
    this.newBest = false;
    this.newDailyBest = false;

    this.combo = 0;
    this.comboTimer = 0;
    this.multiplier = 1;
    this.fever = false;

    this.lasers = [];
    this.orbs = [];
    this.spawnTimer = 1.1;
    this.orbTimer = 0.8;

    this.dashCd = 0;
    this.dashT = 0;
    this.dashDir = { x: 1, y: 0 };
    this.invulnMs = 0;

    this.vx = 0;
    this.vy = 0;
    this.facing = -Math.PI / 2;

    this.pointer = { active: false, x: 0, y: 0 };
    this.movePointerId = -1;
    this.dashPointerId = -1;
    this.isTouch = !!(this.sys.game.device.input.touch);
    this.borderFlash = 0;
    this.popIndex = 0;

    this.runTime = 0;
    this.wave = 1;
    this.waveTimer = LDD.WAVE_TIME;
    this.waveBannerT = 0;
    this.nearCd = 0;
    this.coinsRun = 0;
    this.missionDone = 0;
    this.goldCount = 0;
    this.daily = false;
    this.rng = null;
    this.lrng = null;
    this.skinsOpen = false;
    this.lastMission = '';
    this.mission = LDD.makeMission(0, '');
    this.skin = LDD.equippedSkin();
    this.audio = LDD.audio;

    this.makeTextures();
    this.buildBackground();
    this.buildArenaGraphics();
    this.buildPlayer();
    this.buildEmitters();
    this.buildHud();
    this.buildMenu();
    this.buildGameOver();
    this.buildSkins();
    this.buildTopBar();
    this.bindInput();

    this.resetRun(false);
    this.showMenu();

    window.__ldd = { game: this.game, scene: this };
  };

  /** Procedural soft radial glow texture (all particles use it, tinted). */
  GameScene.prototype.makeTextures = function () {
    if (this.textures.exists('glow')) return;

    var size = 96;
    var tex = this.textures.createCanvas('glow', size, size);
    var ctx = tex.context;
    var grad = ctx.createRadialGradient(
      size / 2, size / 2, 0,
      size / 2, size / 2, size / 2
    );
    grad.addColorStop(0.0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.22, 'rgba(255,255,255,0.85)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.25)');
    grad.addColorStop(1.0, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    tex.refresh();
  };

  GameScene.prototype.buildBackground = function () {
    var g = this.add.graphics().setDepth(0);
    g.fillStyle(COL.ink, 1);
    g.fillRect(0, 0, W, H);

    g.lineStyle(1, 0x1b3b52, 0.35);
    var step = 43;
    for (var x = 0; x <= W; x += step) g.lineBetween(x, 0, x, H);
    for (var y = 0; y <= H; y += step) g.lineBetween(0, y, W, y);

    this.add.image(W * 0.2, H * 0.15, 'glow')
      .setScale(4.5).setTint(COL.cyan).setAlpha(0.10)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(0);
    this.add.image(W * 0.85, H * 0.8, 'glow')
      .setScale(5.0).setTint(COL.magenta).setAlpha(0.08)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(0);

    this.dust = this.add.particles(0, 0, 'glow', {
      x: { min: ARENA.x, max: ARENA.right },
      y: { min: ARENA.y, max: ARENA.bottom },
      lifespan: 5200,
      speedY: { min: -26, max: -8 },
      speedX: { min: -10, max: 10 },
      scale: { start: 0.07, end: 0 },
      alpha: { start: 0.22, end: 0 },
      frequency: 190,
      tint: COL.cyan,
      blendMode: 'ADD'
    });
    this.dust.setDepth(1);
  };

  GameScene.prototype.buildArenaGraphics = function () {
    this.gBorder = this.add.graphics().setDepth(2);
    this.gWarn = this.add.graphics().setDepth(4);
    this.gLow = this.add.graphics().setDepth(3).setBlendMode(Phaser.BlendModes.ADD);
    this.gBeam = this.add.graphics().setDepth(6).setBlendMode(Phaser.BlendModes.ADD);
  };

  GameScene.prototype.buildPlayer = function () {
    var glow = this.add.image(0, 0, 'glow')
      .setScale(1.15)
      .setTint(COL.cyan)
      .setBlendMode(Phaser.BlendModes.ADD);
    var core = this.add.circle(0, 0, PLAYER_R, 0x082b3d, 1)
      .setStrokeStyle(3, 0x6ff9ff, 1);
    var inner = this.add.circle(0, 0, PLAYER_R * 0.42, 0xe9ffff, 1);

    this.playerGlow = glow;
    this.playerCore = core;
    this.playerInner = inner;
    this.player = this.add.container(ARENA.cx, ARENA.cy, [glow, core, inner]);
    this.player.setDepth(8);
  };

  GameScene.prototype.buildEmitters = function () {
    this.trailCool = this.add.particles(0, 0, 'glow', {
      lifespan: { min: 150, max: 300 },
      speed: { min: 0, max: 20 },
      scale: { start: 0.34, end: 0 },
      alpha: { start: 0.7, end: 0 },
      tint: COL.cyan,
      blendMode: 'ADD',
      emitting: false
    }).setDepth(7);

    this.trailHot = this.add.particles(0, 0, 'glow', {
      lifespan: { min: 150, max: 300 },
      speed: { min: 0, max: 20 },
      scale: { start: 0.34, end: 0 },
      alpha: { start: 0.7, end: 0 },
      tint: COL.magenta,
      blendMode: 'ADD',
      emitting: false
    }).setDepth(7);

    this.pickBurst = this.add.particles(0, 0, 'glow', {
      lifespan: { min: 260, max: 560 },
      speed: { min: 70, max: 290 },
      scale: { start: 0.30, end: 0 },
      alpha: { start: 1, end: 0 },
      tint: [COL.orb, COL.ice, 0xffffff],
      blendMode: 'ADD',
      emitting: false
    }).setDepth(7);

    this.goldBurst = this.add.particles(0, 0, 'glow', {
      lifespan: { min: 320, max: 700 },
      speed: { min: 90, max: 340 },
      scale: { start: 0.36, end: 0 },
      alpha: { start: 1, end: 0 },
      tint: [COL.gold, COL.goldSoft, 0xffffff],
      blendMode: 'ADD',
      emitting: false
    }).setDepth(7);

    this.sparkBurst = this.add.particles(0, 0, 'glow', {
      lifespan: { min: 180, max: 420 },
      speed: { min: 60, max: 240 },
      scale: { start: 0.26, end: 0 },
      alpha: { start: 0.95, end: 0 },
      tint: [COL.laser, COL.laserSoft, 0xffffff],
      blendMode: 'ADD',
      emitting: false
    }).setDepth(9);

    this.deathBurst = this.add.particles(0, 0, 'glow', {
      lifespan: { min: 420, max: 1000 },
      speed: { min: 60, max: 460 },
      scale: { start: 0.5, end: 0 },
      alpha: { start: 1, end: 0 },
      tint: [COL.cyan, COL.ice, COL.magenta, 0xffffff],
      blendMode: 'ADD',
      emitting: false
    }).setDepth(10);
  };

  /** Colour the ship with the equipped skin. */
  GameScene.prototype.applySkin = function () {
    var sk = LDD.equippedSkin();
    this.skin = sk;
    this.playerGlow.setTint(sk.body);
    this.playerCore.setStrokeStyle(3, sk.core, 1);
    this.playerInner.setFillStyle(0xf2ffff, 1);
    try {
      this.trailCool.setParticleTint(sk.trail);
    } catch (e) { /* older Phaser */ }
  };

  /** Expanding ring used for dash pops, pickups and the death shockwave. */
  GameScene.prototype.ringPulse = function (x, y, color, radius, endScale, duration) {
    var ring = this.add.circle(x, y, radius)
      .setStrokeStyle(3, color, 1)
      .setDepth(9)
      .setScale(1);
    this.tweens.add({
      targets: ring,
      scale: endScale,
      alpha: 0,
      duration: duration,
      ease: 'Cubic.easeOut',
      onComplete: function () {
        ring.destroy();
      }
    });
  };

})(window.LDD);
