/* ============================================================================
 *  LASER DODGE & DASH — player fire and power-ups
 *  Auto-fire is always on. Holding Space or the FIRE button fires faster.
 *  Kills drop timed power-ups: triple shot, shield, magnet and slow time.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var COL = LDD.COL;
  var MONO = LDD.MONO;
  var GameScene = LDD.GameScene;

  var DUR = { triple: 9, shield: 8, magnet: 11, slow: 5 };
  var INFO = {
    triple: { label: 'TRIPLE SHOT', color: COL.orange },
    shield: { label: 'SHIELD', color: COL.cyan },
    magnet: { label: 'MAGNET', color: COL.gold },
    slow: { label: 'SLOW TIME', color: COL.violet }
  };
  var ORDER = ['triple', 'shield', 'magnet', 'slow'];

  GameScene.prototype.updateShooting = function (dt) {
    var manual = this.fireHeld || (this.keys.space && this.keys.space.isDown);
    this.tryShoot(manual ? 0.64 : 1);
  };

  /** Fire one burst if the cooldown has elapsed. */
  GameScene.prototype.tryShoot = function (rateScale) {
    if (this.mode !== 'play' || this.fireCd > 0) return;
    var scale = rateScale || 1;
    this.fireCd = LDD.fireCooldown() * scale;

    var y = this.ship.y - 22;
    var spd = LDD.BULLET_SPD;
    // OVERDRIVE: every bolt of this burst deals double damage (action.js reads s.dmg)
    var od = (this.overdrive && this.overdrive.active && !(this.bossRush && this.bossRush.active)) ? LDD.overdrive.MUL : 1;

    if (this.power.triple > 0) {
      this.shots.push({ x: this.ship.x - 10, y: y, vx: -110, vy: -spd, dmg: od });
      this.shots.push({ x: this.ship.x, y: y - 6, vx: 0, vy: -spd * 1.05, dmg: od });
      this.shots.push({ x: this.ship.x + 10, y: y, vx: 110, vy: -spd, dmg: od });
    } else {
      var n = (LDD.shotCount ? LDD.shotCount() : 1) || 1;
      if (n <= 1) {
        this.shots.push({ x: this.ship.x, y: y, vx: 0, vy: -spd, dmg: od });
      } else if (n === 2) {
        this.shots.push({ x: this.ship.x - 7, y: y, vx: -60, vy: -spd, dmg: od });
        this.shots.push({ x: this.ship.x + 7, y: y, vx: 60, vy: -spd, dmg: od });
      } else {
        this.shots.push({ x: this.ship.x - 10, y: y, vx: -110, vy: -spd, dmg: od });
        this.shots.push({ x: this.ship.x, y: y - 6, vx: 0, vy: -spd * 1.05, dmg: od });
        this.shots.push({ x: this.ship.x + 10, y: y, vx: 110, vy: -spd, dmg: od });
      }
    }

    if (LDD.shipxp && LDD.shipxp.weaponActive && LDD.shipxp.weaponActive()) {
      // LV 4 light weapon: one extra wide bolt on every burst
      this.shots.push({ x: this.ship.x, y: y + 4, vx: 0, vy: -spd * 0.92, wide: true, dmg: od });
    }

    this.sparkBurst.explode(2, this.ship.x, y);
    this.audio.shoot();
  };

  GameScene.prototype.updateShots = function (dt) {
    for (var i = this.shots.length - 1; i >= 0; i--) {
      var s = this.shots[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.y < -20) this.shots.splice(i, 1);
    }
  };

  GameScene.prototype.renderShots = function () {
    if (!this.gShots) this.gShots = this.add.graphics().setDepth(6);
    var g = this.gShots;
    g.clear();
    if (this.mode === 'menu') return;

    for (var i = 0; i < this.shots.length; i++) {
      var s = this.shots[i];
      if (s.pk === 'beam') {
        // WIDE BEAM pickup bolt: 2.2x wider, magenta
        g.fillStyle(0xff3d9a, 0.3);
        g.fillCircle(s.x, s.y, 15);
        g.fillStyle(0xff9ad0, 0.96);
        g.fillRoundedRect(s.x - 3.6, s.y - 12, 7.2, 20, 3.2);
        g.fillStyle(0xffffff, 1);
        g.fillRoundedRect(s.x - 1.4, s.y - 9, 2.8, 14, 1.4);
        continue;
      }
      if (s.pk === 'triple') {
        // TRIPLE pickup bolt: orange
        g.fillStyle(0xff9a3c, 0.3);
        g.fillCircle(s.x, s.y, 8);
        g.fillStyle(0xffc37a, 0.96);
        g.fillRoundedRect(s.x - 1.8, s.y - 8, 3.6, 12, 1.8);
        g.fillStyle(0xffffff, 1);
        g.fillCircle(s.x, s.y - 5, 2);
        continue;
      }
      if (s.wide) {
        // light weapon bolt (ship XP level 4)
        g.fillStyle(COL.gold, 0.3);
        g.fillCircle(s.x, s.y, 10);
        g.fillStyle(COL.gold, 0.98);
        g.fillRoundedRect(s.x - 3.4, s.y - 9, 6.8, 14, 2.4);
        g.fillStyle(0xffffff, 1);
        g.fillCircle(s.x, s.y - 5, 2.4);
        continue;
      }
      g.fillStyle(COL.cyan, 0.28);
      g.fillCircle(s.x, s.y, 8);
      g.fillStyle(COL.ice, 0.95);
      g.fillRoundedRect(s.x - 1.6, s.y - 8, 3.2, 12, 1.6);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(s.x, s.y - 5, 2);
    }
  };

  /* -------------------------------------------------------------- powerups -- */

  GameScene.prototype.maybeDropPower = function (x, y, chance) {
    if (this.powers.length > 2) return;
    if (this.rand() > chance) return;
    var type = ORDER[Math.floor(this.rand() * ORDER.length)];
    this.powers.push({ x: x, y: y, vy: 95, type: type, spin: this.rand() * 6.28 });
  };

  GameScene.prototype.applyPower = function (type) {
    var info = INFO[type];
    this.power[type] = Math.max(this.power[type] || 0, DUR[type]);
    this.audio.power();
    this.ringPulse(this.ship.x, this.ship.y, info.color, 20, 3.4, 420);
    this.showPopup(this.ship.x, this.ship.y - 34, info.label + '!', info.color);
    this.cameras.main.flash(90, 30, 60, 70);
  };

  GameScene.prototype.updatePowers = function (dt) {
    var keys = ['triple', 'shield', 'magnet', 'slow'];
    for (var i = 0; i < keys.length; i++) {
      if (this.power[keys[i]] > 0) {
        this.power[keys[i]] = Math.max(0, this.power[keys[i]] - dt);
      }
    }

    for (var p = this.powers.length - 1; p >= 0; p--) {
      var pw = this.powers[p];
      pw.y += pw.vy * dt;
      pw.spin += dt * 1.6;
      if (pw.y > this.H + 20) {
        this.powers.splice(p, 1);
        continue;
      }
      if (Math.hypot(pw.x - this.ship.x, pw.y - this.ship.y) < 30) {
        this.powers.splice(p, 1);
        this.applyPower(pw.type);
      }
    }
  };

  GameScene.prototype.renderPowers = function () {
    if (!this.gPickups) this.gPickups = this.add.graphics().setDepth(7);
    var g = this.gPickups;
    g.clear();

    for (var i = 0; i < this.powers.length; i++) {
      var pw = this.powers[i];
      var info = INFO[pw.type];
      var pulse = 1 + 0.12 * Math.sin(this.now / 160 + pw.spin);
      var r = 13 * pulse;

      g.fillStyle(info.color, 0.14);
      g.fillCircle(pw.x, pw.y, r * 3);
      g.lineStyle(2, info.color, 0.9);
      g.beginPath();
      g.moveTo(pw.x, pw.y - r);
      g.lineTo(pw.x + r, pw.y);
      g.lineTo(pw.x, pw.y + r);
      g.lineTo(pw.x - r, pw.y);
      g.closePath();
      g.strokePath();
      g.fillStyle(0x06131d, 0.9);
      g.fillPath();

      g.lineStyle(1.8, info.color, 1);
      if (pw.type === 'triple') {
        g.lineBetween(pw.x, pw.y + 4, pw.x, pw.y - 5);
        g.lineBetween(pw.x - 5, pw.y + 2, pw.x - 5, pw.y - 3);
        g.lineBetween(pw.x + 5, pw.y + 2, pw.x + 5, pw.y - 3);
      } else if (pw.type === 'shield') {
        g.strokeCircle(pw.x, pw.y, 5);
        g.lineBetween(pw.x, pw.y - 7, pw.x, pw.y + 7);
      } else if (pw.type === 'magnet') {
        g.beginPath();
        g.arc(pw.x, pw.y + 1, 5, 0, Math.PI);
        g.strokePath();
        g.lineBetween(pw.x - 5, pw.y + 1, pw.x - 5, pw.y - 4);
        g.lineBetween(pw.x + 5, pw.y + 1, pw.x + 5, pw.y - 4);
      } else {
        g.lineBetween(pw.x - 4, pw.y - 5, pw.x + 4, pw.y - 5);
        g.lineBetween(pw.x - 4, pw.y + 5, pw.x + 4, pw.y + 5);
        g.lineBetween(pw.x - 4, pw.y - 4, pw.x + 4, pw.y + 4);
      }
    }
  };
})(window.LDD);
