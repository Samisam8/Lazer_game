/* ============================================================================
 *  LASER DODGE & DASH — galaxy difficulty
 *  One table drives the whole ramp. Galaxy 1 is the tutorial lane; galaxy 10
 *  is hard but still winnable with the ships that open there.
 *
 *    enemy HP   x1.00 (G1)  ->  x2.44 (G10)   clear step every galaxy
 *    enemy speed x1.00      ->  x1.18          a small nudge only
 *    density    x1.00       ->  x1.45          more foes, still <= 9 on screen
 *    boss HP    220 (G1)    ->  1800 (G10)     the last level of a galaxy
 *
 *  The boss of the last level in a galaxy is always the hardest level there.
 *  Later levels give an extra life, a longer warning and a little more time,
 *  so the bigger numbers do not turn into an unfair wall.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  /* index = galaxy - 1 */
  var HP = [1.00, 1.16, 1.32, 1.48, 1.64, 1.80, 1.96, 2.12, 2.28, 2.44];
  var SPEED = [1.00, 1.02, 1.04, 1.06, 1.08, 1.10, 1.12, 1.14, 1.16, 1.18];
  var DENSITY = [1.00, 1.05, 1.10, 1.15, 1.20, 1.25, 1.30, 1.35, 1.40, 1.45];
  var BOSS = [220, 380, 500, 640, 800, 980, 1160, 1360, 1580, 1800];
  var BOSS_SHOT = [1.00, 0.98, 0.96, 0.94, 0.92, 0.90, 0.88, 0.86, 0.84, 0.82];

  function idx(g) {
    return Math.max(0, Math.min(9, (g || 1) - 1));
  }

  LDD.galaxyTuning = function (g) {
    var i = idx(g);
    return {
      galaxy: i + 1,
      hp: HP[i],
      speed: SPEED[i],
      density: DENSITY[i],
      bossHp: BOSS[i],
      bossShot: BOSS_SHOT[i]
    };
  };

  /* ------------------------------------------------------- level table ---- */

  function tuneLevels() {
    var list = LDD.LEVELS || [];
    for (var i = 0; i < list.length; i++) {
      var d = list[i];
      if (!d) continue;
      var g = d.galaxy || 1;
      var t = LDD.galaxyTuning(g);

      // density: faster spawns and a slightly higher cap (never above 9)
      if (d.spawnEvery) d.spawnEvery = Math.max(0.5, d.spawnEvery / t.density);
      if (d.maxFoes) d.maxFoes = Math.min(9, Math.round(d.maxFoes * (1 + (t.density - 1) * 0.5)));
      if (d.fireCd) d.fireCd = Math.max(0.5, d.fireCd * (1 - 0.03 * (g - 1)));

      // help later on: more time, a longer laser warning and more lives
      if (g >= 5) {
        d.time = Math.round(d.time * 1.08);
        if (d.lives < 3) d.lives = 3;
      }
      if (g >= 7 && d.warn) d.warn = Math.round(d.warn * 1.12);
      if (g >= 8) d.lives = Math.max(d.lives, 4);

      // the last level of a galaxy carries the galaxy boss
      var r = LDD.galaxyRange ? LDD.galaxyRange(g) : null;
      if (r && d.n === r.to && d.boss) {
        d.boss = t.bossHp;
        if (d.bossShot) d.bossShot = Math.max(0.55, d.bossShot * t.bossShot);
        if (d.bossFan) d.bossFan = Math.min(6, d.bossFan);
        d.twist = 'GALAXY BOSS: ' + t.bossHp + ' HP';
      }
    }
  }
  tuneLevels();

  /* ------------------------------------------------------------- runtime -- */

  var baseLevelEnemy = GameScene.prototype.spawnLevelEnemy;
  GameScene.prototype.spawnLevelEnemy = function () {
    var e = baseLevelEnemy.call(this);
    if (!e || !this.levelDef) return e;
    var t = LDD.galaxyTuning(this.levelDef.galaxy || 1);
    e.speed = Math.min(300, (e.speed || 40) * t.speed);
    return e;
  };

  // every foe passes through spawnEnemy, so the HP step lands once
  var baseSpawn = GameScene.prototype.spawnEnemy;
  GameScene.prototype.spawnEnemy = function () {
    var e = baseSpawn.apply(this, arguments);
    if (e && this.campaign && this.levelDef) {
      var t = LDD.galaxyTuning(this.levelDef.galaxy || 1);
      var hp = Math.max(1, Math.ceil((e.hp || 1) * t.hp));
      e.hp = hp;
      e.maxHp = hp;
    }
    return e;
  };

  var baseBoss = GameScene.prototype.spawnCampaignBoss;
  GameScene.prototype.spawnCampaignBoss = function () {
    baseBoss.call(this);
    var b = this.boss;
    if (!b || !this.levelDef) return;
    var t = LDD.galaxyTuning(this.levelDef.galaxy || 1);
    b.hp = b.maxHp = Math.max(b.maxHp, t.bossHp);
    b.shotCd = Math.max(0.5, b.shotCd * t.bossShot);
  };

  // hard cap for player shots, so a late ship can never flood the screen
  var baseShoot = GameScene.prototype.tryShoot;
  if (baseShoot) {
    GameScene.prototype.tryShoot = function () {
      if (this.shots && this.shots.length > 26) return;
      return baseShoot.apply(this, arguments);
    };
  }
})(window.LDD);
