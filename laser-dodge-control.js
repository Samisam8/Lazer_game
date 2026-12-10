/* ============================================================================
 *  LASER DODGE & DASH — thumb controls
 *  Relative drag: the ship keeps the offset from where the drag began, so the
 *  thumb can sit anywhere and never covers the ship. A short movement crosses
 *  the road. "ON SHIP" restores the old follow-the-finger feel. Taps still fire.
 *  Saved in laserdash.drag.v1.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var ROAD = LDD.ROAD;
  var clamp = LDD.clamp;
  var GameScene = LDD.GameScene;

  var KEY = 'laserdash.drag.v1';
  var GAIN = 1.15;

  LDD.DRAG_KEY = KEY;
  LDD.DRAG_GAIN = GAIN;

  LDD.dragMode = function () {
    return LDD.safeGet(KEY, 'rel') === 'on' ? 'on' : 'rel';
  };

  LDD.setDragMode = function (m) {
    LDD.safeSet(KEY, m === 'on' ? 'on' : 'rel');
  };

  var baseCreate = GameScene.prototype.create;
  GameScene.prototype.create = function () {
    baseCreate.call(this);
    this.drag = {
      active: false, id: -1, sx: 0, sy: 0,
      x0: 0, y0: 0, tx: 0, ty: 0, moved: 0, t0: 0
    };
    this.dragMode = LDD.dragMode();
    this.helpOpen = false;
  };

  GameScene.prototype.isRelative = function () {
    return this.dragMode !== 'on';
  };

  /** Lowest allowed y for the ship: the lower third, above the thumb. */
  GameScene.prototype.shipTopY = function () {
    return Math.max(LDD.PLAY_TOP + 120, this.H * 0.46);
  };

  GameScene.prototype.shipLowY = function () {
    return this.H - 104;
  };

  GameScene.prototype.dragDown = function (p) {
    if (this.mode !== 'play' || this.introT > 0) return;
    var d = this.drag;
    if (!d) return;
    d.active = true;
    d.id = p.id;
    d.sx = p.x;
    d.sy = p.y;
    d.x0 = this.ship.x;
    d.y0 = this.ship.y;
    d.tx = this.ship.x;
    d.ty = this.ship.y;
    d.moved = 0;
    d.t0 = this.now || 0;
    this.pointer.active = true;
    this.pointer.x = p.x;
    this.pointer.y = p.y;
  };

  GameScene.prototype.dragMove = function (p) {
    var d = this.drag;
    if (!d || !d.active || p.id !== d.id) return;
    d.moved = Math.max(d.moved, Math.hypot(p.x - d.sx, p.y - d.sy));
    this.pointer.x = p.x;
    this.pointer.y = p.y;

    if (this.isRelative()) {
      d.tx = d.x0 + (p.x - d.sx) * GAIN;
      d.ty = d.y0 + (p.y - d.sy) * GAIN;
    } else {
      d.tx = p.x;
      d.ty = p.y - 46;
    }

    d.tx = clamp(d.tx, ROAD.x + 18, ROAD.right - 18);
    d.ty = clamp(d.ty, this.shipTopY(), this.shipLowY());
  };

  GameScene.prototype.dragUp = function (p) {
    var d = this.drag;
    if (!d || !d.active || p.id !== d.id) return;
    var tap = d.moved < 9 && (this.now - d.t0) < 280;
    d.active = false;
    d.id = -1;
    this.pointer.active = false;
    if (tap && this.mode === 'play' && !this.introT) {
      this.fireCd = 0;
      this.tryShoot(0.7, true);
    }
  };

  GameScene.prototype.cancelDrag = function () {
    if (!this.drag) return;
    this.drag.active = false;
    this.drag.id = -1;
    this.pointer.active = false;
  };

  LDD.GameScene = GameScene;
})(window.LDD);
