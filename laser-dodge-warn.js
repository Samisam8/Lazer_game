/* ============================================================================
 *  LASER DODGE & DASH — warning rings and first-time tips
 *  Every enemy bullet shows a red pulsing ring for 0.4 s before it flies.
 *  Lasers already carry their own dotted warning. Each special enemy gets a
 *  one-line tip the first time it shows up; each tip is shown once, saved.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var MONO = LDD.MONO;
  var GameScene = LDD.GameScene;

  var TIPS_KEY = 'laserdash.tips.v1';
  var WARN_TIME = 0.4;

  function loadTips() {
    try {
      var raw = window.localStorage.getItem(TIPS_KEY);
      var o = raw ? JSON.parse(raw) : null;
      return o && typeof o === 'object' ? o : {};
    } catch (e) { return {}; }
  }

  function saveTips(o) {
    try { window.localStorage.setItem(TIPS_KEY, JSON.stringify(o)); } catch (e) { /* ignore */ }
  }

  var baseReset = GameScene.prototype.resetRun;
  GameScene.prototype.resetRun = function (daily, level) {
    baseReset.call(this, daily, level);
    this.warns = [];
    this.tipText = null;
  };

  var baseCreate = GameScene.prototype.create;
  GameScene.prototype.create = function () {
    baseCreate.call(this);
    this.warns = [];
    this.gFxWarn = this.add.graphics().setDepth(8);
    this.tipBanner = this.add.text(W / 2, this.H * 0.64, '', {
      fontFamily: MONO, fontSize: '10px', color: '#eafcff',
      backgroundColor: '#1a0a12dd', padding: { x: 10, y: 7 }, align: 'center',
      wordWrap: { width: W - 50 }
    }).setOrigin(0.5).setDepth(86).setVisible(false).setAlpha(0);
  };

  /** Show a tip once. Unknown keys are added to the saved set. */
  GameScene.prototype.tipOnce = function (key, text) {
    var tips = loadTips();
    if (tips[key]) return;
    tips[key] = 1;
    saveTips(tips);
    if (!this.tipBanner) return;
    var t = this.tipBanner;
    this.tweens.killTweensOf(t);
    t.setText(text).setPosition(W / 2, this.H * 0.64).setVisible(true).setAlpha(0);
    this.tweens.add({ targets: t, alpha: 1, duration: 200 });
    this.tweens.add({
      targets: t, alpha: 0, delay: 2700, duration: 400,
      onComplete: function () { t.setVisible(false); }
    });
  };

  /* ------------------------------------------------------------ telegraph --- */

  var baseShoot = GameScene.prototype.foeShoot;
  GameScene.prototype.foeShoot = function (x, y, vx, vy) {
    var aimed = typeof vx !== 'number';
    var dx, dy, d;
    if (aimed) {
      dx = this.ship.x - x;
      dy = this.ship.y - y;
      d = Math.max(1, Math.hypot(dx, dy));
      vx = (dx / d) * 250;
      vy = (dy / d) * 250;
    }
    if (this.gentleT > 0) { vx *= 0.75; vy *= 0.75; }
    this.warns.push({ x: x, y: y, vx: vx, vy: vy, t: WARN_TIME, warn0: WARN_TIME, col: COL.laser });
    if (this.warns.length > 14) this.warns.shift();
  };

  var baseEnemies = GameScene.prototype.updateEnemies;
  GameScene.prototype.updateEnemies = function (dt) {
    baseEnemies.call(this, dt);
    if (!this.warns) return;
    for (var i = this.warns.length - 1; i >= 0; i--) {
      var w = this.warns[i];
      w.t -= dt;
      if (w.t <= 0) {
        this.warns.splice(i, 1);
        var shot = { x: w.x, y: w.y, vx: w.vx, vy: w.vy, r: 5 };
        if (w.big) { shot.big = true; shot.col = w.col; shot.r = 7; }
        this.foeShots.push(shot);
        this.sparkBurst.explode(2, w.x, w.y + 6);
      }
    }
  };

  /* --------------------------------------------------------- hex blast ----- */

  var baseKill = GameScene.prototype.onKill;
  GameScene.prototype.onKill = function (e) {
    baseKill.call(this, e);
    if (!e || e.type !== 'hexer') return;
    var R = 74;
    this.ringPulse(e.x, e.y, 0xff1730, R / 2, 7, 420);
    this.boom.explode(16, e.x, e.y);
    LDD.shake(this, 200, 0.008);
    if (this.mode === 'play' && Math.hypot(this.ship.x - e.x, this.ship.y - e.y) < R) {
      this.damagePlayer(1, e.x, e.y);
    }
  };

  var baseSpawnEnemy = GameScene.prototype.spawnEnemy;
  GameScene.prototype.spawnEnemy = function (type, x) {
    var e = baseSpawnEnemy.call(this, type, x);
    if (e && e.type === 'hexer' && this.mode === 'play') {
      this.tipOnce('hex', 'HEX: it explodes when it dies. Keep away.');
    }
    return e;
  };

  var baseAlien = GameScene.prototype.spawnAlien;
  GameScene.prototype.spawnAlien = function (type, x) {
    var a = baseAlien.call(this, type, x);
    if (type === 'lasher' && this.mode === 'play') {
      this.tipOnce('alienBeam', 'ALIEN LASER: watch the dotted line, then move.');
    }
    return a;
  };

  var baseRender = GameScene.prototype.renderEnemies;
  GameScene.prototype.renderEnemies = function () {
    baseRender.call(this);
    if (!this.gFxWarn) return;
    var g = this.gFxWarn;
    g.clear();
    if (this.mode !== 'play' || !this.warns) return;
    for (var i = 0; i < this.warns.length; i++) {
      var w = this.warns[i];
      var tot = w.warn0 || WARN_TIME;
      var k = Math.max(0, Math.min(1, 1 - w.t / tot));
      var r = 12 - 5 * k;
      g.lineStyle(2, 0xff1730, 0.35 + 0.55 * k);
      g.strokeCircle(w.x, w.y, r);
      g.fillStyle(0xff1730, 0.10 + 0.18 * k);
      g.fillCircle(w.x, w.y, r);
      // long telegraph (boss rain): an outer ring closes onto the spot
      if (tot > 0.5) {
        g.lineStyle(1.5, 0xff1730, 0.30 + 0.35 * k);
        g.strokeCircle(w.x, w.y, 10 + 16 * (1 - k));
      }
    }
  };
})(window.LDD);
