/* ============================================================================
 *  LASER DODGE & DASH — wingman drone
 *  Opens by itself once galaxy 2 is cleared (level 21 is open). It follows
 *  the ship with a soft lerp and shoots the nearest enemy every ~0.9 s.
 *  Three levels (laserdash.drone.v1), each with its own picture, damage and
 *  fire rate. Drone bullets have their own list and a small cap, so they
 *  never touch the player's shots or the LIGHT-mode draw caps.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  var W = LDD.W;
  var COL = LDD.COL;
  var CAP_LIGHT = 4;    // max drone bullets alive in LIGHT mode
  var CAP_NORMAL = 8;
  var MAX_LIFE = 1.5;

  function light() {
    try { return !!(LDD.perf && LDD.perf.active && LDD.perf.active()); } catch (e) { return false; }
  }

  function shotCap() { return light() ? CAP_LIGHT : CAP_NORMAL; }

  function sceneOf() {
    try {
      var g = window.__lddGame;
      var s = g && g.scene && g.scene.scenes && g.scene.scenes[0];
      return s || null;
    } catch (e) { return null; }
  }

  function fresh(sc) {
    sc._drone = {
      x: sc.ship ? sc.ship.x - 34 : W / 2,
      y: sc.ship ? sc.ship.y - 24 : 0,
      cd: 0.3, level: 0, tex: '', active: false, fired: 0, bob: 0
    };
    sc._droneShots = [];
    return sc._drone;
  }

  function state(sc) {
    var d = sc._drone;
    if (!d) return null;
    return d;
  }

  function nearestTarget(sc, d, range) {
    var list = sc.enemies || [];
    var best = null;
    var bd = range * range;
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (!e || e.y > sc.H + 20) continue;
      var dx = e.x - d.x;
      var dy = e.y - d.y;
      var q = dx * dx + dy * dy;
      if (q < bd) { bd = q; best = e; }
    }
    return best;
  }

  function hideArt(sc) {
    if (sc.droneArt) sc.droneArt.setVisible(false);
    if (sc.gDroneShots) sc.gDroneShots.clear();
  }

  GameScene.prototype.updateDrone = function (dt) {
    if (!this.ship) return;
    if (this.mode === 'pause') return;
    var lvl = LDD.droneLevel ? LDD.droneLevel() : 0;
    var d = state(this) || fresh(this);

    if (this.mode !== 'play' || lvl < 1 || this.levelDone) {
      d.active = false;
      this._droneShots.length = 0;
      hideArt(this);
      return;
    }

    var st = LDD.droneStats(lvl);
    d.active = true;
    d.level = lvl;
    d.bob += dt;

    // ---- follow the ship: behind and a little above, soft lerp ------------
    var road = LDD.ROAD || { x: 0, right: W };
    var tx = this.ship.x - 34;
    var ty = this.ship.y - 24;
    tx = Math.max(road.x + 16, Math.min(road.right - 16, tx));
    ty = Math.max(70, Math.min(this.H - 40, ty));
    var k = 1 - Math.exp(-dt * 7);
    d.x += (tx - d.x) * k;
    d.y += (ty - d.y) * k;

    // ---- auto fire at the nearest enemy ------------------------------------
    d.cd -= dt;
    if (d.cd <= 0 && this.introT <= 0) {
      var target = nearestTarget(this, d, st.range);
      if (target) {
        d.cd = st.cd;
        if (this._droneShots.length < shotCap()) {
          var ang = Math.atan2(target.y - d.y, target.x - d.x);
          this._droneShots.push({
            x: d.x, y: d.y - 6,
            vx: Math.cos(ang) * st.spd,
            vy: Math.sin(ang) * st.spd,
            dmg: st.dmg, life: MAX_LIFE
          });
          d.fired++;
          if (this.sparkBurst) this.sparkBurst.explode(1, d.x, d.y - 10);
        }
      } else {
        d.cd = 0.12;
      }
    }

    // ---- move drone bullets, hit enemies -----------------------------------
    var fdt = dt * (this.power && this.power.slow > 0 ? 0.55 : 1) * (this.hitSlowT > 0 ? 0.55 : 1);
    var shots = this._droneShots;
    for (var i = shots.length - 1; i >= 0; i--) {
      var s = shots[i];
      s.x += s.vx * fdt;
      s.y += s.vy * fdt;
      s.life -= fdt;
      if (s.life <= 0 || s.y < -24 || s.y > this.H + 24 || s.x < -24 || s.x > W + 24) {
        shots.splice(i, 1);
        continue;
      }
      if (LDD.crates && LDD.crates.droneShot(this, s)) {
        shots.splice(i, 1);
        continue;
      }
      var list = this.enemies || [];
      for (var j = list.length - 1; j >= 0; j--) {
        var e = list[j];
        if (Math.hypot(s.x - e.x, s.y - e.y) < e.r + 6) {
          if (e.shieldHp > 0) {
            e.shieldHp--;
            e.flash = 0.12;
            if (this.sparkBurst) this.sparkBurst.explode(2, e.x, e.y);
          } else {
            this.hitEnemy(e, s.dmg);
          }
          shots.splice(i, 1);
          break;
        }
      }
    }

    this.renderDrone(st);
  };

  GameScene.prototype.renderDrone = function (st) {
    var d = this._drone;
    if (!d || !d.active) { hideArt(this); return; }
    var bx = d.x;
    var by = d.y + Math.sin(d.bob * 3.1) * 2.2;
    var tex = st.tex;
    var hasArt = !!(tex && this.textures && this.textures.exists(tex));

    if (!this.gDroneShots) this.gDroneShots = this.add.graphics().setDepth(9);
    var g = this.gDroneShots;
    g.clear();

    if (hasArt) {
      if (!this.droneArt) this.droneArt = this.add.image(bx, by, tex).setDepth(7.5);
      if (this.droneArt.texture.key !== tex) this.droneArt.setTexture(tex);
      this.droneArt
        .setPosition(bx, by)
        .setDisplaySize(st.size, st.size)
        .setRotation(Math.sin(d.bob * 1.7) * 0.05)
        .setVisible(true)
        .setAlpha(light() ? 0.96 : 1);
    } else {
      if (this.droneArt) this.droneArt.setVisible(false);
      // drawn stand-in while the picture is still loading
      g.fillStyle(0x1a1c21, 1);
      g.fillCircle(bx, by, st.size * 0.46);
      g.lineStyle(3, 0xff9a1e, 0.95);
      g.strokeCircle(bx, by, st.size * 0.38);
      g.fillStyle(0xffe08a, 1);
      g.fillCircle(bx, by, st.size * 0.16);
    }

    var shots = this._droneShots || [];
    for (var i = 0; i < shots.length; i++) {
      var s = shots[i];
      g.fillStyle(0xff7b00, 0.28);
      g.fillCircle(s.x, s.y, 6.5);
      g.fillStyle(0xffc24a, 0.95);
      g.fillCircle(s.x, s.y, 3);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(s.x, s.y, 1.4);
    }
  };

  // a new run starts with a clean drone
  var baseStartLevel = GameScene.prototype.startLevel;
  if (baseStartLevel) {
    GameScene.prototype.startLevel = function () {
      var r = baseStartLevel.apply(this, arguments);
      fresh(this);
      hideArt(this);
      return r;
    };
  }
  var baseStartGame = GameScene.prototype.startGame;
  if (baseStartGame) {
    GameScene.prototype.startGame = function () {
      var r = baseStartGame.apply(this, arguments);
      fresh(this);
      hideArt(this);
      return r;
    };
  }

  var baseUpdate = GameScene.prototype.update;
  GameScene.prototype.update = function (time, delta) {
    baseUpdate.call(this, time, delta);
    var dt = Math.min(delta || 16.67, 50) / 1000;
    try { this.updateDrone(dt); } catch (e) { /* never block the game loop */ }
  };

  LDD.drone = {
    caps: { light: CAP_LIGHT, normal: CAP_NORMAL },
    shotCap: shotCap,
    state: function (sc) {
      var s = sc || sceneOf();
      if (!s) return null;
      var d = state(s) || {};
      var lvl = LDD.droneLevel ? LDD.droneLevel() : 0;
      var st = lvl >= 1 ? LDD.droneStats(lvl) : null;
      return {
        unlocked: LDD.droneUnlocked ? LDD.droneUnlocked() : false,
        level: lvl,
        active: !!d.active,
        visible: !!(s.droneArt && s.droneArt.visible),
        tex: (s.droneArt && s.droneArt.texture && s.droneArt.texture.key) || '',
        x: d.x,
        y: d.y,
        fired: d.fired || 0,
        shots: (s._droneShots || []).length,
        cap: shotCap(),
        dmg: st ? st.dmg : 0,
        cd: st ? st.cd : 0,
        size: st ? st.size : 0,
        hasArt: !!(s.textures && st && s.textures.exists(st.tex))
      };
    },
    clear: function (sc) {
      var s = sc || sceneOf();
      if (!s) return;
      fresh(s);
      hideArt(s);
    }
  };
})(window.LDD);
