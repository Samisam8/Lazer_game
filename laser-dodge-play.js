/* ============================================================================
 *  LASER DODGE & DASH — frame update, flight controls and the draw pass
 *  One thumb drag steers the ship (with a lift so the finger never covers
 *  it). Shift or the DASH button bursts. Shooting is automatic; Space or the
 *  FIRE button adds a faster burst.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var ROAD = LDD.ROAD;
  var PLAY_TOP = LDD.PLAY_TOP;
  var MAX_SPEED = LDD.MAX_SPEED;
  var ACCEL = LDD.ACCEL;
  var DAMP = LDD.DAMP;
  var DASH_TIME = LDD.DASH_TIME;
  var DASH_SPEED = LDD.DASH_SPEED;
  var DASH_CD = LDD.DASH_CD;
  var COL = LDD.COL;
  var clamp = LDD.clamp;
  var GameScene = LDD.GameScene;

  GameScene.prototype.update = function (time, delta) {
    var dt = Math.min(delta, 50) / 1000;
    this.now = time;

    this.handleActions();
    this.updateRoad(dt);

    if (this.mode === 'play' && this.introT > 0) {
      this.introT -= dt;
      if (this.introT <= 0) {
        this.introT = 0;
        if (typeof this.hideIntro === 'function') this.hideIntro();
      }
    } else if (this.mode === 'play') {
      var sdt = dt * (this.power.slow > 0 ? 0.55 : 1);
      this.updateTimers(dt);
      this.updateWaves(dt);
      this.updatePlayer(dt);
      this.updateShooting(dt);
      this.updateLasers(sdt);
      this.updateEnemies(sdt);
      this.updateShots(sdt);
      this.updateOrbs(sdt);
      this.updatePowers(dt);
      this.updateSpawning(dt);
      this.updateCombo(dt);
      this.checkHits();
      this.updateMissions();
      if (typeof this.updateCampaign === 'function') this.updateCampaign(dt);
    } else {
      this.borderFlash = Math.max(0, this.borderFlash - dt * 2);
    }

    this.renderShip();
    this.renderEnemies();
    this.renderShots();
    this.renderOrbs();
    this.renderLasers();
    this.renderHud();
    this.updateHudText();
  };

  GameScene.prototype.updateTimers = function (dt) {
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.invulnMs = Math.max(0, this.invulnMs - dt * 1000);
    this.borderFlash = Math.max(0, this.borderFlash - dt * 2.2);
    this.nearCd = Math.max(0, this.nearCd - dt);
    this.fireCd = Math.max(0, this.fireCd - dt);
    this.runTime += dt;
    if (this.waveBannerT > 0) this.waveBannerT -= dt;
  };

  GameScene.prototype.updatePlayer = function (dt) {
    var cursors = this.cursors;
    var keys = this.keys;
    var ix = 0;
    var iy = 0;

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

    // drag steering: aim at a point above the thumb
    if (this.pointer.active && ix === 0 && iy === 0) {
      var tx = this.pointer.x;
      var ty = this.pointer.y - 46;
      var dx = tx - this.ship.x;
      var dy = ty - this.ship.y;
      var d = Math.hypot(dx, dy);
      if (d > 4) {
        var f = clamp(d / 90, 0.35, 1);
        ix = (dx / d) * f;
        iy = (dy / d) * f;
      }
    }

    if (this.dashT > 0) {
      this.dashT -= dt;
      var k = clamp(this.dashT / DASH_TIME, 0, 1);
      var sp = DASH_SPEED * (0.55 + 0.45 * k);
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
      } else {
        var damp = Math.exp(-DAMP * dt);
        this.vx *= damp;
        this.vy *= damp;
        if (Math.abs(this.vx) < 2) this.vx = 0;
        if (Math.abs(this.vy) < 2) this.vy = 0;
      }
    }

    this.ship.x += this.vx * dt;
    this.ship.y += this.vy * dt;

    var pad = 18;
    var lowY = this.H - 84;
    if (this.ship.x < ROAD.x + pad) {
      this.ship.x = ROAD.x + pad;
      this.vx = Math.abs(this.vx) * 0.15;
    } else if (this.ship.x > ROAD.right - pad) {
      this.ship.x = ROAD.right - pad;
      this.vx = -Math.abs(this.vx) * 0.15;
    }
    if (this.ship.y < PLAY_TOP + pad) {
      this.ship.y = PLAY_TOP + pad;
      this.vy = Math.abs(this.vy) * 0.15;
    } else if (this.ship.y > lowY) {
      this.ship.y = lowY;
      this.vy = -Math.abs(this.vy) * 0.15;
    }

    var trailSpeed = Math.hypot(this.vx, this.vy);
    if (trailSpeed > 70 || this.dashT > 0) {
      this.trail.emitParticleAt(
        this.ship.x, this.ship.y + 18, this.dashT > 0 ? 2 : 1
      );
    }
  };

  GameScene.prototype.tryDash = function () {
    if (this.mode !== 'play' || this.dashCd > 0) return;

    var dx = this.vx;
    var dy = this.vy;
    var len = Math.hypot(dx, dy);
    if (len < 60) {
      dx = 0;
      dy = -1;
    } else {
      dx /= len;
      dy /= len;
    }

    this.dashDir.x = dx;
    this.dashDir.y = dy;
    this.dashT = DASH_TIME;
    this.dashCd = DASH_CD;
    this.invulnMs = Math.max(this.invulnMs, DASH_TIME * 1000 + 120);
    this.ringPulse(this.ship.x, this.ship.y, COL.ice, 16, 2.6, 320);
    this.trail.emitParticleAt(this.ship.x, this.ship.y + 16, 12);
    LDD.shake(this, 70, 0.0022);
    this.borderFlash = Math.max(this.borderFlash, 0.5);
    this.audio.dash();
    this.addMissionProgress('dash', 1);
  };

  /* ---------------------------------------------------------------- render -- */

  GameScene.prototype.render = function () {
    this.updateRoad(0);
    this.renderShip();
    this.renderEnemies();
    this.renderShots();
    this.renderOrbs();
    this.renderLasers();
    this.renderHud();
  };
})(window.LDD);
