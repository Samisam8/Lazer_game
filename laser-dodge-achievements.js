/* ============================================================================
 *  LASER DODGE & DASH — 40 achievements
 *  Scrollable panel in the modal style: locked rows greyed with their
 *  condition, unlocked rows with a gold tick. A toast fires in play and on the
 *  menu, and the header counts n/40. New key: laserdash.ach.v1
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var MONO = LDD.MONO;
  var DISPLAY = LDD.DISPLAY || 'Orbitron, Arial, sans-serif';
  var GameScene = LDD.GameScene;

  var KEY = 'laserdash.ach.v1';

  /* ------------------------------------------------------------ definitions --- */

  // need(env) -> [have, want]. Text is the locked condition.
  var DEFS = [
    { id: 'run1', name: 'LIFT OFF', hint: 'Finish your first run', f: function (e) { return [e.runs, 1]; } },
    { id: 'win1', name: 'FIRST BLOOD', hint: 'Clear any campaign level', f: function (e) { return [e.clears, 1]; } },
    { id: 'k10', name: 'TRIGGER HAPPY', hint: 'Destroy 10 enemies', f: function (e) { return [e.kills, 10]; } },
    { id: 'k50', name: 'GUNNER', hint: 'Destroy 50 enemies', f: function (e) { return [e.kills, 50]; } },
    { id: 'k100', name: 'ACE', hint: 'Destroy 100 enemies', f: function (e) { return [e.kills, 100]; } },
    { id: 'k500', name: 'SQUADRON KILLER', hint: 'Destroy 500 enemies', f: function (e) { return [e.kills, 500]; } },
    { id: 'k1000', name: 'DREAD SLAYER', hint: 'Destroy 1000 enemies', f: function (e) { return [e.kills, 1000]; } },
    { id: 's31', name: 'PERFECT CLEAR', hint: '3-star one level', f: function (e) { return [e.perfect, 1]; } },
    { id: 's310', name: 'STAR COLLECTOR', hint: '3-star 10 levels', f: function (e) { return [e.perfect, 10]; } },
    { id: 's3all', name: 'GALAXY PERFECT', hint: '3-star every level', f: function (e) { return [e.perfect, e.totalLevels]; } },
    { id: 'lv10', name: 'DEEP RUN', hint: 'Reach level 10', f: function (e) { return [e.unlocked, 10]; } },
    { id: 'lv20', name: 'INTO THE VOID', hint: 'Reach level 20', f: function (e) { return [e.unlocked, 20]; } },
    { id: 'allLv', name: 'CAMPAIGN DONE', hint: 'Clear all 24 levels', f: function (e) { return [e.clears, e.totalLevels]; } },
    { id: 'boss1', name: 'BOSS BREAKER', hint: 'Destroy a boss', f: function (e) { return [e.bosses, 1]; } },
    { id: 'boss5', name: 'BOSS HUNTER', hint: 'Destroy 5 bosses', f: function (e) { return [e.bosses, 5]; } },
    { id: 'c5', name: 'WARM CHAIN', hint: 'Reach a \u00D75 combo', f: function (e) { return [e.combo, 5]; } },
    { id: 'c10', name: 'HOT CHAIN', hint: 'Reach a \u00D710 combo', f: function (e) { return [e.combo, 10]; } },
    { id: 'c20', name: 'UNBROKEN', hint: 'Reach a \u00D720 combo', f: function (e) { return [e.combo, 20]; } },
    { id: 'o100', name: 'POCKET FULL', hint: 'Collect 100 coins in runs', f: function (e) { return [e.orbs, 100]; } },
    { id: 'o500', name: 'TREASURY', hint: 'Collect 500 coins in runs', f: function (e) { return [e.orbs, 500]; } },
    { id: 'g50', name: 'CLOSE CALL', hint: 'Graze 50 lasers', f: function (e) { return [e.graze, 50]; } },
    { id: 'g200', name: 'GHOST PILOT', hint: 'Graze 200 lasers', f: function (e) { return [e.graze, 200]; } },
    { id: 'sc1k', name: 'FOUR FIGURES', hint: 'Score 1,000', f: function (e) { return [e.best, 1000]; } },
    { id: 'sc3k', name: 'HIGH ROLLER', hint: 'Score 3,000', f: function (e) { return [e.best, 3000]; } },
    { id: 'sc5k', name: 'STAR RUNNER', hint: 'Score 5,000', f: function (e) { return [e.best, 5000]; } },
    { id: 'sc10k', name: 'LEGEND', hint: 'Score 10,000', f: function (e) { return [e.best, 10000]; } },
    { id: 'coin500', name: 'SAVER', hint: 'Hold 500 coins', f: function (e) { return [e.coins, 500]; } },
    { id: 'coin2k', name: 'MAGNATE', hint: 'Hold 2,000 coins', f: function (e) { return [e.coins, 2000]; } },
    { id: 'st3', name: 'HABIT', hint: 'Reach streak day 3', f: function (e) { return [e.streak, 3]; } },
    { id: 'st7', name: 'WEEK ONE', hint: 'Reach streak day 7', f: function (e) { return [e.streak, 7]; } },
    { id: 'r5', name: 'PILOT', hint: 'Finish 5 runs', f: function (e) { return [e.runs, 5]; } },
    { id: 'r25', name: 'VETERAN', hint: 'Finish 25 runs', f: function (e) { return [e.runs, 25]; } },
    { id: 'r100', name: 'CENTURION', hint: 'Finish 100 runs', f: function (e) { return [e.runs, 100]; } },
    { id: 'w5', name: 'CAMPAIGNER', hint: 'Clear 5 levels', f: function (e) { return [e.clears, 5]; } },
    { id: 'w12', name: 'HALFWAY', hint: 'Clear 12 levels', f: function (e) { return [e.clears, 12]; } },
    { id: 'pres1', name: 'REBORN', hint: 'Prestige once', f: function (e) { return [e.prestige, 1]; } },
    { id: 'pres3', name: 'CYCLE MASTER', hint: 'Prestige three times', f: function (e) { return [e.prestige, 3]; } },
    { id: 'board5', name: 'BOARD REGULAR', hint: 'Reach the top-10 board', f: function (e) { return [e.board, 1]; } },
    { id: 'skin2', name: 'NEW PAINT', hint: 'Own 2 ships', f: function (e) { return [e.skins, 2]; } },
    { id: 'surv90', name: 'IRON HULL', hint: 'Survive 90 seconds in one run', f: function (e) { return [e.bestTime, 90]; } }
  ];

  /* ------------------------------------------------------------- stored --- */

  function blank() {
    return {
      u: {}, k: 0, r: 0, w: 0, c: 0, o: 0, g: 0, b: 0, t: 0,
      sk: 0, run: ''
    };
  }

  function load() {
    var o = LDD.readJSON(KEY, null);
    if (!o || typeof o !== 'object') return blank();
    var b = blank();
    b.u = o.u && typeof o.u === 'object' ? o.u : {};
    b.k = Math.max(0, parseInt(o.k, 10) || 0);
    b.r = Math.max(0, parseInt(o.r, 10) || 0);
    b.w = Math.max(0, parseInt(o.w, 10) || 0);
    b.c = Math.max(0, parseInt(o.c, 10) || 0);
    b.o = Math.max(0, parseInt(o.o, 10) || 0);
    b.g = Math.max(0, parseInt(o.g, 10) || 0);
    b.b = Math.max(0, parseInt(o.b, 10) || 0);
    b.boss = Math.max(0, parseInt(o.boss, 10) || 0);
    b.sk = Math.max(0, parseInt(o.sk, 10) || 0);
    b.run = typeof o.run === 'string' ? o.run : '';
    return b;
  }

  function save(o) {
    LDD.safeSet(KEY, JSON.stringify(o));
  }

  LDD.achCount = function () {
    var o = load();
    var n = 0;
    for (var i = 0; i < DEFS.length; i++) if (o.u[DEFS[i].id]) n++;
    return n;
  };

  function env(scene) {
    var prof = LDD.profile || {};
    var lv = LDD.levelsGot ? LDD.levelsGot() : { unlocked: 1, stars: {} };
    var cleared = 0, perfect = 0;
    for (var i = 1; i <= LDD.LEVELS.length; i++) {
      var st = LDD.levelStars(i);
      if (st > 0) cleared++;
      if (st >= 3) perfect++;
    }
    var st = LDD.streakInfo ? LDD.streakInfo() : { best: 0 };
    var pr = LDD.prestigeInfo ? LDD.prestigeInfo() : { n: 0 };
    var bd = 0;
    try { bd = LDD.boardCount ? LDD.boardCount() : 0; } catch (e) { bd = 0; }
    var a = load();
    var runTime = scene && scene.runTime ? scene.runTime : 0;
    return {
      runs: a.r, clears: cleared, perfect: perfect, kills: a.k,
      totalLevels: LDD.LEVELS.length, unlocked: lv.unlocked || 1,
      bosses: a.boss, combo: a.c, orbs: a.o, graze: a.g,
      best: Math.max(prof.best || 0, scene && scene.best || 0, parseInt(LDD.safeGet(LDD.BEST_KEY, '0'), 10) || 0),
      coins: prof.coins || 0,
      streak: st.best || 0, prestige: pr.n || 0,
      board: bd, skins: prof.owned ? Object.keys(prof.owned).length : 1,
      bestTime: Math.max(a.t || 0, runTime)
    };
  }

  /** Look for new unlocks. quiet=true skips the toast (menu boot). */
  LDD.checkAch = function (scene, quiet) {
    var a = load();
    var e = env(scene);
    var fresh = [];
    for (var i = 0; i < DEFS.length; i++) {
      var d = DEFS[i];
      if (a.u[d.id]) continue;
      var v = d.f(e);
      if (v[0] >= v[1]) {
        a.u[d.id] = 1;
        fresh.push(d.name);
      }
    }
    if (!fresh.length) return 0;
    save(a);
    if (!quiet && scene) {
      scene.audio.mission();
      LDD.toast(scene, 'ACHIEVEMENT  ' + fresh[0], COL.gold);
    }
    if (scene && scene.paintAchCount) scene.paintAchCount();
    return fresh.length;
  };

  /* -------------------------------------------------------------- tracking --- */

  var baseAdd = GameScene.prototype.addMissionProgress;
  GameScene.prototype.addMissionProgress = function (kind, amount) {
    baseAdd.call(this, kind, amount);
    if (this.mode !== 'play') return;
    var a = load();
    var changed = false;
    if (kind === 'kills') { a.k += amount || 1; changed = true; }
    if (kind === 'orbs') { a.o += amount || 1; changed = true; }
    if (kind === 'near') { a.g += amount || 1; changed = true; }
    if (changed && (a.k + a.o + a.g) % 5 === 0) save(a);
    if (changed) LDD.checkAch(this, false);
  };

  var baseCombo = GameScene.prototype.addCombo;
  GameScene.prototype.addCombo = function () {
    baseCombo.call(this);
    if (this.mode !== 'play' || this.combo <= 1) return;
    var a = load();
    if (this.combo > a.c) { a.c = this.combo; save(a); LDD.checkAch(this, false); }
  };

  var baseBoss = GameScene.prototype.killBoss;
  GameScene.prototype.killBoss = function () {
    baseBoss.call(this);
    var a = load();
    a.boss += 1;
    save(a);
    LDD.checkAch(this, false);
  };

  function runDone(scene) {
    var a = load();
    a.r += 1;
    if (scene && scene.runTime > a.t) a.t = Math.floor(scene.runTime);
    save(a);
    LDD.checkAch(scene, false);
  }

  var baseDie = GameScene.prototype.die;
  GameScene.prototype.die = function () {
    baseDie.call(this);
    runDone(this);
  };

  var baseWin = GameScene.prototype.campaignWin;
  GameScene.prototype.campaignWin = function () {
    baseWin.call(this);
    var a = load();
    a.w += 1;
    save(a);
    LDD.checkAch(this, false);
  };

  /* ---------------------------------------------------------------- panel --- */

  var DEPTH = 89;
  var ROW = 46;

  GameScene.prototype.openAwards = function () {
    if (this.awardsOpen || this.mode !== 'menu') return;
    if (LDD.systemsUnlocked && !LDD.systemsUnlocked()) return;
    this.awardsOpen = true;
    if (this.setMenuChrome) this.setMenuChrome(false);
    var self = this;
    var layer = LDD.panel(this, DEPTH, 'ACHIEVEMENTS', '');
    this.achLayer = layer;
    this.achSub = this.add.text(W - 72, 29, '', {
      fontFamily: DISPLAY, fontSize: '9px', fontStyle: 'bold', color: '#ffd257'
    }).setOrigin(1, 0);
    layer.add(this.achSub);
    this.paintAchCount();

    var a = load();
    var content = this.add.container(0, 0);
    var rowsG = this.add.graphics();
    content.add(rowsG);
    this.achRows = [];
    for (var i = 0; i < DEFS.length; i++) {
      var d = DEFS[i];
      var y = 70 + i * ROW;
      var on = !!a.u[d.id];
      var e = env(this);
      var v = d.f(e);
      rowsG.fillStyle(on ? 0x14200f : 0x0a1220, 0.92);
      rowsG.fillRoundedRect(18, y + 4, W - 36, ROW - 8, 10);
      rowsG.lineStyle(1, on ? COL.orb : 0x1d3542, 0.8);
      rowsG.strokeRoundedRect(18, y + 4, W - 36, ROW - 8, 10);
      var nm = this.add.text(34, y + 10, d.name, {
        fontFamily: DISPLAY, fontSize: '10px', fontStyle: 'bold',
        color: on ? '#d7ffb0' : '#7b8fa1'
      });
      var hint = this.add.text(34, y + 24, on ? 'COMPLETE' : d.hint + '   ' +
        Math.min(v[0], v[1]) + '/' + v[1], {
        fontFamily: MONO, fontSize: '7px', color: on ? '#8fd06a' : '#55707f'
      });
      content.add([nm, hint]);
      if (on) {
        var tick = this.add.graphics();
        tick.lineStyle(2.4, COL.gold, 1);
        tick.lineBetween(W - 62, y + 24, W - 54, y + 32);
        tick.lineBetween(W - 54, y + 32, W - 38, y + 13);
        content.add(tick);
      }
    }
    layer.add(content);
    this.achContent = content;
    this.achY = 0;
    this.achDrag = null;

    var maskG = this.make.graphics({ x: 0, y: 0, add: false });
    maskG.fillStyle(0xffffff);
    maskG.fillRect(12, 68 + this.uiOff, W - 24, 520);
    this.achMask = maskG.createGeometryMask();
    content.setMask(this.achMask);

    var fade = this.add.graphics();
    fade.fillStyle(0x050a12, 0.9);
    fade.fillRect(12, 588, W - 24, 50);
    layer.add(fade);
    var foot = this.add.text(W / 2, 600, LDD.achCount() + ' OF ' + DEFS.length +
      ' DONE  \u00B7  DRAG TO SCROLL', {
      fontFamily: MONO, fontSize: '8px', color: '#7ea6bd'
    }).setOrigin(0.5);
    layer.add(foot);

    this.achMove = function (p) {
      if (!self.awardsOpen) return;
      if (self.achDrag === null) return;
      var dy = (p.y - self.achDrag) / 1;
      self.achDrag = p.y;
      self.achY = LDD.clamp(self.achY + dy, 590 - (70 + DEFS.length * ROW), 0);
      content.y = self.achY;
      content.setMask(self.achMask);
    };
    this.achUp = function () { self.achDrag = null; };
    this.input.on('pointermove', this.achMove);
    this.input.on('pointerup', this.achUp);
    this.input.on('pointerupoutside', this.achUp);
  };

  GameScene.prototype.paintAchCount = function () {
    if (this.achSub) this.achSub.setText(LDD.achCount() + ' / ' + DEFS.length + ' DONE');
  };

  GameScene.prototype.closeAwards = function () {
    if (this.achLayer) { this.achLayer.destroy(true); this.achLayer = null; }
    if (this.achMask) { this.achMask.destroy(); this.achMask = null; }
    if (this.achMove) this.input.off('pointermove', this.achMove);
    if (this.achUp) {
      this.input.off('pointerup', this.achUp);
      this.input.off('pointerupoutside', this.achUp);
    }
    this.achContent = null;
    this.awardsOpen = false;
    if (this.setMenuChrome) this.setMenuChrome(true);
  };

  GameScene.prototype.clickAwards = function (p) {
    var py = p.y - this.uiOff;
    if (LDD.panelClose({ x: p.x, y: py })) {
      this.audio.close();
      this.closeAwards();
      this.refreshMenu();
      return true;
    }
    this.achDrag = p.y;
    return true;
  };

  /* -------------------------------------------------------------- wrappers --- */

  var baseShow = GameScene.prototype.showMenu;
  GameScene.prototype.showMenu = function () {
    baseShow.call(this);
    if (this.awardsOpen) this.closeAwards();
    if (!LDD.systemsUnlocked || LDD.systemsUnlocked()) LDD.checkAch(this, true);
  };

  var baseRefresh = GameScene.prototype.refreshMenu;
  GameScene.prototype.refreshMenu = function () {
    baseRefresh.call(this);
    this.paintAchCount();
  };
})(window.LDD);
