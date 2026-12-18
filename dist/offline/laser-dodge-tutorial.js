/* ============================================================================
 *  LASER DODGE & DASH — first-time drag tutorial (piece 15)
 *  The first time a player starts level 1, a simple animated hand finger shows
 *  the word DRAG (ar/fr/es/en) and moves along a short left-right path over the
 *  play field, with a drag dot at the start. The game never pauses.
 *  The first real drag (pointer moved after pointer down, or a real ship move)
 *  hides it at once and saves laserdash.tutorial.v1 = 1 so it never returns.
 *  If the player does not touch for 6 seconds it also hides and is saved, so
 *  the hint does not repeat. When the finger shows, the old first-fly text
 *  hint is suppressed so the two never overlap.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  var FONT = LDD.FONT || 'Orbitron, Arial, sans-serif';
  var KEY = 'laserdash.tutorial.v1';
  var SHOW_TIME = 6.0;
  var DRAG_PX = 10;
  var SHIP_PX = 16;
  var DEPTH = 62;

  var ORANGE = 0xffb347;
  var HOT = 0xff7b00;
  var DARK = 0x1a1206;
  var WORDS = { en: 'DRAG', ar: '\u0627\u0633\u062D\u0628', fr: 'GLISSE', es: 'DESLIZA' };

  function word() {
    var lang = LDD.lang ? LDD.lang() : 'en';
    return WORDS[lang] || WORDS.en;
  }

  function sceneOf() {
    var g = window.__lddGame;
    return g && g.scene && g.scene.scenes && g.scene.scenes[0];
  }

  function drawFinger(g, x, y) {
    // small fist / palm behind the finger, dark-orange dock style
    g.fillStyle(0x2a1a0a, 0.97);
    g.fillRoundedRect(x - 19, y + 2, 38, 34, 14);
    g.lineStyle(2.2, 0x120c06, 0.95);
    g.strokeRoundedRect(x - 19, y + 2, 38, 34, 14);
    // thumb
    g.fillStyle(0xff9a2e, 1);
    g.fillCircle(x - 19, y + 13, 7);
    g.lineStyle(2, 0x120c06, 0.9);
    g.strokeCircle(x - 19, y + 13, 7);
    // pointing finger
    g.fillStyle(ORANGE, 1);
    g.fillRoundedRect(x - 9, y - 36, 18, 52, 9);
    g.lineStyle(2.4, DARK, 1);
    g.strokeRoundedRect(x - 9, y - 36, 18, 52, 9);
    // light fingertip + highlight
    g.fillStyle(0xfff1d6, 0.96);
    g.fillCircle(x, y - 29, 5.5);
    g.lineStyle(2, 0xffe0a8, 0.78);
    g.lineBetween(x - 4, y - 18, x - 4, y + 6);
  }

  function draw(sc, st) {
    var ui = sc._tutorialUi;
    if (!ui) return;
    var W = LDD.W;
    var g = ui.g;
    var text = ui.text;
    var label = word();
    if (text.text !== label) {
      if (text._setText) text._setText(label); else text.setText(label);
    }
    var pulse = 0.5 + 0.5 * Math.sin(st.t * 5.2);

    // word pill
    var pw = Math.max(136, text.width + 62);
    var ph = 48;
    var tx = W / 2;
    var ty = st.titleY;
    g.clear();
    g.fillStyle(DARK, 0.9);
    g.fillRoundedRect(tx - pw / 2, ty - ph / 2, pw, ph, 14);
    g.lineStyle(2, ORANGE, 0.78 + 0.22 * pulse);
    g.strokeRoundedRect(tx - pw / 2, ty - ph / 2, pw, ph, 14);
    g.lineStyle(1, HOT, 0.35 + 0.25 * pulse);
    g.strokeRoundedRect(tx - pw / 2 + 4, ty - ph / 2 + 4, pw - 8, ph - 8, 10);

    // short left-right swipe track
    var x0 = st.cx - st.amp;
    var x1 = st.cx + st.amp;
    var ly = st.cy + 24;
    g.lineStyle(2, HOT, 0.28);
    g.lineBetween(x0, ly, x1, ly);
    for (var i = 0; i <= 6; i++) {
      var k = i / 6;
      var dx = x0 + (x1 - x0) * k;
      var fade = 0.22 + 0.3 * Math.abs(Math.sin(st.t * 3.2 + k * 5));
      g.fillStyle(ORANGE, fade);
      g.fillCircle(dx, ly, 2.4);
    }
    // end chevrons
    g.lineStyle(2.4, ORANGE, 0.6 + 0.3 * pulse);
    g.lineBetween(x0 - 12, ly - 6, x0 - 18, ly);
    g.lineBetween(x0 - 12, ly + 6, x0 - 18, ly);
    g.lineBetween(x1 + 12, ly - 6, x1 + 18, ly);
    g.lineBetween(x1 + 12, ly + 6, x1 + 18, ly);

    // drag dot (start point) with pulsing ring
    g.fillStyle(0x2a1a0a, 0.9);
    g.fillCircle(st.cx, ly, 7);
    g.lineStyle(2.2, ORANGE, 0.9);
    g.strokeCircle(st.cx, ly, 7);
    g.lineStyle(2, HOT, 0.35 + 0.3 * pulse);
    g.strokeCircle(st.cx, ly, 9 + 4 * pulse);
    g.fillStyle(0xfff1d6, 0.95);
    g.fillCircle(st.cx, ly, 3.2);

    // finger along a short sine path, with a small fading trail
    var phase = st.t * (Math.PI * 2 / 1.5);
    for (var q = 3; q >= 1; q--) {
      var tp = phase - q * 0.17;
      var trx = st.cx + st.amp * Math.sin(tp);
      var tryy = st.cy - 2 + Math.sin(tp * 2) * 2.5;
      g.fillStyle(ORANGE, 0.1 + 0.05 * (3 - q));
      g.fillCircle(trx, tryy + 8, 6);
    }
    var fx = st.cx + st.amp * Math.sin(phase);
    var fy = st.cy - 2 + Math.sin(phase * 2) * 2.5;
    st.finger.x = fx;
    st.finger.y = fy;
    drawFinger(g, fx, fy);

    // keep the label centered above the path
    text.setPosition(tx, ty);
  }

  function storeState(sc, active, reason) {
    sc._tutorialInfo = {
      active: active,
      reason: reason || null,
      t: sc._tutorialInfo ? sc._tutorialInfo.t : 0,
      saved: sc._tutorialInfo ? !!sc._tutorialInfo.saved : false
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
    var cy = Math.round(H * 0.47);
    var amp = 52;
    var titleY = cy - 118;
    var layer = sc.add.container(0, 0).setDepth(DEPTH);
    var g = sc.add.graphics();
    var text = sc.add.text(cx, titleY, word(), {
      fontFamily: FONT,
      fontSize: '26px',
      fontStyle: 'bold',
      color: '#ffe9b0',
      align: 'center',
      shadow: { offsetX: 0, offsetY: 0, color: '#ff7b00', blur: 16, fill: true }
    }).setOrigin(0.5);
    layer.add([g, text]);
    sc._tutorialLayer = layer;
    sc._tutorialUi = { g: g, text: text };
    var st = {
      active: true, t: 0, age: 0, duration: SHOW_TIME,
      cx: cx, cy: cy, amp: amp, titleY: titleY,
      shipX0: sc.ship ? sc.ship.x : cx,
      shipY0: sc.ship ? sc.ship.y : 0,
      dragMoved: 0,
      finger: { x: cx, y: cy }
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

    // no touch for 6 seconds: hide, do not block play, do not repeat
    if (st.t >= SHOW_TIME) { hide(sc, true, 'timeout'); return; }
    draw(sc, st);
  }

  /* --------------------------------------------------------------- wiring --- */

  var baseReset = GameScene.prototype.resetRun;
  GameScene.prototype.resetRun = function () {
    if (this._tutorialState) clear(this, false, 'reset');
    return baseReset.apply(this, arguments);
  };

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
    showTime: SHOW_TIME,
    dragPx: DRAG_PX,
    shipPx: SHIP_PX,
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
      var ui = sc._tutorialUi;
      var bounds = null;
      if (ui) {
        var tw = ui.text.width;
        var pw = Math.max(136, tw + 62);
        var left = Math.min(st.cx - st.amp - 24, st.cx - pw / 2);
        var right = Math.max(st.cx + st.amp + 24, st.cx + pw / 2);
        bounds = {
          left: Math.round(left), right: Math.round(right),
          top: Math.round(st.titleY - 24), bottom: Math.round(st.cy + 24 + 14)
        };
      }
      return {
        active: true, reason: null, saved: false,
        age: +st.age.toFixed(3), remaining: +(SHOW_TIME - st.age).toFixed(3),
        t: +st.t.toFixed(3), duration: SHOW_TIME,
        text: text, lang: LDD.lang ? LDD.lang() : 'en',
        cx: st.cx, cy: st.cy, amp: st.amp, titleY: st.titleY,
        finger: { x: +st.finger.x.toFixed(2), y: +st.finger.y.toFixed(2) },
        dragMoved: st.dragMoved,
        bounds: bounds,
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
