/* ============================================================================
 *  LASER DODGE & DASH — adaptive assist (piece 27)
 *
 *  Campaign only (never endless, daily, weekly, crazy or Boss Rush):
 *  three fails in a row on the same level offer an OPTIONAL easier version of
 *  that level on the loss card ("ASSIST MODE" + ACTIVATE / LATER).  Nothing is
 *  forced and nothing is lost if the player says no.
 *
 *  When ACTIVATE is pressed the level restarts with:
 *    - enemy speed  x0.85  (-15%)
 *    - max foes on screen  -1
 *    - one extra life  (lives + 1)
 *  same timer, same kill target, same score and normal stars.  The hidden
 *  star (piece 26) does NOT count in ASSIST.  ASSIST covers only that level
 *  and that run: after a win the next level is normal again and the fail
 *  count resets.  Settings has an "ASSIST OFFERS" switch to hide the offer.
 *
 *  Saved in laserdash.adaptive.v1 = { fail: { "<level>": count }, off: 0|1 }.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var KEY = 'laserdash.adaptive.v1';
  var THRESHOLD = 3;
  var SPEED_MUL = 0.85;
  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  var data = { fail: {}, off: 0 };
  var loaded = false;
  var assistLevel = 0;       // level the player chose to assist (session only)

  function load() {
    if (loaded) return;
    loaded = true;
    var raw = LDD.readJSON(KEY, null);
    data = { fail: {}, off: 0 };
    if (!raw || typeof raw !== 'object') return;
    if (raw.fail && typeof raw.fail === 'object') {
      for (var k in raw.fail) {
        if (!Object.prototype.hasOwnProperty.call(raw.fail, k)) continue;
        var n = parseInt(k, 10);
        var v = parseInt(raw.fail[k], 10);
        if (n >= 1 && n <= 110 && isFinite(v) && v > 0) data.fail[n] = Math.min(999, v);
      }
    }
    if (raw.off) data.off = 1;
  }
  load();

  function save() {
    LDD.safeSet(KEY, JSON.stringify(data));
  }

  function failsOf(n) {
    load();
    return data.fail[n] || 0;
  }

  function recordFail(n) {
    load();
    data.fail[n] = Math.min(999, (data.fail[n] || 0) + 1);
    save();
    return data.fail[n];
  }

  function resetFail(n) {
    load();
    if (!data.fail[n]) return false;
    delete data.fail[n];
    save();
    return true;
  }

  function offersOn() {
    load();
    return !data.off;
  }

  function setOffers(on) {
    load();
    data.off = on ? 0 : 1;
    save();
    return !!on;
  }

  function normalCampaign(sc) {
    return !!(sc && sc.campaign && sc.levelNum > 0 && !sc.crazy && !sc.weekly &&
      !(sc.bossRush && sc.bossRush.active));
  }

  function withAssist(sc) {
    return !!(normalCampaign(sc) && sc.assist);
  }

  function maxFoesFor(sc) {
    if (!sc || !sc.levelDef) return 0;
    var base = sc.levelDef.maxFoes || 4;
    return Math.max(1, base - (withAssist(sc) ? 1 : 0));
  }

  /* ------------------------------------------------------------ run start --- */

  var baseReset = GameScene.prototype.resetRun;
  GameScene.prototype.resetRun = function (daily, level, weekly) {
    var out = baseReset.apply(this, arguments);
    if (!this.campaign) {
      // leaving the campaign cancels the assist offer/effect
      assistLevel = 0;
    } else if (this.levelNum !== assistLevel) {
      assistLevel = 0;
    }
    this.assist = !!(this.campaign && this.levelNum === assistLevel && normalCampaign(this));
    this._adaptiveOffer = null;
    if (this.assist && this.levelDef) {
      var d = this.levelDef;
      var lives = Math.min(5, d.lives + 1);
      this.hitsLeft = lives;
      this.livesTotal = lives;
      this.shieldMax = LDD.shieldMax ? LDD.shieldMax() : this.shieldMax;
      this.shield = this.shieldMax;
    } else {
      this.livesTotal = 0;
    }
    if (this.assistTxt) this.assistTxt.setVisible(false);
    return out;
  };

  /* ------------------------------------------------------- win / lose hooks -- */

  var baseFail = GameScene.prototype.campaignFail;
  GameScene.prototype.campaignFail = function () {
    var live = normalCampaign(this) && !this.levelDone && this.mode === 'play';
    var out = baseFail.apply(this, arguments);
    if (live) {
      var n = this.levelNum;
      var c = recordFail(n);
      this._adaptiveOffer = {
        level: n,
        count: c,
        show: offersOn() && c >= THRESHOLD,
        dismissed: false
      };
    }
    return out;
  };

  var baseWin = GameScene.prototype.campaignWin;
  GameScene.prototype.campaignWin = function () {
    if (normalCampaign(this) && !this.levelDone && this.mode === 'play') {
      var n = this.levelNum;
      resetFail(n);
      this._adaptiveOffer = null;
      if (this.assist) {
        // the win ends this assist; next level (and any replay) is normal
        assistLevel = 0;
        // stars count lost lives: hide the bonus life from the star formula
        var real = this.hitsLeft;
        this.hitsLeft = Math.max(0, real - 1);
        var out = baseWin.apply(this, arguments);
        this.hitsLeft = real;
        return out;
      }
    }
    return baseWin.apply(this, arguments);
  };

  /* -------------------------------------------------------------- effects --- */

  var baseLevelEnemy = GameScene.prototype.spawnLevelEnemy;
  GameScene.prototype.spawnLevelEnemy = function () {
    if (withAssist(this)) {
      // -1 foe on screen: refuse a spawn while the caps are reached
      if (this.enemies && this.enemies.length >= maxFoesFor(this)) return null;
    }
    var e = baseLevelEnemy.apply(this, arguments);
    if (e && withAssist(this)) {
      e.speed = Math.min(300, (e.speed || 40) * SPEED_MUL);
    }
    return e;
  };

  /* ------------------------------------------------------------- HUD chip --- */

  function rawText(o, s) {
    if (!o) return;
    if (o._setText) { o._en = s; o._setText(s); } else o.setText(s);
  }
  function tr(s) { return LDD.t ? LDD.t(s) : s; }

  var baseCreate = GameScene.prototype.create;
  GameScene.prototype.create = function () {
    baseCreate.apply(this, arguments);
    if (this.assistTxt) return;
    this.assistTxt = this.add.text(16, 78, 'ASSIST', {
      fontFamily: LDD.MONO || 'monospace', fontSize: '9px', fontStyle: 'bold', color: '#1a0d02',
      backgroundColor: '#ff8a1f', padding: { x: 5, y: 2 }
    }).setOrigin(0, 0).setDepth(23).setVisible(false);
  };

  var baseUpdate = GameScene.prototype.update;
  GameScene.prototype.update = function () {
    var out = baseUpdate.apply(this, arguments);
    if (this.assistTxt) {
      var show = !!(this.assist && this.campaign && this.hudOn && !this.crazy &&
        (this.mode === 'play' || this.mode === 'pause'));
      if (show) rawText(this.assistTxt, tr('ASSIST'));
      this.assistTxt.setVisible(show);
    }
    return out;
  };

  /* -------------------------------------------------------------- public ---- */

  function offerFor(sc) {
    if (!sc || !sc._adaptiveOffer || !sc._adaptiveOffer.show || sc._adaptiveOffer.dismissed) return null;
    if (!normalCampaign(sc) || sc.mode !== 'over') return null;
    return sc._adaptiveOffer;
  }

  function activate(sc) {
    if (!sc || !sc._adaptiveOffer) return false;
    if (!offersOn()) return false;
    var n = sc._adaptiveOffer.level;
    assistLevel = n;
    sc._adaptiveOffer = null;
    if (sc.mode === 'play') sc.mode = 'over';
    if (sc.startLevel) sc.startLevel(n);
    else sc.startGame(false, n);
    return true;
  }

  function dismiss(sc) {
    if (sc && sc._adaptiveOffer) sc._adaptiveOffer.dismissed = true;
    return true;
  }

  LDD.adaptive = {
    KEY: KEY,
    THRESHOLD: THRESHOLD,
    SPEED_MUL: SPEED_MUL,
    fails: failsOf,
    recordFail: recordFail,
    resetFail: resetFail,
    offersOn: offersOn,
    setOffers: setOffers,
    offerFor: offerFor,
    activate: activate,
    dismiss: dismiss,
    maxFoes: maxFoesFor,
    effects: function (sc) {
      if (!withAssist(sc)) return null;
      var d = sc.levelDef;
      return {
        level: sc.levelNum,
        speedMul: SPEED_MUL,
        maxFoes: maxFoesFor(sc),
        baseMaxFoes: d.maxFoes || 4,
        lives: Math.min(5, d.lives + 1),
        baseLives: d.lives,
        time: d.time,
        kills: d.kills
      };
    },
    state: function (sc) {
      load();
      var copy = {};
      for (var k in data.fail) if (Object.prototype.hasOwnProperty.call(data.fail, k)) copy[k] = data.fail[k];
      var card = null;
      if (sc && sc._runEnd) {
        card = {
          on: !!sc._runEnd.assistOn,
          title: sc._runEnd.assistTitle ? sc._runEnd.assistTitle.text : '',
          titleVis: !!(sc._runEnd.assistTitle && sc._runEnd.assistTitle.visible),
          desc: sc._runEnd.assistDesc ? sc._runEnd.assistDesc.text : '',
          descVis: !!(sc._runEnd.assistDesc && sc._runEnd.assistDesc.visible),
          activate: !!(sc._runEnd.buttons[6] && sc._runEnd.buttons[6].visible),
          later: !!(sc._runEnd.buttons[7] && sc._runEnd.buttons[7].visible),
          activateY: sc._runEnd.buttons[6] ? sc._runEnd.buttons[6].y : 0,
          laterY: sc._runEnd.buttons[7] ? sc._runEnd.buttons[7].y : 0
        };
      }
      return {
        threshold: THRESHOLD,
        speedMul: SPEED_MUL,
        offersOn: offersOn(),
        fails: copy,
        failHere: sc && sc.levelNum ? failsOf(sc.levelNum) : 0,
        assist: !!(sc && sc.assist),
        eligible: normalCampaign(sc),
        offer: sc && sc._adaptiveOffer ? { level: sc._adaptiveOffer.level, count: sc._adaptiveOffer.count, show: sc._adaptiveOffer.show, dismissed: !!sc._adaptiveOffer.dismissed } : null,
        effects: sc ? LDD.adaptive.effects(sc) : null,
        card: card,
        badge: sc && sc.assistTxt ? { visible: !!sc.assistTxt.visible, text: sc.assistTxt.text } : null
      };
    }
  };
})(window.LDD);
