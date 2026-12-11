/* ============================================================================
 *  LASER DODGE & DASH — WARDEN mini-boss
 *  Waves 5, 15, 25 ... bring a WARDEN: a slow armoured square that fires a
 *  fan of three aimed shots. It has its own bar and name. The DREADNOUGHT
 *  still arrives on waves 10, 20, 30 ...
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var ROAD = LDD.ROAD;
  var COL = LDD.COL;
  var MONO = LDD.MONO;
  var GameScene = LDD.GameScene;

  GameScene.prototype.resetMini = function () {
    this.mini = null;
  };

  var baseReset = GameScene.prototype.resetRun;
  GameScene.prototype.resetRun = function (daily, level) {
    baseReset.call(this, daily, level);
    this.resetMini();
  };

  var baseCreate = GameScene.prototype.create;
  GameScene.prototype.create = function () {
    baseCreate.call(this);
    this.miniLabel = this.add.text(W / 2, 154, 'MINI-BOSS: WARDEN', {
      fontFamily: MONO, fontSize: '9px', fontStyle: 'bold', color: '#ffd9a0'
    }).setOrigin(0.5, 0).setDepth(23).setVisible(false);
  };

  var baseSpawn = GameScene.prototype.spawnBoss;
  GameScene.prototype.spawnBoss = function () {
    if (this.wave % 10 === 0) return baseSpawn.call(this);
    var hp = 26 + this.wave * 4;
    this.mini = {
      x: W / 2, y: -70, r: 34, hp: hp, maxHp: hp,
      flash: 0, t: 0, shotCd: 1.9, entering: true, drift: 0
    };
    this.pausedSpawn = 1.4;
    this.audio.boss();
    this.showPopup(W / 2, this.H * 0.34, 'MINI-BOSS: WARDEN', COL.gold);
    this.cameras.main.flash(160, 80, 50, 10);
    if (this.tipOnce) this.tipOnce('mini', 'MINI-BOSS: WARDEN fires fans of three. Slip between them.');
  };

  GameScene.prototype.updateMini = function (dt) {
    var m = this.mini;
    if (!m) return;
    m.t += dt;
    m.flash = Math.max(0, m.flash - dt);
    if (m.entering) {
      m.y += (216 - m.y) * Math.min(1, dt * 2.2);
      if (m.y > 208) m.entering = false;
      return;
    }
    m.drift += dt;
    m.x = W / 2 + Math.sin(m.drift * 0.45) * (ROAD.w / 2 - 70);
    m.shotCd -= dt;
    if (m.shotCd <= 0) {
      m.shotCd = 1.9;
      var base = Math.atan2(this.ship.y - m.y, this.ship.x - m.x);
      for (var k = -1; k <= 1; k++) {
        var a = base + k * 0.22;
        this.foeShoot(m.x, m.y + 24, Math.cos(a) * 210, Math.sin(a) * 210);
      }
      this.audio.alienBrute();
    }
    if (Math.hypot(this.ship.x - m.x, this.ship.y - m.y) < m.r + LDD.HIT_R) {
      this.damagePlayer(1, m.x, m.y);
    }
  };

  var baseEnemies = GameScene.prototype.updateEnemies;
  GameScene.prototype.updateEnemies = function (dt) {
    baseEnemies.call(this, dt);
    if (this.mode === 'play') this.updateMini(dt);
  };

  var baseHits = GameScene.prototype.checkHits;
  GameScene.prototype.checkHits = function () {
    baseHits.call(this);
    var m = this.mini;
    if (!m || m.hp <= 0) return;
    for (var i = this.shots.length - 1; i >= 0; i--) {
      var s = this.shots[i];
      if (Math.abs(s.x - m.x) < m.r + 8 && Math.abs(s.y - m.y) < m.r + 10) {
        m.hp -= 1;
        m.flash = 0.1;
        this.sparkBurst.explode(3, s.x, s.y);
        this.shotPool.push(s); this.shots.splice(i, 1);
        if (m.hp <= 0) this.killMini();
      }
    }
  };

  GameScene.prototype.killMini = function () {
    var m = this.mini;
    if (!m) return;
    var gain = Math.round(600 * (this.multiplier || 1));
    this.score += gain;
    this.coinsRun += 8 + this.wave;
    this.boom.explode(34, m.x, m.y);
    this.ringPulse(m.x, m.y, COL.gold, 14, 8, 560);
    this.audio.bigBoom();
    LDD.shake(this, 260, 0.009);
    this.showScore(m.x, m.y - 16, gain);
    this.showPopup(W / 2, this.H * 0.42, 'WARDEN DOWN', COL.gold);
    this.mini = null;
    this.pausedSpawn = 1.0;
    if (LDD.haptic) LDD.haptic(35);
  };

  /* ----------------------------------------------------------------- draw --- */

  var baseRender = GameScene.prototype.renderEnemies;
  GameScene.prototype.renderEnemies = function () {
    baseRender.call(this);
    if (!this.gFoes) return;
    var g = this.gFoes;
    var m = this.mini;
    if (m && m.hp > 0) {
      var flash = m.flash > 0;
      var main = flash ? 0xffffff : COL.gold;
      g.fillStyle(COL.gold, 0.08);
      g.fillRect(m.x - 46, m.y - 46, 92, 92);
      g.fillStyle(0x1a1206, 1);
      g.fillRect(m.x - m.r, m.y - m.r, m.r * 2, m.r * 2);
      g.lineStyle(3, main, 1);
      g.strokeRect(m.x - m.r, m.y - m.r, m.r * 2, m.r * 2);
      g.lineStyle(1.4, main, 0.5);
      g.strokeRect(m.x - m.r + 8, m.y - m.r + 8, m.r * 2 - 16, m.r * 2 - 16);
      g.fillStyle(main, 0.95);
      g.fillCircle(m.x, m.y, 9);
      g.fillStyle(0xffffff, 0.9);
      g.fillCircle(m.x, m.y, 3.5);
      g.fillStyle(COL.laser, 0.9);
      g.fillRect(m.x - 26, m.y + 26, 8, 12);
      g.fillRect(m.x + 18, m.y + 26, 8, 12);
    }
  };

  var baseHud = GameScene.prototype.renderHud;
  GameScene.prototype.renderHud = function () {
    baseHud.call(this);
    if (!this.gMini) this.gMini = this.add.graphics().setDepth(23);
    var g = this.gMini;
    g.clear();
    var m = this.mini;
    var show = m && m.hp > 0 && this.mode === 'play' && this.hudOn;
    if (this.miniLabel) this.miniLabel.setVisible(!!show);
    if (!show) return;
    var bw = 210;
    var bx = W / 2 - bw / 2;
    var by = 168;
    g.fillStyle(0x1a1206, 0.9);
    g.fillRoundedRect(bx, by, bw, 7, 3.5);
    g.fillStyle(COL.gold, 0.95);
    g.fillRoundedRect(bx, by, Math.max(2, bw * (m.hp / m.maxHp)), 7, 3.5);
    g.lineStyle(1, COL.gold, 0.7);
    g.strokeRoundedRect(bx, by, bw, 7, 3.5);
  };

  var baseSpawning = GameScene.prototype.updateSpawning;
  GameScene.prototype.updateSpawning = function (dt) {
    if (this.mini && this.mode === 'play') return;
    baseSpawning.call(this, dt);
  };
})(window.LDD);
