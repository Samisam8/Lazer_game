/* ============================================================================
 *  LASER DODGE & DASH — BOSS RUSH (piece 24)
 *  Unlocks when the player has beaten the first campaign boss (a saved best
 *  on any boss level). One 30 second run against one boss: no regular
 *  enemies, no alien helpers, same ship shield and dash as the campaign and
 *  the same boss attack pattern (boss HP is tuned for the short run in this
 *  mode only; campaign balance is not touched).
 *  Score = damage x10 + time left x50 + win bonus 200. Coins = 50 on a win
 *  plus 1 per 100 points. Best score per boss lives in laserdash.bossrush.v1
 *  ({ bossId: { best, date } }). No campaign record, no unlocks, no XP, and
 *  neither CRAZY nights nor WEEKLY affect a Boss Rush run.
 *  Entry: the BOSS RUSH panel on the menu (under WEEKLY) or a boss card in
 *  the boss list. One unlocked boss starts straight away.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var KEY = 'laserdash.bossrush.v1';
  var DURATION = 30;
  var HP_FACTOR = 0.5;
  var HP_MIN = 90;
  var HP_MAX = 420;
  var W = LDD.W;
  var COL = LDD.COL;
  var FONT = LDD.FONT || 'Orbitron, Arial, sans-serif';
  var MONO = LDD.MONO || 'monospace';
  var DISPLAY = 'Orbitron, Arial, "Helvetica Neue", Helvetica, sans-serif';
  var ORANGE = 0xff8a1f;
  var ORANGE_HI = 0xffd27a;
  var HOT = 0xff8aa6;
  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  function tr(s) { return LDD.t ? LDD.t(s) : s; }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function todayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function fmtScore(n) {
    var s = String(Math.round(n || 0));
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }
  function hex(c) {
    return '#' + ('000000' + (c >>> 0).toString(16)).slice(-6);
  }
  // patched i18n text: write the final string without a second translation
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
  function sceneOf() {
    var g = window.__lddGame;
    return g && g.scene && g.scene.scenes && g.scene.scenes[0];
  }

  /* ---------------------------------------------------------------- content -- */

  var BOSSES = [
    { n: 10, key: 'dread' },
    { n: 20, key: 'ignis' },
    { n: 30, key: 'cryo' },
    { n: 40, key: 'bio' },
    { n: 50, key: 'volt' },
    { n: 60, key: 'void' },
    { n: 70, key: 'medusa' },
    { n: 80, key: 'chrono' },
    { n: 90, key: 'kraken' },
    { n: 100, key: 'fortress' },
    { n: 110, key: 'omega' }
  ];

  function findBoss(id) {
    for (var i = 0; i < BOSSES.length; i++) if (BOSSES[i].key === id) return BOSSES[i];
    return null;
  }
  function bossName(key) {
    return (LDD.BOSS_NAMES && LDD.BOSS_NAMES[key]) || String(key || 'BOSS').toUpperCase();
  }
  function bossColor(key) {
    return (LDD.BOSS_COLORS && LDD.BOSS_COLORS[key]) || ORANGE;
  }
  // campaign boss level definition (real HP source)
  function realDef(n) {
    return (LDD.levelDef ? LDD.levelDef(n) : (LDD.LEVELS ? LDD.LEVELS[n - 1] : null));
  }
  function brHpFor(n) {
    var d = realDef(n);
    var base = (d && d.boss) || 200;
    return Math.max(HP_MIN, Math.min(HP_MAX, Math.round(base * HP_FACTOR)));
  }
  function bossBeaten(n) {
    var g = LDD.levelsGot ? LDD.levelsGot() : null;
    return !!(g && g.best && g.best[n]);
  }

  /* ---------------------------------------------------------------- storage -- */

  function readData() {
    var rawv = null;
    try { rawv = JSON.parse(LDD.safeGet(KEY, '') || 'null'); } catch (e) { rawv = null; }
    var out = {};
    if (!rawv || typeof rawv !== 'object') return out;
    for (var k in rawv) {
      if (!Object.prototype.hasOwnProperty.call(rawv, k)) continue;
      var r = rawv[k];
      if (!r || typeof r !== 'object') continue;
      var b = Math.round(Number(r.best));
      if (!isFinite(b) || b <= 0) continue;
      out[k] = { best: b, date: typeof r.date === 'string' ? r.date.slice(0, 10) : '' };
    }
    return out;
  }
  function writeData(d) {
    try { LDD.safeSet(KEY, JSON.stringify(d)); } catch (e) { /* private mode: memory only */ }
  }
  function bestOf(id) {
    var r = readData()[id];
    return r ? r.best : 0;
  }
  function recordOf(id) {
    return readData()[id] || null;
  }

  function unlockedList() {
    var out = [];
    for (var i = 0; i < BOSSES.length; i++) {
      var b = BOSSES[i];
      if (!bossBeaten(b.n)) continue;
      out.push({
        key: b.key, n: b.n, name: bossName(b.key), color: bossColor(b.key),
        best: bestOf(b.key), record: recordOf(b.key), hp: brHpFor(b.n)
      });
    }
    return out;
  }

  /* ------------------------------------------------------------- formulas --- */

  function scoreFor(dmg, timeLeft, win) {
    var pts = Math.round(Math.max(0, dmg || 0) * 10);
    if (win) pts += Math.round(Math.max(0, timeLeft || 0) * 50) + 200;
    return pts;
  }
  function coinsFor(score, win) {
    return (win ? 50 : 0) + Math.floor(Math.max(0, score || 0) / 100);
  }

  /* -------------------------------------------------------------- layout ---- */

  // Menu mini panel: below the WEEKLY panel and the mode tiles, above the stats.
  var PANEL = { x: 20, y: 500, w: W - 40, h: 42 };
  var MBTN = { x: W - 140, y: 508, w: 112, h: 26 };
  // Boss pick board
  var BPANEL = { x: 24, y: 86, w: W - 48, h: 480 };
  var B_CLOSE = { cx: W / 2, cy: 540, w: 168, h: 36 };
  var CARD = { x0: 38, y0: 170, w: (W - 76 - 12) / 2, h: 48, gap: 6, rowGap: 8 };
  // Result card
  var R_RETRY = { cx: W / 2, cy: 548, w: 244, h: 46 };
  var R_MENU = { cx: W / 2, cy: 606, w: 180, h: 36 };

  /* ------------------------------------------------------- scene: start ---- */

  function hideResult(sc) {
    if (sc._brResult && sc._brResult.layer.visible) {
      if (sc.tweens) sc.tweens.killTweensOf(sc._brResult.layer);
      sc._brResult.layer.setVisible(false).setAlpha(0);
    }
    sc._bossRushOpen = false;
  }

  GameScene.prototype.startBossRush = function (bossId) {
    if (LDD.art && LDD.art.ensureBosses) LDD.art.ensureBosses(this);
    var b = findBoss(bossId);
    if (!b || !bossBeaten(b.n)) return false;
    hideResult(this);
    this.closeBossRushBoard();
    LDD.audio.unlock();
    this._bossRushPending = b.key;
    this.startGame(false, b.n);
    // short 0.8 s boss entry (boss-intro.js), same warning band as the campaign
    if (this.campaign && this.levelDef && this.levelDef.boss && typeof this.beginBossIntro === 'function') {
      this._bossIntroDoneFor = b.n;
      this.beginBossIntro(true);
    }
    return true;
  };

  var baseResetRun = GameScene.prototype.resetRun;
  GameScene.prototype.resetRun = function (daily, level, weekly) {
    var out = baseResetRun.apply(this, arguments);
    var id = this._bossRushPending;
    this._bossRushPending = null;
    if (id && this.campaign && this.levelDef) {
      var b = findBoss(id);
      var real = this.levelDef;
      var d = {};
      for (var k in real) if (Object.prototype.hasOwnProperty.call(real, k)) d[k] = real[k];
      var hp = brHpFor(b.n);
      d.time = DURATION;
      d.kills = 1;
      d.boss = hp;
      d.bossKills = 1;
      d.mix = {};
      d.spawnEvery = 1e9;
      d.maxFoes = 0;
      d.maxBeams = 0;
      d.patterns = [];
      d.interval = 1e9;
      d.bossAliens = false;
      d.final = false;
      d.powers = true;
      d.bossName = bossName(b.key);
      d.name = d.bossName;
      this.levelDef = d;
      // Boss Rush ignores CRAZY nights, the weekly rules and the tier picker
      this.crazy = false;
      this.crazyInfo = null;
      this.crng = null;
      this.tier = 'normal';
      this.tierMult = 1;
      this.scoreScaled = true;
      this.timeMax = DURATION;
      this.timeLeft = DURATION;
      this.hitsLeft = d.lives;
      this.shieldMax = LDD.shieldMax();
      this.shield = this.shieldMax;
      this.killTarget = 1;
      this.kills = 0;
      this.score = 0;
      this.coinsRun = 0;
      this.introT = 0;
      this.levelDone = false;
      this.bossQueued = false;
      this.bossCleared = false;
      this.spawnTimer = 1e9;
      this.laserTimer = 1e9;
      this.orbTimer = 1.2;
      this.campSpawnT = 1e9;
      this.campLaserT = 1e9;
      this.pausedSpawn = 1e9;
      this.levelReward = 0;
      this.levelStars = 0;
      this.levelFirst = false;
      if (this.enemies) this.enemies.length = 0;
      this.bossRush = {
        active: true, ended: false, key: b.key, n: b.n,
        name: d.bossName, color: bossColor(b.key),
        hp: hp, maxHp: hp, dmg: 0, timeLeft: DURATION, timeMax: DURATION,
        score: 0, coins: 0, win: false, reason: '',
        best: 0, newBest: false, date: ''
      };
    } else {
      this.bossRush = null;
    }
    return out;
  };

  /* ------------------------------------------------- no other foes / beams -- */

  // Campaign boss wrappers (cards, galaxy tuning) can lift the boss HP floor;
  // in Boss Rush the tuned HP from levelDef is final.
  var baseSpawnCampaignBoss = GameScene.prototype.spawnCampaignBoss;
  if (baseSpawnCampaignBoss) {
    GameScene.prototype.spawnCampaignBoss = function () {
      var out = baseSpawnCampaignBoss.apply(this, arguments);
      var br = this.bossRush;
      if (br && br.active && this.boss) {
        this.boss.hp = this.boss.maxHp = br.maxHp;
      }
      return out;
    };
  }

  var baseSpawnAlien = GameScene.prototype.spawnAlien;
  GameScene.prototype.spawnAlien = function () {
    if (this.bossRush && this.bossRush.active) return null;
    return baseSpawnAlien.apply(this, arguments);
  };
  var baseSpawnLevelEnemy = GameScene.prototype.spawnLevelEnemy;
  GameScene.prototype.spawnLevelEnemy = function () {
    if (this.bossRush && this.bossRush.active) return null;
    return baseSpawnLevelEnemy.apply(this, arguments);
  };
  var baseSpawnLevelLaser = GameScene.prototype.spawnLevelLaser;
  GameScene.prototype.spawnLevelLaser = function () {
    if (this.bossRush && this.bossRush.active) return;
    return baseSpawnLevelLaser.apply(this, arguments);
  };

  /* ------------------------------------------------------------- tracking --- */

  var baseUpdate = GameScene.prototype.update;
  GameScene.prototype.update = function (time, delta) {
    var out = baseUpdate.apply(this, arguments);
    var br = this.bossRush;
    if (br && br.active && !br.ended && this.mode === 'play') {
      if (this.boss && this.boss.maxHp) {
        var dealt = br.maxHp - Math.max(0, this.boss.hp);
        if (dealt > br.dmg) br.dmg = dealt;
        br.hp = Math.max(0, this.boss.hp);
      }
      br.timeLeft = Math.max(0, this.timeLeft);
    }
    return out;
  };

  var baseKillBoss = GameScene.prototype.killBoss;
  GameScene.prototype.killBoss = function () {
    if (this.bossRush && this.bossRush.active) {
      var br = this.bossRush;
      var out = baseKillBoss.apply(this, arguments);
      br.dmg = br.maxHp;
      br.hp = 0;
      return out;
    }
    return baseKillBoss.apply(this, arguments);
  };

  /* ----------------------------------------------------------- win / fail --- */

  function finishRun(sc, win, reason) {
    var br = sc.bossRush;
    if (!br || br.ended) return;
    br.ended = true;
    br.win = !!win;
    br.reason = reason || '';
    br.dmg = br.win ? br.maxHp : Math.max(0, br.dmg);
    br.hp = br.win ? 0 : Math.max(0, br.maxHp - br.dmg);
    br.timeLeft = Math.max(0, sc.timeLeft);
    br.score = scoreFor(br.dmg, br.timeLeft, br.win);
    br.coins = coinsFor(br.score, br.win);
    if (br.coins > 0) LDD.addCoins(br.coins);
    var data = readData();
    var rec = data[br.key];
    var prev = rec && rec.best ? rec.best : 0;
    br.newBest = br.score > prev;
    br.best = br.newBest ? br.score : prev;
    br.date = br.newBest ? todayKey() : ((rec && rec.date) || '');
    if (br.newBest) {
      data[br.key] = { best: br.score, date: br.date };
      writeData(data);
    }
    sc.score = br.score;
    showBossRushResult(sc);
  }

  var baseCampaignWin = GameScene.prototype.campaignWin;
  GameScene.prototype.campaignWin = function () {
    if (this.bossRush && this.bossRush.active) {
      var br = this.bossRush;
      if (this.levelDone || this.mode !== 'play') return;
      this.levelDone = true;
      this.mode = 'over';
      this.pointer.active = false;
      this.fireHeld = false;
      this.movePointerId = -1;
      this.firePointerId = -1;
      this.audio.mission();
      this.audio.bigBoom();
      if (this.ringPulse) this.ringPulse(this.ship.x, this.ship.y, COL.gold, 26, 6, 620);
      if (this.boom) this.boom.explode(26, this.ship.x, this.ship.y);
      this.cameras.main.flash(200, 70, 60, 20);
      this.setHudVisible(false);
      br.win = true;
      br.reason = '';
      br.timeLeft = Math.max(0, this.timeLeft);
      br.dmg = br.maxHp;
      br.hp = 0;
      finishRun(this, true, '');
      this.drawTop();
      return;
    }
    return baseCampaignWin.apply(this, arguments);
  };

  var baseShowLevelResult = GameScene.prototype.showLevelResult;
  GameScene.prototype.showLevelResult = function (win, reason) {
    if (this.bossRush && this.bossRush.active) {
      finishRun(this, !!win, reason || '');
      return;
    }
    return baseShowLevelResult.apply(this, arguments);
  };

  // keyboard Enter on the result: RETRY the same boss (not a normal run)
  var baseHandleActions = GameScene.prototype.handleActions;
  GameScene.prototype.handleActions = function () {
    if (this.bossRush && this.bossRush.ended && this._bossRushOpen && this._brResult && this._brResult.layer.visible &&
      window.Phaser && Phaser.Input && Phaser.Input.Keyboard && this.keys && this.keys.enter &&
      Phaser.Input.Keyboard.JustDown(this.keys.enter)) {
      var key = this.bossRush.key;
      hideResult(this);
      this.startBossRush(key);
      return;
    }
    return baseHandleActions.apply(this, arguments);
  };

  var baseRestartLevel = GameScene.prototype.restartLevel;
  if (baseRestartLevel) {
    GameScene.prototype.restartLevel = function () {
      if (this.bossRush && this.bossRush.active && this.bossRush.key) {
        var key = this.bossRush.key;
        hideResult(this);
        return this.startBossRush(key);
      }
      return baseRestartLevel.apply(this, arguments);
    };
  }

  /* -------------------------------------------------------------- HUD ------- */

  var baseCreate = GameScene.prototype.create;
  GameScene.prototype.create = function () {
    baseCreate.apply(this, arguments);
    if (this.brTag) return;
    this.brTag = this.add.text(16, 98, 'BOSS RUSH', {
      fontFamily: MONO, fontSize: '10px', fontStyle: 'bold', color: '#1a0d02',
      backgroundColor: '#ff8a1f', padding: { x: 6, y: 3 }
    }).setDepth(22).setVisible(false);
  };

  var baseUpdateHudText = GameScene.prototype.updateHudText;
  GameScene.prototype.updateHudText = function () {
    baseUpdateHudText.apply(this, arguments);
    var br = this.bossRush;
    var on = !!(br && br.active && !br.ended && this.hudOn && (this.mode === 'play' || this.mode === 'pause'));
    if (this.brTag) {
      raw(this.brTag, tr('BOSS RUSH'));
      this.brTag.setVisible(on);
    }
    if (!br || !br.active) return;
    if (this.waveText) {
      raw(this.waveText, tr('BOSS RUSH'));
      this.waveText.setColor('#ffb347');
    }
    if (this.cKillText) {
      var hp = this.boss ? Math.max(0, Math.ceil(this.boss.hp)) : (br.ended ? 0 : br.maxHp);
      var maxHp = this.boss ? this.boss.maxHp : br.maxHp;
      raw(this.cKillText, tr('BOSS') + ' ' + Math.max(0, hp) + '/' + maxHp);
      this.cKillText.setColor(this.boss ? '#ffd257' : '#9fc0d4');
    }
  };

  /* ------------------------------------------------------ menu mini panel --- */

  GameScene.prototype.buildBossRushPanel = function () {
    if (!this.menuLayer || this.brG) return;
    var add = this.add;
    this.brG = add.graphics();
    this.brTitleT = add.text(32, 506, 'BOSS RUSH', {
      fontFamily: DISPLAY, fontSize: '11.5px', fontStyle: 'bold', color: '#ffb347'
    });
    this.brSubT = add.text(32, 522, '', {
      fontFamily: MONO, fontSize: '8.5px', color: '#cbd5e1'
    });
    this.brBtnT = add.text(MBTN.x + MBTN.w / 2, MBTN.y + MBTN.h / 2, 'PLAY', {
      fontFamily: DISPLAY, fontSize: '9px', fontStyle: 'bold', color: '#1a0d00'
    }).setOrigin(0.5);
    this.menuLayer.add([this.brG, this.brTitleT, this.brSubT, this.brBtnT]);
    this.buildBossRushBoard();
    this.paintBossRushPanel();
  };

  GameScene.prototype.paintBossRushPanel = function () {
    if (!this.brG) return;
    var g = this.brG;
    // Mission 5: hidden on the fresh menu (PLAY, MY FLEET, SETTINGS only).
    if (LDD.systemsUnlocked && !LDD.systemsUnlocked()) {
      g.clear();
      this.brTitleT.setVisible(false); this.brSubT.setVisible(false); this.brBtnT.setVisible(false);
      return;
    }
    this.brTitleT.setVisible(true); this.brSubT.setVisible(true); this.brBtnT.setVisible(true);
    var list = unlockedList();
    var open = list.length > 0;
    var lockFlash = !open && this._brLockAt && (this.now || 0) - this._brLockAt < 1500;
    var edge = lockFlash ? 0xff5a7a : ORANGE;
    // the next-goal bar (piece 30) pushes the panel down while it is shown
    var oy = (LDD.goal && LDD.goal.shift) ? LDD.goal.shift() : 0;
    var py0 = PANEL.y + oy, mx = MBTN.x, my0 = MBTN.y + oy;
    g.clear();
    g.fillStyle(0x140d05, 0.94);
    g.fillRoundedRect(PANEL.x, py0, PANEL.w, PANEL.h, 8);
    g.lineStyle(1.6, edge, lockFlash ? 1 : 0.92);
    g.strokeRoundedRect(PANEL.x, py0, PANEL.w, PANEL.h, 8);
    g.lineStyle(1, ORANGE, 0.2);
    g.strokeRoundedRect(PANEL.x + 3, py0 + 3, PANEL.w - 6, PANEL.h - 6, 6);
    g.fillStyle(open ? ORANGE : 0x5a4630, 1);
    g.fillRect(PANEL.x + 1, py0 + 9, 3, PANEL.h - 18);
    // right button
    if (open) {
      g.fillStyle(ORANGE, 1);
      g.fillRoundedRect(mx, my0, MBTN.w, MBTN.h, 8);
      g.fillStyle(0xffb347, 0.8);
      g.fillRoundedRect(mx + 2, my0 + 2, MBTN.w - 4, MBTN.h * 0.42, 6);
      g.lineStyle(1.6, ORANGE_HI, 1);
      g.strokeRoundedRect(mx, my0, MBTN.w, MBTN.h, 8);
    } else {
      g.fillStyle(0x241505, 0.95);
      g.fillRoundedRect(mx, my0, MBTN.w, MBTN.h, 8);
      g.lineStyle(1.3, lockFlash ? 0xff5a7a : 0x8a6a30, 0.9);
      g.strokeRoundedRect(mx, my0, MBTN.w, MBTN.h, 8);
    }
    this.brTitleT.setY(506 + oy);
    this.brSubT.setY(522 + oy);
    this.brBtnT.setY(my0 + MBTN.h / 2);
    raw(this.brTitleT, tr('BOSS RUSH'));
    raw(this.brSubT, open
      ? tr('ONE BOSS \u00B7 30 SECONDS') + '  \u00B7  ' + tr('BOSSES') + ' ' + list.length + '/' + BOSSES.length
      : tr(lockFlash ? 'BEAT YOUR FIRST BOSS TO UNLOCK' : 'LOCKED UNTIL FIRST BOSS'));
    this.brSubT.setColor(lockFlash ? '#ff8aa6' : (open ? '#cbd5e1' : '#ffb08a'));
    this.brBtnT.setColor(open ? '#1a0d00' : (lockFlash ? '#ff8aa6' : '#ffd9a8'));
    raw(this.brBtnT, open ? tr('PLAY') : tr('LOCKED'));
  };

  /* ------------------------------------------------------- boss pick board -- */

  GameScene.prototype.buildBossRushBoard = function () {
    if (this.brBoardLayer) return;
    var add = this.add;
    var layer = add.container(0, 0).setDepth(62).setVisible(false);
    var dim = add.graphics();
    dim.fillStyle(0x050811, 0.94);
    dim.fillRect(0, -1200, W, 3000);
    this.brdG = add.graphics();
    layer.add([dim, this.brdG]);
    this.brdTitle = add.text(W / 2, 112, 'BOSS RUSH', {
      fontFamily: DISPLAY, fontSize: '18px', fontStyle: 'bold', color: '#ffb347'
    }).setOrigin(0.5);
    this.brdSub = add.text(W / 2, 138, 'SELECT BOSS', {
      fontFamily: MONO, fontSize: '10px', color: '#cbd5e1'
    }).setOrigin(0.5);
    this.brdCloseT = add.text(B_CLOSE.cx, B_CLOSE.cy, 'CLOSE', {
      fontFamily: DISPLAY, fontSize: '11px', fontStyle: 'bold', color: '#ffd9a8'
    }).setOrigin(0.5);
    layer.add([this.brdTitle, this.brdSub, this.brdCloseT]);
    this._brCards = [];
    this.brBoardLayer = layer;
    this.bossRushOpen = false;
  };

  function cardRect(i) {
    var col = i % 2;
    var row = Math.floor(i / 2);
    return {
      x: CARD.x0 + col * (CARD.w + 12),
      y: CARD.y0 + row * (CARD.h + CARD.gap),
      w: CARD.w, h: CARD.h
    };
  }

  function bossTexKey(sc, key) {
    if (key === 'dread') {
      var D = LDD.DREAD_KEYS || {};
      if (D.clean && sc.textures.exists(D.clean)) return D.clean;
      if (D.tex && sc.textures.exists(D.tex)) return D.tex;
      if (D.file && sc.textures.exists(D.file)) return D.file;
      return '';
    }
    var file = LDD.SPRITE_FILES && LDD.SPRITE_FILES.boss && LDD.SPRITE_FILES.boss[key];
    if (!file) return '';
    var k = LDD.spriteTextureKey('boss', file);
    return sc.textures.exists(k) ? k : '';
  }

  GameScene.prototype.paintBossRushBoard = function () {
    if (!this.brdG) return;
    var sc = this;
    var list = unlockedList();
    var g = this.brdG;
    g.clear();
    g.fillStyle(0x140d05, 0.98);
    g.fillRoundedRect(BPANEL.x, BPANEL.y, BPANEL.w, BPANEL.h, 10);
    g.lineStyle(1.8, ORANGE, 0.95);
    g.strokeRoundedRect(BPANEL.x, BPANEL.y, BPANEL.w, BPANEL.h, 10);
    g.lineStyle(1, ORANGE, 0.22);
    g.strokeRoundedRect(BPANEL.x + 4, BPANEL.y + 4, BPANEL.w - 8, BPANEL.h - 8, 7);
    g.fillStyle(ORANGE, 1);
    g.fillRect(BPANEL.x + 2, BPANEL.y + 18, 3, 40);
    g.lineStyle(1, ORANGE, 0.3);
    g.lineBetween(BPANEL.x + 20, 152, BPANEL.x + BPANEL.w - 20, 152);
    // CLOSE
    g.fillStyle(0x241505, 0.95);
    g.fillRoundedRect(B_CLOSE.cx - B_CLOSE.w / 2, B_CLOSE.cy - B_CLOSE.h / 2, B_CLOSE.w, B_CLOSE.h, 8);
    g.lineStyle(1.3, ORANGE, 0.8);
    g.strokeRoundedRect(B_CLOSE.cx - B_CLOSE.w / 2, B_CLOSE.cy - B_CLOSE.h / 2, B_CLOSE.w, B_CLOSE.h, 8);

    // cards (image + name + best)
    this._brCards = this._brCards || [];
    for (var i = 0; i < this._brCards.length; i++) {
      if (this._brCards[i].img) { this._brCards[i].img.destroy(); this._brCards[i].img = null; }
      if (this._brCards[i].name) { this._brCards[i].name.destroy(); this._brCards[i].name = null; }
      if (this._brCards[i].best) { this._brCards[i].best.destroy(); this._brCards[i].best = null; }
    }
    this._brCards = [];
    for (var c = 0; c < list.length; c++) {
      var b = list[c];
      var r = cardRect(c);
      var col = b.color;
      g.fillStyle(0x1c1409, 0.95);
      g.fillRoundedRect(r.x, r.y, r.w, r.h, 8);
      g.lineStyle(1.4, col, 0.75);
      g.strokeRoundedRect(r.x, r.y, r.w, r.h, 8);
      g.fillStyle(col, 0.9);
      g.fillRect(r.x + 1, r.y + 8, 2.6, r.h - 16);
      var tex = bossTexKey(sc, b.key);
      var img = null;
      if (tex) {
        img = this.add.image(r.x + 30, r.y + r.h / 2, tex).setDisplaySize(38, 38);
        this.brBoardLayer.add(img);
      } else {
        // drawn fallback when the picture is still loading
        g.fillStyle(col, 0.22);
        g.fillCircle(r.x + 30, r.y + r.h / 2, 17);
        g.lineStyle(1.6, col, 0.9);
        g.strokeCircle(r.x + 30, r.y + r.h / 2, 17);
      }
      var nm = this.add.text(r.x + 54, r.y + 10, b.name, {
        fontFamily: DISPLAY, fontSize: '9px', fontStyle: 'bold', color: hex(col),
        wordWrap: { width: r.w - 60 }
      });
      var bt = this.add.text(r.x + 54, r.y + 28, 'BEST ' + fmtScore(b.best), {
        fontFamily: MONO, fontSize: '8.5px', fontStyle: 'bold', color: '#ffd257'
      });
      raw(bt, tr('BEST') + ' ' + fmtScore(b.best));
      this.brBoardLayer.add([nm, bt]);
      this._brCards.push({ key: b.key, n: b.n, rect: r, tex: tex, img: img, name: nm, best: bt });
    }
    raw(this.brdTitle, tr('BOSS RUSH'));
    raw(this.brdSub, tr('SELECT BOSS'));
    raw(this.brdCloseT, tr('CLOSE'));
  };

  GameScene.prototype.openBossRushBoard = function () {
    if (LDD.art && LDD.art.ensureBosses) LDD.art.ensureBosses(this);
    if (!this.brBoardLayer) return;
    this.bossRushOpen = true;
    this.paintBossRushBoard();
    this.brBoardLayer.y = this.uiOff || 0;
    this.brBoardLayer.setVisible(true).setAlpha(0);
    this.tweens.add({ targets: this.brBoardLayer, alpha: 1, duration: 140 });
  };

  GameScene.prototype.closeBossRushBoard = function () {
    this.bossRushOpen = false;
    if (this.brBoardLayer) this.brBoardLayer.setVisible(false);
  };

  // Called by the menu panel: one boss = straight in, more = the list
  GameScene.prototype.openBossRush = function () {
    var list = unlockedList();
    if (!list.length) {
      this._brLockAt = this.now || 0;
      this.paintBossRushPanel();
      var self = this;
      if (this.time && this.time.delayedCall) {
        this.time.delayedCall(1500, function () {
          if (self.mode === 'menu' && !self.bossRushOpen) self.paintBossRushPanel();
        });
      }
      return false;
    }
    if (list.length === 1) {
      return this.startBossRush(list[0].key);
    }
    this.openBossRushBoard();
    return true;
  };

  /* ---------------------------------------------------------- result card --- */

  function ensureResult(sc) {
    if (sc._brResult) return sc._brResult;
    var add = sc.add;
    var layer = add.container(0, 0).setDepth(96).setVisible(false).setAlpha(0);
    var dim = add.graphics();
    dim.fillStyle(COL.ink, 0.92);
    dim.fillRect(0, -1200, W, 3000);
    var g = add.graphics();
    layer.add([dim, g]);
    var badgeT = add.text(0, 0, 'BOSS RUSH', {
      fontFamily: MONO, fontSize: '10px', fontStyle: 'bold', color: '#1a0d02'
    }).setOrigin(0.5);
    var titleT = add.text(W / 2, 132, 'BOSS RUSH', {
      fontFamily: DISPLAY, fontSize: '28px', fontStyle: 'bold', color: '#ffb347',
      shadow: { offsetX: 0, offsetY: 0, color: '#ff7b00', blur: 18, fill: true }
    }).setOrigin(0.5);
    var headT = add.text(W / 2, 176, 'BOSS DOWN!', {
      fontFamily: DISPLAY, fontSize: '20px', fontStyle: 'bold', color: '#ffd257'
    }).setOrigin(0.5);
    var bossT = add.text(W / 2, 204, '', {
      fontFamily: MONO, fontSize: '11px', fontStyle: 'bold', color: '#eafcff'
    }).setOrigin(0.5);
    var scoreTag = add.text(W / 2, 246, 'SCORE', {
      fontFamily: MONO, fontSize: '10px', fontStyle: 'bold', color: '#8fb4c6'
    }).setOrigin(0.5);
    var scoreT = add.text(W / 2, 280, '0', {
      fontFamily: MONO, fontSize: '40px', fontStyle: 'bold', color: '#eafcff'
    }).setOrigin(0.5);
    var bestT = add.text(W / 2, 318, '', {
      fontFamily: MONO, fontSize: '12px', fontStyle: 'bold', color: '#9fc0d4'
    }).setOrigin(0.5);
    var newBestT = add.text(W / 2, 342, 'NEW BEST!', {
      fontFamily: MONO, fontSize: '12px', fontStyle: 'bold', color: '#ff8aa6'
    }).setOrigin(0.5).setVisible(false);
    var coinsT = add.text(W / 2, 370, '', {
      fontFamily: MONO, fontSize: '14px', fontStyle: 'bold', color: '#ffd257'
    }).setOrigin(0.5);
    var statsT = add.text(W / 2, 402, '', {
      fontFamily: MONO, fontSize: '11px', color: '#cbd5e1', align: 'center', lineSpacing: 5
    }).setOrigin(0.5, 0);
    var retryT = add.text(R_RETRY.cx, R_RETRY.cy, 'RETRY', {
      fontFamily: DISPLAY, fontSize: '15px', fontStyle: 'bold', color: '#1a0d00'
    }).setOrigin(0.5);
    var menuT = add.text(R_MENU.cx, R_MENU.cy, 'MENU', {
      fontFamily: DISPLAY, fontSize: '11px', fontStyle: 'bold', color: '#ffd9a8'
    }).setOrigin(0.5);
    layer.add([badgeT, titleT, headT, bossT, scoreTag, scoreT, bestT, newBestT, coinsT, statsT, retryT, menuT]);
    sc._brResult = {
      layer: layer, g: g, badgeT: badgeT, titleT: titleT, headT: headT, bossT: bossT,
      scoreTag: scoreTag, scoreT: scoreT, bestT: bestT, newBestT: newBestT, coinsT: coinsT,
      statsT: statsT, retryT: retryT, menuT: menuT
    };
    return sc._brResult;
  }

  function showBossRushResult(sc) {
    var br = sc.bossRush;
    if (!br) return;
    var r = ensureResult(sc);
    var g = r.g;
    var gx = 20;
    var gy = 76;
    var gw = W - 40;
    var gh = 492;
    g.clear();
    // dock card: black panel, orange frame, sharp corners
    g.fillStyle(0x140d05, 0.985);
    g.fillRoundedRect(gx, gy, gw, gh, 10);
    g.lineStyle(1.8, ORANGE, 0.95);
    g.strokeRoundedRect(gx, gy, gw, gh, 10);
    g.lineStyle(1, ORANGE, 0.22);
    g.strokeRoundedRect(gx + 4, gy + 4, gw - 8, gh - 8, 7);
    g.fillStyle(ORANGE, 1);
    g.fillRect(gx + 2, gy + 20, 3, 46);
    // badge chip
    g.fillStyle(ORANGE, 1);
    g.fillRoundedRect(W - 118, gy + 14, 92, 22, 6);
    // divider
    g.lineStyle(1, ORANGE, 0.3);
    g.lineBetween(gx + 22, 224, gx + gw - 22, 224);
    // RETRY (primary)
    g.fillStyle(ORANGE, 1);
    g.fillRoundedRect(R_RETRY.cx - R_RETRY.w / 2, R_RETRY.cy - R_RETRY.h / 2, R_RETRY.w, R_RETRY.h, 9);
    g.fillStyle(0xffb347, 0.8);
    g.fillRoundedRect(R_RETRY.cx - R_RETRY.w / 2 + 2, R_RETRY.cy - R_RETRY.h / 2 + 2, R_RETRY.w - 4, R_RETRY.h * 0.42, 6);
    g.lineStyle(1.6, ORANGE_HI, 1);
    g.strokeRoundedRect(R_RETRY.cx - R_RETRY.w / 2, R_RETRY.cy - R_RETRY.h / 2, R_RETRY.w, R_RETRY.h, 9);
    // MENU (secondary)
    g.fillStyle(0x241505, 0.95);
    g.fillRoundedRect(R_MENU.cx - R_MENU.w / 2, R_MENU.cy - R_MENU.h / 2, R_MENU.w, R_MENU.h, 8);
    g.lineStyle(1.3, ORANGE, 0.8);
    g.strokeRoundedRect(R_MENU.cx - R_MENU.w / 2, R_MENU.cy - R_MENU.h / 2, R_MENU.w, R_MENU.h, 8);

    r.badgeT.setPosition(W - 72, gy + 25);
    raw(r.badgeT, tr('BOSS RUSH'));
    raw(r.titleT, tr('BOSS RUSH'));
    var headKey = br.win ? 'BOSS DOWN!' : (br.reason === 'time' ? 'OUT OF TIME' : 'SHIP DOWN');
    raw(r.headT, tr(headKey));
    r.headT.setColor(br.win ? '#ffd257' : '#ff8aa6');
    raw(r.bossT, br.name + '  \u00B7  ' + br.maxHp + ' HP');
    r.bossT.setColor(hex(br.color));
    raw(r.scoreTag, tr('SCORE'));
    r.scoreT.setText(fmtScore(br.score));
    raw(r.bestT, tr('BEST') + ' ' + fmtScore(br.best));
    r.newBestT.setVisible(!!br.newBest);
    raw(r.newBestT, tr('NEW BEST!'));
    raw(r.coinsT, tr('COINS') + ' +' + br.coins);
    var pct = br.maxHp > 0 ? Math.round((br.dmg / br.maxHp) * 100) : 0;
    var tleft = Math.max(0, Math.round(br.timeLeft));
    raw(r.statsT, tr('DAMAGE') + ' ' + pct + '%   \u00B7   ' + tr('TIME LEFT') + ' ' + tleft + 's');
    raw(r.retryT, tr('RETRY'));
    raw(r.menuT, tr('MENU'));

    r.layer.y = sc.uiOff || 0;
    r.layer.setVisible(true).setAlpha(0);
    sc.tweens.add({ targets: r.layer, alpha: 1, duration: 160 });
    sc._bossRushOpen = true;
  }

  /* -------------------------------------------------------------- input ----- */

  var baseClickButtons = GameScene.prototype.clickButtons;
  GameScene.prototype.clickButtons = function (p, off) {
    var sc = this;
    if (sc._bossRushOpen && sc._brResult && sc._brResult.layer.visible) {
      var py = p.y - (off || 0);
      var key = sc.bossRush ? sc.bossRush.key : null;
      if (inBox(p.x, py, R_RETRY)) {
        if (LDD.audio && LDD.audio.ui) LDD.audio.ui();
        hideResult(sc);
        if (key) sc.startBossRush(key);
        return true;
      }
      if (inBox(p.x, py, R_MENU)) {
        if (LDD.audio && LDD.audio.ui) LDD.audio.ui();
        hideResult(sc);
        sc.showMenu();
        return true;
      }
      return true;
    }
    return baseClickButtons.apply(this, arguments);
  };

  var baseClickHome = GameScene.prototype.clickHome;
  GameScene.prototype.clickHome = function (p) {
    // the fresh menu has only PLAY, MY FLEET and SETTINGS
    if (LDD.systemsUnlocked && !LDD.systemsUnlocked()) return baseClickHome.apply(this, arguments);
    // another menu overlay owns this tap (weekly board, help, hangar ...)
    if (!this.bossRushOpen && (this.weeklyOpen || this.helpOpen || this.settingsOpen || this.skinsOpen || this.showroomOpen || this.levelsOpen)) {
      return baseClickHome.apply(this, arguments);
    }
    var py = p.y - (this.uiOff || 0);
    if (this.bossRushOpen) {
      if (inBox(p.x, py, B_CLOSE)) {
        LDD.audio.ui();
        this.closeBossRushBoard();
        return true;
      }
      var cards = this._brCards || [];
      for (var i = 0; i < cards.length; i++) {
        var r = cards[i].rect;
        if (inRect(p.x, py, r)) {
          LDD.audio.ui();
          this.startBossRush(cards[i].key);
          return true;
        }
      }
      if (p.x < BPANEL.x || p.x > BPANEL.x + BPANEL.w || py < BPANEL.y || py > BPANEL.y + BPANEL.h) {
        LDD.audio.ui();
        this.closeBossRushBoard();
      }
      return true;
    }
    var oy = (LDD.goal && LDD.goal.shift) ? LDD.goal.shift() : 0;
    if (inRect(p.x, py, { x: MBTN.x, y: MBTN.y + oy, w: MBTN.w, h: MBTN.h })) {
      LDD.audio.ui();
      var list = unlockedList();
      if (!list.length) {
        this.openBossRush();
        return true;
      }
      if (list.length === 1) {
        this.startBossRush(list[0].key);
        return true;
      }
      this.openBossRushBoard();
      return true;
    }
    if (inRect(p.x, py, { x: PANEL.x, y: PANEL.y + oy, w: PANEL.w, h: PANEL.h })) {
      LDD.audio.ui();
      this.openBossRush();
      return true;
    }
    return baseClickHome.apply(this, arguments);
  };

  /* -------------------------------------------------------------- hooks ----- */

  var baseBuildMenu = GameScene.prototype.buildMenu;
  GameScene.prototype.buildMenu = function () {
    var r = baseBuildMenu.apply(this, arguments);
    this.buildBossRushPanel();
    return r;
  };
  var baseRefreshMenu = GameScene.prototype.refreshMenu;
  GameScene.prototype.refreshMenu = function () {
    var r = baseRefreshMenu.apply(this, arguments);
    this.paintBossRushPanel();
    if (this.bossRushOpen) this.paintBossRushBoard();
    return r;
  };
  var baseShowMenu = GameScene.prototype.showMenu;
  GameScene.prototype.showMenu = function () {
    hideResult(this);
    this.closeBossRushBoard();
    if (this.bossRush) this.bossRush.active = false;
    var r = baseShowMenu.apply(this, arguments);
    this.paintBossRushPanel();
    return r;
  };
  var basePlaceMenu = GameScene.prototype.placeMenu;
  GameScene.prototype.placeMenu = function () {
    var r = basePlaceMenu.apply(this, arguments);
    if (this.brBoardLayer) this.brBoardLayer.y = this.uiOff || 0;
    if (this.menuLayer) this.menuLayer.y = this.uiOff || 0;
    return r;
  };
  var baseStartGame = GameScene.prototype.startGame;
  GameScene.prototype.startGame = function () {
    hideResult(this);
    this.closeBossRushBoard();
    return baseStartGame.apply(this, arguments);
  };
  var baseLayout = GameScene.prototype.layout;
  if (baseLayout) {
    GameScene.prototype.layout = function () {
      var r = baseLayout.apply(this, arguments);
      if (this.brBoardLayer) this.brBoardLayer.y = this.uiOff || 0;
      if (this._brResult) this._brResult.layer.y = this.uiOff || 0;
      return r;
    };
  }
  var baseSetLang = LDD.setLang;
  if (typeof baseSetLang === 'function') {
    LDD.setLang = function (lang) {
      var r = baseSetLang.apply(this, arguments);
      try {
        var sc = sceneOf();
        if (sc && sc.mode === 'menu' && typeof sc.refreshMenu === 'function') sc.refreshMenu();
        if (sc && sc.bossRush && sc.bossRush.ended && sc._brResult && sc._brResult.layer.visible) showBossRushResult(sc);
      } catch (e) { /* keep the language change */ }
      return r;
    };
  }
  LDD.setLang = LDD.setLang || function () {};

  /* -------------------------------------------------------------- public ---- */

  LDD.bossrush = {
    KEY: KEY,
    DURATION: DURATION,
    HP_FACTOR: HP_FACTOR,
    HP_MIN: HP_MIN,
    HP_MAX: HP_MAX,
    BOSSES: BOSSES,
    hpFor: brHpFor,
    beaten: bossBeaten,
    unlocked: unlockedList,
    data: readData,
    best: bestOf,
    record: recordOf,
    scoreFor: scoreFor,
    coinsFor: coinsFor,
    start: function (bossId) {
      var sc = sceneOf();
      if (!sc || typeof sc.startBossRush !== 'function') return false;
      if (sc.mode !== 'menu') sc.showMenu();
      return sc.startBossRush(bossId);
    },
    open: function () {
      var sc = sceneOf();
      if (!sc) return false;
      if (sc.mode !== 'menu') sc.showMenu();
      return sc.openBossRush();
    },
    labels: { panel: PANEL, btn: MBTN, board: BPANEL, close: B_CLOSE, retry: R_RETRY, menu: R_MENU },
    state: function () {
      var sc = sceneOf();
      if (!sc) return { active: false };
      var br = sc.bossRush;
      var st = {
        active: !!(br && br.active),
        ended: !!(br && br.ended),
        mode: sc.mode,
        boardOpen: !!sc.bossRushOpen,
        resultVisible: !!(sc._brResult && sc._brResult.layer.visible),
        unlockedCount: unlockedList().length,
        H: sc.H, uiOff: sc.uiOff || 0,
        panel: null,
        board: null,
        tag: sc.brTag ? { visible: !!sc.brTag.visible, text: sc.brTag.text } : null,
        cards: (sc._brCards || []).map(function (c) {
          return {
            key: c.key, n: c.n, tex: c.tex, x: c.rect.x, y: c.rect.y, w: c.rect.w, h: c.rect.h,
            name: c.name ? c.name.text : '', best: c.best ? c.best.text : ''
          };
        })
      };
      if (sc.brdG) {
        st.board = {
          visible: !!(sc.brBoardLayer && sc.brBoardLayer.visible),
          title: sc.brdTitle ? sc.brdTitle.text : '', sub: sc.brdSub ? sc.brdSub.text : '',
          close: sc.brdCloseT ? sc.brdCloseT.text : '', rect: BPANEL, closeBox: B_CLOSE
        };
      }
      if (sc.brG) {
        var oy2 = (LDD.goal && LDD.goal.shift) ? LDD.goal.shift() : 0;
        st.panel = {
          visible: !!(sc.menuLayer && sc.menuLayer.visible),
          title: sc.brTitleT ? sc.brTitleT.text : '',
          sub: sc.brSubT ? sc.brSubT.text : '',
          btn: sc.brBtnT ? sc.brBtnT.text : '',
          rect: { x: PANEL.x, y: PANEL.y + oy2, w: PANEL.w, h: PANEL.h },
          btnRect: { x: MBTN.x, y: MBTN.y + oy2, w: MBTN.w, h: MBTN.h }
        };
      }
      if (sc._brResult) {
        var r = sc._brResult;
        st.result = {
          visible: !!r.layer.visible,
          title: r.titleT.text, head: r.headT.text, boss: r.bossT.text,
          score: r.scoreT.text, best: r.bestT.text, newBest: !!r.newBestT.visible,
          coins: r.coinsT.text, stats: r.statsT.text, badge: r.badgeT.text,
          retry: r.retryT.text, menu: r.menuT.text,
          retryBox: R_RETRY, menuBox: R_MENU
        };
      }
      if (br) {
        st.run = {
          key: br.key, n: br.n, name: br.name, ended: !!br.ended, hp: br.hp, maxHp: br.maxHp, dmg: br.dmg,
          timeLeft: br.timeLeft, timeMax: br.timeMax, score: br.score, coins: br.coins,
          win: br.win, reason: br.reason, best: br.best, newBest: br.newBest, date: br.date,
          levelDef: sc.levelDef ? {
            n: sc.levelDef.n, time: sc.levelDef.time, boss: sc.levelDef.boss, lives: sc.levelDef.lives,
            kills: sc.levelDef.kills, final: !!sc.levelDef.final, spawnEvery: sc.levelDef.spawnEvery,
            maxFoes: sc.levelDef.maxFoes, maxBeams: sc.levelDef.maxBeams, bossAliens: !!sc.levelDef.bossAliens
          } : null,
          crazy: !!sc.crazy, weekly: !!sc.weekly, campaign: !!sc.campaign,
          intro: LDD.bossIntro ? LDD.bossIntro.state() : null,
          enemies: sc.enemies ? sc.enemies.length : 0,
          lasers: sc.lasers ? sc.lasers.length : 0,
          boss: sc.boss ? { key: sc.boss.key, hp: sc.boss.hp, maxHp: sc.boss.maxHp, x: sc.boss.x, y: sc.boss.y, entering: !!sc.boss.entering } : null,
          hud: {
            wave: sc.waveText ? sc.waveText.text : '',
            kills: sc.cKillText ? sc.cKillText.text : '',
            time: sc.cTimeText ? sc.cTimeText.text : '',
            hudOn: !!sc.hudOn
          }
        };
      }
      return st;
    }
  };
})(window.LDD);
