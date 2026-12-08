/* ============================================================================
 *  LASER DODGE & DASH — orbs, combo, missions, waves, near misses & death
 *  The scoring layer: orb pickups (including rare golden ones), Fever Mode,
 *  mission progress, wave escalation, close-call bonuses, collisions and the
 *  end-of-run payout.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var ARENA = LDD.ARENA;
  var HIT_R = LDD.HIT_R;
  var BEAM_HALF = LDD.BEAM_HALF;
  var COMBO_WINDOW = LDD.COMBO_WINDOW;
  var FEVER_COMBO = LDD.FEVER_COMBO;
  var NEAR_MARGIN = LDD.NEAR_MARGIN;
  var NEAR_POINTS = LDD.NEAR_POINTS;
  var NEAR_CD = LDD.NEAR_CD;
  var GOLD_CHANCE = LDD.GOLD_CHANCE;
  var GOLD_MULT = LDD.GOLD_MULT;
  var COIN_DIV = LDD.COIN_DIV;
  var COL = LDD.COL;
  var clamp = LDD.clamp;
  var distToSegment = LDD.distToSegment;
  var GameScene = LDD.GameScene;

  /* ---------------------------------------------------------------- ORBS --- */

  GameScene.prototype.spawnOrb = function () {
    var wantGold = this.goldCount < 1 && this.orbs.length < 2 && this.rand() < GOLD_CHANCE;

    for (var i = 0; i < 22; i++) {
      var x = this.randBetween(ARENA.x + 54, ARENA.right - 54);
      var y = this.randBetween(ARENA.y + 54, ARENA.bottom - 54);
      if (Phaser.Math.Distance.Between(x, y, this.player.x, this.player.y) < 70) continue;

      var tooClose = false;
      for (var j = 0; j < this.orbs.length; j++) {
        var o = this.orbs[j];
        if (Phaser.Math.Distance.Between(x, y, o.x, o.y) < 84) {
          tooClose = true;
          break;
        }
      }
      if (tooClose) continue;

      this.orbs.push({
        x: x,
        y: y,
        r: wantGold ? 11 : 9,
        seed: this.rand() * 10,
        gold: wantGold
      });
      if (wantGold) this.goldCount++;
      return;
    }
  };

  GameScene.prototype.updateOrbs = function () {
    for (var i = this.orbs.length - 1; i >= 0; i--) {
      var o = this.orbs[i];
      var d = Phaser.Math.Distance.Between(this.player.x, this.player.y, o.x, o.y);
      if (d < HIT_R + o.r + 10) {
        this.orbs.splice(i, 1);
        if (o.gold) this.goldCount = Math.max(0, this.goldCount - 1);
        this.collectOrb(o);
      }
    }
  };

  GameScene.prototype.collectOrb = function (orb) {
    this.combo += 1;
    this.comboTimer = COMBO_WINDOW;
    this.multiplier = Math.min(6, 1 + Math.floor(this.combo / 3));

    if (!this.fever && this.combo >= FEVER_COMBO) {
      this.fever = true;
      this.cameras.main.flash(180, 60, 10, 60);
      this.ringPulse(this.player.x, this.player.y, COL.magenta, 20, 6, 520);
      this.showPopup(ARENA.cx, ARENA.cy - 40, 'FEVER!', COL.magenta);
      this.audio.fever();
    }

    var base = orb.gold ? 10 * GOLD_MULT : 10;
    var gain = base * this.multiplier * (this.fever ? 2 : 1);
    this.score += gain;

    if (orb.gold) {
      this.goldBurst.explode(22, orb.x, orb.y);
      this.ringPulse(orb.x, orb.y, COL.gold, 12, 4.5, 460);
      this.showPopup(orb.x, orb.y - 16, '+' + gain + '  GOLD', COL.gold);
      this.borderFlash = Math.max(this.borderFlash, 0.7);
    } else {
      this.pickBurst.explode(this.fever ? 16 : 10, orb.x, orb.y);
      this.ringPulse(orb.x, orb.y, this.fever ? COL.magenta : COL.orb, 10, 3, 340);
      this.showPopup(orb.x, orb.y - 14, '+' + gain, this.fever ? COL.magenta : COL.orb);
      this.borderFlash = Math.max(this.borderFlash, 0.35);
    }

    this.audio.orb(this.combo, !!orb.gold);
    this.addMissionProgress('orbs', 1);
  };

  GameScene.prototype.updateCombo = function (dt) {
    if (this.combo <= 0) return;
    this.comboTimer -= dt * 1000;
    if (this.comboTimer <= 0) {
      this.combo = 0;
      this.comboTimer = 0;
      this.multiplier = 1;
      if (this.fever) {
        this.fever = false;
        this.cameras.main.flash(120, 10, 40, 60);
      }
    }
  };

  /* ------------------------------------------------------------- SPAWNING --- */

  GameScene.prototype.updateSpawning = function (dt) {
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = this.spawnInterval * this.randBetween(0.85, 1.2);
      if (this.lasers.length < this.maxLasers) this.spawnPattern();
    }

    this.orbTimer -= dt;
    if (this.orbTimer <= 0) {
      if (this.orbs.length < 4) {
        this.spawnOrb();
        this.orbTimer = this.randBetween(0.8, 1.5);
      } else {
        this.orbTimer = 0.5;
      }
    }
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
    if (m.prog >= m.target) {
      this.completeMission();
    } else {
      this.updateMissionText();
    }
  };

  GameScene.prototype.completeMission = function () {
    var m = this.mission;
    if (!m || m.prog < m.target) return;

    this.missionDone++;
    LDD.addCoins(m.coins);
    this.audio.mission();
    this.borderFlash = 1;
    this.ringPulse(this.player.x, this.player.y, COL.gold, 22, 5, 520);
    this.showPopup(ARENA.cx, ARENA.cy - 70, 'MISSION DONE  +' + m.coins, COL.gold);
    this.cameras.main.flash(150, 70, 60, 10);

    if (this.missionDone < LDD.MISSION_MAX) {
      this.mission = LDD.makeMission(
        this.daily ? this.dailyBest : this.best,
        m.type
      );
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
    this.waveTimer -= dt;
    if (this.waveTimer > 0) return;

    this.waveTimer += LDD.WAVE_TIME;
    if (this.wave >= 9) return;

    this.wave++;
    this.showWaveBanner(this.wave);
    this.audio.wave();
    this.borderFlash = 1;
    this.cameras.main.flash(150, 30, 55, 80);
  };

  /* ----------------------------------------------------------- COLLISIONS --- */

  GameScene.prototype.checkHits = function () {
    if (this.invulnMs > 0) return;

    var px = this.player.x;
    var py = this.player.y;
    var hitDist = HIT_R + BEAM_HALF;

    for (var i = 0; i < this.lasers.length; i++) {
      var L = this.lasers[i];
      if (!L.fired || L.fire <= 0) continue;
      var seg = this.beamSegment(L.angle, L.offset);
      if (!seg) continue;

      var d = distToSegment(px, py, seg.x1, seg.y1, seg.x2, seg.y2);

      if (d < hitDist) {
        this.die();
        return;
      }
      if (d < hitDist + NEAR_MARGIN && !L.near && this.nearCd <= 0) {
        L.near = true;
        this.nearMiss();
      }
    }
  };

  /** A live beam grazed the player. One reward per beam, rate-limited. */
  GameScene.prototype.nearMiss = function () {
    this.nearCd = NEAR_CD;
    var pts = NEAR_POINTS * Math.max(1, this.multiplier);
    this.score += pts;
    this.coinsRun += 1;

    this.showPopup(this.player.x, this.player.y - 28, 'CLOSE! +' + pts, COL.ice);
    this.ringPulse(this.player.x, this.player.y, COL.ice, 12, 2.2, 300);
    this.sparkBurst.explode(6, this.player.x, this.player.y);
    this.borderFlash = Math.max(this.borderFlash, 0.45);
    this.audio.close();
    this.addMissionProgress('near', 1);
  };

  /* ----------------------------------------------------------------- DEATH -- */

  GameScene.prototype.die = function () {
    if (this.mode !== 'play') return;
    this.mode = 'over';
    this.pointer.active = false;

    var px = this.player.x;
    var py = this.player.y;

    this.deathBurst.explode(64, px, py);
    this.ringPulse(px, py, COL.ice, 10, 8, 520);
    this.ringPulse(px, py, COL.magenta, 6, 13, 700);
    this.player.setVisible(false);

    this.cameras.main.shake(340, 0.016);
    this.cameras.main.flash(220, 90, 12, 40);
    this.audio.death();

    // Best score (normal mode only; the daily run keeps its own record).
    var newDaily = false;
    if (this.daily) {
      newDaily = LDD.recordDaily(this.score);
      this.dailyBest = LDD.profile.daily;
      this.newBest = false;
    } else if (this.score > this.best) {
      this.best = this.score;
      this.newBest = true;
      LDD.saveBest(this.best);
    }

    // Coins: score conversion plus close-call coins collected in the run.
    var scoreCoins = Math.floor(this.score / COIN_DIV);
    var totalCoins = scoreCoins + this.coinsRun;
    if (totalCoins > 0) LDD.addCoins(totalCoins);
    if (this.score > 0) LDD.recordScore(this.score, this.daily ? 'daily' : 'normal');

    this.overScore.setText(String(this.score));
    this.overBest.setText(
      (this.daily ? 'DAILY BEST ' : 'BEST ') +
      (this.daily ? this.dailyBest : this.best)
    );
    this.overNewBest
      .setText(this.daily ? 'NEW DAILY BEST' : 'NEW BEST!')
      .setVisible(newDaily || this.newBest);
    this.overCoins.setText('COINS +' + totalCoins);
    this.overBoard.setText(LDD.leaderText());

    this.overLayer.setVisible(true).setAlpha(0);
    this.againButton.container.setVisible(true);
    this.againButton.container.setAlpha(0);
    this.againButton.zone.setVisible(true);
    this.againButton.zone.input.enabled = true;
    this.menuButton.container.setVisible(true);
    this.menuButton.container.setAlpha(0);
    this.menuButton.zone.setVisible(true);
    this.menuButton.zone.input.enabled = true;

    this.tweens.add({ targets: this.overLayer, alpha: 1, duration: 180 });
    this.tweens.add({
      targets: this.againButton.container,
      alpha: 1,
      duration: 220,
      delay: 60
    });
    this.tweens.add({
      targets: this.menuButton.container,
      alpha: 1,
      duration: 220,
      delay: 120
    });

    this.dashBtnLabel.setVisible(false);
    this.gHud.clear();
    this.drawMuteButton();
  };

})(window.LDD);
