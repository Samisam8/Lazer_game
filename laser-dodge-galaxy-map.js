/* ============================================================================
 *  LASER DODGE & DASH — galaxy tower maps
 *  One galaxy at a time. Each galaxy draws a different tower shape from
 *  laser-dodge-towers.js: the levels climb the tower from the bottom node to
 *  the boss at the top. Locked galaxies show only a padlock.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var FONT = LDD.FONT;
  var MONO = LDD.MONO;
  var GameScene = LDD.GameScene;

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
    else { g.lineStyle(1, 0x6b5a2a, 0.9); g.strokePath(); }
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

  function ship(g, x, y, color) {
    g.fillStyle(color, 0.4);
    g.fillTriangle(x - 2.2, y + 5, x + 2.2, y + 5, x, y + 12);
    g.fillStyle(0xeafcff, 0.95);
    g.lineStyle(1.2, color, 0.95);
    g.beginPath();
    g.moveTo(x, y - 8);
    g.lineTo(x + 6.5, y + 5);
    g.lineTo(x, y + 2.4);
    g.lineTo(x - 6.5, y + 5);
    g.closePath();
    g.fillPath();
    g.strokePath();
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
      fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#ffd166'
    }).setOrigin(0.5);
    layer.add(this.mapTitle);

    this.mapLine = this.add.text(W / 2, 44, '', {
      fontFamily: MONO, fontSize: '7px', color: '#7ea6bd'
    }).setOrigin(0.5);
    layer.add(this.mapLine);

    this.levelsStarsText = this.add.text(20, 44, '', {
      fontFamily: MONO, fontSize: '9px', color: '#ffb800'
    }).setOrigin(0, 0.5);
    this.levelsCoinsText = this.add.text(W - 20, 44, '', {
      fontFamily: MONO, fontSize: '9px', color: '#e0b44d'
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
      fontFamily: MONO, fontSize: '7.6px', fontStyle: 'bold', color: '#eafcff',
      letterSpacing: 1
    }).setOrigin(0.5);
    layer.add(this.towerName);

    // tower art and level nodes
    this.gTower = this.add.graphics();
    this.gNodes = this.add.graphics();
    layer.add([this.gTower, this.gNodes]);
    this.towerArt = null;
    this.towerUpdate = null;

    this.towerNodes = [];
    this.towerNums = [];
    for (var s = 0; s < 21; s++) {
      var num = this.add.text(0, 0, '', {
        fontFamily: MONO, fontSize: '12px', fontStyle: 'bold', color: '#eafcff'
      }).setOrigin(0.5);
      num.setVisible(false);
      layer.add(num);
      this.towerNums.push(num);
    }

    this.bossLabel = this.add.text(W / 2 + 34, 144, '', {
      fontFamily: MONO, fontSize: '9px', fontStyle: 'bold', color: '#ff8aa6'
    }).setOrigin(0, 0.5).setVisible(false);
    layer.add(this.bossLabel);

    this.mapHint = this.add.text(W / 2, 578, 'TAP A NODE TO LAUNCH', {
      fontFamily: MONO, fontSize: '7px', color: '#4c6d7d'
    }).setOrigin(0.5);
    layer.add(this.mapHint);

    this.levelsBack = this.addButton(layer, 'BACK', W / 2, 612, 160, 30, function () {
      self.closeLevels();
    }, { size: 12 });
    this.levelsBack.group = 'levels';
    this.setGroup('levels', false);

    this.buildIntro();
    this.buildLevelResult();
    this.paintLevels();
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
    if (this.levelsLayer && this.gTower) {
      var at = this.levelsLayer.list.indexOf(this.gTower);
      this.levelsLayer.addAt(art.container, at < 0 ? this.levelsLayer.length : at);
    }
    this.towerArt = art.container;
    this.towerUpdate = art.update;
    this.towerArtBox = art.box || null;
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
      g.fillCircle(x, 64, 9);
      g.lineStyle(now ? 1.8 : 1.2, now ? acc : on ? COL.cyan : 0x2a4a5c,
        now || on ? 0.95 : 0.7);
      g.strokeCircle(x, 64, 9);
      if (!on) padlock(g, x, 64, 0x55707f, 0.46);
      var t = this.galNums[i - 1];
      t.setPosition(x, on ? 64 : 76).setColor(now ? '#ffd257' : on ? '#9fd8e8' : '#4c6d7d');
      t.setText(on ? String(i) : '');
      t.setVisible(on);
    }
  };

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

    this.mapTitle.setText((open ? '' : '\uD83D\uDD12 ') + 'GALAXY ' + gsel + ' \u00B7 ' + def.name);
    this.mapTitle.setColor(open ? accHex : '#55707f');
    this.mapLine.setText(open ? def.line : 'LOCKED  \u00B7  FINISH GALAXY ' + (gsel - 1));
    this.mapLine.setColor(open ? '#7ea6bd' : '#5f8ba3');
    this.levelsStarsText.setText('STARS ' + LDD.levelTotalStars() + '/' + (LDD.LEVELS.length * 3));
    this.levelsCoinsText.setText('COINS ' + LDD.profile.coins);
    this.paintGalaxyDots();

    // header ribbon with the tower name
    this.gRibbon.clear();
    this.towerName.setText(tower.name).setColor(open ? accHex : '#45606f');
    var tw = Math.max(150, this.towerName.width + 30);
    this.gRibbon.fillStyle(open ? acc : 0x22323f, 0.14);
    this.gRibbon.fillRoundedRect(W / 2 - tw / 2, 92, tw, 18, 4);
    this.gRibbon.lineStyle(1, open ? acc : 0x2b3f4c, 0.5);
    this.gRibbon.strokeRoundedRect(W / 2 - tw / 2, 92, tw, 18, 4);
    this.gRibbon.fillStyle(open ? acc : 0x2b3f4c, 0.5);
    this.gRibbon.fillRect(W / 2 - tw / 2 - 14, 100.5, 10, 1);
    this.gRibbon.fillRect(W / 2 + tw / 2 + 4, 100.5, 10, 1);

    var lay = LDD.towerLayout(tower, list.length);
    var gt = this.gTower;
    var gn = this.gNodes;
    gt.clear();
    gn.clear();

    for (var i = 0; i < this.towerNums.length; i++) this.towerNums[i].setVisible(false);
    this.towerNodes = [];
    this.bossLabel.setVisible(false);

    if (!open) {
      this.setTowerArt(tower, lay, 0x36505f, 0x54707f, 0.5);
      padlock(gn, W / 2, 370, 0x55707f, 3.2);
      this.mapHint.setText('FINISH GALAXY ' + (gsel - 1));
      return;
    }
    this.mapHint.setText('TAP A NODE TO LAUNCH');

    this.setTowerArt(tower, lay, acc, soft);

    var nodes = lay.nodes;
    var self = this;

    // keep the platforms around the picture, never on top of it
    if (this.towerArtBox) {
      var box = this.towerArtBox;
      var bandTop = box.top + 16;
      var bandBottom = box.bottom - 30;
      var maxTier = 0;
      for (i = 0; i < nodes.length; i++) maxTier = Math.max(maxTier, nodes[i].tier || 0);
      for (i = 0; i < nodes.length; i++) {
        var n2 = nodes[i];
        var tier = n2.tier || 0;
        var t = maxTier > 0 ? tier / maxTier : 0;
        n2.y = Math.round(bandBottom - t * (bandBottom - bandTop));
        // one platform left and one right on each tier, clear of the picture
        var side = (i % 2 === 0) ? -1 : 1;
        var reach = box.half + 16;
        n2.x = Math.round(Math.max(40, Math.min(W - 40, W / 2 + side * reach)));
      }
    }
    var unlocked = LDD.levelsGot().unlocked;

    // links between levels, then the last level to the boss
    for (i = 0; i < nodes.length - 1; i++) {
      var a = nodes[i];
      var b = nodes[i + 1];
      var linkOpen = LDD.levelOpen(list[i + 1]);
      gn.lineStyle(linkOpen ? 2 : 1.2, linkOpen ? acc : 0x22323f, linkOpen ? 0.45 : 0.3);
      gn.lineBetween(a.x, a.y, b.x, b.y);
    }
    var lastN = nodes[nodes.length - 1];
    gn.lineStyle(2, COL.laser, 0.5);
    gn.lineBetween(lastN.x, lastN.y - lastN.r, lay.boss.x, lay.boss.y + lay.boss.r);

    // level nodes
    for (i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      var lv = list[i];
      var isOpen = LDD.levelOpen(lv);
      var stars = LDD.levelStars(lv);
      var next = isOpen && lv === unlocked;
      var r = n.r;

      gn.fillStyle(0x061019, 0.95);
      gn.fillCircle(n.x, n.y, r);
      if (next) {
        gn.fillStyle(soft, 0.12);
        gn.fillCircle(n.x, n.y, r + 10);
        gn.lineStyle(1, soft, 0.5);
        gn.strokeCircle(n.x, n.y, r + 6);
      }
      if (!isOpen) {
        gn.lineStyle(1, 0x2b3f4c, 0.95);
      } else if (stars > 0) {
        gn.lineStyle(1.8, COL.gold, 0.9);
      } else {
        gn.lineStyle(1.6, acc, 0.85);
      }
      gn.strokeCircle(n.x, n.y, r);
      if (next) {
        gn.lineStyle(2.4, COL.cyan, 0.95);
        gn.strokeCircle(n.x, n.y, r);
      }
      if (isOpen) {
        for (var s = 0; s < 3; s++) {
          star(gn, n.x - 7 + s * 7, n.y + r + 7, 2.6, s < stars, COL.gold);
        }
      } else {
        padlock(gn, n.x, n.y, 0x5f8ba3, r > 12 ? 1 : 0.8);
      }

      var tx = this.towerNums[i];
      tx.setText(lv < 10 ? '0' + lv : '' + lv)
        .setPosition(n.x, isOpen ? n.y : n.y + r + 7)
        .setFontSize(r > 12 ? 12 : 8)
        .setColor(isOpen ? (next ? '#bdfbff' : stars > 0 ? '#ffd166' : '#eafcff') : '#5f8ba3')
        .setVisible(true);

      // the player ship hovers over the level that comes next
      if (next && tower.style === 'stepped') {
        var sy = n.y - r - 18;
        if (sy < lay.boss.y + lay.boss.r + 8) {
          ship(gn, n.x + (n.x < W / 2 ? 36 : -36), n.y, soft);
        } else {
          ship(gn, n.x, sy, soft);
        }
      }

      this.towerNodes.push({ x: n.x, y: n.y, r: r, n: lv });
    }

    // boss node
    var bs = lay.boss;
    gn.fillStyle(0x1a0508, 0.95);
    gn.fillCircle(bs.x, bs.y, bs.r);
    gn.lineStyle(2, COL.laser, 0.9);
    gn.strokeCircle(bs.x, bs.y, bs.r);
    gn.lineStyle(1, COL.laserSoft, 0.45);
    gn.strokeCircle(bs.x, bs.y, bs.r + 6);
    skull(gn, bs.x, bs.y, 1.1, COL.laserSoft);

    var bossLv = list[list.length - 1];
    this.bossLabel.setText('L' + bossLv + ' \u00B7 BOSS')
      .setColor('#ff8aa6')
      .setVisible(true);
  };

  /* ---------------------------------------------------------------- input --- */

  GameScene.prototype.openLevels = function () {
    if (this.settingsOpen) this.closeSettings();
    this.showMenu();
    this.mapGalaxy = LDD.currentGalaxy();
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
      if (Math.hypot(p.x - x, py - 64) <= 14) return i;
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
      this.paintLevels();
      return;
    }
    if (this.towerNodes) {
      for (var i = 0; i < this.towerNodes.length; i++) {
        var c = this.towerNodes[i];
        if (Math.hypot(p.x - c.x, py - c.y) <= c.r + 9) {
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
  };

  var baseUpdateMap = GameScene.prototype.update;
  GameScene.prototype.update = function (time, delta) {
    baseUpdateMap.call(this, time, delta);
    if (this.levelsOpen && this.towerUpdate) this.towerUpdate(time);
  };
})(window.LDD);
