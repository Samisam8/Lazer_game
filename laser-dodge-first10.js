/* ============================================================================
 *  LASER DODGE & DASH — first 10 seconds and early reward pace
 *  - Level 1 starts at once: no briefing overlay, no intro lock.
 *  - A new player sees one short drag hint (once, saved in laserdash.firstfly.v1).
 *  - Level 1: the first foe appears near the ship at 0.3 s and dies in one hit,
 *    with extra boom, shake and flash so the first kill feels good.
 *  - Levels 1-3 only: +50 coins on every win (rookie bonus) so the first card
 *    and the first dock upgrade arrive fast. Levels 4+ are not touched.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  var FIRST_KEY = 'laserdash.firstfly.v1';
  // Mission 6 first-minute timings (seconds from the first frame of play).
  var FOE_DELAY = 1.5;   // first enemy appears at 1.5 s
  var ORB_DELAY = 3.0;   // first orb appears at 3.0 s
  var HINTS = {
    en: 'DRAG TO FLY  \u00B7  AUTO-FIRE ON',
    ar: '\u0627\u0633\u062D\u0628 \u0644\u0644\u0637\u064A\u0631\u0627\u0646  \u00B7  \u0627\u0644\u0631\u0645\u064A \u0627\u0644\u062A\u0644\u0642\u0627\u0626\u064A \u0634\u063A\u0627\u0644',
    fr: 'GLISSE POUR VOLER  \u00B7  TIR AUTO',
    es: 'ARRASTRA PARA VOLAR  \u00B7  DISPARO AUTO'
  };
  LDD.FIRST_HINT = HINTS;

  /* ------------------------------------------------------------- drag hint --- */

  function showFirstHint(sc) {
    if (LDD.safeGet(FIRST_KEY, '0') === '1') return;
    LDD.safeSet(FIRST_KEY, '1');
    if (sc._firstHint) {
      sc.tweens.killTweensOf(sc._firstHint);
      sc._firstHint.destroy(true);
      sc._firstHint = null;
    }
    // Mission 6: keep the hint small and at the bottom edge, clear of the play field.
    var layer = sc.add.container(0, (sc.uiOff || 0) + sc.H - 40).setDepth(60);
    var txt = sc.add.text(W / 2, 0, HINTS.en, {
      fontFamily: LDD.MONO, fontSize: '13px', fontStyle: 'bold', color: '#ffe9b0'
    }).setOrigin(0.5);
    var lang = LDD.lang ? LDD.lang() : 'en';
    var raw = HINTS[lang] || HINTS.en;
    if (lang !== 'en') {
      if (txt._setText) txt._setText(raw); else txt.setText(raw);
    }
    var g = sc.add.graphics();
    var pw = txt.width + 34;
    var ph = 34;
    g.fillStyle(0x1a1206, 0.88);
    g.fillRoundedRect(W / 2 - pw / 2, -ph / 2, pw, ph, 10);
    g.lineStyle(1.6, 0xffb800, 0.95);
    g.strokeRoundedRect(W / 2 - pw / 2, -ph / 2, pw, ph, 10);
    layer.add([g, txt]);
    layer.setAlpha(0);
    sc._firstHint = layer;
    sc.tweens.add({ targets: layer, alpha: 1, duration: 180 });
    sc.tweens.add({
      targets: layer, alpha: 0, delay: 2400, duration: 380,
      onComplete: function () { layer.setVisible(false); }
    });
  }

  /* ---------------------------------------------------------- instant start --- */

  var baseStartLevel = GameScene.prototype.startLevel;
  GameScene.prototype.startLevel = function (n) {
    if (this._firstHint) {
      this.tweens.killTweensOf(this._firstHint);
      this._firstHint.destroy(true);
      this._firstHint = null;
    }
    var out = baseStartLevel.apply(this, arguments);
    if (this.campaign && this.levelNum === 1) {
      this.introT = 0;
      if (typeof this.hideIntro === 'function') this.hideIntro();
      if (this.introLayer) this.introLayer.setVisible(false);
      // Piece 15: the finger tutorial replaces the old text hint on first run.
      // Both never show together; the old hint is skipped and marked as seen.
      if (LDD.tutorial && LDD.tutorial.showIfNeeded && LDD.tutorial.showIfNeeded(this)) {
        LDD.safeSet(FIRST_KEY, '1');
      } else {
        showFirstHint(this);
      }
    }
    return out;
  };

  /* ------------------------------------------------------- quick first kill --- */

  var baseReset = GameScene.prototype.resetRun;
  GameScene.prototype.resetRun = function (daily, level) {
    baseReset.call(this, daily, level);
    this._firstFoeSpawned = false;
    this._firstFoeT = 0;
    this._rookiePaid = false;
    this._firstOrbDone = false;
    // Mission 6: on level 1 the first minute is scripted: no enemy before
    // 1.5 s (the quick first foe), first orb at 3.0 s.
    if (this.campaign && this.levelNum === 1) {
      this.campSpawnT = FOE_DELAY + 1.6;
      this.orbTimer = ORB_DELAY;
    }
  };

  GameScene.prototype.spawnQuickFirstFoe = function () {
    var road = LDD.ROAD;
    var x = LDD.clamp(this.ship.x, road.x + 24, road.right - 24);
    var e = this.spawnEnemy('scout', x);
    if (!e) return null;
    e.y = this.H * 0.46;
    e.speed = 58;
    e.hp = 1;
    e.maxHp = 1;
    e.quickFirst = true;
    this.campSpawnT = 1.6;
    return e;
  };

  // Mission 6: the first orb of level 1 appears at 3.0 s just above the ship,
  // one short step to a side, so the player can grab it within a second.
  var baseSpawnOrb = GameScene.prototype.spawnOrb;
  GameScene.prototype.spawnOrb = function () {
    var before = this.orbs ? this.orbs.length : 0;
    var out = baseSpawnOrb.apply(this, arguments);
    if (this.campaign && this.levelNum === 1 && !this._firstOrbDone &&
        this.orbs && this.orbs.length > before && this.ship) {
      this._firstOrbDone = true;
      var o = this.orbs[this.orbs.length - 1];
      var road = LDD.ROAD;
      var side = this.rand && this.rand() < 0.5 ? -1 : 1;
      var off = 30 + (this.rand ? this.rand() * 26 : 12);
      o.x = LDD.clamp(this.ship.x + side * off, road.x + 22, road.right - 22);
      o.y = Math.round(this.ship.y - 150);
      o.vy = Math.max(o.vy || 0, 96);
      o.quickFirst = true;
      if (o.gold && this.goldCount > 0) { this.goldCount--; o.gold = false; o.r = 9; }
    }
    return out;
  };

  LDD.firstMinute = { foeDelay: FOE_DELAY, orbDelay: ORB_DELAY };

  var baseUpdateCampaign = GameScene.prototype.updateCampaign;
  GameScene.prototype.updateCampaign = function (dt) {
    if (this.campaign && this.levelNum === 1 && !this._firstFoeSpawned &&
        this.mode === 'play' && !this.levelDone && this.introT <= 0) {
      this._firstFoeT = (this._firstFoeT || 0) + dt;
      if (this._firstFoeT >= FOE_DELAY) {
        this._firstFoeSpawned = true;
        this.spawnQuickFirstFoe();
      }
    }
    return baseUpdateCampaign.call(this, dt);
  };

  var baseKill = GameScene.prototype.onKill;
  GameScene.prototype.onKill = function (e) {
    var out = baseKill.apply(this, arguments);
    if (e && e.quickFirst) {
      this.boom.explode(14, e.x, e.y);
      this.ringPulse(e.x, e.y, COL.gold, 14, 4, 360);
      LDD.shake(this, 150, 0.007);
      this.cameras.main.flash(90, 90, 24, 40);
    }
    return out;
  };

  /* --------------------------------------------------- early reward softening --- */

  var ROOKIE_BONUS = 50;

  var baseWin = GameScene.prototype.campaignWin;
  GameScene.prototype.campaignWin = function () {
    var wasDone = this.levelDone;
    var prevReward = this.levelReward;
    var out = baseWin.apply(this, arguments);
    if (!wasDone && this.campaign && this.levelDone && this.mode === 'over' &&
        this.levelNum >= 1 && this.levelNum <= 3 && !this._rookiePaid &&
        this.levelReward !== prevReward) {
      this._rookiePaid = true;
      this.levelReward += ROOKIE_BONUS;
      LDD.addCoins(ROOKIE_BONUS);
    }
    return out;
  };
})(window.LDD);
