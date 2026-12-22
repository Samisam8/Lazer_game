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
    var my = L.missionBoxY || 54;
    var mw = L.missionBoxW || 120;
    var bossY = L.bossY || 92;
    this.cTimeText = this.add.text(W / 2, 26, '0:45', {
      fontFamily: DISPLAY, fontSize: '19px', fontStyle: 'bold', color: '#2ff3ff'
    }).setOrigin(0.5, 0).setDepth(22).setVisible(false);
    this.cKillText = this.add.text(W / 2, my, 'KILLS 0/10', {
      fontFamily: UI, fontSize: '15px', fontStyle: 'bold', color: '#ffd257'
    }).setOrigin(0.5, 0).setDepth(22).setVisible(false);
    this.cObjTitle = this.add.text(0, -100, '', {
      fontFamily: UI, fontSize: '10px', color: '#5f8ba3', fontStyle: 'bold'
    }).setDepth(22).setVisible(false);
    this.cObjLine = this.add.text(0, -100, '', {
      fontFamily: UI, fontSize: '12px', color: '#ffb800', align: 'center', wordWrap: { width: mw - 24 }
    }).setOrigin(0.5, 0).setDepth(22).setVisible(false);
    this.cLifeText = this.add.text(0, -100, '', {
      fontFamily: UI, fontSize: '12px', color: '#9fc0d4'
    }).setOrigin(1, 0).setDepth(22).setVisible(false);
    this.gCamp = this.add.graphics().setDepth(21);
    this.campItems = [this.cTimeText, this.cKillText, this.cObjTitle, this.cObjLine, this.cLifeText];
  };
  GameScene.prototype.placeCampaignHud = function () {
    if (!this.cTimeText) return;
    var L = this.hudLayout || {};
    var my = L.missionBoxY || 54;
    var mw = L.missionBoxW || 120;
    var mx = L.missionBoxX || ((W - 252) / 2);
    this.cTimeText.setPosition(W / 2, 26);
    this.cKillText.setPosition(W / 2, my);
    this.cObjTitle.setPosition(0, -100);
    this.cObjLine.setPosition(0, -100);
    this.cLifeText.setPosition(0, -100);
  };
  GameScene.prototype.updateCampaignHud = function () {
    if (!this.cTimeText) return;
    if (this.mode !== 'play' && this.mode !== 'pause') return;
    var d = this.levelDef;
    if (!d) return;
    this.cTimeText.setText(timeText(this.timeLeft));
    this.cTimeText.setColor(this.timeLeft <= 10 && this.timeLeft > 0 ? '#ff8aa6' : '#2ff3ff');
    var k = Math.min(this.kills, this.killTarget);
    this.cKillText.setText('KILLS ' + k + '/' + this.killTarget);
    this.cKillText.setColor(k >= this.killTarget ? '#9dff6b' : '#ffd257');
    if (this.cObjLine) this.cObjLine.setText('');
    this.cLifeText.setText('');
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
    this.waveText.setFontSize(18);
    this.waveText.setText('LEVEL ' + this.levelNum);
    this.coinsText.setVisible(true);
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
  GameScene.prototype.bossKeyForLevel = function (n) {
    if (n === 20) return 'ignis';
    if (n === 30) return 'cryo';
    if (n === 40) return 'bio';
    if (n === 50) return 'volt';
    if (n === 60) return 'void';
    if (n === 70) return 'medusa';
    if (n === 80) return 'chrono';
    if (n === 90) return 'kraken';
    if (n === 100) return 'fortress';
    if (n === 110) return 'omega';
    return 'dread';
  };
  LDD.BOSS_NAMES = {
    ignis: 'IGNIS CORE', cryo: 'CRYOLITH', bio: 'BIO-MATRIARCH', volt: 'VOLT TITAN',
    void: 'VOID SINGULARITY', medusa: 'NEBULA MEDUSA', chrono: 'CHRONO SPHINX',
    kraken: 'ABYSSAL KRAKEN', fortress: 'OBLIVION FORTRESS', omega: 'OMEGA SERAPH',
    dread: 'DREADNOUGHT'
  };
  LDD.BOSS_COLORS = {
    ignis: 0xff9a3c, cryo: 0xbdfbff, bio: 0x9dff6b, volt: 0xffd257,
    void: 0xb47bff, medusa: 0xff6ad5, chrono: 0xffd257, kraken: 0x35e0c0,
    fortress: 0x9fc0d4, omega: 0xffffff, dread: 0xff2d55
  };
  GameScene.prototype.spawnCampaignBoss = function () {
    var d = this.levelDef;
    if (!d || !d.boss) return;
    var key = this.bossKeyForLevel(this.levelNum);
    var name = LDD.BOSS_NAMES[key] || 'DREADNOUGHT';
    d.bossName = name;
    var phases = key === 'omega' ? [0.66, 0.33] : [0.5];
    this.boss = {
      x: W / 2, y: -90, r: key === 'fortress' ? 52 : 46,
      hp: d.boss, maxHp: d.boss,
      flash: 0, t: 0,
      shotCd: 1.4, sweepCd: 3.0, ringCd: 4.4, alienCd: 5.0,
      lightningCd: 2.6, pullCd: 0, slowCd: 4.0, armCd: 2.2,
      entering: true, final: !!d.final,
      key: key, name: name, phase: 1, phases: phases,
      color: LDD.BOSS_COLORS[key] || COL.laser
    };
    this.bossQueued = true;
    this.audio.boss();
    this.cameras.main.flash(200, 70, 10, 30);
    this.showPopup(W / 2, this.H * 0.34, name + ' INBOUND', this.boss.color);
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
    // phase from HP
    var ratio = b.hp / b.maxHp;
    var newPhase = 1;
    if (b.phases.indexOf(0.66) >= 0 || b.phases.indexOf(0.33) >= 0) {
      if (ratio <= 0.33) newPhase = 3;
      else if (ratio <= 0.66) newPhase = 2;
    } else {
      if (ratio <= 0.5) newPhase = 2;
    }
    if (newPhase !== b.phase) {
      b.phase = newPhase;
      this.showPopup(W / 2, this.H * 0.3, b.name + ' PHASE ' + b.phase, b.color);
      this.audio.wave();
      this.cameras.main.flash(120, 60, 30, 10);
    }
    var ph = b.phase;
    var speedMul = 1 + (ph - 1) * 0.18;
    var moveAmp = ROAD.w / 2 - 66;
    if (b.key === 'void' || b.key === 'omega') moveAmp = ROAD.w / 2 - 90;
    b.x = W / 2 + Math.sin(b.t * (0.55 + (ph - 1) * 0.12) * speedMul) * moveAmp;

    // gravity pull for void/omega
    if (b.key === 'void' || b.key === 'omega') {
      var pdx = b.x - this.ship.x;
      var pdy = b.y - this.ship.y;
      var pdd = Math.max(1, Math.hypot(pdx, pdy));
      if (pdd < 260) {
        this.ship.x += (pdx / pdd) * 26 * dt;
        this.ship.y += (pdy / pdd) * 26 * dt;
      }
    }
    // chrono slow for chrono/omega
    if (b.key === 'chrono' || b.key === 'omega') {
      b.slowCd -= dt;
      if (b.slowCd <= 0) {
        b.slowCd = ph === 3 ? 3.2 : 4.6;
        this.hitSlowT = Math.max(this.hitSlowT, 1.2);
        this.showPopup(W / 2, this.H * 0.4, 'TIME SLOW', 0xffd257);
      }
    }

    var fanBase = d.bossFan || 3;
    var n = fanBase + (ph - 1);
    b.shotCd -= dt;
    if (b.shotCd <= 0) {
      b.shotCd = Math.max(0.5, (d.bossShot || 1.5) - (ph - 1) * 0.25);
      var base = Math.atan2(this.ship.y - b.y, this.ship.x - b.x);
      var spread = 0.17;
      if (b.key === 'bio') spread = 0.22;
      if (b.key === 'medusa') spread = 0.2;
      for (var k = 0; k < n; k++) {
        var ang = base + (k - (n - 1) / 2) * spread;
        var sp = 250 + (ph - 1) * 20;
        this.foeShoot(b.x, b.y + 26, Math.cos(ang) * sp, Math.sin(ang) * sp, true);
      }
      // extra shots per boss type
      if (b.key === 'ignis' && ph >= 2) {
        // ring of fire
        for (var rf = 0; rf < 8; rf++) {
          var ra = (Math.PI * 2 * rf) / 8 + b.t;
          this.foeShoot(b.x, b.y, Math.cos(ra) * 180, Math.sin(ra) * 180, true);
        }
      }
      if (b.key === 'cryo') {
        // freeze shots already via foeShot? mark last shots freeze
        for (var fs = this.foeShots.length - n; fs < this.foeShots.length; fs++) {
          if (this.foeShots[fs]) this.foeShots[fs].freeze = true;
        }
      }
      if (b.key === 'bio' || b.key === 'omega') {
        if (this.enemies.length < 4 && this.spawnAlien) {
          var ax = W / 2 + (this.lrand() - 0.5) * 220;
          this.spawnAlien(this.lrand() < 0.7 ? 'viper' : 'hornet', ax);
        }
      }
      if (b.key === 'volt' || b.key === 'omega') {
        // lightning telegraph handled by lightningCd
      }
      if (b.key === 'kraken' || b.key === 'omega') {
        // wide arm sweeps handled by armCd
      }
      if (b.key === 'fortress' && ph >= 2) {
        // side cannons
        this.foeShoot(ROAD.x + 20, b.y + 10, 0, 260, true);
        this.foeShoot(ROAD.right - 20, b.y + 10, 0, 260, true);
      }
    }

    // sweeps
    b.sweepCd -= dt;
    if (b.sweepCd <= 0) {
      b.sweepCd = Math.max(2.2, (b.final ? 3.0 : 4.0) - (ph - 1) * 0.3);
      this.spawnLaserSweep();
      if (b.key === 'kraken' || b.key === 'omega') {
        // extra sweep
        this.spawnLaserSweep();
      }
    }

    // aliens
    if (d.bossAliens || b.key === 'bio' || b.key === 'omega') {
      b.alienCd -= dt;
      if (b.alienCd <= 0) {
        b.alienCd = Math.max(2.8, 5.4 - (ph - 1) * 0.8);
        var ax2 = W / 2 + (this.lrand() - 0.5) * 250;
        var alienType = 'viper';
        if (b.key === 'bio' || b.key === 'omega') alienType = this.lrand() < 0.5 ? 'swarmer' : 'hornet';
        else alienType = this.lrand() < 0.6 ? 'drone' : 'lasher';
        if (this.spawnAlien) this.spawnAlien(alienType, ax2);
        this.audio.alienCharge();
      }
    }

    // volt lightning
    if (b.key === 'volt' || b.key === 'omega') {
      b.lightningCd -= dt;
      if (b.lightningCd <= 0) {
        b.lightningCd = Math.max(2.0, 3.4 - (ph - 1) * 0.4);
        var lx = clamp(this.ship.x + (this.lrand() - 0.5) * 60, ROAD.x + 12, ROAD.right - 12);
        this.addHazard({ kind: 'lane', x: lx, warn: 650, fire: 260 });
        if (ph >= 2) {
          var lx2 = clamp(lx + (this.lrand() < 0.5 ? -60 : 60), ROAD.x + 12, ROAD.right - 12);
          this.addHazard({ kind: 'lane', x: lx2, warn: 750, fire: 260 });
        }
        this.audio.tick();
      }
    }

    // kraken arms: wide sweeps at edges
    if (b.key === 'kraken' || b.key === 'omega') {
      b.armCd -= dt;
      if (b.armCd <= 0) {
        b.armCd = Math.max(1.8, 2.8 - (ph - 1) * 0.3);
        var yarm = this.lrandBetween(this.H * 0.45, this.H * 0.75);
        var len = ROAD.w * 0.42;
        this.addHazard({ kind: 'sweep', x: ROAD.x + 4, y: yarm, len: len, dir: 1, warn: 700, fire: 900 });
        this.addHazard({ kind: 'sweep', x: ROAD.right - len - 4, y: yarm + 120, len: len, dir: -1, warn: 820, fire: 900 });
      }
    }

    // omega final ring
    if (b.key === 'omega') {
      b.ringCd -= dt;
      if (b.ringCd <= 0) {
        b.ringCd = Math.max(3.0, 5.4 - (ph - 1) * 0.6);
        for (var r = 0; r < 12; r++) {
          var ra = (Math.PI * 2 * r) / 12 + b.t;
          this.foeShoot(b.x, b.y, Math.cos(ra) * 200, Math.sin(ra) * 200, true);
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
    this.showPopup(W / 2, this.H * 0.45, (b.name || 'BOSS') + ' DOWN', COL.gold);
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
    // a boss level is won only after its boss goes down (killBoss adds the
    // boss kills and then calls campaignWin itself)
    if (this.kills >= this.killTarget && !this.levelDone && (!d.boss || this.bossCleared)) this.campaignWin();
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
    var first = LDD.recordLevel(this.levelNum, st, this.score, this.timeLeft, this.crazy ? 1 : 0);
    var reward = 20 + this.levelNum * 4 + st * 10 + (first ? 40 : 0);
    var total = reward + this.coinsRun;
    if (LDD.coinBonus) total = LDD.coinBonus(total);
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
    if (LDD.coinBonus) this.coinsRun = LDD.coinBonus(this.coinsRun);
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
