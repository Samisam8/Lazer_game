/* ============================================================================
 *  LASER DODGE & DASH — galaxy tower maps
 *  One galaxy at a time. The levels climb a single zig-zag path around the
 *  tower picture, from the base (level 1) to the boss at the top. The path
 *  scrolls vertically; a horizontal drag changes the galaxy.
 *  Every text goes through LDD.t, so Arabic covers galaxy, tower and boss.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var FONT = LDD.FONT;
  var MONO = LDD.MONO;
  var GameScene = LDD.GameScene;

  var VIEW_TOP = 114;       // first visible pixel of the scrolling window
  var VIEW_H = 452;         // height of the scrolling window
  var NODE_R = 19;          // level circle radius
  var BOSS_R = 30;

  // One lane per tower. sx keeps the picture narrow enough for the path, and
  // amp[i] is how far from the centre level i sits, measured from the real
  // tower shape, so circles climb around it and never cover the picture.
  var TOWER_LANE = [
    { sx: 0.91, amp: [110, 134, 121, 110, 110, 110, 110, 110, 110, 110, 110, 110, 110, 110, 110, 110, 110, 110, 110, 110] }, // 1 rings
    { sx: 0.89, amp: [130, 110, 110, 110, 110, 110, 110, 110, 110, 110] }, // 2 crystal
    { sx: 1.13, amp: [113, 113, 110, 110, 110, 110, 110, 110, 110, 110] }, // 3 spire
    { sx: 0.98, amp: [110, 110, 113, 110, 110, 110, 110, 110, 118, 110] }, // 4 vortex
    { sx: 1.10, amp: [120, 110, 110, 118, 122, 138, 155, 110, 110, 110] }, // 5 plasma
    { sx: 0.91, amp: [110, 110, 110, 133, 133, 134, 134, 134, 110, 110] }, // 6 circuit
    { sx: 1.20, amp: [125, 126, 118, 126, 131, 135, 110, 120, 117, 110] }, // 7 asteroid
    { sx: 0.90, amp: [133, 110, 110, 110, 110, 110, 110, 110, 127, 110] }, // 8 wormhole
    { sx: 0.98, amp: [110, 110, 112, 110, 110, 110, 110, 110, 110, 110] }, // 9 starlight
    { sx: 1.15, amp: [110, 110, 110, 110, 110, 110, 110, 110, 110, 128] } // 10 railgun
  ];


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

  var TITLE_EN = ['GALAXY 1 \u00B7 ORION GATE', 'GALAXY 2 \u00B7 CYGNUS VEIL',
    'GALAXY 3 \u00B7 ANDROMEDA RIFT', 'GALAXY 4 \u00B7 SIRIUS BURN',
    'GALAXY 5 \u00B7 VEGA DRIFT', 'GALAXY 6 \u00B7 LYRA HALO',
    'GALAXY 7 \u00B7 TAURUS MAW', 'GALAXY 8 \u00B7 DRACO COIL',
    'GALAXY 9 \u00B7 PHOENIX CORE', 'GALAXY 10 \u00B7 QUEEN\'S ABYSS'];

  GameScene.prototype.mapGalaxy = 1;

  /* ---------------------------------------------------------------- build --- */

  GameScene.prototype.buildLevels = function () {
    var self = this;
    this.levelsOpen = false;
    var layer = this.add.container(0, 0).setDepth(66).setVisible(false);
    this.levelsLayer = layer;

    var dim = this.add.graphics();
    dim.fillStyle(COL.ink, 0.95);
    dim.fillRect(0, -1200, W, 3000);
    layer.add(dim);

    if (this.textures && this.textures.exists('bgMap')) {
      var img = this.add.image(W / 2, 330, 'bgMap');
      img.setScale(Math.max(W / 752, 660 / 1392));
      img.setAlpha(0.55);
      layer.add(img);
    }

    var panel = this.add.graphics();
    panel.fillStyle(0x040912, 0.9);
    panel.fillRoundedRect(10, 10, W - 20, 640, 20);
    panel.lineStyle(1.4, COL.cyan, 0.35);
    panel.strokeRoundedRect(10, 10, W - 20, 640, 20);
    layer.add(panel);

    this.mapTitle = this.add.text(W / 2, 26, 'GALAXY 1', {
      fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: '#ffd166'
    }).setOrigin(0.5);
    layer.add(this.mapTitle);

    this.mapLine = this.add.text(W / 2, 45, '', {
      fontFamily: MONO, fontSize: '10px', color: '#7ea6bd'
    }).setOrigin(0.5);
    layer.add(this.mapLine);

    this.levelsStarsText = this.add.text(20, 48, '', {
      fontFamily: MONO, fontSize: '10px', color: '#ffb800'
    }).setOrigin(0, 0.5);
    this.levelsCoinsText = this.add.text(W - 20, 48, '', {
      fontFamily: MONO, fontSize: '10px', color: '#e0b44d'
    }).setOrigin(1, 0.5);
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

    // tower name strip
    this.gRibbon = this.add.graphics();
    layer.add(this.gRibbon);
    this.towerName = this.add.text(W / 2, 101, '', {
      fontFamily: MONO, fontSize: '9px', fontStyle: 'bold', color: '#eafcff',
      letterSpacing: 0.6
    }).setOrigin(0.5);
    layer.add(this.towerName);

    // scrolling map content: tower picture, path, circles, boss, ship
    this.mapScroll = this.add.container(0, 0);
    layer.add(this.mapScroll);
    this.mapScrollY = 0;
    this.mapContentH = 0;
    this.mapScrollMin = 0;
    this.mapScrollMax = 0;
    this.mapNeedReset = true;

    this.gPath = this.add.graphics();
    this.gTower = this.add.graphics();
    this.gNodes = this.add.graphics();
    // the path sits behind the tower picture, so it wraps around it
    this.mapScroll.add([this.gPath, this.gTower, this.gNodes]);
    this.towerArt = null;
    this.towerUpdate = null;

    this.towerNodes = [];
    this.towerNums = [];
    for (var s = 0; s < 21; s++) {
      var num = this.add.text(0, 0, '', {
        fontFamily: MONO, fontSize: '15px', fontStyle: 'bold', color: '#eafcff'
      }).setOrigin(0.5);
      num.setVisible(false);
      this.mapScroll.add(num);
      this.towerNums.push(num);
    }

    this.bossLabel = this.add.text(W / 2, 0, '', {
      fontFamily: MONO, fontSize: '10px', fontStyle: 'bold', color: '#ff8aa6'
    }).setOrigin(0.5).setVisible(false);
    this.mapScroll.add(this.bossLabel);

    // fixed scroll hint arrows, outside the mask
    this.gScroll = this.add.graphics();
    layer.add(this.gScroll);

    this.mapHint = this.add.text(W / 2, 578, 'TAP A NODE TO LAUNCH', {
      fontFamily: MONO, fontSize: '11px', color: '#7ea6bd'
    }).setOrigin(0.5);
    layer.add(this.mapHint);

    this.levelsBack = this.addButton(layer, 'BACK', W / 2, 612, 160, 30, function () {
      self.closeLevels();
    }, { size: 12 });
    this.levelsBack.group = 'levels';
    this.setGroup('levels', false);

    // clip the scrolling content to the map window
    this.mapMaskG = this.make.graphics({ x: 0, y: 0, add: false });
    this.paintMapMask();
    this.mapMask = this.mapMaskG.createGeometryMask();
    this.mapScroll.setMask(this.mapMask);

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

  /**
   * Build the tower art once and keep its update callback for the frame loop.
   * A loaded sheet wins; the code-drawn tower stays as the fallback.
   */
  GameScene.prototype.setTowerArt = function (tower, lay, acc, soft, dim) {
    if (this.towerArt) {
      this.towerArt.destroy(true);
      this.towerArt = null;
      this.towerUpdate = null;
    }
    this.towerArtBox = null;
    var art = null;
    if (LDD.createTowerArt) art = LDD.createTowerArt(this, tower, acc, soft);
    if (!art) art = LDD.createTower(this, tower, lay, acc, soft);
    if (art.container && dim) art.container.setAlpha(dim);
    if (this.mapScroll) this.mapScroll.addAt(art.container, 1);
    else if (this.levelsLayer && this.gTower) {
      var at = this.levelsLayer.list.indexOf(this.gTower);
      this.levelsLayer.addAt(art.container, at < 0 ? this.levelsLayer.length : at);
    }
    this.towerArt = art.container;
    this.towerUpdate = art.update;
    this.towerArtBox = art.box || null;
  };

  /** Stretch the tower picture so it reaches from the first level to the boss. */
  GameScene.prototype.fitTowerArt = function (targetTop, targetBottom, sx) {
    if (!this.towerArt || !this.towerArtBox) return;
    var box = this.towerArtBox;
    var h = box.bottom - box.top;
    if (h <= 0) return;
    var sy = Math.max(0.5, (targetBottom - targetTop) / h);
    sx = sx || 1.2;
    this.towerArt.setScale(sx, sy);
    this.towerArt.setPosition(W / 2 - sx * (W / 2), targetBottom - sy * box.bottom);
  };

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
      g.fillStyle(now ? 0x2a2208 : 0x0a1420, 0.95);
      g.fillCircle(x, 67, 9);
      g.lineStyle(now ? 1.8 : 1.2, now ? acc : on ? COL.cyan : 0x2a4a5c,
        now || on ? 0.95 : 0.7);
      g.strokeCircle(x, 67, 9);
      if (!on) padlock(g, x, 67, 0x55707f, 0.46);
      var t = this.galNums[i - 1];
      t.setPosition(x, on ? 67 : 79).setColor(now ? '#ffd257' : on ? '#9fd8e8' : '#4c6d7d');
      t.setText(on ? String(i) : '');
      t.setVisible(on);
    }
  };

  /** Smooth Catmull-Rom sample between node i and i+1. */
  function curvePoints(nodes, i, out) {
    var p0 = nodes[i - 1] || nodes[i];
    var p1 = nodes[i];
    var p2 = nodes[i + 1];
    var p3 = nodes[i + 2] || p2;
    var steps = 12;
    for (var s = 0; s <= steps; s++) {
      var t = s / steps;
      var t2 = t * t;
      var t3 = t2 * t;
      out.push({
        x: 0.5 * ((2 * p1.x) + (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        y: 0.5 * ((2 * p1.y) + (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3)
      });
    }
  }

  GameScene.prototype.paintLevels = function () {
    if (!this.towerNums) return;
    var gsel = this.mapGalaxy;
    var th = LDD.galaxyTheme ? LDD.galaxyTheme(gsel) : null;
    var acc = th ? th.accent : COL.cyan;
    var soft = th ? th.soft : COL.ice;
    var accHex = hex(acc);
    var open = LDD.galaxyUnlocked(gsel);
    var def = LDD.galaxyDef(gsel);
    var tower = LDD.towerForGalaxy(gsel);
    var list = this.mapGalaxyList();
    var cx = W / 2;
    var count = list.length;

    var title = TITLE_EN[gsel - 1] || ('GALAXY ' + gsel + ' \u00B7 ' + def.name);
    this.mapTitle.setText(title);
    this.mapTitle.setColor(open ? accHex : '#55707f');
    this.mapLine.setText(open ? def.line : 'LOCKED \u00B7 FINISH GALAXY ' + (gsel - 1));
    this.mapLine.setColor(open ? '#9fc0d4' : '#5f8ba3');
    this.levelsStarsText.setText('STARS ' + LDD.levelTotalStars() + '/' + (LDD.LEVELS.length * 3));
    this.levelsCoinsText.setText('COINS ' + LDD.profile.coins);
    this.paintGalaxyDots();

    // header ribbon with the tower name
    this.gRibbon.clear();
    this.towerName.setText(tower.name).setColor(open ? accHex : '#45606f');
    var tw = Math.min(W - 60, Math.max(150, this.towerName.width + 30));
    this.gRibbon.fillStyle(open ? acc : 0x22323f, 0.14);
    this.gRibbon.fillRoundedRect(cx - tw / 2, 92, tw, 18, 4);
    this.gRibbon.lineStyle(1, open ? acc : 0x2b3f4c, 0.5);
    this.gRibbon.strokeRoundedRect(cx - tw / 2, 92, tw, 18, 4);
    this.gRibbon.fillStyle(open ? acc : 0x2b3f4c, 0.5);
    this.gRibbon.fillRect(cx - tw / 2 - 14, 100.5, 10, 1);
    this.gRibbon.fillRect(cx + tw / 2 + 4, 100.5, 10, 1);

    var gpath = this.gPath;
    var gt = this.gTower;
    var gn = this.gNodes;
    gpath.clear();
    gt.clear();
    gn.clear();

    for (var i = 0; i < this.towerNums.length; i++) this.towerNums[i].setVisible(false);
    this.towerNodes = [];
    this.bossLabel.setVisible(false);

    // ---- one zig-zag path from the base to the boss -------------------------
    // Bigger circles and a taller path: 20 levels never share one screen.
    var spacing = count > 12 ? 52 : 62;
    var bossY = 62;
    var topNodeY = 128;
    var baseY = topNodeY + (count - 1) * spacing;
    var contentH = baseY + 54;
    var lane = TOWER_LANE[gsel - 1] || TOWER_LANE[0];
    var targetTop = bossY + BOSS_R + 20;
    var targetBottom = baseY + 26;

    var nodes = [];
    for (i = 0; i < count; i++) {
      var side = i % 2 === 0 ? -1 : 1;
      var ny = Math.round(baseY - i * spacing);
      // start outside the picture at this height, then weave a little
      var amp = lane.amp[Math.min(i, lane.amp.length - 1)] || 110;
      var wob = Math.sin(i * 0.72 + gsel * 1.1) * 8;
      nodes.push({
        x: Math.round(LDD.clamp(cx + side * (amp + wob), 40, 350)),
        y: ny,
        r: NODE_R,
        n: list[i]
      });
    }

    // code-drawn fallback tower follows the same nodes
    var lay = {
      nodes: nodes.map(function (n, idx) { return { x: n.x, y: n.y, r: n.r, tier: idx }; }),
      boss: { x: cx, y: bossY, r: BOSS_R }
    };

    if (!open) {
      this.setTowerArt(tower, lay, 0x36505f, 0x54707f, 0.5);
      this.fitTowerArt(targetTop, targetBottom, lane.sx);
      padlock(gn, cx, 330, 0x55707f, 3.2);
      this.mapHint.setText('FINISH GALAXY ' + (gsel - 1));
      this.bossLabel.setVisible(false);
      this.gScroll.clear();
      this.mapContentH = contentH;
      this.mapScrollMin = Math.min(0, VIEW_H - contentH);
      this.mapScrollMax = 0;
      this.mapScrollY = this.mapScrollMin;
      this.mapScroll.y = VIEW_TOP + this.mapScrollY;
      return;
    }
    this.mapHint.setText('TAP A NODE TO LAUNCH');

    this.setTowerArt(tower, lay, acc, soft);
    this.fitTowerArt(targetTop, targetBottom, lane.sx);

    var unlocked = LDD.levelsGot().unlocked;

    // the glowing path: cyan when the next level is open, grey when locked.
    // it is drawn under the tower art, so it wraps behind the picture.
    for (i = 0; i < nodes.length - 1; i++) {
      var linkOpen = LDD.levelOpen(nodes[i + 1].n);
      var pts = [];
      curvePoints(nodes, i, pts);
      var col = linkOpen ? COL.cyan : 0x3b4a56;
      if (linkOpen) {
        gpath.lineStyle(6, COL.cyan, 0.12);
        for (var q = 1; q < pts.length; q++) gpath.lineBetween(pts[q - 1].x, pts[q - 1].y, pts[q].x, pts[q].y);
      }
      gpath.lineStyle(linkOpen ? 2.2 : 1.4, col, linkOpen ? 0.95 : 0.5);
      for (var k = 1; k < pts.length; k++) gpath.lineBetween(pts[k - 1].x, pts[k - 1].y, pts[k].x, pts[k].y);
    }

    // level circles
    for (i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      var lv = n.n;
      var isOpen = LDD.levelOpen(lv);
      var stars = LDD.levelStars(lv);
      var next = isOpen && lv === unlocked;
      var r = n.r;

      gn.fillStyle(0x061019, 0.96);
      gn.fillCircle(n.x, n.y, r);
      if (next) {
        gn.fillStyle(soft, 0.14);
        gn.fillCircle(n.x, n.y, r + 10);
        gn.lineStyle(1, soft, 0.5);
        gn.strokeCircle(n.x, n.y, r + 6);
      }
      if (!isOpen) {
        gn.lineStyle(1.4, 0x3b4a56, 0.95);
      } else if (stars > 0) {
        gn.lineStyle(2, COL.gold, 0.9);
      } else {
        gn.lineStyle(1.8, COL.cyan, 0.85);
      }
      gn.strokeCircle(n.x, n.y, r);
      if (next) {
        gn.lineStyle(2.4, COL.cyan, 0.95);
        gn.strokeCircle(n.x, n.y, r);
      }

      // the three small stars sit in a short arc under the number, inside the circle
      for (var s = 0; s < 3; s++) {
        var sx = n.x + (s - 1) * 6.4;
        var sy = n.y + 8.4 + (s === 1 ? 1.4 : 0);
        star(gn, sx, sy, 2.1, isOpen && s < stars, isOpen ? COL.gold : 0x3b4a56);
      }

      var tx = this.towerNums[i];
      tx.setText(lv < 10 ? '0' + lv : '' + lv)
        .setPosition(n.x, n.y - 3)
        .setFontSize(15)
        .setColor(isOpen ? (next ? '#bdfbff' : stars > 0 ? '#ffd166' : '#eafcff') : '#5f8ba3')
        .setVisible(true);

      this.towerNodes.push({ x: n.x, y: n.y, r: r, n: lv });
    }

    // boss: one big skull fixed at the top of the tower, no slanted red line
    gn.fillStyle(0x1a0508, 0.95);
    gn.fillCircle(cx, bossY, BOSS_R);
    gn.lineStyle(2, COL.laser, 0.9);
    gn.strokeCircle(cx, bossY, BOSS_R);
    gn.lineStyle(1, COL.laserSoft, 0.45);
    gn.strokeCircle(cx, bossY, BOSS_R + 7);
    skull(gn, cx, bossY - 2, 2.1, COL.laserSoft);

    var bossLv = list[list.length - 1];
    this.bossLabel.setText('L' + bossLv + ' \u00B7 BOSS')
      .setColor('#ff8aa6')
      .setPosition(cx, bossY + BOSS_R + 16)
      .setVisible(true);

    // scroll state: base first, then the thumb climbs to the boss
    this.mapContentH = contentH;
    this.mapScrollMin = Math.min(0, VIEW_H - contentH);
    this.mapScrollMax = 0;
    if (this.mapNeedReset || this.mapScrollY == null) {
      this.mapScrollY = contentH > VIEW_H ? this.mapScrollMin : (VIEW_H - contentH) / 2;
      this.mapNeedReset = false;
    }
    this.mapScrollY = LDD.clamp(this.mapScrollY, this.mapScrollMin, this.mapScrollMax);
    this.mapScroll.y = VIEW_TOP + this.mapScrollY;
    this.paintScrollHints();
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
    var x = W - 16;
    g.lineStyle(2, COL.cyan, a);
    g.lineBetween(x - 5, VIEW_TOP + 18, x, VIEW_TOP + 12);
    g.lineBetween(x + 5, VIEW_TOP + 18, x, VIEW_TOP + 12);
    g.lineStyle(2, COL.cyan, b);
    g.lineBetween(x - 5, VIEW_TOP + VIEW_H - 18, x, VIEW_TOP + VIEW_H - 12);
    g.lineBetween(x + 5, VIEW_TOP + VIEW_H - 18, x, VIEW_TOP + VIEW_H - 12);
  };

  GameScene.prototype.scrollMap = function (dy) {
    if (!this.mapScroll || !this.mapScrollMin) return;
    this.mapScrollY = LDD.clamp(this.mapScrollY + dy, this.mapScrollMin, this.mapScrollMax);
    this.mapScroll.y = VIEW_TOP + this.mapScrollY;
    this.paintScrollHints();
  };

  /* ---------------------------------------------------------------- input --- */

  GameScene.prototype.openLevels = function () {
    if (this.settingsOpen) this.closeSettings();
    this.showMenu();
    this.mapGalaxy = LDD.currentGalaxy();
    this.mapNeedReset = true;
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
      if (Math.hypot(p.x - x, py - 67) <= 14) return i;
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
      LDD.audio.ui();
      this.mapGalaxy = dot;
      this.mapNeedReset = true;
      this.paintLevels();
      return;
    }
    // only nodes inside the scroll window can be tapped
    if (py >= VIEW_TOP - 8 && py <= VIEW_TOP + VIEW_H + 8 && this.towerNodes) {
      var my = py - VIEW_TOP - this.mapScrollY;
      for (var i = 0; i < this.towerNodes.length; i++) {
        var c = this.towerNodes[i];
        if (Math.hypot(p.x - c.x, my - c.y) <= c.r + 10) {
          if (!LDD.levelOpen(c.n)) {
            LDD.audio.close();
            this.showPopup(W / 2, 470 + this.uiOff, 'CLEAR LEVEL ' + (c.n - 1) + ' FIRST', COL.laser);
            return;
          }
          this.startLevel(c.n);
          return;
        }
      }
    }
    this.clickButtons(p, this.uiOff);
  };

  /* vertical drag scrolls, horizontal swipe changes the galaxy, tap launches */
  GameScene.prototype.mapPress = function (p) {
    this._mapPress = { x: p.x, y: p.y, ly: p.y, axis: '', moved: false };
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
      this.scrollMap(p.y - m.ly);
      m.ly = p.y;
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
          this.paintLevels();
          LDD.audio.ui();
        }
      }
      return;
    }
    if (m.axis === 'y') return;
    this.clickLevel(p);
  };

  /* -------------------------------------------------------------- wrappers --- */

  var baseShowMenu = GameScene.prototype.showMenu;
  GameScene.prototype.showMenu = function () {
    this.levelsOpen = false;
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
    if (this.levelsOpen && this.towerUpdate) this.towerUpdate(time);
  };
})(window.LDD);
