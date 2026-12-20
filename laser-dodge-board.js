/* ============================================================================
 *  LASER DODGE & DASH — local top-10 board, 3-letter names, prestige
 *  Ten rows, best first, each with a name and a date. A new top-10 score asks
 *  for a 3-letter name once (empty = AAA). Prestige is offered only when all
 *  campaign levels are cleared; it resets stars and unlocks but keeps coins,
 *  skins, achievements and the board. New keys: laserdash.board.v1,
 *  laserdash.prestige.v1 (written by streak.js).
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var MONO = LDD.MONO;
  var DISPLAY = LDD.DISPLAY || 'Orbitron, Arial, sans-serif';
  var GameScene = LDD.GameScene;

  var KEY = 'laserdash.board.v1';
  var ROW = 44;

  function loadB() {
    var o = LDD.readJSON(KEY, null);
    if (!o || typeof o !== 'object') o = {};
    var list = Array.isArray(o.list) ? o.list.filter(function (r) {
      return r && isFinite(r.s) && r.s > 0;
    }).map(function (r) {
      return {
        n: String(r.n || 'AAA').toUpperCase().slice(0, 3) || 'AAA',
        s: Math.round(r.s), d: String(r.d || LDD.todayKey()).slice(0, 10)
      };
    }) : [];
    list.sort(function (a, b) { return b.s - a.s; });
    list = list.slice(0, 10);
    return { list: list, pend: o.pend && isFinite(o.pend.s) ? o.pend : null };
  }

  function saveB(o) {
    LDD.safeSet(KEY, JSON.stringify(o));
  }

  /** Bring the old single best score into the empty board once. */
  function migrate(o) {
    var best = Math.max(0, parseInt(LDD.safeGet(LDD.BEST_KEY, '0'), 10) || 0);
    if (!o.list.length && best > 0) {
      o.list.push({ n: 'AAA', s: Math.round(best), d: LDD.todayKey() });
      saveB(o);
    }
    return o;
  }

  LDD.boardCount = function () {
    return migrate(loadB()).list.length;
  };

  function qualifies(score) {
    var o = migrate(loadB());
    if (!(score > 0)) return false;
    if (o.list.length < 10) return true;
    return score > o.list[o.list.length - 1].s;
  }

  function addScore(name, score, day) {
    var o = migrate(loadB());
    o.list.push({ n: name || 'AAA', s: Math.round(score), d: day || LDD.todayKey() });
    o.list.sort(function (a, b) { return b.s - a.s; });
    o.list = o.list.slice(0, 10);
    o.pend = null;
    saveB(o);
  }

  /* ------------------------------------------------------------- tracking --- */

  function askForScore(scene) {
    if (scene.mode !== 'over' || !scene.score || scene.campaign || scene.weekly) return;
    if (!qualifies(scene.score)) return;
    var o = migrate(loadB());
    // one prompt per score: remember a fingerprint until it is named
    if (o.pend) {
      if (Math.round(o.pend.s) === Math.round(scene.score)) return;
      addScore('AAA', o.pend.s, o.pend.d);
    }
    o.pend = { s: Math.round(scene.score), d: LDD.todayKey() };
    saveB(o);
  }

  var baseDie = GameScene.prototype.die;
  GameScene.prototype.die = function () {
    baseDie.call(this);
    askForScore(this);
  };

  var baseShow = GameScene.prototype.showMenu;
  GameScene.prototype.showMenu = function () {
    baseShow.call(this);
    var o = migrate(loadB());
    if (o.pend && !this.weekly && (!LDD.systemsUnlocked || LDD.systemsUnlocked())) this.openName(o.pend.s);
  };

  /* --------------------------------------------------------------- screen --- */

  GameScene.prototype.openBoard = function () {
    if (this.boardOpen || this.mode !== 'menu') return;
    if (LDD.systemsUnlocked && !LDD.systemsUnlocked()) return;
    this.boardOpen = true;
    if (this.setMenuChrome) this.setMenuChrome(false);
    var o = migrate(loadB());
    var self = this;
    var layer = LDD.panel(this, 90, 'TOP 10', 'LOCAL  \u00B7  BEST FIRST');
    this.boardLayer = layer;
    var g = this.add.graphics();
    layer.add(g);

    for (var i = 0; i < 10; i++) {
      var y = 74 + i * ROW;
      var r = o.list[i];
      g.fillStyle(r ? 0x08131f : 0x060d16, 0.9);
      g.fillRoundedRect(18, y, W - 36, ROW - 6, 9);
      g.lineStyle(1, i === 0 && r ? COL.gold : 0x1d3542, 0.8);
      g.strokeRoundedRect(18, y, W - 36, ROW - 6, 9);
      layer.add(this.add.text(32, y + 13, (i + 1) + '', {
        fontFamily: DISPLAY, fontSize: '11px', fontStyle: 'bold',
        color: i === 0 && r ? '#ffd257' : '#5f8ba3'
      }));
      layer.add(this.add.text(60, y + 10, r ? r.n : '---', {
        fontFamily: DISPLAY, fontSize: '13px', fontStyle: 'bold',
        color: r ? '#eafcff' : '#2c4655', letterSpacing: 2
      }));
      layer.add(this.add.text(W - 96, y + 11, r ? LDD.fmt(r.s) : '0', {
        fontFamily: DISPLAY, fontSize: '12px', fontStyle: 'bold', color: r ? '#9dff6b' : '#2c4655'
      }).setOrigin(1, 0));
      layer.add(this.add.text(W - 34, y + 13, r ? r.d.slice(5) : '', {
        fontFamily: MONO, fontSize: '7px', color: '#55707f'
      }).setOrigin(1, 0));
    }
    layer.add(this.add.text(W / 2, 552, o.list.length ? 'YOUR BEST SCORES ON THIS DEVICE' : 'NO SCORES YET  \u00B7  PLAY A RUN', {
      fontFamily: MONO, fontSize: '8px', color: '#7ea6bd'
    }).setOrigin(0.5));
    this.boardG = g;
  };

  GameScene.prototype.closeBoard = function () {
    if (this.boardLayer) { this.boardLayer.destroy(true); this.boardLayer = null; }
    this.boardOpen = false;
    if (this.setMenuChrome) this.setMenuChrome(true);
  };

  GameScene.prototype.clickBoard = function (p) {
    var py = p.y - this.uiOff;
    if (LDD.panelClose({ x: p.x, y: py })) {
      this.audio.close();
      this.closeBoard();
      return true;
    }
    return true;
  };

  /* ----------------------------------------------------------- name entry --- */

  var KEYS = ['ABCDEFGHI', 'JKLMNOPQR', 'STUVWXYZ'];
  var KX0 = 20;
  var KSTEP = 36;
  var KY0 = 415;

  GameScene.prototype.openName = function (score) {
    if (this.nameOpen) return;
    this.nameOpen = true;
    if (this.setMenuChrome) this.setMenuChrome(false);
    this.nameScore = Math.round(score);
    this.nameVal = '';
    var self = this;
    var layer = LDD.panel(this, 92, 'NEW TOP-10 SCORE', '3 LETTERS  \u00B7  EMPTY = AAA');
    this.nameLayer = layer;
    layer.add(this.add.text(W / 2, 84, LDD.fmt(this.nameScore), {
      fontFamily: DISPLAY, fontSize: '30px', fontStyle: 'bold', color: '#ffd257',
      shadow: { offsetX: 0, offsetY: 0, color: '#ffb800', blur: 14, fill: true }
    }).setOrigin(0.5));
    this.nameSlotT = [];
    for (var i = 0; i < 3; i++) {
      var t = this.add.text(W / 2 - 58 + i * 58, 132, '_', {
        fontFamily: DISPLAY, fontSize: '26px', fontStyle: 'bold', color: '#eafcff'
      }).setOrigin(0.5);
      layer.add(t);
      this.nameSlotT.push(t);
    }
    this.nameG = this.add.graphics();
    layer.add(this.nameG);

    var self2 = this;
    this.nameKeys = [];
    for (var r = 0; r < 3; r++) {
      for (var c = 0; c < 9; c++) {
        var x = KX0 + c * KSTEP;
        var y = KY0 + r * 34;
        var t2 = this.add.text(x + 15, y + 8, KEYS[r][c], {
          fontFamily: DISPLAY, fontSize: '13px', fontStyle: 'bold', color: '#dbeafe'
        }).setOrigin(0.5);
        layer.add(t2);
        this.nameKeys.push({ ch: KEYS[r][c], x: x, y: y });
      }
    }
    var by = KY0 + 3 * 34 + 6;
    this.nameDel = { x: 20, y: by, w: 152, h: 32 };
    this.nameOk = { x: 186, y: by, w: 174, h: 32 };
    layer.add(this.add.text(96, by + 10, 'DEL', {
      fontFamily: DISPLAY, fontSize: '12px', fontStyle: 'bold', color: '#ff9db8'
    }).setOrigin(0.5));
    layer.add(this.add.text(273, by + 10, 'SAVE NAME', {
      fontFamily: DISPLAY, fontSize: '12px', fontStyle: 'bold', color: '#ffe9b0'
    }).setOrigin(0.5));
    void self; void self2;
    this.paintName();
  };

  GameScene.prototype.paintName = function () {
    if (!this.nameG) return;
    var g = this.nameG;
    g.clear();
    for (var i = 0; i < this.nameSlotT.length; i++) {
      this.nameSlotT[i].setText(this.nameVal[i] || '_')
        .setColor(this.nameVal[i] ? '#eafcff' : '#34506a');
    }
    for (var k = 0; k < this.nameKeys.length; k++) {
      var b = this.nameKeys[k];
      g.fillStyle(0x0b1928, 0.95);
      g.fillRoundedRect(b.x, b.y, 32, 32, 7);
      g.lineStyle(1, 0x24505f, 0.9);
      g.strokeRoundedRect(b.x, b.y, 32, 32, 7);
    }
    g.fillStyle(0x2a0f1c, 0.95);
    g.fillRoundedRect(this.nameDel.x, this.nameDel.y, this.nameDel.w, this.nameDel.h, 9);
    g.lineStyle(1.2, COL.magenta, 0.8);
    g.strokeRoundedRect(this.nameDel.x, this.nameDel.y, this.nameDel.w, this.nameDel.h, 9);
    g.fillStyle(0x2a2208, 0.95);
    g.fillRoundedRect(this.nameOk.x, this.nameOk.y, this.nameOk.w, this.nameOk.h, 9);
    g.lineStyle(1.2, COL.gold, 0.95);
    g.strokeRoundedRect(this.nameOk.x, this.nameOk.y, this.nameOk.w, this.nameOk.h, 9);
  };

  GameScene.prototype.closeName = function () {
    if (this.nameLayer) { this.nameLayer.destroy(true); this.nameLayer = null; }
    this.nameG = null;
    this.nameOpen = false;
    if (this.setMenuChrome) this.setMenuChrome(true);
  };

  GameScene.prototype.submitName = function () {
    addScore(this.nameVal || 'AAA', this.nameScore, LDD.todayKey());
    this.closeName();
    this.audio.mission();
    LDD.toast(this, 'SCORE SAVED  ' + (this.nameVal || 'AAA'), COL.gold);
    this.refreshMenu();
    if (this.openBoard) this.openBoard();
  };

  GameScene.prototype.clickName = function (p) {
    var py = p.y - this.uiOff;
    if (LDD.panelClose({ x: p.x, y: py })) { this.audio.close(); this.closeName(); return true; }
    for (var i = 0; i < this.nameKeys.length; i++) {
      var b = this.nameKeys[i];
      if (p.x >= b.x && p.x <= b.x + 32 && py >= b.y && py <= b.y + 32) {
        if (this.nameVal.length < 3) this.nameVal += b.ch;
        this.audio.ui();
        this.paintName();
        return true;
      }
    }
    var d = this.nameDel;
    if (d && p.x >= d.x && p.x <= d.x + d.w && py >= d.y && py <= d.y + d.h) {
      this.nameVal = this.nameVal.slice(0, -1);
      this.audio.close();
      this.paintName();
      return true;
    }
    var o = this.nameOk;
    if (o && p.x >= o.x && p.x <= o.x + o.w && py >= o.y && py <= o.y + o.h) {
      this.submitName();
      return true;
    }
    return true;
  };

  /* -------------------------------------------------------------- prestige --- */

  var SKIN_AT = [1, 3, 6];
  var SKIN_IDS = ['void', 'rift', 'eclipse'];

  GameScene.prototype.openPrestige = function () {
    if (this.prestigeOpen || this.mode !== 'menu') return;
    if (LDD.systemsUnlocked && !LDD.systemsUnlocked()) return;
    var p = LDD.prestigeInfo();
    var layer = LDD.panel(this, 91, 'PRESTIGE', p.n ? p.n + ' PRESTIGE  \u00B7  KEEP FLYING' : 'THE NEXT CYCLE');
    this.prestigeLayer = layer;
    var g = this.add.graphics();
    layer.add(g);
    var body = p.done ?
      'All levels cleared. Prestige resets level stars and unlocks back to level 1.' :
      'Clear all ' + LDD.LEVELS.length + ' campaign levels to unlock prestige.';
    layer.add(this.add.text(30, 84, body, {
      fontFamily: MONO, fontSize: '9px', color: '#dbeafe', wordWrap: { width: W - 60 }
    }));
    var keep = 'YOU KEEP\n\n\u00B7 COINS\n\u00B7 SHIPS AND UPGRADES\n\u00B7 ACHIEVEMENTS\n\u00B7 TOP-10 BOARD\n\u00B7 STREAK\n\nYOU LOSE\n\n\u00B7 LEVEL STARS\n\u00B7 LEVEL UNLOCKS';
    layer.add(this.add.text(44, 130, keep, {
      fontFamily: MONO, fontSize: '10px', color: '#9fb6c8', lineSpacing: 3
    }));
    g.fillStyle(0x140b1c, 0.9);
    g.fillRoundedRect(26, 400, W - 52, 74, 12);
    g.lineStyle(1.3, COL.violet, 0.9);
    g.strokeRoundedRect(26, 400, W - 52, 74, 12);
    layer.add(this.add.text(38, 412, 'PRESTIGE BADGE  \u00B7  ' + p.n + '  \u00B7  EXCLUSIVE SHIPS', {
      fontFamily: DISPLAY, fontSize: '9px', fontStyle: 'bold', color: '#e9d5ff'
    }));
    layer.add(this.add.text(38, 428, p.done ?
      'NEXT: ' + (SKIN_AT[p.n] ? SKIN_IDS[p.n].toUpperCase() + ' SHIP' : 'MORE GLORY') :
      'STARS ' + p.stars + ' / ' + p.max, {
      fontFamily: MONO, fontSize: '8px', color: '#b9a0d6'
    }));

    this.presYes = { x: 30, y: 500, w: W - 60, h: 40 };
    this.presNo = { x: 30, y: 552, w: W - 60, h: 34 };
    g.fillStyle(p.done ? 0x7a4a06 : 0x101820, 0.95);
    g.fillRoundedRect(this.presYes.x, this.presYes.y, this.presYes.w, this.presYes.h, 10);
    g.lineStyle(1.4, p.done ? COL.gold : 0x24384a, 0.95);
    g.strokeRoundedRect(this.presYes.x, this.presYes.y, this.presYes.w, this.presYes.h, 10);
    g.fillStyle(0x0b1928, 0.95);
    g.fillRoundedRect(this.presNo.x, this.presNo.y, this.presNo.w, this.presNo.h, 10);
    g.lineStyle(1, 0x24505f, 0.9);
    g.strokeRoundedRect(this.presNo.x, this.presNo.y, this.presNo.w, this.presNo.h, 10);
    layer.add(this.add.text(W / 2, 520, p.done ? 'CONFIRM PRESTIGE' : 'CAMPAIGN NOT COMPLETE', {
      fontFamily: DISPLAY, fontSize: '13px', fontStyle: 'bold',
      color: p.done ? '#1a1206' : '#4c6d7d'
    }).setOrigin(0.5));
    layer.add(this.add.text(W / 2, 569, 'NOT NOW', {
      fontFamily: DISPLAY, fontSize: '11px', fontStyle: 'bold', color: '#9fb6c8'
    }).setOrigin(0.5));
    this.prestigeOpen = true;
    if (this.setMenuChrome) this.setMenuChrome(false);
  };

  GameScene.prototype.closePrestige = function () {
    if (this.prestigeLayer) { this.prestigeLayer.destroy(true); this.prestigeLayer = null; }
    this.prestigeOpen = false;
    if (this.setMenuChrome) this.setMenuChrome(true);
  };

  GameScene.prototype.clickPrestige = function (p) {
    var py = p.y - this.uiOff;
    if (LDD.panelClose({ x: p.x, y: py })) { this.audio.close(); this.closePrestige(); return true; }
    var b = this.presNo;
    if (b && p.x >= b.x && p.x <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
      this.audio.close();
      this.closePrestige();
      return true;
    }
    var y = this.presYes;
    if (!y || p.x < y.x || p.x > y.x + y.w || py < y.y || py > y.y + y.h) return true;
    var info = LDD.prestigeInfo();
    if (!info.done) { this.audio.close(); return true; }
    var n = info.n + 1;
    LDD.savePrestige(n);
    LDD.safeSet(LDD.LEVEL_KEY, JSON.stringify({ unlocked: 1, stars: {}, best: {} }));
    LDD.loadLevels();
    var got = '';
    for (var i = 0; i < SKIN_AT.length; i++) {
      if (n >= SKIN_AT[i] && LDD.unlockSkin(SKIN_IDS[i])) got = got || SKIN_IDS[i].toUpperCase();
    }
    this.closePrestige();
    this.audio.mission();
    this.refreshMenu();
    LDD.checkAch && LDD.checkAch(this, true);
    LDD.toast(this, 'PRESTIGE ' + n + '  \u00B7  CAMPAIGN RESET' + (got ? '  \u00B7  ' + got : ''), COL.violet);
    return true;
  };
})(window.LDD);
