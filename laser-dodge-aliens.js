/* ============================================================================
 *  LASER DODGE & DASH — alien creatures
 *  Three organisms drawn from Graphics shapes:
 *    drone  : jellyfish, hovers and spits slow aimed plasma
 *    lasher : armoured crab, charges 0.6 s, then a dotted-warned beam
 *    brute  : plated beetle, a fan of three shots, splits into two drones
 *  Aliens live in the normal enemy list, so shots, hits and kills are shared.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var ROAD = LDD.ROAD;
  var COL = LDD.COL;
  var clamp = LDD.clamp;
  var laneX = LDD.laneX;
  var dashedLine = LDD.dashedLine;
  var GameScene = LDD.GameScene;

  var A_VIOLET = 0xb47bff;
  var A_TEAL = 0x35e0c0;
  var A_ACID = 0xc6ff4d;
  var A_PINK = 0xff6ad5;

  var ALIEN = {
    drone: { r: 16, hp: 2, speed: 54, points: 110, coin: 1.2, drop: 0.18, fire: 2.4 },
    lasher: { r: 19, hp: 3, speed: 40, points: 150, coin: 1.6, drop: 0.22, fire: 3.4 },
    brute: { r: 25, hp: 7, speed: 34, points: 260, coin: 3.2, drop: 0.40, fire: 2.9 }
  };
  LDD.ALIEN = ALIEN;

  GameScene.prototype.spawnAlien = function (type, x) {
    var cfg = ALIEN[type] || ALIEN.drone;
    var ex = typeof x === 'number'
      ? clamp(x, ROAD.x + 26, ROAD.right - 26)
      : laneX(Math.floor(this.rand() * 4));

    var e = {
      type: type,
      alien: true,
      x: ex,
      y: -42,
      baseX: ex,
      r: cfg.r,
      hp: cfg.hp,
      maxHp: cfg.hp,
      speed: cfg.speed * (0.9 + this.rand() * 0.25),
      points: cfg.points,
      coin: cfg.coin,
      drop: cfg.drop,
      fireCd: 1.4 + this.rand() * 1.1,
      flash: 0,
      phase: this.rand() * 6.28,
      amp: type === 'drone' ? 48 : type === 'lasher' ? 28 : 16,
      t: 0,
      charge: -1,
      aim: Math.PI / 2
    };
    this.enemies.push(e);
    return e;
  };

  GameScene.prototype.alienPlasma = function (e, speed, colour) {
    if (this.foeShots.length > 26) return;
    var dx = this.ship.x - e.x;
    var dy = this.ship.y - e.y;
    var d = Math.max(1, Math.hypot(dx, dy));
    this.foeShots.push({
      x: e.x, y: e.y + 12,
      vx: (dx / d) * speed, vy: (dy / d) * speed,
      r: 6, col: colour || A_VIOLET
    });
    this.sparkBurst.explode(3, e.x, e.y + 10);
  };

  GameScene.prototype.alienFireBeam = function (e) {
    var dx = this.ship.x - e.x;
    var dy = this.ship.y - e.y;
    var ang = Math.atan2(dy, dx);
    var down = Math.PI / 2;
    // the beam mostly goes down the road, never straight up at the sky
    if (Math.sin(ang) < 0.25) ang = down + (dx > 0 ? 0.32 : -0.32);
    var len = 660;
    var x1 = e.x;
    var y1 = e.y + 14;
    this.addHazard({
      kind: 'free',
      seg: { x1: x1, y1: y1, x2: x1 + Math.cos(ang) * len, y2: y1 + Math.sin(ang) * len },
      warn: 110,
      fire: 280
    });
    this.ringPulse(e.x, e.y + 12, A_ACID, 10, 3, 260);
    this.audio.alienBeam();
    e.charge = -1;
  };

  GameScene.prototype.updateAliens = function (dt) {
    var H = this.H;
    var i, e;

    for (i = this.enemies.length - 1; i >= 0; i--) {
      e = this.enemies[i];
      if (!e.alien) continue;

      e.t += dt;
      e.flash = Math.max(0, e.flash - dt);
      e.y += e.speed * dt * (e.y < 170 ? 1 : 0.55);
      e.phase += dt * (e.type === 'brute' ? 0.7 : 1.15);
      e.baseX += Math.sin(e.t * 0.5 + e.phase) * 12 * dt;
      e.x = clamp(e.baseX + Math.sin(e.phase) * e.amp, ROAD.x + 26, ROAD.right - 26);

      if (e.y > H + 70) {
        this.enemies.splice(i, 1);
        continue;
      }
      if (this.mode !== 'play') continue;

      var canFire = e.y > 78 && e.y < H - 165;

      if (e.type === 'lasher') {
        if (e.charge > 0) {
          e.charge -= dt;
          var adx = this.ship.x - e.x;
          var ady = this.ship.y - e.y;
          e.aim = Math.atan2(ady, adx);
          if (e.charge <= 0) this.alienFireBeam(e);
        } else {
          e.fireCd -= dt;
          if (e.fireCd <= 0 && canFire) {
            e.fireCd = ALIEN.lasher.fire * (0.85 + this.rand() * 0.4);
            e.charge = 0.6;
            this.audio.alienCharge();
          }
        }
      } else {
        e.fireCd -= dt;
        if (e.fireCd <= 0 && canFire) {
          e.fireCd = ALIEN[e.type].fire * (0.85 + this.rand() * 0.45);
          if (e.type === 'brute') {
            var base = Math.atan2(this.ship.y - e.y, this.ship.x - e.x);
            for (var k = -1; k <= 1; k++) {
              var a = base + k * 0.2;
              if (this.foeShots.length > 26) break;
              this.foeShots.push({
                x: e.x, y: e.y + 18,
                vx: Math.cos(a) * 200, vy: Math.sin(a) * 200,
                r: 6, col: A_PINK
              });
            }
            this.audio.alienBrute();
          } else {
            this.alienPlasma(e, 172);
            this.audio.alienDrone();
          }
        }
      }
    }
  };

  /* ------------------------------------------------------------ splitting -- */

  var baseKill = GameScene.prototype.onKill;
  GameScene.prototype.onKill = function (e) {
    var split = !!(e && e.alien && e.type === 'brute');
    var ax = e ? e.x : 0;
    var ay = e ? e.y : 0;
    if (e && e.alien) {
      this.alienBurst.explode(e.type === 'brute' ? 30 : 16, e.x, e.y);
      this.ringPulse(e.x, e.y, A_VIOLET, 12, 4, 380);
      this.shockwave(e.x, e.y, A_TEAL, 34);
      this.audio.alienBurst();
    }
    baseKill.call(this, e);

    if (split && this.enemies.length < 11) {
      for (var s = -1; s <= 1; s += 2) {
        var d = this.spawnAlien('drone', ax + s * 20);
        if (!d) continue;
        d.y = ay + 6;
        d.baseX = clamp(ax + s * 22, ROAD.x + 26, ROAD.right - 26);
        d.hp = 1;
        d.maxHp = 1;
        d.r = 11;
        d.speed = 62;
        d.fireCd = 1.1 + this.rand() * 0.6;
      }
      this.audio.alienBurst();
    }
  };

  /* --------------------------------------------------------------- render -- */

  function tentacle(g, x, y, len, ph, colour) {
    g.lineStyle(2.2, colour, 0.75);
    var px = x;
    var py = y;
    for (var s = 1; s <= 3; s++) {
      var nx = x + Math.sin(ph + s * 0.9) * 3.4;
      var ny = y + (len / 3) * s;
      g.lineBetween(px, py, nx, ny);
      px = nx;
      py = ny;
    }
  }

  GameScene.prototype.drawAlien = function (g, e) {
    var flash = e.flash > 0;
    var x = e.x;
    var y = e.y;
    var t = e.t + e.phase;

    if (e.type === 'drone') {
      var col = flash ? 0xffffff : A_VIOLET;
      g.fillStyle(A_VIOLET, 0.10);
      g.fillCircle(x, y, e.r * 2.3);
      for (var k = 0; k < 4; k++) {
        tentacle(g, x - 9 + k * 6, y + 5, 12 + (k % 2) * 4, t + k * 1.7, A_TEAL);
      }
      g.fillStyle(0x1a0d2a, 1);
      g.beginPath();
      g.moveTo(x - e.r, y + 3);
      g.lineTo(x - e.r * 0.7, y - e.r * 0.78);
      g.lineTo(x, y - e.r);
      g.lineTo(x + e.r * 0.7, y - e.r * 0.78);
      g.lineTo(x + e.r, y + 3);
      g.closePath();
      g.fillPath();
      g.lineStyle(2, col, 1);
      g.strokePath();
      g.lineStyle(1, A_TEAL, 0.45);
      g.lineBetween(x - e.r * 0.5, y - e.r * 0.55, x - e.r * 0.5, y);
      g.lineBetween(x, y - e.r * 0.85, x, y + 1);
      g.lineBetween(x + e.r * 0.5, y - e.r * 0.55, x + e.r * 0.5, y);
      var ex = clamp(this.ship.x - x, -2.4, 2.4);
      var ey = clamp(this.ship.y - y, -2, 2);
      g.fillStyle(0xffffff, 0.95);
      g.fillEllipse(x, y - 3, 9, 8);
      g.fillStyle(A_VIOLET, 1);
      g.fillCircle(x + ex * 0.6, y - 3 + ey * 0.5, 2.6);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(x + ex * 0.6 - 0.8, y - 3.8 + ey * 0.5, 0.9);
    } else if (e.type === 'lasher') {
      var charge = e.charge > 0 ? 1 - e.charge / 0.6 : 0;
      var lc = flash ? 0xffffff : A_TEAL;
      g.fillStyle(A_TEAL, 0.08);
      g.fillCircle(x, y, e.r * 2.4);

      g.fillStyle(0x08211f, 1);
      g.beginPath();
      g.moveTo(x - e.r, y - 4);
      g.lineTo(x - e.r * 0.6, y - e.r * 0.8);
      g.lineTo(x + e.r * 0.6, y - e.r * 0.8);
      g.lineTo(x + e.r, y - 4);
      g.lineTo(x + e.r * 0.62, y + e.r * 0.72);
      g.lineTo(x - e.r * 0.62, y + e.r * 0.72);
      g.closePath();
      g.fillPath();
      g.lineStyle(2, lc, 1);
      g.strokePath();

      g.fillStyle(0x0d3a34, 1);
      g.fillRoundedRect(x - e.r * 0.82, y - e.r * 0.7, e.r * 1.64, 6, 2);
      g.fillRoundedRect(x - e.r * 0.58, y - e.r * 0.28, e.r * 1.16, 5, 2);

      for (var eye = -1; eye <= 1; eye++) {
        g.fillStyle(0xffffff, 1);
        g.fillCircle(x + eye * 6, y + 1, 2.6);
        g.fillStyle(A_ACID, 1);
        g.fillCircle(x + eye * 6, y + 1, 1.3);
      }

      // prongs
      g.lineStyle(3, lc, 0.95);
      g.lineBetween(x - 9, y + e.r * 0.5, x - 12, y + e.r * 0.95);
      g.lineBetween(x + 9, y + e.r * 0.5, x + 12, y + e.r * 0.95);

      if (e.charge > 0) {
        var glow = 3 + charge * 7;
        g.fillStyle(A_ACID, 0.35 * charge);
        g.fillCircle(x, y + e.r * 0.9, glow * 2.2);
        g.fillStyle(A_ACID, 0.95);
        g.fillCircle(x, y + e.r * 0.9, glow * 0.55);
        g.lineStyle(2, A_ACID, 0.35 + 0.5 * charge);
        g.strokeCircle(x, y, e.r * (1.15 + charge * 0.35));
        var dx = this.ship.x - x;
        var dy = this.ship.y - y;
        var ang = Math.atan2(dy, dx);
        if (Math.sin(ang) < 0.25) ang = Math.PI / 2 + (dx > 0 ? 0.32 : -0.32);
        dashedLine(g, x, y + 14, x + Math.cos(ang) * 420, y + 14 + Math.sin(ang) * 420, 9, 9);
      }
    } else {
      var bc = flash ? 0xffffff : A_PINK;
      g.fillStyle(A_PINK, 0.08);
      g.fillCircle(x, y, e.r * 2.2);

      // horns
      g.fillStyle(0x25102c, 1);
      g.fillTriangle(x - e.r * 0.9, y - e.r * 0.4, x - e.r * 0.45, y - e.r * 1.15, x - e.r * 0.3, y - e.r * 0.35);
      g.fillTriangle(x + e.r * 0.9, y - e.r * 0.4, x + e.r * 0.45, y - e.r * 1.15, x + e.r * 0.3, y - e.r * 0.35);

      // shell
      g.fillStyle(0x1c0a26, 1);
      g.beginPath();
      g.moveTo(x - e.r, y);
      g.lineTo(x - e.r * 0.62, y - e.r * 0.78);
      g.lineTo(x + e.r * 0.62, y - e.r * 0.78);
      g.lineTo(x + e.r, y);
      g.lineTo(x + e.r * 0.5, y + e.r * 0.8);
      g.lineTo(x - e.r * 0.5, y + e.r * 0.8);
      g.closePath();
      g.fillPath();
      g.lineStyle(2.4, bc, 1);
      g.strokePath();

      g.lineStyle(1.4, A_VIOLET, 0.6);
      g.beginPath();
      g.arc(x, y - 2, e.r * 0.52, Math.PI * 1.1, Math.PI * 1.9);
      g.strokePath();
      g.beginPath();
      g.arc(x, y + 5, e.r * 0.4, Math.PI * 1.1, Math.PI * 1.9);
      g.strokePath();

      for (var b = -1; b <= 1; b++) {
        g.fillStyle(0xffffff, 1);
        g.fillCircle(x + b * 8, y - e.r * 0.32, 2.4);
        g.fillStyle(A_ACID, 1);
        g.fillCircle(x + b * 8, y - e.r * 0.32, 1.2);
      }

      g.fillStyle(bc, 0.9);
      g.fillRoundedRect(x - 15, y + e.r * 0.55, 5, 10, 2);
      g.fillRoundedRect(x - 3, y + e.r * 0.62, 6, 12, 2);
      g.fillRoundedRect(x + 10, y + e.r * 0.55, 5, 10, 2);
    }

    if (e.maxHp > 1) {
      var w = e.r * 1.8;
      var bx = e.x - w / 2;
      g.fillStyle(0x000000, 0.5);
      g.fillRect(bx, e.y - e.r - 10, w, 3);
      g.fillStyle(e.hp > e.maxHp * 0.5 ? A_TEAL : A_PINK, 0.95);
      g.fillRect(bx, e.y - e.r - 10, w * (e.hp / e.maxHp), 3);
    }
  };

  GameScene.prototype.renderAliens = function (g) {
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e.alien) this.drawAlien(g, e);
    }
  };
})(window.LDD);
