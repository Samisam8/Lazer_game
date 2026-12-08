/* ============================================================================
 *  LASER DODGE & DASH — movement, dash & rendering
 *  The per-frame update loop, keyboard and pointer steering, the dash burst
 *  with its invincibility window, the border and the draw pass.
 *  Orbs, lasers, missions, waves and collisions live in the other files.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var ARENA = LDD.ARENA;
  var PLAYER_R = LDD.PLAYER_R;
  var MAX_SPEED = LDD.MAX_SPEED;
  var ACCEL = LDD.ACCEL;
  var STOP_DAMP = LDD.STOP_DAMP;
  var DASH_TIME = LDD.DASH_TIME;
  var DASH_SPEED_START = LDD.DASH_SPEED_START;
  var DASH_SPEED_END = LDD.DASH_SPEED_END;
  var DASH_CD = LDD.DASH_CD;
  var DASH_IFRAME_EXTRA = LDD.DASH_IFRAME_EXTRA;
  var COL = LDD.COL;
  var clamp = LDD.clamp;
  var GameScene = LDD.GameScene;

  GameScene.prototype.update = function (time, delta) {
    var dt = Math.min(delta, 50) / 1000;
    this.now = time;

    this.handleActions();

    if (this.mode === 'play') {
      this.updateTimers(dt);
      this.updateWaves(dt);
      this.updatePlayer(dt);
      this.updateLasers(dt);
      this.updateOrbs(dt);
      this.updateSpawning(dt);
      this.updateCombo(dt);
      this.checkHits();
      this.updateMissions();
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
    this.nearCd = Math.max(0, this.nearCd - dt);
  };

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
      this.pointer.active = false;
    }

    // ---- touch / drag -----------------------------------------------------
    if (this.pointer.active && (ix === 0 && iy === 0)) {
      var dx = this.pointer.x - this.player.x;
      var dy = this.pointer.y - this.player.y;
      var d = Math.hypot(dx, dy);
      if (d > 6) {
        var f = clamp(d / 120, 0.45, 1);
        ix = (dx / d) * f;
        iy = (dy / d) * f;
      }
    }

    // ---- dash burst overrides normal movement -----------------------------
    if (this.dashT > 0) {
      this.dashT -= dt;
      var k = clamp(this.dashT / DASH_TIME, 0, 1);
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
    var skin = this.skin || LDD.equippedSkin();

    if (invuln) {
      this.player.setAlpha(0.55 + 0.45 * Math.abs(Math.sin(this.now / 45)));
      this.playerCore.setStrokeStyle(3, 0xffffff, 1);
    } else {
      this.player.setAlpha(1);
      this.playerCore.setStrokeStyle(3, skin.core, 1);
    }

    this.playerGlow.setScale(1.15 + (speedNow / MAX_SPEED) * 0.4);
    this.playerGlow.setTint(this.fever ? COL.magenta : skin.body);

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
    this.audio.dash();
    this.addMissionProgress('dash', 1);
  };

  /* ---------------------------------------------------------------- RENDER -- */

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
