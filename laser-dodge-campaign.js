/* ============================================================================
 *  LASER DODGE & DASH — campaign rules
 *  Turns a level record into a run: countdown, kill target, lives, laser
 *  patterns, enemy mix and boss. Endless and daily runs are not touched.
 * ========================================================================== */
window.LDD = window.LDD || {};
(function (LDD) {
  'use strict';
  var W = LDD.W;
  var ROAD = LDD.ROAD;
  var PLAY_TOP = LDD.PLAY_TOP;
  var COL = LDD.COL;
  var MONO = LDD.MONO;
  var clamp = LDD.clamp;
  var laneX = LDD.laneX;
  var GameScene = LDD.GameScene;
  function timeText(t) {
    var s = Math.max(0, Math.ceil(t));
    return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
  }
  /* ------------------------------------------------------------------ HUD --- */
  var DISPLAY = LDD.DISPLAY || 'Orbitron, Arial, sans-serif';
  var UI = LDD.UI || 'Rajdhani, Arial, sans-serif';
  GameScene.prototype.buildCampaignHud = function () {
    var L = this.hudLayout || {};
    var mx = L.missionBoxX || ((W - 252) / 2);
    var my = L.missionBoxY || 62;
    var mw = L.missionBoxW || 252;
    var bossY = L.bossY || 148;
    this.cTimeText = this.add.text(W / 2, 34, 'TIME: 0:45', {
      fontFamily: DISPLAY, fontSize: '12px', fontStyle: 'bold', color: '#2ff3ff'
    }).setOrigin(0.5, 0).setDepth(22).setVisible(false);
    this.cKillText = this.add.text(W / 2, my + 40, 'KILLS 0/10', {
      fontFamily: UI, fontSize: '11px', fontStyle: 'bold', color: '#dff6ff'
    }).setOrigin(0.5, 0).setDepth(22).setVisible(false);
    this.cObjTitle = this.add.text(mx + 14, my + 6, 'MISSION OBJECTIVE', {
      fontFamily: UI, fontSize: '9px', color: '#5f8ba3', fontStyle: 'bold'
    }).setDepth(22).setVisible(false);
    this.cObjLine = this.add.text(W / 2, my + 26, 'ELIMINATE DREADNOUGHT', {
      fontFamily: UI, fontSize: '11px', color: '#ffb800', align: 'center', wordWrap: { width: mw - 24 }
    }).setOrigin(0.5, 0).setDepth(22).setVisible(false);
    this.cLifeText = this.add.text(W - 16, 84, 'LIVES 3/3', {
      fontFamily: UI, fontSize: '10px', color: '#9fc0d4'
    }).setOrigin(1, 0).setDepth(22).setVisible(false);
    this.gCamp = this.add.graphics().setDepth(21);
    this.campItems = [this.cTimeText, this.cKillText, this.cObjTitle, this.cObjLine, this.cLifeText];
  };
  GameScene.prototype.placeCampaignHud = function () {
    if (!this.cTimeText) return;
    var L = this.hudLayout || {};
    var my = L.missionBoxY || 62;
    var mw = L.missionBoxW || 252;
    var mx = L.missionBoxX || ((W - 252) / 2);
    this.cTimeText.setPosition(W / 2, 34);
    this.cKillText.setPosition(W / 2, my + 40);
    this.cObjTitle.setPosition(mx + 14, my + 6);
    this.cObjLine.setPosition(W / 2, my + 26);
    this.cLifeText.setPosition(W - 16, 84);
  };
  GameScene.prototype.updateCampaignHud = function () {
    if (!this.cTimeText) return;
    if (this.mode !== 'play' && this.mode !== 'pause') return;
    var d = this.levelDef;
    if (!d) return;
    this.cTimeText.setText('TIME: ' + timeText(this.timeLeft));
    this.cTimeText.setColor(this.timeLeft <= 10 && this.timeLeft > 0 ? '#ff8aa6' : '#2ff3ff');
    var k = Math.min(this.kills, this.killTarget);
    this.cKillText.setText('KILLS ' + k + ' / ' + this.killTarget);
    this.cKillText.setColor(k >= this.killTarget ? '#9dff6b' : '#dff6ff');
    if (this.cObjLine) {
      this.cObjLine.setText(d.twist ? d.twist : 'CLEAR THE SECTOR');
    }
    this.cLifeText.setText('LIVES ' + this.hitsLeft + '/' + d.lives);
    this.cLifeText.setColor(this.hitsLeft <= 1 ? '#ff8aa6' : '#9fc0d4');
  };
  var baseRenderHud = GameScene.prototype.renderHud;
  GameScene.prototype.renderHud = function () {
    baseRenderHud.call(this);
    if (!this.gCamp) return;
    var g = this.gCamp;
    g.clear();
    if (!this.campaign || !this.hudOn || this.mode === 'over') return;
    // extra kill progress bar drawn by base HUD; nothing more here
  };
  var baseHudText = GameScene.prototype.updateHudText;
  GameScene.prototype.updateHudText = function () {
    baseHudText.call(this);
    if (!this.campaign || !this.levelDef) return;
    this.waveText.setFontSize(14);
    this.waveText.setText('LEVEL ' + this.levelNum + ': ' + this.levelDef.name);
    this.coinsText.setVisible(false);
    this.missionText.setVisible(false);
    this.modeTag.setVisible(false);
    this.updateCampaignHud();
  };
  var baseHudVisible = GameScene.prototype.setHudVisible;
  GameScene.prototype.setHudVisible = function (visible) {
    baseHudVisible.call(this, visible);
    if (this.campItems) {
      for (var i = 0; i < this.campItems.length; i++) {
        this.campItems[i].setVisible(visible && this.campaign);
      }
    }
    if (this.gCamp && !visible) this.gCamp.clear();
  };
  /* -------------------------------------------------------------- hazards --- */
  GameScene.prototype.spawnLevelLaser = function () {
    var d = this.levelDef;
    if (!d) return;
    var pat = d.patterns[Math.floor(this.lrand() * d.patterns.length)];
    var warn = d.warn;
    var self = this;
    function lane(i) {
      self.addHazard({ kind: 'lane', x: laneX(i), warn: warn, fire: 470 });
    }
    if (pat === 'sweep') {
      var fromLeft = this.lrand() < 0.5;
      var len = ROAD.w * 0.34;
      this.addHazard({
        kind: 'sweep',
        x: fromLeft ? ROAD.x + 4 : ROAD.right - len - 4,
        y: this.lrandBetween(this.H * 0.4, this.H - 130),
        len: len,
        dir: fromLeft ? 1 : -1,
        warn: warn,
        fire: 900
      });
    } else if (pat === 'wall') {
      var gap = Math.floor(this.lrand() * 4);
      var gl = ROAD.x + ROAD.w * (gap / 4);
      var gr = ROAD.x + ROAD.w * ((gap + 1) / 4);
      var wy = this.lrandBetween(PLAY_TOP + 130, this.H - 150);
      this.addHazard({ kind: 'sweep', x: ROAD.x + 3, y: wy, len: gl - ROAD.x - 14, dir: 0, warn: warn, fire: 640 });
      this.addHazard({ kind: 'sweep', x: gr + 11, y: wy, len: ROAD.right - gr - 14, dir: 0, warn: warn, fire: 640 });
    } else if (pat === 'twin') {
      var a = Math.floor(this.lrand() * 2);
      lane(a);
      lane(a + 2);
    } else if (pat === 'follow') {
      var h = this.addHazard({ kind: 'lane', x: this.ship.x, warn: warn, fire: 520 });
      h.follow = true;
    } else {
      lane(Math.floor(this.lrand() * 4));
    }
  };
  /* -------------------------------------------------------------- enemies --- */
  GameScene.prototype.spawnLevelEnemy = function () {
    var d = this.levelDef;
    if (!d) return null;
    var mix = d.mix;
    var total = 0;
    var k;
    for (k in mix) if (Object.prototype.hasOwnProperty.call(mix, k)) total += mix[k];
    var roll = this.rand() * total;
    var type = 'scout';
    for (k in mix) {
      if (!Object.prototype.hasOwnProperty.call(mix, k)) continue;
      roll -= mix[k];
      if (roll <= 0) { type = k; break; }
    }
    var e = this.spawnEnemy(type, laneX(Math.floor(this.rand() * 4)));
    e.speed *= d.speed;
    if (type === 'gunship') e.fireCd = d.fireCd * (0.7 + this.rand() * 0.4);
    return e;
  };
  /* ------------------------------------------------------------------ boss -- */
  GameScene.prototype.spawnCampaignBoss = function () {
    var d = this.levelDef;
    if (!d || !d.boss) return;
    this.boss = {
      x: W / 2, y: -90, r: 46,
      hp: d.boss, maxHp: d.boss,
      flash: 0, t: 0,
      shotCd: 1.4, sweepCd: 3.0, ringCd: 4.4, alienCd: 5.0,
      entering: true, final: !!d.final
    };
    this.bossQueued = true;
    this.audio.boss();
    this.cameras.main.flash(200, 70, 10, 30);
    this.showPopup(W / 2, this.H * 0.34, d.final ? 'THE QUEEN INBOUND' : 'DREADNOUGHT INBOUND', COL.laser);
  };
  var baseBoss = GameScene.prototype.updateBoss;
  GameScene.prototype.updateBoss = function (dt) {
    if (!this.campaign) return baseBoss.call(this, dt);
    var b = this.boss;
    if (!b) return;
    var d = this.levelDef;
    b.t += dt;
    b.flash = Math.max(0, b.flash - dt);
    if (b.entering) {
      b.y += (170 - b.y) * Math.min(1, dt * 2.2);
      if (b.y > 162) b.entering = false;
      return;
    }
    var phase = b.hp < b.maxHp * 0.4 ? 1.35 : 1;
    b.x = W / 2 + Math.sin(b.t * (b.final ? 0.75 : 0.55) * phase) * (ROAD.w / 2 - 66);
    b.shotCd -= dt;
    if (b.shotCd <= 0) {
      b.shotCd = (d.bossShot || 1.5) / phase;
      var n = (d.bossFan || 3) + (b.hp < b.maxHp * 0.4 ? 1 : 0);
      var base = Math.atan2(this.ship.y - b.y, this.ship.x - b.x);
      for (var k = 0; k < n; k++) {
        var ang = base + (k - (n - 1) / 2) * 0.17;
        this.foeShoot(b.x, b.y + 26, Math.cos(ang) * 250, Math.sin(ang) * 250);
      }
    }
    b.sweepCd -= dt;
    if (b.sweepCd <= 0) {
      b.sweepCd = b.final ? 2.4 : 3.2;
      this.spawnLaserSweep();
    }
    if (d.bossAliens && this.spawnAlien) {
      b.alienCd -= dt;
      if (b.alienCd <= 0) {
        b.alienCd = 5.4;
        var ax = W / 2 + (this.lrand() - 0.5) * 250;
        this.spawnAlien(this.lrand() < 0.6 ? 'drone' : 'lasher', ax);
        this.audio.alienCharge();
      }
    }
    if (b.final) {
      b.ringCd -= dt;
      if (b.ringCd <= 0) {
        b.ringCd = 4.4;
        for (var r = 0; r < 10; r++) {
          var ra = (Math.PI * 2 * r) / 10 + b.t;
          this.foeShoot(b.x, b.y, Math.cos(ra) * 200, Math.sin(ra) * 200);
        }
        this.audio.tick();
      }
    }
  };
  var baseKillBoss = GameScene.prototype.killBoss;
  GameScene.prototype.killBoss = function () {
    if (!this.campaign) return baseKillBoss.call(this);
    var b = this.boss;
    if (!b) return;
    var d = this.levelDef;
    this.score += 1200 + d.kills * 20;
    this.coinsRun += 10 + this.levelNum * 2;
    this.boom.explode(60, b.x, b.y);
    this.ringPulse(b.x, b.y, COL.ice, 12, 9, 620);
    this.ringPulse(b.x, b.y, COL.gold, 8, 13, 760);
    this.audio.bigBoom();
    LDD.shake(this, 380, 0.012);
    this.cameras.main.flash(240, 90, 20, 50);
    this.showPopup(W / 2, this.H * 0.45, 'DREADNOUGHT DOWN', COL.gold);
    this.kills += d.bossKills || 10;
    this.boss = null;
    this.bossCleared = true;
    if (d.final && LDD.unlockSkin('nova')) {
      this.showPopup(W / 2, this.H * 0.52, 'NOVA SHIP UNLOCKED', COL.violet);
    }
    if (this.kills >= this.killTarget && !this.levelDone) this.campaignWin();
  };
  var baseDrop = GameScene.prototype.maybeDropPower;
  GameScene.prototype.maybeDropPower = function (x, y, chance) {
    if (this.campaign && this.levelDef && this.levelDef.powers === false) return;
    return baseDrop.call(this, x, y, chance);
  };
  /* --------------------------------------------------------------- damage --- */
  var baseDamage = GameScene.prototype.damagePlayer;
  GameScene.prototype.damagePlayer = function (dmg, sx, sy) {
    if (!this.campaign || this.mode !== 'play') return baseDamage.call(this, dmg, sx, sy);
    if (this.invulnMs > 0) return;
    if (this.power.shield > 0) {
      this.invulnMs = 500;
      this.ringPulse(this.ship.x, this.ship.y, COL.cyan, 24, 2.6, 320);
      this.showPopup(this.ship.x, this.ship.y - 34, 'SHIELD', COL.cyan);
      this.audio.hit();
      return;
    }
    this.hitsLeft = Math.max(0, this.hitsLeft - 1);
    this.shield = this.shieldMax * (this.hitsLeft / this.levelDef.lives);
    this.invulnMs = LDD.INVULN * 1000;
    this.borderFlash = 1;
    LDD.shake(this, 220, 0.01);
    this.sparkBurst.explode(14, this.ship.x, this.ship.y);
    this.ringPulse(this.ship.x, this.ship.y, COL.laser, 16, 3.4, 360);
    this.audio.hit();
    this.showPopup(this.ship.x, this.ship.y - 34, '-1 LIFE', COL.laser);
    if (this.hitsLeft <= 0) this.campaignFail('lives');
  };
  var baseDie = GameScene.prototype.die;
  GameScene.prototype.die = function () {
    if (!this.campaign) return baseDie.call(this);
    this.campaignFail('lives');
  };
  /* ------------------------------------------------------------ run update -- */
  GameScene.prototype.updateCampaign = function (dt) {
    if (!this.campaign || this.mode !== 'play' || this.levelDone) return;
    if (this.introT > 0) return;
    var d = this.levelDef;
    if (!d) return;
    this.timeLeft -= dt;
    var secs = Math.ceil(this.timeLeft);
    if (this.timeLeft <= 7 && secs > 0 && secs !== this.lastTick) {
      this.lastTick = secs;
      this.audio.tick();
    }
    if (this.timeLeft <= 0) {
      this.timeLeft = 0;
      this.campaignFail('time');
      return;
    }
    // boss arrives at the start of a boss level
    if (d.boss && !this.boss && !this.bossCleared && !this.bossQueued) {
      this.spawnCampaignBoss();
    }
    // seeker beams track the ship until they fire
    for (var i = 0; i < this.lasers.length; i++) {
      var h = this.lasers[i];
      if (h.follow && !h.fired) {
        h.x += (this.ship.x - h.x) * Math.min(1, dt * 2.4);
        h.x = clamp(h.x, ROAD.x + 8, ROAD.right - 8);
      }
    }
    // hazards
    this.campLaserT -= dt;
    if (this.campLaserT <= 0) {
      this.campLaserT = d.interval * (0.85 + this.lrand() * 0.3);
      if (this.lasers.length < d.maxBeams) this.spawnLevelLaser();
    }
    // enemies
    this.campSpawnT -= dt;
    if (this.campSpawnT <= 0) {
      this.campSpawnT = d.spawnEvery * (0.8 + this.rand() * 0.4);
      if (this.enemies.length < d.maxFoes && !(this.boss && this.boss.entering)) {
        this.spawnLevelEnemy();
      }
    }
    if (this.kills >= this.killTarget && !this.levelDone) this.campaignWin();
  };
  /* ------------------------------------------------------------ win / fail -- */
  GameScene.prototype.campaignWin = function () {
    if (this.levelDone || this.mode !== 'play') return;
    this.levelDone = true;
    this.mode = 'over';
    this.pointer.active = false;
    this.fireHeld = false;
    this.movePointerId = -1;
    this.firePointerId = -1;
    var d = this.levelDef;
    var margin = this.timeLeft / d.time;
    var lost = d.lives - this.hitsLeft;
    var st = lost === 0 && margin >= 0.25 ? 3 : lost <= 1 && margin >= 0.08 ? 2 : 1;
    var first = LDD.recordLevel(this.levelNum, st, this.score, this.timeLeft);
    var reward = 20 + this.levelNum * 4 + st * 10 + (first ? 40 : 0);
    var total = reward + this.coinsRun;
    if (total > 0) LDD.addCoins(total);
    this.levelStars = st;
    this.levelReward = total;
    this.levelFirst = first;
    this.audio.mission();
    this.audio.bigBoom();
    this.ringPulse(this.ship.x, this.ship.y, COL.gold, 26, 6, 620);
    this.boom.explode(26, this.ship.x, this.ship.y);
    this.cameras.main.flash(200, 70, 60, 20);
    this.setHudVisible(false);
    if (typeof this.showLevelResult === 'function') this.showLevelResult(true, '');
    this.drawTop();
  };
  GameScene.prototype.campaignFail = function (reason) {
    if (this.levelDone || this.mode === 'over') return;
    this.levelDone = true;
    this.mode = 'over';
    this.pointer.active = false;
    this.fireHeld = false;
    this.movePointerId = -1;
    this.firePointerId = -1;
    if (this.coinsRun > 0) LDD.addCoins(this.coinsRun);
    var px = this.ship.x;
    var py = this.ship.y;
    this.deathBurst.explode(70, px, py);
    this.ringPulse(px, py, COL.ice, 10, 8, 520);
    this.ship.setVisible(false);
    LDD.shake(this, 360, 0.016);
    this.cameras.main.flash(220, 90, 12, 40);
    this.audio.death();
    this.setHudVisible(false);
    if (typeof this.showLevelResult === 'function') this.showLevelResult(false, reason || 'lives');
    this.drawTop();
  };
  LDD.campaignTimeText = timeText;
})(window.LDD);
