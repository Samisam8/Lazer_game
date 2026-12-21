/* ============================================================================
 *  LASER DODGE & DASH — OVERDRIVE (piece 25)
 *  Combo meter: every kill without a hit grows the combo chain (2.6 s window
 *  between kills; a hit or the window end resets it). Reaching a chain of 10
 *  kills starts OVERDRIVE for 5 seconds:
 *    - player shots deal double damage (shots carry dmg = 2),
 *    - orange glow on the ship (steady when "reduce flash" is on),
 *    - HUD chip + depleting OVERDRIVE bar,
 *    - faster music loop with an extra layer + a short entry sound.
 *  After 5 s the run returns to normal and the combo resets to zero, so the
 *  player must build a fresh chain of 10 kills to enter again.
 *  Active in campaign, crazy, weekly, daily and endless; OFF in Boss Rush.
 *  The combo multiplier itself (COMBO_STEP / COMBO_MAX) is not changed.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var MONO = LDD.MONO || 'monospace';
  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  var AT = 10;            // combo chain needed to enter OVERDRIVE
  var TIME = 5.0;         // seconds of OVERDRIVE
  var MUL = 2;            // shot damage multiplier
  var ORANGE = 0xff8a1f;
  var ORANGE_HI = 0xffd27a;

  function tr(s) { return LDD.t ? LDD.t(s) : s; }
  function sceneOf() {
    var g = window.__lddGame;
    return g && g.scene && g.scene.scenes && g.scene.scenes[0];
  }
  function reduceFlash() { return !!(LDD.reduceFlashOn && LDD.reduceFlashOn()); }
  function inBossRush(sc) { return !!(sc.bossRush && sc.bossRush.active); }
  function eligible(sc) { return sc.mode === 'play' && !inBossRush(sc); }

  function breakCombo(sc) {
    sc.combo = 0;
    sc.comboTimer = 0;
    sc.multiplier = 1;
  }

  function startOverdrive(sc) {
    var ov = sc.overdrive;
    if (!ov || ov.active) return;
    ov.active = true;
    ov.left = TIME;
    ov.starts = (ov.starts || 0) + 1;
    ov.startedAt = sc.runTime || 0;
    if (sc.showPopup) sc.showPopup(W / 2, sc.H * 0.42, tr('OVERDRIVE!'), ORANGE);
    if (sc.audio) {
      if (sc.audio.overdrive) sc.audio.overdrive();
      if (sc.audio.musicOverdrive) sc.audio.musicOverdrive(true);
    }
    if (sc.ringPulse) sc.ringPulse(sc.ship.x, sc.ship.y, ORANGE, 18, 3.4, 420);
    if (!reduceFlash() && sc.cameras && sc.cameras.main && sc.cameras.main.flash) sc.cameras.main.flash(140, 90, 45, 10);
  }

  function endOverdrive(sc, reason) {
    var ov = sc.overdrive;
    if (!ov || !ov.active) return;
    ov.active = false;
    ov.left = 0;
    ov.ends = (ov.ends || 0) + 1;
    ov.lastReason = reason || '';
    // the chain is spent: the player has to build it again from zero
    breakCombo(sc);
    if (sc.audio && sc.audio.musicOverdrive) sc.audio.musicOverdrive(false);
  }

  /* ------------------------------------------------------------ run state --- */

  var baseResetRun = GameScene.prototype.resetRun;
  GameScene.prototype.resetRun = function () {
    var out = baseResetRun.apply(this, arguments);
    this.overdrive = { active: false, left: 0, starts: 0, ends: 0, lastReason: '' };
    if (this.audio && this.audio.musicOverdrive) this.audio.musicOverdrive(false);
    if (this._odG) this._odG.clear();
    if (this.odTxt) this.odTxt.setVisible(false);
    if (this._odGlow) this._odGlow.clear();
    return out;
  };

  /* ---------------------------------------------------------------- update -- */

  var baseUpdate = GameScene.prototype.update;
  GameScene.prototype.update = function (time, delta) {
    var out = baseUpdate.apply(this, arguments);
    var sc = this;
    var ov = sc.overdrive;
    if (!ov) return out;
    var dt = Math.min(delta, 50) / 1000;
    if (eligible(sc)) {
      if (ov.active) {
        ov.left -= dt;
        if (ov.left <= 0) endOverdrive(sc, 'time');
      } else if (sc.combo >= AT) {
        startOverdrive(sc);
      }
    } else if (sc.mode !== 'pause') {
      // pause keeps the meter frozen; leaving play cancels it
      if (ov.active) endOverdrive(sc, 'off');
    }
    if (sc.audio && sc.audio.musicOverdrive) {
      sc.audio.musicOverdrive(!!(ov.active && sc.mode === 'play'));
    }
    return out;
  };

  /* ----------------------------------------------------------- combo break -- */

  var baseDamagePlayer = GameScene.prototype.damagePlayer;
  GameScene.prototype.damagePlayer = function (dmg, sx, sy) {
    if (this.mode === 'play' && this.invulnMs <= 0 && this.overdrive) {
      // a hit breaks the chain (shield hit or hull hit)
      if (!inBossRush(this)) breakCombo(this);
    }
    return baseDamagePlayer.apply(this, arguments);
  };

  /* ------------------------------------------------------------------ HUD --- */

  var baseCreate = GameScene.prototype.create;
  GameScene.prototype.create = function () {
    baseCreate.apply(this, arguments);
    if (this._odG) return;
    this._odG = this.add.graphics().setDepth(23);
    this.odTxt = this.add.text(W / 2, 96, 'OVERDRIVE', {
      fontFamily: MONO, fontSize: '9px', fontStyle: 'bold', color: '#1a0d02',
      backgroundColor: '#ff8a1f', padding: { x: 5, y: 2 }
    }).setOrigin(0.5, 0).setDepth(23).setVisible(false);
  };

  function raw(o, s) {
    if (!o) return;
    if (o._setText) { o._en = s; o._setText(s); } else o.setText(s);
  }

  function drawHud(sc) {
    var ov = sc.overdrive;
    if (!sc._odG) return;
    var g = sc._odG;
    var show = !!(ov && ov.active && sc.hudOn && (sc.mode === 'play' || sc.mode === 'pause') && !inBossRush(sc));
    if (!show) {
      g.clear();
      if (sc.odTxt) sc.odTxt.setVisible(false);
      sc._odHud = { on: false };
      return;
    }
    var bossOn = !!(sc.boss && sc.boss.hp > 0);
    // below the combo line (ends ~96) and clear of the boss bar / grace meter
    var chipY = bossOn ? 152 : 102;
    var barY = chipY + 18;
    var w = 132, h = 6;
    var x = Math.round(W / 2 - w / 2);
    var ratio = Math.max(0, Math.min(1, ov.left / TIME));
    var calm = reduceFlash();
    var pulse = calm ? 0 : 0.5 + 0.5 * Math.sin((sc.now || 0) / 100);
    g.clear();
    g.fillStyle(0x1a0d04, 0.9);
    g.fillRoundedRect(x - 2, barY - 2, w + 4, h + 4, 4);
    g.fillStyle(ORANGE, 0.82 + 0.18 * pulse);
    g.fillRoundedRect(x, barY, Math.max(2, w * ratio), h, 3);
    g.lineStyle(1.2, ORANGE_HI, 0.55 + 0.35 * pulse);
    g.strokeRoundedRect(x - 2, barY - 2, w + 4, h + 4, 4);
    if (sc.odTxt) {
      raw(sc.odTxt, tr('OVERDRIVE') + ' ' + Math.max(0, ov.left).toFixed(1) + 's');
      sc.odTxt.setY(chipY).setVisible(true);
    }
    sc._odHud = { on: true, chipY: chipY, barY: barY, x: x, w: w, h: h, ratio: ratio, calm: calm, pulse: +pulse.toFixed(3) };
  }

  var baseRenderHud = GameScene.prototype.renderHud;
  GameScene.prototype.renderHud = function () {
    baseRenderHud.apply(this, arguments);
    drawHud(this);
  };

  /* ----------------------------------------------------------- ship glow ---- */

  var baseRenderShip = GameScene.prototype.renderShip;
  GameScene.prototype.renderShip = function () {
    var out = baseRenderShip.apply(this, arguments);
    var sc = this;
    var ov = sc.overdrive;
    if (!sc._odGlow) sc._odGlow = sc.add.graphics().setDepth(7);
    var g = sc._odGlow;
    g.clear();
    if (!(ov && ov.active && sc.mode === 'play' && sc.ship && sc.ship.visible)) { sc._odGlowOn = null; return out; }
    var calm = reduceFlash();
    var pulse = calm ? 0.5 : 0.5 + 0.5 * Math.sin((sc.now || 0) / 110);
    var x = sc.ship.x, y = sc.ship.y;
    var r = 26 + (calm ? 0 : 2 * pulse);
    g.fillStyle(ORANGE, 0.08 + (calm ? 0.04 : 0.1 * pulse));
    g.fillCircle(x, y, r + 6);
    g.lineStyle(2.2, ORANGE, 0.4 + (calm ? 0.2 : 0.35 * pulse));
    g.strokeCircle(x, y, r);
    g.lineStyle(5, ORANGE, 0.08);
    g.strokeCircle(x, y, r);
    sc._odGlowOn = { calm: calm, pulse: +pulse.toFixed(3), x: x, y: y, r: r };
    return out;
  };

  /* -------------------------------------------------------------- public ---- */

  LDD.overdrive = {
    AT: AT,
    TIME: TIME,
    MUL: MUL,
    active: function () {
      var sc = sceneOf();
      return !!(sc && sc.overdrive && sc.overdrive.active);
    },
    damageMul: function () {
      var sc = sceneOf();
      return sc && sc.overdrive && sc.overdrive.active ? MUL : 1;
    },
    state: function () {
      var sc = sceneOf();
      if (!sc) return { active: false };
      var ov = sc.overdrive || {};
      return {
        active: !!ov.active,
        left: +(ov.left || 0).toFixed(3),
        time: TIME,
        starts: ov.starts || 0,
        ends: ov.ends || 0,
        lastReason: ov.lastReason || '',
        combo: sc.combo || 0,
        comboTimer: sc.comboTimer || 0,
        multiplier: sc.multiplier || 1,
        mode: sc.mode,
        eligible: !!(sc && eligible(sc)),
        bossRush: inBossRush(sc),
        hudOn: !!sc.hudOn,
        hud: sc._odHud || { on: false },
        chip: sc.odTxt ? { visible: !!sc.odTxt.visible, text: sc.odTxt.text, y: sc.odTxt.y } : null,
        glow: sc._odGlowOn || null,
        reduceFlash: reduceFlash(),
        music: sc.audio && sc.audio.musicState ? sc.audio.musicState() : null,
        dmgMul: ov.active ? MUL : 1
      };
    }
  };
})(window.LDD);
