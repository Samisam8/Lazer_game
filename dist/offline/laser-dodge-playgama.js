/* ============================================================================
 *  LASER DODGE & DASH — Playgama Bridge adapter
 *  The Bridge script is the first script in <head> of index.html and is
 *  initialized by the small boot block in index.html before the game scripts
 *  load. This file only makes the adapter: LDD.ads (same surface the game
 *  already uses), platform messages, audio / pause events, achievements and
 *  the leaderboard hook. When the Bridge is missing or initialize() failed,
 *  every call resolves at once and the game plays normally with no ads.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var PG = window.LDD_PG || null;
  var B = (PG && PG.ready && PG.bridge) ? PG.bridge : null;
  var ready = !!B;
  var busy = false;
  var inGameplay = false;
  var adActive = false;
  var adPlayingFlag = false;
  var scPausedByUs = false;
  var loadingDone = false;
  var menuArmed = false;
  var hostPaused = false;
  var audioEnabled = true;

  function evName(key, fallback) {
    try {
      if (B && B.EVENT_NAME && B.EVENT_NAME[key]) return B.EVENT_NAME[key];
    } catch (e) { /* ignore */ }
    return fallback;
  }

  function send(msg) {
    if (!ready || !B.platform || typeof B.platform.sendMessage !== 'function') return;
    try {
      var p = B.platform.sendMessage(msg);
      if (p && typeof p.catch === 'function') p.catch(function () {});
    } catch (e) { /* the game must never break on the SDK */ }
  }

  /* ------------------------------------------------------------ audio/pause -- */

  function suspendAudio() {
    var a = LDD.audio;
    if (!a) return;
    try { if (a.musicStop) a.musicStop(); } catch (e) {}
    try { if (a.suspend) a.suspend(); } catch (e) {}
  }

  function resumeAudio() {
    if (hostPaused || !audioEnabled || adActive) return;
    var a = LDD.audio;
    if (!a) return;
    try { if (a.resume) a.resume(); } catch (e) {}
  }

  function gameScene() {
    var g = window.__lddGame;
    return g && g.scene && g.scene.scenes ? g.scene.scenes[0] : null;
  }

  function applyPause() {
    var sc = gameScene();
    if (!sc || !sc.scene) return;
    var want = hostPaused;
    try {
      if (want) {
        if (sc.scene.isActive && sc.scene.isActive()) {
          sc.scene.pause();
          scPausedByUs = true;
        }
      } else if (scPausedByUs) {
        scPausedByUs = false;
        if (sc.scene.isPaused && sc.scene.isPaused()) sc.scene.resume();
      }
    } catch (e) { /* ignore */ }
  }

  function onAudioState(enabled) {
    audioEnabled = enabled !== false;
    if (!audioEnabled) suspendAudio();
    else resumeAudio();
  }

  function onPauseState(isPaused) {
    hostPaused = !!isPaused;
    if (hostPaused) suspendAudio();
    else resumeAudio();
    applyPause();
  }

  /* ------------------------------------------------------------- rewarded ad -- */

  var pendingRewarded = null;

  function finishRewarded(ok) {
    if (!pendingRewarded) return;
    var p = pendingRewarded;
    pendingRewarded = null;
    if (p.timer) clearTimeout(p.timer);
    busy = false;
    adActive = false;
    adPlayingFlag = false;
    resumeAudio();
    p.resolve(ok === true);
  }

  function onRewardedState(state) {
    if (!pendingRewarded) return;
    if (state === 'rewarded') pendingRewarded.sawRewarded = true;
    else if (state === 'opened') { adActive = true; adPlayingFlag = true; suspendAudio(); }
    else if (state === 'closed') finishRewarded(pendingRewarded.sawRewarded === true);
    else if (state === 'failed') finishRewarded(false);
  }

  /* --------------------------------------------------------- interstitial ad -- */

  var pendingInter = null;

  function finishInter(played) {
    if (!pendingInter) return;
    var p = pendingInter;
    pendingInter = null;
    if (p.timer) clearTimeout(p.timer);
    busy = false;
    adActive = false;
    resumeAudio();
    p.resolve(played === true);
  }

  function onInterState(state) {
    if (!pendingInter) return;
    if (state === 'opened') { adActive = true; suspendAudio(); }
    else if (state === 'closed') finishInter(true);
    else if (state === 'failed') finishInter(false);
  }

  /* -------------------------------------------------------------- LDD.ads ---- */

  LDD.ads = {
    available: ready,
    /** The Bridge is initialized by index.html before any game script. */
    init: function () {},
    /** Loading screen is gone: tell the platform, then report game_ready. */
    loadingFinished: function () {
      if (loadingDone) return;
      loadingDone = true;
      send('in_game_loading_stopped');
      send('game_ready');
    },
    /** Wrap active gameplay. */
    start: function () {
      if (inGameplay) return;
      inGameplay = true;
      menuArmed = true;
      send('gameplay_started');
    },
    stop: function () {
      if (!inGameplay) return;
      inGameplay = false;
      send('gameplay_stopped');
    },
    /**
     * One interstitial at a natural pause (level end, game over, menu).
     * Always resolves, never rejects. Resolves true when an ad played.
     */
    interstitial: function (placement) {
      if (!ready || busy) return Promise.resolve(false);
      if (!B.advertisement || !B.advertisement.isInterstitialSupported) return Promise.resolve(false);
      busy = true;
      return new Promise(function (resolve) {
        pendingInter = {
          resolve: resolve,
          timer: setTimeout(function () { finishInter(false); }, 25000)
        };
        try {
          B.advertisement.showInterstitial(placement || 'level_completed');
        } catch (e) {
          finishInter(false);
        }
      });
    },
    /** True while a rewarded ad is on screen. */
    adPlaying: false,
    /** True when the Bridge is ready and rewarded ads are supported. */
    rewardedAvailable: function () {
      return !!(ready && !busy && B.advertisement && B.advertisement.isRewardedSupported === true);
    },
    /**
     * One rewarded ad. Resolves true only when the final state is 'rewarded'.
     * Never rejects. Music and sounds stop while the ad plays.
     */
    rewarded: function (placement) {
      if (!ready || busy || !B.advertisement || B.advertisement.isRewardedSupported !== true) {
        return Promise.resolve(false);
      }
      busy = true;
      adActive = true;
      adPlayingFlag = true;
      suspendAudio();
      return new Promise(function (resolve) {
        pendingRewarded = {
          resolve: resolve,
          sawRewarded: false,
          timer: setTimeout(function () { finishRewarded(false); }, 45000)
        };
        try {
          B.advertisement.showRewarded(placement || 'rewarded');
        } catch (e) {
          finishRewarded(false);
        }
      });
    }
  };

  Object.defineProperty(LDD.ads, 'adPlaying', {
    get: function () { return adPlayingFlag; },
    enumerable: true
  });

  /* ----------------------------------------------------- bridge subscriptions -- */

  if (ready) {
    try {
      if (B.advertisement && typeof B.advertisement.on === 'function') {
        B.advertisement.on(evName('REWARDED_STATE_CHANGED', 'rewarded_state_changed'), onRewardedState);
        B.advertisement.on(evName('INTERSTITIAL_STATE_CHANGED', 'interstitial_state_changed'), onInterState);
      }
      if (B.platform && typeof B.platform.on === 'function') {
        B.platform.on(evName('AUDIO_STATE_CHANGED', 'audio_state_changed'), onAudioState);
        B.platform.on(evName('PAUSE_STATE_CHANGED', 'pause_state_changed'), onPauseState);
      }
    } catch (e) { /* ignore */ }
    if (PG) {
      audioEnabled = PG.audioEnabled !== false;
      hostPaused = PG.paused === true;
    }
  }

  // The boot overlay fades at about this time; report loading stopped + game_ready after it.
  if (document.readyState === 'complete') {
    setTimeout(LDD.ads.loadingFinished, 1800);
  } else {
    window.addEventListener('load', function () {
      setTimeout(LDD.ads.loadingFinished, 1800);
    });
  }

  /* ---------------------------------------------------------- achievements -- */

  if (typeof LDD.checkAch === 'function') {
    var baseAch = LDD.checkAch;
    LDD.checkAch = function (scene, quiet) {
      var n = baseAch.apply(this, arguments);
      if (n > 0 && !quiet) send('player_got_achievement');
      return n;
    };
  }

  /* ---------------------------------------------------------- leaderboards -- */

  function leaderboards() {
    try {
      if (ready && B.leaderboards && B.leaderboards.type && B.leaderboards.type !== 'not_available') {
        return B.leaderboards;
      }
    } catch (e) { /* ignore */ }
    return null;
  }

  var LB_ID = 'main';
  var lastScore = -1;

  function submitScore(score) {
    var lb = leaderboards();
    if (!lb || typeof lb.setScore !== 'function') return;
    var s = Math.round(score || 0);
    if (!(s > 0) || s === lastScore) return;
    lastScore = s;
    try {
      var p = lb.setScore(LB_ID, s);
      if (p && typeof p.catch === 'function') p.catch(function () {});
    } catch (e) { /* ignore */ }
  }

  /** Render platform entries over the local board panel (type === 'in_game'). */
  function renderRemoteBoard(sc, entries) {
    var layer = sc.boardLayer;
    if (!layer) return;
    if (sc._remoteBoard) { try { sc._remoteBoard.destroy(true); } catch (e) {} sc._remoteBoard = null; }
    var W = LDD.W;
    var DISPLAY = LDD.DISPLAY || 'Orbitron, Arial, sans-serif';
    var box = sc.add.container(0, 0);
    sc._remoteBoard = box;
    layer.add(box);
    var g = sc.add.graphics();
    box.add(g);
    try {
      for (var ti = 0; ti < layer.list.length; ti++) {
        var ch = layer.list[ti];
        if (ch && typeof ch.text === 'string' && ch.text.indexOf('LOCAL') === 0) {
          ch.setText('GLOBAL  \u00B7  BEST FIRST');
        }
      }
    } catch (e) { /* ignore */ }
    g.fillStyle(0x050a12, 1);
    g.fillRoundedRect(12, 66, W - 24, 490, 10);
    g.fillStyle(0x081824, 1);
    g.fillRoundedRect(12, 66, W - 24, 34, 8);
    box.add(sc.add.text(26, 76, 'GLOBAL TOP 10', {
      fontFamily: DISPLAY, fontSize: '11px', fontStyle: 'bold', color: '#ffd257'
    }));
    box.add(sc.add.text(W - 26, 78, 'ONLINE', {
      fontFamily: 'ui-monospace, Menlo, monospace', fontSize: '8px', color: '#7ea6bd'
    }).setOrigin(1, 0));
    var list = Array.isArray(entries) ? entries.slice(0, 10) : [];
    for (var i = 0; i < 10; i++) {
      var y = 112 + i * 44;
      var r = list[i];
      var name = r ? String(r.name || r.id || 'PLAYER').slice(0, 12).toUpperCase() : '---';
      var scv = r && isFinite(r.score) ? Math.round(Number(r.score)) : 0;
      var rank = r && r.rank ? r.rank : (i + 1);
      g.fillStyle(r ? 0x08131f : 0x060d16, 0.9);
      g.fillRoundedRect(24, y, W - 48, 38, 9);
      g.lineStyle(1, i === 0 && r ? 0xffd257 : 0x1d3542, 0.8);
      g.strokeRoundedRect(24, y, W - 48, 38, 9);
      box.add(sc.add.text(38, y + 13, String(rank), {
        fontFamily: DISPLAY, fontSize: '11px', fontStyle: 'bold',
        color: i === 0 && r ? '#ffd257' : '#5f8ba3'
      }));
      box.add(sc.add.text(66, y + 10, name, {
        fontFamily: DISPLAY, fontSize: '13px', fontStyle: 'bold', color: r ? '#eafcff' : '#2c4655'
      }));
      box.add(sc.add.text(W - 42, y + 11, r ? LDD.fmt(scv) : '0', {
        fontFamily: DISPLAY, fontSize: '12px', fontStyle: 'bold', color: r ? '#9dff6b' : '#2c4655'
      }).setOrigin(1, 0));
    }
    if (!list.length) {
      box.add(sc.add.text(W / 2, 330, 'NO ONLINE SCORES YET', {
        fontFamily: 'ui-monospace, Menlo, monospace', fontSize: '9px', color: '#7ea6bd'
      }).setOrigin(0.5));
    }
  }

  /* ----------------------------------------------------------- game hooks ---- */

  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  function fireInterstitial(placement) {
    LDD.ads.interstitial(placement);
  }

  var baseStart = GameScene.prototype.startLevel;
  if (baseStart) {
    GameScene.prototype.startLevel = function () {
      var out = baseStart.apply(this, arguments);
      lastScore = -1;
      LDD.ads.start();
      return out;
    };
  }

  var baseStartGame = GameScene.prototype.startGame;
  if (baseStartGame) {
    GameScene.prototype.startGame = function () {
      var out = baseStartGame.apply(this, arguments);
      lastScore = -1;
      LDD.ads.start();
      return out;
    };
  }

  var baseWin = GameScene.prototype.campaignWin;
  if (baseWin) {
    GameScene.prototype.campaignWin = function () {
      LDD.ads.stop();
      submitScore(this.score);
      menuArmed = true;
      var out = baseWin.apply(this, arguments);
      fireInterstitial('level_completed');
      return out;
    };
  }
  var baseFail = GameScene.prototype.campaignFail;
  if (baseFail) {
    GameScene.prototype.campaignFail = function () {
      LDD.ads.stop();
      submitScore(this.score);
      menuArmed = true;
      var out = baseFail.apply(this, arguments);
      fireInterstitial('level_failed');
      return out;
    };
  }

  var baseDie = GameScene.prototype.die;
  if (baseDie) {
    GameScene.prototype.die = function () {
      var out = baseDie.apply(this, arguments);
      if (!this.campaign) {
        LDD.ads.stop();
        submitScore(this.score);
        menuArmed = true;
        fireInterstitial('game_over');
      }
      return out;
    };
  }

  var baseShowMenu = GameScene.prototype.showMenu;
  if (baseShowMenu) {
    GameScene.prototype.showMenu = function () {
      var armed = menuArmed;
      menuArmed = false;
      LDD.ads.stop();
      var out = baseShowMenu.apply(this, arguments);
      if (armed) fireInterstitial('menu_return');
      return out;
    };
  }

  var baseOpenBoard = GameScene.prototype.openBoard;
  if (baseOpenBoard) {
    GameScene.prototype.openBoard = function () {
      var out = baseOpenBoard.apply(this, arguments);
      var lb = leaderboards();
      if (out === undefined && this.boardOpen && lb && lb.type === 'in_game' && typeof lb.getEntries === 'function') {
        var self = this;
        try {
          var p = lb.getEntries(LB_ID);
          if (p && typeof p.then === 'function') {
            p.then(function (entries) {
              if (self.boardOpen && self.boardLayer) renderRemoteBoard(self, entries);
            }, function () { /* keep the local board */ });
          }
        } catch (e) { /* keep the local board */ }
      }
      return out;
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
      LDD.ads.interstitial('galaxy_gate').then(function () {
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
      LDD.ads.interstitial('ship_unlock').then(function () {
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
