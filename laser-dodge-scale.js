/* ============================================================================
 *  LASER DODGE & DASH — picture scale
 *  One factor (SCALE_BOOST) makes every enemy, boss and ship picture 30% bigger.
 *  The hit radius follows the picture, the wave gap grows with it, and the
 *  player ship keeps a margin so it never leaves the screen.
 *  Load this file last: it wraps the spawn and draw calls.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  var BOOST = 1.3;
  var SHIP_ART = Math.round(54 * BOOST);   // 70
  var BOSS_ART = Math.round(108 * BOOST);  // 140
  var TOP_GAP = 86;                        // clear gap between two new foes
  var EDGE = 38;                           // side margin of a big foe

  LDD.SCALE_BOOST = BOOST;
  LDD.SHIP_ART = SHIP_ART;
  LDD.BOSS_ART = BOSS_ART;

  /** Start a new foe above a close one, so bigger pictures never stack. */
  function startY(scene, e, top) {
    var y = top;
    for (var i = 0; i < scene.enemies.length; i++) {
      var o = scene.enemies[i];
      if (o === e || o.y > 60) continue;
      if (Math.abs(o.x - e.x) < 76) y = Math.min(y, o.y - TOP_GAP);
    }
    return Math.max(y, -260);
  }

  function grow(scene, e, top) {
    if (!e) return e;
    e.r *= BOOST;
    e.y = startY(scene, e, top);
    e.x = LDD.clamp(e.x, LDD.ROAD.x + EDGE, LDD.ROAD.right - EDGE);
    e.baseX = e.x;
    return e;
  }

  /* --------------------------------------------------------------- enemies --- */

  var baseEnemy = GameScene.prototype.spawnEnemy;
  GameScene.prototype.spawnEnemy = function (type) {
    var e = baseEnemy.apply(this, arguments);
    // aliens are grown by spawnAlien below
    if (e && !e.alien) grow(this, e, -34);
    return e;
  };

  var baseAlien = GameScene.prototype.spawnAlien;
  GameScene.prototype.spawnAlien = function (type) {
    var e = baseAlien.apply(this, arguments);
    if (e) grow(this, e, -42);
    return e;
  };

  /* ----------------------------------------------------------------- bosses --- */

  /** True when the boss has a webp picture, so its drawn size follows. */
  function bossHasArt(b) {
    var table = LDD.SPRITE_FILES && LDD.SPRITE_FILES.boss;
    if (!b) return false;
    // no key (endless wave) or the dread key: both use the dreadnought art
    if (!b.key || b.key === 'dread') return true;
    return !!(table && table[b.key]);
  }

  var baseBoss = GameScene.prototype.spawnBoss;
  GameScene.prototype.spawnBoss = function () {
    baseBoss.apply(this, arguments);
    if (this.boss && bossHasArt(this.boss)) this.boss.r *= BOOST;
    if (this.mini) this.mini.r *= BOOST;
  };

  var baseCampaignBoss = GameScene.prototype.spawnCampaignBoss;
  GameScene.prototype.spawnCampaignBoss = function () {
    baseCampaignBoss.apply(this, arguments);
    if (bossHasArt(this.boss)) this.boss.r *= BOOST;
  };

  var baseDrawBoss = GameScene.prototype.drawBoss;
  GameScene.prototype.drawBoss = function (g, b) {
    baseDrawBoss.call(this, g, b);
    if (this.bossArt && this.bossArt.visible) {
      this.bossArt.setDisplaySize(BOSS_ART, BOSS_ART);
    }
  };

  /* ----------------------------------------------------------------- player --- */

  var baseSync = GameScene.prototype.syncShipArt;
  GameScene.prototype.syncShipArt = function () {
    baseSync.call(this);
    var artOn = !!(this.shipArt && this.shipArt.visible);
    // the ship container carries the intro scale, so grow the parts instead
    var k = artOn ? 1 : BOOST;
    if (artOn) this.shipArt.setDisplaySize(SHIP_ART, SHIP_ART);
    if (this.shipBody) this.shipBody.setScale(k);
    if (this.shipFlame) this.shipFlame.setScale(k);
    if (this.shipShield) this.shipShield.setScale(k);
  };

  var basePlace = GameScene.prototype.placeShip;
  GameScene.prototype.placeShip = function () {
    basePlace.call(this);
    if (!this.ship) return;
    var m = SHIP_ART / 2 + 2;
    this.ship.x = LDD.clamp(this.ship.x, LDD.ROAD.x + m, LDD.ROAD.right - m);
    if (this.shipShield && this.shipArt) {
      this.shipShield.setScale(this.shipArt.visible ? 1 : BOOST);
    }
  };
})(window.LDD);
