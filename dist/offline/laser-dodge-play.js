/* ============================================================================
 *  LASER DODGE & DASH — frame update and flight
 *  Relative drag steers with an offset, so the thumb never covers the ship.
 *  Keyboard still flies the old way. DASH bursts, auto-fire stays on, and a
 *  tap fires one extra shot.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var ROAD = LDD.ROAD;
  var PLAY_TOP = LDD.PLAY_TOP;
  var ACCEL = LDD.ACCEL;
  var MAX_SPEED = LDD.MAX_SPEED;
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
      var sdt = dt * (this.power.slow > 0 ? 0.55 : 1) * (this.hitSlowT > 0 ? 0.55 : 1);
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
    this.hitSlowT = Math.max(0, this.hitSlowT - dt);
    this.webT = Math.max(0, this.webT - dt);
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

    var keyed = ix !== 0 || iy !== 0;
    if (keyed) {
      var kl = Math.hypot(ix, iy);
      ix /= kl;
      iy /= kl;
      this.cancelDrag();
    }

    var dragging = !!(this.drag && this.drag.active);
    var immobilized = this.webT > 0;
    if (immobilized) { keyed = false; dragging = false; }

    if (this.dashT > 0) {
      this.dashT -= dt;
      var k = clamp(this.dashT / DASH_TIME, 0, 1);
      var sp = DASH_SPEED * (0.55 + 0.45 * k);
      this.vx = this.dashDir.x * sp;
      this.vy = this.dashDir.y * sp;
      this.ship.x += this.vx * dt;
      this.ship.y += this.vy * dt;
    } else if (keyed) {
      this.vx += ix * ACCEL * dt;
      this.vy += iy * ACCEL * dt;
      var cap = MAX_SPEED * (LDD.speedMul ? LDD.speedMul() : 1);
      var speed = Math.hypot(this.vx, this.vy);
      if (speed > cap) {
        this.vx = (this.vx / speed) * cap;
        this.vy = (this.vy / speed) * cap;
      }
      this.ship.x += this.vx * dt;
      this.ship.y += this.vy * dt;
    } else if (dragging) {
      var ease = 1 - Math.exp(-(this.isRelative() ? 20 : 15) * dt);
      var nx = this.ship.x + (this.drag.tx - this.ship.x) * ease;
      var ny = this.ship.y + (this.drag.ty - this.ship.y) * ease;
      this.vx = clamp((nx - this.ship.x) / Math.max(dt, 0.001), -900, 900);
      this.vy = clamp((ny - this.ship.y) / Math.max(dt, 0.001), -900, 900);
      this.ship.x = nx;
      this.ship.y = ny;
    } else {
      var damp = Math.exp(-DAMP * dt);
      this.vx *= damp;
      this.vy *= damp;
      if (Math.abs(this.vx) < 2) this.vx = 0;
      if (Math.abs(this.vy) < 2) this.vy = 0;
      this.ship.x += this.vx * dt;
      this.ship.y += this.vy * dt;
    }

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
      this.trail.emitParticleAt(this.ship.x, this.ship.y + 18, this.dashT > 0 ? 2 : 1);
    }
  };

  GameScene.prototype.tryDash = function () {
    if (this.mode !== 'play' || this.dashCd > 0) return;

    var dx = this.vx;
    var dy = this.vy;
    if (this.drag && this.drag.active) {
      dx = this.drag.tx - this.ship.x;
      dy = this.drag.ty - this.ship.y;
    }
    var len = Math.hypot(dx, dy);
    if (len < 40) {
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
