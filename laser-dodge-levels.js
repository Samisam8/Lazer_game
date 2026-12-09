/* ============================================================================
 *  LASER DODGE & DASH — level map, intro card and level result
 *  A 3-per-column star map of 16 nodes, the two-second briefing and the
 *  clear/fail screen with NEXT LEVEL, REPLAY and MAP.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var FONT = LDD.FONT;
  var MONO = LDD.MONO;
  var GameScene = LDD.GameScene;

  LDD.loadLevels();

  var CARD_W = 114;
  var CARD_H = 76;
  var COL_X = [16, 138, 260];
  var ROW_Y = [92, 180, 268, 356, 444, 532];

  function star(g, cx, cy, r, filled, color) {
    g.beginPath();
    for (var i = 0; i < 10; i++) {
      var ang = -Math.PI / 2 + (Math.PI * i) / 5;
      var rr = i % 2 === 0 ? r : r * 0.45;
      var x = cx + Math.cos(ang) * rr;
      var y = cy + Math.sin(ang) * rr;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.closePath();
    if (filled) {
      g.fillStyle(color, 1);
      g.fillPath();
    } else {
      g.lineStyle(1.2, 0x2a5367, 0.9);
      g.strokePath();
    }
  }

  function padlock(g, cx, cy, color) {
    g.lineStyle(2, color, 0.95);
    g.beginPath();
    g.arc(cx, cy - 4, 5.5, Math.PI, 0);
    g.strokePath();
    g.fillStyle(color, 0.95);
    g.fillRoundedRect(cx - 8, cy - 4, 16, 12, 3);
  }

  /* ------------------------------------------------------------------ map --- */

  GameScene.prototype.buildLevels = function () {
    var self = this;
    this.levelsOpen = false;
    var layer = this.add.container(0, 0).setDepth(66).setVisible(false);

    var dim = this.add.graphics();
    dim.fillStyle(COL.ink, 0.97);
    dim.fillRect(0, -1200, W, 3000);
    layer.add(dim);

    var panel = this.add.graphics();
    panel.fillStyle(COL.panel, 0.98);
    panel.fillRoundedRect(16, 16, W - 32, 628, 20);
    panel.lineStyle(2, COL.cyan, 0.4);
    panel.strokeRoundedRect(16, 16, W - 32, 628, 20);
    layer.add(panel);

    var title = this.add.text(W / 2, 40, 'LEVELS', {
      fontFamily: FONT, fontSize: '24px', fontStyle: 'bold', color: '#eafcff',
      shadow: { offsetX: 0, offsetY: 0, color: '#2ff3ff', blur: 16, fill: true }
    }).setOrigin(0.5);

    var starsTotal = this.add.text(W / 2, 64, 'STARS 0/48', {
      fontFamily: MONO, fontSize: '11px', color: '#e0b44d'
    }).setOrigin(0.5);

    var coins = this.add.text(W - 34, 64, 'COINS 0', {
      fontFamily: MONO, fontSize: '10px', color: '#e0b44d'
    }).setOrigin(1, 0.5);

    layer.add([title, starsTotal, coins]);
    this.levelsStarsText = starsTotal;
    this.levelsCoinsText = coins;

    this.levelCards = [];
    for (var n = 1; n <= LDD.LEVELS.length; n++) {
      var d = LDD.LEVELS[n - 1];
      var cx = COL_X[(n - 1) % 3];
      var cy = ROW_Y[Math.floor((n - 1) / 3)];

      var g = this.add.graphics();
      var num = this.add.text(cx + 10, cy + 8, (n < 10 ? '0' : '') + n, {
        fontFamily: MONO, fontSize: '14px', fontStyle: 'bold', color: '#eafcff'
      });
      var name = this.add.text(cx + 10, cy + 27, d.name, {
        fontFamily: MONO, fontSize: '8px', color: '#9fc0d4'
      });
      var obj = this.add.text(cx + 10, cy + 41, LDD.levelObjective(d), {
        fontFamily: MONO, fontSize: '8px', color: '#7ea6bd'
      });
      var best = this.add.text(cx + 10, cy + 58, 'LOCKED', {
        fontFamily: MONO, fontSize: '7.5px', color: '#5f8ba3'
      });
      var starG = this.add.graphics();

      layer.add([g, num, name, obj, best, starG]);
      this.levelCards.push({
        n: n, def: d, x0: cx, y0: cy, w: CARD_W, h: CARD_H,
        g: g, num: num, name: name, obj: obj, best: best, starG: starG
      });
    }

    this.levelsBack = this.addButton(layer, 'BACK', W / 2, 626, 160, 34, function () {
      self.closeLevels();
    }, { size: 13 });
    this.levelsBack.group = 'levels';
    this.setGroup('levels', false);

    this.levelsLayer = layer;

    this.buildIntro();
    this.buildLevelResult();
    this.paintLevels();
  };

  GameScene.prototype.paintLevels = function () {
    if (!this.levelCards) return;
    this.levelsStarsText.setText('STARS ' + LDD.levelTotalStars() + '/' + (LDD.LEVELS.length * 3));
    this.levelsCoinsText.setText('COINS ' + LDD.profile.coins);

    for (var i = 0; i < this.levelCards.length; i++) {
      var c = this.levelCards[i];
      var open = LDD.levelOpen(c.n);
      var stars = LDD.levelStars(c.n);
      var best = LDD.levelBest(c.n);
      var g = c.g;

      g.clear();
      g.fillStyle(open ? 0x081a28 : 0x050d15, open ? 0.95 : 0.9);
      g.fillRoundedRect(c.x0, c.y0, c.w, c.h, 11);
      g.lineStyle(open ? 1.6 : 1, open ? 0x2f8fa8 : 0x173340, open ? 0.95 : 0.8);
      g.strokeRoundedRect(c.x0, c.y0, c.w, c.h, 11);
      if (stars > 0) {
        g.lineStyle(2, COL.gold, 0.8);
        g.strokeRoundedRect(c.x0 - 1, c.y0 - 1, c.w + 2, c.h + 2, 12);
      }

      c.num.setText((c.n < 10 ? '0' : '') + c.n)
        .setColor(open ? '#eafcff' : '#4c6d7d');
      c.name.setText(c.def.name).setColor(open ? '#9fc0d4' : '#3d5b6a');
      c.obj.setText(LDD.levelObjective(c.def)).setColor(open ? '#7ea6bd' : '#33505e');

      if (!open) {
        c.best.setText('LOCKED').setColor('#5f8ba3');
        padlock(g, c.x0 + c.w - 22, c.y0 + 48, 0x5f8ba3);
      } else if (best) {
        c.best.setText('BEST ' + LDD.campaignTimeText(best.t)).setColor('#9dff6b');
      } else {
        c.best.setText('READY').setColor('#bdfbff');
      }

      c.starG.clear();
      for (var s = 0; s < 3; s++) {
        star(c.starG, c.x0 + 18 + s * 14, c.y0 + 68, 5.2, s < stars, COL.gold);
      }
    }
  };

  GameScene.prototype.openLevels = function () {
    this.showMenu();
    this.levelsOpen = true;
    this.menuLayer.setVisible(false);
    this.setButtons(false);
    this.setGroup('levels', true);
    this.paintLevels();
    this.levelsLayer.setVisible(true);
  };

  GameScene.prototype.closeLevels = function () {
    this.levelsOpen = false;
    this.setGroup('levels', false);
    this.levelsLayer.setVisible(false);
    this.showMenu();
  };

  GameScene.prototype.clickLevel = function (p) {
    var py = p.y - this.uiOff;
    for (var i = 0; i < this.levelCards.length; i++) {
      var c = this.levelCards[i];
      if (p.x >= c.x0 && p.x <= c.x0 + c.w && py >= c.y0 && py <= c.y0 + c.h) {
        if (!LDD.levelOpen(c.n)) {
          LDD.audio.close();
          this.showPopup(W / 2, 420 + this.uiOff, 'CLEAR LEVEL ' + (c.n - 1) + ' FIRST', COL.laser);
          return;
        }
        this.startLevel(c.n);
        return;
      }
    }
    this.clickButtons(p, this.uiOff);
  };

  /* ---------------------------------------------------------------- intro --- */

  GameScene.prototype.buildIntro = function () {
    var layer = this.add.container(0, 0).setDepth(68).setVisible(false);
    var dim = this.add.graphics();
    dim.fillStyle(0x02030a, 0.82);
    dim.fillRect(0, -1200, W, 3000);

    var head = this.add.text(W / 2, 0, 'LEVEL 1', {
      fontFamily: FONT, fontSize: '38px', fontStyle: 'bold', color: '#eafcff',
      shadow: { offsetX: 0, offsetY: 0, color: '#2ff3ff', blur: 22, fill: true }
    }).setOrigin(0.5);

    var name = this.add.text(W / 2, 0, 'FIRST FLIGHT', {
      fontFamily: FONT, fontSize: '21px', fontStyle: 'bold', color: LDD.hex(COL.magenta)
    }).setOrigin(0.5);

    var obj = this.add.text(W / 2, 0, '', {
      fontFamily: MONO, fontSize: '12px', color: '#bdfbff', align: 'center'
    }).setOrigin(0.5);

    var ready = this.add.text(W / 2, 0, 'GET READY', {
      fontFamily: MONO, fontSize: '11px', color: '#7ea6bd'
    }).setOrigin(0.5);

    layer.add([dim, head, name, obj, ready]);
    this.introLayer = layer;
    this.introHead = head;
    this.introName = name;
    this.introObj = obj;
    this.introReady = ready;
  };

  GameScene.prototype.showIntro = function () {
    var d = this.levelDef;
    if (!d || !this.introLayer) return;
    this.introHead.setText('LEVEL ' + d.n);
    this.introName.setText(d.name);
    this.introObj.setText(
      'KILL ' + d.kills + '  \u00B7  SURVIVE ' + d.time + 's  \u00B7  ' +
      d.lives + (d.lives === 1 ? ' LIFE' : ' LIVES')
    );
    this.introHead.setPosition(W / 2, this.H * 0.33);
    this.introName.setPosition(W / 2, this.H * 0.33 + 34);
    this.introObj.setPosition(W / 2, this.H * 0.33 + 66);
    this.introReady.setPosition(W / 2, this.H * 0.33 + 96);
    this.introLayer.setVisible(true).setAlpha(1);
    this.tweens.killTweensOf(this.introLayer);
    var scene = this;
    this.tweens.add({
      targets: this.introLayer, alpha: 0, delay: 1500, duration: 450,
      onComplete: function () {
        scene.introLayer.setVisible(false);
        if (scene.introT > 0) scene.introT = Math.min(scene.introT, 0.001);
      }
    });
  };

  GameScene.prototype.hideIntro = function () {
    if (this.introLayer) this.introLayer.setVisible(false);
  };

  GameScene.prototype.startLevel = function (n) {
    var d = LDD.levelDef(n);
    if (!d) return;
    this.levelsOpen = false;
    this.setGroup('levels', false);
    this.setGroup('result', false);
    if (this.levelsLayer) this.levelsLayer.setVisible(false);
    if (this.resultLayer) this.resultLayer.setVisible(false).setAlpha(0);
    this.startGame(false, n);
    this.showIntro();
  };

  /* --------------------------------------------------------------- result --- */

  GameScene.prototype.buildLevelResult = function () {
    var self = this;
    var layer = this.add.container(0, 0).setDepth(72).setVisible(false).setAlpha(0);

    var dim = this.add.graphics();
    dim.fillStyle(COL.ink, 0.9);
    dim.fillRect(0, -1200, W, 3000);

    var panel = this.add.graphics();
    panel.fillStyle(COL.panel, 0.99);
    panel.fillRoundedRect(18, 34, W - 36, 592, 18);
    panel.lineStyle(2, COL.cyan, 0.55);
    panel.strokeRoundedRect(18, 34, W - 36, 592, 18);

    var head = this.add.text(W / 2, 70, 'LEVEL CLEAR', {
      fontFamily: FONT, fontSize: '32px', fontStyle: 'bold', color: '#bdfbff',
      shadow: { offsetX: 0, offsetY: 0, color: '#2ff3ff', blur: 20, fill: true }
    }).setOrigin(0.5);

    var sub = this.add.text(W / 2, 104, 'LEVEL 1', {
      fontFamily: MONO, fontSize: '10px', color: '#7ea6bd'
    }).setOrigin(0.5);

    var reason = this.add.text(W / 2, 134, '', {
      fontFamily: MONO, fontSize: '13px', fontStyle: 'bold', color: '#eafcff',
      align: 'center'
    }).setOrigin(0.5);

    var starG = this.add.graphics();

    var reward = this.add.text(W / 2, 204, '', {
      fontFamily: MONO, fontSize: '15px', fontStyle: 'bold', color: '#e0b44d'
    }).setOrigin(0.5);

    var bonus = this.add.text(W / 2, 226, '', {
      fontFamily: MONO, fontSize: '10px', color: '#9dff6b'
    }).setOrigin(0.5);

    var stats = this.add.text(W / 2, 258, '', {
      fontFamily: MONO, fontSize: '11px', color: '#9fc0d4', align: 'center', lineSpacing: 5
    }).setOrigin(0.5, 0);

    var best = this.add.text(W / 2, 314, '', {
      fontFamily: MONO, fontSize: '10px', color: '#7ea6bd'
    }).setOrigin(0.5);

    layer.add([dim, panel, head, sub, reason, starG, reward, bonus, stats, best]);

    this.resultLayer = layer;
    this.resHead = head;
    this.resSub = sub;
    this.resReason = reason;
    this.resStarG = starG;
    this.resReward = reward;
    this.resBonus = bonus;
    this.resStats = stats;
    this.resBest = best;

    this.nextBtn = this.addButton(layer, 'NEXT LEVEL', W / 2, 468, 290, 52, function () {
      if (self.levelNum < LDD.LEVELS.length) self.startLevel(self.levelNum + 1);
      else self.openLevels();
    }, { size: 19 });
    this.nextBtn.group = 'result';

    this.replayBtn = this.addButton(layer, 'REPLAY', W / 2, 528, 290, 44, function () {
      self.startLevel(self.levelNum);
    }, { size: 16, color: COL.magenta });
    this.replayBtn.group = 'result';

    this.mapBtn = this.addButton(layer, 'MAP', W / 2, 582, 180, 38, function () {
      self.openLevels();
    }, { size: 14 });
    this.mapBtn.group = 'result';

    this.setGroup('result', false);
  };

  GameScene.prototype.showLevelResult = function (win, reason) {
    var d = this.levelDef;
    if (!d || !this.resultLayer) return;

    this.resHead.setText(win ? (d.n === LDD.LEVELS.length ? 'CAMPAIGN COMPLETE' : 'LEVEL CLEAR') : 'LEVEL FAILED')
      .setColor(win ? '#bdfbff' : LDD.hex(COL.laser));
    this.resSub.setText('LEVEL ' + d.n + ' \u00B7 ' + d.name);

    if (win) {
      var left = Math.max(0, this.timeLeft);
      this.resReason.setText('KILLS ' + Math.min(this.kills, d.kills) + '/' + d.kills +
        '  \u00B7  TIME ' + LDD.campaignTimeText(left) + ' LEFT').setColor('#9dff6b');
      this.resReward.setText('COINS +' + this.levelReward);
      this.resBonus.setText(this.levelFirst ? 'FIRST CLEAR BONUS +40' : '');
    } else {
      this.resReason.setText(
        (reason === 'time' ? 'OUT OF TIME' : 'SHIP DOWN') +
        ' \u2014 ' + Math.min(this.kills, d.kills) + '/' + d.kills + ' KILLS'
      ).setColor(LDD.hex(COL.laser));
      this.resReward.setText(this.coinsRun > 0 ? 'COINS +' + this.coinsRun : '');
      this.resBonus.setText('');
    }

    this.resStats.setText(
      'SCORE ' + LDD.fmt(this.score) + '\n' +
      'TIME LEFT ' + LDD.campaignTimeText(Math.max(0, this.timeLeft))
    );
    var b = LDD.levelBest(d.n);
    this.resBest.setText(b ? 'BEST SCORE ' + LDD.fmt(b.s) : '');

    this.resStarG.clear();
    if (win) {
      var st = this.levelStars;
      for (var s = 0; s < 3; s++) {
        var cx = W / 2 + (s - 1) * 46;
        star(this.resStarG, cx, 172, 15, s < st, COL.gold);
      }
    } else {
      this.resStarG.clear();
    }

    this.resultLayer.setVisible(true).setAlpha(0);
    this.tweens.killTweensOf(this.resultLayer);
    this.tweens.add({ targets: this.resultLayer, alpha: 1, duration: 220 });
    this.setGroup('result', true);

    var canNext = win && d.n < LDD.LEVELS.length;
    this.nextBtn.active = canNext;
    this.nextBtn.g.setVisible(canNext);
    this.nextBtn.t.setVisible(canNext);
    this.drawTop();
  };

  /* --------------------------------------------------------------- layout --- */

  var baseShowMenu = GameScene.prototype.showMenu;
  GameScene.prototype.showMenu = function () {
    this.levelsOpen = false;
    if (this.levelsLayer) {
      this.setGroup('levels', false);
      this.levelsLayer.setVisible(false);
    }
    if (this.resultLayer) {
      this.setGroup('result', false);
      this.resultLayer.setVisible(false).setAlpha(0);
    }
    if (this.introLayer) this.introLayer.setVisible(false);
    baseShowMenu.call(this);
  };

  var baseLayout = GameScene.prototype.layout;
  GameScene.prototype.layout = function () {
    baseLayout.call(this);
    if (typeof this.placeCampaignHud === 'function') this.placeCampaignHud();
    if (this.levelsLayer) this.levelsLayer.y = this.uiOff;
    if (this.resultLayer) this.resultLayer.y = this.uiOff;
  };

})(window.LDD);
