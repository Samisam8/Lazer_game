/* ============================================================================
 *  LASER DODGE & DASH — HUD
 *  Score, best, coins, the active mission with its progress bar, the dash
 *  meter, combo meter, the touch DASH button and the wave banner.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var ARENA = LDD.ARENA;
  var COL = LDD.COL;
  var MONO = LDD.MONO;
  var clamp = LDD.clamp;
  var DASH_CD = LDD.DASH_CD;
  var COMBO_WINDOW = LDD.COMBO_WINDOW;
  var GameScene = LDD.GameScene;

  GameScene.prototype.buildHud = function () {
    this.gHud = this.add.graphics().setDepth(20);

    this.scoreLabel = this.add.text(ARENA.x + 20, ARENA.y + 12, 'SCORE', {
      fontFamily: MONO, fontSize: '13px', color: '#5f8ba3'
    }).setDepth(21).setAlpha(0.85);

    this.scoreText = this.add.text(ARENA.x + 18, ARENA.y + 26, '0', {
      fontFamily: MONO, fontSize: '38px', color: '#eafcff', fontStyle: 'bold'
    }).setDepth(21);

    this.bestText = this.add.text(ARENA.right - 20, ARENA.y + 46, 'BEST 0', {
      fontFamily: MONO, fontSize: '16px', color: '#6d92a8'
    }).setOrigin(1, 0).setDepth(21);

    this.coinsText = this.add.text(ARENA.right - 20, ARENA.y + 68, 'COINS 0', {
      fontFamily: MONO, fontSize: '16px', color: '#d9a93a'
    }).setOrigin(1, 0).setDepth(21);

    this.missionText = this.add.text(ARENA.cx, ARENA.y + 16, '', {
      fontFamily: MONO, fontSize: '19px', color: '#9fc0d4', align: 'center'
    }).setOrigin(0.5, 0).setDepth(21);

    this.modeTag = this.add.text(ARENA.x + 20, ARENA.y + 86, 'DAILY RUN', {
      fontFamily: MONO, fontSize: '14px', color: '#ff7fb5'
    }).setDepth(21).setVisible(false);

    this.dashLabel = this.add.text(ARENA.x + 20, ARENA.bottom - 50, 'DASH', {
      fontFamily: MONO, fontSize: '13px', color: '#5f8ba3'
    }).setDepth(21);

    this.comboText = this.add.text(ARENA.cx, ARENA.bottom - 46, '', {
      fontFamily: MONO, fontSize: '26px', color: LDD.hex(COL.orb), fontStyle: 'bold'
    }).setOrigin(0.5, 0.5).setDepth(21).setVisible(false);

    this.dashBtnLabel = this.add.text(ARENA.right - 58, ARENA.bottom - 58, 'DASH', {
      fontFamily: MONO, fontSize: '16px', color: '#bdfbff', fontStyle: 'bold'
    }).setOrigin(0.5).setDepth(21).setVisible(false);

    this.waveBanner = this.add.text(ARENA.cx, ARENA.cy - 120, '', {
      fontFamily: MONO, fontSize: '52px', color: '#bdfbff', fontStyle: 'bold',
      align: 'center'
    }).setOrigin(0.5).setDepth(22).setVisible(false).setAlpha(0);

    this.hudItems = [
      this.scoreLabel, this.scoreText, this.bestText, this.coinsText,
      this.missionText, this.modeTag, this.dashLabel, this.comboText,
      this.dashBtnLabel
    ];

    this.popups = [];
    for (var i = 0; i < 8; i++) {
      this.popups.push(
        this.add.text(0, 0, '', {
          fontFamily: MONO, fontSize: '18px', color: LDD.hex(COL.orb), fontStyle: 'bold'
        }).setOrigin(0.5).setDepth(90).setVisible(false)
      );
    }
  };

  GameScene.prototype.showPopup = function (x, y, text, color) {
    var t = this.popups[this.popIndex % this.popups.length];
    this.popIndex++;
    this.tweens.killTweensOf(t);
    t.setText(text)
      .setColor(LDD.hex(color))
      .setPosition(x, y)
      .setAlpha(1)
      .setScale(0.8)
      .setVisible(true);
    this.tweens.add({
      targets: t,
      y: y - 40,
      alpha: 0,
      scale: 1.2,
      duration: 620,
      ease: 'Cubic.easeOut',
      onComplete: function () {
        t.setVisible(false);
      }
    });
  };

  GameScene.prototype.updateMissionText = function () {
    var m = this.mission;
    if (!m) return;
    var done = m.prog >= m.target;
    var label =
      (done ? '\u2713 ' : '') + m.text + '  ' +
      Math.min(m.prog, m.target) + '/' + m.target;
    if (label === this._missionLabel) return;
    this._missionLabel = label;
    this.missionText.setText(label);
    this.missionText.setColor(done ? '#9dff6b' : '#9fc0d4');
  };

  GameScene.prototype.showWaveBanner = function (n) {
    var t = this.waveBanner;
    this.tweens.killTweensOf(t);
    t.setText('WAVE ' + n)
      .setVisible(true)
      .setAlpha(1)
      .setScale(0.7)
      .setPosition(ARENA.cx, ARENA.cy - 120);
    this.tweens.add({
      targets: t,
      scale: 1.05,
      duration: 260,
      ease: 'Back.easeOut'
    });
    this.tweens.add({
      targets: t,
      y: ARENA.cy - 165,
      alpha: 0,
      delay: 620,
      duration: 700,
      ease: 'Cubic.easeIn'
    });
  };

  GameScene.prototype.renderHud = function () {
    var g = this.gHud;
    g.clear();
    if (this.mode !== 'play') return;

    // ---- dash cooldown bar -------------------------------------------------
    var bx = ARENA.x + 18;
    var by = ARENA.bottom - 30;
    var bw = 200;
    var bh = 9;
    var ratio = 1 - this.dashCd / DASH_CD;
    var ready = this.dashCd <= 0;

    g.fillStyle(0x0a1c28, 0.9);
    g.fillRoundedRect(bx, by, bw, bh, 5);
    g.lineStyle(1, ready ? COL.cyan : 0x24566d, 0.6);
    g.strokeRoundedRect(bx, by, bw, bh, 5);

    var fillW = ready ? bw : bw * ratio;
    if (fillW > 2) {
      g.fillStyle(ready ? COL.cyan : 0x2f8fa8, ready ? 0.95 : 0.75);
      g.fillRoundedRect(bx, by, fillW, bh, 5);
    }

    // ---- mission progress --------------------------------------------------
    if (this.mission) {
      var mw = 190;
      var mx = ARENA.cx - mw / 2;
      var my = ARENA.y + 43;
      var mr = clamp(this.mission.prog / this.mission.target, 0, 1);
      g.fillStyle(0x0a1c28, 0.8);
      g.fillRoundedRect(mx, my, mw, 4, 2);
      g.fillStyle(mr >= 1 ? COL.orb : 0x2f8fa8, 0.9);
      g.fillRoundedRect(mx, my, Math.max(2, mw * mr), 4, 2);
    }

    // ---- combo meter -------------------------------------------------------
    if (this.combo >= 2) {
      var cw = 150;
      var cx = ARENA.cx - cw / 2;
      var cy = ARENA.bottom - 24;
      var cr = clamp(this.comboTimer / COMBO_WINDOW, 0, 1);
      g.fillStyle(0x0a1c28, 0.85);
      g.fillRoundedRect(cx, cy, cw, 5, 2.5);
      g.fillStyle(this.fever ? COL.magenta : COL.orb, 0.95);
      g.fillRoundedRect(cx, cy, cw * cr, 5, 2.5);
    }

    // ---- on-screen DASH button (touch devices) ----------------------------
    if (this.isTouch) {
      var dbx = ARENA.right - 58;
      var dby = ARENA.bottom - 58;
      var dbr = 44;
      var dReady = this.dashCd <= 0;

      g.fillStyle(0x05131f, 0.6);
      g.fillCircle(dbx, dby, dbr);
      g.lineStyle(3, dReady ? COL.cyan : 0x1d4a5c, dReady ? 0.95 : 0.55);
      g.strokeCircle(dbx, dby, dbr);

      if (dReady) {
        g.lineStyle(8, COL.cyan, 0.12);
        g.strokeCircle(dbx, dby, dbr + 6);
      } else {
        var p = 1 - this.dashCd / DASH_CD;
        g.lineStyle(4, COL.cyan, 0.32);
        g.beginPath();
        g.arc(dbx, dby, dbr + 7, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p);
        g.strokePath();
      }
    }
  };

  GameScene.prototype.updateHudText = function () {
    if (this.mode !== 'play') return;
    this.scoreText.setText(String(this.score));
    this.bestText.setText('BEST ' + Math.max(this.best, this.score));
    this.coinsText.setText('COINS ' + (this.coinsRun + LDD.profile.coins));
    this.updateMissionText();

    if (this.combo >= 2) {
      this.comboText.setVisible(true);
      this.comboText.setText(
        '\u00D7' + this.multiplier + (this.fever ? '  FEVER' : '  COMBO')
      );
      this.comboText.setColor(LDD.hex(this.fever ? COL.magenta : COL.orb));
    } else {
      this.comboText.setVisible(false);
    }
  };

})(window.LDD);
