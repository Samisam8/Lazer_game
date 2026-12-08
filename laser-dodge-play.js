/* ============================================================================
 *  LASER DODGE & DASH — movement, dash & orbs
 *  The per-frame update loop: keyboard and pointer steering, the dash burst
 *  with its invincibility window, orb pickup, the combo and Fever Mode,
 *  spawn timing, hit detection, and the border/orb/beam drawing near the
 *  arena edge.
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
  var ARENA = LDD.ARENA;
  var PLAYER_R = LDD.PLAYER_R;
  var HIT_R = LDD.HIT_R;
  var MAX_SPEED = LDD.MAX_SPEED;
  var ACCEL = LDD.ACCEL;
  var STOP_DAMP = LDD.STOP_DAMP;
  var DASH_TIME = LDD.DASH_TIME;
  var DASH_SPEED_START = LDD.DASH_SPEED_START;
  var DASH_SPEED_END = LDD.DASH_SPEED_END;
  var DASH_CD = LDD.DASH_CD;
  var DASH_IFRAME_EXTRA = LDD.DASH_IFRAME_EXTRA;
  var BEAM_HALF = LDD.BEAM_HALF;
  var COMBO_WINDOW = LDD.COMBO_WINDOW;
  var FEVER_COMBO = LDD.FEVER_COMBO;
  var COL = LDD.COL;
  var clamp = LDD.clamp;
  var distToSegment = LDD.distToSegment;
  var GameScene = LDD.GameScene;

  /* ==========================================================================
   * 5. UPDATE
   * ========================================================================== */

  GameScene.prototype.update = function (time, delta) {
    // Clamp dt so an alt-tab or a slow frame can never teleport anything.
    var dt = Math.min(delta, 50) / 1000;
    this.now = time;

    // Keyboard actions (dash / start / restart) are polled before the
    // simulation so a dash lands on the exact frame the key went down.
    this.handleActions();

    if (this.mode === 'play') {
      this.updateTimers(dt);
      this.updatePlayer(dt);
      this.updateLasers(dt);
      this.updateOrbs(dt);
      this.updateSpawning(dt);
      this.updateCombo(dt);
      this.checkHits();
    } else {
      this.borderFlash = Math.max(0, this.borderFlash - dt * 2);
    }

    this.render(dt);
    this.updateHudText();
  };

  GameScene.prototype.updateTimers = function (dt) {
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.invulnMs = Math.max(0, this.invulnMs - dt * 1000);
    this.borderFlash = Math.max(0, this.borderFlash - dt * 2.2);
  };

  /* --------------------------------------------------------------- player -- */

  GameScene.prototype.updatePlayer = function (dt) {
    var keys = this.keys;
    var cursors = this.cursors;
    var ix = 0;
    var iy = 0;

    // ---- keyboard ---------------------------------------------------------
    if (cursors.left.isDown || keys.left.isDown) ix -= 1;
    if (cursors.right.isDown || keys.right.isDown) ix += 1;
    if (cursors.up.isDown || keys.up.isDown) iy -= 1;
    if (cursors.down.isDown || keys.down.isDown) iy += 1;

    if (ix !== 0 || iy !== 0) {
      var kl = Math.hypot(ix, iy);
      ix /= kl;
      iy /= kl;
      this.pointer.active = false; // keyboard takes over from touch
    }

    // ---- touch / drag -----------------------------------------------------
    if (this.pointer.active && (ix === 0 && iy === 0)) {
      var dx = this.pointer.x - this.player.x;
      var dy = this.pointer.y - this.player.y;
      var d = Math.hypot(dx, dy);
      if (d > 6) {
        // Analogue-ish: slower when the finger is right next to the player.
        var f = clamp(d / 120, 0.45, 1);
        ix = (dx / d) * f;
        iy = (dy / d) * f;
      }
    }

    // ---- dash burst overrides normal movement -----------------------------
    if (this.dashT > 0) {
      this.dashT -= dt;
      var k = clamp(this.dashT / DASH_TIME, 0, 1); // 1 -> 0 over the burst
      var sp = DASH_SPEED_END + (DASH_SPEED_START - DASH_SPEED_END) * k * k;
      this.vx = this.dashDir.x * sp;
      this.vy = this.dashDir.y * sp;
    } else {
      if (ix !== 0 || iy !== 0) {
        this.vx += ix * ACCEL * dt;
        this.vy += iy * ACCEL * dt;
        var speed = Math.hypot(this.vx, this.vy);
        if (speed > MAX_SPEED) {
          this.vx = (this.vx / speed) * MAX_SPEED;
          this.vy = (this.vy / speed) * MAX_SPEED;
        }
        this.facing = Math.atan2(this.vy, this.vx);
      } else {
        // Exponential damping: a hard stop that still feels smooth.
        var damp = Math.exp(-STOP_DAMP * dt);
        this.vx *= damp;
        this.vy *= damp;
        if (Math.abs(this.vx) < 3) this.vx = 0;
        if (Math.abs(this.vy) < 3) this.vy = 0;
      }
    }

    // ---- integrate + clamp inside the arena -------------------------------
    this.player.x += this.vx * dt;
    this.player.y += this.vy * dt;

    var pad = PLAYER_R + 3;
    if (this.player.x < ARENA.x + pad) {
      this.player.x = ARENA.x + pad;
      this.vx = Math.abs(this.vx) * 0.2;
    } else if (this.player.x > ARENA.right - pad) {
      this.player.x = ARENA.right - pad;
      this.vx = -Math.abs(this.vx) * 0.2;
    }
    if (this.player.y < ARENA.y + pad) {
      this.player.y = ARENA.y + pad;
      this.vy = Math.abs(this.vy) * 0.2;
    } else if (this.player.y > ARENA.bottom - pad) {
      this.player.y = ARENA.bottom - pad;
      this.vy = -Math.abs(this.vy) * 0.2;
    }

    // ---- visuals ----------------------------------------------------------
    var invuln = this.invulnMs > 0;
    var speedNow = Math.hypot(this.vx, this.vy);

    if (invuln) {
      // Blink while dashing / i-framed, and flare the core ring white.
      this.player.setAlpha(0.55 + 0.45 * Math.abs(Math.sin(this.now / 45)));
      this.playerCore.setStrokeStyle(3, 0xffffff, 1);
    } else {
      this.player.setAlpha(1);
      this.playerCore.setStrokeStyle(3, 0x6ff9ff, 1);
    }

    this.playerGlow.setScale(1.15 + (speedNow / MAX_SPEED) * 0.4);
    this.playerGlow.setTint(this.fever ? COL.magenta : COL.cyan);

    // ---- trail ------------------------------------------------------------
    var moving = speedNow > 130;
    if (moving || this.dashT > 0) {
      var trail = this.fever ? this.trailHot : this.trailCool;
      trail.emitParticleAt(this.player.x, this.player.y, this.dashT > 0 ? 3 : 1);
    }
  };

  GameScene.prototype.tryDash = function () {
    if (this.mode !== 'play' || this.dashCd > 0) return;

    var dx = this.vx;
    var dy = this.vy;
    var len = Math.hypot(dx, dy);
    if (len < 40) {
      // Standing still: dash the way we're facing.
      dx = Math.cos(this.facing);
      dy = Math.sin(this.facing);
    } else {
      dx /= len;
      dy /= len;
    }

    this.dashDir.x = dx;
    this.dashDir.y = dy;
    this.dashT = DASH_TIME;
    this.dashCd = DASH_CD;
    this.invulnMs = DASH_TIME * 1000 + DASH_IFRAME_EXTRA * 1000;
    this.facing = Math.atan2(dy, dx);
    this.ringPulse(this.player.x, this.player.y, COL.ice, 16, 2.4, 320);
    (this.fever ? this.trailHot : this.trailCool)
      .emitParticleAt(this.player.x, this.player.y, 10);
    this.cameras.main.shake(70, 0.0025);
    this.borderFlash = Math.max(this.borderFlash, 0.5);
  };

  /* -------------------------------------------------------------- lasers --- */


  /* ---------------------------------------------------------------- orbs --- */

  GameScene.prototype.spawnOrb = function () {
    for (var i = 0; i < 22; i++) {
      var x = Phaser.Math.FloatBetween(ARENA.x + 54, ARENA.right - 54);
      var y = Phaser.Math.FloatBetween(ARENA.y + 54, ARENA.bottom - 54);
      if (Phaser.Math.Distance.Between(x, y, this.player.x, this.player.y) < 70) continue;

      var tooClose = false;
      for (var j = 0; j < this.orbs.length; j++) {
        var o = this.orbs[j];
        if (Phaser.Math.Distance.Between(x, y, o.x, o.y) < 84) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      this.orbs.push({ x: x, y: y, r: 9, seed: Math.random() * 10 });
      return;
    }
  };

  GameScene.prototype.updateOrbs = function (dt) {
    for (var i = this.orbs.length - 1; i >= 0; i--) {
      var o = this.orbs[i];
      var d = Phaser.Math.Distance.Between(this.player.x, this.player.y, o.x, o.y);
      if (d < HIT_R + o.r + 10) {
        this.orbs.splice(i, 1);
        this.collectOrb(o);
      }
    }
  };

  GameScene.prototype.collectOrb = function (orb) {
    // Combo window keeps ticking while pickups are quick.
    this.combo += 1;
    this.comboTimer = COMBO_WINDOW;
    this.multiplier = Math.min(6, 1 + Math.floor(this.combo / 3));

    if (!this.fever && this.combo >= FEVER_COMBO) {
      this.fever = true;
      this.cameras.main.flash(180, 60, 10, 60);
      this.ringPulse(this.player.x, this.player.y, COL.magenta, 20, 6, 520);
      this.showPopup(ARENA.cx, ARENA.cy - 40, 'FEVER!', COL.magenta);
    }

    var gain = 10 * this.multiplier * (this.fever ? 2 : 1);
    this.score += gain;

    this.pickBurst.explode(this.fever ? 16 : 10, orb.x, orb.y);
    this.ringPulse(orb.x, orb.y, this.fever ? COL.magenta : COL.orb, 10, 3, 340);
    this.showPopup(orb.x, orb.y - 14, '+' + gain, this.fever ? COL.magenta : COL.orb);
    this.borderFlash = Math.max(this.borderFlash, 0.35);
  };

  GameScene.prototype.updateCombo = function (dt) {
    if (this.combo <= 0) return;
    this.comboTimer -= dt * 1000;
    if (this.comboTimer <= 0) {
      this.combo = 0;
      this.comboTimer = 0;
      this.multiplier = 1;
      if (this.fever) {
        this.fever = false;
        this.cameras.main.flash(120, 10, 40, 60);
      }
    }
  };

  /* ------------------------------------------------------------ spawning --- */

  GameScene.prototype.updateSpawning = function (dt) {
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = this.spawnInterval * Phaser.Math.FloatBetween(0.85, 1.2);
      if (this.lasers.length < this.maxLasers) this.spawnPattern();
    }

    this.orbTimer -= dt;
    if (this.orbTimer <= 0) {
      if (this.orbs.length < 4) {
        this.spawnOrb();
        this.orbTimer = Phaser.Math.FloatBetween(0.8, 1.5);
      } else {
        this.orbTimer = 0.5;
      }
    }
  };

  /* ----------------------------------------------------------- collisions -- */

  GameScene.prototype.checkHits = function () {
    // Dash i-frames (and the spawn grace) make the player immune.
    if (this.invulnMs > 0) return;

    var px = this.player.x;
    var py = this.player.y;

    for (var i = 0; i < this.lasers.length; i++) {
      var L = this.lasers[i];
      if (!L.fired || L.fire <= 0) continue;
      var seg = this.beamSegment(L.angle, L.offset);
      if (!seg) continue;
      if (distToSegment(px, py, seg.x1, seg.y1, seg.x2, seg.y2) < HIT_R + BEAM_HALF) {
        this.die();
        return;
      }
    }
  };

  /* ==========================================================================
   * 6. RENDER
   * ========================================================================== */

  GameScene.prototype.render = function (dt) {
    this.renderBorder();
    this.renderOrbs();
    this.renderLasers();
    this.renderHud();
  };

  GameScene.prototype.renderBorder = function () {
    var g = this.gBorder;
    g.clear();

    var hot = this.fever && this.mode === 'play';
    var color = hot ? COL.magenta : COL.cyan;
    var pulse = 0.5 + 0.5 * Math.sin(this.now / (hot ? 95 : 340));
    var flash = clamp(this.borderFlash, 0, 1);

    g.lineStyle(12, color, 0.04 + pulse * 0.05 + flash * 0.12);
    g.strokeRoundedRect(ARENA.x - 1, ARENA.y - 1, ARENA.w + 2, ARENA.h + 2, 14);
    g.lineStyle(4, color, 0.16 + flash * 0.35);
    g.strokeRoundedRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h, 14);
    g.lineStyle(2, color, 0.5 + pulse * 0.3);
    g.strokeRoundedRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h, 14);

    // Corner brackets for a bit of arcade framing.
    var c = 26;
    var inset = 10;
    g.lineStyle(3, color, 0.55 + pulse * 0.35);
    g.beginPath();
    g.moveTo(ARENA.x + inset, ARENA.y + inset + c);
    g.lineTo(ARENA.x + inset, ARENA.y + inset);
    g.lineTo(ARENA.x + inset + c, ARENA.y + inset);
    g.moveTo(ARENA.right - inset - c, ARENA.y + inset);
    g.lineTo(ARENA.right - inset, ARENA.y + inset);
    g.lineTo(ARENA.right - inset, ARENA.y + inset + c);
    g.moveTo(ARENA.x + inset, ARENA.bottom - inset - c);
    g.lineTo(ARENA.x + inset, ARENA.bottom - inset);
    g.lineTo(ARENA.x + inset + c, ARENA.bottom - inset);
    g.moveTo(ARENA.right - inset - c, ARENA.bottom - inset);
    g.lineTo(ARENA.right - inset, ARENA.bottom - inset);
    g.lineTo(ARENA.right - inset, ARENA.bottom - inset - c);
    g.strokePath();
  };

})(window.LDD);
