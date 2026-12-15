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

    // layout constants
    var healthCardW = 172;
    var healthCardH = 58;
    var healthCardX = 12;
    var healthCardY = Math.round(H * 0.39);
    var bottomBarW = 252;
    var bottomBarH = 34;
    var bottomBarX = (W - bottomBarW) / 2;
    var bottomBarY = H - 132;
    var missionBoxW = 252;
    var missionBoxH = 78;
    var missionBoxX = (W - missionBoxW) / 2;
    var missionBoxY = 62;
    var levelPanelW = 224;
    var levelPanelH = 52;
    var levelPanelX = (W - levelPanelW) / 2;
    var levelPanelY = 8;
    var bossY = missionBoxY + missionBoxH + 6;

    this.hudLayout = {
      healthCardX: healthCardX, healthCardY: healthCardY, healthCardW: healthCardW, healthCardH: healthCardH,
      bottomBarX: bottomBarX, bottomBarY: bottomBarY, bottomBarW: bottomBarW, bottomBarH: bottomBarH,
      missionBoxX: missionBoxX, missionBoxY: missionBoxY, missionBoxW: missionBoxW, missionBoxH: missionBoxH,
      levelPanelX: levelPanelX, levelPanelY: levelPanelY, levelPanelW: levelPanelW, levelPanelH: levelPanelH,
      bossY: bossY
    };

    this.scoreLabel = this.add.text(18, 10, 'SCORE', {
      fontFamily: U, fontSize: '10px', color: '#5f8ba3', fontStyle: 'bold'
    }).setDepth(22);

    this.scoreText = this.add.text(16, 22, '0', {
      fontFamily: D, fontSize: '34px', color: '#ffffff', fontStyle: 'bold'
    }).setDepth(22);

    this.multText = this.add.text(16, 26, '+1X', {
      fontFamily: D, fontSize: '12px', color: '#ffd257', fontStyle: 'bold'
    }).setDepth(22);

    this.waveText = this.add.text(W / 2, 14, '', {
      fontFamily: D, fontSize: '14px', color: '#ffb800', fontStyle: 'bold'
    }).setOrigin(0.5, 0).setDepth(22).setVisible(false);

    this.modeTag = this.add.text(W / 2, 30, 'DAILY RUN', {
      fontFamily: U, fontSize: '9px', color: '#ff7fb5'
    }).setOrigin(0.5, 0).setDepth(22).setVisible(false);

    this.comboText = this.add.text(W / 2, 44, '', {
      fontFamily: D, fontSize: '13px', color: LDD.hex(COL.orb), fontStyle: 'bold'
    }).setOrigin(0.5, 0).setDepth(22).setVisible(false);

    this.missionText = this.add.text(W / 2, missionBoxY + 26, '', {
      fontFamily: U, fontSize: '11px', color: '#ffb800', align: 'center', wordWrap: { width: missionBoxW - 24 }
    }).setOrigin(0.5, 0).setDepth(22);

    this.coinsText = this.add.text(18, 60, 'COINS 0', {
      fontFamily: U, fontSize: '10px', color: '#e0b44d'
    }).setDepth(22);

    this.healthLabel = this.add.text(healthCardX + 10, healthCardY + 6, 'PLAYER HEALTH', {
      fontFamily: U, fontSize: '9px', color: '#5f8ba3', fontStyle: 'bold'
    }).setDepth(22);

    this.healthText = this.add.text(healthCardX + 10, healthCardY + 24, 'HP: 100% (2 / 2 LIVES)', {
      fontFamily: U, fontSize: '9px', color: '#eafcff'
    }).setDepth(22);

    this.livesText = this.add.text(bottomBarX + 12, bottomBarY + 9, 'LIVES: 2 / 2', {
      fontFamily: D, fontSize: '11px', color: '#eafcff', fontStyle: 'bold'
    }).setDepth(22);

    this.shieldText = this.add.text(bottomBarX + bottomBarW / 2 + 6, bottomBarY + 9, 'SHIELD: 100%', {
      fontFamily: D, fontSize: '11px', color: '#2ff3ff', fontStyle: 'bold'
    }).setDepth(22);

    this.dashLabel = this.add.text(62, H - 52, 'DASH', {
      fontFamily: D, fontSize: '11px', color: '#bdfbff', fontStyle: 'bold'
    }).setOrigin(0.5).setDepth(22).setVisible(false);

    this.fireLabel = this.add.text(W - 62, H - 52, 'FIRE', {
      fontFamily: D, fontSize: '11px', color: '#ffd9e4', fontStyle: 'bold'
    }).setOrigin(0.5).setDepth(22).setVisible(false);

    this.waveBanner = this.add.text(W / 2, H * 0.4, '', {
      fontFamily: D, fontSize: '32px', color: '#bdfbff', fontStyle: 'bold', align: 'center'
    }).setOrigin(0.5).setDepth(23).setVisible(false).setAlpha(0);

    this.bossText = this.add.text(W / 2, bossY, 'BOSS: DREADNOUGHT', {
      fontFamily: D, fontSize: '12px', color: '#ff2a7a', fontStyle: 'bold'
    }).setOrigin(0.5, 0).setDepth(22).setVisible(false);

    this.tutorialText = this.add.text(W / 2, 0, 'DRAG ANYWHERE  \u00B7  HOLD FIRE  \u00B7  TAP DASH', {
      fontFamily: U, fontSize: '10px', color: '#dff6ff',
      backgroundColor: '#06131dcc', padding: { x: 10, y: 6 }, align: 'center'
    }).setOrigin(0.5).setDepth(24).setVisible(false);

    this.powerChips = [];
    var keys = ['triple', 'shield', 'magnet', 'slow'];
    for (var i = 0; i < keys.length; i++) {
      this.powerChips.push({
        key: keys[i],
        text: this.add.text(0, 0, '', {
          fontFamily: U, fontSize: '9px', color: LDD.hex(POWER_DEF[keys[i]].color), fontStyle: 'bold'
        }).setOrigin(0.5, 0).setDepth(22).setVisible(false)
      });
    }

    this.hudItems = [
      this.scoreLabel, this.scoreText, this.multText, this.waveText, this.modeTag,
      this.comboText, this.missionText, this.coinsText,
      this.healthLabel, this.healthText, this.livesText, this.shieldText,
      this.dashLabel, this.fireLabel, this.bossText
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
        fontFamily: D, fontSize: '14px', fontStyle: 'bold', color: '#eafcff'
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
    this.scoreLabel.setPosition(18, 10);
    this.scoreText.setPosition(16, 22);
    this.multText.setPosition(16, 22 + 18);
    this.waveText.setPosition(W / 2, 14);
    this.modeTag.setPosition(W / 2, 30);
    this.comboText.setPosition(W / 2, 44);
    this.missionText.setPosition(W / 2, (L.missionBoxY || 62) + 26);
    this.coinsText.setPosition(18, 60);
    this.healthLabel.setPosition((L.healthCardX || 12) + 10, (L.healthCardY || (H * 0.39)) + 6);
    this.healthText.setPosition((L.healthCardX || 12) + 10, (L.healthCardY || (H * 0.39)) + 24);
    this.livesText.setPosition((L.bottomBarX || ((W - 252) / 2)) + 12, (L.bottomBarY || (H - 132)) + 9);
    this.shieldText.setPosition((L.bottomBarX || ((W - 252) / 2)) + 126, (L.bottomBarY || (H - 132)) + 9);
    this.bossText.setPosition(W / 2, L.bossY || 148);
    this.dashLabel.setPosition(62, H - 52);
    this.fireLabel.setPosition(W - 62, H - 52);
    this.waveBanner.setPosition(W / 2, H * 0.4);
    this.tutorialText.setPosition(W / 2, H - 210);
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
    var label =
      (done ? '\u2713 ' : '') + m.text + '  ' +
      Math.min(m.prog, m.target) + '/' + m.target;
    if (label === this._missionLabel) return;
    this._missionLabel = label;
    if (this.missionText) this.missionText.setText(label);
    if (this.missionText) this.missionText.setColor(done ? '#9dff6b' : '#ffb800');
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
    t.setText(this.isTouch ? 'DRAG ANYWHERE TO FLY  ·  HOLD FIRE' : 'WASD / ARROWS  ·  SPACE FIRE  ·  SHIFT DASH')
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
    var hx = L.healthCardX || 12;
    var hy = L.healthCardY || Math.round(H * 0.39);
    var hw = L.healthCardW || 172;
    var hh = L.healthCardH || 58;
    var bx = L.bottomBarX || ((W - 252) / 2);
    var by = L.bottomBarY || (H - 132);
    var bw = L.bottomBarW || 252;
    var bh = L.bottomBarH || 34;
    var mx = L.missionBoxX || ((W - 252) / 2);
    var my = L.missionBoxY || 62;
    var mw = L.missionBoxW || 252;
    var mh = L.missionBoxH || 78;
    var px = L.levelPanelX || ((W - 224) / 2);
    var py = L.levelPanelY || 8;
    var pw = L.levelPanelW || 224;
    var ph = L.levelPanelH || 52;
    var bossY = L.bossY || 148;

    // level panel
    cutRect(g, px, py, pw, ph, 8, 0x02030a, 0.72, COL.cyan, 0.9, 1.2);
    // mission objective box (gold border)
    cutRect(g, mx, my, mw, mh, 8, 0x02030a, 0.72, COL.gold, 0.85, 1.2);
    // header line inside mission box
    g.lineStyle(1, COL.gold, 0.35);
    g.lineBetween(mx + 10, my + 20, mx + mw - 10, my + 20);

    // checkbox icon
    g.lineStyle(1.4, COL.gold, 0.9);
    g.strokeRect(mx + 12, my + 26, 10, 10);
    g.lineStyle(1.6, COL.orb, 0.9);
    g.lineBetween(mx + 14, my + 31, mx + 17, my + 34);
    g.lineBetween(mx + 17, my + 34, mx + 21, my + 28);

    // mission progress bar
    var barX = mx + 12;
    var barY = my + mh - 14;
    var barW = mw - 24;
    var barH = 6;
    g.fillStyle(0x0a1c28, 0.85);
    g.fillRoundedRect(barX, barY, barW, barH, 3);
    g.lineStyle(1, 0x24566d, 0.6);
    g.strokeRoundedRect(barX, barY, barW, barH, 3);
    var mr = 0;
    if (this.campaign && this.levelDef) {
      mr = clamp(this.kills / Math.max(1, this.killTarget), 0, 1);
    } else if (this.mission) {
      mr = clamp(this.mission.prog / Math.max(1, this.mission.target), 0, 1);
    }
    var mc = mr >= 1 ? COL.orb : COL.cyan;
    g.fillStyle(mc, 0.95);
    g.fillRoundedRect(barX, barY, Math.max(2, barW * mr), barH, 3);

    // player health card
    cutRect(this.gHealth, hx, hy, hw, hh, 8, 0x02030a, 0.72, COL.cyan, 0.85, 1.2);
    // heart icon
    this.gHealth.fillStyle(COL.laser, 0.9);
    this.gHealth.fillCircle(hx + hw - 26, hy + 16, 5);
    this.gHealth.fillCircle(hx + hw - 16, hy + 16, 5);
    this.gHealth.fillTriangle(hx + hw - 31, hy + 19, hx + hw - 11, hy + 19, hx + hw - 21, hy + 30);
    // shield icon
    this.gHealth.lineStyle(1.4, COL.cyan, 0.9);
    this.gHealth.beginPath();
    this.gHealth.moveTo(hx + hw - 26, hy + 34);
    this.gHealth.lineTo(hx + hw - 16, hy + 34);
    this.gHealth.lineTo(hx + hw - 14, hy + 42);
    this.gHealth.lineTo(hx + hw - 21, hy + 46);
    this.gHealth.lineTo(hx + hw - 28, hy + 42);
    this.gHealth.closePath();
    this.gHealth.strokePath();

    // bottom bar
    cutRect(this.gBottom, bx, by, bw, bh, 8, 0x02030a, 0.72, COL.cyan, 0.85, 1.2);
    // divider
    this.gBottom.lineStyle(1, COL.cyan, 0.3);
    this.gBottom.lineBetween(bx + bw / 2, by + 6, bx + bw / 2, by + bh - 6);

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

    // clock icon in level panel
    g.lineStyle(1.4, COL.cyan, 0.8);
    g.strokeCircle(W / 2 - 58, 38, 7);
    g.lineStyle(1.4, COL.cyan, 0.9);
    g.lineBetween(W / 2 - 58, 38, W / 2 - 58, 33);
    g.lineBetween(W / 2 - 58, 38, W / 2 - 54, 38);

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
    var chipY = H - 170;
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
      var bw = mw;
      var bx2 = mx;
      var by2 = bossY + 18;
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
    this.multText.setPosition(this.scoreText.x + this.scoreText.width + 8, this.scoreText.y + 18);

    if (this.campaign) {
      // waveText set by campaign
    } else {
      this.waveText.setText('WAVE ' + this.wave);
    }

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

    // health / bottom bar texts
    var H = this.H;
    if (this.campaign && this.levelDef) {
      var d = this.levelDef;
      var hpPct = d.lives > 0 ? Math.round((this.hitsLeft / d.lives) * 100) : 0;
      this.healthText.setText('HP: ' + hpPct + '% (' + this.hitsLeft + ' / ' + d.lives + ' LIVES)');
      this.livesText.setText('LIVES: ' + this.hitsLeft + ' / ' + d.lives);
      var shPct = d.lives > 0 ? Math.round((this.hitsLeft / d.lives) * 100) : 0;
      this.shieldText.setText('SHIELD: ' + shPct + '%');
    } else {
      var spct = this.shieldMax > 0 ? Math.round((this.shield / this.shieldMax) * 100) : 100;
      this.healthText.setText('HP: ' + spct + '% (SHIELD)');
      this.livesText.setText('LIVES: 3 / 3');
      this.shieldText.setText('SHIELD: ' + spct + '%');
    }

    this.dashLabel.setVisible(this.isTouch && this.mode === 'play');
    this.fireLabel.setVisible(false);

    // boss text
    if (this.boss && this.boss.hp > 0) {
      var pct = Math.round(clamp(this.boss.hp / this.boss.maxHp, 0, 1) * 100);
      this.bossText.setText('BOSS: ' + (this.campaign && this.levelDef && this.levelDef.bossName ? this.levelDef.bossName : 'DREADNOUGHT') + '   HP ' + pct + '%');
      this.bossText.setVisible(true);
    }
  };

  GameScene.prototype.showPopup = GameScene.prototype.showPopup;
})(window.LDD);
