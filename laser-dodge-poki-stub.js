/* ============================================================================
 *  LASER DODGE & DASH — offline Poki SDK stand-in
 *  Guarded fallback for GitHub Pages and tests. It waits 3 s for the real SDK
 *  and defines window.PokiSDK only if that is missing or blocked, so the real
 *  SDK always wins when it loads. No network calls, no console errors.
 * ========================================================================== */

(function () {
  'use strict';

  function stub() {
    if (window.PokiSDK) return;
    window.PokiSDK = {
      __lddStub: true,
      rewardedBreak: function (hooks) {
        hooks = hooks || {};
        if (typeof hooks.adStarted === 'function') hooks.adStarted();
        return new Promise(function (resolve) {
          setTimeout(function () {
            if (typeof hooks.adFinished === 'function') hooks.adFinished();
            resolve(true);
          }, 5000);
        });
      },
      commercialBreak: function () {
        return new Promise(function (resolve) { setTimeout(resolve, 400); });
      },
      customEvent: function () { return Promise.resolve(); },
      gameLoadingFinished: function () {},
      gameplayStart: function () {},
      gameplayStop: function () {},
      init: function () { return Promise.resolve(); }
    };
  }

  setTimeout(stub, 3000);
})();
