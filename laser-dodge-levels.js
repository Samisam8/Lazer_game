/* LASER DODGE & DASH — level map, briefing and result (24 nodes). */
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
  var CARD_H = 58;
  var COL_X = [16, 138, 260];
  var ROW_Y = [86, 148, 210, 272, 334, 396, 458, 520];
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
      g.lineStyle(1.1, 0x2a5367, 0.9);
      g.strokePath();
    }
  }
  function padlock(g, cx, cy, color) {
    g.lineStyle(1.8, color, 0.95);
    g.beginPath();
    g.arc(cx, cy - 3.5, 4.4, Math.PI, 0);
    g.strokePath();
    g.fillStyle(color, 0.95);
    g.fillRoundedRect(cx - 6.4, cy - 3.5, 12.8, 10, 2.5);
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
    panel.fillStyle(COL.panel, 0.99);
    panel.fillRoundedRect(10, 10, W - 20, 640, 20);
    panel.lineStyle(1.4, COL.cyan, 0.4);
    panel.strokeRoundedRect(10, 10, W - 20, 640, 20);
    layer.add(panel);
    var title = this.add.text(W / 2, 32, 'LEVELS', {
      fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#eafcff',
      shadow: { offsetX: 0, offsetY: 0, color: '#2ff3ff', blur: 16, fill: true }
    }).setOrigin(0.5);
    var starsTotal = this.add.text(24, 58, 'STARS 0/72', {
      fontFamily: MONO, fontSize: '10px', color: '#e0b44d'
    }).setOrigin(0, 0.5);
    var coins = this.add.text(W - 24, 58, 'COINS 0', {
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
      var num = this.add.text(cx + 8, cy + 5, (n < 10 ? '0' : '') + n, {
        fontFamily: MONO, fontSize: '11px', fontStyle: 'bold', color: '#eafcff'
      });
      var name = this.add.text(cx + 27, cy + 7, d.name, {
        fontFamily: MONO, fontSize: '6.4px', color: '#9fc0d4'
      });
      var obj = this.add.text(cx + 8, cy + 21, LDD.levelObjective(d), {
        fontFamily: MONO, fontSize: '7px', color: '#bdfbff'
      });
      var twist = this.add.text(cx + 8, cy + 33, d.twist, {
        fontFamily: MONO, fontSize: '6.2px', color: '#a98be0'
      });
      var best = this.add.text(cx + 8, cy + 45, 'LOCKED', {
        fontFamily: MONO, fontSize: '6.2px', color: '#5f8ba3'
      });
      var starG = this.add.graphics();
      layer.add([g, num, name, obj, twist, best, starG]);
      this.levelCards.push({
        n: n, def: d, x0: cx, y0: cy, w: CARD_W, h: CARD_H,
        g: g, num: num, name: name, obj: obj, twist: twist, best: best, starG: starG
      });
    }
    this.levelsBack = this.addButton(layer, 'BACK', W / 2, 608, 160, 32, function () {
      self.closeLevels();
    }, { size: 12 });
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
      g.fillRoundedRect(c.x0, c.y0, c.w, c.h, 9);
      g.lineStyle(open ? 1.4 : 1, open ? 0x2f8fa8 : 0x173340, open ? 0.95 : 0.8);
      g.strokeRoundedRect(c.x0, c.y0, c.w, c.h, 9);
      if (stars > 0) {
        g.lineStyle(1.6, COL.gold, 0.75);
        g.strokeRoundedRect(c.x0 - 1, c.y0 - 1, c.w + 2, c.h + 2, 10);
      }
      c.num.setColor(open ? '#eafcff' : '#4c6d7d');
      c.name.setText(c.def.name).setColor(open ? '#9fc0d4' : '#3d5b6a');
      c.obj.setColor(open ? '#bdfbff' : '#33505e');
      c.twist.setColor(open ? '#a98be0' : '#33505e');
      if (!open) {
        c.best.setText('LOCKED').setColor('#5f8ba3');
        padlock(g, c.x0 + c.w - 18, c.y0 + 40, 0x5f8ba3);
      } else if (best) {
        c.best.setText('BEST ' + LDD.campaignTimeText(best.t)).setColor('#9dff6b');
      } else {
        c.best.setText('READY').setColor('#bdfbff');
      }
      c.starG.clear();
      for (var s = 0; s < 3; s++) {
        star(c.starG, c.x0 + c.w - 22 + s * 7, c.y0 + 47, 3, s < stars, COL.gold);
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
          this.showPopup(W / 2, 470 + this.uiOff, 'CLEAR LEVEL ' + (c.n - 1) + ' FIRST', COL.laser);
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
    dim.fillStyle(0x02030a, 0.84);
    dim.fillRect(0, -1200, W, 3000);
    var head = this.add.text(W / 2, 0, 'LEVEL 1', {
      fontFamily: FONT, fontSize: '34px', fontStyle: 'bold', color: '#eafcff',
      shadow: { offsetX: 0, offsetY: 0, color: '#2ff3ff', blur: 22, fill: true }
    }).setOrigin(0.5);
    var name = this.add.text(W / 2, 0, 'FIRST FLIGHT', {
      fontFamily: FONT, fontSize: '19px', fontStyle: 'bold', color: LDD.hex(COL.magenta)
    }).setOrigin(0.5);
    var obj = this.add.text(W / 2, 0, '', {
      fontFamily: FONT, fontSize: '12px', color: '#dff6ff', align: 'center',
      wordWrap: { width: 300 }
    }).setOrigin(0.5);
    var special = this.add.text(W / 2, 0, '', {
      fontFamily: MONO, fontSize: '10px', fontStyle: 'bold', color: LDD.hex(COL.gold),
      align: 'center', wordWrap: { width: 300 }
    }).setOrigin(0.5);
    var ready = this.add.text(W / 2, 0, 'GET READY', {
      fontFamily: MONO, fontSize: '10px', color: '#7ea6bd'
    }).setOrigin(0.5);
    layer.add([dim, head, name, obj, special, ready]);
    this.introLayer = layer;
    this.introHead = head;
    this.introName = name;
    this.introObj = obj;
    this.introSpecial = special;
    this.introReady = ready;
  };
  GameScene.prototype.showIntro = function () {
    var d = this.levelDef;
    if (!d || !this.introLayer) return;
    var y0 = this.H * 0.3;
    this.introHead.setText('LEVEL ' + d.n).setPosition(W / 2, y0);
    this.introName.setText(d.name).setPosition(W / 2, y0 + 36);
    this.introObj.setText('Kill ' + d.kills + ' foes in ' + d.time + 's. You get ' +
      d.lives + (d.lives === 1 ? ' life.' : ' lives.'))
      .setPosition(W / 2, y0 + 66);
    this.introSpecial.setText(d.twist).setPosition(W / 2, y0 + 102);
    this.introReady.setPosition(W / 2, y0 + 128);
    this.introLayer.setVisible(true).setAlpha(1);
    this.tweens.killTweensOf(this.introLayer);
    var scene = this;
    this.tweens.add({
      targets: this.introLayer, alpha: 0, delay: 1600, duration: 450,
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
    panel.fillRoundedRect(18, 34, W - 36, 530, 18);
    panel.lineStyle(1.4, COL.cyan, 0.55);
    panel.strokeRoundedRect(18, 34, W - 36, 530, 18);
    var head = this.add.text(W / 2, 70, 'LEVEL CLEAR', {
      fontFamily: FONT, fontSize: '30px', fontStyle: 'bold', color: '#bdfbff',
      shadow: { offsetX: 0, offsetY: 0, color: '#2ff3ff', blur: 20, fill: true }
    }).setOrigin(0.5);
    var sub = this.add.text(W / 2, 104, 'LEVEL 1', {
      fontFamily: MONO, fontSize: '10px', color: '#7ea6bd'
    }).setOrigin(0.5);
    var reason = this.add.text(W / 2, 134, '', {
      fontFamily: MONO, fontSize: '12px', fontStyle: 'bold', color: '#eafcff',
      align: 'center'
    }).setOrigin(0.5);
    var starG = this.add.graphics();
    var total = this.add.text(W / 2, 194, '', {
      fontFamily: MONO, fontSize: '10px', fontStyle: 'bold', color: '#e0b44d'
    }).setOrigin(0.5);

    var reward = this.add.text(W / 2, 216, '', {
      fontFamily: MONO, fontSize: '15px', fontStyle: 'bold', color: '#e0b44d'
    }).setOrigin(0.5);

    var bonus = this.add.text(W / 2, 238, '', {
      fontFamily: MONO, fontSize: '9.5px', color: '#9dff6b'
    }).setOrigin(0.5);

    var stats = this.add.text(W / 2, 262, '', {
      fontFamily: MONO, fontSize: '11px', color: '#9fc0d4', align: 'center', lineSpacing: 5
    }).setOrigin(0.5, 0);

    var best = this.add.text(W / 2, 316, '', {
      fontFamily: MONO, fontSize: '10px', color: '#7ea6bd'
    }).setOrigin(0.5);

    layer.add([dim, panel, head, sub, reason, starG, total, reward, bonus, stats, best]);
    this.resStarsTotal = total;
    this.resultLayer = layer;
    this.resHead = head;
    this.resSub = sub;
    this.resReason = reason;
    this.resStarG = starG;
    this.resReward = reward;
    this.resBonus = bonus;
    this.resStats = stats;
    this.resBest = best;
    this.nextBtn = this.addButton(layer, 'NEXT LEVEL', W / 2, 420, 290, 50, function () {
      if (self.levelNum < LDD.LEVELS.length) self.startLevel(self.levelNum + 1);
      else self.openLevels();
    }, { size: 18 });
    this.nextBtn.group = 'result';
    this.replayBtn = this.addButton(layer, 'REPLAY', W / 2, 474, 290, 42, function () {
      self.startLevel(self.levelNum);
    }, { size: 15, color: COL.magenta });
    this.replayBtn.group = 'result';
    this.mapBtn = this.addButton(layer, 'MAP', W / 2, 524, 180, 36, function () {
      self.openLevels();
    }, { size: 13 });
    this.mapBtn.group = 'result';
    this.setGroup('result', false);
  };
  GameScene.prototype.showLevelResult = function (win, reason) {
    var d = this.levelDef;
    if (!d || !this.resultLayer) return;
    var last = d.n === LDD.LEVELS.length;
    this.resHead
      .setText(win ? (last ? 'CAMPAIGN COMPLETE' : 'LEVEL CLEAR') :
        (reason === 'time' ? 'OUT OF TIME' : 'SHIP DOWN'))
      .setColor(win ? '#bdfbff' : LDD.hex(COL.laser));
    this.resSub.setText('LEVEL ' + d.n + ' \u00B7 ' + d.name);
    var done = Math.min(this.kills, d.kills);
    var leftText = LDD.campaignTimeText(Math.max(0, this.timeLeft));
    var short = Math.max(0, d.kills - done);
    if (win) {
      this.resReason.setText(done + '/' + d.kills + ' KILLS  \u00B7  ' + leftText + ' LEFT')
        .setColor('#9dff6b');
      this.resReward.setText('COINS +' + this.levelReward);
      this.resBonus.setText(this.levelFirst ? 'FIRST CLEAR BONUS +40' : '');
      LDD.haptic([30, 40, 90]);
    } else {
      this.resReason.setText(done + '/' + d.kills + ' KILLS  \u00B7  ' + leftText + ' LEFT')
        .setColor('#ff8aa6');
      this.resReward.setText(this.coinsRun > 0 ? 'COINS +' + this.coinsRun : '');
      this.resBonus.setText(
        short + (short === 1 ? ' KILL SHORT' : ' KILLS SHORT') +
        (reason === 'time' ? ' \u00B7 OUT OF ' + d.time + 's' : ' \u00B7 ' + leftText + ' LEFT')
      ).setColor('#ffd9e4');
      LDD.haptic(60);
    }
    this.resStats.setText('SCORE ' + LDD.fmt(this.score));
    var b = LDD.levelBest(d.n);
    this.resBest.setText(b ? 'BEST SCORE ' + LDD.fmt(b.s) : '');
    this.resStarG.clear();
    this.resStarsTotal.setText('');
    if (win) {
      var scene = this;
      for (var s = 0; s < this.levelStars; s++) {
        this.time.delayedCall(260 * (s + 1), (function (idx) {
          return function () {
            star(scene.resStarG, W / 2 + (idx - 1) * 46, 172, 15, true, COL.gold);
            scene.ringPulse(W / 2 + (idx - 1) * 46, 172, COL.gold, 12, 2.2, 260);
            scene.audio.orb((idx + 1) * 3, false);
          };
        })(s));
      }
      this.time.delayedCall(260 * this.levelStars + 260, function () {
        scene.resStarsTotal.setText('STARS ' + LDD.levelTotalStars() + '/' + (LDD.LEVELS.length * 3));
        scene.audio.mission();
      });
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
