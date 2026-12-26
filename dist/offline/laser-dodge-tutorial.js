/* ============================================================================
 *  LASER DODGE & DASH — first-time move hint (mission 6)
 *  The first time a player starts level 1, ONE small pill shows at the bottom
 *  edge of the screen (under the ship, between the corner buttons) with a
 *  tiny hand icon and "DRAG TO MOVE" (ar/fr/es/en). It never covers the play
 *  field and never pauses the game.
 *  It hides when:
 *    - the player moves (real drag >= 10 px, or the ship moves >= 16 px):
 *      hidden at once and saved (laserdash.tutorial.v1 = 1) so it never returns
 *    - the player taps once (down + up without moving): skipped for this run,
 *      not saved, so the hint comes back next run until the player really moves
 *    - 8 seconds pass without input: hidden and saved, so it does not repeat
 *  When this hint shows, the old first-fly text hint is suppressed.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  var MONO = LDD.MONO || 'Courier New, monospace';
  var KEY = 'laserdash.tutorial.v1';
  var TEXT = 'DRAG TO MOVE';
  var SHOW_TIME = 8.0;
  var DRAG_PX = 10;
  var SHIP_PX = 16;
  var DEPTH = 62;
  var BOTTOM_GAP = 42;

  var ORANGE = 0xffb347;
  var HOT = 0xff7b00;
  var DARK = 0x1a1206;

  function label() {
    return LDD.t ? LDD.t(TEXT) : TEXT;
  }

  function sceneOf() {
    var g = window.__lddGame;
    return g && g.scene && g.scene.scenes && g.scene.scenes[0];
  }

  // tiny hand + finger icon (about 22 px wide) inside the pill
  function drawMiniHand(g, x, y, pulse) {
    g.fillStyle(0xff9a2e, 0.95);
    g.fillRoundedRect(x - 4, y - 11, 8, 15, 4);
    g.fillStyle(0xfff1d6, 0.95);
    g.fillCircle(x, y - 8, 2.6);
    g.fillStyle(ORANGE, 1);
    g.fillRoundedRect(x - 8, y + 1, 16, 10, 4);
    // tiny left/right motion ticks: "swipe"
    var a = 0.35 + 0.45 * pulse;
    g.lineStyle(1.6, ORANGE, a);
    g.lineBetween(x - 15, y - 3, x - 18, y);
    g.lineBetween(x - 15, y + 3, x - 18, y);
    g.lineBetween(x + 15, y - 3, x + 18, y);
    g.lineBetween(x + 15, y + 3, x + 18, y);
  }

  function pillSize(sc) {
    var ui = sc._tutorialUi;
    var tw = ui && ui.text ? ui.text.width : 90;
    return { w: Math.max(140, Math.round(46 + tw + 20)), h: 34 };
  }

  function draw(sc, st) {
    var ui = sc._tutorialUi;
    if (!ui) return;
    var W = LDD.W;
    var g = ui.g;
    var text = ui.text;
    var word = label();
    if (text._en !== word) {
      if (text._setText) text._setText(word); else text.setText(word);
    }
    var pulse = 0.5 + 0.5 * Math.sin(st.t * 5.2);
    var sz = pillSize(sc);
    var pw = sz.w, ph = sz.h;
    var tx = st.cx;
    var ty = st.pillY;
    g.clear();
    g.fillStyle(DARK, 0.86);
    g.fillRoundedRect(tx - pw / 2, ty - ph / 2, pw, ph, 17);
    g.lineStyle(1.6, ORANGE, 0.55 + 0.35 * pulse);
    g.strokeRoundedRect(tx - pw / 2, ty - ph / 2, pw, ph, 17);
    drawMiniHand(g, tx - pw / 2 + 22, ty + 2, pulse);

    // keep the label right of the icon
    text.setPosition(tx - pw / 2 + 46, ty);
  }

  function boundsOf(sc, st) {
    var sz = pillSize(sc);
    return {
      left: Math.round(st.cx - sz.w / 2), right: Math.round(st.cx + sz.w / 2),
      top: Math.round(st.pillY - sz.h / 2), bottom: Math.round(st.pillY + sz.h / 2)
    };
  }

  function clear(sc, save, reason) {
    var st = sc._tutorialInfo;
    if (sc._tutorialLayer) {
      if (sc.tweens) sc.tweens.killTweensOf(sc._tutorialLayer);
      sc._tutorialLayer.destroy(true);
      sc._tutorialLayer = null;
    }
    sc._tutorialUi = null;
    sc._tutorialState = null;
    if (save) LDD.safeSet(KEY, '1');
    var info = st || { active: false, reason: null, t: 0, saved: false };
    info.active = false;
    info.reason = reason || info.reason;
    if (save) info.saved = true;
    sc._tutorialInfo = info;
  }

  function hide(sc, save, reason) {
    if (!sc._tutorialState || !sc._tutorialState.active) return;
    clear(sc, save, reason);
  }

  function showIfNeeded(sc) {
    if (!sc || sc.mode !== 'play' || !sc.campaign || sc.levelNum !== 1) return false;
    if (LDD.safeGet(KEY, '0') === '1') return false;
    if (sc._tutorialLayer) clear(sc, false, 'replace');
    var W = LDD.W;
    var H = sc.H || 844;
    var cx = W / 2;
    var pillY = H - BOTTOM_GAP;
    var layer = sc.add.container(0, 0).setDepth(DEPTH);
    var g = sc.add.graphics();
    var text = sc.add.text(cx, pillY, label(), {
      fontFamily: MONO,
      fontSize: '11px',
      fontStyle: 'bold',
      color: '#ffe9b0'
    }).setOrigin(0, 0.5);
    layer.add([g, text]);
    sc._tutorialLayer = layer;
    sc._tutorialUi = { g: g, text: text };
    var st = {
      active: true, t: 0, age: 0, duration: SHOW_TIME,
      cx: cx, cy: pillY, pillY: pillY, titleY: pillY, amp: 0,
      shipX0: sc.ship ? sc.ship.x : cx,
      shipY0: sc.ship ? sc.ship.y : 0,
      dragMoved: 0,
      finger: { x: cx - 40, y: pillY }
    };
    sc._tutorialState = st;
    sc._tutorialInfo = { active: true, reason: null, t: 0, saved: false };
    draw(sc, st);
    return true;
  }

  function tick(sc, dt) {
    var st = sc._tutorialState;
    if (!st || !st.active) return;
    if (sc.mode !== 'play') {
      if (sc.mode !== 'pause') hide(sc, false, 'mode');
      return;
    }
    st.t += dt;
    st.age = st.t;
    sc._tutorialInfo.t = +st.t.toFixed(3);

    // real drag: pointer moved after pointer down
    var moved = sc.drag ? (sc.drag.moved || 0) : 0;
    if (moved > st.dragMoved) st.dragMoved = moved;
    if (st.dragMoved >= DRAG_PX) { hide(sc, true, 'drag'); return; }

    // real ship movement (keyboard or any other control path)
    if (sc.ship) {
      var sm = Math.hypot(sc.ship.x - st.shipX0, sc.ship.y - st.shipY0);
      if (sm >= SHIP_PX) { hide(sc, true, 'drag'); return; }
    }

    // no touch for 8 seconds: hide, do not block play, do not repeat
    if (st.t >= SHOW_TIME) { hide(sc, true, 'timeout'); return; }
    draw(sc, st);
  }

  /* --------------------------------------------------------------- wiring --- */

  var baseReset = GameScene.prototype.resetRun;
  GameScene.prototype.resetRun = function () {
    if (this._tutorialState) clear(this, false, 'reset');
    return baseReset.apply(this, arguments);
  };

  // one tap (down + up without a real drag) skips the hint for this run.
  // It is not saved, so the hint comes back next run until the player moves.
  if (GameScene.prototype.dragUp) {
    var baseDragUp = GameScene.prototype.dragUp;
    GameScene.prototype.dragUp = function (p) {
      var st = this._tutorialState;
      if (st && st.active && this.mode === 'play') {
        var moved = Math.max(st.dragMoved || 0, this.drag ? (this.drag.moved || 0) : 0);
        if (moved < DRAG_PX) hide(this, false, 'tap');
      }
      return baseDragUp.apply(this, arguments);
    };
  }

  var baseUpdate = GameScene.prototype.update;
  GameScene.prototype.update = function (time, delta) {
    var out = baseUpdate.apply(this, arguments);
    var dt = Math.min(delta || 0, 50) / 1000;
    tick(this, dt);
    return out;
  };

  /* ------------------------------------------------------------------ api --- */

  LDD.tutorial = {
    key: KEY,
    text: TEXT,
    showTime: SHOW_TIME,
    dragPx: DRAG_PX,
    shipPx: SHIP_PX,
    bottomGap: BOTTOM_GAP,
    showIfNeeded: showIfNeeded,
    hide: function (save) {
      var sc = sceneOf();
      if (sc) hide(sc, save !== false, 'manual');
    },
    state: function () {
      var sc = sceneOf();
      var st = sc && sc._tutorialState;
      var info = (sc && sc._tutorialInfo) || null;
      if (!st || !st.active) {
        return {
          active: false,
          reason: info ? info.reason : null,
          saved: info ? !!info.saved : (LDD.safeGet(KEY, '0') === '1'),
          age: info ? info.t : 0,
          key: LDD.safeGet(KEY, '0'),
          oldHintVisible: false
        };
      }
      var text = sc._tutorialUi ? sc._tutorialUi.text.text : '';
      var b = boundsOf(sc, st);
      return {
        active: true, reason: null, saved: false,
        age: +st.age.toFixed(3), remaining: +(SHOW_TIME - st.age).toFixed(3),
        t: +st.t.toFixed(3), duration: SHOW_TIME,
        text: text, lang: LDD.lang ? LDD.lang() : 'en',
        cx: st.cx, cy: st.cy, amp: 0, titleY: st.titleY,
        pillY: st.pillY,
        pill: { x: st.cx, y: st.pillY, w: b.right - b.left, h: b.bottom - b.top },
        finger: { x: st.cx - ((b.right - b.left) / 2) + 22, y: st.pillY + 2 },
        dragMoved: st.dragMoved,
        bounds: b,
        tapSkippable: true,
        depth: DEPTH,
        layer: !!sc._tutorialLayer,
        oldHintVisible: !!(sc._firstHint && sc._firstHint.visible),
        introT: +(sc.introT || 0),
        key: LDD.safeGet(KEY, '0'),
        screenW: LDD.W, screenH: sc.H || 844
      };
    }
  };
})(window.LDD);
