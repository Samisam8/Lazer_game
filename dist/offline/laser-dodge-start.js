/* ============================================================================
 *  LASER DODGE & DASH — home screen in Rahal's design
 *  Deep-space photo, cyan/pink/gold look, glowing LASER title, spinning radar
 *  with the ship, a gold LEVELS card with a real star count and CONTINUE, and
 *  three mode tiles. Everything is real: CONTINUE starts the highest open
 *  level, the card opens the map, the tiles open ENDLESS, DAILY and HANGAR.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var MONO = LDD.MONO;
  var GameScene = LDD.GameScene;
  var C = { bg: 0x070b14, cyan: 0x00f0ff, pink: 0xff2a7a, gold: 0xffb800, purple: 0x9d4edd };
  var DISPLAY = 'Orbitron, Arial, "Helvetica Neue", Helvetica, sans-serif';
  var UI = 'Rajdhani, Arial, "Helvetica Neue", Helvetica, sans-serif';

  var HELP_KEY = 'laserdash.help.v1';

  var CARD = { x: 20, y: 284, w: 350, h: 132 };
  var PLAY = { x: 32, y: 130, w: 326, h: 62 };
  var TILES = [
    { id: 'endless', label: 'ENDLESS', sub: 'SURVIVE', x: 20, colour: C.cyan },
    { id: 'daily', label: 'DAILY', sub: 'ONE RUN', x: 140, colour: C.pink },
    { id: 'hangar', label: 'HANGAR', sub: 'SHIPS', x: 260, colour: C.purple }
  ];
  var TILE_Y = 420;
  var TILE_W = 110;
  var TILE_H = 72;
  // New player home: only PLAY, MY FLEET and SETTINGS are visible.
  var FLEET = { x: 32, y: 250, w: 326, h: 58 };
  var SET = { x: 32, y: 326, w: 326, h: 50 };

  // The next-goal bar (piece 30) sits right under PLAY and pushes the panels
  // below it down by 60 px while it is shown.  Hidden before level 3 -> 0.
  function gshift() {
    return (LDD.goal && LDD.goal.shift) ? LDD.goal.shift() : 0;
  }

  function level() {
    var n = 1;
    try { n = (LDD.levelsGot() && LDD.levelsGot().unlocked) || 1; } catch (e) { n = 1; }
    var len = (LDD.LEVELS && LDD.LEVELS.length) ? LDD.LEVELS.length : 1;
    return LDD.clamp(n, 1, len);
  }

  // Missions, awards, daily, board and streak stay hidden until level 3.
  LDD.systemsUnlocked = function () {
    return level() >= 3;
  };

  // Visible mode tiles: DAILY joins only after level 3, the rest re-centre.
  function tileLayout() {
    var on = LDD.systemsUnlocked();
    var list = [];
    for (var i = 0; i < TILES.length; i++) {
      if (TILES[i].id === 'daily' && !on) continue;
      list.push(TILES[i]);
    }
    var gap = 20;
    var total = list.length * TILE_W + (list.length - 1) * gap;
    var x0 = Math.round((W - total) / 2);
    var out = [];
    for (var j = 0; j < list.length; j++) out.push({ tile: list[j], x: x0 + j * (TILE_W + gap) });
    return out;
  }

  function starPath(g, cx, cy, r) {
    g.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + (Math.PI * i) / 5;
      var rr = i % 2 === 0 ? r : r * 0.45;
      if (i === 0) g.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      else g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    g.closePath();
  }

  /* ---------------------------------------------------------------- build --- */

  GameScene.prototype.buildMenu = function () {
    var self = this;
    this.buttons = [];
    var layer = this.add.container(0, 0).setDepth(55);

    var title = this.add.text(W / 2, 64, 'LASER', {
      fontFamily: DISPLAY, fontSize: '50px', fontStyle: 'bold', color: '#e0f7fa',
      shadow: { offsetX: 0, offsetY: 0, color: '#00f0ff', blur: 18, fill: true }
    }).setOrigin(0.5);

    var title2 = this.add.text(W / 2, 98, 'DODGE & DASH', {
      fontFamily: DISPLAY, fontSize: '15px', fontStyle: 'bold', color: '#ff2a7a',
      shadow: { offsetX: 0, offsetY: 0, color: '#ff2a7a', blur: 14, fill: true }
    }).setOrigin(0.5);

    var tag = this.add.text(W / 2, 116, 'One thumb. A highway of lasers.', {
      fontFamily: UI, fontSize: '12.5px', color: '#cbd5e1'
    }).setOrigin(0.5);
    layer.add([title, title2, tag]);

    // big PLAY button: the first thing the eye lands on
    this.homePlayG = this.add.graphics();
    layer.add(this.homePlayG);
    this.homePlay = this.add.text(W / 2, PLAY.y + PLAY.h / 2, 'PLAY', {
      fontFamily: DISPLAY, fontSize: '28px', fontStyle: 'bold', color: '#1a0d00',
      shadow: { offsetX: 0, offsetY: 1, color: '#ffe08a', blur: 0, fill: true }
    }).setOrigin(0.5);
    layer.add(this.homePlay);

    // LEVELS card art
    this.homeCard = this.add.graphics();
    layer.add(this.homeCard);

    this.homeStars = [];
    for (var s = 0; s < 3; s++) {
      var st = this.add.graphics();
      layer.add(st);
      this.homeStars.push(st);
    }

    this.homeCardTitle = this.add.text(W / 2, 312, 'LEVELS', {
      fontFamily: DISPLAY, fontSize: '22px', fontStyle: 'bold', color: '#fff8e7',
      shadow: { offsetX: 0, offsetY: 0, color: '#ffb800', blur: 12, fill: true }
    }).setOrigin(0.5);

    this.homeCardSub = this.add.text(W / 2, 334, '', {
      fontFamily: UI, fontSize: '14px', fontStyle: 'bold', color: '#fcd34d'
    }).setOrigin(0.5);

    this.homeStarText = this.add.text(W / 2, 352, '', {
      fontFamily: UI, fontSize: '12.5px', color: '#ffffff'
    }).setOrigin(0.5);
    layer.add([this.homeCardTitle, this.homeCardSub, this.homeStarText]);

    this.homeBar = this.add.graphics();
    layer.add(this.homeBar);
    this.homeTileG = this.add.graphics();
    layer.add(this.homeTileG);

    // mode tiles
    this.homeTiles = this.add.graphics();
    layer.add(this.homeTiles);
    this.tileLabels = [];
    for (var i = 0; i < TILES.length; i++) {
      var t = TILES[i];
      var lab = this.add.text(t.x + TILE_W / 2, TILE_Y + 52, t.label, {
        fontFamily: DISPLAY, fontSize: '13px', fontStyle: 'bold', color: '#eafcff'
      }).setOrigin(0.5);
      var sub = this.add.text(t.x + TILE_W / 2, TILE_Y + 66, t.sub, {
        fontFamily: MONO, fontSize: '8px', color: '#94a3b8'
      }).setOrigin(0.5);
      layer.add([lab, sub]);
      this.tileLabels.push({ lab: lab, sub: sub });
    }
    // stats bar
    this.statBar = this.add.graphics();
    layer.add(this.statBar);
    var mkStat = function (x, label, colour) {
      var l = self.add.text(x, 556, label, {
        fontFamily: MONO, fontSize: '8.5px', color: '#94a3b8'
      }).setOrigin(0.5);
      var v = self.add.text(x, 568, '0', {
        fontFamily: DISPLAY, fontSize: '17px', fontStyle: 'bold', color: colour
      }).setOrigin(0.5);
      layer.add([l, v]);
      self.statLabs.push(l);
      return v;
    };
    this.statLabs = [];
    this.statBest = mkStat(88, 'BEST', '#ffffff');
    this.statCoins = mkStat(195, 'COINS', '#ffb800');
    this.statStars = mkStat(302, 'STARS', '#9dff6b');

    var hint = this.add.text(W / 2, 626, 'DRAG TO FLY  \u00B7  AUTO-FIRE ON', {
      fontFamily: MONO, fontSize: '10px', color: '#94a3b8'
    }).setOrigin(0.5);
    layer.add(hint);
    this.hintDesktop = hint;
    this.hintTouch = hint;

    // new-player buttons: MY FLEET and SETTINGS (hidden after level 3)
    this.homeFleetG = this.add.graphics();
    this.homeFleetT = this.add.text(W / 2, FLEET.y + FLEET.h / 2, 'MY FLEET', {
      fontFamily: DISPLAY, fontSize: '20px', fontStyle: 'bold', color: '#eafcff'
    }).setOrigin(0.5);
    this.homeSetG = this.add.graphics();
    this.homeSetT = this.add.text(W / 2, SET.y + SET.h / 2, 'SETTINGS', {
      fontFamily: DISPLAY, fontSize: '17px', fontStyle: 'bold', color: '#eafcff'
    }).setOrigin(0.5);
    layer.add([this.homeFleetG, this.homeFleetT, this.homeSetG, this.homeSetT]);
    // top round icons (settings cyan, help gold)
    this.topIcons = this.add.graphics().setDepth(85);
    this.menuLayer = layer;
    this.paintHome();
    this.buildHelp();
    this.paintSettings();
  };

  GameScene.prototype.paintHome = function () {
    if (!this.homeCard) return;
    var fresh = LDD.systemsUnlocked ? !LDD.systemsUnlocked() : false;
    if (fresh) {
      // Fresh pilot: exactly three buttons - PLAY, MY FLEET, SETTINGS.
      this.homeCard.clear(); this.homeBar.clear(); this.homeTileG.clear();
      this.homeTiles.clear(); this.statBar.clear();
      this.homeCardTitle.setVisible(false); this.homeCardSub.setVisible(false); this.homeStarText.setVisible(false);
      for (var fs = 0; fs < this.homeStars.length; fs++) this.homeStars[fs].clear();
      for (var fl = 0; fl < this.tileLabels.length; fl++) {
        this.tileLabels[fl].lab.setVisible(false); this.tileLabels[fl].sub.setVisible(false);
      }
      if (this.statLabs) for (var fsl = 0; fsl < this.statLabs.length; fsl++) this.statLabs[fsl].setVisible(false);
      if (this.statBest) this.statBest.setVisible(false);
      if (this.statCoins) this.statCoins.setVisible(false);
      if (this.statStars) this.statStars.setVisible(false);
      if (this.hintTouch) this.hintTouch.setVisible(false);
      var pg0 = this.homePlayG; pg0.clear();
      pg0.fillStyle(0xff8a1f, 1); pg0.fillRoundedRect(PLAY.x, PLAY.y, PLAY.w, PLAY.h, 16);
      pg0.fillStyle(0xffb347, 0.85); pg0.fillRoundedRect(PLAY.x + 3, PLAY.y + 3, PLAY.w - 6, PLAY.h * 0.45, 13);
      pg0.lineStyle(2.5, 0xffe08a, 1); pg0.strokeRoundedRect(PLAY.x, PLAY.y, PLAY.w, PLAY.h, 16);
      function pill(g, r, colour) {
        g.clear();
        g.fillStyle(colour, 0.10); g.fillRoundedRect(r.x - 4, r.y - 4, r.w + 8, r.h + 8, 16);
        g.fillStyle(0x0f172a, 0.90); g.fillRoundedRect(r.x, r.y, r.w, r.h, 13);
        g.lineStyle(1.8, colour, 0.95); g.strokeRoundedRect(r.x, r.y, r.w, r.h, 13);
        g.fillStyle(colour, 0.9); g.fillRoundedRect(r.x + 1, r.y + 9, 2.6, r.h - 18, 1.3);
      }
      pill(this.homeFleetG, FLEET, C.purple);
      pill(this.homeSetG, SET, C.cyan);
      this.homeFleetT.setPosition(W / 2, FLEET.y + FLEET.h / 2).setVisible(true);
      this.homeSetT.setPosition(W / 2, SET.y + SET.h / 2).setVisible(true);
      this.homeFleetG.setVisible(true);
      this.homeSetG.setVisible(true);
      return;
    }
    if (this.homeFleetG) this.homeFleetG.clear();
    if (this.homeSetG) this.homeSetG.clear();
    if (this.homeFleetT) this.homeFleetT.setVisible(false);
    if (this.homeSetT) this.homeSetT.setVisible(false);
    this.homeCardTitle.setVisible(true); this.homeCardSub.setVisible(true); this.homeStarText.setVisible(true);
    if (this.statBest) this.statBest.setVisible(true);
    if (this.statCoins) this.statCoins.setVisible(true);
    if (this.statStars) this.statStars.setVisible(true);
    if (this.statLabs) for (var sll = 0; sll < this.statLabs.length; sll++) this.statLabs[sll].setVisible(true);
    if (this.hintTouch) this.hintTouch.setVisible(true);
    var st = LDD.streakInfo ? null : null;
    void st;
    var stars = LDD.levelTotalStars ? LDD.levelTotalStars() : 0;
    var _len = (LDD.LEVELS && LDD.LEVELS.length) ? LDD.LEVELS.length : 0;
    var total = _len * 3;
    var lv = level();
    var cleared = 0;
    for (var i = 1; i <= _len; i++) if (LDD.levelStars(i) > 0) cleared++;
    var def = (typeof LDD.levelDef === 'function') ? LDD.levelDef(lv) : null;

    var d = gshift();
    var g = this.homeCard;
    g.clear();
    g.fillStyle(0x1a1206, 0.86);
    g.fillRoundedRect(CARD.x, CARD.y + d, CARD.w, CARD.h, 16);
    g.lineStyle(2, C.gold, 0.95);
    g.strokeRoundedRect(CARD.x, CARD.y + d, CARD.w, CARD.h, 16);
    g.lineStyle(1, C.gold, 0.18);
    g.strokeRoundedRect(CARD.x + 4, CARD.y + d + 4, CARD.w - 8, CARD.h - 8, 13);

    this.homeCardTitle.setY(312 + d);
    this.homeCardSub.setY(334 + d);
    this.homeStarText.setY(352 + d);

    for (var s = 0; s < 3; s++) {
      var sg = this.homeStars[s];
      sg.clear();
      starPath(sg, W / 2 + (s - 1) * 18, 296 + d, 6);
      var on = s < LDD.levelStars(lv);
      if (on) { sg.fillStyle(C.gold, 1); sg.fillPath(); }
      else { sg.lineStyle(1, 0x6b5a2a, 1); sg.strokePath(); }
    }

    this.homeCardSub.setText('LEVEL ' + lv + '  \u00B7  ' + (def ? def.name : ''));
    var gnum = LDD.levelGalaxy ? LDD.levelGalaxy(lv) : 1;
    var gname = LDD.galaxyDef ? LDD.galaxyDef(gnum).name : '';
    this.homeStarText.setText('GALAXY ' + gnum + ' ' + gname + '   \u00B7   STARS ' + stars + '/' + total);

    var bar = this.homeBar;
    bar.clear();
    bar.fillStyle(0x000000, 0.55);
    bar.fillRoundedRect(36, 358 + d, W - 72, 6, 3);
    bar.lineStyle(1, C.gold, 0.35);
    bar.strokeRoundedRect(36, 358 + d, W - 72, 6, 3);
    var r = total ? stars / total : 0;
    if (r > 0) {
      bar.fillStyle(C.gold, 0.95);
      bar.fillRoundedRect(36, 358 + d, Math.max(3, (W - 72) * r), 6, 3);
    }

    var pg = this.homePlayG;
    pg.clear();
    pg.fillStyle(0xff8a1f, 1);
    pg.fillRoundedRect(PLAY.x, PLAY.y, PLAY.w, PLAY.h, 16);
    pg.fillStyle(0xffb347, 0.85);
    pg.fillRoundedRect(PLAY.x + 3, PLAY.y + 3, PLAY.w - 6, PLAY.h * 0.45, 13);
    pg.lineStyle(2.5, 0xffe08a, 1);
    pg.strokeRoundedRect(PLAY.x, PLAY.y, PLAY.w, PLAY.h, 16);
    pg.lineStyle(1, 0x7a3a00, 0.5);
    pg.strokeRoundedRect(PLAY.x + 5, PLAY.y + 5, PLAY.w - 10, PLAY.h - 10, 12);

    var cg = this.homeTileG;
    cg.clear();
    var layout = tileLayout();
    var shown = {};
    for (var t = 0; t < layout.length; t++) {
      var tile = layout[t].tile;
      var tx = layout[t].x;
      shown[tile.id] = 1;
      cg.fillStyle(0x0f172a, 0.82);
      cg.fillRoundedRect(tx, TILE_Y + d, TILE_W, TILE_H, 12);
      cg.lineStyle(1.5, tile.colour, 0.9);
      cg.strokeRoundedRect(tx, TILE_Y + d, TILE_W, TILE_H, 12);
      var cx = tx + TILE_W / 2;
      var cy = TILE_Y + d + 26;
      cg.lineStyle(1.8, tile.colour, 0.95);
      cg.fillStyle(tile.colour, 0.95);
      if (tile.id === 'endless') {
        cg.beginPath();
        cg.moveTo(cx, cy - 4);
        cg.lineTo(cx + 9, cy + 7);
        cg.lineTo(cx - 9, cy + 7);
        cg.closePath();
        cg.strokePath();
        cg.lineBetween(cx - 12, cy + 11, cx + 12, cy + 11);
      } else if (tile.id === 'daily') {
        cg.strokeRect(cx - 9, cy - 7, 18, 16);
        cg.lineBetween(cx - 9, cy - 2, cx + 9, cy - 2);
        cg.lineBetween(cx - 4, cy + 2, cx - 4, cy + 6);
        cg.lineBetween(cx + 4, cy + 2, cx + 4, cy + 6);
      } else {
        cg.beginPath();
        cg.moveTo(cx, cy - 9);
        cg.lineTo(cx - 8, cy + 4);
        cg.lineTo(cx - 3, cy + 2);
        cg.lineTo(cx - 3, cy + 9);
        cg.lineTo(cx + 3, cy + 9);
        cg.lineTo(cx, cy + 2);
        cg.lineTo(cx + 8, cy + 4);
        cg.closePath();
        cg.strokePath();
      }
    }
    for (var ti = 0; ti < TILES.length; ti++) {
      var lab = this.tileLabels[ti];
      var id = TILES[ti].id;
      var vis = !!shown[id];
      lab.lab.setVisible(vis);
      lab.sub.setVisible(vis);
      if (vis) {
        var lx = 0;
        for (var k = 0; k < layout.length; k++) if (layout[k].tile.id === id) lx = layout[k].x;
        lab.lab.setX(lx + TILE_W / 2).setY(TILE_Y + d + 52);
        lab.sub.setX(lx + TILE_W / 2).setY(TILE_Y + d + 66);
      }
    }

    var sb = this.statBar;
    sb.clear();
    sb.fillStyle(0x0f172a, 0.85);
    sb.fillRoundedRect(24, 547 + d, W - 48, 32, 10);
    sb.lineStyle(1, C.cyan, 0.35);
    sb.strokeRoundedRect(24, 547 + d, W - 48, 32, 10);
    sb.lineStyle(1, 0xffffff, 0.14);
    sb.lineBetween(141, 554 + d, 141, 572 + d);
    sb.lineBetween(252, 554 + d, 252, 572 + d);

    if (this.statBest) this.statBest.setY(568 + d);
    if (this.statCoins) this.statCoins.setY(568 + d);
    if (this.statStars) this.statStars.setY(568 + d);
    for (var sl = 0; sl < (this.statLabs ? this.statLabs.length : 0); sl++) {
      this.statLabs[sl].setY(556 + d);
    }
    // the drag hint keeps a small distance from the stats bar on short screens
    if (this.hintTouch) this.hintTouch.setY(d ? 668 : 626);
  };

  /* ------------------------------------------------------------- top icons --- */

  GameScene.prototype.paintTopIcons = function () {
    if (!this.topIcons) return;
    var g = this.topIcons;
    g.clear();
    var unlocked = LDD.systemsUnlocked ? LDD.systemsUnlocked() : true;
    this.topIcons.setVisible(this.mode === 'menu' && unlocked && !this.levelsOpen && !this.skinsOpen && !this.showroomOpen);
    if (this.mode !== 'menu' || this.levelsOpen || this.skinsOpen || !unlocked) return;
    g.fillStyle(0x0b1120, 0.94);
    g.fillCircle(W - 62, 26, 15);
    g.lineStyle(1.5, C.cyan, 0.95);
    g.strokeCircle(W - 62, 26, 15);
    LDD.drawGear(g, W - 62, 26, 7.5, C.cyan);
    g.fillStyle(0x0b1120, 0.94);
    g.fillCircle(W - 26, 26, 15);
    g.lineStyle(1.5, C.gold, 0.95);
    g.strokeCircle(W - 26, 26, 15);
    g.lineStyle(2, C.gold, 0.95);
    g.beginPath();
    g.arc(W - 26, 23, 4.2, Math.PI * 1.05, Math.PI * 2.15);
    g.strokePath();
    g.lineBetween(W - 26, 27, W - 26, 29);
    g.fillStyle(C.gold, 1);
    g.fillCircle(W - 26, 32.5, 1.7);
  };

  /* ----------------------------------------------------------------- clicks -- */

  GameScene.prototype.continueLevel = function () {
    var lv = level();
    LDD.audio.ui();
    this.startLevel(lv);
  };

  GameScene.prototype.clickHome = function (p) {
    var py = p.y - this.uiOff;
    if (LDD.systemsUnlocked && !LDD.systemsUnlocked()) {
      if (this.helpOpen || this.settingsOpen || this.skinsOpen || this.showroomOpen || this.levelsOpen) return false;
      if (p.x >= PLAY.x && p.x <= PLAY.x + PLAY.w && py >= PLAY.y && py <= PLAY.y + PLAY.h) {
        this.continueLevel();
        return true;
      }
      if (p.x >= FLEET.x && p.x <= FLEET.x + FLEET.w && py >= FLEET.y && py <= FLEET.y + FLEET.h) {
        LDD.audio.ui();
        this.openSkins();
        return true;
      }
      if (p.x >= SET.x && p.x <= SET.x + SET.w && py >= SET.y && py <= SET.y + SET.h) {
        LDD.audio.ui();
        this.openSettings();
        return true;
      }
      return false;
    }
    if (Math.hypot(p.x - (W - 62), p.y - 26) <= 22) {
      this.openSettings();
      return true;
    }
    if (p.x >= PLAY.x && p.x <= PLAY.x + PLAY.w && py >= PLAY.y && py <= PLAY.y + PLAY.h) {
      this.continueLevel();
      return true;
    }
    var d = gshift();
    if (p.x >= CARD.x && p.x <= CARD.x + CARD.w && py >= CARD.y + d && py <= CARD.y + d + CARD.h) {
      LDD.audio.ui();
      this.openLevels();
      return true;
    }
    var layout = tileLayout();
    for (var i = 0; i < layout.length; i++) {
      var t = layout[i].tile;
      var tx = layout[i].x;
      if (p.x >= tx && p.x <= tx + TILE_W && py >= TILE_Y + d && py <= TILE_Y + d + TILE_H) {
        LDD.audio.ui();
        if (t.id === 'endless') this.startGame(false);
        else if (t.id === 'daily') this.startGame(true);
        else this.openSkins();
        return true;
      }
    }
    return false;
  };

  /* -------------------------------------------------------------- refresh --- */

  GameScene.prototype.placeMenu = function () {
    if (!this.menuLayer) return;
    this.menuLayer.y = this.uiOff;
    if (this.overLayer) this.overLayer.y = this.uiOff;
    if (this.helpLayer) this.helpLayer.y = this.uiOff;
  };

  GameScene.prototype.refreshMenu = function () {
    if (!this.statBest) return;
    this.statBest.setText(LDD.fmt(this.best));
    this.statCoins.setText(LDD.fmt(LDD.profile.coins));
    this.statStars.setText(LDD.levelTotalStars() + '/' + (LDD.LEVELS ? LDD.LEVELS.length * 3 : 72));
    this.paintHome();
    this.paintTopIcons();
    this.paintSettings();
  };

  var baseShowMenu = GameScene.prototype.showMenu;
  GameScene.prototype.showMenu = function () {
    baseShowMenu.call(this);
    this.paintSettings();
    if (this.helpLayer) this.helpLayer.setVisible(false);
    this.helpOpen = false;
    if (this.settingsOpen) this.closeSettings();
    if (this.showroomOpen) { this.showroomOpen = false; if (this.showroomLayer) this.setShowroomVisible(false); }
    if (this.nebLayers) this.setButtons(true);
    try { this.refreshMenu(); } catch (e) { console.error('[LDD] refreshMenu failed', e && e.message); }
    this.paintTopIcons();
    this.maybeFirstHelp();
  };

  /* ------------------------------------------------------------ help card --- */

  GameScene.prototype.buildHelp = function () {
    var self = this;
    var layer = this.add.container(0, 0).setDepth(86).setVisible(false);
    var dim = this.add.graphics();
    dim.fillStyle(0x050811, 0.94);
    dim.fillRect(0, -1200, W, 3000);
    var panel = this.add.graphics();
    panel.fillStyle(C.bg, 0.98);
    panel.fillRoundedRect(22, 92, W - 44, 470, 18);
    panel.lineStyle(1.5, C.cyan, 0.55);
    panel.strokeRoundedRect(22, 92, W - 44, 470, 18);
    var head = this.add.text(44, 116, 'HOW TO PLAY', {
      fontFamily: DISPLAY, fontSize: '17px', fontStyle: 'bold', color: '#eafcff'
    });
    var closeX = this.add.text(W - 44, 118, '\u00d7', {
      fontFamily: UI, fontSize: '22px', fontStyle: 'bold', color: '#eafcff'
    }).setOrigin(1, 0);
    layer.add([dim, panel, head, closeX]);

    var lines = [
      { k: 'DRAG ANYWHERE', v: 'The ship moves with your thumb, not under it.' },
      { k: 'AUTO-FIRE', v: 'On by default. Moving also shoots. Tap still fires.' },
      { k: 'DASH BUTTON', v: 'Bottom left. Short burst, no damage.' },
      { k: 'BOMB BUTTON', v: 'Bottom right. Slows every foe. 12 kills refill it.' },
      { k: 'TAKE THE FIRES', v: 'Dodge beams. Fly into orbs to score.' },
      { k: 'PAUSE', v: 'Top right. Sound is in SETTINGS now.' }
    ];
    for (var i = 0; i < lines.length; i++) {
      var y = 150 + i * 40;
      var k = this.add.text(44, y, lines[i].k, {
        fontFamily: DISPLAY, fontSize: '9.5px', fontStyle: 'bold', color: '#00f0ff'
      });
      var v = this.add.text(44, y + 14, lines[i].v, {
        fontFamily: UI, fontSize: '10px', color: '#cbd5e1'
      });
      layer.add([k, v]);
    }

    this.helpLayer = layer;
    this.helpCloseBtn = this.addButton(layer, 'CLOSE', W / 2, 530, 200, 38, function () {
      self.hideHelp();
    }, { size: 13, color: C.cyan });
    this.helpCloseBtn.group = 'help';
    this.setGroup('help', false);
  };

  GameScene.prototype.showHelp = function () {
    if (!this.helpLayer) return;
    this.helpOpen = true;
    this.setButtons(false);
    this.setGroup('help', true);
    this.helpLayer.setVisible(true).setAlpha(0);
    this.tweens.add({ targets: this.helpLayer, alpha: 1, duration: 160 });
  };

  GameScene.prototype.hideHelp = function () {
    if (!this.helpLayer) return;
    this.helpOpen = false;
    this.setGroup('help', false);
    this.helpLayer.setVisible(false);
    if (this.mode === 'menu' && !this.skinsOpen && !this.levelsOpen && !this.settingsOpen) this.setButtons(true);
    this.refreshMenu();
  };

  GameScene.prototype.hitHelp = function (p) {
    return this.mode === 'menu' && !this.helpOpen && !this.settingsOpen &&
      (!LDD.systemsUnlocked || LDD.systemsUnlocked()) &&
      Math.hypot(p.x - (W - 26), p.y - 26) <= 24;
  };

  GameScene.prototype.maybeFirstHelp = function () {
    // The fresh pilot sees only PLAY, MY FLEET and SETTINGS. The help card
    // waits until the menu opens up after level 3.
    if (LDD.systemsUnlocked && !LDD.systemsUnlocked()) return;
    if (LDD.safeGet(HELP_KEY, '0') === '1') return;
    LDD.safeSet(HELP_KEY, '1');
    var self = this;
    this.tweens.add({
      targets: {}, alpha: 0, duration: 260,
      onComplete: function () { if (self.mode === 'menu') self.showHelp(); }
    });
  };

  var baseLayout = GameScene.prototype.layout;
  GameScene.prototype.layout = function () {
    baseLayout.call(this);
    if (typeof this.resizePretty === 'function') this.resizePretty();
    if (this.vignette) this.vignette.setDepth(15);
    if (this.topIcons) this.topIcons.setVisible(true);
  };

  var baseTop = GameScene.prototype.drawTop;
  GameScene.prototype.drawTop = function () {
    baseTop.call(this);
    this.paintTopIcons();
  };

  /* Visible clickable targets on the home screen (for tests and the cockpit audit). */
  LDD.homeClickables = function (sc) {
    if (!sc || sc.mode !== 'menu') return [];
    var out = [];
    var unlocked = LDD.systemsUnlocked ? LDD.systemsUnlocked() : true;
    function add(id, x, y, w, h) { out.push({ id: id, x: x, y: y, w: w, h: h }); }
    add('play', PLAY.x, PLAY.y, PLAY.w, PLAY.h);
    if (!unlocked) {
      add('fleet', FLEET.x, FLEET.y, FLEET.w, FLEET.h);
      add('settings', SET.x, SET.y, SET.w, SET.h);
      return out;
    }
    add('levels', CARD.x, CARD.y, CARD.w, CARD.h);
    var lay = tileLayout();
    for (var i = 0; i < lay.length; i++) add(lay[i].tile.id, lay[i].x, TILE_Y, TILE_W, TILE_H);
    add('settings', W - 62 - 15, 26 - 15, 30, 30);
    add('help', W - 26 - 15, 26 - 15, 30, 30);
    if (sc.goalData && LDD.goal && LDD.goal.BAR) {
      var b = LDD.goal.BAR; add('goal', b.x, b.y, b.w, b.h);
    }
    return out;
  };
})(window.LDD);