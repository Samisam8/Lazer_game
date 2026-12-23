/* ============================================================================
 *  LASER DODGE & DASH — HUD (V11 layout)
 *  Redesigned gameplay HUD. Logic untouched; only layout and drawing.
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

  function DISPLAY() { return LDD.DISPLAY || 'Orbitron, Arial, "Helvetica Neue", Helvetica, sans-serif'; }
  function UI() { return LDD.UI || 'Rajdhani, Arial, "Helvetica Neue", Helvetica, sans-serif'; }

  var POWER_DEF = {
    triple: { label: 'TRIPLE', color: COL.orange },
    shield: { label: 'SHIELD', color: COL.cyan },
    magnet: { label: 'MAGNET', color: COL.gold },
    slow: { label: 'SLOW', color: COL.violet }
  };

  function cutRect(g, x, y, w, h, cut, fill, alpha, stroke, strokeAlpha, lw) {
    cut = cut || 8;
    g.fillStyle(fill, alpha == null ? 0.72 : alpha);
    g.beginPath();
    g.moveTo(x + cut, y);
    g.lineTo(x + w - cut, y);
    g.lineTo(x + w, y + cut);
    g.lineTo(x + w, y + h - cut);
    g.lineTo(x + w - cut, y + h);
    g.lineTo(x + cut, y + h);
    g.lineTo(x, y + h - cut);
    g.lineTo(x, y + cut);
    g.closePath();
    g.fillPath();
    if (stroke != null) {
      g.lineStyle(lw || 1.2, stroke, strokeAlpha == null ? 0.9 : strokeAlpha);
      g.beginPath();
      g.moveTo(x + cut, y);
      g.lineTo(x + w - cut, y);
      g.lineTo(x + w, y + cut);
      g.lineTo(x + w, y + h - cut);
      g.lineTo(x + w - cut, y + h);
      g.lineTo(x + cut, y + h);
      g.lineTo(x, y + h - cut);
      g.lineTo(x, y + cut);
      g.closePath();
      g.strokePath();
    }
  }

  GameScene.prototype.buildHud = function () {
    this.gHud = this.add.graphics().setDepth(20);
    this.gPowers = this.add.graphics().setDepth(21);
    this.gBoss = this.add.graphics().setDepth(21);
    this.gHealth = this.add.graphics().setDepth(21);
    this.gBottom = this.add.graphics().setDepth(21);

    var H = this.H;
    var D = DISPLAY();
    var U = UI();

    // compact top-only HUD layout: score, level, coins, health, objective
    var healthCardW = 100;
    var healthCardH = 6;
    var healthCardX = 16;
    var healthCardY = 78;
    var bottomBarW = 0;
    var bottomBarH = 0;
    var bottomBarX = 0;
    var bottomBarY = 0;
    var missionBoxW = 120;
    var missionBoxH = 0;
    var missionBoxX = (W - missionBoxW) / 2;
    var missionBoxY = 54;
    var levelPanelW = 0;
    var levelPanelH = 0;
    var levelPanelX = 0;
    var levelPanelY = 0;
    var bossY = 92;

    this.hudLayout = {
      healthCardX: healthCardX, healthCardY: healthCardY, healthCardW: healthCardW, healthCardH: healthCardH,
      bottomBarX: bottomBarX, bottomBarY: bottomBarY, bottomBarW: bottomBarW, bottomBarH: bottomBarH,
      missionBoxX: missionBoxX, missionBoxY: missionBoxY, missionBoxW: missionBoxW, missionBoxH: missionBoxH,
      levelPanelX: levelPanelX, levelPanelY: levelPanelY, levelPanelW: levelPanelW, levelPanelH: levelPanelH,
      bossY: bossY
    };

    this.scoreLabel = this.add.text(16, 6, 'SCORE', {
      fontFamily: U, fontSize: '11px', color: '#7ea6bd', fontStyle: 'bold'
    }).setDepth(22);

    this.scoreText = this.add.text(15, 16, '0', {
      fontFamily: D, fontSize: '30px', color: '#ffffff', fontStyle: 'bold'
    }).setDepth(22);

    this.multText = this.add.text(16, 16, '+1X', {
      fontFamily: D, fontSize: '14px', color: '#ffd257', fontStyle: 'bold'
    }).setDepth(22);

    this.waveText = this.add.text(W / 2, 6, '', {
      fontFamily: D, fontSize: '18px', color: '#ffb800', fontStyle: 'bold'
    }).setOrigin(0.5, 0).setDepth(22).setVisible(false);

    this.modeTag = this.add.text(W / 2, 28, 'DAILY', {
      fontFamily: U, fontSize: '11px', color: '#ff7fb5'
    }).setOrigin(0.5, 0).setDepth(22).setVisible(false);

    this.comboText = this.add.text(W / 2, 76, '', {
      fontFamily: D, fontSize: '14px', color: LDD.hex(COL.orb), fontStyle: 'bold'
    }).setOrigin(0.5, 0).setDepth(22).setVisible(false);

    this.missionText = this.add.text(W / 2, missionBoxY, '', {
      fontFamily: U, fontSize: '14px', color: '#ffb800', fontStyle: 'bold', align: 'center',
      wordWrap: { width: missionBoxW }
    }).setOrigin(0.5, 0).setDepth(22);

    this.coinsText = this.add.text(W - 16, 52, 'COINS 0', {
      fontFamily: D, fontSize: '18px', color: '#ffd257', fontStyle: 'bold'
    }).setOrigin(1, 0).setDepth(22);

    this.healthLabel = this.add.text(0, -100, '', {
      fontFamily: U, fontSize: '10px', color: '#5f8ba3', fontStyle: 'bold'
    }).setDepth(22).setVisible(false);

    this.healthText = this.add.text(16, 52, 'HP: 100%', {
      fontFamily: D, fontSize: '16px', color: '#2ff3ff', fontStyle: 'bold'
    }).setDepth(22);

    this.livesText = this.add.text(0, -100, '', {
      fontFamily: D, fontSize: '14px', color: '#eafcff', fontStyle: 'bold'
    }).setDepth(22).setVisible(false);

    this.shieldText = this.add.text(0, -100, '', {
      fontFamily: D, fontSize: '12px', color: '#2ff3ff', fontStyle: 'bold'
    }).setDepth(22).setVisible(false);

    this.dashLabel = this.add.text(62, H - 52, 'DASH', {
      fontFamily: D, fontSize: '11px', color: '#bdfbff', fontStyle: 'bold'
    }).setOrigin(0.5).setDepth(22).setVisible(false);

    this.fireLabel = this.add.text(W - 62, H - 52, 'FIRE', {
      fontFamily: D, fontSize: '11px', color: '#ffd9e4', fontStyle: 'bold'
    }).setOrigin(0.5).setDepth(22).setVisible(false);

    this.waveBanner = this.add.text(W / 2, H * 0.4, '', {
      fontFamily: D, fontSize: '34px', color: '#bdfbff', fontStyle: 'bold', align: 'center'
    }).setOrigin(0.5).setDepth(23).setVisible(false).setAlpha(0);

    this.bossText = this.add.text(W / 2, bossY, 'BOSS', {
      fontFamily: D, fontSize: '14px', color: '#ff3d9a', fontStyle: 'bold'
    }).setOrigin(0.5, 0).setDepth(22).setVisible(false);

    this.tutorialText = this.add.text(W / 2, 0, 'DRAG TO FLY  \u00B7  TAP DASH', {
      fontFamily: U, fontSize: '13px', color: '#dff6ff', fontStyle: 'bold',
      backgroundColor: '#06131dcc', padding: { x: 10, y: 6 }, align: 'center'
    }).setOrigin(0.5).setDepth(24).setVisible(false);

    this.powerChips = [];
    var keys = ['triple', 'shield', 'magnet', 'slow'];
    for (var i = 0; i < keys.length; i++) {
      this.powerChips.push({
        key: keys[i],
        text: this.add.text(0, 0, '', {
          fontFamily: U, fontSize: '11px', color: LDD.hex(POWER_DEF[keys[i]].color), fontStyle: 'bold'
        }).setOrigin(0.5, 0).setDepth(22).setVisible(false)
      });
    }

    this.hudItems = [
      this.scoreLabel, this.scoreText, this.multText, this.waveText, this.modeTag,
      this.comboText, this.missionText, this.coinsText,
      this.healthText, this.bossText
    ];

    // HUD starts hidden; only shown during play.
    this.hudOn = false;
    for (var _hi = 0; _hi < this.hudItems.length; _hi++) {
      if (this.hudItems[_hi]) this.hudItems[_hi].setVisible(false);
    }

    this.popups = [];
    for (var p = 0; p < 8; p++) {
      this.popups.push(
        this.add.text(0, 0, '', {
          fontFamily: D, fontSize: '14px', color: LDD.hex(COL.orb), fontStyle: 'bold'
        }).setOrigin(0.5).setDepth(90).setVisible(false)
      );
    }

    // pause overlay: dim sheet, title, four buttons and a small settings gear
    var layer = this.add.container(0, 0).setDepth(80).setVisible(false);
    var dim = this.add.graphics();
    dim.fillStyle(COL.ink, 0.8);
    dim.fillRect(0, 0, W, this.H);
    var card = this.add.graphics();
    layer.add([dim, card]);
    var head = this.add.text(W / 2, this.H * 0.30, 'PAUSED', {
      fontFamily: D, fontSize: '30px', fontStyle: 'bold', color: '#eafcff'
    }).setOrigin(0.5);
    layer.add(head);

    this.pauseBtnsG = this.add.graphics();
    layer.add(this.pauseBtnsG);
    this.pauseBtns = [];
    var defs = [
      { id: 'resume', label: 'RESUME', color: COL.cyan },
      { id: 'restart', label: 'RESTART', color: COL.gold },
      { id: 'map', label: 'MAP', color: COL.orb },
      { id: 'sound', label: 'SOUND', color: COL.laserSoft }
    ];
    var i, b, txt;
    for (i = 0; i < defs.length; i++) {
      b = { id: defs[i].id, x: W / 2 - 118, y: this.H * 0.30 + 46 + i * 56, w: 236, h: 42, color: defs[i].color };
      txt = this.add.text(W / 2, b.y + 21, defs[i].label, {
        fontFamily: D, fontSize: '18px', fontStyle: 'bold', color: '#eafcff'
      }).setOrigin(0.5);
      layer.add(txt);
      b.text = txt;
      this.pauseBtns.push(b);
    }
    this.pauseGear = { x: W / 2 + 104, y: this.H * 0.30 - 72, r: 18 };
    this.pauseSoundText = this.pauseBtns[3].text;
    this.pauseCard = card;
    this.pauseLayer = layer;
    this.pauseHead = head;
    this.pauseDim = dim;
    this.layoutPause();
    if (this.paintPause) this.paintPause();
  };

  GameScene.prototype.layoutPause = function () {
    if (!this.pauseLayer || !this.pauseBtns) return;
    var H = this.H;
    var headY = H * 0.30;
    this.pauseHead.setPosition(W / 2, headY);
    var top = headY + 46;
    var g = this.pauseCard;
    g.clear();
    g.fillStyle(0x02060e, 0.96);
    g.fillRoundedRect(W / 2 - 138, headY - 40, 276, 40 + this.pauseBtns.length * 56 + 46, 18);
    g.lineStyle(1.6, COL.cyan, 0.7);
    g.strokeRoundedRect(W / 2 - 138, headY - 40, 276, 40 + this.pauseBtns.length * 56 + 46, 18);

    var bg = this.pauseBtnsG;
    if (bg) {
      bg.clear();
      for (var j = 0; j < this.pauseBtns.length; j++) {
        var bb = this.pauseBtns[j];
        bb.x = W / 2 - 118;
        bb.y = top + j * 56;
        bg.fillStyle(bb.color, 0.12);
        bg.fillRoundedRect(bb.x, bb.y, bb.w, bb.h, 12);
        bg.lineStyle(1.5, bb.color, 0.9);
        bg.strokeRoundedRect(bb.x, bb.y, bb.w, bb.h, 12);
        bb.text.setPosition(W / 2, bb.y + 21);
      }
      // small settings gear, top right of the card
      var gx = W / 2 + 108;
      var gy = headY - 8;
      bg.fillStyle(0x06131d, 0.9);
      bg.fillCircle(gx, gy, 16);
      bg.lineStyle(1.5, COL.cyan, 0.9);
      bg.strokeCircle(gx, gy, 16);
      if (LDD.drawGear) LDD.drawGear(bg, gx, gy, 8, COL.cyan);
    }
    this.pauseGear.x = W / 2 + 108;
    this.pauseGear.y = headY - 8;
    for (var i = 0; i < this.pauseBtns.length; i++) {
      var b = this.pauseBtns[i];
      b.x = W / 2 - 118;
      b.y = top + i * 56;
      b.text.setPosition(W / 2, b.y + 21);
    }
  };

  GameScene.prototype.placeHud = function () {
    if (!this.scoreText) return;
    var H = this.H;
    var L = this.hudLayout || {};
    this.scoreLabel.setPosition(16, 6);
    this.scoreText.setPosition(15, 16);
    this.multText.setPosition(16, 16);
    this.waveText.setPosition(W / 2, 6);
    this.modeTag.setPosition(W / 2, 28);
    this.comboText.setPosition(W / 2, 76);
    this.missionText.setPosition(W / 2, L.missionBoxY || 54);
    this.coinsText.setPosition(W - 16, 52);
    this.healthText.setPosition(16, 52);
    this.healthLabel.setPosition(0, -100);
    this.livesText.setPosition(0, -100);
    this.shieldText.setPosition(0, -100);
    this.bossText.setPosition(W / 2, L.bossY || 92);
    this.dashLabel.setPosition(62, H - 52);
    this.fireLabel.setPosition(W - 62, H - 52);
    this.waveBanner.setPosition(W / 2, H * 0.4);
    this.tutorialText.setPosition(W / 2, H - 220);
    if (this.pauseLayer) {
      this.pauseDim.clear();
      this.pauseDim.fillStyle(COL.ink, 0.8);
      this.pauseDim.fillRect(0, 0, W, H);
      this.layoutPause();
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
    var txt = String(m.text || '');
    txt = txt      .replace(/^KILL (\d+) ENEMIES$/, 'KILL $1')
      .replace(/^DESTROY (\d+) FOES$/, 'KILL $1')
      .replace(/^COLLECT (\d+) COINS$/, 'GRAB $1 COINS')
      .replace(/^COLLECT (\d+) ORBS$/, 'COLLECT $1')
      .replace(/^GRAZE (\d+) LASERS$/, 'GRAZE $1')
      .replace(/^REACH A \u00D7(\d+) COMBO$/, 'COMBO \u00D7$1')
      .replace(/^SURVIVE (\d+) SECONDS$/, 'SURVIVE $1s')
      .replace(/^SURVIVE WAVE (\d+)$/, 'SURVIVE W$1')
      .replace(/^SCORE (\d+) IN ONE RUN$/, 'SCORE $1')
      .replace(/^CLEAR A LEVEL WITH 3 STARS$/, '3-STAR LEVEL');
    var label =
      (done ? '\u2713 ' : '') + txt + '  ' +
      Math.min(m.prog, m.target) + '/' + m.target;
    if (label === this._missionLabel) return;
    this._missionLabel = label;
    if (this.missionText) this.missionText.setText(label);
    if (this.missionText) this.missionText.setColor(done ? '#9dff6b' : '#ffd257');
  };

  GameScene.prototype.showWaveBanner = function (n, isBoss) {
    var t = this.waveBanner;
    this.tweens.killTweensOf(t);
    t.setText(isBoss ? 'BOSS  WAVE ' + n : 'WAVE ' + n)
      .setColor(isBoss ? '#ff2a7a' : '#bdfbff')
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
    t.setText(this.isTouch ? 'DRAG TO FLY  ·  TAP DASH' : 'WASD  ·  SPACE FIRE  ·  SHIFT DASH')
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
    if (this.gBoss) this.gBoss.clear();
    if (this.gHealth) this.gHealth.clear();
    if (this.gBottom) this.gBottom.clear();
    if (!this.hudOn || this.mode === 'over') return;

    var H = this.H;
    var L = this.hudLayout || {};
    var hx = L.healthCardX || 16;
    var hy = L.healthCardY || 78;
    var hw = L.healthCardW || 100;
    var hh = L.healthCardH || 6;
    var bossY = L.bossY || 92;
    var mw = 252;
    var mx = (W - mw) / 2;

    // dark top band keeps the HUD off the play field
    g.fillStyle(0x02030a, 0.62);
    g.fillRect(0, 0, W, 92);
    g.lineStyle(1, COL.cyan, 0.28);
    g.lineBetween(0, 92, W, 92);

    // compact health bar under the HP / LIVES text
    var hpRatio = 1;
    if (this.campaign && this.levelDef) {
      hpRatio = this.levelDef.lives > 0 ? this.hitsLeft / this.levelDef.lives : 0;
    } else if (this.shieldMax > 0) {
      hpRatio = this.shield / this.shieldMax;
    }
    hpRatio = clamp(hpRatio, 0, 1);
    this.gHealth.fillStyle(0x0a1c28, 0.9);
    this.gHealth.fillRoundedRect(hx, hy, hw, hh, 3);
    this.gHealth.lineStyle(1, 0x24566d, 0.6);
    this.gHealth.strokeRoundedRect(hx, hy, hw, hh, 3);
    this.gHealth.fillStyle(hpRatio > 0.5 ? COL.cyan : hpRatio > 0.25 ? COL.gold : COL.laser, 0.95);
    this.gHealth.fillRoundedRect(hx, hy, Math.max(2, hw * hpRatio), hh, 3);

    // top right buttons
    g.fillStyle(0x06131d, 0.75);
    g.fillCircle(W - 72, 28, 18);
    g.lineStyle(1.6, COL.cyan, 0.9);
    g.strokeCircle(W - 72, 28, 18);
    g.fillStyle(0x06131d, 0.75);
    g.fillCircle(W - 28, 28, 18);
    g.lineStyle(1.6, COL.cyan, 0.9);
    g.strokeCircle(W - 28, 28, 18);
    // speaker icon
    g.fillStyle(COL.ice, 0.9);
    g.fillRect(W - 80, 22, 6, 12);
    g.fillTriangle(W - 74, 22, W - 68, 16, W - 68, 34);
    g.lineStyle(1.2, COL.cyan, 0.8);
    g.beginPath();
    g.arc(W - 64, 28, 6, -0.9, 0.9);
    g.strokePath();
    // pause icon
    g.fillStyle(COL.ice, 0.95);
    g.fillRect(W - 33, 20, 4, 16);
    g.fillRect(W - 27, 20, 4, 16);

    // dash button (touch)
    if (this.isTouch && this.mode === 'play') {
      var dReady = this.dashCd <= 0;
      var dcy = H - 70;
      g.fillStyle(0x05131f, 0.55);
      g.fillCircle(62, dcy, 44);
      g.lineStyle(dReady ? 2.8 : 2, dReady ? COL.cyan : 0x1d4a5c, dReady ? 0.95 : 0.6);
      g.strokeCircle(62, dcy, 44);
      if (!dReady) {
        var p = 1 - this.dashCd / DASH_CD;
        g.lineStyle(4, COL.cyan, 0.35);
        g.beginPath();
        g.arc(62, dcy, 49, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p);
        g.strokePath();
      }
      // double arrow icon
      g.lineStyle(2.4, dReady ? COL.ice : 0x6d8798, dReady ? 0.95 : 0.6);
      g.lineBetween(52, dcy + 6, 62, dcy - 8);
      g.lineBetween(62, dcy - 8, 72, dcy + 6);
      g.lineBetween(52, dcy + 14, 62, dcy, 0);
      g.lineBetween(62, dcy, 72, dcy + 14);
    }

    // ---- power-up chips ---------------------------------------------------
    var active = [];
    var keys = ['triple', 'shield', 'magnet', 'slow'];
    for (var i = 0; i < keys.length; i++) {
      if (this.power[keys[i]] > 0) active.push(keys[i]);
    }
    var chipY = (this.boss && this.boss.hp > 0) ? 150 : 106;   // below the phase dots
    var totalW = 0;
    var widths = [];
    for (var i = 0; i < active.length; i++) {
      var chip = this.powerChips[i];
      var def = POWER_DEF[active[i]];
      var secs = Math.ceil(this.power[active[i]]);
      chip.text.setText(def.label + ' ' + secs + 's').setColor(LDD.hex(def.color));
      var cw = chip.text.width + 16;
      widths.push(cw);
      totalW += cw + 6;
    }
    var cx = W / 2 - (totalW - 6) / 2;
    for (var i = 0; i < active.length; i++) {
      var ch = this.powerChips[i];
      var w2 = widths[i];
      gp.fillStyle(0x06131d, 0.75);
      gp.fillRoundedRect(cx, chipY, w2, 18, 9);
      gp.lineStyle(1.2, POWER_DEF[active[i]].color, 0.8);
      gp.strokeRoundedRect(cx, chipY, w2, 18, 9);
      ch.text.setPosition(cx + w2 / 2, chipY + 4.5).setVisible(true);
      cx += w2 + 6;
    }
    for (var i = active.length; i < this.powerChips.length; i++) {
      this.powerChips[i].text.setVisible(false);
    }

    // ---- boss bar ---------------------------------------------------------
    if (this.boss && this.boss.hp > 0) {
      var bw = 252;
      var bx2 = (W - 252) / 2;
      var by2 = bossY + 31;   // pattern name above, phase dots below (piece 34)
      var br = clamp(this.boss.hp / this.boss.maxHp, 0, 1);
      this.gBoss.fillStyle(0x1a0710, 0.9);
      this.gBoss.fillRoundedRect(bx2, by2, bw, 8, 4);
      var bossCol = (this.boss && this.boss.color) ? this.boss.color : COL.laser;
      this.gBoss.fillStyle(bossCol, 0.95);
      this.gBoss.fillRoundedRect(bx2, by2, Math.max(2, bw * br), 8, 4);
      this.gBoss.lineStyle(1, COL.laserSoft, 0.8);
      this.gBoss.strokeRoundedRect(bx2, by2, bw, 8, 4);
      // segmented ticks
      this.gBoss.lineStyle(1, 0x000000, 0.35);
      for (var t = 1; t < 10; t++) {
        var tx = bx2 + bw * (t / 10);
        this.gBoss.lineBetween(tx, by2, tx, by2 + 8);
      }
      // phase thresholds
      if (this.boss && this.boss.phases) {
        this.gBoss.lineStyle(2, 0xffffff, 0.8);
        for (var pp = 0; pp < this.boss.phases.length; pp++) {
          var px = bx2 + bw * this.boss.phases[pp];
          this.gBoss.lineBetween(px, by2 - 2, px, by2 + 10);
        }
      }
      // HP percent text handled by bossText? set in update
      this.bossText.setVisible(true);
    } else {
      this.bossText.setVisible(false);
      if (this.gBoss) this.gBoss.clear();
    }
  };

  GameScene.prototype.updateHudText = function () {
    if (this.mode !== 'play' && this.mode !== 'pause') return;
    this.scoreText.setText(LDD.fmt(this.score));
    // multiplier
    var mult = this.multiplier || 1;
    this.multText.setText('+' + mult + 'X');
    this.multText.setColor(mult >= 5 ? LDD.hex(COL.magenta) : (mult >= 2 ? LDD.hex(COL.gold) : '#5f8ba3'));
    // position beside score
    this.multText.setPosition(this.scoreText.x + this.scoreText.width + 8, this.scoreText.y + 8);

    if (this.campaign) {
      // waveText set by campaign
    } else {
      this.waveText.setText('WAVE ' + this.wave);
    }

    this.coinsText.setText('COINS ' + (this.coinsRun + LDD.profile.coins));
    this.updateMissionText();

    if (this.combo >= 2) {
      this.comboText.setVisible(true);
      this.comboText.setText('\u00D7' + this.multiplier + ' COMBO');
      this.comboText.setColor(LDD.hex(this.multiplier >= 5 ? COL.magenta : COL.orb));
      this.comboText.setScale(1 + Math.min(0.4, (this.multiplier - 1) * 0.07));
    } else {
      this.comboText.setVisible(false);
    }

    // compact health line: lives in campaign, HP in endless and daily
    if (this.campaign && this.levelDef) {
      var d = this.levelDef;
      this.healthText.setText('LIVES ' + (Math.round(this.hitsLeft * 10) / 10) + '/' + d.lives);
      this.healthText.setColor(this.hitsLeft <= 1 ? '#ff8aa6' : '#bdfbff');
    } else {
      var spct = this.shieldMax > 0 ? Math.round((this.shield / this.shieldMax) * 100) : 100;
      this.healthText.setText('HP: ' + spct + '%');
      this.healthText.setColor(spct <= 34 ? '#ff8aa6' : spct <= 66 ? '#ffd257' : '#2ff3ff');
    }
    this.livesText.setVisible(false);
    this.shieldText.setVisible(false);

    this.dashLabel.setVisible(false);
    this.fireLabel.setVisible(false);

    // boss text
    if (this.boss && this.boss.hp > 0) {
      var pct = Math.round(clamp(this.boss.hp / this.boss.maxHp, 0, 1) * 100);
      this.bossText.setText('BOSS ' + (this.campaign && this.levelDef && this.levelDef.bossName ? this.levelDef.bossName : 'DREADNOUGHT') + '  ' + pct + '%');
      this.bossText.setVisible(true);
    }
  };

  GameScene.prototype.showPopup = GameScene.prototype.showPopup;
})(window.LDD);
