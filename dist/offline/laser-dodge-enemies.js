/* ============================================================================
 *  LASER DODGE & DASH — enemies, their shots and the boss
 *  Scout: one hit. Dodger: weaves, two hits. Gunship: three hits, shoots back.
 *  Every fifth wave a DREADNOUGHT arrives with a big HP bar, a fan of shots
 *  and extra laser sweeps. It drops coins and unlocks the NOVA skin.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var HIT_R = LDD.HIT_R;
  var ROAD = LDD.ROAD;
  var COL = LDD.COL;
  var MONO = LDD.MONO;
  var clamp = LDD.clamp;
  var laneX = LDD.laneX;
  var GameScene = LDD.GameScene;

  var TYPES = {
    scout: { r: 13, hp: 1, speed: 130, points: 40, coin: 0.5, drop: 0.10 },
    dodger: { r: 14, hp: 2, speed: 100, points: 75, coin: 0.7, drop: 0.16 },
    gunship: { r: 21, hp: 3, speed: 62, points: 120, coin: 1.4, drop: 0.28 },
    guard: { r: 18, hp: 4, speed: 74, points: 160, coin: 1.7, drop: 0.30 },
    hexer: { r: 16, hp: 2, speed: 86, points: 115, coin: 1.1, drop: 0.22 }
  };

  /** Build one enemy of `type` at a lane or a given x. */
  GameScene.prototype.spawnEnemy = function (type, x) {
    if (type === 'drone' || type === 'lasher' || type === 'brute' ||
        !(type in TYPES)) {
      return this.spawnAlien(type, x);
    }
    var cfg = TYPES[type] || TYPES.scout;
    var ex = typeof x === 'number' ? x : laneX(Math.floor(this.rand() * 4));
    var waveBoost = 1 + (this.wave - 1) * 0.05;

    var e = {
      type: type,
      x: ex,
      y: -34,
      baseX: ex,
      r: cfg.r,
      hp: cfg.hp,
      maxHp: cfg.hp,
      speed: cfg.speed * Math.min(1.5, waveBoost),
      points: cfg.points,
      coin: cfg.coin,
      drop: cfg.drop,
      fireCd: 1.2 + this.rand() * 0.9,
      flash: 0,
      phase: this.rand() * 6.28,
      amp: type === 'dodger' ? this.randBetween(38, 62) : 0,
      freq: this.randBetween(1.4, 2.4)
    };
    this.enemies.push(e);
    return e;
  };

  GameScene.prototype.spawnBoss = function () {
    var wave = this.wave;
    this.boss = {
      x: W / 2,
      y: -90,
      r: 46,
      hp: 55 + wave * 9,
      maxHp: 55 + wave * 9,
      flash: 0,
      t: 0,
      shotCd: 1.6,
      sweepCd: 3.4,
      entering: true
    };
    this.pausedSpawn = 1.6;
    this.audio.boss();
    this.showWaveBanner(wave, true);
    this.cameras.main.flash(200, 70, 10, 30);
  };

  GameScene.prototype.updateEnemies = function (dt) {
    var i, e;

    for (i = this.enemies.length - 1; i >= 0; i--) {
      e = this.enemies[i];
      if (e.alien) continue;
      e.flash = Math.max(0, e.flash - dt);
      e.y += e.speed * dt;

      if (e.type === 'dodger') {
        e.phase += dt * e.freq;
        e.x = e.baseX + Math.sin(e.phase) * e.amp;
      } else if (e.type === 'hexer') {
        e.phase += dt * 1.6;
      } else if (e.type === 'gunship') {
        e.phase += dt * 0.9;
        e.x = e.baseX + Math.sin(e.phase) * 12;
      }

      e.x = clamp(e.x, ROAD.x + 20, ROAD.right - 20);

      if (e.type === 'gunship') {
        e.fireCd -= dt;
        if (e.fireCd <= 0 && e.y > 0) {
          e.fireCd = this.campaign && this.levelDef
            ? Math.max(0.55, this.levelDef.fireCd)
            : Math.max(0.95, 2.1 - this.wave * 0.06);
          this.foeShoot(e.x, e.y + 18);
        }
      }

      if (e.y > this.H + 40) this.enemies.splice(i, 1);
    }

    if (this.updateAliens) this.updateAliens(dt);

    if (this.boss) this.updateBoss(dt);

    for (i = this.foeShots.length - 1; i >= 0; i--) {
      var b = this.foeShots[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.y > this.H + 20 || b.x < -20 || b.x > W + 20) {
        this.foeShots.splice(i, 1);
      }
    }
  };

  GameScene.prototype.foeShoot = function (x, y, vx, vy) {
    if (typeof vx === 'number') {
      this.foeShots.push({ x: x, y: y, vx: vx, vy: vy, r: 5 });
      return;
    }
    var dx = this.ship.x - x;
    var dy = this.ship.y - y;
    var d = Math.max(1, Math.hypot(dx, dy));
    var sp = 250;
    this.foeShots.push({ x: x, y: y, vx: (dx / d) * sp, vy: (dy / d) * sp, r: 5 });
    this.sparkBurst.explode(3, x, y + 8);
    this.audio.tick();
  };

  GameScene.prototype.updateBoss = function (dt) {
    var b = this.boss;
    b.t += dt;
    b.flash = Math.max(0, b.flash - dt);

    if (b.entering) {
      b.y += (170 - b.y) * Math.min(1, dt * 2.2);
      if (b.y > 162) b.entering = false;
      return;
    }

    b.x = W / 2 + Math.sin(b.t * 0.55) * (ROAD.w / 2 - 66);

    b.shotCd -= dt;
    if (b.shotCd <= 0) {
      b.shotCd = Math.max(0.95, 1.75 - this.wave * 0.03);
      var n = 3 + Math.floor(this.wave / 5);
      var base = Math.atan2(this.ship.y - b.y, this.ship.x - b.x);
      for (var k = 0; k < n; k++) {
        var ang = base + (k - (n - 1) / 2) * 0.17;
        var sp = 230;
        this.foeShoot(b.x, b.y + 26, Math.cos(ang) * sp, Math.sin(ang) * sp, true);
      }
    }

    b.sweepCd -= dt;
    if (b.sweepCd <= 0) {
      b.sweepCd = 3.2;
      this.spawnLaserSweep();
    }
  };

  GameScene.prototype.renderEnemies = function () {
    if (!this.gFoes) this.gFoes = this.add.graphics().setDepth(5);
    var g = this.gFoes;
    g.clear();
    if (this.mode === 'menu') return;

    for (var i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (e.alien) continue;
      var col = e.type === 'scout' ? COL.magenta :
        e.type === 'dodger' ? COL.orb : COL.laser;
      var flash = e.flash > 0;
      // Piece 39: enemies are webp sprites only (no code-drawn fallback).

      if (e.maxHp > 1) {
        var bw = e.r * 1.7;
        var bx = e.x - bw / 2;
        g.fillStyle(0x000000, 0.55);
        g.fillRect(bx, e.y - e.r - 9, bw, 3);
        g.fillStyle(e.hp > 1 ? COL.gold : COL.laser, 0.95);
        g.fillRect(bx, e.y - e.r - 9, bw * (e.hp / e.maxHp), 3);
      }
    }

    if (this.renderAliens) this.renderAliens(g);

    if (this.boss && this.boss.hp > 0) this.drawBoss(g, this.boss);

    for (var s = 0; s < this.foeShots.length; s++) {
      var b = this.foeShots[s];
      var bcol = b.col || COL.laser;
      var br = b.r || 5;
      g.fillStyle(bcol, 0.2);
      g.fillCircle(b.x, b.y, br * 2.4);
      g.fillStyle(bcol, 1);
      g.fillCircle(b.x, b.y, br);
      g.fillStyle(0xffffff, 0.95);
      g.fillCircle(b.x, b.y, br * 0.4);
    }
  };

  // Piece 39: bosses are webp sprites only (see laser-dodge-sprites.js).
  // The old code-drawn fallback is gone: a missing sheet leaves the boss unseen.
  GameScene.prototype.drawBoss = function () {};
  GameScene.prototype.drawV10Boss = function () {};

})(window.LDD);
