/* ============================================================================
 *  LASER DODGE & DASH — level map in Rahal's design
 *  Puts bg-map.jpg behind the real 24 level cards and restyles them in the
 *  gold/cyan look: cleared levels get a gold edge, the next level glows cyan,
 *  locked levels stay dim. No gameplay changes.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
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
    if (filled) {
      g.fillStyle(color, 1);
      g.fillPath();
    } else {
      g.lineStyle(1.1, 0x6b5a2a, 0.9);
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

  var baseBuild = GameScene.prototype.buildLevels;
  GameScene.prototype.buildLevels = function () {
    baseBuild.call(this);
    if (!this.levelsLayer) return;

    var img = this.add.image(W / 2, 330, 'bgMap');
    var sc = Math.max(W / 752, 660 / 1392);
    img.setScale(sc);
    this.levelsLayer.addAt(img, 2);

    var wash = this.add.graphics();
    var i;
    for (i = 0; i < 12; i++) {
      var t = i / 12;
      wash.fillStyle(0x050811, 0.92 * (1 - t));
      wash.fillRect(0, 0, W, 14 + t * 150);
    }
    for (i = 0; i < 12; i++) {
      var b = i / 12;
      wash.fillStyle(0x050811, 0.94 * b);
      wash.fillRect(0, 650 - b * 120, W, 14);
    }
    wash.fillStyle(0x050811, 0.35);
    wash.fillRect(0, 150, W, 500);
    wash.lineStyle(1.4, LDD.HOME.gold, 0.5);
    wash.strokeRoundedRect(11, 11, W - 22, 638, 19);
    this.levelsLayer.addAt(wash, 3);

    var list = this.levelsLayer.list;
    for (i = 0; i < list.length; i++) {
      var o = list[i];
      if (o && o.type === 'Text' && o.text === 'STARS 0/72') this.levelsStarsText = o;
      if (o && o.type === 'Text' && o.text === 'LEVELS') {
        o.setFontFamily(LDD.DISPLAY);
        o.setColor('#ffb800');
        o.setShadow(0, 0, '#ffb800', 14, true, true);
        o.setPosition(W / 2, 34);
      }
    }
    this.paintLevels();
  };

  GameScene.prototype.paintLevels = function () {
    if (!this.levelCards) return;
    this.levelsStarsText.setText('STARS ' + LDD.levelTotalStars() + '/' + (LDD.LEVELS.length * 3));
    this.levelsStarsText.setColor('#ffb800');
    this.levelsCoinsText.setText('COINS ' + LDD.profile.coins);

    for (var i = 0; i < this.levelCards.length; i++) {
      var c = this.levelCards[i];
      var open = LDD.levelOpen(c.n);
      var stars = LDD.levelStars(c.n);
      var best = LDD.levelBest(c.n);
      var next = open && c.n === LDD.levelsGot().unlocked;
      var g = c.g;
      g.clear();

      g.fillStyle(open ? 0x0b1622 : 0x050d15, open ? 0.9 : 0.82);
      g.fillRoundedRect(c.x0, c.y0, c.w, c.h, 9);
      if (!open) {
        g.lineStyle(1, 0x22323f, 0.9);
      } else if (stars > 0) {
        g.lineStyle(1.5, COL.gold, 0.85);
      } else {
        g.lineStyle(1.4, COL.cyan, 0.8);
      }
      g.strokeRoundedRect(c.x0, c.y0, c.w, c.h, 9);
      if (next) {
        g.lineStyle(1, COL.cyan, 0.35);
        g.strokeRoundedRect(c.x0 - 3, c.y0 - 3, c.w + 6, c.h + 6, 11);
        g.fillStyle(COL.cyan, 0.9);
        g.fillRect(c.x0 + 4, c.y0 - 2, 22, 2);
      }

      c.num.setText(c.n < 10 ? '0' + c.n : '' + c.n)
        .setColor(open ? (stars > 0 ? '#ffd166' : '#eafcff') : '#4c6d7d');
      c.name.setText(c.def.name).setColor(open ? '#9fc0d4' : '#3d5b6a');
      c.obj.setColor(open ? '#bdfbff' : '#33505e');
      c.twist.setColor(open ? '#c4a7f0' : '#33505e');

      if (!open) {
        c.best.setText('LOCKED').setColor('#5f8ba3');
        padlock(g, c.x0 + c.w - 18, c.y0 + 40, 0x5f8ba3);
      } else if (best) {
        c.best.setText('BEST ' + LDD.campaignTimeText(best.t)).setColor('#9dff6b');
      } else {
        c.best.setText(next ? 'PLAY' : 'READY').setColor('#bdfbff');
      }

      c.starG.clear();
      for (var s = 0; s < 3; s++) {
        star(c.starG, c.x0 + c.w - 22 + s * 7, c.y0 + 47, 3, s < stars, COL.gold);
      }
    }
  };

  var baseOpen = GameScene.prototype.openLevels;
  GameScene.prototype.openLevels = function () {
    if (this.settingsOpen) this.closeSettings();
    baseOpen.call(this);
    if (this.topIcons) this.topIcons.setVisible(false);
    if (this.gTop) this.gTop.clear();
  };

  var baseSkins = GameScene.prototype.openSkins;
  if (baseSkins) {
    GameScene.prototype.openSkins = function () {
      baseSkins.call(this);
      if (this.topIcons) this.topIcons.setVisible(false);
      if (this.gTop) this.gTop.clear();
    };
  }

  var baseClose = GameScene.prototype.closeLevels;
  GameScene.prototype.closeLevels = function () {
    baseClose.call(this);
    if (this.menuLayer) this.menuLayer.setVisible(true);
  };
})(window.LDD);
