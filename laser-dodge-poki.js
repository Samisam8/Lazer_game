/* ============================================================================
 *  LASER DODGE & DASH — Poki SDK layer
 *  Real SDK when present, silent no-op when blocked. Lifecycle calls, one
 *  interstitial between levels (3 min apart, never in the first 3 minutes or
 *  the first level), rewarded offers for revive and double coins, and quiet
 *  analytics. Every promise is caught; nothing blocks the game.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var MONO = LDD.MONO;
  var FONT = LDD.FONT;
  var GameScene = LDD.GameScene;

  var SESSION = Date.now();
  var FIRST_AD_AT = 3 * 60 * 1000;
  var AD_GAP = 3 * 60 * 1000;
  var lastAd = 0;
  var loadingDone = false;
  var playing = false;

  function sdk() {
    var s = window.PokiSDK;
    return s && typeof s.rewardedBreak === 'function' ? s : null;
  }

  function safe(name, args) {
    var s = sdk();
    if (!s || typeof s[name] !== 'function') return null;
    try {
      var r = s[name].apply(s, args || []);
      if (r && typeof r.catch === 'function') r.catch(function (e) { quiet(name, e); });
      return r;
    } catch (e) {
      quiet(name, e);
      return null;
    }
  }

  function quiet(name, e) {
    if (window.console && console.warn) console.warn('[LDD] Poki ' + name + ' skipped:', e && e.message ? e.message : e);
  }

  function adAllowed(level) {
    var t = Date.now() - SESSION;
    if (t < FIRST_AD_AT) return false;
    if (level !== undefined && level <= 1) return false;
    return true;
  }

  LDD.poki = { sdk: sdk, adAllowed: adAllowed, sessionMs: function () { return Date.now() - SESSION; } };

  /* --------------------------------------------------------------- events --- */

  LDD.gameplayStart = function () {
    if (playing) return;
    playing = true;
    safe('gameplayStart');
  };

  LDD.gameplayStop = function () {
    if (!playing) return;
    playing = false;
    safe('gameplayStop');
  };

  function loadingFinished() {
    if (loadingDone) return;
    loadingDone = true;
    safe('gameLoadingFinished');
  }
  LDD.pokiLoadingFinished = loadingFinished;

  /* Real rewarded call with the official hooks. Resolves true or false, never rejects. */
  function rewarded() {
    var s = sdk();
    if (!s) return Promise.resolve(false);
    return new Promise(function (resolve) {
      var settled = false;
      var done = function (ok) {
        if (settled) return;
        settled = true;
        LDD.gameplayStop();
        setTimeout(function () {
          if (window.__lddScene && window.__lddScene.mode === 'play') LDD.gameplayStart();
        }, 200);
        resolve(!!ok);
      };
      LDD.gameplayStop();
      setTimeout(function () { done(false); }, 30000);
      try {
        var p = s.rewardedBreak({
          adStarted: function () { LDD.gameplayStop(); },
          adFinished: function () { done(true); },
          adFailed: function () { done(false); }
        });
        if (p && typeof p.then === 'function') p.then(function (v) { done(v !== false); }, function (e) { quiet('rewardedBreak', e); done(false); });
      } catch (e) {
        quiet('rewardedBreak', e);
        done(false);
      }
    });
  }
  LDD.pokiRewarded = rewarded;

  /* Gate path: early sessions skip the ad, the gate still opens. */
  LDD.rewardedAd = function () {
    if (!sdk() || !adAllowed()) return Promise.resolve(true);
    return rewarded().then(function () { return true; });
  };

  /** One interstitial between levels, at most every 3 minutes. */
  function interstitial(then, level) {
    var proceed = function () { try { if (then) then(); } catch (e) { quiet('afterAd', e); } };
    if (!sdk() || !adAllowed(level) || Date.now() - lastAd < AD_GAP) { proceed(); return; }
    lastAd = Date.now();
    LDD.gameplayStop();
    var s = sdk();
    try {
      var p = s.commercialBreak();
      if (p && p.then) p.then(proceed, function (e) { quiet('commercialBreak', e); proceed(); });
      else proceed();
    } catch (e) {
      quiet('commercialBreak', e);
      proceed();
    }
  }
  LDD.interstitial = interstitial;

  /* ------------------------------------------------------------ analytics --- */

  function shipId() {
    try { return LDD.profile.equipped || 'cyan'; } catch (e) { return 'cyan'; }
  }

  function payload(scene) {
    try {
      var d = scene.levelDef || {};
      return {
        level: scene.levelNum || 1,
        galaxy: d.galaxy || 1,
        galaxy_name: LDD.galaxyDef ? LDD.galaxyDef(d.galaxy || 1).name : '',
        score: Math.round(scene.score || 0),
        kills: scene.kills || 0,
        time: Math.round(scene.timeLeft || 0),
        ship: shipId()
      };
    } catch (e) {
      return { level: 1, galaxy: 1, galaxy_name: '', score: 0, kills: 0, time: 0, ship: 'cyan' };
    }
  }

  function track(name, scene) {
    var s = sdk();
    if (!s) return;
    var fn = s.customEvent || s.sendEvent || s.track;
    if (typeof fn !== 'function') return;
    var data = payload(scene || window.__lddScene || {});
    try {
      var r = fn.call(s, 'ldd_' + name, data);
      if (r && r.catch) r.catch(function () {});
    } catch (e) { /* quiet */ }
  }
  LDD.track = track;

  /* --------------------------------------------------------------- chips ---- */

  function chip(scene, x, label, colour) {
    var g = scene.add.graphics();
    g.fillStyle(0x0b1928, 0.96);
    g.fillRoundedRect(x - 75, 346, 150, 30, 9);
    g.lineStyle(1.3, colour, 0.95);
    g.strokeRoundedRect(x - 75, 346, 150, 30, 9);
    var t = scene.add.text(x, 361, label, {
      fontFamily: FONT, fontSize: '10px', fontStyle: 'bold', color: '#eafcff'
    }).setOrigin(0.5);
    scene.resultLayer.add([g, t]);
    return { g: g, t: t, x: x - 75, y: 346, w: 150, h: 30, on: false };
  }

  var baseBuild = GameScene.prototype.buildLevelResult;
  GameScene.prototype.buildLevelResult = function () {
    baseBuild.call(this);
    if (!this.resultLayer || this.adChips) return;
    this.adChips = {
      revive: chip(this, 105, 'REVIVE', COL.cyan),
      double: chip(this, 285, 'DOUBLE COINS', COL.gold)
    };
    this.adChips.revive.t.setText('');
    this.adChips.double.t.setText('');
  };

  function paintChips(scene, win) {
    var c = scene.adChips;
    if (!c) return;
    var ships = !!sdk();
    var revive = !win && !scene.daily && !scene.reviveUsed;
    var amount = win ? (scene.levelReward || 0) : (scene.coinsRun || 0);
    var dbl = amount > 0 && !scene.doubleUsed;
    c.revive.on = revive;
    c.double.on = dbl;
    c.revive.g.clear();
    c.double.g.clear();
    [c.revive, c.double].forEach(function (b) { b.g.setVisible(false); b.t.setVisible(false); });
    if (revive) {
      c.revive.g.setVisible(true);
      c.revive.t.setVisible(true).setText(ships ? 'REVIVE  (AD)' : LDD.t('NO AD')).setColor(ships ? '#bdfbff' : '#7f8fa3');
      c.revive.g.fillStyle(0x0b1928, 0.96);
      c.revive.g.fillRoundedRect(c.revive.x, c.revive.y, c.revive.w, c.revive.h, 9);
      c.revive.g.lineStyle(1.3, ships ? COL.cyan : 0x24505f, 0.95);
      c.revive.g.strokeRoundedRect(c.revive.x, c.revive.y, c.revive.w, c.revive.h, 9);
    }
    if (dbl) {
      c.double.g.setVisible(true);
      c.double.t.setVisible(true).setText(ships ? LDD.t('DOUBLE COINS') : LDD.t('NO AD')).setColor(ships ? '#ffe9b0' : '#7f8fa3');
      c.double.g.fillStyle(0x0b1928, 0.96);
      c.double.g.fillRoundedRect(c.double.x, c.double.y, c.double.w, c.double.h, 9);
      c.double.g.lineStyle(1.3, ships ? COL.gold : 0x24505f, 0.95);
      c.double.g.strokeRoundedRect(c.double.x, c.double.y, c.double.w, c.double.h, 9);
    }
  }

  var baseResult = GameScene.prototype.showLevelResult;
  GameScene.prototype.showLevelResult = function (win, reason) {
    baseResult.call(this, win, reason);
    window.__lddScene = this;
    this.lastWin = !!win;
    this.lastReason = reason;
    paintChips(this, win);
    track(win ? 'level_win' : 'level_lose', this);
    var self = this;
    // Between-level ad: only after the result, after 3 min, never level 1.
    this.time.delayedCall(900, function () {
      if (self.resultLayer && self.resultLayer.visible) interstitial(function () {}, self.levelNum);
    });
  };

  function doRevive(scene) {
    if (!adAllowed(scene.levelNum)) { LDD.toast(scene, LDD.t('AD NOT AVAILABLE'), COL.steel); return; }
    return rewarded().then(function (ok) {
      if (!ok) { LDD.toast(scene, LDD.t('AD NOT AVAILABLE'), COL.steel); return; }
      scene.reviveUsed = true;
      scene.levelDone = false;
      scene.hitsLeft = Math.max(1, scene.hitsLeft);
      scene.shield = LDD.shieldMax();
      scene.timeLeft = Math.max(20, scene.timeLeft || 20);
      scene.lasers.length = 0;
      scene.foeShots.length = 0;
      scene.invulnMs = 2500;
      scene.resultLayer.setVisible(false).setAlpha(0);
      scene.setGroup('result', false);
      scene.mode = 'play';
      scene.setHudVisible(true);
      LDD.gameplayStart();
      LDD.toast(scene, 'REVIVED', COL.cyan);
    });
  }

  function doDouble(scene) {
    var amount = scene.lastWin ? (scene.levelReward || 0) : (scene.coinsRun || 0);
    if (!adAllowed(scene.levelNum)) { LDD.toast(scene, LDD.t('AD NOT AVAILABLE'), COL.steel); return; }
    return rewarded().then(function (ok) {
      if (!ok || amount <= 0) { LDD.toast(scene, LDD.t('AD NOT AVAILABLE'), COL.steel); return; }
      scene.doubleUsed = true;
      LDD.addCoins(amount);
      var c = scene.adChips.double;
      c.on = false;
      c.t.setText('+' + LDD.fmt(amount)).setColor('#9dff6b');
      LDD.toast(scene, '+' + LDD.fmt(amount) + ' ' + LDD.t('COINS'), COL.gold);
    });
  }

  var baseClick = GameScene.prototype.clickButtons;
  GameScene.prototype.clickButtons = function (p, off) {
    var c = this.adChips;
    if (c && this.resultLayer && this.resultLayer.visible) {
      var py = p.y - off;
      if (c.revive.on && p.x >= c.revive.x && p.x <= c.revive.x + c.revive.w && py >= c.revive.y && py <= c.revive.y + c.revive.h) {
        LDD.audio.ui();
        doRevive(this);
        return true;
      }
      if (c.double.on && p.x >= c.double.x && p.x <= c.double.x + c.double.w && py >= c.double.y && py <= c.double.y + c.double.h) {
        LDD.audio.ui();
        doDouble(this);
        return true;
      }
    }
    return baseClick.call(this, p, off);
  };

  /* -------------------------------------------------------------- lifecycle -- */

  var baseStart = GameScene.prototype.startGame;
  GameScene.prototype.startGame = function () {
    baseStart.apply(this, arguments);
    window.__lddScene = this;
    LDD.gameplayStart();
    track('level_start', this);
    var self = this;
    if (this.adTimer) this.adTimer.remove();
    this.adTimer = this.time.addEvent({
      delay: 30000, loop: true,
      callback: function () { if (self.mode === 'play') track('play_30s', self); }
    });
  };

  var basePause = GameScene.prototype.pauseGame;
  GameScene.prototype.pauseGame = function () {
    basePause.call(this);
    LDD.gameplayStop();
    track('pause', this);
  };

  var baseResume = GameScene.prototype.resumeGame;
  GameScene.prototype.resumeGame = function () {
    baseResume.call(this);
    LDD.gameplayStart();
  };

  var baseWin = GameScene.prototype.campaignWin;
  GameScene.prototype.campaignWin = function () {
    baseWin.call(this);
    LDD.gameplayStop();
  };

  var baseLose = GameScene.prototype.campaignLose;
  GameScene.prototype.campaignLose = function () {
    baseLose.call(this);
    LDD.gameplayStop();
    track('level_lose', this);
  };

  var baseGate = GameScene.prototype.openGate;
  GameScene.prototype.openGate = function () {
    LDD.gameplayStop();
    baseGate.apply(this, arguments);
  };

  var baseShow = GameScene.prototype.showMenu;
  GameScene.prototype.showMenu = function () {
    baseShow.call(this);
    window.__lddScene = this;
    LDD.gameplayStop();
    if (this.adTimer) { this.adTimer.remove(); this.adTimer = null; }
    var self = this;
    this.time.delayedCall(600, function () {
      if (self.mode === 'menu') loadingFinished();
    });
    track('menu', this);
  };

  /* Level 1 has no ads; gate calls are already guarded by rewardedAd. */
  LDD.analyticsGate = function () { track('galaxy_unlock'); };
  LDD.analyticsPrestige = function () { track('prestige'); };

  if (LDD.recordLevel) {
    var baseRecord = LDD.recordLevel;
    LDD.recordLevel = function () {
      var before = 0;
      try { before = LDD.currentGalaxy(); } catch (e) { before = 1; }
      var out = baseRecord.apply(this, arguments);
      var after = before;
      try { after = LDD.currentGalaxy(); } catch (e) { after = before; }
      if (after > before) LDD.analyticsGate();
      return out;
    };
  }
  if (LDD.savePrestige) {
    var basePrestige = LDD.savePrestige;
    LDD.savePrestige = function () {
      LDD.analyticsPrestige();
      return basePrestige.apply(this, arguments);
    };
  }

  /* --------------------------------------------------------------- visible -- */

  document.addEventListener('visibilitychange', function () {
    var g = window.__lddGame;
    if (document.hidden) {
      LDD.gameplayStop();
      try { LDD.audio.pause(); } catch (e) { /* no audio */ }
      try { if (g) g.loop.sleep(); } catch (e) { /* already asleep */ }
    } else {
      try { if (g) g.loop.wake(); } catch (e) { /* no loop */ }
      try { if (!LDD.profile.mute) LDD.audio.resume && LDD.audio.resume(); } catch (e) { /* no audio */ }
      var sc = window.__lddScene;
      if (sc && sc.mode === 'play') LDD.gameplayStart();
    }
  });
})(window.LDD);
