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
