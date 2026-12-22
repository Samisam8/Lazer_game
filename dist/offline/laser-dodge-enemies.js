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
      var art = this.foeArtReady ? this.foeArtReady(e) : false;

      // a loaded sprite sheet replaces the code drawing completely
      if (!art) {
      g.fillStyle(col, 0.10);
      g.fillCircle(e.x, e.y, e.r * 2);

      if (e.type === 'scout') {
        g.fillStyle(0x14060f, 1);
        g.beginPath();
        g.moveTo(e.x, e.y + 15);
        g.lineTo(e.x - 14, e.y - 10);
        g.lineTo(e.x + 14, e.y - 10);
        g.closePath();
        g.fillPath();
        g.lineStyle(2, flash ? 0xffffff : col, 1);
        g.strokePath();
        g.fillStyle(flash ? 0xffffff : COL.laserSoft, 0.95);
        g.fillCircle(e.x, e.y + 3, 2.6);
      } else if (e.type === 'guard') {
        g.fillStyle(0x0a1018, 1);
        g.fillRect(e.x - 15, e.y - 15, 30, 30);
        g.lineStyle(2.4, flash ? 0xffffff : 0x9fc0d4, 1);
        g.strokeRect(e.x - 15, e.y - 15, 30, 30);
        g.lineStyle(1.2, flash ? 0xffffff : 0x5f8ba3, 0.8);
        g.strokeRect(e.x - 8, e.y - 8, 16, 16);
        g.fillStyle(flash ? 0xffffff : COL.ice, 0.9);
        g.fillCircle(e.x, e.y, 4);
      } else if (e.type === 'hexer') {
        g.fillStyle(0x14080a, 1);
        g.beginPath();
        for (var hx = 0; hx < 6; hx++) {
          var ang = Math.PI / 6 + hx * Math.PI / 3;
          var px = e.x + Math.cos(ang) * 15;
          var py = e.y + Math.sin(ang) * 15;
          if (hx === 0) g.moveTo(px, py); else g.lineTo(px, py);
        }
        g.closePath();
        g.fillPath();
        g.lineStyle(2, flash ? 0xffffff : COL.magenta, 1);
        g.strokePath();
        g.fillStyle(flash ? 0xffffff : COL.laser, 0.95);
        g.fillCircle(e.x, e.y, 4);
        g.lineStyle(1.6, 0xff1730, 0.35 + 0.35 * Math.sin((e.phase || 0) * 4));
        g.strokeCircle(e.x, e.y, 22);
      } else if (e.type === 'dodger') {
        g.fillStyle(0x07160b, 1);
        g.beginPath();
        g.moveTo(e.x, e.y + 13);
        g.lineTo(e.x - 14, e.y);
        g.lineTo(e.x, e.y - 13);
        g.lineTo(e.x + 14, e.y);
        g.closePath();
        g.fillPath();
        g.lineStyle(2, flash ? 0xffffff : col, 1);
        g.strokePath();
        g.fillStyle(flash ? 0xffffff : COL.ice, 0.9);
        g.fillCircle(e.x, e.y, 3.4);
      } else {
        g.fillStyle(0x190509, 1);
        g.fillCircle(e.x, e.y, 17);
        g.lineStyle(2.2, flash ? 0xffffff : col, 1);
        g.strokeCircle(e.x, e.y, 17);
        g.fillStyle(flash ? 0xffffff : COL.laserSoft, 0.95);
        g.fillRoundedRect(e.x - 11, e.y + 4, 4, 11, 1);
        g.fillRoundedRect(e.x + 7, e.y + 4, 4, 11, 1);
        g.fillStyle(COL.gold, 0.9);
        g.fillCircle(e.x, e.y, 5);
      }
      }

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

  GameScene.prototype.drawBoss = function (g, b) {
    var flash = b.flash > 0;
    var key = (b && b.key) ? b.key : 'dread';
    if (key !== 'dread') {
      this.drawV10Boss(g, b, flash);
      return;
    }
    var main = flash ? 0xffffff : COL.laser;
    var t = b.t;

    g.fillStyle(COL.laser, 0.10);
    g.fillCircle(b.x, b.y, 92);

    // wings
    g.fillStyle(0x1c0710, 1);
    g.beginPath();
    g.moveTo(b.x - 72, b.y - 12);
    g.lineTo(b.x - 40, b.y + 26);
    g.lineTo(b.x - 16, b.y + 18);
    g.lineTo(b.x - 16, b.y - 18);
    g.closePath();
    g.fillPath();
    g.beginPath();
    g.moveTo(b.x + 72, b.y - 12);
    g.lineTo(b.x + 40, b.y + 26);
    g.lineTo(b.x + 16, b.y + 18);
    g.lineTo(b.x + 16, b.y - 18);
    g.closePath();
    g.fillPath();
    g.lineStyle(2.5, main, 0.95);
    g.strokePath();

    // hull
    g.fillStyle(0x12040b, 1);
    g.beginPath();
    g.moveTo(b.x, b.y + 42);
    g.lineTo(b.x - 26, b.y + 6);
    g.lineTo(b.x - 18, b.y - 32);
    g.lineTo(b.x + 18, b.y - 32);
    g.lineTo(b.x + 26, b.y + 6);
    g.closePath();
    g.fillPath();
    g.lineStyle(3, main, 1);
    g.strokePath();

    // core
    var pulse = 0.6 + 0.4 * Math.sin(t * 5);
    g.fillStyle(COL.gold, 0.3 * pulse);
    g.fillCircle(b.x, b.y, 20);
    g.fillStyle(COL.gold, 0.95);
    g.fillCircle(b.x, b.y, 8);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(b.x, b.y, 3.5);

    // cannons
    g.fillStyle(main, 0.9);
    g.fillRoundedRect(b.x - 30, b.y + 18, 7, 20, 3);
    g.fillRoundedRect(b.x + 23, b.y + 18, 7, 20, 3);
    g.fillStyle(COL.laserSoft, 0.8);
    g.fillCircle(b.x - 26.5, b.y + 39, 4);
    g.fillCircle(b.x + 26.5, b.y + 39, 4);
  };

  GameScene.prototype.drawV10Boss = function (g, b, flash) {
    var main = flash ? 0xffffff : (b.color || 0xff2d55);
    var t = b.t;
    g.fillStyle(b.color || 0xff2d55, 0.08);
    g.fillCircle(b.x, b.y, 96);
    switch (b.key) {
      case 'ignis':
        g.fillStyle(0x1a0804, 1); g.fillCircle(b.x, b.y, 40);
        g.lineStyle(3, main, 1); g.strokeCircle(b.x, b.y, 40);
        for (var i = 0; i < 8; i++) {
          var a = t * 2 + i * Math.PI / 4;
          g.fillStyle(main, 0.9); g.fillTriangle(b.x + Math.cos(a) * 46, b.y + Math.sin(a) * 46, b.x + Math.cos(a + 0.3) * 30, b.y + Math.sin(a + 0.3) * 30, b.x + Math.cos(a - 0.3) * 30, b.y + Math.sin(a - 0.3) * 30);
        }
        g.fillStyle(0xffffff, 0.95); g.fillCircle(b.x, b.y, 8);
        break;
      case 'cryo':
        g.fillStyle(0x04131a, 1);
        for (var ci = 0; ci < 6; ci++) {
          var ca = ci * Math.PI / 3 + t * 0.6;
          if (ci === 0) g.beginPath();
        }
        g.fillCircle(b.x, b.y, 42);
        g.lineStyle(3, main, 1); g.strokeCircle(b.x, b.y, 42);
        for (var cj = 0; cj < 6; cj++) {
          var cb = cj * Math.PI / 3;
          g.lineStyle(2, main, 0.8); g.lineBetween(b.x + Math.cos(cb) * 18, b.y + Math.sin(cb) * 18, b.x + Math.cos(cb) * 40, b.y + Math.sin(cb) * 40);
        }
        g.fillStyle(main, 0.9); g.fillCircle(b.x, b.y, 10);
        break;
      case 'bio':
        g.fillStyle(0x0a1a06, 1); g.fillCircle(b.x, b.y, 44);
        g.lineStyle(3, main, 1); g.strokeCircle(b.x, b.y, 44);
        for (var bi = 0; bi < 5; bi++) {
          var ba = bi * Math.PI * 2 / 5 + t;
          g.fillStyle(main, 0.7); g.fillCircle(b.x + Math.cos(ba) * 52, b.y + Math.sin(ba) * 52, 9);
          g.lineStyle(1.5, main, 0.6); g.lineBetween(b.x + Math.cos(ba) * 40, b.y + Math.sin(ba) * 40, b.x + Math.cos(ba) * 52, b.y + Math.sin(ba) * 52);
        }
        g.fillStyle(0xffffff, 0.9); g.fillCircle(b.x, b.y, 12);
        break;
      case 'volt':
        g.fillStyle(0x1a1604, 1); g.fillRect(b.x - 40, b.y - 40, 80, 80);
        g.lineStyle(3, main, 1); g.strokeRect(b.x - 40, b.y - 40, 80, 80);
        for (var vi = 0; vi < 4; vi++) {
          var vx = b.x - 30 + vi * 20;
          g.lineStyle(2, main, 0.9); g.lineBetween(vx, b.y - 38, vx + (vi % 2 ? 8 : -8), b.y + 38);
        }
        g.fillStyle(main, 0.95); g.fillCircle(b.x, b.y, 9);
        break;
      case 'void':
        g.fillStyle(0x0a0414, 1); g.fillCircle(b.x, b.y, 46);
        g.lineStyle(3, main, 1); g.strokeCircle(b.x, b.y, 46);
        for (var ri = 0; ri < 3; ri++) {
          g.lineStyle(2, main, 0.6 - ri * 0.15); g.strokeCircle(b.x, b.y, 24 + ri * 12 + Math.sin(t * 3) * 4);
        }
        g.fillStyle(0xffffff, 0.9); g.fillCircle(b.x, b.y, 6);
        break;
      case 'medusa':
        g.fillStyle(0x1a0414, 1); g.fillCircle(b.x, b.y, 38);
        g.lineStyle(3, main, 1); g.strokeCircle(b.x, b.y, 38);
        for (var mi = 0; mi < 6; mi++) {
          var ma = mi * Math.PI / 3 + Math.sin(t + mi) * 0.2;
          g.lineStyle(2, main, 0.8); g.lineBetween(b.x + Math.cos(ma) * 34, b.y + Math.sin(ma) * 34, b.x + Math.cos(ma) * 60, b.y + Math.sin(ma) * 60);
          g.fillStyle(main, 0.9); g.fillCircle(b.x + Math.cos(ma) * 62, b.y + Math.sin(ma) * 62, 7);
        }
        g.fillStyle(0xffffff, 0.9); g.fillCircle(b.x, b.y, 8);
        break;
      case 'chrono':
        g.fillStyle(0x1a1404, 1); g.fillCircle(b.x, b.y, 42);
        g.lineStyle(3, main, 1); g.strokeCircle(b.x, b.y, 42);
        g.lineStyle(2, main, 0.9);
        g.lineBetween(b.x, b.y, b.x + Math.cos(t * 1.5) * 30, b.y + Math.sin(t * 1.5) * 30);
        g.lineBetween(b.x, b.y, b.x + Math.cos(t * 0.5) * 22, b.y + Math.sin(t * 0.5) * 22);
        g.fillStyle(main, 0.9); g.fillCircle(b.x, b.y, 6);
        break;
      case 'kraken':
        g.fillStyle(0x041a16, 1); g.fillCircle(b.x, b.y, 40);
        g.lineStyle(3, main, 1); g.strokeCircle(b.x, b.y, 40);
        for (var ki = 0; ki < 4; ki++) {
          var ka = Math.PI / 4 + ki * Math.PI / 2 + Math.sin(t + ki) * 0.3;
          g.lineStyle(3, main, 0.8); g.lineBetween(b.x + Math.cos(ka) * 36, b.y + Math.sin(ka) * 36, b.x + Math.cos(ka) * 70, b.y + Math.sin(ka) * 70);
        }
        g.fillStyle(0xffffff, 0.9); g.fillCircle(b.x, b.y, 8);
        break;
      case 'fortress':
        g.fillStyle(0x0a1016, 1); g.fillRect(b.x - 46, b.y - 40, 92, 80);
        g.lineStyle(3, main, 1); g.strokeRect(b.x - 46, b.y - 40, 92, 80);
        g.fillStyle(main, 0.3); g.fillRect(b.x - 38, b.y - 30, 76, 16);
        g.fillStyle(main, 0.9); g.fillRect(b.x - 20, b.y - 8, 40, 24);
        g.fillStyle(0xffffff, 0.9); g.fillCircle(b.x, b.y + 4, 6);
        break;
      case 'omega':
        g.fillStyle(0x140a1a, 1); g.fillCircle(b.x, b.y, 46);
        g.lineStyle(3, main, 1); g.strokeCircle(b.x, b.y, 46);
        // wings
        g.fillStyle(main, 0.25);
        g.beginPath(); g.moveTo(b.x - 46, b.y); g.lineTo(b.x - 80, b.y - 30); g.lineTo(b.x - 60, b.y + 20); g.closePath(); g.fillPath();
        g.beginPath(); g.moveTo(b.x + 46, b.y); g.lineTo(b.x + 80, b.y - 30); g.lineTo(b.x + 60, b.y + 20); g.closePath(); g.fillPath();
        for (var oi = 0; oi < 6; oi++) {
          var oa = oi * Math.PI / 3 + t * 1.2;
          g.fillStyle(main, 0.9); g.fillCircle(b.x + Math.cos(oa) * 30, b.y + Math.sin(oa) * 30, 6);
        }
        g.fillStyle(0xffffff, 1); g.fillCircle(b.x, b.y, 10);
        break;
      default:
        g.fillStyle(0x12040b, 1); g.fillCircle(b.x, b.y, 40);
        g.lineStyle(3, main, 1); g.strokeCircle(b.x, b.y, 40);
        g.fillStyle(0xffffff, 0.9); g.fillCircle(b.x, b.y, 8);
    }
  };
})(window.LDD);
