/* ============================================================================
 *  LASER DODGE & DASH — the ship on the Lightway map
 *  One small ship hovers on the road right above the current level node.
 *  It bobs up and down and glides smoothly along the road when the current
 *  level changes or the galaxy is switched. Load after the galaxy map.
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
    scene.mapShipPos = { x: 0, y: 0 };
    scene.mapShipTarget = { x: 0, y: 0 };
    return c;
  }

  function accentOf(scene) {
    var th = LDD.galaxyTheme ? LDD.galaxyTheme(scene.mapGalaxy) : null;
    return th ? th.accent : COL.cyan;
  }

  var basePaint = GameScene.prototype.paintLevels;
  GameScene.prototype.paintLevels = function () {
    basePaint.call(this);
    if (!this.mapShip && !this.mapScroll) return;
    var c = ensure(this);
    var node = this.mapPulseNode || null;
    if (!node) {
      // locked galaxy or no current node: hide the ship
      c.setVisible(false);
      this.mapShipActive = false;
      return;
    }
    var acc = accentOf(this);
    var tx, ty;
    if (LDD.lightwayX) {
      ty = node.y - node.r - 24;
      tx = LDD.lightwayX(ty, this.mapGalaxy);
    } else {
      tx = node.x;
      ty = node.y - node.r - 18;
    }
    this.mapShipTarget.x = tx;
    this.mapShipTarget.y = ty;
    this.mapShipY = ty;
    this.mapShipAnchorX = node.x;
    this.mapShipAnchorY = node.y;

    // snap on first show or when the galaxy changes; glide when the level changes
    var snap = !this.mapShipActive || this.mapShipGalaxy !== this.mapGalaxy;
    if (snap) {
      this.mapShipPos.x = tx;
      this.mapShipPos.y = ty;
      c.setPosition(tx, ty);
    }
    this.mapShipActive = true;
    this.mapShipGalaxy = this.mapGalaxy;
    c.setVisible(true);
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
      this.mapShipActive = false;
      return;
    }
    if (!c.visible || !this.mapShipTarget || !this.mapShipPos) return;
    // ease toward the target node along the road, then bob
    var dt = Math.max(1, Math.min(delta || 16, 50));
    var k = 1 - Math.pow(0.0008, dt / 1000);
    this.mapShipPos.x += (this.mapShipTarget.x - this.mapShipPos.x) * k;
    this.mapShipPos.y += (this.mapShipTarget.y - this.mapShipPos.y) * k;
    var bob = Math.sin((time / 3000) * Math.PI * 2) * 4;
    c.x = this.mapShipPos.x;
    c.y = this.mapShipPos.y + bob;
  };
})(window.LDD);
