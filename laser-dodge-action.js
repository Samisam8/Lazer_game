/* ============================================================================
 *  LASER DODGE & DASH — orbs, combo, missions, waves, hits and death
 *  The scoring layer: energy orbs (with a rare golden one), the combo
 *  multiplier, kill rewards, mission progress, wave escalation with a boss
 *  every fifth wave, close-call bonuses and the end-of-run payout.
 *  Kills and boss hits also feed the feel layer (score text, shake, hit-stop).
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var HIT_R = LDD.HIT_R;
  var BEAM_HALF = 8.5;
  var ROAD = LDD.ROAD;
  var COL = LDD.COL;
  var clamp = LDD.clamp;
  var laneX = LDD.laneX;
  var distToSegment = LDD.distToSegment;
  var GameScene = LDD.GameScene;

  GameScene.prototype.clearEntities = function () {
    this.lasers.length = 0;
    this.orbs.length = 0;
    this.shots.length = 0;
    this.enemies.length = 0;
    this.foeShots.length = 0;
    this.powers.length = 0;
    this.boss = null;
  };

  /* ---------------------------------------------------------------- ORBS --- */

  GameScene.prototype.spawnOrb = function () {
    var gold = this.goldCount < 1 && this.rand() < LDD.GOLD_CHANCE;
    var lane = Math.floor(this.rand() * 4);
    this.orbs.push({
      x: clamp(laneX(lane) + this.randBetween(-18, 18), ROAD.x + 22, ROAD.right - 22),
      y: -18,
      r: gold ? 11 : 9,
      seed: this.rand() * 10,
      vy: this.randBetween(80, 115),
      gold: gold
    });
    if (gold) this.goldCount++;
  };

  GameScene.prototype.updateOrbs = function (dt) {
    var noMag = this.campaign && this.levelDef && this.levelDef.noMagnet;
    var pull = noMag ? 0 : LDD.magnetRadius() + (this.power.magnet > 0 ? 190 : 0);

    for (var i = this.orbs.length - 1; i >= 0; i--) {
      var o = this.orbs[i];
      o.y += o.vy * dt;

      if (pull > 0) {
        var dx = this.ship.x - o.x;
        var dy = this.ship.y - o.y;
        var d = Math.hypot(dx, dy);
        if (d < pull && d > 1) {
          o.x += (dx / d) * 260 * dt;
          o.y += (dy / d) * 260 * dt;
        }
      }

      if (o.y > this.H + 24) {
        if (o.gold) this.goldCount = Math.max(0, this.goldCount - 1);
        this.orbs.splice(i, 1);
        continue;
      }

      if (Math.hypot(o.x - this.ship.x, o.y - this.ship.y) < HIT_R + o.r + 12) {
        if (o.gold) this.goldCount = Math.max(0, this.goldCount - 1);
        this.orbs.splice(i, 1);
        this.collectOrb(o);
      }
    }
  };

  GameScene.prototype.collectOrb = function (orb) {
    this.addCombo();
    var base = orb.gold ? 10 * LDD.GOLD_MULT : 10;
    var gain = Math.round(base * this.multiplier);
    this.score += gain;

    if (orb.gold) {
      this.boom.explode(16, orb.x, orb.y);
      this.ringPulse(orb.x, orb.y, COL.gold, 12, 4.5, 460);
      this.showPopup(orb.x, orb.y - 16, '+' + gain + ' GOLD', COL.gold);
      this.borderFlash = Math.max(this.borderFlash, 0.7);
      this.coinsRun += 2;
    } else {
      this.pickBurst.explode(8, orb.x, orb.y);
      this.ringPulse(orb.x, orb.y, COL.orb, 10, 3, 340);
      this.showPopup(orb.x, orb.y - 14, '+' + gain, COL.orb);
      this.borderFlash = Math.max(this.borderFlash, 0.3);
    }

    this.audio.orb(this.combo, !!orb.gold);
    this.addMissionProgress('orbs', 1);
  };

  /* --------------------------------------------------------------- COMBO --- */

  GameScene.prototype.addCombo = function () {
    var before = this.multiplier;
    this.combo += 1;
    this.comboTimer = LDD.COMBO_WINDOW;
    this.multiplier = Math.min(
      LDD.COMBO_MAX,
      1 + Math.floor(this.combo / LDD.COMBO_STEP)
    );
    if (this.multiplier > before) {
      this.showPopup(this.ship.x, this.ship.y - 40, '\u00D7' + this.multiplier, COL.orb);
      this.audio.coin();
    }
  };

  GameScene.prototype.updateCombo = function (dt) {
    if (this.combo <= 0) return;
    this.comboTimer -= dt * 1000;
    if (this.comboTimer <= 0) {
      this.combo = 0;
      this.comboTimer = 0;
      this.multiplier = 1;
    }
  };

  /* ------------------------------------------------------------- SPAWNING --- */

  GameScene.prototype.updateSpawning = function (dt) {
    if (this.pausedSpawn > 0) this.pausedSpawn -= dt;

    // ---- enemies ---------------------------------------------------------
    if (!this.boss && this.pausedSpawn <= 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        var base = Math.max(0.72, 1.75 - this.wave * 0.09);
        this.spawnTimer = base * this.randBetween(0.85, 1.25);
        if (this.enemies.length < 7) this.spawnEnemy(this.pickEnemyType());
      }
    }

    // ---- lasers ----------------------------------------------------------
    this.laserTimer -= dt;
    if (this.laserTimer <= 0) {
      this.laserTimer = this.spawnInterval * this.randBetween(0.9, 1.3);
      if (this.lasers.length < this.maxLasers) this.spawnLaserPattern();
    }

    // ---- orbs ------------------------------------------------------------
    this.orbTimer -= dt;
    if (this.orbTimer <= 0) {
      if (this.orbs.length < 4) {
        this.spawnOrb();
        this.orbTimer = this.randBetween(0.9, 1.6);
      } else {
        this.orbTimer = 0.5;
      }
    }
  };

  GameScene.prototype.pickEnemyType = function () {
    if (this.wave <= 1 || this.runTime < 25) return 'viper';
    var r = this.rand();
    if (this.wave >= 4) {
      if (this.wave >= 6 && r < 0.14) return 'cruiser';
      if (r < 0.32) return 'phantom';
      if (r < 0.52) return 'hornet';
    }
    if (this.wave < 3) return r < 0.68 ? 'viper' : 'stinger';
    if (r < 0.45) return 'viper';
    if (r < 0.78) return 'stinger';
    return 'mantis';
  };

  /* ------------------------------------------------------------ MISSIONS --- */

  GameScene.prototype.addMissionProgress = function (kind, amount) {
    var m = this.mission;
    if (!m || m.prog >= m.target || m.type !== kind) return;
    m.prog = Math.min(m.target, m.prog + amount);
    this.updateMissionText();
  };

  GameScene.prototype.updateMissions = function () {
    var m = this.mission;
    if (!m) return;
    if (m.type === 'score') m.prog = Math.min(m.target, this.score);
    if (m.type === 'wave') m.prog = Math.min(m.target, this.wave);
    if (m.prog >= m.target) this.completeMission();
    else this.updateMissionText();
  };

  GameScene.prototype.completeMission = function () {
    var m = this.mission;
    if (!m || m.prog < m.target) return;

    this.missionDone++;
    this.score += 250;
    LDD.addCoins(m.coins);
    this.audio.mission();
    this.borderFlash = 1;
    this.ringPulse(this.ship.x, this.ship.y, COL.gold, 22, 5, 520);
    this.showPopup(W / 2, this.H * 0.42, 'MISSION DONE  +250  +' + m.coins + 'c', COL.gold);
    this.cameras.main.flash(150, 70, 60, 10);

    if (this.missionDone < LDD.MISSION_MAX) {
      var nextBest = this.weekly ? (this.weeklyBest || 0) : (this.daily ? this.dailyBest : this.best);
      this.mission = LDD.makeMission(nextBest, m.type);
      this.lastMission = this.mission.type;
      this.updateMissionText();
    } else {
      this.mission = null;
      this.missionText.setText('ALL MISSIONS DONE  +' + m.coins + ' COINS');
      this.missionText.setColor('#9dff6b');
    }
  };

  /* ---------------------------------------------------------------- WAVES --- */

  GameScene.prototype.updateWaves = function (dt) {
    if (this.campaign || this.boss) return;

    this.waveTimer -= dt;
    if (this.waveTimer > 0) return;

    this.waveTimer = LDD.WAVE_TIME;
    this.wave++;
    if (this.wave % 5 === 0) {
      this.spawnBoss();
    } else {
      this.showWaveBanner(this.wave, false);
      this.audio.wave();
      this.borderFlash = 1;
      this.cameras.main.flash(140, 24, 50, 80);
    }
  };

  /* ----------------------------------------------------------- COLLISIONS --- */

  GameScene.prototype.hitEnemy = function (e, dmg) {
    e.hp -= dmg;
    e.flash = 0.12;
    this.sparkBurst.explode(3, e.x, e.y);
    if (e.hp <= 0) this.onKill(e);
  };

  GameScene.prototype.onKill = function (e) {
    var i = this.enemies.indexOf(e);
    if (i >= 0) this.enemies.splice(i, 1);

    var gain = Math.round(e.points * this.multiplier);
    this.score += gain;
    this.kills++;
    this.addCombo();
    this.addMissionProgress('kills', 1);

    var coins = Math.floor(e.coin);
    if (this.rand() < e.coin - coins) coins++;
    this.coinsRun += coins;

    this.boom.explode(e.type === 'gunship' ? 20 : 11, e.x, e.y);
    this.ringPulse(e.x, e.y, e.type === 'gunship' ? COL.laser : COL.magenta, 10, 3, 320);
    this.showScore(e.x, e.y - 12, gain);
    this.audio.boom();
    this.maybeDropPower(e.x, e.y, e.drop);

    if (this.kills > 0 && this.kills % 10 === 0) {
      this.showPopup(W / 2, this.H * 0.55, '\u00D7' + this.multiplier + '  STREAK', COL.gold);
      LDD.shake(this, 130, 0.004);
      this.audio.fever();
    }
  };

  GameScene.prototype.killBoss = function () {
    var b = this.boss;
    if (!b) return;

    var gain = Math.round(1500 * this.multiplier);
    this.score += gain;
    var coins = 25 + this.wave * 3;
    this.coinsRun += coins;

    this.boom.explode(60, b.x, b.y);
    this.ringPulse(b.x, b.y, COL.ice, 12, 9, 620);
    this.ringPulse(b.x, b.y, COL.gold, 8, 13, 760);
    this.audio.bigBoom();
    LDD.shake(this, 380, 0.012);
    this.cameras.main.flash(240, 90, 20, 50);
    this.showPopup(W / 2, this.H * 0.45, 'DREADNOUGHT DOWN  +' + gain, COL.gold);

    this.maybeDropPower(b.x - 30, b.y, 1);
    this.maybeDropPower(b.x + 30, b.y, 1);
    this.boss = null;

    if (LDD.unlockSkin('nova')) {
      this.showPopup(W / 2, this.H * 0.5, 'NOVA SHIP UNLOCKED', COL.violet);
    }
    this.pausedSpawn = 1.2;
  };

  GameScene.prototype.checkHits = function () {
    var i, j;
    var px = this.ship.x;
    var py = this.ship.y;

    // ---- player shots vs enemies and boss --------------------------------
    for (i = this.shots.length - 1; i >= 0; i--) {
      var s = this.shots[i];
      var hit = false;

      for (j = this.enemies.length - 1; j >= 0; j--) {
        var e = this.enemies[j];
        if (Math.hypot(s.x - e.x, s.y - e.y) < e.r + (s.hr || 6)) {
          if (e.shieldHp > 0) {
            e.shieldHp--;
            e.flash = 0.12;
            this.sparkBurst.explode(3, e.x, e.y);
            hit = true;
            break;
          }
          this.hitEnemy(e, s.dmg || 1);
          hit = true;
          break;
        }
      }

      if (!hit && this.boss && this.boss.hp > 0) {
        var b = this.boss;
        if (Math.abs(s.x - b.x) < 40 + ((s.hr || 6) - 6) && Math.abs(s.y - b.y) < 42 + ((s.hr || 6) - 6)) {
          b.hp -= (s.dmg || 1);
          b.flash = 0.1;
          if (this.bossPhaseBreak) this.bossPhaseBreak();
          if (b.hp > 0) LDD.shake(this, 70, 0.004);
          if (this.hitStop) this.hitStop(34);
          this.sparkBurst.explode(3, s.x, s.y);
          if (b.hp <= 0) this.killBoss();
          hit = true;
        }
      }

      if (hit) this.shots.splice(i, 1);
    }

    // ---- enemy body vs ship ----------------------------------------------
    for (j = this.enemies.length - 1; j >= 0; j--) {
      var en = this.enemies[j];
      if (en.attached) continue;
      if (Math.hypot(px - en.x, py - en.y) < en.r + HIT_R) {
        if (en.type === 'leech') {
          en.attached = true;
          this.damagePlayer(LDD.HIT_DMG, en.x, en.y);
          break;
        }
        this.hitEnemy(en, 99);
        this.damagePlayer(LDD.HIT_DMG, en.x, en.y);
        break;
      }
    }

    // ---- enemy shots ------------------------------------------------------
    for (i = this.foeShots.length - 1; i >= 0; i--) {
      var f = this.foeShots[i];
      if (Math.hypot(px - f.x, py - f.y) < f.r + HIT_R + 2) {
        if (f.freeze) this.hitSlowT = Math.max(this.hitSlowT, 1);
        if (f.web) this.webT = Math.max(this.webT, 0.8);
        this.foeShots.splice(i, 1);
        this.damagePlayer(LDD.HIT_DMG, f.x, f.y);
        break;
      }
    }

    if (this.invulnMs > 0) return;

    // ---- live lasers ------------------------------------------------------
    for (i = 0; i < this.lasers.length; i++) {
      var h = this.lasers[i];
      if (!h.fired || h.fire <= 0) continue;

      var seg = this.hazardSeg(h);
      var d = distToSegment(px, py, seg.x1, seg.y1, seg.x2, seg.y2);
      var hitDist = HIT_R + BEAM_HALF;

      if (d < hitDist) {
        this.damagePlayer(LDD.HIT_DMG, px, py);
        return;
      }
      if (d < hitDist + LDD.NEAR_MARGIN && !h.near && this.nearCd <= 0) {
        h.near = true;
        this.nearMiss();
      }
    }
  };

  GameScene.prototype.nearMiss = function () {
    this.nearCd = LDD.NEAR_CD;
    var pts = LDD.NEAR_POINTS * this.multiplier;
    this.score += pts;
    this.coinsRun += 1;

    this.showPopup(this.ship.x, this.ship.y - 30, 'CLOSE! +' + pts, COL.ice);
    this.ringPulse(this.ship.x, this.ship.y, COL.ice, 12, 2.2, 300);
    this.sparkBurst.explode(5, this.ship.x, this.ship.y);
    this.borderFlash = Math.max(this.borderFlash, 0.45);
    this.audio.close();
    this.addMissionProgress('near', 1);
  };

  GameScene.prototype.damagePlayer = function (dmg, sx, sy) {
    if (this.mode !== 'play' || this.invulnMs > 0) return;

    if (this.power.shield > 0) {
      this.invulnMs = 500;
      this.ringPulse(this.ship.x, this.ship.y, COL.cyan, 24, 2.6, 320);
      this.showPopup(this.ship.x, this.ship.y - 34, 'SHIELD', COL.cyan);
      this.audio.hit();
      return;
    }

    this.shield -= dmg;
    this.invulnMs = LDD.INVULN * 1000;
    this.borderFlash = 1;
    LDD.shake(this, 220, 0.01);
    this.sparkBurst.explode(14, this.ship.x, this.ship.y);
    this.ringPulse(this.ship.x, this.ship.y, COL.laser, 16, 3.4, 360);
    this.audio.hit();
    this.showPopup(this.ship.x, this.ship.y - 34, '-' + dmg + ' SHIELD', COL.laser);

    if (this.shield <= 0) {
      this.shield = 0;
      this.die();
    }
  };

  /* ----------------------------------------------------------------- DEATH -- */

  GameScene.prototype.die = function () {
    if (this.mode !== 'play') return;
    this.mode = 'over';
    this.pointer.active = false;
    this.fireHeld = false;

    var px = this.ship.x;
    var py = this.ship.y;

    this.deathBurst.explode(70, px, py);
    this.ringPulse(px, py, COL.ice, 10, 8, 520);
    this.ringPulse(px, py, COL.magenta, 6, 13, 700);
    this.ship.setVisible(false);

    LDD.shake(this, 360, 0.016);
    this.cameras.main.flash(220, 90, 12, 40);
    this.audio.death();

    var newDaily = false;
    if (this.weekly && LDD.weekly) {
      var wr = LDD.weekly.record(this.score, this.runTime || 0);
      this.weeklyBest = wr.best;
      this.newWeeklyBest = wr.newBest;
      this.newBest = false;
    } else if (this.daily) {
      newDaily = LDD.recordDaily(this.score);
      this.dailyBest = LDD.profile.daily;
      this.newBest = false;
    } else if (this.score > this.best) {
      this.best = this.score;
      this.newBest = true;
      LDD.saveBest(this.best);
    }

    var scoreCoins = Math.floor(this.score / LDD.COIN_DIV);
    var totalCoins = scoreCoins + this.coinsRun;
    if (LDD.coinBonus) totalCoins = LDD.coinBonus(totalCoins);
    if (totalCoins > 0) LDD.addCoins(totalCoins);
    if (this.score > 0) LDD.recordScore(this.score, this.daily ? 'daily' : 'normal');

    var T = function (s) { return LDD.t ? LDD.t(s) : s; };
    this.overScore.setText(LDD.fmt(this.score));
    if (this.weekly) {
      this._weeklyOver = true;
      if (this.overHead) this.overHead.setText(T('WEEKLY CHALLENGE'));
      this.overBest.setText(T('WEEKLY BEST') + ' ' + LDD.fmt(this.weeklyBest || 0));
      this.overNewBest.setText(T('NEW WEEKLY BEST')).setVisible(!!this.newWeeklyBest);
      if (this.overBoardHead) this.overBoardHead.setText(T('LOCAL LEADERBOARD'));
      this.overBoard.setFontSize(11).setLineSpacing(1).setText(LDD.weekly.boardText());
    } else {
      this._weeklyOver = false;
      if (this.overHead) this.overHead.setText('GAME OVER');
      this.overBest.setText(
        (this.daily ? 'DAILY BEST ' : 'BEST ') + (this.daily ? this.dailyBest : this.best)
      );
      this.overNewBest
        .setText(this.daily ? 'NEW DAILY BEST' : 'NEW BEST!')
        .setVisible(newDaily || this.newBest);
      if (this.overBoardHead) this.overBoardHead.setText('TOP 5');
      this.overBoard.setFontSize(13).setLineSpacing(4).setText(LDD.leaderText());
    }
    this.overCoins.setText('COINS +' + totalCoins);
    this.overStats.setText('WAVE ' + this.wave + '  ·  ' + this.kills + ' KILLS');

    this.setHudVisible(false);
    this.showOverButtons();
    this.drawTop();
  };
})(window.LDD);
