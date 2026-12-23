/* ============================================================================
 *  LASER DODGE & DASH — piece 35: GUARDIAN enemy
 *  A slow armored support unit. Every normal enemy inside its shield field
 *  (130 px) takes half damage and flashes a small blue shield. Kill the
 *  guardian and the field drops at once: the enemies it protected freeze for
 *  0.3 s, pop small ring bursts and show "SHIELD DOWN".
 *  Rules: levels 5+ (seeded roll per spawn), never on boss levels, never in
 *  Boss Rush / Weekly / Daily. Endless is allowed and keeps one guardian max.
 * ========================================================================== */
window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  var ROAD = LDD.ROAD;
  var clamp = LDD.clamp;
  var laneX = LDD.laneX;

  var CFG = {
    CHANCE: 0.22,      // seeded roll for one guardian on a spawn
    RANGE: 130,        // shield field radius (px)
    MULT: 0.5,         // damage multiplier for protected enemies
    STUN: 0.3,         // freeze time (s) when the shield breaks
    MIN_LEVEL: 5,      // first stage that can show a guardian
    HOLD_MIN: 132,     // guardian holds between these two lines
    HOLD_MAX: 172,
    FLASH_T: 0.24,     // shield hit flash / link line life (s)
    CYAN: 0x5fe0ff,
    CYAN_DEEP: 0x3fb8ff,
    CYAN_HI: 0xaef4ff,
    CYAN_ICE: 0x7fe8ff
  };

  var STATS = { gained: 0, spawns: 0, breaks: 0, halfHits: 0 };

  function calm() {
    return !!(LDD.reduceFlashOn && LDD.reduceFlashOn());
  }

  function guardianOf(sc) {
    var list = (sc && sc.enemies) || [];
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (e && e.type === 'guardian' && e.hp > 0) return e;
    }
    return null;
  }

  /** The living guardian that shields enemy `e`, or null. */
  function protectorOf(sc, e) {
    if (!e || e.type === 'guardian' || e.hp <= 0) return null;
    if (e.boss || e.dread) return null;
    var list = (sc && sc.enemies) || [];
    for (var i = 0; i < list.length; i++) {
      var g = list[i];
      if (!g || g === e || g.type !== 'guardian' || g.hp <= 0) continue;
      if (Math.hypot(g.x - e.x, g.y - e.y) <= CFG.RANGE) return g;
    }
    return null;
  }

  /** Campaign run that may show a guardian (not boss level, not weekly/daily/boss rush). */
  function campaignAllowed(sc) {
    if (!sc || !sc.campaign) return false;
    if (sc.weekly || sc.daily) return false;
    if (sc.bossRush && sc.bossRush.active) return false;
    if ((sc.levelNum || 0) < CFG.MIN_LEVEL) return false;
    if (sc.levelDef && sc.levelDef.boss) return false;
    return true;
  }

  /** Endless run (normal mode, weekly and daily are excluded). */
  function endlessAllowed(sc) {
    if (!sc || sc.campaign || sc.weekly || sc.daily) return false;
    if (sc.bossRush && sc.bossRush.active) return false;
    if (sc.boss) return false;
    if ((sc.wave || 0) < CFG.MIN_LEVEL) return false;
    return true;
  }

  function makeGuardian(sc, lane) {
    var g = sc.spawnAlien('guardian', lane);
    if (!g) return null;
    g.guardian = true;
    g.holdY = CFG.HOLD_MIN + sc.rand() * (CFG.HOLD_MAX - CFG.HOLD_MIN);
    g.speed = 38 + sc.rand() * 14;
    g.guardFlash = 0;
    g.stunT = 0;
    STATS.spawns++;
    return g;
  }

  /* ---------------------------------------------------------------- spawn --- */

  // Campaign stages: after the normal enemy is rolled, a seeded roll swaps it
  // for one guardian on the same lane. At most one guardian is alive.
  var baseLevelEnemy = GameScene.prototype.spawnLevelEnemy;
  GameScene.prototype.spawnLevelEnemy = function () {
    var e0 = baseLevelEnemy.apply(this, arguments);
    if (!e0 || !campaignAllowed(this)) return e0;
    if (guardianOf(this)) return e0;
    if (this.rand() >= CFG.CHANCE) return e0;
    if (this.crazy) {
      // crazy levels keep their fixed enemy pattern: the guardian joins as an
      // extra enemy on its own lane instead of replacing the rolled one
      var gx2 = makeGuardian(this, laneX(Math.floor(this.rand() * 4)));
      if (!gx2) return e0;
      var hpX = Math.max(2, Math.ceil((e0.maxHp || e0.hp || 1) * 2));
      gx2.hp = hpX;
      gx2.maxHp = hpX;
      STATS.gained++;
      return e0;
    }
    var g = makeGuardian(this, e0.baseX);
    if (!g) return e0;
    // HP is twice the enemy it replaced
    var hp = Math.max(2, Math.ceil((e0.maxHp || e0.hp || 1) * 2));
    g.hp = hp;
    g.maxHp = hp;
    g.baseX = clamp(e0.baseX, ROAD.x + 26, ROAD.right - 26);
    g.x = g.baseX;
    var i = this.enemies.indexOf(e0);
    if (i >= 0) this.enemies.splice(i, 1);
    STATS.gained++;
    return g;
  };

  // Endless: the wave picker may return the guardian (one at a time).
  var basePick = GameScene.prototype.pickEnemyType;
  GameScene.prototype.pickEnemyType = function () {
    var t = basePick.apply(this, arguments);
    if (!endlessAllowed(this)) return t;
    if (guardianOf(this)) return t;
    if (this.rand() >= CFG.CHANCE) return t;
    STATS.gained++;
    return 'guardian';
  };

  /* ------------------------------------------------------------- behaviour --- */

  var baseUpdateNew = GameScene.prototype.updateNewEnemy;
  GameScene.prototype.updateNewEnemy = function (dt, e, idx) {
    if (e.guardFlash > 0) e.guardFlash = Math.max(0, e.guardFlash - dt);

    if (e.type === 'guardian') {
      e.t += dt;
      e.flash = Math.max(0, e.flash - dt);
      if (e.holdY === undefined) e.holdY = CFG.HOLD_MIN + this.rand() * (CFG.HOLD_MAX - CFG.HOLD_MIN);
      e.phase += dt * 0.55;
      if (e.y < e.holdY) e.y += Math.min(e.speed || 44, (e.holdY - e.y) * 2.6) * dt;
      e.x = clamp(e.baseX + Math.sin(e.phase) * 14, ROAD.x + 26, ROAD.right - 26);
      // soft alert once it is on screen
      if (!e.announced && e.y > 24 && (this.mode === 'play' || this.mode === 'pause')) {
        e.announced = true;
        if (this.audio && this.audio.guardian) this.audio.guardian();
        this.showPopup(e.x, e.y - 30, 'GUARDIAN', CFG.CYAN);
      }
      return; // never fires, never chases the ship
    }

    // frozen by a breaking shield
    if (e.stunT > 0) {
      e.stunT = Math.max(0, e.stunT - dt);
      e.flash = Math.max(0, e.flash - dt);
      return;
    }
    return baseUpdateNew.call(this, dt, e, idx);
  };

  /* ---------------------------------------------------------------- damage --- */

  var baseHit = GameScene.prototype.hitEnemy;
  GameScene.prototype.hitEnemy = function (e, dmg) {
    var g = protectorOf(this, e);
    if (g) {
      dmg = (dmg || 1) * CFG.MULT;
      STATS.halfHits++;
      e.guardFlash = CFG.FLASH_T;
      e.guardFromX = g.x;
      e.guardFromY = g.y;
      if (!calm()) this.ringPulse(e.x, e.y, CFG.CYAN, 9, 1.7, 170);
    }
    return baseHit.call(this, e, dmg);
  };

  var baseKill = GameScene.prototype.onKill;
  GameScene.prototype.onKill = function (e) {
    var wasG = !!(e && e.type === 'guardian');
    var gx = e ? e.x : 0;
    var gy = e ? e.y : 0;
    baseKill.call(this, e);
    if (!wasG) return;
    STATS.breaks++;

    // the field is gone at once: every enemy that was in range freezes + pops
    var list = this.enemies || [];
    var shown = 0;
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      if (!f || f === e || f.type === 'guardian' || f.hp <= 0) continue;
      if (Math.hypot(f.x - gx, f.y - gy) > CFG.RANGE) continue;
      f.stunT = CFG.STUN;
      f.guardFlash = 0.3;
      f.guardFromX = gx;
      f.guardFromY = gy;
      if (shown < 5) {
        shown++;
        this.showPopup(f.x, f.y - 26, 'SHIELD DOWN', CFG.CYAN);
      }
      this.ringPulse(f.x, f.y, CFG.CYAN_ICE, 8, 2.2, 360);
    }
    this.ringPulse(gx, gy, CFG.CYAN, 20, 4.2, 460);
    this.ringPulse(gx, gy, 0xffffff, 12, 3.0, 360);
    this.boom.explode(18, gx, gy);
    if (this.audio && this.audio.shieldBreak) this.audio.shieldBreak();
    LDD.shake(this, 140, 0.004);
    if (!calm()) this.cameras.main.flash(110, 30, 90, 120);
    if (this._gdLab) this._gdLab.setVisible(false);
  };

  /* ---------------------------------------------------------------- render --- */

  GameScene.prototype.gdRender = function () {
    if (!this._gdFx) {
      this._gdFx = this.add.graphics().setDepth(7);
      this._gdLab = this.add.text(0, 0, 'GUARDIAN', {
        fontFamily: 'monospace, Arial, sans-serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#9fefff',
        stroke: '#04222e',
        strokeThickness: 3
      }).setOrigin(0.5).setDepth(25);
    }
    var fx = this._gdFx;
    var lab = this._gdLab;
    fx.clear();

    var g = guardianOf(this);
    if (!g || this.mode === 'menu' || this.mode === 'over' || this.mode === 'result') {
      lab.setVisible(false);
      return;
    }

    var now = this.now || 0;
    var quiet = calm();
    var pulse = quiet ? 0.5 : (0.5 + 0.5 * Math.sin(now / 260));
    var R = g.r * 1.72;

    // faint field edge (the real 130 px reach)
    fx.lineStyle(1, CFG.CYAN_DEEP, 0.08);
    fx.strokeCircle(g.x, g.y, CFG.RANGE);

    // moving shield rings around the guardian
    fx.lineStyle(2, CFG.CYAN_ICE, quiet ? 0.5 : 0.45 + 0.25 * pulse);
    fx.strokeCircle(g.x, g.y, R + (quiet ? 1.5 : 1.5 + 1.5 * pulse));
    if (!quiet) {
      var a0 = (now / 900) % 6.2831853;
      fx.lineStyle(2, CFG.CYAN_DEEP, 0.4);
      fx.beginPath();
      fx.arc(g.x, g.y, R + 6, a0, a0 + 1.85);
      fx.strokePath();
      fx.beginPath();
      fx.arc(g.x, g.y, R + 6, a0 + Math.PI, a0 + Math.PI + 1.85);
      fx.strokePath();
    }

    // blue link line to a protected enemy that was just hit, with a small shield ring
    var list = this.enemies || [];
    for (var i = 0; i < list.length; i++) {
      var f = list[i];
      if (!f || f === g || !(f.guardFlash > 0)) continue;
      var a = Math.min(1, f.guardFlash / CFG.FLASH_T);
      var lx = f.guardFromX === undefined ? g.x : f.guardFromX;
      var ly = f.guardFromY === undefined ? g.y : f.guardFromY;
      fx.lineStyle(1.5, 0x66e4ff, quiet ? 0.3 + 0.25 * a : 0.2 + 0.55 * a);
      fx.lineBetween(lx, ly, f.x, f.y);
      fx.lineStyle(1.5, CFG.CYAN_HI, (quiet ? 0.35 : 0.4) + 0.4 * a);
      fx.strokeCircle(f.x, f.y, f.r + 5);
    }

    lab.setPosition(g.x, g.y - g.r - 17).setVisible(true);
  };

  var baseRenderEnemies = GameScene.prototype.renderEnemies;
  GameScene.prototype.renderEnemies = function () {
    baseRenderEnemies.apply(this, arguments);
    this.gdRender();
  };

  /* ------------------------------------------------------------------- API --- */

  LDD.guardian = {
    CFG: CFG,
    RANGE: CFG.RANGE,
    CHANCE: CFG.CHANCE,
    MULT: CFG.MULT,
    STUN: CFG.STUN,
    MIN_LEVEL: CFG.MIN_LEVEL,
    stats: STATS,
    resetStats: function () {
      STATS.gained = 0; STATS.spawns = 0; STATS.breaks = 0; STATS.halfHits = 0;
      return STATS;
    },
    /** Balance hook: 1 = every eligible spawn becomes a guardian (at most one alive). */
    setChance: function (v) {
      var n = Number(v);
      if (!isFinite(n)) return CFG.CHANCE;
      CFG.CHANCE = Math.max(0, Math.min(1, n));
      return CFG.CHANCE;
    },
    /** Find the living guardian and the enemies it protects. */
    state: function (sc) {
      var g = guardianOf(sc);
      var list = (sc && sc.enemies) || [];
      var shielded = [];
      if (g) {
        for (var i = 0; i < list.length; i++) {
          var f = list[i];
          if (f && f !== g && f.type !== 'guardian' && f.hp > 0 && Math.hypot(f.x - g.x, f.y - g.y) <= CFG.RANGE) shielded.push(f);
        }
      }
      return { active: !!g, guardian: g, shielded: shielded, range: CFG.RANGE };
    },
    protectorOf: protectorOf,
    guardianOf: guardianOf,
    /** Force one guardian on the scene right now (test helper). */
    force: function (sc, x) {
      var g = makeGuardian(sc, typeof x === 'number' ? x : undefined);
      return g;
    }
  };
})(window.LDD);
