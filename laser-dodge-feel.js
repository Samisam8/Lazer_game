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

  var SLOW_MS = 350;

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
    if (b.style === 'double') {
      if (b.disabled) {
        g.fillStyle(0x14171d, 0.9);
        g.fillRoundedRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 13);
        g.lineStyle(1.4, 0x3a4250, 0.8);
        g.strokeRoundedRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 13);
        return;
      }
      g.fillStyle(0x1a1206, 0.92);
      g.fillRoundedRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 13);
      g.fillStyle(0xffb700, 0.14);
      g.fillRoundedRect(b.x - b.w / 2 + 2, b.y - b.h / 2 + 2, b.w - 4, b.h * 0.45, 10);
      g.lineStyle(1.8, 0xffb700, 0.95);
      g.strokeRoundedRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 13);
      return;
    }
    if (b.style === 'revive') {
      if (b.disabled) {
        g.fillStyle(0x14171d, 0.9);
        g.fillRoundedRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 13);
        g.lineStyle(1.4, 0x3a4250, 0.8);
        g.strokeRoundedRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 13);
        return;
      }
      // orange dock style: dark glass with an orange rim and a soft top highlight
      g.fillStyle(0x1c0f04, 0.95);
      g.fillRoundedRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 13);
      g.fillStyle(ORANGE, 0.2);
      g.fillRoundedRect(b.x - b.w / 2 + 2, b.y - b.h / 2 + 2, b.w - 4, b.h * 0.45, 10);
      g.lineStyle(1.9, 0xff9a3c, 0.98);
      g.strokeRoundedRect(b.x - b.w / 2, b.y - b.h / 2, b.w, b.h, 13);
      g.lineStyle(1, 0xffe08a, 0.35);
      g.strokeRoundedRect(b.x - b.w / 2 + 4, b.y - b.h / 2 + 4, b.w - 8, b.h - 8, 10);
      return;
    }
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
    rule.lineBetween(38, 145, W - 38, 145);
    layer.add([dim, panel, rule]);

    var title = sc.add.text(W / 2, 82, 'LEVEL CLEAR', {
      fontFamily: FONT, fontSize: '30px', fontStyle: 'bold', color: '#ffb347',
      shadow: { offsetX: 0, offsetY: 0, color: '#ff7b00', blur: 18, fill: true }
    }).setOrigin(0.5);
    var stage = sc.add.text(W / 2, 111, '', {
      fontFamily: MONO, fontSize: '11px', color: '#9aa4b5'
    }).setOrigin(0.5);
    // Mission 6: one real goal line under the stage (next stage / unlock / next goal)
    var goalT = sc.add.text(W / 2, 131, '', {
      fontFamily: MONO, fontSize: '9.5px', fontStyle: 'bold', color: '#ffd9a8'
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
    // hidden star row (piece 26): one line under the run stats, campaign only
    var hiddenStarG = sc.add.graphics();
    var hiddenTxt = sc.add.text(W / 2, 360, '', {
      fontFamily: MONO, fontSize: '9.5px', fontStyle: 'bold', color: '#8a94a6'
    }).setOrigin(0.5).setVisible(false);
    // assist card (piece 27): optional easier version after 3 fails, loss only
    var assistG = sc.add.graphics();
    var assistTitle = sc.add.text(W / 2, 381, 'ASSIST MODE', {
      fontFamily: MONO, fontSize: '11px', fontStyle: 'bold', color: '#ffb347'
    }).setOrigin(0.5).setVisible(false);
    var assistDesc = sc.add.text(W / 2, 394, '', {
      fontFamily: MONO, fontSize: '8.5px', color: '#9aa4b5'
    }).setOrigin(0.5).setVisible(false);
    // ghost rival line (piece 28): daily challenge only, under the run stats
    var ghostTxt = sc.add.text(W / 2, 360, '', {
      fontFamily: MONO, fontSize: '10px', fontStyle: 'bold', color: '#9dff6b'
    }).setOrigin(0.5).setVisible(false);
    layer.add([title, stage, goalT, scoreTag, scoreVal, starsG, coinIcon, coins, best, extra, hiddenStarG, hiddenTxt, assistG, assistTitle, assistDesc, ghostTxt]);

    var crazy = sc.add.text(W - 42, 62, 'CRAZY \u00D71.5', {
      fontFamily: MONO, fontSize: '9px', fontStyle: 'bold', color: '#1a0d02',
      backgroundColor: '#ffb347', padding: { x: 5, y: 2 }
    }).setOrigin(1, 0.5).setVisible(false);
    layer.add(crazy);
    var ref = { layer: layer, title: title, stage: stage, goalT: goalT, goalInfo: null, goalEn: '', score: scoreVal, best: best, coins: coins, extra: extra, starsG: starsG, coinIcon: coinIcon, hiddenStarG: hiddenStarG, hiddenTxt: hiddenTxt, hiddenOn: false, assistG: assistG, assistTitle: assistTitle, assistDesc: assistDesc, assistOn: false, ghostTxt: ghostTxt, ghostOn: false, ghostKey: '', layout: null, buttons: [], crazy: crazy };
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
      var weekly = self.weekly;
      hideEnd(self);
      if (camp && lvl) self.startLevel(lvl);
      else if (weekly && self.startWeekly) self.startWeekly();
      else self.startGame(daily);
    }));
    ref.buttons.push(makeBtn(sc, layer, 'MENU', 'link', function () {
      var camp = !!self.campaign;
      hideEnd(self);
      if (camp && self.openLevels) self.openLevels();
      else self.showMenu();
    }));
    ref.buttons.push(makeBtn(sc, layer, 'DOUBLE COINS \u00D72', 'double', function () {
      onDouble(self);
    }));
    ref.buttons.push(makeBtn(sc, layer, 'SHARE', 'secondary', function () {
      if (LDD.share && LDD.share.score) LDD.share.score(self);
    }));
    ref.shareIcon = sc.add.graphics();
    ref.shareIconOn = false;
    layer.add(ref.shareIcon);
    ref.buttons.push(makeBtn(sc, layer, 'REVIVE', 'revive', function () {
      onRevive(self);
    }));
    ref.reviveIcon = sc.add.graphics();
    ref.reviveIconOn = false;
    layer.add(ref.reviveIcon);
    // [6] ACTIVATE and [7] LATER: the two buttons inside the assist card
    ref.buttons.push(makeBtn(sc, layer, 'ACTIVATE', 'revive', function () {
      activateAssist(self);
    }));
    ref.buttons.push(makeBtn(sc, layer, 'LATER', 'secondary', function () {
      dismissAssist(self);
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

  // Small share glyph (three linked dots) to the left of the SHARE SCORE label.
  function drawShareIcon(cfg) {
    var b = cfg.buttons[4];
    var g = cfg.shareIcon;
    if (!g) return;
    g.clear();
    cfg.shareIconOn = false;
    if (!b || !b.visible) return;
    var tw = b.t.width || 120;
    var cx = b.t.x - tw / 2 - 18;
    var cy = b.y;
    var col = 0xffd9a8;
    g.lineStyle(2, col, 0.9);
    g.fillStyle(col, 0.95);
    var ax = cx - 6, ay = cy, bx = cx + 6, by = cy - 7, dy = cy + 7;
    g.lineBetween(ax, ay, bx, by);
    g.lineBetween(ax, ay, bx, dy);
    g.fillCircle(ax, ay, 3);
    g.fillCircle(bx, by, 3);
    g.fillCircle(bx, dy, 3);
    cfg.shareIconOn = true;
  }

  function placeShare(cfg, y, w, h, size) {
    placeBtn(cfg.buttons[4], 'secondary', y, w, h, size, '#ffd9a8');
    cfg.buttons[4].t.x = W / 2 + 10;
    drawShareIcon(cfg);
  }

  LDD.syncShareIcon = function (sc) {
    if (sc && sc._runEnd) drawShareIcon(sc._runEnd);
  };

  // Small "ad" glyph (a video frame with a play triangle) left of the REVIVE label.
  function drawReviveIcon(cfg) {
    var b = cfg.buttons[5];
    var g = cfg.reviveIcon;
    if (!g) return;
    g.clear();
    cfg.reviveIconOn = false;
    if (!b || !b.visible) return;
    var tw = b.t.width || 100;
    var cx = b.t.x - tw / 2 - 21;
    var cy = b.y;
    var col = b.disabled ? 0x7b8494 : 0xffd9a8;
    g.lineStyle(1.9, col, 0.95);
    g.strokeRoundedRect(cx - 9, cy - 6.5, 18, 13, 3);
    g.fillStyle(col, 0.95);
    g.fillTriangle(cx - 2.5, cy - 3.5, cx - 2.5, cy + 3.5, cx + 4, cy);
    cfg.reviveIconOn = true;
  }

  function placeRevive(cfg, y, w, h, size, disabled) {
    var b = cfg.buttons[5];
    b.disabled = !!disabled;
    placeBtn(b, 'revive', y, w, h, size, disabled ? '#7b8494' : '#ffd9a8');
    b.t.x = W / 2 + 10;
    paintBtn(b);
    drawReviveIcon(cfg);
  }

  // Hidden star line on the end card: condition text always, gold star + short
  // pop when earned (steady and silent pop animation when reduce-flash is on).
  function paintHidden(sc, cfg, hs) {
    var g = cfg.hiddenStarG, t = cfg.hiddenTxt;
    if (!g || !t) return;
    g.clear();
    if (!hs) { cfg.hiddenOn = false; t.setVisible(false).setScale(1).setAlpha(1); return; }
    var tFn = LDD.t || function (s) { return s; };
    var earned = !!hs.passed;
    var txt = (earned ? '\u2605 ' : '? ') + tFn('HIDDEN STAR') + ' \u00B7 ' + hs.text;
    if (t._setText) { t._en = txt; t._setText(txt); } else t.setText(txt);
    t.setColor(earned ? '#ffd257' : '#8a94a6');
    t.setPosition(W / 2, 360).setOrigin(0.5).setVisible(true);
    // small star / ring left of the line
    var tw = t.width || 220;
    var sx = Math.max(24, W / 2 - tw / 2 - 10);
    if (earned) {
      starShape(g, sx, 360, 6, true);
    } else {
      g.lineStyle(1.3, 0x5f7385, 0.9);
      g.strokeCircle(sx, 360, 5.4);
    }
    var calm = !!(LDD.reduceFlashOn && LDD.reduceFlashOn());
    cfg.hiddenOn = true;
    if (earned && !calm) {
      t.setScale(1.35).setAlpha(0.15);
      sc.tweens.add({ targets: t, scale: 1, alpha: 1, duration: 280, ease: 'Back.easeOut' });
      if (LDD.audio && LDD.audio.power) LDD.audio.power();
    } else {
      t.setScale(1).setAlpha(1);
      if (earned && LDD.audio && LDD.audio.power) LDD.audio.power();
    }
  }

  // ASSIST card (piece 27): dock-style small card over the loss buttons.
  function setCardText(t, s) {
    if (!t) return;
    if (t._setText) { t._en = s; t._setText(s); } else t.setText(s);
  }

  function paintAssist(sc, cfg, offer) {
    var g = cfg.assistG, t = cfg.assistTitle, d = cfg.assistDesc;
    if (!g) return;
    g.clear();
    if (!offer) {
      cfg.assistOn = false;
      if (t) t.setVisible(false);
      if (d) d.setVisible(false);
      return;
    }
    var tr = LDD.t || function (s) { return s; };
    g.fillStyle(0x1a1206, 0.94);
    g.fillRoundedRect(32, 368, W - 64, 88, 13);
    g.lineStyle(1.6, ORANGE, 0.9);
    g.strokeRoundedRect(32, 368, W - 64, 88, 13);
    g.lineStyle(1, ORANGE_HI, 0.25);
    g.strokeRoundedRect(37, 373, W - 74, 78, 10);
    setCardText(t, tr('ASSIST MODE'));
    setCardText(d, tr('EASIER VERSION OF THIS LEVEL'));
    if (t) t.setPosition(W / 2, 385).setVisible(true);
    if (d) d.setPosition(W / 2, 400).setVisible(true);
    cfg.assistOn = true;
  }

  // GHOST line (piece 28): daily result, text is translated through the i18n dictionary.
  function paintGhost(sc, cfg, info) {
    var t = cfg.ghostTxt;
    if (!t) return;
    if (!info || !info.on) {
      cfg.ghostOn = false;
      cfg.ghostKey = '';
      t.setVisible(false);
      return;
    }
    var tFn = LDD.t || function (s) { return s; };
    var txt = tFn(info.key);
    if (t._setText) { t._en = info.key; t._setText(txt); } else t.setText(txt);
    t.setColor(info.color || '#8a94a6').setPosition(W / 2, 360).setOrigin(0.5).setVisible(true);
    cfg.ghostOn = true;
    cfg.ghostKey = info.key;
  }

  function dismissAssist(sc) {
    var cfg = sc && sc._runEnd;
    if (LDD.adaptive && LDD.adaptive.dismiss) LDD.adaptive.dismiss(sc);
    if (!cfg || !cfg.assistOn) return;
    paintAssist(sc, cfg, null);
    var a = cfg.layout || {};
    placeEnd(cfg, a.win, a.hasNext, a.showDouble, a.showRevive, a.dy, false);
  }

  function activateAssist(sc) {
    if (!(LDD.adaptive && LDD.adaptive.activate)) return;
    hideEnd(sc);
    resetRevive(sc);
    LDD.adaptive.activate(sc);
  }

  function placeEnd(cfg, win, hasNext, showDouble, showRevive, dy, offer) {
    var i;
    var oy = dy || 0;
    syncMenuLang(cfg.buttons[2]);
    // hide every button first, then place only the ones this result needs
    for (i = 0; i < cfg.buttons.length; i++) {
      cfg.buttons[i].visible = false;
      cfg.buttons[i].g.setVisible(false);
      cfg.buttons[i].t.setVisible(false);
    }
    if (cfg.shareIcon) cfg.shareIcon.clear();
    cfg.shareIconOn = false;
    if (cfg.reviveIcon) cfg.reviveIcon.clear();
    cfg.reviveIconOn = false;
    if (offer && !win) {
      // loss with the assist offer: card on top of a clear column of buttons;
      // REVIVE stays first (most important), then RETRY, DOUBLE, SHARE, MENU.
      var rvOff2 = !!(cfg.buttons[5] && cfg.buttons[5].disabled);
      if (showRevive) {
        placeRevive(cfg, 482, W - 64, 40, 15, rvOff2);
        placeBtn(cfg.buttons[1], 'secondary', 516, W - 64, 28, 12.5, '#ffd9a8');
        if (showDouble) {
          placeBtn(cfg.buttons[3], 'double', 542, W - 64, 22, 11.5, '#ffd257');
          placeShare(cfg, 566, W - 64, 22, 11);
          placeBtn(cfg.buttons[2], 'secondary', 594, W - 64, 30, 13, '#ffd9a8');
        } else {
          placeShare(cfg, 540, W - 64, 28, 12);
          placeBtn(cfg.buttons[2], 'secondary', 575, W - 64, 34, 14, '#ffd9a8');
        }
      } else {
        placeBtn(cfg.buttons[1], 'primary', 484, W - 64, 50, 20, '#1a0d00');
        if (showDouble) {
          placeBtn(cfg.buttons[3], 'double', 533, W - 64, 26, 12, '#ffd257');
          placeShare(cfg, 558, W - 64, 26, 11.5);
          placeBtn(cfg.buttons[2], 'secondary', 589, W - 64, 32, 13, '#ffd9a8');
        } else {
          placeShare(cfg, 538, W - 64, 30, 12.5);
          placeBtn(cfg.buttons[2], 'secondary', 576, W - 64, 34, 14, '#ffd9a8');
        }
      }
      // the two buttons inside the card
      placeBtn(cfg.buttons[6], 'revive', 434, 144, 24, 11, '#ffd9a8');
      cfg.buttons[6].x = W / 2 - 64;
      cfg.buttons[6].t.x = W / 2 - 64;
      placeBtn(cfg.buttons[7], 'secondary', 434, 104, 24, 11, '#9aa4b5');
      cfg.buttons[7].x = W / 2 + 68;
      cfg.buttons[7].t.x = W / 2 + 68;
      return;
    }
    if (win && hasNext) {
      if (showDouble) {
        // win + rewarded ad: NEXT, RETRY, DOUBLE COINS (>= 44 px tall), SHARE, MENU link
        placeBtn(cfg.buttons[0], 'primary', 386 + oy, W - 64, 56, 22, '#1a0d00');
        placeBtn(cfg.buttons[1], 'secondary', 444 + oy, W - 64, 40, 15, '#ffd9a8');
        placeBtn(cfg.buttons[3], 'double', 490 + oy, W - 64, 44, 16, '#ffd257');
        placeShare(cfg, 532 + oy, W - 64, 36, 13.5);
        placeBtn(cfg.buttons[2], 'link', 578 + oy, 170, 30, 12, '#9aa4b5');
      } else {
        // win: big orange NEXT, RETRY, small MENU link on its old row, SHARE below
        placeBtn(cfg.buttons[0], 'primary', 404 + oy, W - 64, 60, 24, '#1a0d00');
        placeBtn(cfg.buttons[1], 'secondary', 484 + oy, W - 64, 46, 16, '#ffd9a8');
        placeBtn(cfg.buttons[2], 'link', 552 + oy, 170, 34, 12.5, '#9aa4b5');
        placeShare(cfg, 598 + oy, W - 64, 42, 14.5);
      }
    } else if (showRevive) {
      // loss with revive offered: RETRY, REVIVE (orange dock), DOUBLE COINS, SHARE, MENU
      var rvOff = !!(cfg.buttons[5] && cfg.buttons[5].disabled);
      placeBtn(cfg.buttons[1], 'primary', 385 + oy, W - 64, 56, 22, '#1a0d00');
      if (showDouble) {
        placeRevive(cfg, 440 + oy, W - 64, 42, 15.5, rvOff);
        placeBtn(cfg.buttons[3], 'double', 487 + oy, W - 64, 36, 14.5, '#ffd257');
        placeShare(cfg, 527 + oy, W - 64, 36, 13.5);
        placeBtn(cfg.buttons[2], 'secondary', 577 + oy, W - 64, 48, 16, '#ffd9a8');
      } else {
        placeRevive(cfg, 444 + oy, W - 64, 44, 16, rvOff);
        placeShare(cfg, 496 + oy, W - 64, 40, 14);
        placeBtn(cfg.buttons[2], 'secondary', 546 + oy, W - 64, 48, 16, '#ffd9a8');
      }
    } else if (showDouble) {
      // loss (or last level) + rewarded ad: RETRY, DOUBLE COINS, SHARE, MENU
      placeBtn(cfg.buttons[1], 'primary', 388 + oy, W - 64, 58, 22, '#1a0d00');
      placeBtn(cfg.buttons[3], 'double', 448 + oy, W - 64, 42, 15.5, '#ffd257');
      placeShare(cfg, 494 + oy, W - 64, 40, 14);
      placeBtn(cfg.buttons[2], 'secondary', 540 + oy, W - 64, 48, 16, '#ffd9a8');
    } else {
      // loss (or last level): big orange RETRY, SHARE, wide MENU secondary
      placeBtn(cfg.buttons[1], 'primary', 404 + oy, W - 64, 58, 23, '#1a0d00');
      placeShare(cfg, 472 + oy, W - 64, 44, 15);
      placeBtn(cfg.buttons[2], 'secondary', 530 + oy, W - 64, 48, 16, '#ffd9a8');
    }
  }

  function setBtnText(t, en) {
    t._en = en;
    var txt = LDD.t ? LDD.t(en) : en;
    if (t._setText) t._setText(txt); else t.setText(txt);
  }

  function drawCoinIcon(cfg) {
    cfg.coinIcon.clear();
    var cx = W / 2 - cfg.coins.width / 2 - 16;
    cfg.coinIcon.fillStyle(0xffb400, 1);
    cfg.coinIcon.fillCircle(cx, 288, 7.5);
    cfg.coinIcon.lineStyle(1.4, 0xffe08a, 1);
    cfg.coinIcon.strokeCircle(cx, 288, 7.5);
    cfg.coinIcon.lineStyle(1.2, 0x8a5a00, 0.9);
    cfg.coinIcon.strokeCircle(cx, 288, 3.6);
  }

  function hideDouble(cfg) {
    var b = cfg.buttons[3];
    b.visible = false;
    b.g.setVisible(false);
    b.t.setVisible(false);
  }

  function claimDouble(sc, cfg) {
    if (sc._doubleDone) return;
    var extra = cfg.coinVal || 0;
    sc._doubleDone = true;
    sc._doubleExtra = extra;
    // the single-run DOUBLE COINS extra is not boosted again by the coin booster
    if (extra > 0) LDD.addCoins(extra, { noBoost: true });
    cfg.coins.setText(LDD.t('COINS') + ' +' + LDD.fmt(extra * 2));
    drawCoinIcon(cfg);
    var b = cfg.buttons[3];
    b.disabled = true;
    setBtnText(b.t, 'DOUBLED \u2713');
    b.t.setColor('#9aa4b5');
    paintBtn(b);
    if (sc.showPopup) sc.showPopup(W / 2, 300, '+' + LDD.fmt(extra), COL.gold);
    if (sc.coinsText) sc.coinsText.setText('COINS ' + ((sc.coinsRun || 0) + LDD.profile.coins));
    if (LDD.audio && LDD.audio.coin) LDD.audio.coin();
  }

  function onDouble(sc) {
    var cfg = sc._runEnd;
    if (!cfg || !cfg.layer.visible || !sc._runEndActive) return;
    if (sc._doubleDone || sc._doubleBusy) return;
    if (!(LDD.ads && LDD.ads.rewardedAvailable && LDD.ads.rewardedAvailable())) {
      hideDouble(cfg);
      return;
    }
    sc._doubleBusy = true;
    var b = cfg.buttons[3];
    b.disabled = true;
    paintBtn(b);
    LDD.ads.rewarded('double_coins').then(function (ok) {
      sc._doubleBusy = false;
      if (!sc._runEnd || sc._runEnd !== cfg || !sc._runEndActive || !cfg.layer.visible) return;
      if (ok) {
        claimDouble(sc, cfg);
      } else {
        b.disabled = false;
        paintBtn(b);
        if (!(LDD.ads && LDD.ads.rewardedAvailable && LDD.ads.rewardedAvailable())) hideDouble(cfg);
      }
    });
  }

  /* --------------------------------------------------------------- revive --- */

  // One rewarded revive per run: only on a campaign stage lost by lives (a
  // time-out has nothing to come back to, endless has no lives). The first
  // successful revive sets laserdash.revive.v1 so the option is unlocked for
  // every later run (meta progress). A dismissed or rejected ad keeps the run
  // as it was and uses up the single try for that run.
  var REVIVE_KEY = 'laserdash.revive.v1';

  function resetRevive(sc) {
    sc._reviveTried = false;
    sc._reviveBusy = false;
    sc._reviveDone = false;
    sc._reviveBanked = 0;
  }

  function reviveAvailable() {
    return !!(LDD.ads && LDD.ads.rewardedAvailable && LDD.ads.rewardedAvailable());
  }

  function reviveOffered(sc, win) {
    if (win || !sc.campaign || !sc.levelDef) return false;
    if ((sc._failReason || 'lives') !== 'lives') return false;
    if (sc._reviveTried || sc._reviveDone) return false;
    return reviveAvailable();
  }

  function onRevive(sc) {
    var cfg = sc._runEnd;
    if (!cfg || !cfg.layer.visible || !sc._runEndActive) return;
    if (sc._reviveBusy || sc._reviveTried || sc._reviveDone) return;
    if (!sc.campaign || !sc.levelDef) return;
    if (!reviveAvailable()) return;
    sc._reviveBusy = true;
    sc._reviveTried = true;
    var b = cfg.buttons[5];
    b.disabled = true;
    paintBtn(b);
    drawReviveIcon(cfg);
    LDD.ads.rewarded('revive').then(function (ok) {
      sc._reviveBusy = false;
      if (!sc._runEnd || sc._runEnd !== cfg || !sc._runEndActive || !cfg.layer.visible || sc.mode !== 'over') return;
      if (ok) {
        sc._reviveDone = true;
        sc._reviveCount = (sc._reviveCount || 0) + 1;
        LDD.safeSet(REVIVE_KEY, '1');
        applyRevive(sc);
      } else {
        // dismissed or rejected: stay on the loss card, no penalty
        sc._reviveFailed = true;
        b.disabled = true;
        paintBtn(b);
        drawReviveIcon(cfg);
      }
    });
  }

  function applyRevive(sc) {
    hideEnd(sc);
    if (sc.overLayer) sc.overLayer.setVisible(false).setAlpha(0);
    if (sc.resultLayer) sc.resultLayer.setVisible(false).setAlpha(0);
    if (sc.cardPickerOpen && sc.hideCardPicker) sc.hideCardPicker();
    var d = sc.levelDef;
    // campaignFail already banked the run coins; take them back so the run
    // can bank them once when it really ends
    if (sc._reviveBanked) {
      var banked = sc._reviveBanked;
      sc._reviveBanked = 0;
      if (LDD.profile && typeof LDD.profile.coins === 'number') {
        LDD.profile.coins = Math.max(0, LDD.profile.coins - banked);
        if (LDD.saveProfile) LDD.saveProfile();
      }
      if (sc.coinsText) sc.coinsText.setText('COINS ' + ((sc.coinsRun || 0) + LDD.profile.coins));
    }
    // back to the same stage: score, kills, wave, timer and coins stay
    sc.levelDone = false;
    sc.mode = 'play';
    sc.pointer.active = true;
    sc.fireHeld = false;
    sc.movePointerId = -1;
    sc.firePointerId = -1;
    sc.hitsLeft = d.lives * 0.5;
    sc.shield = (sc.shieldMax || LDD.shieldMax()) * 0.5;
    sc.invulnMs = LDD.INVULN * 1000;
    // one extra shield charge right after coming back
    sc.power = sc.power || { triple: 0, shield: 0, magnet: 0, slow: 0 };
    sc.power.shield = Math.max(sc.power.shield || 0, 1);
    sc.borderFlash = 0;
    if (sc.ship) {
      sc.ship.setVisible(true);
      if (sc.ship.setAlpha) sc.ship.setAlpha(1);
    }
    sc.setHudVisible(true);
    if (sc.ringPulse) sc.ringPulse(sc.ship.x, sc.ship.y, COL.gold, 18, 4.2, 520);
    if (sc.showPopup) sc.showPopup(sc.ship.x, sc.ship.y - 40, LDD.t ? LDD.t('REVIVED') : 'REVIVED', COL.gold);
    LDD.shake(sc, 90, 0.004);
    LDD.haptic(12);
    var a = sc.audio || LDD.audio;
    if (a && a.power) a.power();
    if (LDD.ads && LDD.ads.start) LDD.ads.start();
    sc.drawTop();
  }

  // Record how many run coins campaignFail banked, so a revive can give them back.
  var baseCampFail = GameScene.prototype.campaignFail;
  if (baseCampFail) {
    GameScene.prototype.campaignFail = function () {
      var live = !this.levelDone && this.mode !== 'over';
      if (live) this._reviveBanked = this.coinsRun > 0 ? this.coinsRun : 0;
      var out = baseCampFail.apply(this, arguments);
      if (this.mode === 'play') this._reviveBanked = 0;
      return out;
    };
  }

  function hideEnd(sc) {
    if (!sc) return;
    sc._endSeq = (sc._endSeq || 0) + 1;
    if (sc._endTimer) { clearTimeout(sc._endTimer); sc._endTimer = 0; }
    if (sc._shareTimer) { clearTimeout(sc._shareTimer); sc._shareTimer = 0; }
    sc._runEndActive = false;
    sc._slowEnd = 0;
    if (sc._runEnd) {
      sc.tweens.killTweensOf(sc._runEnd.layer);
      sc._runEnd.layer.setVisible(false).setAlpha(0);
    }
    sc.tweens.timeScale = 1;
  }

  /* ------------------------------------------------- result goal (mission 6) --- */

  // One honest line on the result card. Every number comes from saved data:
  //  - before 3 stages cleared: how many more stages unlock the dock
  //  - campaign: the next stage to play and the points to beat its saved best
  //    (or NO BEST YET when that stage has no score yet)
  //  - endless / daily / weekly: the real next goal from LDD.goal.compute()
  function clearedStages() {
    var n = 0;
    var len = (LDD.LEVELS && LDD.LEVELS.length) ? LDD.LEVELS.length : 0;
    for (var i = 1; i <= len; i++) {
      if (LDD.levelStars && LDD.levelStars(i) > 0) n++;
    }
    return n;
  }

  function resultGoal(sc, win) {
    var camp = !!(sc.campaign && sc.levelNum > 0 && sc.levelDef);
    var unlocked = LDD.systemsUnlocked ? !!LDD.systemsUnlocked() : clearedStages() >= 3;
    var t = LDD.t ? LDD.t : function (s) { return s; };
    if (camp && !unlocked) {
      // systems unlock at level 3 (= stage 2 cleared); count real stages left
      var open = 1;
      try { open = (LDD.levelsGot && LDD.levelsGot().unlocked) || 1; } catch (e) { open = 1; }
      var k = Math.max(1, 3 - open);
      var tpl = k === 1 ? 'FINISH 1 MORE STAGE TO UNLOCK THE DOCK' : 'FINISH {n} MORE STAGES TO UNLOCK THE DOCK';
      var en = tpl.replace('{n}', String(k));
      return { kind: 'unlock', value: k, ready: false, en: en, text: t(tpl).replace('{n}', String(k)) };
    }
    if (camp) {
      var len = (LDD.LEVELS && LDD.LEVELS.length) ? LDD.LEVELS.length : 110;
      var target = win ? sc.levelNum + 1 : sc.levelNum;
      if (target > len) {
        var enDone = 'ALL ' + len + ' STAGES CLEARED';
        return { kind: 'done', value: len, ready: true, en: enDone, text: t(enDone) };
      }
      var lv = (LDD.LEVELS && LDD.LEVELS[target - 1]) || { n: target, name: '' };
      var lb = LDD.levelBest ? LDD.levelBest(target) : null;
      var bestS = lb && lb.s > 0 ? Math.floor(lb.s) : 0;
      var base = t('NEXT STAGE') + ': ' + target + ' ' + lv.name + ' \u2014 ';
      var enBase = 'NEXT STAGE: ' + target + ' ' + lv.name + ' \u2014 ';
      if (bestS > 0) {
        var val = bestS + 1;
        return {
          kind: 'next', target: target, name: lv.name, best: bestS, value: val, ready: true,
          en: enBase + fmtBest(val) + ' PTS TO BEAT',
          text: base + t('{n} PTS TO BEAT').replace('{n}', fmtBest(val))
        };
      }
      return {
        kind: 'next', target: target, name: lv.name, best: 0, value: 0, ready: true,
        en: enBase + 'NO BEST YET',
        text: base + t('NO BEST YET')
      };
    }
    var g = (LDD.goal && LDD.goal.compute) ? LDD.goal.compute() : null;
    if (g && g.text) {
      return {
        kind: 'goal', goalKind: g.kind, value: g.value, ready: !!g.ready,
        en: 'NEXT GOAL: ' + g.text,
        text: t('NEXT GOAL') + ': ' + g.text
      };
    }
    return { kind: 'none', value: 0, ready: false, en: '', text: '' };
  }

  function fmtBest(v) {
    return LDD.fmt ? LDD.fmt(v) : String(v);
  }

  LDD.resultGoal = resultGoal;

  function showEnd(sc, win, reason) {
    var cfg = buildEnd(sc);
    sc._doubleDone = false;
    sc._doubleBusy = false;
    sc._doubleExtra = 0;
    cfg.buttons[3].disabled = false;
    cfg.buttons[3].t.setColor('#ffd257');
    cfg.buttons[5].disabled = false;
    sc._failReason = win ? '' : (reason || 'lives');
    if (sc._shareTimer) { clearTimeout(sc._shareTimer); sc._shareTimer = 0; }
    if (cfg.buttons[4]) setBtnText(cfg.buttons[4].t, 'SHARE');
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
        coinVal = (LDD.coinBonus ? LDD.coinBonus(Math.floor(sc.score / (LDD.COIN_DIV || 160)) + (sc.coinsRun || 0)) : Math.floor(sc.score / (LDD.COIN_DIV || 160)) + (sc.coinsRun || 0));
        extraText = 'WAVE ' + sc.wave + '  \u00B7  ' + sc.kills + ' KILLS';
      }
    } else {
      var weeklyLoss = !camp && !!sc.weekly && !!LDD.weekly;
      if (weeklyLoss) {
        cfg.title.setText(LDD.t('WEEKLY CHALLENGE')).setColor('#ffb347');
        cfg.title.setShadow(0, 0, '#ff7b00', 18, true);
      } else {
        cfg.title.setText(camp ? (reason === 'time' ? 'OUT OF TIME' : 'SHIP DOWN') : 'GAME OVER')
          .setColor('#ff6b5c');
        cfg.title.setShadow(0, 0, '#ff3b2f', 18, true);
      }
      if (camp) {
        var lb2 = LDD.levelBest ? LDD.levelBest(d.n) : null;
        bestVal = Math.max(sc.score, lb2 ? lb2.s : 0);
        coinVal = sc.coinsRun || 0;
        extraText = Math.min(sc.kills, d.kills) + '/' + d.kills;
      } else if (weeklyLoss) {
        bestVal = LDD.weekly.best();
        coinVal = (LDD.coinBonus ? LDD.coinBonus(Math.floor(sc.score / (LDD.COIN_DIV || 160)) + (sc.coinsRun || 0)) : Math.floor(sc.score / (LDD.COIN_DIV || 160)) + (sc.coinsRun || 0));
        extraText = 'WAVE ' + sc.wave + '  \u00B7  ' + sc.kills + ' KILLS';
      } else {
        bestVal = sc.best || 0;
        coinVal = (LDD.coinBonus ? LDD.coinBonus(Math.floor(sc.score / (LDD.COIN_DIV || 160)) + (sc.coinsRun || 0)) : Math.floor(sc.score / (LDD.COIN_DIV || 160)) + (sc.coinsRun || 0));
        extraText = 'WAVE ' + sc.wave + '  \u00B7  ' + sc.kills + ' KILLS';
      }
    }

    var weeklyStage = !camp && !!sc.weekly && !!LDD.weekly;
    var wInfo = weeklyStage ? (sc.weeklyInfo || LDD.weekly.current()) : null;
    cfg.stage.setText(camp ? LDD.t('STAGE') + ' ' + d.n + ' \u00B7 ' + d.name
      : (weeklyStage ? LDD.t('WEEK') + ' ' + wInfo.week + ' · ' + LDD.t(wInfo.name)
        : (sc.daily ? LDD.t('DAILY') : LDD.t('ENDLESS'))));
    cfg.score.setText(LDD.fmt(sc.score));
    cfg.best.setText((weeklyStage ? LDD.t('WEEKLY BEST') : LDD.t('BEST')) + ' ' + LDD.fmt(bestVal));
    cfg.coins.setText(LDD.t('COINS') + ' +' + LDD.fmt(coinVal));
    cfg.extra.setText(extraText);
    if (cfg.crazy) {
      var isCrazy = !!(camp && sc.crazy && sc.crazyInfo);
      cfg.crazy.setVisible(isCrazy);
      if (isCrazy && cfg.extra.text.indexOf('CRAZY') < 0) cfg.extra.setText(extraText + '  \u00B7  CRAZY \u00D71.5');
    }

    // three stars: filled by the stars earned on a campaign win
    var got = (win && camp) ? (sc.levelStars || 0) : 0;
    cfg.starsG.clear();
    for (var s = 0; s < 3; s++) {
      starShape(cfg.starsG, W / 2 + (s - 1) * 44, 248, 13, s < got);
    }
    // gold coin icon beside the coins earned
    cfg.coinVal = coinVal;
    drawCoinIcon(cfg);

    // hidden star line (campaign only): condition text + star when earned
    var hsInfo = (camp && !sc.crazy && LDD.hiddenStar && LDD.hiddenStar.result) ? LDD.hiddenStar.result(sc, win) : null;
    paintHidden(sc, cfg, hsInfo);

    // assist offer (piece 27, loss only): card + ACTIVATE / LATER
    var assistOffer = (!win && camp && !sc.crazy && LDD.adaptive && LDD.adaptive.offerFor) ? LDD.adaptive.offerFor(sc) : null;
    paintAssist(sc, cfg, assistOffer);

    // ghost rival line (piece 28, daily challenge only)
    var ghostInfo = (!camp && !weeklyStage && sc.daily && LDD.ghost && LDD.ghost.result) ? LDD.ghost.result(sc) : null;
    paintGhost(sc, cfg, ghostInfo);

    // mission 6: one honest goal line under the stage (see resultGoal below)
    var goal = resultGoal(sc, win);
    cfg.goalInfo = goal;
    cfg.goalEn = goal.en || '';
    cfg.goalT.setText(goal.text || '');
    var goalSize = 9.5;
    cfg.goalT.setFontSize(goalSize);
    while (goalSize > 7 && cfg.goalT.width > W - 50) {
      goalSize -= 0.5;
      cfg.goalT.setFontSize(goalSize);
    }
    cfg.goalT.setColor(goal.kind === 'unlock' ? '#9dff6b' : '#ffd9a8');

    // old canvas panels stay out of the way
    if (sc.overLayer) sc.overLayer.setVisible(false).setAlpha(0);
    if (sc.resultLayer) sc.resultLayer.setVisible(false).setAlpha(0);
    sc.setGroup('over', false);
    sc.setGroup('result', false);
    sc.setHudVisible(false);

    var showDouble = !!(LDD.ads && LDD.ads.rewardedAvailable && LDD.ads.rewardedAvailable());
    var showRevive = reviveOffered(sc, win);
    cfg.layout = { win: win, hasNext: hasNext, showDouble: showDouble, showRevive: showRevive, dy: hsInfo ? 12 : 0 };
    placeEnd(cfg, win, hasNext, showDouble, showRevive, hsInfo ? 12 : 0, !!assistOffer);
    if (showDouble) setBtnText(cfg.buttons[3].t, 'DOUBLE COINS \u00D72');
    if (showRevive) setBtnText(cfg.buttons[5].t, 'REVIVE');
    cfg.layer.y = sc.uiOff || 0;
    cfg.layer.setVisible(true).setAlpha(0);
    sc.tweens.timeScale = 1;
    sc.tweens.killTweensOf(cfg.layer);
    sc.tweens.add({ targets: cfg.layer, alpha: 1, duration: 200 });
    sc._runEndActive = true;
    sc._runEndShownAt = (window.performance && performance.now) ? performance.now() : Date.now();
    sc._slowEnd = 0;
    sc.drawTop();
    // Mission 5: the end card is the only thing on screen (no music/help icons,
    // no HUD coins ghost behind it).
    if (sc.topIcons) sc.topIcons.setVisible(false);
    if (sc.gTop) sc.gTop.setVisible(false);
    if (sc.coinsText) sc.coinsText.setVisible(false);
  }

  // keep the HUD coins line hidden while the end card is up
  var baseUpdateHudText = GameScene.prototype.updateHudText;
  GameScene.prototype.updateHudText = function () {
    baseUpdateHudText.apply(this, arguments);
    if (this._runEndActive && this.coinsText && this.coinsText.visible) this.coinsText.setVisible(false);
  };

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
  // Outside the run-end card fall back to the normal button handler, so the
  // SETTINGS / LEVELS / HANGAR panels keep working.
  var baseClickButtons = GameScene.prototype.clickButtons;
  GameScene.prototype.clickButtons = function (p, off) {
    var sc = this;
    var cfg = sc._runEnd;
    if (!sc._runEndActive || !cfg || !cfg.layer.visible) {
      return baseClickButtons ? baseClickButtons.call(this, p, off) : false;
    }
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
    resetRevive(this);
    return baseStartGame.apply(this, arguments);
  };
  var baseStartLevel = GameScene.prototype.startLevel;
  GameScene.prototype.startLevel = function () {
    hideEnd(this);
    resetRevive(this);
    return baseStartLevel.apply(this, arguments);
  };
  var baseShowMenu = GameScene.prototype.showMenu;
  GameScene.prototype.showMenu = function () {
    hideEnd(this);
    resetRevive(this);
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
        goal: cfg.goalT ? cfg.goalT.text : '',
        goalEn: cfg.goalEn || '',
        goalInfo: cfg.goalInfo || null,
        score: cfg.score.text,
        best: cfg.best.text,
        coins: cfg.coins.text,
        extra: cfg.extra.text,
        slowTweens: sc.tweens.timeScale,
        double: {
          visible: !!(cfg.buttons[3] && cfg.buttons[3].visible),
          label: cfg.buttons[3] ? cfg.buttons[3].t.text : '',
          done: !!sc._doubleDone,
          busy: !!sc._doubleBusy,
          extra: sc._doubleExtra || 0,
          coinVal: cfg.coinVal || 0
        },
        revive: {
          visible: !!(cfg.buttons[5] && cfg.buttons[5].visible),
          label: cfg.buttons[5] ? cfg.buttons[5].t.text : '',
          en: cfg.buttons[5] ? cfg.buttons[5].t._en : '',
          icon: !!cfg.reviveIconOn,
          busy: !!sc._reviveBusy,
          disabled: !!(cfg.buttons[5] && cfg.buttons[5].disabled),
          tried: !!sc._reviveTried,
          failed: !!sc._reviveFailed,
          done: !!sc._reviveDone,
          count: sc._reviveCount || 0,
          unlocked: !!(LDD.revive && LDD.revive.unlocked()),
          key: LDD.safeGet ? LDD.safeGet('laserdash.revive.v1', null) : null
        },
        share: {
          visible: !!(cfg.buttons[4] && cfg.buttons[4].visible),
          label: cfg.buttons[4] ? cfg.buttons[4].t.text : '',
          en: cfg.buttons[4] ? cfg.buttons[4].t._en : '',
          icon: !!cfg.shareIconOn,
          last: LDD.share && LDD.share.last ? LDD.share.last() : null,
          count: LDD.share && LDD.share.count ? LDD.share.count() : 0,
          state: LDD.share && LDD.share.state ? LDD.share.state() : null
        },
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

  LDD.revive = {
    key: REVIVE_KEY,
    unlocked: function () { return LDD.safeGet(REVIVE_KEY, '0') === '1'; },
    available: function () { return reviveAvailable(); },
    state: function () {
      var sc = scene();
      return {
        unlocked: this.unlocked(),
        tried: !!(sc && sc._reviveTried),
        busy: !!(sc && sc._reviveBusy),
        done: !!(sc && sc._reviveDone),
        failed: !!(sc && sc._reviveFailed),
        count: (sc && sc._reviveCount) || 0,
        key: LDD.safeGet(REVIVE_KEY, null)
      };
    }
  };
})(window.LDD);
