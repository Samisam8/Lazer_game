/* ============================================================================
 *  LASER DODGE & DASH — piece 38: COIN BOOSTER ×2 (30 minutes, rewarded ad)
 *  An optional rewarded ad starts a 30-minute real-time coin multiplier:
 *    · every coin you earn while it runs is paid twice (LDD.addCoins gains),
 *    · the end timestamp lives in laserdash.booster.v1, so the countdown
 *      keeps running while the game is closed, in the menu and in the HUD,
 *    · the button "×2 COINS · 30 MIN" is on the home screen (top-left pill)
 *      and in NEON SHIPYARD > UPGRADES,
 *    · a small chip "×2 COINS 29:41" sits in the HUD during play and on the
 *      menu pill while the booster is active.
 *  No ad, a dismissed ad or a rejected ad changes nothing: no coins, no
 *  timer, no penalty. Purchases (negative addCoins) are never touched, the
 *  single-run DOUBLE COINS ad extra passes { noBoost: true } so the two
 *  multipliers do not stack on the same coins, and OVERDRIVE / the daily
 *  deal are untouched. Texts in ar / fr / es / en.
 * ========================================================================== */
window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var MONO = LDD.MONO || 'monospace';
  var GameScene = LDD.GameScene;
  var KEY = 'laserdash.booster.v1';
  var DURATION = 30 * 60 * 1000;      // 30 real minutes
  var GOLD = 0xffb800;
  var GOLD_HI = 0xffd257;
  var ORANGE = 0xff8a1f;
  var BG = 0x2a1503;

  var STATE = { now: null, busy: false };

  /* -------------------------------------------------------------- storage --- */

  function read() {
    var o = LDD.readJSON(KEY, null);
    var until = o && typeof o.until === 'number' ? o.until : parseInt(o && o.until, 10);
    var startedAt = o && typeof o.startedAt === 'number' ? o.startedAt : parseInt(o && o.startedAt, 10);
    if (!isFinite(until) || until <= 0) until = 0;
    if (!isFinite(startedAt) || startedAt <= 0) startedAt = 0;
    return { until: until, startedAt: startedAt };
  }

  function save(o) {
    LDD.safeSet(KEY, JSON.stringify({ v: 1, until: o.until || 0, startedAt: o.startedAt || 0 }));
  }

  function now() {
    return STATE.now == null ? Date.now() : STATE.now;
  }

  function leftMs() {
    return Math.max(0, read().until - now());
  }

  function active() {
    return leftMs() > 0;
  }

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  /** "29:41" — minutes and seconds left. */
  function fmtLeft(ms) {
    var s = Math.max(0, Math.ceil((ms == null ? leftMs() : ms) / 1000));
    var m = Math.floor(s / 60);
    if (m > 99) m = 99;
    return pad2(m) + ':' + pad2(s % 60);
  }

  function tr(s) { return LDD.t ? LDD.t(s) : s; }

  function info() {
    var o = read();
    var ms = Math.max(0, o.until - now());
    var act = ms > 0;
    return {
      active: act,
      state: act ? 'ACTIVE' : 'READY',
      until: o.until,
      startedAt: o.startedAt,
      leftMs: ms,
      leftText: fmtLeft(ms),
      pct: act ? Math.min(1, ms / DURATION) : 0,
      mult: act ? 2 : 1,
      duration: DURATION
    };
  }

  function activate() {
    if (active()) return { ok: false, reason: 'active', info: info() };
    var t = now();
    var o = { until: t + DURATION, startedAt: t };
    save(o);
    return { ok: true, info: info() };
  }

  /* ------------------------------------------------------------------ ads --- */

  /**
   * Optional rewarded ad. Resolves { ok, reason?, info }:
   *   ok true  — the ad finished and the booster is now active,
   *   ok false — reason 'active' | 'busy' | 'unavailable' | 'ad' (dismissed,
   *              rejected or no fill): nothing is consumed, no penalty.
   */
  function startAd() {
    if (active()) return Promise.resolve({ ok: false, reason: 'active', info: info() });
    if (STATE.busy) return Promise.resolve({ ok: false, reason: 'busy', info: info() });
    var ads = LDD.ads;
    if (!ads || typeof ads.rewarded !== 'function' || typeof ads.rewardedAvailable !== 'function' || !ads.rewardedAvailable()) {
      return Promise.resolve({ ok: false, reason: 'unavailable', info: info() });
    }
    STATE.busy = true;
    return ads.rewarded('booster').then(function (ok) {
      STATE.busy = false;
      if (!ok) return { ok: false, reason: 'ad', info: info() };
      var r = activate();
      r.reason = r.ok ? '' : r.reason;
      return r;
    }, function () {
      STATE.busy = false;
      return { ok: false, reason: 'ad', info: info() };
    });
  }

  /* -------------------------------------------------------- coin multiplier --- */

  var baseAddCoins = LDD.addCoins;
  if (baseAddCoins) {
    LDD.addCoins = function (n, opts) {
      if (typeof n === 'number' && n > 0 && !(opts && opts.noBoost) && active()) {
        n = Math.round(n * 2);
      }
      return baseAddCoins.call(this, n);
    };
  }

  /* --------------------------------------------------------------- helpers --- */

  function activeText() {
    return '\u00D72 ' + tr('COINS') + ' ' + info().leftText;
  }

  function readyText() {
    return tr('\u00D72 COINS \u00B7 30 MIN');
  }

  function sceneOf() {
    var g = window.__lddGame;
    return g && g.scene && g.scene.scenes && g.scene.scenes[0];
  }

  function overlayOpen(sc) {
    return sc.mode !== 'menu' || sc.helpOpen || sc.settingsOpen || sc.skinsOpen || sc.showroomOpen ||
      sc.levelsOpen || sc.weeklyOpen || sc.awardsOpen || sc.boardOpen || sc.misOpen || sc.prestigeOpen || sc.nameOpen ||
      sc.gateLayer || sc.introCard;
  }

  /* ----------------------------------------------------------- menu pill ---- */

  // top-left pill on the home screen: visual rect (10, 8, w, 26)
  var M = { x: 10, y: 8, h: 26, minW: 150 };

  function menuRect(sc) {
    var w = (sc && sc.boostW) || M.minW;
    return { x: M.x, y: M.y, w: w, h: M.h };
  }

  function buildMenu(sc) {
    if (!sc.menuLayer) return;
    if (!sc.boostG) {
      sc.boostG = sc.add.graphics();
      sc.boostT = sc.add.text(0, 0, '', {
        fontFamily: MONO, fontSize: '9px', color: '#ffd257', fontStyle: 'bold'
      }).setOrigin(0.5);
      sc.menuLayer.add([sc.boostG, sc.boostT]);
    }
  }

  function paintMenu(sc) {
    sc = sc || sceneOf();
    if (!sc || !sc.menuLayer) return;
    buildMenu(sc);
    if (!sc.boostG) return;
    // Mission 5: no booster pill on the fresh 3-button menu.
    if (sc.mode === 'menu' && LDD.systemsUnlocked && !LDD.systemsUnlocked()) {
      sc.boostG.clear();
      sc.boostT.setVisible(false);
      return;
    }
    sc.boostT.setVisible(true);
    var off = sc.uiOff || 0;
    var act = active();
    var txt = act ? activeText() : readyText();
    if (sc.boostT.text !== txt) sc.boostT.setText(txt);
    var w = Math.max(M.minW, Math.ceil(sc.boostT.width) + 30);
    sc.boostW = w;
    var y = M.y - off;
    var g = sc.boostG;
    g.clear();
    g.fillStyle(BG, 0.9);
    g.fillRoundedRect(M.x, y, w, M.h, 13);
    g.lineStyle(1.6, act ? GOLD : ORANGE, act ? 1 : 0.9);
    g.strokeRoundedRect(M.x, y, w, M.h, 13);
    // small pulsing dot on the left: bright while the booster runs
    g.fillStyle(act ? GOLD_HI : ORANGE, act ? (0.55 + 0.45 * Math.abs(Math.sin(now() / 420))) : 0.9);
    g.fillCircle(M.x + 12, y + M.h / 2, 4);
    sc.boostT.setPosition(M.x + 22 + (w - 28) / 2, y + M.h / 2).setColor(act ? '#ffe9a8' : '#ffd257');
  }

  function toast(sc, text, colour) {
    if (LDD.toast) LDD.toast(sc, text, colour || GOLD);
  }

  function onPillClick(sc) {
    if (active()) {
      toast(sc, tr('BOOSTER ACTIVE') + ' \u00B7 ' + info().leftText, GOLD);
      if (LDD.audio && LDD.audio.ui) LDD.audio.ui();
      return false;
    }
    if (LDD.audio && LDD.audio.ui) LDD.audio.ui();
    startAd().then(function (res) {
      if (res.ok) {
        toast(sc, tr('BOOSTER ACTIVE') + ' \u00B7 ' + res.info.leftText, GOLD);
        if (LDD.audio && LDD.audio.coin) LDD.audio.coin();
      } else if (res.reason === 'unavailable') {
        toast(sc, tr('NO AD RIGHT NOW'), 0x64748b);
      }
      paintMenu(sc);
    });
    return true;
  }

  if (GameScene) {
    var baseClickHome = GameScene.prototype.clickHome;
    GameScene.prototype.clickHome = function (p) {
      if (!overlayOpen(this) && this.menuLayer && this.menuLayer.visible) {
        var r = menuRect(this);
        if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
          return onPillClick(this);
        }
      }
      return baseClickHome.apply(this, arguments);
    };

    var baseBuild = GameScene.prototype.buildMenu;
    GameScene.prototype.buildMenu = function () {
      var out = baseBuild.apply(this, arguments);
      buildMenu(this);
      paintMenu(this);
      return out;
    };

    var baseShow = GameScene.prototype.showMenu;
    GameScene.prototype.showMenu = function () {
      var out = baseShow.apply(this, arguments);
      buildMenu(this);
      paintMenu(this);
      return out;
    };

    var baseRefresh = GameScene.prototype.refreshMenu;
    GameScene.prototype.refreshMenu = function () {
      var out = baseRefresh.apply(this, arguments);
      paintMenu(this);
      return out;
    };
  }

  /* -------------------------------------------------------------- HUD chip --- */

  function buildHud(sc) {
    if (sc.boostHudG) return;
    sc.boostHudG = sc.add.graphics().setDepth(21);
    sc.boostHudT = sc.add.text(0, 0, '', {
      fontFamily: MONO, fontSize: '9px', color: '#ffd257', fontStyle: 'bold'
    }).setDepth(22).setVisible(false);
    sc.boostHudOn = false;
  }

  function paintHud(sc) {
    if (!sc || !sc.boostHudT || !sc.boostHudG) return;
    var show = active() && sc.hudOn && (sc.mode === 'play' || sc.mode === 'pause');
    if (!show) {
      if (sc.boostHudOn) {
        sc.boostHudG.clear();
        sc.boostHudT.setVisible(false);
        sc.boostHudOn = false;
      }
      return;
    }
    var txt = activeText();
    if (sc.boostHudT.text !== txt) sc.boostHudT.setText(txt);
    var w = Math.ceil(sc.boostHudT.width) + 18;
    var x = W - 14 - w;
    var y = (sc.boss && sc.boss.hp > 0) ? 172 : 88;
    var g = sc.boostHudG;
    g.clear();
    g.fillStyle(BG, 0.9);
    g.fillRoundedRect(x, y, w, 17, 8);
    g.lineStyle(1.3, GOLD, 0.95);
    g.strokeRoundedRect(x, y, w, 17, 8);
    g.fillStyle(GOLD_HI, 0.95);
    g.fillCircle(x + 8, y + 8.5, 3);
    sc.boostHudT.setPosition(x + 15, y + 4).setVisible(true);
    sc.boostHudOn = true;
  }

  if (GameScene) {
    var baseCreate = GameScene.prototype.create;
    GameScene.prototype.create = function () {
      var out = baseCreate.apply(this, arguments);
      buildHud(this);
      return out;
    };

    var baseUpdate = GameScene.prototype.update;
    GameScene.prototype.update = function () {
      var out = baseUpdate.apply(this, arguments);
      paintHud(this);
      return out;
    };
  }

  // Language switch repaints the pill text at once.
  if (LDD.setLang) {
    var baseSetLang = LDD.setLang;
    LDD.setLang = function () {
      var r = baseSetLang.apply(LDD, arguments);
      try { paintMenu(sceneOf()); } catch (e) { /* ignore */ }
      return r;
    };
  }

  // One 1-second tick keeps the menu countdown live (also from sleep/wake).
  if (typeof setInterval === 'function') {
    setInterval(function () {
      try {
        var sc = sceneOf();
        if (sc && sc.mode === 'menu' && !overlayOpen(sc) && sc.menuLayer && sc.menuLayer.visible) paintMenu(sc);
      } catch (e) { /* ignore */ }
    }, 1000);
  }

  /* ---------------------------------------------------------------- API ----- */

  LDD.booster = {
    KEY: KEY,
    DURATION: DURATION,
    RECT: M,
    active: active,
    leftMs: leftMs,
    fmtLeft: fmtLeft,
    info: info,
    read: read,
    activate: activate,
    startAd: startAd,
    menuRect: menuRect,
    paintMenu: paintMenu,
    paintHud: paintHud,
    /** Test hook: freeze the clock at a fixed ms timestamp; null = real clock. */
    setNow: function (ms) {
      STATE.now = (typeof ms === 'number' && isFinite(ms)) ? ms : null;
      return now();
    },
    /** Test hook: drop the booster (fresh state). */
    clear: function () {
      try { LDD.safeSet(KEY, ''); } catch (e) { /* ignore */ }
    }
  };
})(window.LDD);
