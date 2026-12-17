/* ============================================================================
 *  LASER DODGE & DASH — FEEL: light haptics, music, end-of-run screen
 *  - Haptics: 10 ms per kill, 20 ms on a lost run, 8 ms on a gold orb or a
 *    level win. The VIBRATION switch in settings turns all of them off and
 *    is saved under laserdash.haptic.v1.
 *  - Music: the generated loop starts with a run and gets faster and brighter
 *    while a boss is on screen, then comes back down.
 *  - End of run: a short slow-mo, then one clear screen with the stage, the
 *    score, the best, the coins earned, and big RETRY and MENU buttons.
 *    A win also gets NEXT.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var FONT = LDD.FONT;
  var MONO = LDD.MONO;
  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  var SLOW_MS = 400;

  function scene() {
    var g = window.__lddGame;
    return g && g.scene && g.scene.scenes && g.scene.scenes[0];
  }

  /* --------------------------------------------------------------- haptics --- */

  // Every kill gives one soft 10 ms tap.
  var baseKill = GameScene.prototype.onKill;
  GameScene.prototype.onKill = function (e) {
    var was = this.mode;
    baseKill.call(this, e);
    if (e && was === 'play') LDD.haptic(10);
  };

  // A gold orb is the rare pickup: one tiny 8 ms tap.
  var baseOrb = GameScene.prototype.collectOrb;
  GameScene.prototype.collectOrb = function (orb) {
    baseOrb.call(this, orb);
    if (orb && orb.gold) LDD.haptic(8);
  };

  /* ----------------------------------------------------------------- music --- */

  function syncMusic(sc) {
    var a = sc.audio || LDD.audio;
    if (!a || !a.musicStart) return;
    var play = sc.mode === 'play' && !sc.paused && !sc.settingsOpen &&
      !sc.cardPickerOpen && !sc.introCard && !sc.gateLayer;
    if (play) {
      a.musicStart();
      a.musicBoss(!!sc.boss);
    } else {
      a.musicBoss(false);
      a.musicStop();
    }
  }

  var baseUpdate = GameScene.prototype.update;
  GameScene.prototype.update = function (time, delta) {
    baseUpdate.call(this, time, delta);
    syncMusic(this);
  };

  /* -------------------------------------------------------------- end screen --- */

  /* TACTICAL ORANGE DOCK palette for the end card. */
  var ORANGE = 0xff7b00;
  var ORANGE_HI = 0xffb347;

  function paintBtn(b) {
    var g = b.g;
    g.clear();
    if (b.style === 'primary') {
      g.fillStyle(0x1a1206, 0.55);
      g.fillRoundedRect(b.x - b.w / 2 - 3, b.y - b.h / 2 - 3, b.w + 6, b.h + 6, 18);
      g.fillStyle(0xff8a1f, 1);
      g.fillRoundedRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 15);
      g.fillStyle(ORANGE_HI, 0.85);
      g.fillRoundedRect(b.x - b.w / 2 + 3, b.y - b.h / 2 + 3, b.w - 6, b.h * 0.45, 12);
      g.lineStyle(2.5, 0xffe08a, 1);
      g.strokeRoundedRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 15);
      g.lineStyle(1, 0x7a3a00, 0.5);
      g.strokeRoundedRect(b.x - b.w / 2 + 5, b.y - b.h / 2 + 5, b.w - 10, b.h - 10, 11);
    } else if (b.style === 'secondary') {
      g.fillStyle(0x14171d, 0.98);
      g.fillRoundedRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 13);
      g.lineStyle(1.8, ORANGE, 0.75);
      g.strokeRoundedRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 13);
    } else {
      g.fillStyle(0x14171d, 0.75);
      g.fillRoundedRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 10);
      g.lineStyle(1, 0x3a4250, 0.8);
      g.strokeRoundedRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 10);
    }
  }

  function makeBtn(sc, layer, label, style, onClick) {
    var g = sc.add.graphics();
    var t = sc.add.text(W / 2, 0, label, {
      fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#f3f5f8'
    }).setOrigin(0.5);
    layer.add([g, t]);
    return { x: W / 2, y: 0, w: 300, h: 54, g: g, t: t, style: style, primary: style === 'primary', onClick: onClick, visible: true };
  }

  function starShape(g, cx, cy, r, filled) {
    g.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + (Math.PI * i) / 5;
      var rr = i % 2 === 0 ? r : r * 0.45;
      var x = cx + Math.cos(a) * rr;
      var y = cy + Math.sin(a) * rr;
      if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.closePath();
    if (filled) {
      g.fillStyle(0xffb400, 1);
      g.fillPath();
      g.lineStyle(1.2, 0xffe08a, 0.9);
      g.strokePath();
    } else {
      g.lineStyle(1.4, 0x3a4250, 1);
      g.strokePath();
    }
  }

  function buildEnd(sc) {
    if (sc._runEnd) return sc._runEnd;
    var layer = sc.add.container(0, 0).setDepth(80).setVisible(false).setAlpha(0);
    var dim = sc.add.graphics();
    dim.fillStyle(0x05070c, 0.92);
    dim.fillRect(0, -1200, W, 3000);
    var panel = sc.add.graphics();
    panel.fillStyle(0x0c0f14, 0.99);
    panel.fillRoundedRect(14, 40, W - 28, 596, 20);
    panel.lineStyle(1.8, ORANGE, 0.85);
    panel.strokeRoundedRect(14, 40, W - 28, 596, 20);
    panel.lineStyle(1, ORANGE, 0.22);
    panel.strokeRoundedRect(19, 45, W - 38, 586, 16);
    var rule = sc.add.graphics();
    rule.lineStyle(1, ORANGE, 0.35);
    rule.lineBetween(38, 140, W - 38, 140);
    layer.add([dim, panel, rule]);

    var title = sc.add.text(W / 2, 82, 'LEVEL CLEAR', {
      fontFamily: FONT, fontSize: '30px', fontStyle: 'bold', color: '#ffb347',
      shadow: { offsetX: 0, offsetY: 0, color: '#ff7b00', blur: 18, fill: true }
    }).setOrigin(0.5);
    var stage = sc.add.text(W / 2, 115, '', {
      fontFamily: MONO, fontSize: '11px', color: '#9aa4b5'
    }).setOrigin(0.5);
    var scoreTag = sc.add.text(W / 2, 160, 'SCORE', {
      fontFamily: MONO, fontSize: '10px', color: '#8a94a6'
    }).setOrigin(0.5);
    var scoreVal = sc.add.text(W / 2, 196, '0', {
      fontFamily: FONT, fontSize: '42px', fontStyle: 'bold', color: '#f3f5f8'
    }).setOrigin(0.5);
    var starsG = sc.add.graphics();
    var coinIcon = sc.add.graphics();
    var coins = sc.add.text(W / 2, 288, '', {
      fontFamily: FONT, fontSize: '18px', fontStyle: 'bold', color: '#ffd257'
    }).setOrigin(0.5);
    var best = sc.add.text(W / 2, 318, '', {
      fontFamily: MONO, fontSize: '11px', color: '#9aa4b5'
    }).setOrigin(0.5);
    var extra = sc.add.text(W / 2, 342, '', {
      fontFamily: MONO, fontSize: '11px', color: '#b6bfce'
    }).setOrigin(0.5);
    layer.add([title, stage, scoreTag, scoreVal, starsG, coinIcon, coins, best, extra]);

    var ref = { layer: layer, title: title, stage: stage, score: scoreVal, best: best, coins: coins, extra: extra, starsG: starsG, coinIcon: coinIcon, buttons: [] };
    var self = sc;

    ref.buttons.push(makeBtn(sc, layer, 'NEXT', 'primary', function () {
      hideEnd(self);
      if (self.levelNum < LDD.LEVELS.length) self.startLevel(self.levelNum + 1);
      else self.openLevels();
    }));
    ref.buttons.push(makeBtn(sc, layer, 'RETRY', 'secondary', function () {
      var camp = !!self.campaign;
      var lvl = self.levelNum;
      var daily = self.daily;
      hideEnd(self);
      if (camp && lvl) self.startLevel(lvl);
      else self.startGame(daily);
    }));
    ref.buttons.push(makeBtn(sc, layer, 'MENU', 'link', function () {
      var camp = !!self.campaign;
      hideEnd(self);
      if (camp && self.openLevels) self.openLevels();
      else self.showMenu();
    }));
    sc._runEnd = ref;
    return ref;
  }

  function placeBtn(b, style, y, w, h, size, color) {
    b.style = style;
    b.primary = style === 'primary';
    b.x = W / 2;
    b.y = y;
    b.w = w;
    b.h = h;
    b.visible = true;
    b.t.setPosition(W / 2, y);
    b.t.setFontSize(size);
    b.t.setColor(color);
    if (style === 'primary') {
      b.t.setShadow(0, 1, '#ffe08a', 0, false);
    } else {
      b.t.setShadow(0, 0, '#000000', 0, false);
    }
    b.g.setVisible(true);
    b.t.setVisible(true);
    paintBtn(b);
  }

  // Arabic DICT has no short MENU key; show its translated MAIN MENU text.
  function syncMenuLang(b) {
    var ar = !!(LDD.lang && LDD.lang() === 'ar');
    b.t._en = ar ? 'MAIN MENU' : 'MENU';
    var txt = ar ? LDD.t('MAIN MENU') : LDD.t('MENU');
    if (b.t._setText) b.t._setText(txt); else b.t.setText(txt);
  }

  function placeEnd(cfg, win, hasNext) {
    var i;
    syncMenuLang(cfg.buttons[2]);
    // hide every button first, then place only the ones this result needs
    for (i = 0; i < cfg.buttons.length; i++) {
      cfg.buttons[i].visible = false;
      cfg.buttons[i].g.setVisible(false);
      cfg.buttons[i].t.setVisible(false);
    }
    if (win && hasNext) {
      // win: big orange NEXT, smaller RETRY, small MENU link
      placeBtn(cfg.buttons[0], 'primary', 404, W - 64, 64, 24, '#1a0d00');
      placeBtn(cfg.buttons[1], 'secondary', 484, W - 64, 50, 16, '#ffd9a8');
      placeBtn(cfg.buttons[2], 'link', 552, 170, 38, 12.5, '#9aa4b5');
    } else {
      // loss (or last level): big orange RETRY, wide MENU secondary
      placeBtn(cfg.buttons[1], 'primary', 404, W - 64, 64, 24, '#1a0d00');
      placeBtn(cfg.buttons[2], 'secondary', 488, W - 64, 50, 16, '#ffd9a8');
    }
  }

  function hideEnd(sc) {
    if (!sc) return;
    sc._endSeq = (sc._endSeq || 0) + 1;
    if (sc._endTimer) { clearTimeout(sc._endTimer); sc._endTimer = 0; }
    sc._runEndActive = false;
    sc._slowEnd = 0;
    if (sc._runEnd) {
      sc.tweens.killTweensOf(sc._runEnd.layer);
      sc._runEnd.layer.setVisible(false).setAlpha(0);
    }
    sc.tweens.timeScale = 1;
  }

  function showEnd(sc, win, reason) {
    var cfg = buildEnd(sc);
    var camp = !!sc.campaign && sc.levelNum > 0;
    var d = sc.levelDef;
    var last = camp && d && d.n >= LDD.LEVELS.length;
    var hasNext = win && camp && !last;
    var bestVal = 0;
    var coinVal = 0;
    var extraText = '';

    if (win) {
      cfg.title.setText(last ? 'CAMPAIGN COMPLETE' : 'LEVEL CLEAR').setColor('#ffb347');
      cfg.title.setShadow(0, 0, '#ff7b00', 18, true);
      if (camp) {
        var lb = LDD.levelBest ? LDD.levelBest(d.n) : null;
        bestVal = Math.max(sc.score, lb ? lb.s : 0);
        coinVal = sc.levelReward || 0;
        extraText = Math.min(sc.kills, d.kills) + '/' + d.kills;
      } else {
        bestVal = sc.best || 0;
        coinVal = Math.floor(sc.score / (LDD.COIN_DIV || 160)) + (sc.coinsRun || 0);
        extraText = 'WAVE ' + sc.wave + '  \u00B7  ' + sc.kills + ' KILLS';
      }
    } else {
      cfg.title.setText(camp ? (reason === 'time' ? 'OUT OF TIME' : 'SHIP DOWN') : 'GAME OVER')
        .setColor('#ff6b5c');
      cfg.title.setShadow(0, 0, '#ff3b2f', 18, true);
      if (camp) {
        var lb2 = LDD.levelBest ? LDD.levelBest(d.n) : null;
        bestVal = Math.max(sc.score, lb2 ? lb2.s : 0);
        coinVal = sc.coinsRun || 0;
        extraText = Math.min(sc.kills, d.kills) + '/' + d.kills;
      } else {
        bestVal = sc.best || 0;
        coinVal = Math.floor(sc.score / (LDD.COIN_DIV || 160)) + (sc.coinsRun || 0);
        extraText = 'WAVE ' + sc.wave + '  \u00B7  ' + sc.kills + ' KILLS';
      }
    }

    cfg.stage.setText(camp ? LDD.t('STAGE') + ' ' + d.n + ' \u00B7 ' + d.name : LDD.t('ENDLESS'));
    cfg.score.setText(LDD.fmt(sc.score));
    cfg.best.setText(LDD.t('BEST') + ' ' + LDD.fmt(bestVal));
    cfg.coins.setText(LDD.t('COINS') + ' +' + LDD.fmt(coinVal));
    cfg.extra.setText(extraText);

    // three stars: filled by the stars earned on a campaign win
    var got = (win && camp) ? (sc.levelStars || 0) : 0;
    cfg.starsG.clear();
    for (var s = 0; s < 3; s++) {
      starShape(cfg.starsG, W / 2 + (s - 1) * 44, 248, 13, s < got);
    }
    // gold coin icon beside the coins earned
    cfg.coinIcon.clear();
    var cx = W / 2 - cfg.coins.width / 2 - 16;
    cfg.coinIcon.fillStyle(0xffb400, 1);
    cfg.coinIcon.fillCircle(cx, 288, 7.5);
    cfg.coinIcon.lineStyle(1.4, 0xffe08a, 1);
    cfg.coinIcon.strokeCircle(cx, 288, 7.5);
    cfg.coinIcon.lineStyle(1.2, 0x8a5a00, 0.9);
    cfg.coinIcon.strokeCircle(cx, 288, 3.6);

    // old canvas panels stay out of the way
    if (sc.overLayer) sc.overLayer.setVisible(false).setAlpha(0);
    if (sc.resultLayer) sc.resultLayer.setVisible(false).setAlpha(0);
    sc.setGroup('over', false);
    sc.setGroup('result', false);
    sc.setHudVisible(false);

    placeEnd(cfg, win, hasNext);
    cfg.layer.y = sc.uiOff || 0;
    cfg.layer.setVisible(true).setAlpha(0);
    sc.tweens.timeScale = 1;
    sc.tweens.killTweensOf(cfg.layer);
    sc.tweens.add({ targets: cfg.layer, alpha: 1, duration: 200 });
    sc._runEndActive = true;
    sc._runEndShownAt = (window.performance && performance.now) ? performance.now() : Date.now();
    sc._slowEnd = 0;
    sc.drawTop();
  }

  function scheduleEnd(sc, win, reason) {
    hideEnd(sc);
    var seq = sc._endSeq;
    if (!win) {
      // short slow-mo: flourishes fade slowly, then the screen comes in
      sc._slowEnd = 1;
      sc.tweens.timeScale = 0.3;
    }
    var wait = win ? 220 : SLOW_MS;
    // wall-clock timer: the screen always comes in after the same short beat
    sc._endTimer = setTimeout(function () {
      sc._endTimer = 0;
      if (sc._endSeq !== seq) return;
      if (sc.mode !== 'over') return;
      showEnd(sc, win, reason);
    }, wait);
  }

  // Endless death goes through showOverButtons.
  GameScene.prototype.showOverButtons = function () {
    if (this.overLayer) this.overLayer.setVisible(false).setAlpha(0);
    this.setGroup('over', false);
    LDD.haptic(20);
    scheduleEnd(this, false, '');
  };

  // Campaign win and fail both go through showLevelResult.
  var baseResult = GameScene.prototype.showLevelResult;
  GameScene.prototype.showLevelResult = function (win, reason) {
    // Mute the old long buzzes from the level panel; this file owns the
    // haptics now: 8 ms on a win, 20 ms on a lost run.
    var savedHaptic = LDD.haptic;
    LDD.haptic = function () {};
    try {
      baseResult.call(this, win, reason);
    } finally {
      LDD.haptic = savedHaptic;
    }
    if (!this.campaign || !this.levelDef) return;
    if (this.resultLayer) this.resultLayer.setVisible(false).setAlpha(0);
    this.setGroup('result', false);
    LDD.haptic(win ? 8 : 20);
    scheduleEnd(this, !!win, reason || '');
  };

  // Our buttons are hit-tested here, so hidden canvas buttons cannot fire.
  GameScene.prototype.clickButtons = function (p, off) {
    var sc = this;
    var cfg = sc._runEnd;
    if (!sc._runEndActive || !cfg || !cfg.layer.visible) return false;
    var py = p.y - (off || 0);
    for (var i = 0; i < cfg.buttons.length; i++) {
      var b = cfg.buttons[i];
      if (!b.visible) continue;
      if (Math.abs(p.x - b.x) <= b.w / 2 && Math.abs(py - b.y) <= b.h / 2) {
        if (LDD.audio && LDD.audio.ui) LDD.audio.ui();
        b.onClick();
        return true;
      }
    }
    return true;
  };

  // Leaving the screen always clears the end layer.
  var baseStartGame = GameScene.prototype.startGame;
  GameScene.prototype.startGame = function () {
    hideEnd(this);
    return baseStartGame.apply(this, arguments);
  };
  var baseStartLevel = GameScene.prototype.startLevel;
  GameScene.prototype.startLevel = function () {
    hideEnd(this);
    return baseStartLevel.apply(this, arguments);
  };
  var baseShowMenu = GameScene.prototype.showMenu;
  GameScene.prototype.showMenu = function () {
    hideEnd(this);
    return baseShowMenu.apply(this, arguments);
  };

  var baseLayout = GameScene.prototype.layout;
  GameScene.prototype.layout = function () {
    baseLayout.call(this);
    if (this._runEnd) this._runEnd.layer.y = this.uiOff || 0;
  };

  /* ------------------------------------------------------------------- api --- */

  LDD.feel = {
    haptic: function (ms) { LDD.haptic(ms); },
    hapticOn: function () { return LDD.hapticOn ? LDD.hapticOn() : true; },
    setHaptic: function (on) { if (LDD.setHaptic) LDD.setHaptic(!!on); },
    music: function () { return LDD.audio && LDD.audio.musicState ? LDD.audio.musicState() : null; },
    endState: function () {
      var sc = scene();
      var cfg = sc && sc._runEnd;
      if (!sc || !cfg) return { active: false, visible: false };
      return {
        active: !!sc._runEndActive,
        visible: !!cfg.layer.visible,
        title: cfg.title.text,
        stage: cfg.stage.text,
        score: cfg.score.text,
        best: cfg.best.text,
        coins: cfg.coins.text,
        extra: cfg.extra.text,
        slowTweens: sc.tweens.timeScale,
        buttons: cfg.buttons.map(function (b) {
          return { label: b.t.text, x: b.x, y: b.y, w: b.w, h: b.h, visible: b.visible };
        })
      };
    },
    show: function (win, reason) {
      var sc = scene();
      if (sc) showEnd(sc, !!win, reason || '');
    }
  };
})(window.LDD);
