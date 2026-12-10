/* ============================================================================
 *  LASER DODGE & DASH — HUD
 *  Score, wave, mission bar, shield bar, coins, combo, touch controls
 *  (DASH, FIRE), pause and mute icons, power-up chips, the boss bar, the wave
 *  banner, damage popups and the first-run hint. All laid out for the window.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var ROAD = LDD.ROAD;
  var COL = LDD.COL;
  var MONO = LDD.MONO;
  var clamp = LDD.clamp;
  var DASH_CD = LDD.DASH_CD;
  var GameScene = LDD.GameScene;

  var POWER_DEF = {
    triple: { label: 'TRIPLE', color: COL.orange },
    shield: { label: 'SHIELD', color: COL.cyan },
    magnet: { label: 'MAGNET', color: COL.gold },
    slow: { label: 'SLOW', color: COL.violet }
  };

  GameScene.prototype.buildHud = function () {
    this.gHud = this.add.graphics().setDepth(20);
    this.gPowers = this.add.graphics().setDepth(21);
    this.gBoss = this.add.graphics().setDepth(21);

    this.scoreLabel = this.add.text(16, 10, 'SCORE', {
      fontFamily: MONO, fontSize: '10px', color: '#5f8ba3'
    }).setDepth(22);

    this.scoreText = this.add.text(14, 20, '0', {
      fontFamily: MONO, fontSize: '30px', color: '#eafcff', fontStyle: 'bold'
    }).setDepth(22);

    this.waveText = this.add.text(W / 2, 10, 'WAVE 1', {
      fontFamily: MONO, fontSize: '12px', color: '#9fc0d4'
    }).setOrigin(0.5, 0).setDepth(22);

    this.modeTag = this.add.text(W / 2, 26, 'DAILY RUN', {
      fontFamily: MONO, fontSize: '10px', color: '#ff7fb5'
    }).setOrigin(0.5, 0).setDepth(22).setVisible(false);

    this.comboText = this.add.text(W / 2, 40, '', {
      fontFamily: MONO, fontSize: '15px', color: LDD.hex(COL.orb), fontStyle: 'bold'
    }).setOrigin(0.5, 0).setDepth(22).setVisible(false);

    this.missionText = this.add.text(W / 2, 59, '', {
      fontFamily: MONO, fontSize: '10px', color: '#9fc0d4', align: 'center'
    }).setOrigin(0.5, 0).setDepth(22);

    this.coinsText = this.add.text(W - 16, 56, 'COINS 0', {
      fontFamily: MONO, fontSize: '12px', color: '#e0b44d'
    }).setOrigin(1, 0).setDepth(22);

    this.dashLabel = this.add.text(62, this.H - 60, 'DASH', {
      fontFamily: MONO, fontSize: '11px', color: '#bdfbff', fontStyle: 'bold'
    }).setOrigin(0.5).setDepth(22).setVisible(false);

    this.fireLabel = this.add.text(W - 62, this.H - 60, 'FIRE', {
      fontFamily: MONO, fontSize: '11px', color: '#ffd9e4', fontStyle: 'bold'
    }).setOrigin(0.5).setDepth(22).setVisible(false);

    this.waveBanner = this.add.text(W / 2, this.H * 0.4, '', {
      fontFamily: MONO, fontSize: '38px', color: '#bdfbff', fontStyle: 'bold',
      align: 'center'
    }).setOrigin(0.5).setDepth(23).setVisible(false).setAlpha(0);

    this.bossText = this.add.text(W / 2, 108, 'DREADNOUGHT', {
      fontFamily: MONO, fontSize: '10px', color: '#ffb3c9'
    }).setOrigin(0.5, 0).setDepth(22).setVisible(false);

    this.tutorialText = this.add.text(W / 2, 0, 'DRAG ANYWHERE  ·  HOLD FIRE  ·  TAP DASH', {
      fontFamily: MONO, fontSize: '11px', color: '#dff6ff',
      backgroundColor: '#06131dcc', padding: { x: 10, y: 7 }, align: 'center'
    }).setOrigin(0.5).setDepth(24).setVisible(false);

    this.powerChips = [];
    var keys = ['triple', 'shield', 'magnet', 'slow'];
    for (var i = 0; i < keys.length; i++) {
      this.powerChips.push({
        key: keys[i],
        text: this.add.text(0, 0, '', {
          fontFamily: MONO, fontSize: '10px', color: LDD.hex(POWER_DEF[keys[i]].color),
          fontStyle: 'bold'
        }).setOrigin(0.5, 0).setDepth(22).setVisible(false)
      });
    }

    this.hudItems = [
      this.scoreLabel, this.scoreText, this.waveText, this.modeTag,
      this.comboText, this.missionText, this.coinsText,
      this.dashLabel, this.fireLabel, this.bossText
    ];

    this.popups = [];
    for (var p = 0; p < 8; p++) {
      this.popups.push(
        this.add.text(0, 0, '', {
          fontFamily: MONO, fontSize: '15px', color: LDD.hex(COL.orb), fontStyle: 'bold'
        }).setOrigin(0.5).setDepth(90).setVisible(false)
      );
    }

    // pause overlay
    var layer = this.add.container(0, 0).setDepth(80).setVisible(false);
    var dim = this.add.graphics();
    dim.fillStyle(COL.ink, 0.72);
    dim.fillRect(0, 0, W, this.H);
    var head = this.add.text(W / 2, this.H * 0.42, 'PAUSED', {
      fontFamily: MONO, fontSize: '34px', fontStyle: 'bold', color: '#eafcff'
    }).setOrigin(0.5);
    var sub = this.add.text(W / 2, this.H * 0.42 + 40, 'TAP TO RESUME', {
      fontFamily: MONO, fontSize: '13px', color: '#9fc0d4'
    }).setOrigin(0.5);
    var sub2 = this.add.text(W / 2, this.H * 0.42 + 66, 'M  mute    SHIFT  dash    SPACE  fire', {
      fontFamily: MONO, fontSize: '10px', color: '#5f8ba3'
    }).setOrigin(0.5);
    layer.add([dim, head, sub, sub2]);
    this.pauseLayer = layer;
    this.pauseHead = head;
    this.pauseSub = sub;
    this.pauseSub2 = sub2;
    this.pauseDim = dim;
  };

  GameScene.prototype.placeHud = function () {
    if (!this.scoreText) return;
    var H = this.H;
    this.scoreLabel.setPosition(16, 10);
    this.scoreText.setPosition(14, 20);
    this.waveText.setPosition(W / 2, 10);
    this.modeTag.setPosition(W / 2, 26);
    this.comboText.setPosition(W / 2, 40);
    this.missionText.setPosition(W / 2, 59);
    this.coinsText.setPosition(W - 16, 58);
    this.bossText.setPosition(W / 2, 108);
    this.dashLabel.setPosition(62, H - 60);
    this.fireLabel.setPosition(W - 62, H - 60);
    this.waveBanner.setPosition(W / 2, H * 0.4);
    this.tutorialText.setPosition(W / 2, H - 210);
    if (this.pauseLayer) {
      this.pauseHead.setPosition(W / 2, H * 0.42);
      this.pauseSub.setPosition(W / 2, H * 0.42 + 40);
      this.pauseSub2.setPosition(W / 2, H * 0.42 + 66);
      this.pauseDim.clear();
      this.pauseDim.fillStyle(COL.ink, 0.72);
      this.pauseDim.fillRect(0, 0, W, H);
    }
    if (this.ship && this.mode !== 'play') this.resetShipPos();
    if (typeof this.resizeRoad === 'function') this.resizeRoad();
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
      y: y - 38,
      alpha: 0,
      scale: 1.15,
      duration: 780,
      ease: 'Cubic.easeOut',
      onComplete: function () { t.setVisible(false); }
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

  GameScene.prototype.showWaveBanner = function (n, isBoss) {
    var t = this.waveBanner;
    this.tweens.killTweensOf(t);
    t.setText(isBoss ? 'BOSS  WAVE ' + n : 'WAVE ' + n)
      .setColor(isBoss ? '#ffb3c9' : '#bdfbff')
      .setVisible(true)
      .setAlpha(1)
      .setScale(0.7)
      .setPosition(W / 2, this.H * 0.4);
    this.tweens.add({
      targets: t,
      scale: 1.05,
      duration: 260,
      ease: 'Back.easeOut'
    });
    this.tweens.add({
      targets: t,
      y: this.H * 0.4 - 40,
      alpha: 0,
      delay: 720,
      duration: 700,
      ease: 'Cubic.easeIn'
    });
  };

  GameScene.prototype.showTutorial = function () {
    if (this.campaign) return;
    var seen = false;
    try { seen = window.localStorage.getItem(LDD.KEYS.tutorial) === '1'; } catch (e) { seen = false; }
    if (seen) return;
    try { window.localStorage.setItem(LDD.KEYS.tutorial, '1'); } catch (e) { /* ignore */ }
    var t = this.tutorialText;
    t.setText(this.isTouch ? 'DRAG ANYWHERE TO FLY  ·  HOLD TO FIRE' : 'WASD / ARROWS  ·  SPACE FIRE  ·  SHIFT DASH')
      .setVisible(true)
      .setAlpha(1);
    this.tweens.killTweensOf(t);
    this.tweens.add({
      targets: t,
      alpha: 0,
      delay: 4200,
      duration: 700,
      onComplete: function () { t.setVisible(false); }
    });
  };

  GameScene.prototype.renderHud = function () {
    var g = this.gHud;
    var gp = this.gPowers;
    g.clear();
    gp.clear();
    this.gBoss.clear();
    if (!this.hudOn || this.mode === 'over') return;

    var H = this.H;
    var i;

    // dark scrim so the road never fights the readouts
    g.fillStyle(0x02030a, 0.78);
    g.fillRect(0, 0, W, 104);
    g.fillStyle(0x2ff3ff, 0.10);
    g.fillRect(0, 103, W, 1);

    // ---- shield bar -------------------------------------------------------
    var sw = 118;
    var sy = 92;
    var ratio = clamp(this.shield / this.shieldMax, 0, 1);
    g.fillStyle(0x0a1c28, 0.85);
    g.fillRoundedRect(16, sy, sw, 7, 3.5);
    g.lineStyle(1, 0x24566d, 0.7);
    g.strokeRoundedRect(16, sy, sw, 7, 3.5);
    var sc = ratio > 0.6 ? COL.cyan : ratio > 0.3 ? COL.gold : COL.laser;
    g.fillStyle(sc, 0.95);
    g.fillRoundedRect(16, sy, Math.max(2, sw * ratio), 7, 3.5);
    if (this.power.shield > 0) {
      g.lineStyle(1.5, COL.cyan, 0.5 + 0.4 * Math.sin(this.now / 120));
      g.strokeRoundedRect(14, sy - 2, sw + 4, 11, 5);
    }

    // ---- mission progress -------------------------------------------------
    if (this.mission && this.hudOn) {
      var mw = 150;
      var mx = W / 2 - mw / 2;
      var mr = clamp(this.mission.prog / this.mission.target, 0, 1);
      g.fillStyle(0x0a1c28, 0.8);
      g.fillRoundedRect(mx, 74, mw, 4, 2);
      g.fillStyle(mr >= 1 ? COL.orb : 0x2f8fa8, 0.9);
      g.fillRoundedRect(mx, 74, Math.max(2, mw * mr), 4, 2);
    }

    // ---- touch controls ---------------------------------------------------
    if (this.isTouch && this.mode === 'play') {
      var dReady = this.dashCd <= 0;
      var dcy = H - 60;
      g.fillStyle(0x05131f, 0.55);
      g.fillCircle(62, dcy, 38);
      g.lineStyle(dReady ? 2.5 : 2, dReady ? COL.cyan : 0x1d4a5c, dReady ? 0.9 : 0.6);
      g.strokeCircle(62, dcy, 38);
      if (!dReady) {
        var p = 1 - this.dashCd / DASH_CD;
        g.lineStyle(4, COL.cyan, 0.35);
        g.beginPath();
        g.arc(62, dcy, 43, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p);
        g.strokePath();
      }

      var firing = this.fireHeld;
      g.fillStyle(firing ? 0x3a0b18 : 0x1f0710, 0.6);
      g.fillCircle(W - 62, dcy, 38);
      g.lineStyle(2.5, firing ? COL.laserSoft : COL.laser, firing ? 1 : 0.75);
      g.strokeCircle(W - 62, dcy, 38);
      // crosshair
      g.lineStyle(1.5, firing ? 0xffffff : COL.laserSoft, 0.85);
      g.strokeCircle(W - 62, dcy - 6, 6);
      g.lineBetween(W - 62, dcy - 17, W - 62, dcy - 13);
      g.lineBetween(W - 62, dcy + 1, W - 62, dcy + 5);
      g.lineBetween(W - 73, dcy - 6, W - 69, dcy - 6);
      g.lineBetween(W - 55, dcy - 6, W - 51, dcy - 6);
    }

    // ---- pause icon (top right) ------------------------------------------
    g.fillStyle(0x06131d, 0.75);
    g.fillCircle(W - 26, 26, 16);
    g.lineStyle(2, COL.cyan, 0.8);
    g.strokeCircle(W - 26, 26, 16);
    g.fillStyle(COL.ice, 0.95);
    g.fillRect(W - 31, 20, 4, 12);
    g.fillRect(W - 25, 20, 4, 12);

    // ---- power-up chips ---------------------------------------------------
    var active = [];
    var keys = ['triple', 'shield', 'magnet', 'slow'];
    for (i = 0; i < keys.length; i++) {
      if (this.power[keys[i]] > 0) active.push(keys[i]);
    }
    var chipY = H - 132;
    var totalW = 0;
    var widths = [];
    for (i = 0; i < active.length; i++) {
      var chip = this.powerChips[i];
      var def = POWER_DEF[active[i]];
      var secs = Math.ceil(this.power[active[i]]);
      chip.text.setText(def.label + ' ' + secs + 's').setColor(LDD.hex(def.color));
      var cw = chip.text.width + 16;
      widths.push(cw);
      totalW += cw + 6;
    }
    var cx = W / 2 - (totalW - 6) / 2;
    for (i = 0; i < active.length; i++) {
      var ch = this.powerChips[i];
      var w2 = widths[i];
      gp.fillStyle(0x06131d, 0.75);
      gp.fillRoundedRect(cx, chipY, w2, 18, 9);
      gp.lineStyle(1.2, POWER_DEF[active[i]].color, 0.8);
      gp.strokeRoundedRect(cx, chipY, w2, 18, 9);
      ch.text.setPosition(cx + w2 / 2, chipY + 4.5).setVisible(true);
      cx += w2 + 6;
    }
    for (i = active.length; i < this.powerChips.length; i++) {
      this.powerChips[i].text.setVisible(false);
    }

    // ---- boss bar ---------------------------------------------------------
    if (this.boss && this.boss.hp > 0) {
      var bw = 250;
      var bx = W / 2 - bw / 2;
      var by = 122;
      var br = clamp(this.boss.hp / this.boss.maxHp, 0, 1);
      this.gBoss.fillStyle(0x1a0710, 0.9);
      this.gBoss.fillRoundedRect(bx, by, bw, 8, 4);
      this.gBoss.fillStyle(COL.laser, 0.95);
      this.gBoss.fillRoundedRect(bx, by, Math.max(2, bw * br), 8, 4);
      this.gBoss.lineStyle(1, COL.laserSoft, 0.8);
      this.gBoss.strokeRoundedRect(bx, by, bw, 8, 4);
      this.bossText.setVisible(true);
    } else {
      this.bossText.setVisible(false);
    }
  };

  GameScene.prototype.updateHudText = function () {
    if (this.mode !== 'play' && this.mode !== 'pause') return;
    this.scoreText.setText(LDD.fmt(this.score));
    this.waveText.setText('WAVE ' + this.wave);
    this.coinsText.setText('COINS ' + (this.coinsRun + LDD.profile.coins));
    this.updateMissionText();

    if (this.combo >= 2) {
      this.comboText.setVisible(true);
      this.comboText.setText('\u00D7' + this.multiplier + '  COMBO  ' + this.combo);
      this.comboText.setColor(LDD.hex(this.multiplier >= 5 ? COL.magenta : COL.orb));
      this.comboText.setScale(1 + Math.min(0.55, (this.multiplier - 1) * 0.085));
    } else {
      this.comboText.setVisible(false);
    }
    this.dashLabel.setVisible(this.isTouch && this.mode === 'play');
    this.fireLabel.setVisible(this.isTouch && this.mode === 'play');
  };
})(window.LDD);
