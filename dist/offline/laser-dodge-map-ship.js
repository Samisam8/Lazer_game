/* ============================================================================
 *  LASER DODGE & DASH — the ship on the galaxy map
 *  One small ship hovers over the level that comes next, on every tower style.
 *  It bobs up and down, follows the node when the galaxy changes, scrolls with
 *  the map, and stays clear of the boss node. Load after the galaxy map.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  var W = LDD.W;
  var COL = LDD.COL;

  function drawShip(g, x, y, color) {
    g.fillStyle(color, 0.4);
    g.fillTriangle(x - 2.2, y + 5, x + 2.2, y + 5, x, y + 12);
    g.fillStyle(0xeafcff, 0.95);
    g.lineStyle(1.2, color, 0.95);
    g.beginPath();
    g.moveTo(x, y - 8);
    g.lineTo(x + 6.5, y + 5);
    g.lineTo(x, y + 2.4);
    g.lineTo(x - 6.5, y + 5);
    g.closePath();
    g.fillPath();
    g.strokePath();
  }

  function ensure(scene) {
    if (scene.mapShip) return scene.mapShip;
    var c = scene.add.container(0, 0).setVisible(false);
    var glow = scene.add.graphics();
    glow.fillStyle(COL.cyan, 0.16);
    glow.fillCircle(0, 2, 15);
    var g = scene.add.graphics();
    drawShip(g, 0, 0, COL.cyan);
    c.add([glow, g]);
    c.setScale(1.7);
    if (scene.mapScroll) scene.mapScroll.add(c);
    else if (scene.levelsLayer) scene.levelsLayer.add(c);
    scene.mapShip = c;
    scene.mapShipG = g;
    scene.mapShipGlow = glow;
    return c;
  }

  function accentOf(scene) {
    var th = LDD.galaxyTheme ? LDD.galaxyTheme(scene.mapGalaxy) : null;
    return th ? th.accent : COL.cyan;
  }

  var basePaint = GameScene.prototype.paintLevels;
  GameScene.prototype.paintLevels = function () {
    basePaint.call(this);
    var c = ensure(this);
    var nodes = this.towerNodes || [];
    var target = (LDD.levelsGot() || {}).unlocked || 1;
    var next = null;
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].n === target) next = nodes[i];
    }
    if (!next && nodes.length) next = nodes[0];
    if (!next || !this.levelsOpen) {
      c.setVisible(false);
      return;
    }
    var acc = accentOf(this);
    var sx = next.x;
    var sy = next.y - next.r - 18;
    // keep the ship clear of the boss node at the top
    if (sy < 108) {
      sy = next.y - 2;
      sx = next.x + (next.x < W / 2 ? 38 : -38);
    }
    this.mapShipY = sy;
    c.setPosition(sx, sy).setVisible(true);
    this.mapShipG.clear();
    drawShip(this.mapShipG, 0, 0, acc);
    this.mapShipGlow.clear();
    this.mapShipGlow.fillStyle(acc, 0.16);
    this.mapShipGlow.fillCircle(0, 2, 15);
  };

  var baseUpdate = GameScene.prototype.update;
  GameScene.prototype.update = function (time, delta) {
    baseUpdate.call(this, time, delta);
    var c = this.mapShip;
    if (!c) return;
    if (!this.levelsOpen) {
      if (c.visible) c.setVisible(false);
      return;
    }
    if (c.visible) {
      c.y = this.mapShipY + Math.sin((time / 3000) * Math.PI * 2) * 5;
    }
  };
})(window.LDD);
