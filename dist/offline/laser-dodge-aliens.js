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
    brute: { r: 25, hp: 7, speed: 34, points: 260, coin: 3.2, drop: 0.40, fire: 2.9 },
    viper: { r: 11, hp: 1, speed: 150, points: 40, coin: 0.5, drop: 0.10, fire: 0 },
    mantis: { r: 18, hp: 3, speed: 45, points: 120, coin: 1.4, drop: 0.28, fire: 2.2 },
    stalker: { r: 14, hp: 2, speed: 90, points: 90, coin: 0.9, drop: 0.18, fire: 0, cloak: 2.4 },
    cruiser: { r: 24, hp: 8, speed: 38, points: 220, coin: 2.2, drop: 0.35, fire: 3.0 },
    stinger: { r: 13, hp: 2, speed: 130, points: 80, coin: 0.8, drop: 0.16, fire: 1.8 },
    phantom: { r: 15, hp: 2, speed: 70, points: 100, coin: 1.0, drop: 0.20, fire: 2.0, freeze: true },
    swarmer: { r: 14, hp: 3, speed: 60, points: 130, coin: 1.2, drop: 0.20, fire: 0, split: 2.0 },
    aegis: { r: 20, hp: 4, speed: 50, points: 160, coin: 1.6, drop: 0.25, fire: 2.4, shieldHp: 3 },
    arachnid: { r: 18, hp: 3, speed: 48, points: 150, coin: 1.5, drop: 0.24, fire: 2.6, web: true },
    golem: { r: 22, hp: 6, speed: 32, points: 180, coin: 1.8, drop: 0.28, fire: 0 },
    voidray: { r: 16, hp: 3, speed: 220, points: 140, coin: 1.3, drop: 0.22, fire: 1.6, pass: true },
    eye: { r: 20, hp: 4, speed: 40, points: 170, coin: 1.7, drop: 0.26, fire: 3.0, beam: true },
    hornet: { r: 11, hp: 1, speed: 170, points: 50, coin: 0.6, drop: 0.12, fire: 0 },
    slime: { r: 20, hp: 4, speed: 35, points: 160, coin: 1.6, drop: 0.24, fire: 0, pull: true },
    scarab: { r: 15, hp: 3, speed: 60, points: 130, coin: 1.2, drop: 0.20, fire: 0, ignite: 1.2 },
    hydra: { r: 22, hp: 6, speed: 42, points: 200, coin: 2.0, drop: 0.30, fire: 2.6, freeze: true, heads: 3 },
    wraith: { r: 14, hp: 2, speed: 95, points: 110, coin: 1.0, drop: 0.20, fire: 0, cloak: 1.8 },
    leech: { r: 13, hp: 3, speed: 100, points: 120, coin: 1.1, drop: 0.20, fire: 0, leech: true },
    // piece 35: support unit, never fires, holds its line (see laser-dodge-guardian.js)
    guardian: { r: 19, hp: 4, speed: 32, points: 170, coin: 1.8, drop: 0.30, fire: 0 }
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
      fireCd: (cfg.fire > 0 ? cfg.fire : 1.4) * (0.85 + this.rand() * 0.4),
      flash: 0,
      phase: this.rand() * 6.28,
      amp: type === 'drone' ? 48 : type === 'lasher' ? 28 : 16,
      t: 0,
      charge: -1,
      aim: Math.PI / 2,
      shieldHp: cfg.shieldHp || 0,
      splitDone: false,
      cloakT: cfg.cloak || 0,
      igniteT: cfg.ignite || 0,
      ignited: false,
      attached: false,
      dir: 0,
      webShot: !!cfg.web,
      freezeShot: !!cfg.freeze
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

  var LEGACY_ALIENS = { drone: 1, lasher: 1, brute: 1 };

  GameScene.prototype.updateAliens = function (dt) {
    var H = this.H;
    var i, e;

    for (i = this.enemies.length - 1; i >= 0; i--) {
      e = this.enemies[i];
      if (!e.alien) continue;

      if (!LEGACY_ALIENS[e.type]) {
        this.updateNewEnemy(dt, e, i);
        continue;
      }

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

  GameScene.prototype.updateNewEnemy = function (dt, e, idx) {
    var H = this.H;
    var type = e.type;
    e.t += dt;
    e.flash = Math.max(0, e.flash - dt);

    // movement
    if (type === 'voidray') {
      if (!e.dir) e.dir = this.rand() < 0.5 ? -1 : 1;
      if (e.y < 150) e.y += e.speed * 0.3 * dt;
      e.x += e.speed * dt * e.dir;
      if (e.x < ROAD.x - 40 || e.x > ROAD.right + 40) { this.enemies.splice(idx, 1); return; }
    } else if (type === 'mantis' || type === 'eye' || type === 'cruiser' || type === 'aegis' || type === 'arachnid' || type === 'golem' || type === 'slime' || type === 'hydra') {
      e.y += e.speed * dt * (e.y < 120 ? 1 : 0.35);
      e.phase += dt * 1.1;
      e.baseX += Math.sin(e.t * 0.6 + e.phase) * 10 * dt;
      e.x = clamp(e.baseX + Math.sin(e.phase) * (type === 'golem' ? 8 : 18), ROAD.x + 26, ROAD.right - 26);
    } else if (type === 'stalker' || type === 'wraith') {
      e.y += e.speed * dt * (e.y < 160 ? 1 : 0.4);
      if (e.cloakT <= 0) {
        e.cloakT = (ALIEN[type].cloak || 2) * (0.8 + this.rand() * 0.4);
        e.x = clamp(this.ship.x + (this.rand() - 0.5) * 120, ROAD.x + 26, ROAD.right - 26);
        e.y = clamp(this.ship.y - 110 - this.rand() * 40, 90, H - 220);
        e.baseX = e.x;
      } else {
        e.cloakT -= dt;
      }
    } else if (type === 'leech') {
      if (!e.attached) {
        var ldx = this.ship.x - e.x;
        var ldy = this.ship.y - e.y;
        var ld = Math.max(1, Math.hypot(ldx, ldy));
        e.x += (ldx / ld) * e.speed * dt;
        e.y += (ldy / ld) * e.speed * dt;
      } else {
        e.x = this.ship.x + 8;
        e.y = this.ship.y - 14;
      }
    } else if (type === 'scarab') {
      if (!e.ignited) {
        e.igniteT -= dt;
        if (e.igniteT <= 0) { e.ignited = true; e.speed = 190; }
      }
      e.y += e.speed * dt * (e.y < 170 ? 1 : 0.55);
      e.phase += dt * 2;
      e.x = clamp(e.baseX + Math.sin(e.phase) * 18, ROAD.x + 26, ROAD.right - 26);
    } else {
      // viper, stinger, phantom, swarmer, hornet, golem fallback, slime
      e.y += e.speed * dt * (e.y < 170 ? 1 : 0.55);
      e.phase += dt * (type === 'stinger' ? 3.0 : 1.4);
      var amp = type === 'stinger' ? 46 : type === 'hornet' ? 28 : 16;
      e.baseX += Math.sin(e.t * 0.7 + e.phase) * 8 * dt;
      e.x = clamp(e.baseX + Math.sin(e.phase) * amp, ROAD.x + 26, ROAD.right - 26);
    }

    if (e.y > H + 70 && type !== 'voidray') {
      this.enemies.splice(idx, 1);
      return;
    }
    if (this.mode !== 'play') return;

    // special passive effects
    if (type === 'slime' && e.y > 60) {
      var sdx = this.ship.x - e.x;
      var sdy = this.ship.y - e.y;
      var sd = Math.max(1, Math.hypot(sdx, sdy));
      if (sd < 230) {
        this.ship.x += (sdx / sd) * 38 * dt;
        this.ship.y += (sdy / sd) * 38 * dt;
      }
    }
    if (type === 'leech' && e.attached) {
      this.shield = Math.max(0, this.shield - 14 * dt);
      if (this.shield <= 0 && this.invulnMs <= 0) {
        this.damagePlayer(LDD.HIT_DMG, e.x, e.y);
        e.attached = false;
      }
    }
    if (type === 'swarmer' && !e.splitDone) {
      e.splitDone = true;
      // timer via t
      if (e.t > (ALIEN.swarmer.split || 2)) {
        e.splitDone = true;
        if (this.enemies.length < 11) {
          for (var ss = -1; ss <= 1; ss += 2) {
            var d = this.spawnAlien('viper', e.x + ss * 18);
            if (d) { d.y = e.y + 6; d.baseX = clamp(e.x + ss * 18, ROAD.x + 26, ROAD.right - 26); }
          }
        }
      } else {
        e.splitDone = false;
      }
    }

    var canFire = e.y > 78 && e.y < H - 165;
    if (type === 'eye' || type === 'lasher') {
      // reuse lasher beam charge for eye too
      if (e.charge > 0) {
        e.charge -= dt;
        var aex = this.ship.x - e.x;
        var aey = this.ship.y - e.y;
        e.aim = Math.atan2(aey, aex);
        if (e.charge <= 0) this.alienFireBeam(e);
      } else {
        e.fireCd -= dt;
        if (e.fireCd <= 0 && canFire) {
          e.fireCd = (ALIEN[type].fire || 3) * (0.85 + this.rand() * 0.4);
          e.charge = 0.6;
          this.audio.alienCharge();
        }
      }
      return;
    }

    // normal firing for shooting types
    var shootTypes = { mantis:1, cruiser:1, stinger:1, phantom:1, arachnid:1, voidray:1, aegis:1, hydra:1 };
    if (shootTypes[type]) {
      e.fireCd -= dt;
      if (e.fireCd <= 0 && canFire) {
        e.fireCd = (ALIEN[type].fire || 2) * (0.85 + this.rand() * 0.45);
        if (type === 'cruiser') {
          var base = Math.atan2(this.ship.y - e.y, this.ship.x - e.x);
          for (var c = -1; c <= 1; c++) {
            if (this.foeShots.length > 26) break;
            var ca = base + c * 0.18;
            this.foeShots.push({ x: e.x, y: e.y + 18, vx: Math.cos(ca) * 190, vy: Math.sin(ca) * 190, r: 6, col: 0xff9a3c, freeze: false });
          }
          this.audio.alienBrute();
        } else if (type === 'stinger') {
          var sdx2 = this.ship.x - e.x;
          var sdy2 = this.ship.y - e.y;
          var sd2 = Math.max(1, Math.hypot(sdx2, sdy2));
          if (this.foeShots.length <= 26) {
            this.foeShots.push({ x: e.x, y: e.y + 12, vx: (sdx2 / sd2) * 320, vy: (sdy2 / sd2) * 320, r: 5, col: 0xff2d55 });
          }
          this.audio.tick();
        } else if (type === 'hydra') {
          var hbase = Math.atan2(this.ship.y - e.y, this.ship.x - e.x);
          for (var h = -1; h <= 1; h++) {
            if (this.foeShots.length > 26) break;
            var ha = hbase + h * 0.22;
            this.foeShots.push({ x: e.x, y: e.y + 14, vx: Math.cos(ha) * 200, vy: Math.sin(ha) * 200, r: 6, col: 0xbdfbff, freeze: true });
          }
          this.audio.alienDrone();
        } else if (type === 'phantom' || type === 'arachnid') {
          var spd = type === 'arachnid' ? 120 : 210;
          var col = type === 'arachnid' ? 0xc6ff4d : 0xb47bff;
          var web = type === 'arachnid';
          var frz = type === 'phantom';
          if (this.foeShots.length <= 26) {
            var beforeWeb = this.foeShots.length;
            this.alienPlasma(e, spd);
            if (this.foeShots.length > beforeWeb) {
              var last = this.foeShots[this.foeShots.length - 1];
              if (last) { last.col = col; last.web = web; last.freeze = frz; last.r = web ? 8 : 6; }
            }
          }
          this.audio.alienDrone();
        } else {
          // mantis, voidray, aegis
          if (this.foeShots.length <= 26) {
            var before2 = this.foeShots.length;
            this.alienPlasma(e, type === 'mantis' ? 260 : 220);
            if (this.foeShots.length > before2) {
              var last2 = this.foeShots[this.foeShots.length - 1];
              if (last2) last2.col = type === 'mantis' ? 0x9dff6b : 0xff3d9a;
            }
          }
          this.audio.alienDrone();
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

  // Piece 39: enemies are webp sprites only (see laser-dodge-sprites.js).
  // The old code-drawn fallback is gone: a missing sheet leaves the foe unseen.
  GameScene.prototype.drawAlien = function () {};

  GameScene.prototype.renderAliens = function (g) {
    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e.alien) this.drawAlien(g, e);
    }
  };
})(window.LDD);
