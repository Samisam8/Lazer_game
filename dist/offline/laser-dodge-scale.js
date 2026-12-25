/* ============================================================================
 *  LASER DODGE & DASH — picture scale
 *  BOOST scales every enemy, boss and ship hit radius, as before.
 *  ART_GROW makes only the enemy PICTURE 18% bigger than its hit circle, so
 *  foes read bigger without getting harder to hit or harder to dodge.
 *  Pictures keep a gap from each other, from the road edges and from the top
 *  HUD strip, and the ship stays below that strip.
 *  Load this file last: it wraps the spawn and draw calls.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  var BOOST = 1.3;
  // Phones (narrower than 900 px) get 13% bigger ship and enemy pictures.
  // The hit circles do not change, so the game stays fair; the picture layer
  // keeps its own spacing (see keepApart / startY).
  var MOBILE = (typeof window !== 'undefined' && window.innerWidth && window.innerWidth < 900) ? 1.13 : 1;
  var SHIP_ART = Math.round(54 * BOOST * MOBILE);   // 70 desktop, 79 phone
  var BOSS_ART = Math.round(108 * BOOST);           // 140
  var ART_GROW = 1.18 * MOBILE;                     // enemy picture: +18% desktop, +33% phone
  var ART_K = 2.7 * ART_GROW;              // picture width = r * ART_K (was r * 2.7)
  var PAD = 4;                             // free space around a picture
  var TOP_SAFE = 144;                      // clear strip under the top bar + mission box
  var SHIP_TOP_PAD = 20;                   // ship stays this far under that strip
  var MIN_Y = -320;

  LDD.SCALE_BOOST = BOOST;
  LDD.SHIP_ART = SHIP_ART;
  LDD.BOSS_ART = BOSS_ART;
  LDD.ENEMY_ART_GROW = ART_GROW;
  LDD.MOBILE_ART = MOBILE;

  /** Half the width of a foe picture (the hit circle stays e.r). */
  function artR(e) {
    return (e.r * ART_K) / 2;
  }
  LDD.enemyArtR = artR;

  /** Start a new foe above a close one, so bigger pictures never stack. */
  function startY(scene, e, top) {
    var y = top;
    var re = artR(e);
    for (var i = 0; i < scene.enemies.length; i++) {
      var o = scene.enemies[i];
      if (o === e || o.y > 60) continue;
      var gap = re + artR(o) + PAD;
      if (Math.abs(o.x - e.x) < gap) y = Math.min(y, o.y - gap);
    }
    return Math.max(y, MIN_Y);
  }

  function grow(scene, e, top) {
    if (!e) return e;
    e.r *= BOOST;
    var r = artR(e);
    if (top === null || top === undefined) top = -(r + 6);
    e.y = startY(scene, e, top);
    e.x = LDD.clamp(e.x, LDD.ROAD.x + r + PAD, LDD.ROAD.right - r - PAD);
    e.baseX = e.x;
    return e;
  }

  /* --------------------------------------------------------------- enemies --- */

  var baseEnemy = GameScene.prototype.spawnEnemy;
  GameScene.prototype.spawnEnemy = function (type) {
    var e = baseEnemy.apply(this, arguments);
    // aliens are grown by spawnAlien below
    if (e && !e.alien) grow(this, e, null);
    return e;
  };

  var baseAlien = GameScene.prototype.spawnAlien;
  GameScene.prototype.spawnAlien = function (type) {
    var e = baseAlien.apply(this, arguments);
    if (e) grow(this, e, null);
    return e;
  };

  /** Keep every picture inside the road and clear of the other pictures. */
  function keepApart(scene) {
    var list = scene.enemies;
    if (!list || !list.length) return;
    var road = LDD.ROAD, i, j, e, o, r, gap, pass;
    for (i = 0; i < list.length; i++) {
      e = list[i];
      r = artR(e);
      e.x = LDD.clamp(e.x, road.x + r + PAD, road.right - r - PAD);
    }
    // the one that is behind waits until the one ahead has moved on
    for (pass = 0; pass < 2; pass++) {
      for (i = 0; i < list.length; i++) {
        e = list[i];
        if (e.y < MIN_Y || e.y > scene.H + 60) continue;
        for (j = i + 1; j < list.length; j++) {
          o = list[j];
          gap = artR(e) + artR(o) + PAD;
          if (Math.abs(e.x - o.x) >= gap) continue;
          if (e.y < o.y) {
            if (e.y > o.y - gap) e.y = o.y - gap;
          } else if (o.y > e.y - gap) {
            o.y = e.y - gap;
          }
        }
      }
    }
  }

  var baseUpdateEnemies = GameScene.prototype.updateEnemies;
  GameScene.prototype.updateEnemies = function (dt) {
    baseUpdateEnemies.call(this, dt);
    keepApart(this);
  };

  /* ------------------------------------------------------------ enemy art --- */

  /** Clip the enemy picture layer below the top HUD strip. */
  function hudMask(scene) {
    if (scene.artMask && scene.artMaskH === scene.H) return scene.artMask;
    if (scene.artMaskGfx) {
      if (scene.artLayer) scene.artLayer.clearMask();
      scene.artMask.destroy();
      scene.artMaskGfx.destroy();
      scene.artMask = null;
      scene.artMaskGfx = null;
    }
    var g = scene.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(0xffffff, 1);
    g.fillRect(0, TOP_SAFE, LDD.W, Math.max(0, scene.H - TOP_SAFE));
    scene.artMaskGfx = g;
    scene.artMask = g.createGeometryMask();
    scene.artMaskH = scene.H;
    return scene.artMask;
  }

  var baseSyncEnemy = GameScene.prototype.syncEnemyArt;
  GameScene.prototype.syncEnemyArt = function () {
    baseSyncEnemy.call(this);
    if (this.artLayer && (!this.artLayer.mask || this.artMaskH !== this.H)) {
      this.artLayer.setMask(hudMask(this));
    }
    var list = this.enemies || [];
    var art = this.enemyArt || [];
    for (var i = 0; i < list.length && i < art.length; i++) {
      var img = art[i];
      if (!img || !img.visible) continue;
      img.setScale(img.scaleX * ART_GROW, img.scaleY * ART_GROW);
    }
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

  var DREAD_BOOST = 1.3;

  function growBoss(b) {
    if (!bossHasArt(b)) return;
    b.r *= BOOST;
    // the DREADNOUGHT art is wider, so its hit circle grows with it
    if (!b.key || b.key === 'dread') b.r *= DREAD_BOOST;
  }

  var baseBoss = GameScene.prototype.spawnBoss;
  GameScene.prototype.spawnBoss = function () {
    baseBoss.apply(this, arguments);
    if (this.boss) growBoss(this.boss);
    if (this.mini) this.mini.r *= BOOST;
  };

  var baseCampaignBoss = GameScene.prototype.spawnCampaignBoss;
  GameScene.prototype.spawnCampaignBoss = function () {
    baseCampaignBoss.apply(this, arguments);
    growBoss(this.boss);
  };

  var baseDrawBoss = GameScene.prototype.drawBoss;
  GameScene.prototype.drawBoss = function (g, b) {
    baseDrawBoss.call(this, g, b);
    // DREADNOUGHT keeps its own larger size from sprites.js
    if (!b || !b.key || b.key === 'dread') return;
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

  /* the ship never flies into the masked HUD strip */
  var baseUpdatePlayer = GameScene.prototype.updatePlayer;
  GameScene.prototype.updatePlayer = function (dt) {
    baseUpdatePlayer.call(this, dt);
    if (!this.ship) return;
    var top = TOP_SAFE + SHIP_TOP_PAD;
    if (this.ship.y < top) {
      this.ship.y = top;
      if (this.vy < 0) this.vy = 0;
      if (this.drag && this.drag.active && this.drag.ty < top) this.drag.ty = top;
    }
  };
})(window.LDD);
