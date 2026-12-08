/* ============================================================================
 *  LASER DODGE & DASH — arena & HUD
 *  Builds everything the arena is made of: generated textures, the star
 *  field, the border, the player, the particle trails, the HUD, and the
 *  floating score popups.
 *
 *  Plain classic script (no modules, no build step): it runs from file:// and
 *  from any static host. Load order is fixed in index.html and every file
 *  shares the one global `LDD` namespace.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  // Everything shared with the other files arrives through the LDD
  // namespace. These are the same bindings (ARENA and COL by reference), so
  // nothing is duplicated and behaviour matches the single-file build.
  var W = LDD.W;
  var H = LDD.H;
  var ARENA = LDD.ARENA;
  var PLAYER_R = LDD.PLAYER_R;
  var DASH_CD = LDD.DASH_CD;
  var COMBO_WINDOW = LDD.COMBO_WINDOW;
  var COL = LDD.COL;
  var MONO = LDD.MONO;
  var loadBest = LDD.loadBest;
  var clamp = LDD.clamp;
  var hex = LDD.hex;
  var GameScene = LDD.GameScene;

  /* ---------------------------------------------------------------- setup -- */

  GameScene.prototype.create = function () {
    // ---- mutable run state ------------------------------------------------
    this.now = 0;
    this.mode = 'menu'; // 'menu' | 'play' | 'over'
    this.score = 0;
    this.best = loadBest();
    this.newBest = false;

    this.combo = 0;
    this.comboTimer = 0;   // ms left in the current combo window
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

    this.makeTextures();
    this.buildBackground();
    this.buildArenaGraphics();
    this.buildPlayer();
    this.buildEmitters();
    this.buildHud();
    this.buildMenu();
    this.buildGameOver();
    this.bindInput();

    this.resetRun();
    this.showMenu();

    // Handy for debugging from the console; harmless in production.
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
    // Static grid + corner ambience, drawn once.
    var g = this.add.graphics().setDepth(0);
    g.fillStyle(COL.ink, 1);
    g.fillRect(0, 0, W, H);

    g.lineStyle(1, 0x1b3b52, 0.35);
    var step = 43;
    for (var x = 0; x <= W; x += step) {
      g.lineBetween(x, 0, x, H);
    }
    for (var y = 0; y <= H; y += step) {
      g.lineBetween(0, y, W, y);
    }

    // A few additive glow blobs give the flat grid some depth.
    this.add.image(W * 0.2, H * 0.15, 'glow')
      .setScale(4.5).setTint(COL.cyan).setAlpha(0.10)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(0);
    this.add.image(W * 0.85, H * 0.8, 'glow')
      .setScale(5.0).setTint(COL.magenta).setAlpha(0.08)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(0);

    // Slow ambient dust — cheap (a handful of particles) but adds life.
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
    this.gBorder = this.add.graphics().setDepth(2);              // pulsing frame
    this.gWarn = this.add.graphics().setDepth(4);                // dotted warnings
    this.gLow = this.add.graphics().setDepth(3).setBlendMode(Phaser.BlendModes.ADD);  // orbs glow
    this.gBeam = this.add.graphics().setDepth(6).setBlendMode(Phaser.BlendModes.ADD); // live beams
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
    this.player = this.add.container(ARENA.cx, ARENA.cy, [glow, core, inner]);
    this.player.setDepth(8);
  };

  GameScene.prototype.buildEmitters = function () {
    // Movement / dash trail. Two emitters (cool / fever) so the colour can
    // swap instantly without touching a particle config at runtime.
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

    // Orb pickup sparks.
    this.pickBurst = this.add.particles(0, 0, 'glow', {
      lifespan: { min: 260, max: 560 },
      speed: { min: 70, max: 290 },
      scale: { start: 0.30, end: 0 },
      alpha: { start: 1, end: 0 },
      tint: [COL.orb, COL.ice, 0xffffff],
      blendMode: 'ADD',
      emitting: false
    }).setDepth(7);

    // Laser ignition sparks at the beam's ends.
    this.sparkBurst = this.add.particles(0, 0, 'glow', {
      lifespan: { min: 180, max: 420 },
      speed: { min: 60, max: 240 },
      scale: { start: 0.26, end: 0 },
      alpha: { start: 0.95, end: 0 },
      tint: [COL.laser, COL.laserSoft, 0xffffff],
      blendMode: 'ADD',
      emitting: false
    }).setDepth(9);

    // Death explosion.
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

  /* ------------------------------------------------------------------ HUD -- */

  GameScene.prototype.buildHud = function () {
    this.gHud = this.add.graphics().setDepth(20);

    this.scoreLabel = this.add.text(ARENA.x + 20, ARENA.y + 12, 'SCORE', {
      fontFamily: MONO,
      fontSize: '13px',
      color: '#5f8ba3'
    }).setDepth(21).setAlpha(0.85);

    this.scoreText = this.add.text(ARENA.x + 18, ARENA.y + 26, '0', {
      fontFamily: MONO,
      fontSize: '40px',
      color: '#eafcff',
      fontStyle: 'bold'
    }).setDepth(21);

    this.bestText = this.add.text(ARENA.right - 20, ARENA.y + 16, 'BEST 0', {
      fontFamily: MONO,
      fontSize: '17px',
      color: '#6d92a8'
    }).setOrigin(1, 0).setDepth(21);

    this.dashLabel = this.add.text(ARENA.x + 20, ARENA.bottom - 50, 'DASH', {
      fontFamily: MONO,
      fontSize: '13px',
      color: '#5f8ba3'
    }).setDepth(21);

    this.comboText = this.add.text(ARENA.cx, ARENA.bottom - 46, '', {
      fontFamily: MONO,
      fontSize: '26px',
      color: hex(COL.orb),
      fontStyle: 'bold'
    }).setOrigin(0.5, 0.5).setDepth(21).setVisible(false);

    this.dashBtnLabel = this.add.text(ARENA.right - 58, ARENA.bottom - 58, 'DASH', {
      fontFamily: MONO,
      fontSize: '16px',
      color: '#bdfbff',
      fontStyle: 'bold'
    }).setOrigin(0.5).setDepth(21).setVisible(false);

    this.hudItems = [
      this.scoreLabel, this.scoreText, this.bestText,
      this.dashLabel, this.comboText, this.dashBtnLabel
    ];

    // Floating "+N" score popups (pooled — no allocation during play).
    this.popups = [];
    for (var i = 0; i < 8; i++) {
      this.popups.push(
        this.add.text(0, 0, '', {
          fontFamily: MONO,
          fontSize: '18px',
          color: hex(COL.orb),
          fontStyle: 'bold'
        }).setOrigin(0.5).setDepth(15).setVisible(false)
      );
    }
  };

  GameScene.prototype.showPopup = function (x, y, text, color) {
    var t = this.popups[this.popIndex % this.popups.length];
    this.popIndex++;
    this.tweens.killTweensOf(t);
    t.setText(text)
      .setColor(hex(color))
      .setPosition(x, y)
      .setAlpha(1)
      .setScale(0.8)
      .setVisible(true);
    this.tweens.add({
      targets: t,
      y: y - 40,
      alpha: 0,
      scale: 1.2,
      duration: 620,
      ease: 'Cubic.easeOut',
      onComplete: function () {
        t.setVisible(false);
      }
    });
  };

  /* ------------------------------------------------------------- overlays -- */


  GameScene.prototype.renderHud = function () {
    var g = this.gHud;
    g.clear();
    if (this.mode !== 'play') return;

    // ---- dash cooldown bar -------------------------------------------------
    var bx = ARENA.x + 18;
    var by = ARENA.bottom - 30;
    var bw = 200;
    var bh = 9;
    var ratio = 1 - this.dashCd / DASH_CD;
    var ready = this.dashCd <= 0;

    g.fillStyle(0x0a1c28, 0.9);
    g.fillRoundedRect(bx, by, bw, bh, 5);
    g.lineStyle(1, ready ? COL.cyan : 0x24566d, 0.6);
    g.strokeRoundedRect(bx, by, bw, bh, 5);

    var fillW = ready ? bw : bw * ratio;
    if (fillW > 2) {
      g.fillStyle(ready ? COL.cyan : 0x2f8fa8, ready ? 0.95 : 0.75);
      g.fillRoundedRect(bx, by, fillW, bh, 5);
    }

    // ---- combo meter -------------------------------------------------------
    if (this.combo >= 2) {
      var cw = 150;
      var cx = ARENA.cx - cw / 2;
      var cy = ARENA.bottom - 24;
      var cr = clamp(this.comboTimer / COMBO_WINDOW, 0, 1);
      g.fillStyle(0x0a1c28, 0.85);
      g.fillRoundedRect(cx, cy, cw, 5, 2.5);
      g.fillStyle(this.fever ? COL.magenta : COL.orb, 0.95);
      g.fillRoundedRect(cx, cy, cw * cr, 5, 2.5);
    }

    // ---- on-screen DASH button (touch devices) ----------------------------
    if (this.isTouch) {
      var dbx = ARENA.right - 58;
      var dby = ARENA.bottom - 58;
      var dbr = 44;
      var dReady = this.dashCd <= 0;

      g.fillStyle(0x05131f, 0.6);
      g.fillCircle(dbx, dby, dbr);
      g.lineStyle(3, dReady ? COL.cyan : 0x1d4a5c, dReady ? 0.95 : 0.55);
      g.strokeCircle(dbx, dby, dbr);

      if (dReady) {
        g.lineStyle(8, COL.cyan, 0.12);
        g.strokeCircle(dbx, dby, dbr + 6);
      } else {
        var p = 1 - this.dashCd / DASH_CD;
        g.lineStyle(4, COL.cyan, 0.32);
        g.beginPath();
        g.arc(dbx, dby, dbr + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p);
        g.strokePath();
      }
    }
  };

  GameScene.prototype.updateHudText = function () {
    if (this.mode !== 'play') return;
    this.scoreText.setText(String(this.score));
    this.bestText.setText('BEST ' + Math.max(this.best, this.score));

    if (this.combo >= 2) {
      this.comboText.setVisible(true);
      this.comboText.setText(
        '\u00D7' + this.multiplier + (this.fever ? '  FEVER' : '  COMBO')
      );
      this.comboText.setColor(hex(this.fever ? COL.magenta : COL.orb));
    } else {
      this.comboText.setVisible(false);
    }
  };

})(window.LDD);
