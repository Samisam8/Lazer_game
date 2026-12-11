/* ============================================================================
 *  LASER DODGE & DASH — offline Poki SDK stand-in
 *  This is the guarded SDK script for the build. It does no network work: it
 *  only defines window.PokiSDK when the real SDK is absent, so the galaxy gate
 *  always has a rewardedBreak to call and never throws. Drop the real Poki
 *  script tag above this one and the real SDK wins (this file checks first).
 * ========================================================================== */

(function () {
  'use strict';
  if (window.PokiSDK) return;

  window.PokiSDK = {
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
    // No-ops the rest of the page needs, so nothing ever throws.
    gameLoadingFinished: function () {},
    gameplayStart: function () {},
    gameplayStop: function () {},
    commercialBreak: function () { return Promise.resolve(); },
    init: function () { return Promise.resolve(); }
  };
})();
