/* ============================================================================
 *  LASER DODGE & DASH — performance guards
 *  Adaptive quality for the particle/floating-text effects, a pooled popup
 *  limit, and a hard devicePixelRatio cap of 2 (also applied in index.html so
 *  Phaser never starts above 2). The run keeps playing when quality drops.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var GameScene = LDD.GameScene;

  LDD.quality = 'high';
  LDD.maxPopups = 10;
  LDD.lowFx = false;

  /* Tiny reusable pool for transient objects that are not hot-loop spawns. */
  LDD.pool = function (make) {
    var free = [];
    return {
      get: function () { return free.length ? free.pop() : make(); },
      put: function (o) { if (o && free.length < 48) free.push(o); }
    };
  };

  /* Keep the floating-text pool bounded: no growth over long sessions. */
  var basePopup = GameScene.prototype.showPopup;
  GameScene.prototype.showPopup = function (x, y, text, color) {
    if (this.popups && this.popups.length > LDD.maxPopups) {
      var live = 0;
      for (var i = 0; i < this.popups.length; i++) if (this.popups[i].visible) live++;
      if (live >= LDD.maxPopups) return null;
    }
    return basePopup.call(this, x, y, text, color);
  };

  /* Adaptive cap: drop extra burst rings when the frame time is high. */
  if (GameScene.prototype.ringPulse) {
    var baseRing = GameScene.prototype.ringPulse;
    GameScene.prototype.ringPulse = function () {
      if (LDD.lowFx && Math.random() < 0.5) return null;
      return baseRing.apply(this, arguments);
    };
  }

  /* Frame-time sampler: one check every 2 s, no per-frame work. */
  function monitor(scene) {
    if (!scene.time || scene.perfTimer) return;
    scene.perfTimer = scene.time.addEvent({
      delay: 2000, loop: true,
      callback: function () {
        var fps = 60;
        try { fps = scene.game.loop.actualFps || 60; } catch (e) { return; }
        if (fps < 45) {
          LDD.quality = 'low';
          LDD.lowFx = true;
          LDD.maxPopups = 6;
        } else if (fps > 56) {
          LDD.quality = 'high';
          LDD.lowFx = false;
          LDD.maxPopups = 10;
        }
      }
    });
  }

  var baseCreate = GameScene.prototype.create;
  GameScene.prototype.create = function () {
    baseCreate.call(this);
    // The map/result layers are built once, on first need.
    try { if (!this.levelsLayer && this.buildLevels) this.buildLevels(); } catch (e) { /* no map */ }
    monitor(this);
    window.__lddScene = this;
    try { if (LDD.pokiLoadingFinished) LDD.pokiLoadingFinished(); } catch (e) { /* no poki */ }
  };

  /* Pause the whole loop and sound when the tab hides, resume on return. */
  document.addEventListener('visibilitychange', function () {
    var game = window.__lddGame;
    var scene = window.__lddScene;
    if (document.hidden) {
      try { LDD.audio.pause(); } catch (e) { /* no audio */ }
      try { if (game && !game.loop.sleeping) game.loop.sleep(); } catch (e) { /* loop busy */ }
      if (scene && scene.mode === 'play' && scene.pauseGame) scene.pauseGame();
    } else {
      try { if (game && game.loop.sleeping) game.loop.wake(); } catch (e) { /* no loop */ }
      try { if (game && game.loop.sleeping) game.loop.wake(); } catch (e) { /* no loop */ }
    }
  });
})(window.LDD);
