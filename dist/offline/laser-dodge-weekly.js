/* ============================================================================
 *  LASER DODGE & DASH — Weekly Challenge (local, no server)
 *  One seed for every player: seed = ISO week (year * 100 + week), computed
 *  from the device clock. The seed alone drives the run RNG (enemies, power
 *  drops, orbs, lasers), the weekly name/modifier and the start wave. Normal
 *  play and DAILY keep their own RNG and are not touched.
 *  Leaderboard: local only, best 8 runs of the current week (score, time,
 *  date) saved under laserdash.weekly.v1. When a new ISO week starts the old
 *  results move to a small archive (last 4 weeks) and the board resets.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var KEY = 'laserdash.weekly.v1';
  var KEEP = 8;
  var ARCHIVE_MAX = 4;
  var W = LDD.W;
  var MONO = LDD.MONO;
  var DISPLAY = 'Orbitron, Arial, "Helvetica Neue", Helvetica, sans-serif';
  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  /* ------------------------------------------------------------- content --- */

  // Deterministic weekly variants. The seed picks one, so every player gets
  // the same name, start wave and rule tweak for the same week.
  var CHALLENGES = [
    { mod: 'pure', name: 'PURE RUN' },
    { mod: 'swarm', name: 'SWARM SURGE' },
    { mod: 'laser', name: 'LASER STORM' },
    { mod: 'orb', name: 'ORB RUSH' }
  ];

  /* ---------------------------------------------------------------- seed --- */

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function weekFor(date) {
    var d = date ? new Date(date.getTime()) : new Date();
    // ISO-8601 week: the Thursday of this week owns the week number and year.
    var thu = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var day = (thu.getDay() + 6) % 7;          // Mon = 0 .. Sun = 6
    thu.setDate(thu.getDate() - day + 3);
    var year = thu.getFullYear();
    var jan4 = new Date(year, 0, 4);
    var jan4day = (jan4.getDay() + 6) % 7;
    var week1Thu = new Date(year, 0, 4 - jan4day + 3);
    var week = 1 + Math.round(((thu - week1Thu) / 86400000) / 7);
    var seed = year * 100 + week;
    var variant = CHALLENGES[seed % CHALLENGES.length];
    var wave = 1 + ((seed * 7) % 3);
    // days left until next Monday 00:00 local
    var next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + (7 - day), 0, 0, 0, 0);
    var daysLeft = Math.max(1, Math.min(7, Math.ceil((next - d) / 86400000)));
    return {
      key: year + '-W' + pad2(week),
      year: year, week: week, seed: seed,
      name: variant.name, mod: variant.mod, wave: wave,
      mode: 'endless', daysLeft: daysLeft, resetsAt: next.getTime()
    };
  }

  function currentInfo() { return weekFor(new Date()); }

  function todayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }

  function fmtTime(sec) {
    var s = Math.max(0, Math.round(sec || 0));
    return pad2(Math.floor(s / 60)) + ':' + pad2(s % 60);
  }

  function fmtScore(n) {
    var s = String(Math.round(n || 0));
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  /* ------------------------------------------------------------- storage --- */

  function blank() { return { week: '', results: [], archive: [] }; }

  function cleanResults(list) {
    var out = [];
    if (!Array.isArray(list)) return out;
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if (!r || typeof r !== 'object') continue;
      var s = Math.round(Number(r.s));
      if (!isFinite(s) || s <= 0) continue;
      out.push({
        s: s,
        t: Math.max(0, Math.round(Number(r.t) || 0)),
        d: typeof r.d === 'string' ? r.d.slice(0, 10) : ''
      });
    }
    out.sort(function (a, b) { return b.s - a.s || a.t - b.t || (a.d < b.d ? -1 : a.d > b.d ? 1 : 0); });
    if (out.length > KEEP) out.length = KEEP;
    return out;
  }

  function readRaw() {
    var raw = null;
    try { raw = JSON.parse(LDD.safeGet(KEY, '') || 'null'); } catch (e) { raw = null; }
    return raw && typeof raw === 'object' ? raw : null;
  }

  function writeRaw(data) {
    try { LDD.safeSet(KEY, JSON.stringify(data)); } catch (e) { /* private mode: keep in memory */ }
  }

  var mem = null;

  /** Load the saved board and roll it over when the ISO week has changed. */
  function loadData() {
    var cur = currentInfo().key;
    var raw = readRaw();
    if (!raw && mem && mem.week === cur) return mem;
    if (!raw && mem) raw = mem;
    var data = blank();
    if (raw) {
      data.week = typeof raw.week === 'string' ? raw.week : '';
      data.results = cleanResults(raw.results);
      data.archive = Array.isArray(raw.archive) ? raw.archive.slice(0, ARCHIVE_MAX) : [];
    }
    if (data.week !== cur) {
      if (data.week && data.results.length) {
        data.archive.unshift({
          week: data.week,
          best: data.results[0].s,
          results: data.results.slice(0, KEEP)
        });
        if (data.archive.length > ARCHIVE_MAX) data.archive.length = ARCHIVE_MAX;
      }
      data.week = cur;
      data.results = [];
      writeRaw(data);
    }
    mem = data;
    return data;
  }

  function record(score, timeSec) {
    var data = loadData();
    var s = Math.round(Number(score) || 0);
    var prevBest = data.results.length ? data.results[0].s : 0;
    if (s > 0) {
      data.results.push({ s: s, t: Math.max(0, Math.round(Number(timeSec) || 0)), d: todayKey() });
      data.results = cleanResults(data.results);
      writeRaw(data);
      mem = data;
    }
    return {
      newBest: s > 0 && s > prevBest,
      best: data.results.length ? data.results[0].s : 0,
      count: data.results.length
    };
  }

  function results() { return loadData().results.slice(); }
  function bestOf() { var d = loadData(); return d.results.length ? d.results[0].s : 0; }
  function archiveOf() { return loadData().archive.slice(); }

  function boardLines() {
    var list = loadData().results;
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      out.push((i + 1) + '.  ' + fmtScore(r.s) + '   ' + fmtTime(r.t) + '   ' + r.d);
    }
    return out;
  }

  function boardText() {
    var lines = boardLines();
    if (!lines.length) return LDD.t ? LDD.t('NO SCORES YET') : 'NO SCORES YET';
    return lines.join('\n');
  }

  /** Exact share text: LASER DODGE & DASH — Weekly Challenge: 4200 pts (Week 3) */
  function shareText(score, info) {
    var w = info || currentInfo();
    return 'LASER DODGE & DASH \u2014 Weekly Challenge: ' + Math.round(score || 0) + ' pts (Week ' + w.week + ')';
  }

  function daysLabel(n) {
    var t = function (s) { return LDD.t ? LDD.t(s) : s; };
    return n <= 1 ? t('1 DAY LEFT') : t('{n} DAYS LEFT').replace('{n}', String(n));
  }

  /* ---------------------------------------------------------------- UI ----- */

  // Menu panel sits between PLAY and the LEVELS card.
  var PANEL = { x: 20, y: 200, w: W - 40, h: 78 };
  var BTN = { x: W - 150, y: 216, w: 124, h: 44 };
  var B_PLAY = { cx: W / 2, cy: 494, w: 256, h: 44 };
  var B_CLOSE = { cx: W / 2, cy: 540, w: 168, h: 36 };
  var BPANEL = { x: 24, y: 86, w: W - 48, h: 480 };
  var ORANGE = 0xff8a1f;
  var ORANGE_HI = 0xffd27a;

  function tr(s) { return LDD.t ? LDD.t(s) : s; }
  function raw(o, s) {
    if (!o) return;
    if (o._setText) { o._en = s; o._setText(s); } else o.setText(s);
  }
  function inRect(px, py, r) {
    return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
  }
  function inBox(px, py, b) {
    return Math.abs(px - b.cx) <= b.w / 2 && Math.abs(py - b.cy) <= b.h / 2;
  }
  // the next-goal bar (piece 30) pushes the panel down while it is shown
  function gshift() {
    return (LDD.goal && LDD.goal.shift) ? LDD.goal.shift() : 0;
  }

  GameScene.prototype.buildWeeklyPanel = function () {
    if (!this.menuLayer || this.weeklyG) return;
    var add = this.add;
    this.weeklyG = add.graphics();
    this.weeklyTitleT = add.text(32, 208, 'WEEKLY CHALLENGE', {
      fontFamily: DISPLAY, fontSize: '11.5px', fontStyle: 'bold', color: '#ffb347'
    });
    this.weeklySubT = add.text(32, 226, '', {
      fontFamily: MONO, fontSize: '8.5px', color: '#cbd5e1'
    });
    this.weeklyBestT = add.text(32, 241, '', {
      fontFamily: MONO, fontSize: '9px', fontStyle: 'bold', color: '#ffd257'
    });
    this.weeklyLeftT = add.text(32, 256, '', {
      fontFamily: MONO, fontSize: '8px', color: '#94a3b8'
    });
    this.weeklyBtnT = add.text(BTN.x + BTN.w / 2, BTN.y + BTN.h / 2, 'PLAY WEEKLY', {
      fontFamily: DISPLAY, fontSize: '10px', fontStyle: 'bold', color: '#1a0d00'
    }).setOrigin(0.5);
    this.menuLayer.add([
      this.weeklyG, this.weeklyTitleT, this.weeklySubT, this.weeklyBestT,
      this.weeklyLeftT, this.weeklyBtnT
    ]);
    this.buildWeeklyBoard();
    this.paintWeekly();
  };

  GameScene.prototype.paintWeekly = function () {
    if (!this.weeklyG) return;
    var self = this;
    // Mission 5: the fresh menu shows only PLAY, MY FLEET and SETTINGS.
    if (LDD.systemsUnlocked && !LDD.systemsUnlocked()) {
      this.weeklyG.clear();
      this.weeklyTitleT.setVisible(false); this.weeklySubT.setVisible(false);
      this.weeklyBestT.setVisible(false); this.weeklyLeftT.setVisible(false);
      this.weeklyBtnT.setVisible(false);
      return;
    }
    this.weeklyTitleT.setVisible(true); this.weeklySubT.setVisible(true);
    this.weeklyBestT.setVisible(true); this.weeklyLeftT.setVisible(true);
    this.weeklyBtnT.setVisible(true);
    var info = currentInfo();
    var best = bestOf();
    var oy = gshift();
    var px0 = PANEL.x, py0 = PANEL.y + oy, bx0 = BTN.x, by0 = BTN.y + oy;
    var g = this.weeklyG;
    g.clear();
    // dock card: black panel, orange frame, sharp corners
    g.fillStyle(0x140d05, 0.94);
    g.fillRoundedRect(px0, py0, PANEL.w, PANEL.h, 8);
    g.lineStyle(1.6, ORANGE, 0.92);
    g.strokeRoundedRect(px0, py0, PANEL.w, PANEL.h, 8);
    g.lineStyle(1, ORANGE, 0.2);
    g.strokeRoundedRect(px0 + 3, py0 + 3, PANEL.w - 6, PANEL.h - 6, 6);
    g.fillStyle(ORANGE, 1);
    g.fillRect(px0 + 1, py0 + 12, 3, PANEL.h - 24);
    // play button
    g.fillStyle(ORANGE, 1);
    g.fillRoundedRect(bx0, by0, BTN.w, BTN.h, 8);
    g.fillStyle(0xffb347, 0.8);
    g.fillRoundedRect(bx0 + 2, by0 + 2, BTN.w - 4, BTN.h * 0.42, 6);
    g.lineStyle(1.6, ORANGE_HI, 1);
    g.strokeRoundedRect(bx0, by0, BTN.w, BTN.h, 8);

    this.weeklyTitleT.setY(208 + oy);
    this.weeklySubT.setY(226 + oy);
    this.weeklyBestT.setY(241 + oy);
    this.weeklyLeftT.setY(256 + oy);
    this.weeklyBtnT.setY(by0 + BTN.h / 2);
    raw(this.weeklyTitleT, tr('WEEKLY CHALLENGE'));
    raw(this.weeklySubT, tr('WEEK') + ' ' + info.week + '  \u00B7  ' + tr(info.name));
    raw(this.weeklyBestT, tr('YOUR BEST') + ' ' + fmtScore(best));
    raw(this.weeklyLeftT, daysLabel(info.daysLeft));
    raw(this.weeklyBtnT, tr('PLAY WEEKLY'));
    void self;
  };

  GameScene.prototype.buildWeeklyBoard = function () {
    if (this.weeklyBoardLayer) return;
    var self = this;
    var add = this.add;
    var layer = add.container(0, 0).setDepth(60).setVisible(false);
    var dim = add.graphics();
    dim.fillStyle(0x050811, 0.94);
    dim.fillRect(0, -1200, W, 3000);
    this.wbdG = add.graphics();
    layer.add([dim, this.wbdG]);
    this.wbdTitle = add.text(W / 2, 112, 'WEEKLY CHALLENGE', {
      fontFamily: DISPLAY, fontSize: '18px', fontStyle: 'bold', color: '#ffb347'
    }).setOrigin(0.5);
    this.wbdSub = add.text(W / 2, 138, '', {
      fontFamily: MONO, fontSize: '10px', color: '#cbd5e1'
    }).setOrigin(0.5);
    this.wbdBest = add.text(W / 2, 172, '', {
      fontFamily: DISPLAY, fontSize: '16px', fontStyle: 'bold', color: '#ffd257'
    }).setOrigin(0.5);
    this.wbdHead = add.text(W / 2, 208, 'LOCAL LEADERBOARD', {
      fontFamily: MONO, fontSize: '11px', fontStyle: 'bold', color: '#ffb347'
    }).setOrigin(0.5);
    this.wbdNote = add.text(W / 2, 224, 'THIS DEVICE', {
      fontFamily: MONO, fontSize: '8px', color: '#8a7a5c'
    }).setOrigin(0.5);
    this.wbdList = add.text(W / 2, 244, '', {
      fontFamily: MONO, fontSize: '11.5px', color: '#e6edf5',
      align: 'center', lineSpacing: 5
    }).setOrigin(0.5, 0);
    this.wbdPlayT = add.text(B_PLAY.cx, B_PLAY.cy, 'PLAY WEEKLY', {
      fontFamily: DISPLAY, fontSize: '13px', fontStyle: 'bold', color: '#1a0d00'
    }).setOrigin(0.5);
    this.wbdCloseT = add.text(B_CLOSE.cx, B_CLOSE.cy, 'CLOSE', {
      fontFamily: DISPLAY, fontSize: '11px', fontStyle: 'bold', color: '#ffd9a8'
    }).setOrigin(0.5);
    layer.add([this.wbdTitle, this.wbdSub, this.wbdBest, this.wbdHead, this.wbdNote,
      this.wbdList, this.wbdPlayT, this.wbdCloseT]);
    this.weeklyBoardLayer = layer;
    this.weeklyOpen = false;
    void self;
  };

  GameScene.prototype.paintWeeklyBoard = function () {
    if (!this.wbdG) return;
    var info = currentInfo();
    var g = this.wbdG;
    var p = BPANEL;
    g.clear();
    g.fillStyle(0x140d05, 0.98);
    g.fillRoundedRect(p.x, p.y, p.w, p.h, 10);
    g.lineStyle(1.8, ORANGE, 0.95);
    g.strokeRoundedRect(p.x, p.y, p.w, p.h, 10);
    g.lineStyle(1, ORANGE, 0.22);
    g.strokeRoundedRect(p.x + 4, p.y + 4, p.w - 8, p.h - 8, 7);
    g.fillStyle(ORANGE, 1);
    g.fillRect(p.x + 2, p.y + 18, 3, 40);
    g.lineStyle(1, ORANGE, 0.3);
    g.lineBetween(p.x + 20, 194, p.x + p.w - 20, 194);
    // PLAY WEEKLY
    g.fillStyle(ORANGE, 1);
    g.fillRoundedRect(B_PLAY.cx - B_PLAY.w / 2, B_PLAY.cy - B_PLAY.h / 2, B_PLAY.w, B_PLAY.h, 8);
    g.fillStyle(0xffb347, 0.8);
    g.fillRoundedRect(B_PLAY.cx - B_PLAY.w / 2 + 2, B_PLAY.cy - B_PLAY.h / 2 + 2, B_PLAY.w - 4, B_PLAY.h * 0.42, 6);
    g.lineStyle(1.6, ORANGE_HI, 1);
    g.strokeRoundedRect(B_PLAY.cx - B_PLAY.w / 2, B_PLAY.cy - B_PLAY.h / 2, B_PLAY.w, B_PLAY.h, 8);
    // CLOSE
    g.fillStyle(0x241505, 0.95);
    g.fillRoundedRect(B_CLOSE.cx - B_CLOSE.w / 2, B_CLOSE.cy - B_CLOSE.h / 2, B_CLOSE.w, B_CLOSE.h, 8);
    g.lineStyle(1.3, ORANGE, 0.8);
    g.strokeRoundedRect(B_CLOSE.cx - B_CLOSE.w / 2, B_CLOSE.cy - B_CLOSE.h / 2, B_CLOSE.w, B_CLOSE.h, 8);

    raw(this.wbdTitle, tr('WEEKLY CHALLENGE'));
    raw(this.wbdSub, tr('WEEK') + ' ' + info.week + '  \u00B7  ' + tr(info.name) + '  \u00B7  ' + daysLabel(info.daysLeft));
    raw(this.wbdBest, tr('YOUR BEST') + ' ' + fmtScore(bestOf()));
    raw(this.wbdHead, tr('LOCAL LEADERBOARD'));
    raw(this.wbdNote, tr('THIS DEVICE'));
    raw(this.wbdList, boardText());
    raw(this.wbdPlayT, tr('PLAY WEEKLY'));
    raw(this.wbdCloseT, tr('CLOSE'));
  };

  GameScene.prototype.openWeeklyBoard = function () {
    if (!this.weeklyBoardLayer) return;
    this.weeklyOpen = true;
    this.paintWeeklyBoard();
    this.weeklyBoardLayer.y = this.uiOff || 0;
    this.weeklyBoardLayer.setVisible(true).setAlpha(0);
    this.tweens.add({ targets: this.weeklyBoardLayer, alpha: 1, duration: 140 });
  };

  GameScene.prototype.closeWeeklyBoard = function () {
    this.weeklyOpen = false;
    if (this.weeklyBoardLayer) this.weeklyBoardLayer.setVisible(false);
  };

  GameScene.prototype.startWeekly = function () {
    this.closeWeeklyBoard();
    LDD.audio.unlock();
    this._weeklyPending = true;
    return this.startGame(false);
  };

  /* ------------------------------------------------------- over-screen ----- */

  function setOverShare(sc, en) {
    var b = sc && sc.overShareBtn;
    if (!b) return;
    b.t._en = en;
    raw(b.t, tr(en));
  }

  function refreshOverShare(sc) {
    setOverShare(sc, 'SHARE');
  }

  /* -------------------------------------------------------------- hooks ---- */

  var baseBuildMenu = GameScene.prototype.buildMenu;
  GameScene.prototype.buildMenu = function () {
    var r = baseBuildMenu.apply(this, arguments);
    this.buildWeeklyPanel();
    return r;
  };

  var baseRefreshMenu = GameScene.prototype.refreshMenu;
  GameScene.prototype.refreshMenu = function () {
    var r = baseRefreshMenu.apply(this, arguments);
    this.paintWeekly();
    if (this.weeklyOpen) this.paintWeeklyBoard();
    return r;
  };

  var baseShowMenu = GameScene.prototype.showMenu;
  GameScene.prototype.showMenu = function () {
    this.closeWeeklyBoard();
    var r = baseShowMenu.apply(this, arguments);
    this.paintWeekly();
    return r;
  };

  var basePlaceMenu = GameScene.prototype.placeMenu;
  GameScene.prototype.placeMenu = function () {
    var r = basePlaceMenu.apply(this, arguments);
    if (this.weeklyBoardLayer) this.weeklyBoardLayer.y = this.uiOff || 0;
    if (this.menuLayer) this.menuLayer.y = this.uiOff || 0;
    return r;
  };

  var baseBuildOver = GameScene.prototype.buildGameOver;
  GameScene.prototype.buildGameOver = function () {
    var r = baseBuildOver.apply(this, arguments);
    var self = this;
    var b = this.addButton(this.overLayer, 'SHARE', W / 2, 552, 232, 38, function () {
      LDD.audio.ui();
      var p = LDD.share.score(self, false);
      if (p && typeof p.then === 'function') {
        p.then(function (mode) {
          if (mode !== 'share' && mode !== 'copy') return;
          setOverShare(self, 'COPIED \u2713');
          if (self._overShareT) clearTimeout(self._overShareT);
          self._overShareT = setTimeout(function () {
            self._overShareT = 0;
            if (self.mode === 'over' && self.overLayer && self.overLayer.visible) refreshOverShare(self);
          }, 2000);
        });
      }
    }, { size: 15, color: ORANGE });
    b.group = 'over';
    this.overShareBtn = b;
    this.setGroup('over', false);
    return r;
  };

  var baseClickHome = GameScene.prototype.clickHome;
  GameScene.prototype.clickHome = function (p) {
    // the fresh menu has only PLAY, MY FLEET and SETTINGS
    if (LDD.systemsUnlocked && !LDD.systemsUnlocked()) return baseClickHome.apply(this, arguments);
    var py = p.y - (this.uiOff || 0);
    if (this.weeklyOpen) {
      if (inBox(p.x, py, B_PLAY)) {
        LDD.audio.ui();
        this.startWeekly();
        return true;
      }
      if (inBox(p.x, py, B_CLOSE)) {
        LDD.audio.ui();
        this.closeWeeklyBoard();
        return true;
      }
      // a tap outside the card closes it; taps inside do nothing
      if (p.x < BPANEL.x || p.x > BPANEL.x + BPANEL.w || py < BPANEL.y || py > BPANEL.y + BPANEL.h) {
        LDD.audio.ui();
        this.closeWeeklyBoard();
      }
      return true;
    }
    var oy = gshift();
    if (inRect(p.x, py, { x: BTN.x, y: BTN.y + oy, w: BTN.w, h: BTN.h })) {
      LDD.audio.ui();
      this.startWeekly();
      return true;
    }
    if (inRect(p.x, py, { x: PANEL.x, y: PANEL.y + oy, w: PANEL.w, h: PANEL.h })) {
      LDD.audio.ui();
      this.openWeeklyBoard();
      return true;
    }
    return baseClickHome.apply(this, arguments);
  };

  var baseSetLang = LDD.setLang;
  if (typeof baseSetLang === 'function') {
    LDD.setLang = function (lang) {
      var r = baseSetLang.apply(this, arguments);
      try {
        var g = window.__lddGame;
        var sc = g && g.scene && g.scene.scenes && g.scene.scenes[0];
        if (sc && sc.mode === 'menu' && typeof sc.refreshMenu === 'function') sc.refreshMenu();
        if (sc && sc.overShareBtn) refreshOverShare(sc);
      } catch (e) { /* keep the language change */ }
      return r;
    };
  }

  /* --------------------------------------------------------- public API ---- */

  // Online leaderboard slot for later. No network call is made today.
  var online = {
    enabled: false,
    fetch: function () { return Promise.resolve(null); },
    submit: function () { return Promise.resolve({ ok: false, offline: true }); }
  };

  LDD.weekly = {
    KEY: KEY, KEEP: KEEP, ARCHIVE_MAX: ARCHIVE_MAX,
    challenges: CHALLENGES,
    weekFor: weekFor,
    info: weekFor,
    current: currentInfo,
    seed: function () { return currentInfo().seed; },
    data: loadData,
    results: results,
    best: bestOf,
    archive: archiveOf,
    record: record,
    boardLines: boardLines,
    boardText: boardText,
    shareText: shareText,
    daysLeft: function () { return currentInfo().daysLeft; },
    labels: {
      panel: PANEL, btn: BTN, play: B_PLAY, close: B_CLOSE, board: BPANEL
    },
    online: online
  };
})(window.LDD);
