/* ============================================================================
 *  LASER DODGE & DASH — galaxy map
 *  One galaxy at a time: header, ten galaxy dots, then the 10 or 20 level
 *  nodes of that galaxy in the existing node style. Locked galaxies show a
 *  padlock and cannot open until the previous galaxy is finished.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var FONT = LDD.FONT;
  var MONO = LDD.MONO;
  var GameScene = LDD.GameScene;

  var CW = 114;
  var CH = 56;
  var COL_X = [16, 138, 260];
  var ROW0 = 92;
  var STEP = 62;
  var MAX_ROWS = 7;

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
    else { g.lineStyle(1.1, 0x6b5a2a, 0.9); g.strokePath(); }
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

    this.mapTitle = this.add.text(W / 2, 28, 'GALAXY 1', {
      fontFamily: FONT, fontSize: '15px', fontStyle: 'bold', color: '#ffd166',
      shadow: { offsetX: 0, offsetY: 0, color: '#ffb800', blur: 12, fill: true }
    }).setOrigin(0.5);
    layer.add(this.mapTitle);

    this.mapLine = this.add.text(W / 2, 45, '', {
      fontFamily: MONO, fontSize: '7px', color: '#7ea6bd'
    }).setOrigin(0.5);
    layer.add(this.mapLine);

    this.levelsStarsText = this.add.text(20, 45, '', {
      fontFamily: MONO, fontSize: '9px', color: '#ffb800'
    }).setOrigin(0, 0.5);
    this.levelsCoinsText = this.add.text(W - 20, 45, '', {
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

    // level node slots (max 20, 21 slots)
    this.galCards = [];
    for (var s = 0; s < 21; s++) {
      var g = this.add.graphics();
      var num = this.add.text(0, 0, '', {
        fontFamily: MONO, fontSize: '11px', fontStyle: 'bold', color: '#eafcff'
      });
      var name = this.add.text(0, 0, '', {
        fontFamily: MONO, fontSize: '6.4px', color: '#9fc0d4'
      });
      var obj = this.add.text(0, 0, '', {
        fontFamily: MONO, fontSize: '7px', color: '#bdfbff'
      });
      var twist = this.add.text(0, 0, '', {
        fontFamily: MONO, fontSize: '5.8px', color: '#c4a7f0'
      });
      var best = this.add.text(0, 0, '', {
        fontFamily: MONO, fontSize: '6px', color: '#5f8ba3'
      });
      var starG = this.add.graphics();
      layer.add([g, num, name, obj, twist, best, starG]);
      this.galCards.push({ g: g, num: num, name: name, obj: obj, twist: twist,
        best: best, starG: starG, x0: 0, y0: 0, n: 0 });
    }

    this.levelsBack = this.addButton(layer, 'BACK', W / 2, 606, 160, 30, function () {
      self.closeLevels();
    }, { size: 12 });
    this.levelsBack.group = 'levels';
    this.setGroup('levels', false);

    this.buildIntro();
    this.buildLevelResult();
    this.paintLevels();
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
    if (!this.galCards) return;
    var gsel = this.mapGalaxy;
    var th = LDD.galaxyTheme ? LDD.galaxyTheme(gsel) : null;
    var acc = th ? th.accent : COL.cyan;
    var def = LDD.galaxyDef(gsel);
    var open = LDD.galaxyUnlocked(gsel);
    var th2 = LDD.galaxyTheme ? LDD.galaxyTheme(gsel) : null;
    var accentHex = th2 ? '#' + th2.accent.toString(16).padStart(6, '0') : '#ffd166';
    this.mapTitle.setText((open ? '' : '\uD83D\uDD12 ') + 'GALAXY ' + gsel + ' \u00B7 ' + def.name);
    this.mapTitle.setColor(open ? accentHex : '#55707f');
    this.mapLine.setText(open ? def.line : 'LOCKED  \u00B7  FINISH GALAXY ' + (gsel - 1));
    this.mapLine.setColor(open ? '#7ea6bd' : '#5f8ba3');
    this.levelsStarsText.setText('STARS ' + LDD.levelTotalStars() + '/' + (LDD.LEVELS.length * 3));
    this.levelsCoinsText.setText('COINS ' + LDD.profile.coins);
    this.paintGalaxyDots();

    var list = this.mapGalaxyList();
    var rows = Math.ceil(list.length / 3);
    var top = ROW0 + Math.max(0, (MAX_ROWS - rows)) * (STEP / 2);

    for (var i = 0; i < this.galCards.length; i++) {
      var c = this.galCards[i];
      var n = list[i];
      if (!n || !open) {
        c.g.clear();
        c.num.setText('').setVisible(false);
        c.name.setText('').setVisible(false);
        c.obj.setText('').setVisible(false);
        c.twist.setText('').setVisible(false);
        c.best.setText('').setVisible(false);
        c.starG.clear();
        c.starG.setVisible(false);
        c.n = 0;
        continue;
      }
      var d = LDD.levelDef(n);
      var isOpen = LDD.levelOpen(n);
      var stars = LDD.levelStars(n);
      var best = LDD.levelBest(n);
      var next = isOpen && n === LDD.levelsGot().unlocked;
      var x0 = COL_X[i % 3];
      var y0 = top + Math.floor(i / 3) * STEP;
      c.n = n;
      c.x0 = x0;
      c.y0 = y0;
      c.num.setText(n < 10 ? '0' + n : '' + n).setPosition(x0 + 8, y0 + 5)
        .setVisible(true).setColor(isOpen ? (stars > 0 ? '#ffd166' : '#eafcff') : '#4c6d7d');
      c.name.setText(d.name).setPosition(x0 + 27, y0 + 7).setVisible(true)
        .setColor(isOpen ? '#9fc0d4' : '#3d5b6a');
      c.obj.setText(LDD.levelObjective(d)).setPosition(x0 + 8, y0 + 20).setVisible(true)
        .setColor(isOpen ? '#bdfbff' : '#33505e');
      c.twist.setText(d.twist).setPosition(x0 + 8, y0 + 31).setVisible(true)
        .setColor(isOpen ? '#c4a7f0' : '#33505e');

      var g = c.g;
      g.clear();
      g.fillStyle(isOpen ? 0x0b1622 : 0x050d15, isOpen ? 0.9 : 0.82);
      g.fillRoundedRect(x0, y0, CW, CH, 9);
      if (!isOpen) g.lineStyle(1, 0x22323f, 0.9);
      else if (stars > 0) g.lineStyle(1.5, COL.gold, 0.85);
      else g.lineStyle(1.4, acc, 0.8);
      g.strokeRoundedRect(x0, y0, CW, CH, 9);
      if (next) {
        g.lineStyle(1, COL.cyan, 0.35);
        g.strokeRoundedRect(x0 - 3, y0 - 3, CW + 6, CH + 6, 11);
        g.fillStyle(COL.cyan, 0.9);
        g.fillRect(x0 + 4, y0 - 2, 22, 2);
      }

      if (!isOpen) {
        c.best.setText('LOCKED').setPosition(x0 + 8, y0 + 42).setVisible(true).setColor('#5f8ba3');
        padlock(g, x0 + CW - 18, y0 + 40, 0x5f8ba3);
      } else if (best) {
        c.best.setText('BEST ' + LDD.campaignTimeText(best.t)).setPosition(x0 + 8, y0 + 42)
          .setVisible(true).setColor('#9dff6b');
      } else {
        c.best.setText(next ? 'PLAY' : 'READY').setPosition(x0 + 8, y0 + 42)
          .setVisible(true).setColor('#bdfbff');
      }

      c.starG.setVisible(true);
      c.starG.clear();
      for (var s = 0; s < 3; s++) {
        star(c.starG, x0 + CW - 22 + s * 7, y0 + 46, 3, s < stars, COL.gold);
      }
    }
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
      LDD.audio.ui();
      this.mapGalaxy = dot;
      this.paintLevels();
      return;
    }
    for (var i = 0; i < this.galCards.length; i++) {
      var c = this.galCards[i];
      if (!c.n) continue;
      if (p.x >= c.x0 && p.x <= c.x0 + CW && py >= c.y0 && py <= c.y0 + CH) {
        if (!LDD.levelOpen(c.n)) {
          LDD.audio.close();
          this.showPopup(W / 2, 470 + this.uiOff, 'CLEAR LEVEL ' + (c.n - 1) + ' FIRST', COL.laser);
          return;
        }
        this.startLevel(c.n);
        return;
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
})(window.LDD);