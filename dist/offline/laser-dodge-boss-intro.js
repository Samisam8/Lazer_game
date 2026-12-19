/* ============================================================================
 *  LASER DODGE & DASH — boss entry sequence
 *  When a boss level starts (campaign levels with a boss, and the endless
 *  DREADNOUGHT wave) the player gets a short entry before the fight:
 *    - red-orange WARNING band with a pulsing border and a colour flash,
 *    - the boss real name pops in big with its own colour and glow,
 *    - the timer and all combat stay frozen for the whole sequence (no
 *      enemies, no shots, no timer loss), then the boss arrives.
 *  First entry to a boss level plays the full 2.2 s sequence; a retry of the
 *  same level plays a short 0.8 s warning so RETRY is never slowed down.
 *  While the boss is alive the screen border keeps a soft pulse in the boss
 *  colour and the boss picture gets a light flicker.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  var FONT = LDD.FONT || 'Orbitron, Arial, sans-serif';
  var MONO = LDD.MONO || 'monospace';
  var FULL = 2.2;
  var SHORT = 0.8;
  var HOT = 0xff4a1f;

  function t(s) {
    return LDD.t ? LDD.t(s) : s;
  }

  function colorHex(c) {
    return '#' + ('000000' + (c >>> 0).toString(16)).slice(-6);
  }

  function rgb(c) {
    return { r: (c >> 16) & 255, g: (c >> 8) & 255, b: c & 255 };
  }

  function sceneOf() {
    var g = window.__lddGame;
    return g && g.scene && g.scene.scenes && g.scene.scenes[0];
  }

  // Reduce flashing: no fast pulse on the warning band / border / name, and no
  // pulsing boss frame. Camera flashes are softened by laser-dodge-access.js.
  function calm() {
    return !!(LDD.reduceFlashOn && LDD.reduceFlashOn());
  }

  /* ---------------------------------------------------------------- build --- */

  function build(sc) {
    if (sc._bossIntroLayer) return;
    var W = LDD.W;
    var H = sc.H || 844;
    var layer = sc.add.container(0, 0).setDepth(66);
    var dim = sc.add.graphics();
    var border = sc.add.graphics();
    var warnText = sc.add.text(W / 2, 0, 'WARNING', {
      fontFamily: FONT, fontSize: '32px', fontStyle: 'bold', color: '#ffe2d4',
      shadow: { offsetX: 0, offsetY: 0, color: '#ff3b1f', blur: 22, fill: true }
    }).setOrigin(0.5);
    var warnSub = sc.add.text(W / 2, 0, 'BOSS APPROACHING', {
      fontFamily: MONO, fontSize: '11px', fontStyle: 'bold', color: '#ffb08a'
    }).setOrigin(0.5);
    var nameText = sc.add.text(W / 2, 0, '', {
      fontFamily: FONT, fontSize: '30px', fontStyle: 'bold', color: '#fff6ee',
      align: 'center', wordWrap: { width: W - 34 },
      shadow: { offsetX: 0, offsetY: 0, color: '#ff5a2a', blur: 24, fill: true }
    }).setOrigin(0.5);
    var nameSub = sc.add.text(W / 2, 0, 'GET READY', {
      fontFamily: MONO, fontSize: '11px', fontStyle: 'bold', color: '#ffb08a'
    }).setOrigin(0.5);
    layer.add([dim, border, warnText, warnSub, nameText, nameSub]);
    sc._bossIntroLayer = layer;
    sc._bossIntroUi = { dim: dim, border: border, warnText: warnText, warnSub: warnSub, nameText: nameText, nameSub: nameSub };
    layer.setAlpha(1);
  }

  function finish(sc, keepSeen) {
    if (sc._bossIntroLayer) {
      sc._bossIntroLayer.destroy(true);
      sc._bossIntroLayer = null;
      sc._bossIntroUi = null;
    }
    if (sc._bossIntro) sc._bossIntro.active = false;
    sc._bossIntro = null;
    if (!keepSeen) sc._bossIntroDoneFor = sc._bossIntroDoneFor || 0;
    if (LDD.widescreen && LDD.widescreen.refresh) LDD.widescreen.refresh();
  }

  /* ----------------------------------------------------------------- tick --- */

  function onName(sc, bi) {
    var c = rgb(bi.color);
    if (sc.cameras && sc.cameras.main) sc.cameras.main.flash(bi.short ? 70 : 150, c.r, c.g, c.b);
    if (LDD.haptic) LDD.haptic(bi.short ? 16 : 30);
    if (sc.audio && sc.audio.reveal) sc.audio.reveal();
    if (LDD.widescreen && LDD.widescreen.refresh) LDD.widescreen.refresh();
  }

  function tick(sc, bi) {
    var ui = sc._bossIntroUi;
    if (!ui) return;
    var W = LDD.W;
    var H = sc.H || 844;
    var nameAt = bi.dur * (bi.short ? 0.34 : 0.38);
    var inName = bi.t >= nameAt;
    bi.phase = inName ? 'name' : 'warning';
    if (inName && !bi.named) { bi.named = true; onName(sc, bi); }
    bi.warned = true;

    var isCalm = calm();
    var pulse = isCalm ? 0.5 : 0.5 + 0.5 * Math.sin(bi.t * 21);
    bi.pulse = +pulse.toFixed(3);
    bi.calm = isCalm;
    var bandY = Math.round(H * 0.245);
    var bandH = 56;
    var col = inName ? bi.color : HOT;

    // dark wash + hazard band
    ui.dim.clear();
    ui.dim.fillStyle(0x140504, 0.36);
    ui.dim.fillRect(0, 0, W, H);
    ui.dim.fillStyle(0x1c0704, 0.9);
    ui.dim.fillRect(0, bandY, W, bandH);
    ui.dim.fillStyle(0xff4a1f, 0.75 + 0.25 * pulse);
    ui.dim.fillRect(0, bandY, W, 4);
    ui.dim.fillRect(0, bandY + bandH - 4, W, 4);
    var off = (bi.t * 110) % 28;
    for (var x = -28 + off; x < W + 28; x += 28) {
      ui.dim.fillStyle(0xff7b2a, 0.16 + 0.22 * pulse);
      ui.dim.fillRect(x, bandY + 8, 12, bandH - 16);
    }

    // pulsing border in warning / boss colour
    ui.border.clear();
    ui.border.lineStyle(5, col, 0.35 + 0.4 * pulse);
    ui.border.strokeRoundedRect(5, 5, W - 10, H - 10, 12);
    ui.border.lineStyle(12, col, 0.08 + 0.1 * pulse);
    ui.border.strokeRoundedRect(1, 1, W - 2, H - 2, 14);

    // warning texts
    var wIn = Math.min(1, bi.t / 0.14);
    var wOut = inName ? Math.max(0, 1 - (bi.t - nameAt) / 0.16) : 1;
    var wa = wIn * wOut;
    ui.warnText.setPosition(W / 2, bandY + bandH / 2 - 4);
    ui.warnText.setAlpha(wa).setScale(0.84 + 0.16 * wIn + (isCalm ? 0.01 : 0.02 * pulse));
    ui.warnSub.setPosition(W / 2, bandY + bandH + 16);
    ui.warnSub.setAlpha(wa * 0.95);

    // boss name + sub
    var na = inName ? Math.min(1, (bi.t - nameAt) / 0.16) : 0;
    var grow = inName ? Math.min(1, (bi.t - nameAt) / (bi.dur * 0.3)) : 0;
    var nameY = Math.round(H * 0.41);
    ui.nameText.setPosition(W / 2, nameY);
    ui.nameText.setAlpha(na).setScale(0.7 + 0.3 * grow + (isCalm ? 0 : 0.012 * Math.sin(bi.t * 28)));
    ui.nameSub.setPosition(W / 2, nameY + 42);
    ui.nameSub.setAlpha(na * 0.95);
  }

  /* ---------------------------------------------------------------- start --- */

  function prepare(sc) {
    if (sc._bossIntroLayer) {
      sc._bossIntroLayer.destroy(true);
      sc._bossIntroLayer = null;
      sc._bossIntroUi = null;
    }
    if (sc.introLayer) {
      if (sc.tweens) sc.tweens.killTweensOf(sc.introLayer);
      sc.introLayer.setVisible(false);
    }
    if (sc.hideIntro) sc.hideIntro();
  }

  GameScene.prototype.beginBossIntro = function (short) {
    var d = this.levelDef;
    if (!d || !d.boss) return;
    var key = this.bossKeyForLevel ? this.bossKeyForLevel(d.n) : 'dread';
    var name = (LDD.BOSS_NAMES && LDD.BOSS_NAMES[key]) || d.bossName || 'BOSS';
    var color = (LDD.BOSS_COLORS && LDD.BOSS_COLORS[key]) || HOT;
    prepare(this);
    // clean arena for the intro: no foes, no shots, no beams
    if (this.enemies) this.enemies.length = 0;
    if (this.foeShots) this.foeShots.length = 0;
    if (this.lasers) this.lasers.length = 0;
    if (this.powers) this.powers.length = 0;
    var dur = short ? SHORT : FULL;
    this.introT = dur;
    this._bossIntro = {
      active: true, t: 0, dur: dur, phase: 'warning', short: !!short,
      name: name, key: key, color: color, warned: false, named: false,
      level: d.n
    };
    build(this);
    var ui = this._bossIntroUi;
    ui.nameText.setText(name);
    ui.warnText.setText('WARNING');
    ui.warnSub.setText('BOSS APPROACHING');
    ui.nameSub.setText('GET READY');
    if (LDD.haptic) LDD.haptic(short ? [16, 26] : [28, 45, 28]);
    if (this.audio && this.audio.warning) this.audio.warning(!!short);
    if (this.cameras && this.cameras.main) this.cameras.main.flash(short ? 70 : 130, 130, 34, 12);
    if (LDD.widescreen && LDD.widescreen.refresh) LDD.widescreen.refresh();
    tick(this, this._bossIntro);
  };

  // Endless: waves 10, 20, ... bring the DREADNOUGHT — give it the same
  // warning/name beat, with the wave clock frozen for the sequence.
  function beginEndlessIntro(sc) {
    prepare(sc);
    var name = (LDD.BOSS_NAMES && LDD.BOSS_NAMES.dread) || 'DREADNOUGHT';
    var color = (LDD.BOSS_COLORS && LDD.BOSS_COLORS.dread) || HOT;
    var dur = FULL;
    sc.introT = dur;
    sc._bossIntro = {
      active: true, t: 0, dur: dur, phase: 'warning', short: false,
      name: name, key: 'dread', color: color, warned: false, named: false,
      level: 0, endless: true
    };
    build(sc);
    var ui = sc._bossIntroUi;
    ui.nameText.setText(name);
    ui.warnText.setText('WARNING');
    ui.warnSub.setText('BOSS APPROACHING');
    ui.nameSub.setText('GET READY');
    if (LDD.haptic) LDD.haptic([28, 45, 28]);
    if (sc.audio && sc.audio.warning) sc.audio.warning(false);
    if (sc.cameras && sc.cameras.main) sc.cameras.main.flash(130, 130, 34, 12);
    if (LDD.widescreen && LDD.widescreen.refresh) LDD.widescreen.refresh();
    tick(sc, sc._bossIntro);
  }

  var baseSpawnBoss = GameScene.prototype.spawnBoss;
  if (baseSpawnBoss) {
    GameScene.prototype.spawnBoss = function () {
      var out = baseSpawnBoss.apply(this, arguments);
      if (!this.campaign && this.boss && this.wave && this.wave % 10 === 0 && !this._bossIntro) {
        beginEndlessIntro(this);
      }
      return out;
    };
  }

  /* --------------------------------------------------------------- wiring --- */

  var baseReset = GameScene.prototype.resetRun;
  GameScene.prototype.resetRun = function () {
    if (this._bossIntroLayer) {
      this._bossIntroLayer.destroy(true);
      this._bossIntroLayer = null;
      this._bossIntroUi = null;
    }
    this._bossIntro = null;
    if (this._bossAuraLayer) this._bossAuraLayer.setVisible(false);
    return baseReset.apply(this, arguments);
  };

  var baseStartLevel = GameScene.prototype.startLevel;
  GameScene.prototype.startLevel = function (n) {
    var out = baseStartLevel.apply(this, arguments);
    if (this.campaign && this.levelDef && this.levelDef.boss) {
      var short = this._bossIntroDoneFor === n;
      this._bossIntroDoneFor = n;
      this.beginBossIntro(short);
    } else if (this._bossIntroLayer) {
      finish(this, true);
    }
    return out;
  };

  // soft boss aura: border pulse in the boss colour + light flicker on the boss
  function aura(sc) {
    var b = sc.boss && sc.boss.hp > 0 && sc.mode === 'play' && sc.campaign && !sc._bossIntro;
    if (!b) {
      sc._bossAuraMode = 'off';
      if (sc._bossAuraLayer && sc._bossAuraLayer.visible) sc._bossAuraLayer.setVisible(false);
      if (sc.bossArt && sc.bossArt.__au) { sc.bossArt.setAlpha(1); sc.bossArt.__au = false; }
      return;
    }
    var isCalm = calm();
    sc._bossAuraMode = isCalm ? 'steady' : 'pulse';
    if (!sc._bossAuraLayer) sc._bossAuraLayer = sc.add.graphics().setDepth(20);
    var g = sc._bossAuraLayer;
    g.setVisible(true);
    g.clear();
    var col = (sc.boss.key && LDD.BOSS_COLORS && LDD.BOSS_COLORS[sc.boss.key]) || HOT;
    var W = LDD.W;
    var H = sc.H || 844;
    var rt = sc.runTime || 0;
    if (isCalm) {
      // steady soft frame, no flicker on the boss picture
      g.lineStyle(5, col, 0.2);
      g.strokeRoundedRect(4, 4, W - 8, H - 8, 12);
      g.lineStyle(12, col, 0.1);
      g.strokeRoundedRect(1, 1, W - 2, H - 2, 14);
      if (sc.bossArt && sc.bossArt.visible) sc.bossArt.setAlpha(1);
      if (sc.bossArt) sc.bossArt.__au = false;
      return;
    }
    g.lineStyle(5, col, 0.16 + 0.1 * Math.sin(rt * 6.5));
    g.strokeRoundedRect(4, 4, W - 8, H - 8, 12);
    g.lineStyle(12, col, 0.08 + 0.07 * Math.sin(rt * 6.5 + 1.1));
    g.strokeRoundedRect(1, 1, W - 2, H - 2, 14);
    if (sc.bossArt && sc.bossArt.visible) {
      sc.bossArt.setAlpha(0.86 + 0.14 * Math.sin(rt * 15));
      sc.bossArt.__au = true;
    }
  }

  var baseUpdate = GameScene.prototype.update;
  GameScene.prototype.update = function (time, delta) {
    var dt = Math.min(delta, 50) / 1000;
    var bi = this._bossIntro;
    if (bi && bi.active) {
      if (this.mode !== 'play' || this.introT <= 0) finish(this, true);
      else { bi.t += dt; tick(this, bi); }
    }
    var out = baseUpdate.apply(this, arguments);
    if (bi && bi.active) {
      if (this.mode !== 'play' || this.introT <= 0) finish(this, true);
      else tick(this, bi);
    }
    aura(this);
    return out;
  };

  /* ------------------------------------------------------------------ api --- */

  LDD.bossIntro = {
    fullTime: FULL,
    shortTime: SHORT,
    state: function () {
      var sc = sceneOf();
      var b = sc && sc._bossIntro;
      if (!b) return { active: false };
      return {
        active: !!b.active, phase: b.phase, t: +b.t.toFixed(2), dur: b.dur, short: !!b.short, named: !!b.named,
        pulse: b.pulse, calm: !!b.calm,
        name: b.name, key: b.key, level: b.level || 0, endless: !!b.endless,
        warningText: sc._bossIntroUi ? sc._bossIntroUi.warnText.text : '',
        nameText: sc._bossIntroUi ? sc._bossIntroUi.nameText.text : '',
        introT: +((sc.introT || 0).toFixed(2))
      };
    }
  };
})(window.LDD);
