/* ============================================================================
 *  LASER DODGE & DASH — THE LIGHTWAY galaxy map
 *  No towers. Each galaxy is a curved highway of light that runs from the
 *  bottom (level 1) to the top (boss) with soft S curves and no crossings.
 *  The header (galaxy dots, galaxy name, star counter) stays fixed. Vertical
 *  drag scrolls with inertia, horizontal drag changes the galaxy, a tap picks
 *  a node and the bottom panel launches it with PLAY.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var FONT = LDD.FONT;
  var MONO = LDD.MONO;
  var GameScene = LDD.GameScene;

  var VIEW_TOP = 100;       // first visible pixel of the scrolling window
  var VIEW_H = 392;         // height of the scrolling window
  var NODE_R = 18;          // level circle radius
  var CUR_R = 22;           // current level circle radius
  var BOSS_R = 28;
  var ROAD_HALF = 13;       // half width of the lit road edge

  var TITLE_EN = ['GALAXY 1 \u00B7 ORION GATE', 'GALAXY 2 \u00B7 CYGNUS VEIL',
    'GALAXY 3 \u00B7 ANDROMEDA RIFT', 'GALAXY 4 \u00B7 SIRIUS BURN',
    'GALAXY 5 \u00B7 VEGA DRIFT', 'GALAXY 6 \u00B7 LYRA HALO',
    'GALAXY 7 \u00B7 TAURUS MAW', 'GALAXY 8 \u00B7 DRACO COIL',
    'GALAXY 9 \u00B7 PHOENIX CORE', 'GALAXY 10 \u00B7 QUEEN\'S ABYSS'];

  /**
   * The Lightway curve. One smooth function x(y) for every galaxy: a sum of
   * three sines, so the road always goes down, never crosses itself and has
   * no sharp corner. Only the angles change from one galaxy to another.
   */
  function roadX(y, g) {
    g = g || 1;
    var p1 = 0.9 + g * 0.55;
    var p2 = 1.6 + g * 0.83;
    var p3 = 0.4 + g * 0.37;
    return W / 2 +
      66 * Math.sin(y * 0.0082 + p1) +
      26 * Math.sin(y * 0.0195 + p2) +
      12 * Math.sin(y * 0.0041 + p3);
  }
  LDD.lightwayX = roadX;

  function star(g, cx, cy, r, filled, color) {
    g.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + (Math.PI * i) / 5;
      var rr = i % 2 === 0 ? r : r * 0.45;
      if (i === 0) g.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      else g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    g.closePath();
    if (filled) { g.fillStyle(color, 1); g.fillPath(); }
    else { g.lineStyle(1, color, 0.55); g.strokePath(); }
  }

  function padlock(g, cx, cy, color, s) {
    s = s || 1;
    g.lineStyle(1.6 * s, color, 0.95);
    g.beginPath();
    g.arc(cx, cy - 3.5 * s, 4.2 * s, Math.PI, 0);
    g.strokePath();
    g.fillStyle(color, 0.95);
    g.fillRoundedRect(cx - 6 * s, cy - 3.5 * s, 12 * s, 9.5 * s, 2.4 * s);
  }

  function skull(g, cx, cy, s, color) {
    g.fillStyle(color, 0.95);
    g.fillCircle(cx, cy - 2 * s, 7 * s);
    g.fillRoundedRect(cx - 5 * s, cy + 2 * s, 10 * s, 6 * s, 2 * s);
    g.fillStyle(0x05070d, 1);
    g.fillCircle(cx - 2.7 * s, cy - 3 * s, 1.9 * s);
    g.fillCircle(cx + 2.7 * s, cy - 3 * s, 1.9 * s);
    g.fillRect(cx - 2.6 * s, cy + 3.6 * s, 1.1 * s, 3.4 * s);
    g.fillRect(cx + 0.7 * s, cy + 3.6 * s, 1.1 * s, 3.4 * s);
  }

  function hex(c) {
    return '#' + ('000000' + c.toString(16)).slice(-6);
  }

  GameScene.prototype.mapGalaxy = 1;

  /* ---------------------------------------------------------------- build --- */

  GameScene.prototype.buildLevels = function () {
    var self = this;
    this.levelsOpen = false;
    var layer = this.add.container(0, 0).setDepth(66).setVisible(false);
    this.levelsLayer = layer;

    var dim = this.add.graphics();
    dim.fillStyle(COL.ink, 0.96);
    dim.fillRect(0, -1200, W, 3000);
    layer.add(dim);

    // galaxy picture fixed behind the scrolling road
    this.mapBg = this.add.image(W / 2, VIEW_TOP + VIEW_H / 2, 'bgGalaxy1');
    this.mapBg.setDisplaySize(W, VIEW_H);
    layer.add(this.mapBg);

    this.gWash = this.add.graphics();
    this.gWash.fillStyle(0x040912, 0.42);
    this.gWash.fillRect(0, VIEW_TOP, W, VIEW_H);
    layer.add(this.gWash);

    // frame and fixed header
    this.gFrame = this.add.graphics();
    layer.add(this.gFrame);

    this.mapCaption = this.add.text(W / 2, 15, 'THE LIGHTWAY', {
      fontFamily: MONO, fontSize: '8px', fontStyle: 'bold', color: '#7ea6bd',
      letterSpacing: 2
    }).setOrigin(0.5);
    layer.add(this.mapCaption);

    this.mapTitle = this.add.text(W / 2, 60, 'GALAXY 1', {
      fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#ffd166'
    }).setOrigin(0.5);
    layer.add(this.mapTitle);

    this.mapLine = this.add.text(W / 2, 79, '', {
      fontFamily: MONO, fontSize: '8.5px', color: '#7ea6bd'
    }).setOrigin(0.5);
    layer.add(this.mapLine);

    this.levelsStarsText = this.add.text(W - 22, 79, '', {
      fontFamily: MONO, fontSize: '8.5px', color: '#ffb800'
    }).setOrigin(1, 0.5);
    this.levelsCoinsText = this.add.text(22, 79, '', {
      fontFamily: MONO, fontSize: '8.5px', color: '#e0b44d'
    }).setOrigin(0, 0.5);
    layer.add([this.levelsStarsText, this.levelsCoinsText]);

    // ten galaxy dots
    this.galDots = this.add.graphics();
    layer.add(this.galDots);
    this.galNums = [];
    for (var i = 1; i <= 10; i++) {
      var t = this.add.text(0, 0, String(i), {
        fontFamily: MONO, fontSize: '8px', fontStyle: 'bold', color: '#7ea6bd'
      }).setOrigin(0.5);
      layer.add(t);
      this.galNums.push(t);
    }

    // scrolling map content: parallax stars, road, nodes, pulse, ship
    this.mapStars = this.add.container(0, 0);
    layer.add(this.mapStars);
    this.gStars = this.add.graphics();
    this.mapStars.add(this.gStars);

    this.mapScroll = this.add.container(0, 0);
    layer.add(this.mapScroll);
    this.mapScrollY = 0;
    this.mapVel = 0;
    this.mapContentH = 0;
    this.mapScrollMin = 0;
    this.mapScrollMax = 0;
    this.mapNeedReset = true;
    this.mapSel = 0;

    this.gMapRoad = this.add.graphics();
    this.gNodes = this.add.graphics();
    this.mapScroll.add([this.gMapRoad, this.gNodes]);
    this.towerNodes = [];
    this.towerNums = [];
    for (var s = 0; s < 21; s++) {
      var num = this.add.text(0, 0, '', {
        fontFamily: MONO, fontSize: '14px', fontStyle: 'bold', color: '#eafcff'
      }).setOrigin(0.5);
      num.setVisible(false);
      this.mapScroll.add(num);
      this.towerNums.push(num);
    }

    this.bossLabel = this.add.text(W / 2, 0, '', {
      fontFamily: MONO, fontSize: '9px', fontStyle: 'bold', color: '#ff8aa6'
    }).setOrigin(0.5).setVisible(false);
    this.mapScroll.add(this.bossLabel);

    this.mapPulse = this.add.graphics().setVisible(false);
    this.mapPulseNode = null;
    this.mapScroll.add(this.mapPulse);

    // fixed scroll hint arrows and lock sign, outside the mask
    this.gScroll = this.add.graphics();
    this.gLock = this.add.graphics();
    layer.add([this.gScroll, this.gLock]);

    // bottom panel for the selected node
    this.panelG = this.add.graphics();
    layer.add(this.panelG);
    this.selLv = this.add.text(W / 2, 510, '', {
      fontFamily: MONO, fontSize: '8px', fontStyle: 'bold', color: '#7ea6bd', letterSpacing: 1
    }).setOrigin(0.5);
    this.selName = this.add.text(W / 2, 524, '', {
      fontFamily: FONT, fontSize: '12px', fontStyle: 'bold', color: '#eafcff'
    }).setOrigin(0.5);
    this.gSelStars = this.add.graphics();
    this.selTime = this.add.text(W / 2, 551, '', {
      fontFamily: MONO, fontSize: '8.5px', color: '#9fc0d4'
    }).setOrigin(0.5);
    layer.add([this.selLv, this.selName, this.gSelStars, this.selTime]);

    this.playBtn = this.addButton(layer, 'PLAY', W / 2, 581, 140, 26, function () {
      self.playSelected();
    }, { size: 12 });
    this.playBtn.group = 'levels';

    this.levelsBack = this.addButton(layer, 'BACK', W / 2, 622, 120, 22, function () {
      self.closeLevels();
    }, { size: 10 });
    this.levelsBack.group = 'levels';
    this.setGroup('levels', false);

    // clip the scrolling content to the map window
    this.mapMaskG = this.make.graphics({ x: 0, y: 0, add: false });
    this.paintMapMask();
    this.mapMask = this.mapMaskG.createGeometryMask();
    this.mapScroll.setMask(this.mapMask);
    this.mapStars.setMask(this.mapMask);

    this.buildIntro();
    this.buildLevelResult();
    this.paintLevels();
  };

  GameScene.prototype.paintMapMask = function () {
    if (!this.mapMaskG) return;
    var off = this.uiOff || 0;
    this.mapMaskG.clear();
    this.mapMaskG.fillStyle(0xffffff, 1);
    this.mapMaskG.fillRect(0, off + VIEW_TOP, W, VIEW_H);
  };

  /* ---------------------------------------------------------------- paint --- */

  GameScene.prototype.mapGalaxyList = function () {
    var g = this.mapGalaxy;
    var r = LDD.galaxyRange(g);
    var out = [];
    for (var n = r.from; n <= r.to; n++) out.push(n);
    return out;
  };

  GameScene.prototype.paintGalaxyDots = function () {
    var g = this.galDots;
    if (!g) return;
    g.clear();
    var gap = 31;
    var x0 = W / 2 - 4.5 * gap;
    for (var i = 1; i <= 10; i++) {
      var x = x0 + (i - 1) * gap;
      var on = LDD.galaxyUnlocked(i);
      var now = i === this.mapGalaxy;
      var th = LDD.galaxyTheme ? LDD.galaxyTheme(i) : null;
      var acc = th ? th.accent : COL.gold;
      g.fillStyle(now ? acc : 0x0a1420, now ? 0.22 : 0.95);
      g.fillCircle(x, 37, 10);
      g.lineStyle(now ? 1.8 : 1.2, now ? acc : on ? COL.cyan : 0x2a4a5c,
        now || on ? 0.95 : 0.7);
      g.strokeCircle(x, 37, 10);
      if (!on) padlock(g, x, 37, 0x55707f, 0.44);
      var t = this.galNums[i - 1];
      t.setPosition(x, on ? 37 : 50).setColor(now ? hex(acc) : on ? '#9fd8e8' : '#4c6d7d');
      t.setText(on ? String(i) : '');
      t.setVisible(on);
    }
  };

  /** A filled ribbon that follows the Lightway curve between two heights. */
  function ribbon(g, y0, y1, off, halfW, color, alpha, gal) {
    var left = [];
    var right = [];
    for (var y = y0; y <= y1; y += 6) {
      var x = roadX(y, gal) + off;
      left.push({ x: x - halfW, y: y });
      right.push({ x: x + halfW, y: y });
    }
    if (left.length < 2) return;
    right.reverse();
    g.fillStyle(color, alpha);
    g.fillPoints(left.concat(right), true);
  }

  GameScene.prototype.paintLightwayStars = function (gal) {
    var g = this.gStars;
    if (!g) return;
    g.clear();
    // small fixed seed so the stars never jump between repaints
    var seed = 1337 + gal * 97;
    function rnd() {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    var th = LDD.galaxyTheme ? LDD.galaxyTheme(gal) : null;
    var soft = th ? th.soft : COL.ice;
    for (var i = 0; i < 46; i++) {
      var sx = 14 + rnd() * (W - 28);
      var sy = rnd() * 640;
      var sr = 0.6 + rnd() * 1.3;
      var sa = 0.18 + rnd() * 0.4;
      g.fillStyle(i % 7 === 0 ? soft : 0xffffff, sa);
      g.fillCircle(sx, sy, sr);
    }
  };

  GameScene.prototype.paintLevels = function () {
    if (!this.towerNums || !this.gMapRoad) return;
    var gsel = this.mapGalaxy;
    var th = LDD.galaxyTheme ? LDD.galaxyTheme(gsel) : null;
    var acc = th ? th.accent : COL.cyan;
    var soft = th ? th.soft : COL.ice;
    var accHex = hex(acc);
    var open = LDD.galaxyUnlocked(gsel);
    var def = LDD.galaxyDef(gsel);
    var list = this.mapGalaxyList();
    var range = LDD.galaxyRange(gsel);
    var count = list.length;
    var unlocked = LDD.levelsGot().unlocked;
    var cx = W / 2;

    // galaxy picture behind the road
    if (this.mapBg) {
      var bgKey = 'bgGalaxy' + gsel;
      if (this.textures && this.textures.exists(bgKey)) {
        this.mapBg.setTexture(bgKey).setDisplaySize(W, VIEW_H).setVisible(true);
      } else {
        this.mapBg.setVisible(false);
      }
    }

    // frame + panel border
    this.gFrame.clear();
    this.gFrame.fillStyle(0x040912, 0.92);
    this.gFrame.fillRoundedRect(10, 8, W - 20, 634, 20);
    this.gFrame.lineStyle(1.4, open ? acc : 0x2b3f4c, open ? 0.4 : 0.3);
    this.gFrame.strokeRoundedRect(10, 8, W - 20, 634, 20);

    this.mapCaption.setColor(open ? accHex : '#45606f');
    this.mapTitle.setText(TITLE_EN[gsel - 1] || ('GALAXY ' + gsel + ' \u00B7 ' + def.name));
    this.mapTitle.setColor(open ? accHex : '#55707f');
    this.mapLine.setText(open ? def.line : 'LOCKED \u00B7 FINISH GALAXY ' + (gsel - 1));
    this.mapLine.setColor(open ? '#9fc0d4' : '#5f8ba3');
    this.levelsStarsText.setText('STARS ' + LDD.galaxyStars(gsel) + '/' + (count * 3));
    this.levelsCoinsText.setText('COINS ' + LDD.profile.coins);
    this.paintGalaxyDots();
    this.paintLightwayStars(gsel);

    // ---- node positions along the road -------------------------------------
    var spacing = count > 12 ? 54 : 58;
    var topNodeY = 196;
    var baseY = topNodeY + (count - 1) * spacing;
    var contentH = baseY + 196;
    var roadTop = 0;
    var roadBottom = contentH;

    var nodes = [];
    var i, n;
    for (i = 0; i < count; i++) {
      n = list[i];
      var ny = Math.round(baseY - i * spacing);
      var boss = i === count - 1;
      var isCur = open && n === unlocked;
      var r = boss ? BOSS_R : isCur ? CUR_R : NODE_R;
      nodes.push({ x: Math.round(roadX(ny, gsel)), y: ny, r: r, n: n, boss: boss, current: isCur });
    }

    // ---- the road of light ------------------------------------------------
    var gr = this.gMapRoad;
    gr.clear();
    if (open) {
      ribbon(gr, roadTop, roadBottom, 0, 34, acc, 0.07, gsel);
      ribbon(gr, roadTop, roadBottom, 0, 22, acc, 0.11, gsel);
      ribbon(gr, roadTop, roadBottom, 0, 12, acc, 0.16, gsel);
      ribbon(gr, roadTop, roadBottom, -ROAD_HALF, 1.0, soft, 0.85, gsel);
      ribbon(gr, roadTop, roadBottom, ROAD_HALF, 1.0, soft, 0.85, gsel);
      // faint inner line down the middle
      ribbon(gr, roadTop, roadBottom, 0, 0.6, soft, 0.32, gsel);
    } else {
      ribbon(gr, roadTop, roadBottom, 0, 18, 0x2b3f4c, 0.14, gsel);
      ribbon(gr, roadTop, roadBottom, -ROAD_HALF, 0.8, 0x45606f, 0.45, gsel);
      ribbon(gr, roadTop, roadBottom, ROAD_HALF, 0.8, 0x45606f, 0.45, gsel);
    }

    // ---- nodes ------------------------------------------------------------
    var gn = this.gNodes;
    gn.clear();
    for (i = 0; i < this.towerNums.length; i++) this.towerNums[i].setVisible(false);
    this.towerNodes = [];
    this.bossLabel.setVisible(false);
    this.gLock.clear();
    if (!open) {
      padlock(this.gLock, cx, VIEW_TOP + VIEW_H / 2, 0x55707f, 3.2);
    }

    // keep the selected node inside this galaxy; default = current level
    if (!this.mapSel || list.indexOf(this.mapSel) < 0) {
      if (unlocked >= range.from && unlocked <= range.to) this.mapSel = unlocked;
      else if (LDD.levelOpen(range.to)) this.mapSel = range.to;
      else this.mapSel = range.from;
    }

    var curNode = null;
    var bossNode = null;
    for (i = 0; i < count; i++) {
      n = nodes[i];
      var lv = n.n;
      var isOpen = LDD.levelOpen(lv);
      var stars = LDD.levelStars(lv);
      var completed = isOpen && stars > 0;
      var r = n.r;

      if (n.boss) bossNode = n;

      if (n.current) {
        gn.fillStyle(soft, 0.12);
        gn.fillCircle(n.x, n.y, r + 11);
        gn.lineStyle(1, soft, 0.5);
        gn.strokeCircle(n.x, n.y, r + 7);
        curNode = n;
      }

      if (n.boss) {
        // boss node: bigger, double ring, skull in the middle
        gn.fillStyle(completed ? acc : 0x1a0508, completed ? 0.34 : 0.95);
        gn.fillCircle(n.x, n.y, r);
        gn.lineStyle(2.4, completed ? acc : COL.laser, 0.92);
        gn.strokeCircle(n.x, n.y, r);
        gn.lineStyle(1, completed ? soft : COL.laserSoft, 0.5);
        gn.strokeCircle(n.x, n.y, r + 7);
        skull(gn, n.x, n.y - 3, 1.9, completed ? '#eafcff' : '#fb7185');
        for (var bs = 0; bs < 3; bs++) {
          star(gn, n.x + (bs - 1) * 8, n.y + 17, 2.5, completed && bs < stars,
            completed ? COL.gold : 0x3b4a56);
        }
        this.bossLabel.setText('L' + lv + ' \u00B7 BOSS')
          .setColor(open ? '#ff8aa6' : '#6d3b47')
          .setPosition(n.x, n.y - r - 40)
          .setVisible(true);
        this.towerNodes.push({ x: n.x, y: n.y, r: r, n: lv });
        continue;
      }

      if (completed) {
        gn.fillStyle(acc, 0.86);
        gn.fillCircle(n.x, n.y, r);
        gn.lineStyle(2, soft, 0.9);
      } else {
        gn.fillStyle(0x061019, 0.96);
        gn.fillCircle(n.x, n.y, r);
        if (!isOpen) gn.lineStyle(1.2, 0x3b4a56, 0.95);
        else if (n.current) gn.lineStyle(2.4, acc, 0.95);
        else gn.lineStyle(1.8, acc, 0.8);
      }
      gn.strokeCircle(n.x, n.y, r);

      // three small stars under the number
      for (var s = 0; s < 3; s++) {
        star(gn, n.x + (s - 1) * 6.6, n.y + (n.current ? 9 : 7.5), 2.2,
          completed && s < stars, completed ? 0x0a1620 : isOpen ? COL.gold : 0x3b4a56);
      }

      var tx = this.towerNums[i];
      tx.setText(lv < 10 ? '0' + lv : '' + lv)
        .setPosition(n.x, n.y - 4)
        .setFontSize(n.current ? 15 : 14)
        .setColor(!isOpen ? '#5f8ba3' : completed ? '#04121a' : n.current ? '#bdfbff' : '#eafcff')
        .setVisible(true);

      this.towerNodes.push({ x: n.x, y: n.y, r: r, n: lv });
    }

    // ---- pulsing halo on the current node ----------------------------------
    this.mapPulse.clear();
    this.mapPulseNode = null;
    if (curNode) {
      this.mapPulse.fillStyle(soft, 0.16);
      this.mapPulse.fillCircle(0, 0, curNode.r + 9);
      this.mapPulse.lineStyle(2.2, acc, 0.85);
      this.mapPulse.strokeCircle(0, 0, curNode.r + 5);
      this.mapPulse.lineStyle(1, soft, 0.45);
      this.mapPulse.strokeCircle(0, 0, curNode.r + 14);
      this.mapPulse.setPosition(curNode.x, curNode.y).setVisible(true);
      this.mapPulseNode = curNode;
    } else {
      this.mapPulse.setVisible(false);
    }

    // ---- bottom selected-node panel ---------------------------------------
    this.paintSelectedPanel(gsel, acc, soft, open);

    // ---- scroll state -----------------------------------------------------
    var prevMin = this.mapScrollMin;
    this.mapContentH = contentH;
    this.mapScrollMin = Math.min(0, VIEW_H - contentH);
    this.mapScrollMax = 0;
    if (this.mapNeedReset || this.mapScrollY == null) {
      var anchor = curNode || nodes[0];
      this.mapScrollY = VIEW_H / 2 - anchor.y;
      this.mapNeedReset = false;
      this.mapVel = 0;
    } else if (prevMin !== this.mapScrollMin) {
      // galaxy changed size: keep the anchored node near the same place
      var selNode = null;
      for (i = 0; i < nodes.length; i++) if (nodes[i].n === this.mapSel) selNode = nodes[i];
      if (selNode) {
        this.mapScrollY = VIEW_H / 2 - selNode.y;
        this.mapVel = 0;
      }
    }
    this.mapScrollY = LDD.clamp(this.mapScrollY, this.mapScrollMin, this.mapScrollMax);
    this.mapScroll.y = VIEW_TOP + this.mapScrollY;
    this.mapStars.y = VIEW_TOP + this.mapScrollY * 0.35;
    this.paintScrollHints();
  };

  GameScene.prototype.paintSelectedPanel = function (gsel, acc, soft, open) {
    var W2 = W;
    var sel = this.mapSel;
    var def = LDD.levelDef ? LDD.levelDef(sel) : null;
    var accHex = hex(acc);
    var pg = this.panelG;
    pg.clear();
    pg.fillStyle(0x081622, 0.92);
    pg.fillRoundedRect(20, 500, W2 - 40, 100, 14);
    pg.lineStyle(1.2, open ? acc : 0x2b3f4c, open ? 0.45 : 0.3);
    pg.strokeRoundedRect(20, 500, W2 - 40, 100, 14);

    this.selLv.setText('LEVEL ' + (sel < 10 ? '0' + sel : '' + sel));
    this.selLv.setColor(open ? accHex : '#55707f');
    this.selName.setText(def ? def.name : '').setColor(open ? '#eafcff' : '#6d8ea0');

    var gs = this.gSelStars;
    gs.clear();
    var stars = open ? LDD.levelStars(sel) : 0;
    for (var s = 0; s < 3; s++) {
      star(gs, W2 / 2 + (s - 1) * 14, 539, 4.4, s < stars,
        open ? COL.gold : 0x3b4a56);
    }
    var best = open ? LDD.levelBest(sel) : 0;
    var timeTxt = best && best.t ? LDD.campaignTimeText(best.t) : '--';
    this.selTime.setText('BEST ' + timeTxt);
    this.selTime.setColor(open ? '#9fc0d4' : '#55707f');

    if (this.playBtn) {
      this.playBtn.active = open;
      if (this.playBtn.t) this.playBtn.t.setText(open ? 'PLAY' : 'LOCKED');
      this.playBtn.paint(false);
    }
  };

  GameScene.prototype.playSelected = function () {
    var n = this.mapSel;
    if (!n) return;
    if (!LDD.galaxyUnlocked(this.mapGalaxy) || !LDD.levelOpen(n)) {
      LDD.audio.close();
      this.showPopup(W / 2, 470 + this.uiOff, 'CLEAR LEVEL ' + (n - 1) + ' FIRST', COL.laser);
      return;
    }
    this.startLevel(n);
  };

  GameScene.prototype.paintScrollHints = function () {
    var g = this.gScroll;
    if (!g) return;
    g.clear();
    if (!this.mapScrollMin || this.mapScrollMin >= 0) return;
    var canUp = this.mapScrollY > this.mapScrollMin + 2;
    var canDown = this.mapScrollY < this.mapScrollMax - 2;
    var a = canUp ? 0.8 : 0.2;
    var b = canDown ? 0.8 : 0.2;
    var x = W - 14;
    g.lineStyle(2, COL.cyan, a);
    g.lineBetween(x - 5, VIEW_TOP + 18, x, VIEW_TOP + 12);
    g.lineBetween(x + 5, VIEW_TOP + 18, x, VIEW_TOP + 12);
    g.lineStyle(2, COL.cyan, b);
    g.lineBetween(x - 5, VIEW_TOP + VIEW_H - 18, x, VIEW_TOP + VIEW_H - 12);
    g.lineBetween(x + 5, VIEW_TOP + VIEW_H - 18, x, VIEW_TOP + VIEW_H - 12);
  };

  GameScene.prototype.scrollMap = function (dy) {
    if (!this.mapScroll || !this.mapScrollMin) return 0;
    var ny = LDD.clamp(this.mapScrollY + dy, this.mapScrollMin, this.mapScrollMax);
    var applied = ny - this.mapScrollY;
    this.mapScrollY = ny;
    this.mapScroll.y = VIEW_TOP + this.mapScrollY;
    if (this.mapStars) this.mapStars.y = VIEW_TOP + this.mapScrollY * 0.35;
    this.paintScrollHints();
    return applied;
  };

  /* ---------------------------------------------------------------- input --- */

  GameScene.prototype.openLevels = function () {
    if (this.settingsOpen) this.closeSettings();
    this.showMenu();
    this.mapGalaxy = LDD.currentGalaxy();
    this.mapNeedReset = true;
    this.mapSel = 0;
    this.mapVel = 0;
    this.levelsOpen = true;
    if (this.menuLayer) this.menuLayer.setVisible(false);
    this.setButtons(false);
    this.setGroup('levels', true);
    this.paintLevels();
    this.levelsLayer.setVisible(true);
    if (this.topIcons) this.topIcons.setVisible(false);
    if (this.gTop) this.gTop.clear();
  };

  GameScene.prototype.closeLevels = function () {
    this.levelsOpen = false;
    this.mapVel = 0;
    this._mapPress = null;
    this.setGroup('levels', false);
    if (this.levelsLayer) this.levelsLayer.setVisible(false);
    this.showMenu();
    if (this.menuLayer) this.menuLayer.setVisible(true);
  };

  GameScene.prototype.mapDotHit = function (p) {
    var py = p.y - this.uiOff;
    var gap = 31;
    var x0 = W / 2 - 4.5 * gap;
    for (var i = 1; i <= 10; i++) {
      var x = x0 + (i - 1) * gap;
      if (Math.hypot(p.x - x, py - 37) <= 15) return i;
    }
    return 0;
  };

  GameScene.prototype.clickLevel = function (p) {
    var py = p.y - this.uiOff;
    var dot = this.mapDotHit(p);
    if (dot) {
      if (!LDD.galaxyUnlocked(dot)) {
        LDD.audio.close();
        this.showPopup(W / 2, 470 + this.uiOff, 'FINISH GALAXY ' + (dot - 1) + ' FIRST', COL.laser);
        return;
      }
      if (dot !== this.mapGalaxy) {
        LDD.audio.ui();
        this.mapGalaxy = dot;
        this.mapNeedReset = true;
        this.mapSel = 0;
        this.mapVel = 0;
        this.paintLevels();
      }
      return;
    }
    // only nodes inside the scroll window can be tapped
    if (py >= VIEW_TOP - 8 && py <= VIEW_TOP + VIEW_H + 8 && this.towerNodes) {
      var my = py - VIEW_TOP - this.mapScrollY;
      for (var i = 0; i < this.towerNodes.length; i++) {
        var c = this.towerNodes[i];
        if (Math.hypot(p.x - c.x, my - c.y) <= c.r + 12) {
          if (!LDD.galaxyUnlocked(this.mapGalaxy) || !LDD.levelOpen(c.n)) {
            LDD.audio.close();
            this.showPopup(W / 2, 470 + this.uiOff, 'CLEAR LEVEL ' + (c.n - 1) + ' FIRST', COL.laser);
            return;
          }
          if (this.mapSel !== c.n) {
            this.mapSel = c.n;
            LDD.audio.ui();
            this.paintLevels();
          }
          return;
        }
      }
    }
    this.clickButtons(p, this.uiOff);
  };

  function nowMs() {
    return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  }

  /* vertical drag scrolls with inertia, horizontal swipe changes the galaxy */
  GameScene.prototype.mapPress = function (p) {
    this._mapPress = { x: p.x, y: p.y, ly: p.y, lt: nowMs(), axis: '', moved: false };
    this.mapVel = 0;
  };

  GameScene.prototype.mapMove = function (p) {
    var m = this._mapPress;
    if (!m) return;
    var dx = p.x - m.x;
    var dy = p.y - m.y;
    if (!m.axis && Math.hypot(dx, dy) > 10) {
      m.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }
    if (m.axis === 'y') {
      var now = nowMs();
      // clamp the sample window so one slow frame never kills the flick
      var dt = Math.max(1, Math.min(now - m.lt, 80));
      var d = p.y - m.ly;
      m.ly = p.y;
      m.lt = now;
      var applied = this.scrollMap(d);
      // px per second, kept for the release inertia
      this.mapVel = LDD.clamp((applied / (dt / 1000)) * 0.55, -2400, 2400);
      m.moved = true;
    }
  };

  GameScene.prototype.mapUp = function (p) {
    var m = this._mapPress;
    this._mapPress = null;
    if (!m) return;
    var dx = p.x - m.x;
    if (m.axis === 'x') {
      if (Math.abs(dx) > 40) {
        var cur = this.mapGalaxy || 1;
        var next = dx < 0 ? cur + 1 : cur - 1;
        if (next >= 1 && next <= 10 && LDD.galaxyUnlocked(next)) {
          this.mapGalaxy = next;
          this.mapNeedReset = true;
          this.mapSel = 0;
          this.mapVel = 0;
          this.paintLevels();
          LDD.audio.ui();
        }
      }
      return;
    }
    if (m.axis === 'y') {
      // a pause before release kills the throw
      if (nowMs() - m.lt > 90) this.mapVel = 0;
      return;
    }
    this.clickLevel(p);
  };

  /* -------------------------------------------------------------- wrappers --- */

  var baseShowMenu = GameScene.prototype.showMenu;
  GameScene.prototype.showMenu = function () {
    this.levelsOpen = false;
    this.mapVel = 0;
    this._mapPress = null;
    if (this.levelsLayer) {
      this.setGroup('levels', false);
      this.levelsLayer.setVisible(false);
    }
    baseShowMenu.call(this);
  };

  var baseLayout = GameScene.prototype.layout;
  GameScene.prototype.layout = function () {
    baseLayout.call(this);
    if (this.levelsLayer) this.levelsLayer.y = this.uiOff;
    this.paintMapMask();
  };

  var baseUpdateMap = GameScene.prototype.update;
  GameScene.prototype.update = function (time, delta) {
    baseUpdateMap.call(this, time, delta);
    if (!this.levelsOpen) return;

    // current node pulse: light alpha and scale, no redraw
    var pn = this.mapPulseNode;
    if (pn && this.mapPulse && this.mapPulse.visible) {
      var s = Math.sin((time || 0) * 0.0042);
      var k = 1 + 0.07 * s;
      this.mapPulse.setScale(k, k);
      this.mapPulse.setAlpha(0.72 + 0.26 * s);
    }

    // scroll inertia
    if (Math.abs(this.mapVel) > 6 && !this._mapPress) {
      var dt = Math.min(delta || 16, 50) / 1000;
      var applied = this.scrollMap(this.mapVel * dt);
      this.mapVel *= Math.pow(0.06, dt);
      if (!applied) this.mapVel = 0;
    }
  };
})(window.LDD);
