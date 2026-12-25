/* ============================================================================
 *  LASER DODGE & DASH — RANDOM BOSS PHASES (piece 34)
 *  Every boss fight has 3 phases: 100-66% HP (phase 1), 66-33% (phase 2) and
 *  under 33% (phase 3). Each phase gets its own attack pattern, drawn per run
 *  from {SPREAD, SPIRAL, CHARGE, SUMMON}; two phases in a row never repeat.
 *    SPREAD : a wide fan of 5 / 6 / 7 aimed shots
 *    SPIRAL : one continuous spiral stream
 *    CHARGE : a 0.8 s beam warning, then a straight dash down that line
 *    SUMMON : calls 2-3 regular enemies (never more than 3 on screen)
 *  Where the draw comes from:
 *    campaign  : a new seed each time a boss comes in (random run seed)
 *    weekly    : fixed by the week seed (+ boss wave)
 *    daily     : fixed by the day number (+ boss wave)
 *    boss rush : the same system, a fresh draw each run
 *    endless   : random each fight
 *  On a phase change the boss stops for 0.8 s, a PHASE n badge pops over it,
 *  its colour turns red -> violet -> amber and a short rising tone plays.
 *  The player cannot be hurt while the boss stops. Reduce flashing: no camera
 *  flash, calm badge and dots.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  var W = LDD.W;
  var ROAD = LDD.ROAD || { x: 0, right: W, w: W };
  var FONT = LDD.FONT || 'Orbitron, Arial, sans-serif';
  var MONO = LDD.MONO || 'monospace';
  var clamp = LDD.clamp || function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  var PATTERNS = ['spread', 'spiral', 'charge', 'summon', 'rain'];
  var NAMES = { spread: 'SPREAD', spiral: 'SPIRAL', charge: 'CHARGE', summon: 'SUMMON', rain: 'RAIN' };
  var RAIN_WARN = 1.15;
  var PHASE_COLORS = [0xff3b4e, 0xb46bff, 0xffb020];
  var RATIO_2 = 0.66, RATIO_3 = 0.33;
  var TRANS_T = 0.8;
  var WARN_T = 0.8;
  var MAX_ADDS = 3;
  var SPREAD_T = [1.55, 1.35, 1.2];
  var SPIRAL_T = [0.15, 0.135, 0.12];
  var CHARGE_T = [4.2, 3.8, 3.4];
  var SUMMON_T = [4.8, 4.2, 3.6];
  var SPREAD_N = [5, 6, 7];

  var forced = null;

  function tr(s) { return LDD.t ? LDD.t(s) : s; }
  function calm() { return !!(LDD.reduceFlashOn && LDD.reduceFlashOn()); }
  function sceneOf() {
    var g = window.__lddGame;
    return g && g.scene && g.scene.scenes && g.scene.scenes[0];
  }

  /* ------------------------------------------------------------ seed / plan -- */

  function hashStr(s) {
    var h = 2166136261;
    s = String(s || '');
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function rngFrom(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Three patterns for one boss from a seed. Never repeats a neighbour. */
  function planFromRng(key, seed) {
    var r = rngFrom((seed >>> 0) ^ hashStr(key || 'dread') ^ 0x9e3779b9);
    var out = [];
    for (var i = 0; i < 3; i++) {
      var pool = [];
      for (var j = 0; j < PATTERNS.length; j++) {
        if (i === 0 || PATTERNS[j] !== out[i - 1]) pool.push(PATTERNS[j]);
      }
      var pick = pool[Math.floor(r() * pool.length) % pool.length];
      out.push(pick);
    }
    return out;
  }

  /** The seed of the current boss meeting. */
  function runSeed(sc, b) {
    if (sc._bpSeed != null) return sc._bpSeed >>> 0;
    var waveMix = Math.imul((sc.wave || 0) + 1, 2654435761) >>> 0;
    if (sc.weekly && sc.weeklyInfo) return ((sc.weeklyInfo.seed >>> 0) ^ waveMix) >>> 0;
    if (sc.daily) return (((LDD.dayNumber ? LDD.dayNumber() : 1) >>> 0) ^ waveMix) >>> 0;
    // campaign, boss rush and endless: a new draw every meeting
    return (Math.random() * 0xffffffff) >>> 0;
  }

  /* -------------------------------------------------------------- the run --- */

  function ensure(sc, b) {
    if (b._bp) return b._bp;
    var key = b.key || 'dread';
    var seed = runSeed(sc, b);
    var plan = forced ? forced.slice() : planFromRng(key, seed);
    // the late galaxies add the RAIN volley; early bosses keep the four basics
    var gal = (sc.levelDef && sc.levelDef.galaxy) || 1;
    if (!forced && gal < 5) {
      for (var pi = 0; pi < plan.length; pi++) {
        if (plan[pi] === 'rain') {
          plan[pi] = plan[pi - 1] === 'spread' ? 'spiral' : 'spread';
        }
      }
    }
    sc._bp = {
      key: key, seed: seed, plan: plan,
      trans: 0, banT: 0, banPhase: 0,
      spreadCd: 0.9, spiralCd: 0.5, spiralAng: 0.6,
      chargeCd: 2.2, summonCd: 1.5, extraCd: 1.8, rainCd: 1.6,
      charge: null, cast: 0, pat: plan[0]
    };
    b._bp = sc._bp;
    b.phases = [RATIO_2, RATIO_3];
    b.phase = 1;
    b.color = PHASE_COLORS[0];
    return sc._bp;
  }

  function countAdds(sc) {
    var n = 0;
    var en = sc.enemies || [];
    for (var i = 0; i < en.length; i++) if (en[i] && en[i].bpAdd) n++;
    return n;
  }

  function removeAdds(sc) {
    var en = sc.enemies || [];
    for (var i = en.length - 1; i >= 0; i--) if (en[i] && en[i].bpAdd) en.splice(i, 1);
  }

  function dropAdds(sc, b, ph) {
    var want = ph >= 3 ? 3 : 2;
    var have = countAdds(sc);
    var need = Math.min(want, MAX_ADDS - have);
    var road = ROAD;
    for (var i = 0; i < need; i++) {
      var type = i % 2 ? 'stinger' : 'viper';
      var x = clamp(b.x + (i === 0 ? -46 : i === 1 ? 46 : 0), road.x + 26, road.right - 26);
      if (!sc.spawnEnemy) break;
      var e = sc.spawnEnemy(type, x);
      if (!e) continue;
      e.x = e.baseX = x;
      e.amp = 0;
      e.y = b.y + 30 + i * 8;
      e.r = e.r || 13;
      e.bpAdd = true;
      e.hp = e.maxHp = 2;
      e.speed = Math.min(e.speed || 80, 74);
      e.fireCd = 99;
      e.drop = 0;
      e.coin = 0;
    }
    if (need > 0) {
      if (sc.ringPulse) sc.ringPulse(b.x, b.y + 34, b.color || PHASE_COLORS[0], 16, 2.6, 320);
      if (sc.audio && sc.audio.summon) sc.audio.summon();
    }
  }

  /* ---------------------------------------------------------------- shots --- */

  function shoot(sc, b, x, y, vx, vy, col) {
    sc.foeShots.push({ x: x, y: y, vx: vx, vy: vy, r: 5, col: col });
    return sc.foeShots[sc.foeShots.length - 1];
  }

  /** Calmer timers for bosses whose base kit already slows or crowds the player. */
  function paceFor(key) {
    return key === 'chrono' ? 1.22 : 1;
  }

  function fireSpread(sc, b, bp, ph) {
    var col = b.color || PHASE_COLORS[ph - 1];
    var n = SPREAD_N[ph - 1];
    var base = Math.atan2(sc.ship.y - b.y, sc.ship.x - b.x);
    var sp = 215 + (ph - 1) * 10;
    var makeFreeze = b.key === 'cryo' && bp.cast % 2 === 0;
    bp.cast++;
    for (var k = 0; k < n; k++) {
      var ang = base + (k - (n - 1) / 2) * 0.16;
      var s = shoot(sc, b, b.x, b.y + 26, Math.cos(ang) * sp, Math.sin(ang) * sp, col);
      if (makeFreeze) s.freeze = true;
    }
    if (b.key === 'ignis' && ph >= 2 && bp.cast % 3 === 0) {
      for (var r = 0; r < 6; r++) {
        var ra = (Math.PI * 2 * r) / 6 + b.t;
        shoot(sc, b, b.x, b.y, Math.cos(ra) * 150, Math.sin(ra) * 150, col);
      }
    }
    if (sc.sparkBurst) sc.sparkBurst.explode(2, b.x, b.y + 24);
  }

  function fireSpiral(sc, b, bp, ph, dt) {
    var col = b.color || PHASE_COLORS[ph - 1];
    var gap = SPIRAL_T[ph - 1] * paceFor(b.key);
    var sp = [150, 160, 170][ph - 1];
    var guard = 0;
    bp.spiralCd -= dt;
    while (bp.spiralCd <= 0 && guard++ < 3) {
      bp.spiralCd += gap;
      bp.spiralAng += 0.52;
      var s = shoot(sc, b, b.x, b.y + 8, Math.cos(bp.spiralAng) * sp, Math.sin(bp.spiralAng) * sp, col);
      if (b.key === 'cryo' && (bp.cast++ % 4) === 0) s.freeze = true;
    }
  }

  function tickCharge(sc, b, bp, ph, dt, homeX) {
    var road = ROAD;
    var c = bp.charge;
    if (!c) {
      bp.chargeCd -= dt;
      var laneUp = false;
      for (var li = 0; li < (sc.lasers || []).length; li++) {
        var lh = sc.lasers[li];
        if (lh && lh.kind === 'lane' && (!lh.fired || lh.fire > 0)) { laneUp = true; break; }
      }
      if (bp.chargeCd <= 0 && !laneUp) {
        var tx = clamp(sc.ship.x, road.x + 18, road.right - 18);
        var yEnd = Math.min(sc.H - 170, b.y + 470);
        var dur = Math.max(0.25, (yEnd - b.y) / 900);
        sc.addHazard({ kind: 'lane', x: tx, warn: WARN_T * 1000, fire: Math.round(dur * 1000) + 40 });
        if (sc.audio && sc.audio.chargeWarn) sc.audio.chargeWarn();
        bp.charge = { st: 'warn', t: 0, tx: tx, fromX: b.x, fromY: b.y, yEnd: yEnd, dur: dur };
      }
      return;
    }
    c.t += dt;
    if (c.st === 'warn') {
      var k = Math.min(1, c.t / 0.24);
      b.x = c.fromX + (c.tx - c.fromX) * k;
      b.y = c.fromY - 12 * k;
      if (c.t >= WARN_T) {
        c.st = 'dash'; c.t = 0; c.yStart = b.y; b.x = c.tx;
      }
    } else if (c.st === 'dash') {
      var kd = Math.min(1, c.t / c.dur);
      b.x = c.tx;
      b.y = c.yStart + (c.yEnd - c.yStart) * kd;
      if (kd >= 1) { c.st = 'back'; c.t = 0; c.fromY = c.yEnd; c.fromX = c.tx; }
    } else { // back
      var kb = Math.min(1, c.t / 0.55);
      b.y = c.fromY + (170 - c.fromY) * kb;
      b.x = c.fromX + (homeX - c.fromX) * kb;
      if (kb >= 1) {
        bp.charge = null;
        bp.chargeCd = CHARGE_T[ph - 1] - 0.55;
      }
    }
  }

  /* RAIN: marked spots light up for 1.05 s, then a shot falls from each one.
   * Every spot is drawn with the normal warning ring, so the player can see
   * where the shots land and step out before they fly. */
  function fireRain(sc, b, bp, ph) {
    var col = b.color || PHASE_COLORS[ph - 1];
    var n = 2 + (ph >= 2 ? 1 : 0) + (ph >= 3 ? 1 : 0);
    var baseX = clamp(sc.ship.x, ROAD.x + 24, ROAD.right - 24);
    var spread = [0, -74, 74, -132, 132];
    for (var k = 0; k < n; k++) {
      var x = clamp(baseX + spread[k % spread.length], ROAD.x + 22, ROAD.right - 22);
      var y = clamp(sc.ship.y - 120 - (k % 2) * 40, 330, sc.H - 190);
      sc.warns.push({ x: x, y: y, vx: 0, vy: 205, t: RAIN_WARN, warn0: RAIN_WARN, col: col });
    }
    if (sc.ringPulse) sc.ringPulse(b.x, b.y + 24, col, 18, 2.6, 320);
    if (sc.audio && sc.audio.chargeWarn) sc.audio.chargeWarn();
  }

  function tickExtras(sc, b, bp, ph, dt) {
    // OBLIVION FORTRESS: side cannons from phase 2
    if (b.key === 'fortress' && ph >= 2) {
      bp.extraCd -= dt;
      if (bp.extraCd <= 0) {
        bp.extraCd = 2.8;
        var col = b.color || PHASE_COLORS[ph - 1];
        shoot(sc, b, ROAD.x + 20, b.y + 10, 0, 250, col);
        shoot(sc, b, ROAD.right - 20, b.y + 10, 0, 250, col);
      }
    }
  }

  /** Called every frame from updateBoss (after the base boss update). */
  function tick(sc, b, dt) {
    var bp = b._bp || sc._bp;
    if (!bp || !b || b.hp <= 0 || b.entering) return;
    if (sc.mode !== 'play') return;
    var ph = b.phase || 1;
    var pat = bp.plan[ph - 1];
    bp.pat = pat;

    // boss home x for the return of a charge (same formula as the base move)
    var speedMul = 1 + (ph - 1) * 0.18;
    var moveAmp = (ROAD.right - ROAD.x) / 2 - 66;
    if (b.key === 'void' || b.key === 'omega') moveAmp = (ROAD.right - ROAD.x) / 2 - 90;
    var homeX = sc.campaign
      ? W / 2 + Math.sin(b.t * (0.55 + (ph - 1) * 0.12) * speedMul) * moveAmp
      : W / 2 + Math.sin(b.t * 0.55) * moveAmp;

    if (pat === 'spread') {
      bp.spreadCd -= dt;
      if (bp.spreadCd <= 0) {
        bp.spreadCd = SPREAD_T[ph - 1] * paceFor(b.key);
        fireSpread(sc, b, bp, ph);
      }
    } else if (pat === 'spiral') {
      fireSpiral(sc, b, bp, ph, dt);
    } else if (pat === 'charge') {
      tickCharge(sc, b, bp, ph, dt, homeX);
    } else if (pat === 'summon') {
      bp.summonCd -= dt;
      if (bp.summonCd <= 0) {
        bp.summonCd = SUMMON_T[ph - 1];
        dropAdds(sc, b, ph);
      }
    } else if (pat === 'rain') {
      bp.rainCd -= dt;
      if (bp.rainCd <= 0) {
        bp.rainCd = (2.5 - (ph - 1) * 0.2) * paceFor(b.key);
        fireRain(sc, b, bp, ph);
      }
    }
    tickExtras(sc, b, bp, ph, dt);
  }

  /* ------------------------------------------------------- phase transition -- */

  function onPhase(sc, b, ph) {
    if (!b || ph < 2 || ph > 3) return;
    var bp = b._bp || ensure(sc, b);
    b.phase = ph;
    b.color = PHASE_COLORS[ph - 1];
    bp.trans = TRANS_T;
    bp.banT = TRANS_T + 0.15;
    bp.banPhase = ph;
    bp.charge = null;
    bp.spreadCd = 0.9;
    bp.spiralCd = 0.45;
    bp.chargeCd = 1.6;
    bp.summonCd = 1.1;
    bp.extraCd = 1.4;
    bp.rainCd = 1.3;
    bp.pat = bp.plan[ph - 1];
    if (sc.audio && sc.audio.phaseUp) sc.audio.phaseUp(ph);
    if (LDD.haptic) LDD.haptic(30);
    if (!calm() && sc.cameras && sc.cameras.main && sc.cameras.main.flash) {
      sc.cameras.main.flash(140, 70, 40, 20);
    }
    if (sc.ringPulse) sc.ringPulse(b.x, b.y, PHASE_COLORS[ph - 1], 22, 3.4, 440);
  }

  /* ------------------------------------------------------------------- HUD --- */

  function ensureUi(sc) {
    if (sc.bpName && sc.bpDotsG) return;
    sc.bpDotsG = sc.add.graphics().setDepth(21);
    sc.bpName = sc.add.text(W / 2, 110, '', {
      fontFamily: FONT, fontSize: '9px', fontStyle: 'bold', color: '#ffb020'
    }).setOrigin(0.5, 0).setDepth(22).setVisible(false);
    sc.bpWarn = sc.add.text(W / 2, 300, 'CHARGE!', {
      fontFamily: FONT, fontSize: '12px', fontStyle: 'bold', color: '#ffb020',
      backgroundColor: '#1a0b06ee', padding: { x: 7, y: 3 }
    }).setOrigin(0.5, 0.5).setDepth(27).setVisible(false);
    sc.bpTxt = sc.add.text(W / 2, 160, '', {
      fontFamily: FONT, fontSize: '21px', fontStyle: 'bold', color: '#ffb020',
      stroke: '#12060a', strokeThickness: 4
    }).setOrigin(0.5, 0.5).setDepth(27).setVisible(false);
  }

  function hideUi(sc) {
    if (sc.bpName) sc.bpName.setVisible(false);
    if (sc.bpTxt) sc.bpTxt.setVisible(false);
    if (sc.bpWarn) sc.bpWarn.setVisible(false);
    if (sc.bpDotsG) sc.bpDotsG.clear();
    sc._bpHud = { on: false };
  }

  function setTxt(o, en) {
    if (!o) return;
    o._en = en;
    if (o._setText) o._setText(tr(en)); else o.setText(tr(en));
  }

  function syncHud(sc, b) {
    ensureUi(sc);
    var bp = b && (b._bp || sc._bp);
    var show = !!(bp && b && b.hp > 0 && sc.hudOn && (sc.mode === 'play' || sc.mode === 'pause'));
    if (!show) {
      if (sc._bpHud && sc._bpHud.on) hideUi(sc);
      return;
    }
    var ph = b.phase || 1;
    var pat = bp.plan[ph - 1];
    var col = PHASE_COLORS[ph - 1];
    var nm = NAMES[pat];

    // pattern name, small, under the boss name
    setTxt(sc.bpName, nm);
    sc.bpName.setColor(LDD.hex(col)).setVisible(true).setPosition(W / 2, 110);

    // three phase dots under the HP bar
    var g = sc.bpDotsG;
    g.clear();
    var dy = 139;
    var dx0 = W / 2 - 13;
    for (var i = 0; i < 3; i++) {
      var dx = dx0 + i * 13;
      if (i === ph - 1) {
        g.fillStyle(PHASE_COLORS[i], 1);
        g.fillCircle(dx, dy, 3.3);
        g.lineStyle(1, 0xffffff, 0.85);
        g.strokeCircle(dx, dy, 4.7);
      } else if (i < ph - 1) {
        g.fillStyle(PHASE_COLORS[i], 0.7);
        g.fillCircle(dx, dy, 2.6);
      } else {
        g.fillStyle(0x1b2a36, 1);
        g.fillCircle(dx, dy, 2.6);
        g.lineStyle(1, 0x5f8ba3, 0.75);
        g.strokeCircle(dx, dy, 3);
      }
    }

    // PHASE n badge over the boss
    var banOn = false;
    if (bp.banT > 0 && bp.banPhase) {
      bp.banT = Math.max(0, bp.banT - (1 / 60));
      var tot = TRANS_T + 0.15;
      var a = Math.min(1, bp.banT * 4);
      var pop = 1 + 0.18 * Math.max(0, 1 - (tot - bp.banT) / 0.18);
      setTxt(sc.bpTxt, 'PHASE ' + bp.banPhase);
      sc.bpTxt.setColor(LDD.hex(PHASE_COLORS[bp.banPhase - 1])).setVisible(true)
        .setPosition(clamp(b.x, ROAD.x + 70, ROAD.right - 70), b.y - 6)
        .setAlpha(calm() ? Math.min(1, a + 0.2) : a).setScale(pop);
      banOn = true;
    }
    if (!banOn) sc.bpTxt.setVisible(false);

    // CHARGE warning tag (the lane beam carries the 0.8 s warning itself)
    var warnOn = !!(bp.charge && bp.charge.st === 'warn');
    if (warnOn) {
      setTxt(sc.bpWarn, 'CHARGE!');
      sc.bpWarn.setColor(LDD.hex(col)).setVisible(true)
        .setPosition(clamp(bp.charge.tx, ROAD.x + 44, ROAD.right - 44), Math.min(sc.H - 130, b.y + 140))
        .setAlpha(calm() ? 1 : 0.72 + 0.28 * Math.sin((sc.now || 0) / 70));
    } else {
      sc.bpWarn.setVisible(false);
    }

    sc._bpHud = {
      on: true, name: nm, nameText: tr(nm), phase: ph, color: col,
      x: W / 2, y: 110, w: sc.bpName.width || 0, h: sc.bpName.height || 0,
      dots: { y: dy, gap: 13, r: 3.3, x: dx0 },
      banner: banOn, bannerText: banOn ? tr('PHASE ' + bp.banPhase) : '', bannerY: banOn ? b.y - 6 : 0,
      warn: warnOn, warnText: warnOn ? tr('CHARGE!') : '',
      trans: bp.trans > 0, calm: calm()
    };
  }

  /* --------------------------------------------------------------- wraps ----- */

  var baseSpawnCamp = GameScene.prototype.spawnCampaignBoss;
  GameScene.prototype.spawnCampaignBoss = function () {
    var out = baseSpawnCamp ? baseSpawnCamp.apply(this, arguments) : undefined;
    if (this.boss) ensure(this, this.boss);
    return out;
  };

  var baseSpawnBoss = GameScene.prototype.spawnBoss;
  GameScene.prototype.spawnBoss = function () {
    var out = baseSpawnBoss.apply(this, arguments);
    if (this.boss) {
      if (!this.boss.key) this.boss.key = 'dread';
      ensure(this, this.boss);
    }
    return out;
  };

  var baseUpdateBoss = GameScene.prototype.updateBoss;
  GameScene.prototype.updateBoss = function (dt) {
    var b = this.boss;
    if (!b || b.hp <= 0) {
      if (this._bp) this._bp = null;
      if (this._bpHud && this._bpHud.on) hideUi(this);
      return baseUpdateBoss.apply(this, arguments);
    }
    var bp = b._bp || ensure(this, b);
    // non-campaign modes (endless / weekly / daily): phase from HP here;
    // campaign detects the phase in its own updateBoss and calls onPhase
    if (!this.campaign) {
      var ratio = b.hp / b.maxHp;
      var np = ratio <= RATIO_3 ? 3 : ratio <= RATIO_2 ? 2 : 1;
      if (np > (b.phase || 1)) onPhase(this, b, np);
    }
    if (b.entering) {
      baseUpdateBoss.call(this, dt);
      syncHud(this, b);
      return;
    }
    var preX = b.x, preY = b.y;
    if (bp.trans > 0) {
      // boss stops: hold every base attack timer so nothing fires
      var keys = ['shotCd', 'sweepCd', 'alienCd', 'lightningCd', 'armCd', 'ringCd', 'slowCd'];
      for (var i = 0; i < keys.length; i++) {
        if (b[keys[i]] != null) b[keys[i]] = Math.max(b[keys[i]], 0.3);
      }
      // nothing else lands on the player while the boss stops
      var skeys = ['campLaserT', 'laserTimer', 'spawnTimer', 'powerTimer', 'campAlienT'];
      for (var si = 0; si < skeys.length; si++) {
        if (this[skeys[si]] != null) this[skeys[si]] = Math.max(this[skeys[si]], 0.3);
      }
    }
    // non-campaign base fan is replaced by the phase pattern
    if (!this.campaign) b.shotCd = Math.max(b.shotCd || 0, 0.5);
    baseUpdateBoss.call(this, dt);
    if (bp.trans > 0) {
      // frozen during the stop, and the player is safe for these 0.8 s
      b.x = preX; b.y = preY;
      bp.trans = Math.max(0, bp.trans - dt);
      this.invulnMs = Math.max(this.invulnMs || 0, 160);
      syncHud(this, b);
      return;
    }
    if (b.hp > 0) tick(this, b, dt);
    syncHud(this, b);
  };

  var baseKillBoss = GameScene.prototype.killBoss;
  GameScene.prototype.killBoss = function () {
    var b = this.boss;
    var out = baseKillBoss.apply(this, arguments);
    if (b && b._bp) {
      removeAdds(this);
      hideUi(this);
      this._bp = null;
    }
    return out;
  };

  var baseResetRun = GameScene.prototype.resetRun;
  GameScene.prototype.resetRun = function () {
    this._bp = null;
    hideUi(this);
    return baseResetRun.apply(this, arguments);
  };

  /* ---------------------------------------------------------------- public --- */

  function state() {
    var sc = sceneOf();
    var b = sc && sc.boss;
    var bp = sc && sc._bp;
    var ph = b ? (b.phase || 1) : 0;
    return {
      active: !!(bp && b && b.hp > 0), key: bp ? bp.key : '', seed: bp ? bp.seed : 0,
      plan: bp ? bp.plan.slice() : [], phase: ph, pattern: bp && ph ? bp.plan[ph - 1] : '',
      ratios: [RATIO_2, RATIO_3], trans: bp ? +bp.trans.toFixed(3) : 0,
      banner: bp ? +bp.banT.toFixed(3) : 0, bannerPhase: bp ? bp.banPhase : 0,
      color: b && b.color, colors: PHASE_COLORS.slice(),
      charge: bp && bp.charge ? { st: bp.charge.st, t: +bp.charge.t.toFixed(3), tx: +bp.charge.tx.toFixed(1), warn: WARN_T } : null,
      adds: sc ? countAdds(sc) : 0, maxAdds: MAX_ADDS, forced: !!forced,
      ids: PATTERNS.slice(), names: NAMES, transT: TRANS_T,
      hud: sc && sc._bpHud ? sc._bpHud : { on: false }
    };
  }

  LDD.bossphases = {
    PATTERNS: PATTERNS, NAMES: NAMES, PHASE_COLORS: PHASE_COLORS,
    RATIO_2: RATIO_2, RATIO_3: RATIO_3, TRANS_T: TRANS_T, WARN_T: WARN_T, MAX_ADDS: MAX_ADDS, RAIN_WARN: RAIN_WARN,
    planFor: planFromRng,
    rngFor: rngFrom,
    /** Test / balance hook: force one plan, e.g. ['spread','spiral','charge']; [] clears. */
    force: function (list) {
      if (!list || !list.length) { forced = null; return null; }
      if (list.length !== 3) return null;
      var out = [];
      for (var i = 0; i < 3; i++) {
        var p = String(list[i] || '').toLowerCase();
        if (PATTERNS.indexOf(p) < 0) return null;
        if (i > 0 && p === out[i - 1]) return null;
        out.push(p);
      }
      forced = out;
      return forced.slice();
    },
    /** Test hook: pin the run seed of the next boss (null = random again). */
    setSeed: function (sc, seed) {
      if (!sc) return;
      sc._bpSeed = (seed == null) ? null : (seed >>> 0);
    },
    state: state,
    onPhase: onPhase,
    tick: tick,
    syncHud: syncHud
  };
})(window.LDD);
