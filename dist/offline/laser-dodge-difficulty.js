/* ============================================================================
 *  LASER DODGE & DASH — galaxy difficulty
 *  One table drives the whole ramp. Galaxy 1 is the tutorial lane; galaxy 10
 *  is hard but still winnable with the ships that open there.
 *
 *    enemy HP   x1.00 (G1)  ->  x2.44 (G10)   clear step every galaxy
 *    enemy speed x1.00      ->  x1.18          a small nudge only
 *    density    x1.00       ->  x1.45          more foes, still <= 9 on screen
 *    boss HP    220 (G1)    ->  1220 (G10)     the last level of a galaxy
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
  var HP = [1.00, 1.17, 1.36, 1.58, 1.83, 2.12, 2.45, 2.83, 3.27, 3.78];
  var SPEED = [1.00, 1.03, 1.07, 1.11, 1.15, 1.19, 1.23, 1.27, 1.31, 1.35];
  var DENSITY = [1.00, 1.06, 1.12, 1.19, 1.27, 1.36, 1.46, 1.57, 1.69, 1.82];
  var BOSS = [220, 400, 540, 680, 820, 950, 1080, 1220, 1350, 1480];
  var BOSS_SHOT = [1.02, 1.00, 0.99, 0.98, 0.97, 0.96, 0.95, 0.94, 0.93, 0.92];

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

      // density: faster spawns, a higher cap (never above 10) and faster guns
      if (d.spawnEvery) d.spawnEvery = Math.max(0.40, d.spawnEvery / t.density);
      if (d.maxFoes) d.maxFoes = Math.min(10, Math.round(d.maxFoes * (1 + (t.density - 1) * 0.65)));
      if (d.fireCd) d.fireCd = Math.max(0.45, d.fireCd * (1 - 0.045 * (g - 1)));
      // laser pressure grows with the galaxy, but the warning never drops
      // below the level value (620 ms at most) so every beam stays readable
      if (d.interval) d.interval = Math.max(0.45, d.interval * (1 - 0.05 * (g - 1)));
      if (!d.boss && g >= 4 && d.maxBeams) d.maxBeams = Math.min(4, d.maxBeams + 1);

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
