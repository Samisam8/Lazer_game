/* ============================================================================
 *  LASER DODGE & DASH — Poki SDK v2
 *  The real SDK is loaded in index.html from game-cdn.poki.com. This file
 *  makes one small adapter, LDD.ads, and puts ads in two places:
 *    · the galaxy gate (between galaxies)
 *    · unlocking a showroom ship
 *  Every ad goes gameplayStop -> commercialBreak -> gameplayStart.
 *  If the SDK is missing or fails, every call resolves at once and the game
 *  plays normally with no ads.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var sdk = window.PokiSDK || null;
  var initStarted = false;
  function sdkNow() {
    if (!sdk && window.PokiSDK) sdk = window.PokiSDK;
    return sdk;
  }
  var ready = false;
  var loadingDone = false;
  var busy = false;
  var rewardedOk = true;

  function call(name) {
    try {
      var s = sdkNow();
      if (s && typeof s[name] === 'function') return s[name]();
    } catch (e) { /* the game must never break on an SDK error */ }
    return null;
  }

  function init() {
    var s = sdkNow();
    if (!s || typeof s.init !== 'function' || initStarted) return;
    initStarted = true;
    var p = call('init');
    if (!p || typeof p.then !== 'function') return;
    p.then(function () {
      ready = true;
      LDD.ads.available = true;
      if (loadingDone) markLoadingDone();
    }, function () { ready = false; });
  }

  function markLoadingDone() {
    try { sdkNow().gameLoadingFinished(); } catch (e) {}
  }

  LDD.ads = {
    available: false,
    init: init,
    /** Tell Poki the loading screen is gone. */
    loadingFinished: function () {
      if (loadingDone) return;
      loadingDone = true;
      if (ready) markLoadingDone();
    },
    /** Wrap active gameplay. */
    start: function () { if (ready) call('gameplayStart'); },
    stop: function () { if (ready) call('gameplayStop'); },
    /**
     * One interstitial. Always resolves, never rejects, never blocks the game.
     * Resolves true when an ad played, false when it was skipped or missing.
     */
    interstitial: function () {
      if (!ready || busy) return Promise.resolve(false);
      busy = true;
      call('gameplayStop');
      var done = function (played) {
        busy = false;
        call('gameplayStart');
        return played;
      };
      var ad;
      try {
        ad = sdkNow().commercialBreak();
      } catch (e) {
        return Promise.resolve(done(false));
      }
      if (!ad || typeof ad.then !== 'function') return Promise.resolve(done(false));
      var timeout = new Promise(function (resolve) { setTimeout(resolve, 20000); });
      return Promise.race([ad.then(function () { return true; }, function () { return false; }), timeout])
        .then(function (played) { return done(!!played); });
    },
    /** True while a rewarded ad is on screen. */
    adPlaying: false,
    /** True when the SDK is ready and rewardedBreak can be offered. */
    rewardedAvailable: function () {
      var s = sdkNow();
      return !!(ready && rewardedOk && s && typeof s.rewardedBreak === 'function');
    },
    /**
     * One rewarded ad. Resolves true only when the ad finished, false when it
     * was dismissed, skipped or missing. Never rejects. Music and sounds are
     * held while the ad plays and come back when it ends.
     */
    rewarded: function () {
      var s = sdkNow();
      if (!ready || busy || !s || typeof s.rewardedBreak !== 'function') return Promise.resolve(false);
      busy = true;
      LDD.ads.adPlaying = true;
      call('gameplayStop');
      var a = LDD.audio;
      if (a) {
        if (a.musicStop) a.musicStop();
        if (a.suspend) a.suspend();
      }
      var done = function (ok) {
        busy = false;
        LDD.ads.adPlaying = false;
        if (a && a.resume) a.resume();
        call('gameplayStart');
        return ok;
      };
      var ad;
      try {
        ad = sdkNow().rewardedBreak();
      } catch (e) {
        rewardedOk = false;
        return Promise.resolve(done(false));
      }
      if (!ad || typeof ad.then !== 'function') {
        rewardedOk = false;
        return Promise.resolve(done(false));
      }
      return ad.then(function (ok) { return done(ok === true); }, function () {
        rewardedOk = false;
        return done(false);
      });
    }
  };

  init();
  // The SDK script is async now, so it can arrive after this file. Retry for a while.
  if (!sdkNow()) {
    var sdkTries = 0;
    var sdkTimer = setInterval(function () {
      sdkTries++;
      if (sdkNow()) { clearInterval(sdkTimer); init(); }
      else if (sdkTries >= 40) clearInterval(sdkTimer);
    }, 250);
  }

  // The boot overlay fades at about this time; Poki wants the callback after it.
  if (document.readyState === 'complete') {
    setTimeout(LDD.ads.loadingFinished, 1500);
  } else {
    window.addEventListener('load', function () {
      setTimeout(LDD.ads.loadingFinished, 1500);
    });
  }

  /* ------------------------------------------------------- gameplay hooks -- */

  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  var baseStart = GameScene.prototype.startLevel;
  if (baseStart) {
    GameScene.prototype.startLevel = function () {
      var out = baseStart.apply(this, arguments);
      LDD.ads.start();
      return out;
    };
  }

  var baseWin = GameScene.prototype.campaignWin;
  if (baseWin) {
    GameScene.prototype.campaignWin = function () {
      LDD.ads.stop();
      return baseWin.apply(this, arguments);
    };
  }
  var baseFail = GameScene.prototype.campaignFail;
  if (baseFail) {
    GameScene.prototype.campaignFail = function () {
      LDD.ads.stop();
      return baseFail.apply(this, arguments);
    };
  }

  /* ------------------------------------------------------- galaxy gate ---- */

  var baseGateAd = GameScene.prototype.startGateAd;
  if (baseGateAd) {
    GameScene.prototype.startGateAd = function () {
      var self = this;
      var g = this.gateGalaxy;
      if (LDD.gateInfo(g).ad) {
        this.gateAdReady = true;
        this.paintGateBtn();
        return;
      }
      this.gateAdReady = false;
      this.gateAdOver = false;
      if (this.gateTimer) { this.gateTimer.remove(); this.gateTimer = null; }
      if (this.gateCount) this.gateCount.setText('...');
      if (this.gateBtn) this.gateBtn.label = 'GO ON';
      LDD.ads.stop();
      LDD.ads.interstitial().then(function () {
        self.gateAdOver = true;
        self.gateAdReady = true;
        if (self.gateCount) self.gateCount.setText('READY');
        self.paintGateBtn();
      });
    };
  }

  /* --------------------------------------------------------- showroom ----- */

  var basePaintShowroom = GameScene.prototype.paintShowroom;
  if (basePaintShowroom) {
    GameScene.prototype.paintShowroom = function () {
      if (!this.showroomCards) return;
      basePaintShowroom.call(this);
      var u = (LDD.levelsGot().unlocked || 1);
      for (var i = 0; i < this.showroomCards.length; i++) {
        var c = this.showroomCards[i];
        if (LDD.skinOwned(c.skin.id) || LDD.profile.equipped === c.skin.id) continue;
        if (u < (c.skin.unlockLevel || 1)) continue;
        c.state.setText('UNLOCK SHIP').setColor('#ffb800');
      }
    };
  }

  var basePickShowroom = GameScene.prototype.pickShowroom;
  if (basePickShowroom) {
    GameScene.prototype.pickShowroom = function (id) {
      var self = this;
      var sk = LDD.getSkin(id);
      if (!sk || this.adPending) return;
      var reached = (LDD.levelsGot().unlocked || 1) >= (sk.unlockLevel || 1);
      var owned = LDD.skinOwned(id);
      var equipped = LDD.profile.equipped === id;
      if (owned || equipped || !reached) {
        return basePickShowroom.call(this, id);
      }
      this.adPending = true;
      this.audio.ui();
      LDD.ads.stop();
      LDD.ads.interstitial().then(function () {
        self.adPending = false;
        if (!LDD.skinOwned(id)) LDD.unlockSkin(id);
        LDD.equipSkin(id);
        self.applySkin();
        self.audio.coin();
        self.paintShowroom();
        self.showPopup(LDD.W / 2, 520 + self.uiOff, sk.name + ' UNLOCKED', sk.body);
      });
    };
  }
})(window.LDD);
