/* ============================================================================
 *  LASER DODGE & DASH — hidden star (piece 26)
 *
 *  Every campaign level has one secret condition, picked by a hash of the
 *  level number (same level -> same condition forever):
 *    nohit : clear the level without taking a single hit
 *    speed : clear the level with at least X seconds left (X = 40% of time)
 *    coins : collect every shard that dropped (no shard fell off the screen)
 *  Boss levels never get nohit / speed, short-timer levels (< 36 s) never get
 *  speed, so no condition is impossible or redundant with the 3-star rule.
 *
 *  The condition is written on the result card ("? HIDDEN STAR · ..." before
 *  it is earned, gold star + short pop after). It counts only for normal
 *  campaign levels: crazy, weekly, Boss Rush and endless never award it.
 *  Saved in laserdash.levels.v1 as best[n].h = 1 (same record as scores);
 *  stars[n] (0..3), totals, map and lists are untouched.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  function tr(s) { return LDD.t ? LDD.t(s) : s; }
  function raw(o, s) {
    if (!o) return;
    if (o._setText) { o._en = s; o._setText(s); } else o.setText(s);
  }

  function defFor(n) {
    return LDD.levelDef ? LDD.levelDef(n) : null;
  }

  // Conditions allowed on a level, in a stable order.
  function allowedFor(n) {
    var d = defFor(n);
    if (!d) return [];
    var a = ['coins'];
    if (!d.boss) {
      a.push('nohit');
      if (d.time >= 36) a.push('speed');
    }
    return a;
  }

  // Deterministic pick from the level number (Knuth multiplicative hash).
  function typeFor(n) {
    var a = allowedFor(n);
    if (!a.length) return 'coins';
    var h = (n * 2654435761) >>> 0;
    h = (h ^ (h >>> 15)) >>> 0;
    h = (h * 2246822519) >>> 0;
    h = (h ^ (h >>> 13)) >>> 0;
    return a[h % a.length];
  }

  function speedLeft(d) {
    return Math.max(10, Math.round(d.time * 0.4));
  }

  // Returns the English template + parts so the card can translate cleanly.
  function describe(n) {
    var d = defFor(n);
    var t = typeFor(n);
    if (t === 'nohit') return { type: t, text: tr('CLEAR WITHOUT TAKING A HIT') };
    if (t === 'speed') {
      return { type: t, text: tr('FINISH WITH') + ' ' + speedLeft(d) + ' ' + tr('SECONDS LEFT') };
    }
    return { type: t, text: tr('COLLECT EVERY SHARD') };
  }

  function eligible(sc) {
    // ASSIST runs (piece 27) never earn the hidden star; normal stars still count
    return !!(sc && sc.campaign && sc.levelDef && sc.levelNum > 0 && !sc.crazy && !sc.weekly &&
      !sc.assist && !(sc.bossRush && sc.bossRush.active));
  }

  function stats(sc) {
    if (!sc._hsRun) sc._hsRun = { hits: 0, spawned: 0, got: 0, missed: 0, live: [] };
    return sc._hsRun;
  }

  function evaluate(sc) {
    var n = sc.levelNum;
    var d = defFor(n);
    var info = describe(n);
    var st = stats(sc);
    var passed = false;
    if (info.type === 'nohit') passed = st.hits === 0;
    else if (info.type === 'speed') passed = sc.timeLeft >= speedLeft(d);
    else passed = st.spawned > 0 && st.missed === 0 && st.got > 0;
    return {
      level: n,
      type: info.type,
      text: info.text,
      passed: !!passed,
      earned: !!passed,
      first: false,
      need: info.type === 'speed' ? speedLeft(d) : 0,
      stats: { hits: st.hits, spawned: st.spawned, got: st.got, missed: st.missed },
      timeLeft: Math.max(0, sc.timeLeft || 0)
    };
  }

  /* ------------------------------------------------------------ run reset --- */

  var baseResetRun = GameScene.prototype.resetRun;
  GameScene.prototype.resetRun = function () {
    var out = baseResetRun.apply(this, arguments);
    this._hsRun = { hits: 0, spawned: 0, got: 0, missed: 0, live: [] };
    this._hs = null;
    return out;
  };

  /* ------------------------------------------------------------ run stats --- */

  var baseDamage = GameScene.prototype.damagePlayer;
  GameScene.prototype.damagePlayer = function () {
    if (eligible(this) && this.mode === 'play' && !this.levelDone && this.invulnMs <= 0) {
      stats(this).hits += 1;
    }
    return baseDamage.apply(this, arguments);
  };

  var baseSpawnOrb = GameScene.prototype.spawnOrb;
  GameScene.prototype.spawnOrb = function () {
    var before = this.orbs.length;
    var out = baseSpawnOrb.apply(this, arguments);
    if (eligible(this) && this.mode === 'play' && this.orbs.length > before) {
      var st = stats(this);
      st.spawned += 1;
      st.live.push(this.orbs[this.orbs.length - 1]);
    }
    return out;
  };

  var baseCollectOrb = GameScene.prototype.collectOrb;
  GameScene.prototype.collectOrb = function (orb) {
    if (eligible(this) && this.mode === 'play') {
      var st = stats(this);
      var i = st.live.indexOf(orb);
      if (i >= 0) { st.live.splice(i, 1); st.got += 1; }
    }
    return baseCollectOrb.apply(this, arguments);
  };

  var baseUpdateOrbs = GameScene.prototype.updateOrbs;
  GameScene.prototype.updateOrbs = function () {
    var out = baseUpdateOrbs.apply(this, arguments);
    if (eligible(this)) {
      var st = stats(this);
      for (var i = st.live.length - 1; i >= 0; i--) {
        if (this.orbs.indexOf(st.live[i]) < 0) {
          st.live.splice(i, 1);
          st.missed += 1;                 // fell off the bottom uncollected
        }
      }
    }
    return out;
  };

  // Entities wiped on purpose (revive / restart): orbs in flight are not "missed".
  var baseClear = GameScene.prototype.clearEntities;
  GameScene.prototype.clearEntities = function () {
    var st = this._hsRun;
    var out = baseClear.apply(this, arguments);
    if (st) st.live.length = 0;
    return out;
  };

  /* ------------------------------------------------------- win / fail hook -- */

  var baseWin = GameScene.prototype.campaignWin;
  GameScene.prototype.campaignWin = function () {
    if (eligible(this) && !this.levelDone && this.mode === 'play') {
      var res = evaluate(this);
      if (res.passed && LDD.levelHidden && !LDD.levelHidden(res.level)) {
        res.first = true;
        if (LDD.recordHiddenStar) LDD.recordHiddenStar(res.level);
      }
      this._hs = res;
    }
    return baseWin.apply(this, arguments);
  };

  var baseFail = GameScene.prototype.campaignFail;
  GameScene.prototype.campaignFail = function () {
    if (eligible(this) && !this.levelDone && !this._hs) {
      var info = describe(this.levelNum);
      var st = stats(this);
      this._hs = {
        level: this.levelNum,
        type: info.type,
        text: info.text,
        passed: false,
        earned: false,
        first: false,
        need: info.type === 'speed' ? speedLeft(defFor(this.levelNum)) : 0,
        stats: { hits: st.hits, spawned: st.spawned, got: st.got, missed: st.missed },
        timeLeft: Math.max(0, this.timeLeft || 0)
      };
    }
    return baseFail.apply(this, arguments);
  };

  /* -------------------------------------------------------------- public ---- */

  LDD.hiddenStar = {
    TYPES: ['nohit', 'speed', 'coins'],
    allowedFor: allowedFor,
    typeFor: typeFor,
    speedLeft: function (n) {
      var d = defFor(n);
      return d ? speedLeft(d) : 0;
    },
    describe: describe,
    result: function (sc) { return (sc && sc._hs) ? sc._hs : null; },
    earned: function (n) { return !!(LDD.levelHidden && LDD.levelHidden(n)); },
    total: function () { return LDD.levelHiddenTotal ? LDD.levelHiddenTotal() : 0; },
    rawText: raw,
    state: function (sc) {
      var r = sc && sc._hs ? sc._hs : null;
      var st = stats(sc);
      return {
        result: r,
        stats: { hits: st.hits, spawned: st.spawned, got: st.got, missed: st.missed },
        eligible: eligible(sc),
        earnedTotal: LDD.levelHiddenTotal ? LDD.levelHiddenTotal() : 0
      };
    }
  };
})(window.LDD);
