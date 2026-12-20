/* ============================================================================
 *  LASER DODGE & DASH — scene start, the ship and the particle effects
 *  The player ship is drawn with Graphics: a hull, a cockpit, two engine
 *  housings and an animated exhaust plume. Skins recolour all of it.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var HIT_R = LDD.HIT_R;
  var ROAD = LDD.ROAD;
  var COL = LDD.COL;
  var clamp = LDD.clamp;
  var GameScene = LDD.GameScene;

  GameScene.prototype.create = function () {
    LDD.loadProfile();

    this.H = LDD.computeH();
    this.uiOff = Math.max(0, (this.H - LDD.BASE_H) / 2);
    this.now = 0;
    this.mode = 'menu';
    this.paused = false;
    this.skinsOpen = false;
    this.hudOn = false;

    this.score = 0;
    this.best = LDD.loadBest();
    this.dailyBest = LDD.profile.daily;
    this.newBest = false;
    this.newDailyBest = false;
    this.lastMission = '';

    this.combo = 0;
    this.comboTimer = 0;
    this.multiplier = 1;
    this.kills = 0;
    this.streak = 0;
    this.completedWaves = 0;
    this.boss = null;
    this.power = { triple: 0, shield: 0, magnet: 0, slow: 0 };

    this.lasers = [];
    this.orbs = [];
    this.shots = [];
    this.enemies = [];
    this.foeShots = [];
    this.powers = [];
    this.spawnTimer = 1.2;
    this.orbTimer = 0.9;
    this.laserTimer = 5.5;

    this.dashCd = 0;
    this.dashT = 0;
    this.dashDir = { x: 0, y: -1 };
    this.invulnMs = 0;
    this.shield = LDD.shieldMax();
    this.shieldMax = LDD.shieldMax();
    this.fireCd = 0;
    this.slowScale = 1;

    this.vx = 0;
    this.vy = 0;
    this.bank = 0;
    this.pointer = { active: false, x: 0, y: 0 };
    this.movePointerId = -1;
    this.dashPointerId = -1;
    this.firePointerId = -1;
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
    this.weekly = false;
    this.weeklyInfo = null;
    this.weeklyBest = 0;
    this.newWeeklyBest = false;
    this.rng = null;
    this.lrng = null;
    this.mission = LDD.makeMission(0, '');
    this.skin = LDD.equippedSkin();
    this.audio = LDD.audio;

    this.makeTextures();
    this.buildRoad();
    this.buildShip();
    this.buildFx();
    try { this.buildHud(); } catch (e) { console.error('[LDD] buildHud failed', e && e.message); }
    try { this.buildCampaignHud(); } catch (e) { console.error('[LDD] buildCampaignHud failed', e && e.message); }
    try { this.buildMenu(); } catch (e) { console.error('[LDD] buildMenu failed', e && e.message); }
    try { this.buildGameOver(); } catch (e) { console.error('[LDD] buildGameOver failed', e && e.message); }
    try { this.buildSkins(); } catch (e) { console.error('[LDD] buildSkins failed', e && e.message); }
    try { this.buildLevels(); } catch (e) { console.error('[LDD] buildLevels failed', e && e.message); }
    try { this.buildTopBar(); } catch (e) { console.error('[LDD] buildTopBar failed', e && e.message); }
    try { this.bindInput(); } catch (e) { console.error('[LDD] bindInput failed', e && e.message); }
    try { this.layout(); } catch (e) { console.error('[LDD] layout failed', e && e.message); }

    try { this.resetRun(false); } catch (e) { console.error('[LDD] resetRun failed', e && e.message); }
    try { this.showMenu(); } catch (e) { console.error('[LDD] showMenu failed', e && e.message); }

    try {
      var ld = document.getElementById('loading');
      if (ld) ld.style.display = 'none';
    } catch (e) {}

    window.__ldd = { game: this.game, scene: this };
  };

  GameScene.prototype.makeTextures = function () {
    if (this.textures.exists('glow')) return;
    var size = 96;
    var tex = this.textures.createCanvas('glow', size, size);
    var ctx = tex.context;
    var grad = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.22, 'rgba(255,255,255,0.85)');
    grad.addColorStop(0.55, 'rgba(255,255,255,0.25)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    tex.refresh();
  };

  /* ------------------------------------------------------------------ SHIP -- */

  GameScene.prototype.buildShip = function () {
    var glow = this.add.image(0, 0, 'glow')
      .setScale(1.05)
      .setTint(COL.cyan)
      .setBlendMode(Phaser.BlendModes.ADD);
    var flame = this.add.graphics();
    var body = this.add.graphics();

    this.shipGlow = glow;
    this.shipFlame = flame;
    this.shipBody = body;
    this.ship = this.add.container(W / 2, this.H - 165, [glow, flame, body]);
    this.ship.setDepth(8);

    this.drawShip();
  };

  /** Redraw the hull in the equipped skin's colours. */
  GameScene.prototype.drawShip = function () {
    var sk = LDD.equippedSkin();
    var g = this.shipBody;
    this.skin = sk;

    g.clear();

    var shape = sk.shape;
    if (shape) {
      // distinct vehicle silhouettes
      g.fillStyle(sk.trim, 0.95);
      if (shape === 'interceptor') {
        g.fillTriangle(-14, 16, -5, -2, -5, 14);
        g.fillTriangle(14, 16, 5, -2, 5, 14);
      } else if (shape === 'racer') {
        g.fillRect(-20, 8, 40, 6);
        g.fillTriangle(-22, 8, -8, -6, -8, 8);
        g.fillTriangle(22, 8, 8, -6, 8, 8);
      } else if (shape === 'drone') {
        g.fillCircle(0, 0, 12);
      } else if (shape === 'dreadnought') {
        g.fillRect(-18, -10, 36, 24);
      } else if (shape === 'gunship') {
        g.fillRect(-16, -4, 32, 14);
        g.fillRect(10, -14, 6, 10);
      } else if (shape === 'triwing') {
        g.fillTriangle(-18, 14, -6, -10, -6, 14);
        g.fillTriangle(18, 14, 6, -10, 6, 14);
        g.fillTriangle(0, -18, -4, -6, 4, -6);
      } else if (shape === 'crescent') {
        g.beginPath(); g.arc(0, 0, 15, 0.3, 2.2, false); g.lineTo(0, -4); g.closePath(); g.fillPath();
      } else if (shape === 'ring') {
        g.fillCircle(0, 0, 16); g.fillStyle(0x07131d,1); g.fillCircle(0,0,9);
      } else if (shape === 'scorpion') {
        g.fillRect(-10, -8, 20, 16); g.fillRect(6, 8, 4, 10); g.fillRect(-10, 8, 4, 10);
      } else if (shape === 'hammerhead') {
        g.fillRect(-20, -4, 40, 10);
      } else if (shape === 'needle') {
        g.fillTriangle(0, -24, -3, 14, 3, 14);
      } else if (shape === 'scrapper') {
        g.fillRect(-16, -12, 32, 26);
      } else if (shape === 'hourglass') {
        g.fillTriangle(-12, -16, 12, -16, 0, 0);
        g.fillTriangle(-12, 16, 12, 16, 0, 0);
      } else if (shape === 'trident') {
        g.fillTriangle(0, -22, -4, 12, 4, 12);
        g.fillTriangle(-12, -10, -8, 12, -4, 12);
        g.fillTriangle(12, -10, 8, 12, 4, 12);
      } else if (shape === 'prism') {
        g.fillTriangle(0, -20, -14, 12, 14, 12);
      } else if (shape === 'bomber') {
        g.fillRect(-18, -6, 36, 16);
        g.fillRect(-6, -14, 12, 8);
      } else if (shape === 'manta') {
        g.fillTriangle(-22, 12, 0, -10, 22, 12);
        g.fillTriangle(-10, 4, 0, -18, 10, 4);
      } else if (shape === 'turret') {
        g.fillCircle(0, 4, 13);
        g.fillRect(-3, -20, 6, 16);
      } else if (shape === 'scarab') {
        g.fillEllipse(0, 2, 18, 12);
        g.fillTriangle(0, -16, -8, -4, 8, -4);
      } else if (shape === 'snowflake') {
        for (var a = 0; a < 6; a++) {
          g.save();
          g.rotateCanvas(a * Math.PI / 3);
          g.fillRect(-1.5, -16, 3, 32);
          g.fillRect(-6, -10, 12, 2);
          g.fillRect(-6, 6, 12, 2);
          g.restore();
        }
      } else if (shape === 'oni') {
        g.fillCircle(0, 0, 13);
        g.fillStyle(0x07131d,1); g.fillTriangle(-6,-2,0,6,6,-2);
      } else if (shape === 'hydra') {
        g.fillCircle(-8, 2, 9); g.fillCircle(8, 2, 9); g.fillCircle(0, -6, 9);
      } else if (shape === 'cube') {
        g.fillRect(-13, -13, 26, 26);
      } else if (shape === 'sail') {
        g.fillRect(-2, -18, 4, 30);
        g.fillTriangle(2, -18, 18, -4, 2, 6);
      }
      // hull overlay
      g.fillStyle(0x07131d, 1);
      if (shape !== 'ring' && shape !== 'drone' && shape !== 'cube') {
        g.fillEllipse(0, 0, 10, 16);
      }
      g.lineStyle(2.1, sk.body, 1);
      g.strokePath ? g.strokePath() : 0;
      // cockpit
      g.fillStyle(sk.core, 0.92);
      g.fillEllipse(0, -4, 7, 10);
      g.fillStyle(0xffffff, 0.8);
      g.fillEllipse(-1.5, -6, 2, 3.5);
      // tip lights
      g.fillStyle(sk.core, 0.95);
      g.fillCircle(-12, 10, 1.5);
      g.fillCircle(12, 10, 1.5);

      this.shipGlow.setTint(sk.body);
      try { this.trail.setParticleTint(sk.body); } catch (e) { }
      return;
    }

    // default original hull for old skins
    g.fillStyle(sk.trim, 0.95);
    g.fillTriangle(-18, 15, -7, -1, -7, 13);
    g.fillTriangle(18, 15, 7, -1, 7, 13);
    g.lineStyle(1.6, sk.body, 0.85);
    g.beginPath();
    g.moveTo(-18, 15);
    g.lineTo(-7, -1);
    g.moveTo(18, 15);
    g.lineTo(7, -1);
    g.strokePath();

    g.fillStyle(sk.trim, 1);
    g.fillRoundedRect(-13.5, 7, 6.5, 11, 2);
    g.fillRoundedRect(7, 7, 6.5, 11, 2);
    g.lineStyle(1.2, sk.body, 0.7);
    g.strokeRoundedRect(-13.5, 7, 6.5, 11, 2);
    g.strokeRoundedRect(7, 7, 6.5, 11, 2);

    g.fillStyle(0x07131d, 1);
    g.beginPath();
    g.moveTo(0, -21);
    g.lineTo(-5.5, -8);
    g.lineTo(-9, 4);
    g.lineTo(-8, 13);
    g.lineTo(-3, 9);
    g.lineTo(0, 13);
    g.lineTo(3, 9);
    g.lineTo(8, 13);
    g.lineTo(9, 4);
    g.lineTo(5.5, -8);
    g.closePath();
    g.fillPath();
    g.lineStyle(2.1, sk.body, 1);
    g.strokePath();

    g.lineStyle(1, sk.core, 0.45);
    g.lineBetween(0, -17, 0, 10);

    g.fillStyle(sk.core, 0.92);
    g.fillEllipse(0, -4.5, 8.5, 14);
    g.fillStyle(0xffffff, 0.8);
    g.fillEllipse(-1.5, -7, 2.6, 4.5);

    g.fillStyle(sk.core, 0.95);
    g.fillCircle(-16.5, 13.5, 1.7);
    g.fillCircle(16.5, 13.5, 1.7);

    this.shipGlow.setTint(sk.body);
    try {
      this.trail.setParticleTint(sk.body);
    } catch (e) { /* older Phaser */ }
  };

  GameScene.prototype.applySkin = function () {
    this.drawShip();
  };

  GameScene.prototype.placeShip = function () {
    if (!this.ship) return;
    this.ship.x = clamp(this.ship.x, ROAD.x + 18, ROAD.right - 18);
    this.ship.y = clamp(
      this.ship.y,
      LDD.PLAY_TOP + 26,
      this.H - 74
    );
  };

  /** Plume flicker, banking and shield ring. Called every frame. */
  GameScene.prototype.renderShip = function () {
    var g = this.shipFlame;
    var sk = this.skin || LDD.equippedSkin();
    g.clear();

    if (!this.ship.visible) return;

    var flick = 0.7 + Math.random() * 0.5;
    var boost = this.dashT > 0 ? 2.1 : 1;
    var len = 12 * flick * boost;

    for (var side = -1; side <= 1; side += 2) {
      var x = side * 10.2;
      g.fillStyle(sk.body, 0.55);
      g.fillTriangle(x - 3.4, 17, x + 3.4, 17, x, 17 + len * 1.5);
      g.fillStyle(sk.core, 0.85);
      g.fillTriangle(x - 2, 17, x + 2, 17, x, 17 + len);
      g.fillStyle(0xffffff, 0.95);
      g.fillTriangle(x - 0.9, 17, x + 0.9, 17, x, 17 + len * 0.5);
    }

    var target = clamp(this.vx / LDD.MAX_SPEED, -1, 1) * 0.36;
    this.bank += (target - this.bank) * 0.16;
    this.ship.setRotation(this.bank);

    var invuln = this.invulnMs > 0;
    this.ship.setAlpha(invuln ? 0.55 + 0.45 * Math.abs(Math.sin(this.now / 55)) : 1);
    this.shipGlow.setAlpha(this.power.shield > 0 ? 1 : 0.75);
    this.shipGlow.setScale(1.0 + (this.dashT > 0 ? 0.5 : 0));

    if (this.power.shield > 0) {
      var pulse = 0.55 + 0.45 * Math.sin(this.now / 140);
      g.lineStyle(2, COL.cyan, 0.5 + 0.3 * pulse);
      g.strokeCircle(0, 0, 27);
      g.lineStyle(5, COL.cyan, 0.10);
      g.strokeCircle(0, 0, 27);
    }
  };

  /* --------------------------------------------------------------- EFFECTS -- */

  GameScene.prototype.buildFx = function () {
    this.trail = this.add.particles(0, 0, 'glow', {
      lifespan: { min: 180, max: 340 },
      speed: { min: 0, max: 30 },
      scale: { start: 0.30, end: 0 },
      alpha: { start: 0.75, end: 0 },
      tint: COL.cyan,
      blendMode: 'ADD',
      emitting: false
    }).setDepth(7);

    this.boom = this.add.particles(0, 0, 'glow', {
      lifespan: { min: 300, max: 700 },
      speed: { min: 60, max: 300 },
      scale: { start: 0.32, end: 0 },
      alpha: { start: 1, end: 0 },
      tint: [COL.orange, COL.gold, 0xffffff],
      blendMode: 'ADD',
      emitting: false
    }).setDepth(9);

    this.sparkBurst = this.add.particles(0, 0, 'glow', {
      lifespan: { min: 160, max: 380 },
      speed: { min: 50, max: 220 },
      scale: { start: 0.22, end: 0 },
      alpha: { start: 0.95, end: 0 },
      tint: [COL.laser, COL.laserSoft, 0xffffff],
      blendMode: 'ADD',
      emitting: false
    }).setDepth(9);

    this.pickBurst = this.add.particles(0, 0, 'glow', {
      lifespan: { min: 240, max: 520 },
      speed: { min: 60, max: 260 },
      scale: { start: 0.26, end: 0 },
      alpha: { start: 1, end: 0 },
      tint: [COL.orb, COL.ice, 0xffffff],
      blendMode: 'ADD',
      emitting: false
    }).setDepth(9);

    this.deathBurst = this.add.particles(0, 0, 'glow', {
      lifespan: { min: 420, max: 1000 },
      speed: { min: 60, max: 420 },
      scale: { start: 0.46, end: 0 },
      alpha: { start: 1, end: 0 },
      tint: [COL.cyan, COL.ice, COL.magenta, 0xffffff],
      blendMode: 'ADD',
      emitting: false
    }).setDepth(10);

    this.rocketBurst = this.add.particles(0, 0, 'glow', {
      lifespan: { min: 220, max: 480 },
      speed: { min: 40, max: 190 },
      scale: { start: 0.26, end: 0 },
      alpha: { start: 0.9, end: 0 },
      tint: [COL.violet, COL.magenta, 0xffffff],
      blendMode: 'ADD',
      emitting: false
    }).setDepth(9);
  };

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
      onComplete: function () { ring.destroy(); }
    });
  };
})(window.LDD);