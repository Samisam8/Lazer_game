/* ============================================================================
 *  LASER DODGE & DASH — tower pictures for the galaxy map
 *  Ten webp towers live in assets/tower. The picture sits under the level
 *  nodes, with a glowing copy on top that breathes. If a picture is missing,
 *  the caller keeps the older code-drawn tower from laser-dodge-towers.js.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var GameScene = LDD.GameScene;
  var MONO = LDD.MONO;

  var MAP_H = 640;
  var BOTTOM = 572;
  var HEIGHT_RATIO = 0.55;

  // index 1..10, one picture for each galaxy
  var FILES = [
    '01-electromagnetic-rings',
    '02-crystal-prism',
    '03-orbital-elevator',
    '04-gravity-vortex',
    '05-solar-plasma',
    '06-circuit-matrix',
    '07-asteroid-chain',
    '08-wormhole-rings',
    '09-starlight-helix',
    '10-plasma-railgun'
  ];

  LDD.TOWER_FILES = FILES;

  LDD.towerTextureKey = function (tower) {
    var id = tower && tower.id ? tower.id : 1;
    return 'sp_tower_' + id;
  };

  /** Size of the picture on screen: 55% of the map height, bottom aligned. */
  LDD.towerArtBox = function () {
    var h = Math.round(MAP_H * HEIGHT_RATIO);
    var w = Math.round(h * (300 / 480));
    return { w: w, h: h, cx: W / 2, bottom: BOTTOM, top: BOTTOM - h, half: w / 2 };
  };

  var basePreload = GameScene.prototype.preload;
  GameScene.prototype.preload = function () {
    basePreload.call(this);
    for (var i = 0; i < FILES.length; i++) {
      this.load.image('sp_tower_' + (i + 1), LDD.asset('assets/tower/' + FILES[i] + '.webp'));
    }
  };

  function spark(scene, c, x, y, r, colour, alpha) {
    var o = scene.add.circle(x, y, r, colour, alpha);
    c.add(o);
    return o;
  }

  /**
   * Build the tower picture. Returns null when the sheet is not loaded, so the
   * code-drawn tower can stay as a fallback.
   */
  LDD.createTowerArt = function (scene, tower, acc, soft) {
    var key = LDD.towerTextureKey(tower);
    if (!scene.textures || !scene.textures.exists(key)) return null;

    var box = LDD.towerArtBox();
    var c = scene.add.container(0, 0);

    var base = scene.add.image(box.cx, box.bottom, key).setOrigin(0.5, 1);
    base.setDisplaySize(box.w, box.h);
    c.add(base);

    var glow = scene.add.image(box.cx, box.bottom, key).setOrigin(0.5, 1);
    glow.setDisplaySize(box.w, box.h);
    glow.setBlendMode(Phaser.BlendModes.ADD);
    glow.setTint(acc || 0x2ff3ff);
    glow.setAlpha(0.3);
    c.add(glow);

    // base scale, kept so the wobble multiplies the display size
    var sx = base.scaleX;
    var sy = base.scaleY;

    var sparks = [];
    var seed = (tower && tower.id ? tower.id : 1) * 7;
    for (var i = 0; i < 12; i++) {
      var f = ((seed + i * 37) % 100) / 100;
      var fx = ((seed * 13 + i * 53) % 100) / 100;
      var o = spark(scene, c,
        box.cx + (fx - 0.5) * box.w * 0.85,
        box.bottom - 10 - f * box.h * 0.75,
        1.2 + (i % 3) * 0.6,
        soft || 0xbdfbff, 0.5);
      sparks.push({ o: o, x: o.x, y0: o.y, sp: 0.10 + (i % 5) * 0.02, ph: f });
    }

    function update(t) {
      var s = t / 1000;
      var pulse = 0.5 + 0.5 * Math.sin((s * Math.PI * 2) / 1.8);
      glow.setAlpha(0.15 + 0.35 * pulse);
      var wob = 1 + 0.01 * pulse;
      base.setScale(sx * wob, sy * wob);
      glow.setScale(sx * wob, sy * wob);
      for (var k = 0; k < sparks.length; k++) {
        var sp = sparks[k];
        var p = (s * sp.sp + sp.ph) % 1;
        sp.o.y = sp.y0 - p * box.h * 0.55;
        sp.o.x = sp.x + Math.sin(s * 0.9 + sp.ph * 6) * 5;
        sp.o.setAlpha(0.1 + 0.45 * (1 - p));
      }
    }

    return {
      container: c,
      update: update,
      box: { w: box.w, h: box.h, half: box.half, top: box.top, bottom: box.bottom }
    };
  };
})(window.LDD);
