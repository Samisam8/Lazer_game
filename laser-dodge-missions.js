/* ============================================================================
 *  LASER DODGE & DASH — daily missions + weekly challenge
 *  Three missions per local day from a pool, tracked during real play, auto
 *  claimed with a toast, reset at local midnight. One weekly challenge per ISO
 *  week with its own bar and reward. Also the shared modal helper.
 *  New key: laserdash.missions.v1
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var MONO = LDD.MONO;
  var DISPLAY = LDD.DISPLAY || 'Orbitron, Arial, sans-serif';
  var GameScene = LDD.GameScene;

  var KEY = 'laserdash.missions.v1';

  /* ---------------------------------------------------------- modal helper --- */

  /** Dark neon panel with a header and a close X. Returns a container layer. */
  LDD.panel = function (scene, depth, title, sub) {
    var layer = scene.add.container(0, scene.uiOff).setDepth(depth);
    var g = scene.add.graphics();
    g.fillStyle(0x050a12, 1);
    g.fillRoundedRect(10, 16, W - 20, 628, 18);
    g.lineStyle(1.6, COL.cyan, 0.75);
    g.strokeRoundedRect(10, 16, W - 20, 628, 18);
    g.fillStyle(0x081824, 1);
    g.fillRoundedRect(10, 16, W - 20, 46, 16);
    g.lineStyle(1, COL.gold, 0.45);
    g.lineBetween(26, 62, W - 26, 62);
    g.lineStyle(1.6, COL.steel, 0.9);
    g.strokeCircle(W - 32, 39, 14);
    g.lineBetween(W - 37, 34, W - 27, 44);
    g.lineBetween(W - 27, 34, W - 37, 44);
    layer.add(g);
    var t = scene.add.text(26, 27, title, {
      fontFamily: DISPLAY, fontSize: '15px', fontStyle: 'bold', color: '#e6fbff'
    });
    layer.add(t);
    if (sub) {
      var s = scene.add.text(26, 46, sub, {
        fontFamily: MONO, fontSize: '8px', color: '#7ea6bd'
      });
      layer.add(s);
    }
    return layer;
  };

  LDD.panelClose = function (p) {
    return Math.hypot(p.x - (W - 32), p.y - 39) <= 24;
  };

  /* --------------------------------------------------------------- missions --- */

  var POOL = [
    { id: 'kill', label: 'KILL {n} ENEMIES', unit: 'kills', t: [10, 18, 25], coins: 25 },
    { id: 'orb', label: 'COLLECT {n} COINS', unit: 'orbs', t: [8, 14, 20], coins: 25 },
    { id: 'graze', label: 'GRAZE {n} LASERS', unit: 'near', t: [5, 9, 13], coins: 30 },
    { id: 'combo', label: 'REACH A \u00D7{n} COMBO', unit: 'combo', t: [5, 8, 12], coins: 30 },
    { id: 'time', label: 'SURVIVE {n} SECONDS', unit: 'time', t: [40, 60, 80], coins: 30 },
    { id: 'score', label: 'SCORE {n} IN ONE RUN', unit: 'score', t: [1500, 2500, 3500], coins: 35 },
    { id: 'star', label: 'CLEAR A LEVEL WITH 3 STARS', unit: 'stars', t: [3, 3, 3], coins: 50 }
  ];
  var WEEK_GOAL = 6000;
  var WEEK_COINS = 150;

  function today() {
    return LDD.todayKey();
  }

  function blank() {
    return { d: '', list: [], w: { k: '', p: 0, c: 0 } };
  }

  function seed(list, day) {
    var rng = LDD.seedRng(LDD.localDayNumber(day) * 977 + 13);
    var picks = [0, 1, 2];
    var out = [];
    var used = {};
    while (out.length < 3) {
      var i = Math.floor(rng() * POOL.length);
      if (used[i]) continue;
      used[i] = 1;
      var def = POOL[i];
      var tier = out.length % 3;
      out.push({
        id: def.id, t: def.t[Math.min(tier, def.t.length - 1)],
        p: 0, done: 0, c: 0
      });
    }
    return out;
  }

  function load() {
    var o = LDD.readJSON(KEY, null);
    var day = today();
    if (!o || typeof o !== 'object' || o.d !== day || !Array.isArray(o.list) || o.list.length !== 3) {
      o = { d: day, list: seed(null, day), w: (o && o.w) || { k: '', p: 0, c: 0 } };
    }
    var wk = LDD.isoWeekKey();
    if (!o.w || o.w.k !== wk) o.w = { k: wk, p: 0, c: 0 };
    o.list = o.list.map(function (m) {
      return {
        id: String(m.id || 'kill'), t: Math.max(1, parseInt(m.t, 10) || 10),
        p: Math.max(0, parseInt(m.p, 10) || 0),
        done: m.done ? 1 : 0, c: m.c ? 1 : 0
      };
    });
    return o;
  }

  function save(o) {
    LDD.safeSet(KEY, JSON.stringify(o));
  }

  function defOf(id) {
    for (var i = 0; i < POOL.length; i++) if (POOL[i].id === id) return POOL[i];
    return POOL[0];
  }

  LDD.missionLabel = function (m) {
    var d = defOf(m.id);
    return d.label.replace('{n}', String(m.t));
  };

  LDD.missionCoins = function (m) {
    return defOf(m.id).coins;
  };

  LDD.dailyMissions = function () {
    var o = load();
    save(o);
    return o;
  };

  LDD.weeklyInfo = function () {
    var o = load();
    save(o);
    return { week: o.w.k, prog: Math.min(WEEK_GOAL, o.w.p), goal: WEEK_GOAL, done: o.w.p >= WEEK_GOAL, claimed: !!o.w.c };
  };

  /** Advance missions from a run. Called live for counter kinds. */
  LDD.missionEvent = function (scene, kind, amount, runOnly) {
    var o = load();
    var changed = false;
    for (var i = 0; i < o.list.length; i++) {
      var m = o.list[i];
      if (m.done || defOf(m.id).unit !== kind) continue;
      if (kind === 'combo' || kind === 'time' || kind === 'score' || kind === 'stars') {
        m.p = Math.max(m.p, Math.min(m.t, Math.round(amount)));
      } else {
        m.p = Math.min(m.t, m.p + amount);
      }
      changed = true;
      if (m.p >= m.t) {
        m.done = 1;
        if (!m.c) {
          m.c = 1;
          var gain = defOf(m.id).coins;
          LDD.addCoins(gain);
          if (scene) {
            scene.audio.mission();
            LDD.toast(scene, 'MISSION DONE  +' + gain + ' COINS', COL.gold);
          }
        }
      }
    }
    if (changed) save(o);
    if (scene) scene.paintMissionBars && scene.paintMissionBars();
  };

  /* --------------------------------------------------------------- tracking --- */

  var baseAdd = GameScene.prototype.addMissionProgress;
  GameScene.prototype.addMissionProgress = function (kind, amount) {
    baseAdd.call(this, kind, amount);
    if (this.mode === 'play') LDD.missionEvent(this, kind, amount || 1);
  };

  var baseCombo = GameScene.prototype.addCombo;
  GameScene.prototype.addCombo = function () {
    baseCombo.call(this);
    if (this.mode === 'play' && this.combo > 1) LDD.missionEvent(this, 'combo', this.combo);
  };

  function flushRun(scene, stars) {
    LDD.missionEvent(scene, 'time', Math.floor(scene.runTime || 0));
    LDD.missionEvent(scene, 'score', Math.floor(scene.score || 0));
    if (stars) LDD.missionEvent(scene, 'stars', stars);
    var wi = LDD.weeklyInfo();
    if (!wi.claimed && scene.score > wi.prog) {
      var o = load();
      o.w.p = Math.floor(scene.score);
      save(o);
    }
  }

  var baseDie = GameScene.prototype.die;
  GameScene.prototype.die = function () {
    flushRun(this, 0);
    baseDie.call(this);
  };

  var baseWin = GameScene.prototype.campaignWin;
  GameScene.prototype.campaignWin = function () {
    var lv = this.levelNum;
    var stars = this.levelStars || 0;
    var before = LDD.levelStars(lv);
    baseWin.call(this);
    flushRun(this, Math.max(stars, LDD.levelStars(lv), before));
  };

  /* ------------------------------------------------------------- menu bars --- */

  var BAR_Y = 590;
  // the next-goal bar (piece 30) pushes the home panels down while it is shown
  function gshift() {
    return (LDD.goal && LDD.goal.shift) ? LDD.goal.shift() : 0;
  }

  GameScene.prototype.buildMissionBars = function () {
    if (!this.menuLayer || this.misG) return;
    this.misG = this.add.graphics();
    this.menuLayer.add(this.misG);
    this.misLabels = [];
    for (var i = 0; i < 3; i++) {
      var t = this.add.text(24 + i * 118, BAR_Y, '', {
        fontFamily: MONO, fontSize: '7px', color: '#7ea6bd'
      });
      this.menuLayer.add(t);
      this.misLabels.push(t);
    }
    this.paintMissionBars();
  };

  GameScene.prototype.paintMissionBars = function () {
    if (!this.misG) return;
    var g = this.misG;
    if (LDD.systemsUnlocked && !LDD.systemsUnlocked()) {
      g.clear();
      g.setVisible(false);
      if (this.misLabels) for (var h = 0; h < this.misLabels.length; h++) this.misLabels[h].setVisible(false);
      return;
    }
    g.setVisible(true);
    if (this.misLabels) for (var v = 0; v < this.misLabels.length; v++) this.misLabels[v].setVisible(true);
    var o = load();
    g.clear();
    var by = BAR_Y + (gshift() ? 50 : 0);
    for (var i = 0; i < 3; i++) {
      var m = o.list[i];
      var def = defOf(m.id);
      var x = 24 + i * 118;
      var w = 104;
      g.fillStyle(0x000000, 0.5);
      g.fillRoundedRect(x, by + 12, w, 4, 2);
      var r = m.done ? 1 : Math.min(1, m.p / m.t);
      if (r > 0) {
        g.fillStyle(m.done ? COL.orb : COL.magenta, 0.95);
        g.fillRoundedRect(x, by + 12, Math.max(2, w * r), 4, 2);
      }
      g.lineStyle(0.8, 0x2a4a5c, 0.8);
      g.strokeRoundedRect(x, by + 12, w, 4, 2);
      var short = def.id.toUpperCase().slice(0, 6);
      this.misLabels[i].setY(by);
      this.misLabels[i].setText(m.done ? short + ' DONE' : short + ' ' + Math.min(m.p, m.t) + '/' + m.t)
        .setColor(m.done ? '#9dff6b' : '#7ea6bd');
    }
  };

  /* ---------------------------------------------------------------- screen --- */

  var S_DEPTH = 88;

  GameScene.prototype.openMissions = function () {
    if (this.misOpen || this.mode !== 'menu') return;
    if (LDD.systemsUnlocked && !LDD.systemsUnlocked()) return;
    this.misOpen = true;
    if (this.setMenuChrome) this.setMenuChrome(false);
    var o = load();
    var wi = LDD.weeklyInfo();
    var layer = LDD.panel(this, S_DEPTH, 'DAILY MISSIONS', 'RESET AT LOCAL MIDNIGHT  \u00B7  ' + o.d);
    var g = this.add.graphics();
    layer.add(g);
    this.misRows = [];

    for (var i = 0; i < 3; i++) {
      var m = o.list[i];
      var def = defOf(m.id);
      var y = 78 + i * 64;
      g.fillStyle(0x08131f, 0.9);
      g.fillRoundedRect(22, y, W - 44, 54, 12);
      g.lineStyle(1, m.done ? COL.orb : 0x24505f, 0.85);
      g.strokeRoundedRect(22, y, W - 44, 54, 12);
      var name = this.add.text(34, y + 8, LDD.missionLabel(m), {
        fontFamily: MONO, fontSize: '9px', color: m.done ? '#9dff6b' : '#dbeafe'
      });
      var rew = this.add.text(W - 34, y + 8, '+' + def.coins + 'c', {
        fontFamily: DISPLAY, fontSize: '11px', fontStyle: 'bold', color: m.done ? '#9dff6b' : '#ffd257'
      }).setOrigin(1, 0);
      var val = this.add.text(34, y + 22, Math.min(m.p, m.t) + ' / ' + m.t, {
        fontFamily: MONO, fontSize: '8px', color: '#7ea6bd'
      });
      var bar = this.add.graphics();
      var r = m.done ? 1 : Math.min(1, m.p / m.t);
      bar.fillStyle(0x000000, 0.55);
      bar.fillRoundedRect(34, y + 40, W - 68, 6, 3);
      if (r > 0) {
        bar.fillStyle(m.done ? COL.orb : COL.magenta, 0.95);
        bar.fillRoundedRect(34, y + 40, Math.max(3, (W - 68) * r), 6, 3);
      }
      layer.add([name, rew, val, bar]);
      this.misRows.push(y);
    }

    // weekly
    var wy = 286;
    g.fillStyle(0x140b1c, 0.92);
    g.fillRoundedRect(22, wy, W - 44, 122, 14);
    g.lineStyle(1.4, COL.violet, 0.9);
    g.strokeRoundedRect(22, wy, W - 44, 122, 14);
    var wt = this.add.text(34, wy + 12, 'WEEKLY  \u00B7  ' + wi.week, {
      fontFamily: DISPLAY, fontSize: '11px', fontStyle: 'bold', color: '#e9d5ff'
    });
    var wd = this.add.text(34, wy + 30, 'SCORE ' + wi.goal + ' IN ONE RUN', {
      fontFamily: MONO, fontSize: '9px', color: '#dbeafe'
    });
    var wv = this.add.text(34, wy + 50, Math.min(wi.prog, wi.goal) + ' / ' + wi.goal, {
      fontFamily: MONO, fontSize: '8px', color: '#b9a0d6'
    });
    var wr = this.add.text(W - 34, wy + 12, '+' + WEEK_COINS + 'c', {
      fontFamily: DISPLAY, fontSize: '11px', fontStyle: 'bold', color: '#ffd257'
    }).setOrigin(1, 0);
    var wb = this.add.graphics();
    wb.fillStyle(0x000000, 0.55);
    wb.fillRoundedRect(34, wy + 66, W - 68, 7, 3);
    var wrr = Math.min(1, wi.prog / wi.goal);
    if (wrr > 0) {
      wb.fillStyle(COL.violet, 0.95);
      wb.fillRoundedRect(34, wy + 66, Math.max(3, (W - 68) * wrr), 7, 3);
    }
    layer.add([wt, wd, wv, wr, wb]);

    this.weekBtn = { x: 34, y: wy + 84, w: W - 68, h: 28, on: wi.done && !wi.claimed };
    this.misBtn = this.add.graphics();
    layer.add(this.misBtn);
    this.weekLabel = this.add.text(W / 2, wy + 98, wi.claimed ? 'WEEKLY REWARD CLAIMED' :
      wi.done ? 'TAP TO CLAIM  +' + WEEK_COINS + ' COINS' : 'CHALLENGE IN PROGRESS', {
      fontFamily: DISPLAY, fontSize: '10px', fontStyle: 'bold',
      color: wi.done && !wi.claimed ? '#ffe8a3' : '#7f8fa3'
    }).setOrigin(0.5);
    layer.add(this.weekLabel);
    this.paintWeekBtn();

    var hint = this.add.text(W / 2, 560, 'MISSIONS AUTO-CLAIM WHEN YOU FINISH THEM', {
      fontFamily: MONO, fontSize: '8px', color: '#5f8ba3'
    }).setOrigin(0.5);
    layer.add(hint);
    this.misLayer = layer;
  };

  GameScene.prototype.paintWeekBtn = function () {
    var b = this.weekBtn;
    if (!b || !this.misBtn) return;
    var g = this.misBtn;
    g.clear();
    g.fillStyle(b.on ? 0x7a4a06 : 0x0d1a26, 0.95);
    g.fillRoundedRect(b.x, b.y, b.w, b.h, 9);
    g.lineStyle(1.3, b.on ? COL.gold : 0x1d4a5c, 0.9);
    g.strokeRoundedRect(b.x, b.y, b.w, b.h, 9);
  };

  GameScene.prototype.closeMissions = function () {
    if (this.misLayer) { this.misLayer.destroy(true); this.misLayer = null; }
    this.misOpen = false;
    if (this.setMenuChrome) this.setMenuChrome(true);
  };

  GameScene.prototype.clickMissions = function (p) {
    var py = p.y - this.uiOff;
    if (LDD.panelClose({ x: p.x, y: py })) { this.audio.close(); this.closeMissions(); return true; }
    var b = this.weekBtn;
    if (b && b.on && p.x >= b.x && p.x <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
      var o = load();
      o.w.c = 1;
      save(o);
      LDD.addCoins(WEEK_COINS);
      this.audio.mission();
      LDD.toast(this, 'WEEKLY DONE  +' + WEEK_COINS + ' COINS', COL.violet);
      this.closeMissions();
      this.openMissions();
      this.refreshMenu();
      return true;
    }
    return true;
  };

  /* -------------------------------------------------------------- wrappers --- */

  var baseBuild = GameScene.prototype.buildMenu;
  GameScene.prototype.buildMenu = function () {
    baseBuild.call(this);
    this.buildMissionBars();
  };

  var baseRefresh = GameScene.prototype.refreshMenu;
  GameScene.prototype.refreshMenu = function () {
    baseRefresh.call(this);
    this.paintMissionBars();
  };
})(window.LDD);
