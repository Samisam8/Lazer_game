/* ============================================================================
 *  LASER DODGE & DASH — GIFT CRATES (piece 33)
 *  A small steel crate with amber light shows up inside the run. Break it with
 *  your shots (normal gun, drone, parry arrows, pickup weapons) and it bursts
 *  into shards and a reward:
 *      +COINS  70%   a few coins fly to the HUD coin counter
 *      SPEED / RAPID  25%   short temp buff (ship speed / faster gun), 7 s
 *      LIFE    5%    +1 life (rare)
 *
 *  Rules:
 *    - campaign level 3 and up, and endless. Never in Boss Rush, Weekly, Daily;
 *    - one crate every 22–30 s from a seeded generator, max 1 on screen;
 *    - it leaves after 9 s unbroken, with no penalty;
 *    - spawn spot is random (edges or middle), away from the ship and enemies,
 *      and no crate while a boss is on screen;
 *    - enemies pass over it and never break it;
 *    - art: assets/sprite/crates/crate_ok|hurt|broken.webp + soft glow;
 *    - HUD: small gift badge under the pickup badge (crate HP, buff timer or
 *      the countdown to the next crate);
 *    - "reduce flash": no strong pulse, no camera flash.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var MONO = LDD.MONO || 'monospace';
  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  var AMBER = 0xffa82e;
  var AMBER_HI = 0xffe096;
  var AMBER_DEEP = 0xc86a12;
  var COIN_COL = 0xffc83c;

  var MIN_LEVEL = 3;        // campaign levels 3 and up
  var SPAWN_MIN = 22;       // seconds between crates (seeded range)
  var SPAWN_MAX = 30;
  var MAX_ON = 1;
  var LIFE = 9;             // seconds before an unbroken crate leaves
  var SPAWN_T = 0.5;        // pop-in pulse time
  var HIT_R = 24;           // crate body radius for shots
  var HP_MIN = 2, HP_MAX = 3;
  var R_COIN = 0.70, R_BUFF = 0.25;     // rest = life (5%)
  var COINS_MIN = 3, COINS_MAX = 7;
  var BUFF_DUR = 7;         // seconds
  var SPEED_MUL = 1.35;
  var FIRE_MUL = 0.72;
  var BURST_T = 0.45;
  var COIN_FLY_T = 0.55;

  var DEF = {
    ok: { tex: 'crate_ok', src: 'assets/sprite/crates/crate_ok.webp' },
    hurt: { tex: 'crate_hurt', src: 'assets/sprite/crates/crate_hurt.webp' },
    broken: { tex: 'crate_broken', src: 'assets/sprite/crates/crate_broken.webp' }
  };
  var ART = [DEF.ok, DEF.hurt, DEF.broken];

  function tr(s) { return LDD.t ? LDD.t(s) : s; }
  function reduceFlash() { return !!(LDD.reduceFlashOn && LDD.reduceFlashOn()); }
  function sceneOf() {
    try {
      var g = window.__lddGame;
      return (g && g.scene && g.scene.scenes && g.scene.scenes[0]) || null;
    } catch (e) { return null; }
  }
  function inBossRush(sc) { return !!(sc.bossRush && sc.bossRush.active); }
  function raw(o, s) {
    if (!o) return;
    if (o._setText) { o._en = s; o._setText(tr(s)); } else o.setText(s);
  }

  /** Why a run cannot get crates ('' = allowed). */
  function blockReason(sc) {
    if (!sc) return 'scene';
    if (inBossRush(sc)) return 'bossrush';
    if (sc.weekly) return 'weekly';
    if (sc.daily) return 'daily';
    if (sc.campaign && (!sc.levelNum || sc.levelNum < MIN_LEVEL)) return 'level';
    return '';
  }
  function eligible(sc) {
    return !!(sc && sc.mode === 'play' && blockReason(sc) === '');
  }

  /* ------------------------------------------------------- temp buff hooks --- */

  var baseSpeedMul = LDD.speedMul;
  LDD.speedMul = function () {
    var m = baseSpeedMul ? baseSpeedMul() : 1;
    var sc = sceneOf();
    if (sc && sc._cr && sc._cr.buff && sc._cr.buff.type === 'speed') m *= SPEED_MUL;
    return m;
  };
  var baseFireCd = LDD.fireCooldown;
  LDD.fireCooldown = function () {
    var v = baseFireCd ? baseFireCd() : 0.16;
    var sc = sceneOf();
    if (sc && sc._cr && sc._cr.buff && sc._cr.buff.type === 'gun') v *= FIRE_MUL;
    return v;
  };

  /* ------------------------------------------------------------ run state --- */

  function fresh(sc) {
    var seed = 0x6733 + ((sc.levelNum || 0) * 104729) +
      (sc.weekly ? 11 : sc.daily ? 22 : sc.campaign ? 33 : 44);
    sc._cr = {
      rng: LDD.seedRng(seed),
      next: 0,
      spawns: 0, broken: 0, expired: 0,
      rewards: { coins: 0, buff: 0, life: 0 },
      coinsGiven: 0, livesGiven: 0,
      sndHit: 0, sndOpen: 0, sndCoins: 0, sndBuff: 0,
      lastReward: '', lastBuff: '', lastReason: '',
      crate: null, buff: null,
      coinsFly: [], shards: [], burst: null, burstTex: ''
    };
    sc._cr.next = SPAWN_MIN + sc._cr.rng() * (SPAWN_MAX - SPAWN_MIN);
    hideArt(sc);
    if (sc._crG) sc._crG.clear();
    if (sc._crHudG) sc._crHudG.clear();
    if (sc.crTxt) sc.crTxt.setVisible(false);
    if (sc.crHudIcon) sc.crHudIcon.setVisible(false);
    sc._crHud = { on: false };
    return sc._cr;
  }

  function hideArt(sc) {
    if (sc._crImg) sc._crImg.setVisible(false);
    if (sc._crBurstImg) sc._crBurstImg.setVisible(false);
  }

  var baseResetRun = GameScene.prototype.resetRun;
  GameScene.prototype.resetRun = function () {
    var out = baseResetRun.apply(this, arguments);
    fresh(this);
    return out;
  };

  /* ---------------------------------------------------------------- preload - */

  var basePreload = GameScene.prototype.preload;
  GameScene.prototype.preload = function () {
    basePreload.apply(this, arguments);
    for (var i = 0; i < ART.length; i++) {
      if (!this.textures.exists(ART[i].tex)) this.load.image(ART[i].tex, LDD.asset(ART[i].src));
    }
  };

  /* ----------------------------------------------------------------- create - */

  var baseCreate = GameScene.prototype.create;
  GameScene.prototype.create = function () {
    baseCreate.apply(this, arguments);
    if (this._crG) return;
    this._crG = this.add.graphics().setDepth(7);
    this._crHudG = this.add.graphics().setDepth(23);
    this._crImg = this.add.image(0, 0, DEF.ok.tex).setDepth(8).setVisible(false);
    this._crBurstImg = this.add.image(0, 0, DEF.broken.tex).setDepth(8).setVisible(false);
    this.crTxt = this.add.text(0, 0, '', {
      fontFamily: MONO, fontSize: '9px', fontStyle: 'bold', color: '#ffe2b0'
    }).setOrigin(0, 0).setDepth(24).setVisible(false);
    this.crHudIcon = this.add.image(0, 0, DEF.ok.tex).setDepth(24).setVisible(false);
    if (!this._cr) fresh(this);
  };

  /* ------------------------------------------------------------- spawning ---- */

  /** Random spot around the edges or the middle, away from ship and enemies. */
  function pickSpot(sc) {
    var cr = sc._cr;
    var rng = cr.rng;
    var road = LDD.ROAD;
    var H = sc.H || 844;
    for (var k = 0; k < 16; k++) {
      var x = road.x + 46 + rng() * (road.w - 92);
      var y = H * (0.24 + rng() * 0.34);
      if (sc.ship && Math.hypot(x - sc.ship.x, y - sc.ship.y) < 110) continue;
      var bad = false;
      var list = sc.enemies || [];
      for (var i = 0; i < list.length; i++) {
        var e = list[i];
        if (!e) continue;
        if (Math.hypot(x - e.x, y - e.y) < (e.r || 16) + HIT_R + 12) { bad = true; break; }
      }
      if (bad) continue;
      if (sc.boss && sc.boss.hp > 0 && Math.hypot(x - sc.boss.x, y - sc.boss.y) < 100) continue;
      return { x: x, y: y };
    }
    return null;
  }

  function rollReward(rng) {
    var r = rng();
    if (r < R_COIN) return { kind: 'coins', coins: COINS_MIN + Math.floor(rng() * (COINS_MAX - COINS_MIN + 1)), buff: '' };
    if (r < R_COIN + R_BUFF) return { kind: 'buff', coins: 0, buff: rng() < 0.5 ? 'speed' : 'gun' };
    return { kind: 'life', coins: 0, buff: '' };
  }

  function spawnCrate(sc, opt) {
    var cr = sc._cr;
    if (!cr) return null;
    opt = opt || {};
    if (cr.crate && !opt.replace) return null;
    var rng = cr.rng;
    var spot = (typeof opt.x === 'number' && typeof opt.y === 'number') ? { x: opt.x, y: opt.y } : pickSpot(sc);
    if (!spot) return null;
    var hp = opt.hp || (HP_MIN + Math.floor(rng() * (HP_MAX - HP_MIN + 1)));
    var reward;
    if (opt.reward) {
      reward = { kind: opt.reward, coins: 0, buff: '' };
      if (opt.reward === 'coins') reward.coins = opt.coins || (COINS_MIN + Math.floor(rng() * (COINS_MAX - COINS_MIN + 1)));
      if (opt.reward === 'buff') reward.buff = opt.buffType === 'speed' || opt.buffType === 'gun' ? opt.buffType : 'speed';
    } else {
      reward = rollReward(rng);
    }
    cr.crate = {
      x: spot.x, y: spot.y, r: HIT_R, hp: hp, maxHp: hp,
      t: 0, life: LIFE, flash: 0, hits: 0,
      wobble: rng() * 6.28,
      reward: reward
    };
    cr.spawns++;
    return cr.crate;
  }

  function spawnPos(sc, x, y, opt) {
    return spawnCrate(sc, Object.assign({ x: x, y: y, replace: true }, opt || {}));
  }

  /* ---------------------------------------------------------------- rewards -- */

  function hudCoinTarget(sc) {
    return { x: W - 52, y: 62 };
  }

  function applyReward(sc, crate) {
    var cr = sc._cr;
    var rw = crate.reward || { kind: 'coins', coins: 5 };
    var x = crate.x, y = crate.y;
    cr.broken++;
    cr.lastReward = rw.kind;
    cr.lastReason = 'broken';
    if (rw.kind === 'coins') {
      var n = rw.coins || 5;
      cr.rewards.coins++;
      cr.coinsGiven += n;
      cr.sndCoins++;
      sc.coinsRun = (sc.coinsRun || 0) + n;
      var tgt = hudCoinTarget(sc);
      for (var i = 0; i < n; i++) {
        var a = (Math.PI * 2 * i) / n + crate.wobble;
        cr.coinsFly.push({
          sx: x + Math.cos(a) * 8, sy: y + Math.sin(a) * 8,
          cx: x + Math.cos(a) * (38 + i * 4), cy: y - 34 - (i % 3) * 12,
          tx: tgt.x, ty: tgt.y, t: -i * 0.045, dur: COIN_FLY_T, x: x, y: y
        });
      }
      if (sc.audio && sc.audio.coins) sc.audio.coins();
      if (sc.showPopup) sc.showPopup(x, y - 30, '+COINS', COIN_COL);
      if (sc.showScore) sc.showScore(x, y - 46, '+' + n);
    } else if (rw.kind === 'buff') {
      var type = rw.buff || 'speed';
      cr.rewards.buff++;
      cr.lastBuff = type;
      cr.buff = { type: type, left: BUFF_DUR, max: BUFF_DUR };
      cr.sndBuff++;
      if (sc.audio && sc.audio.buffUp) sc.audio.buffUp();
      if (sc.ringPulse) sc.ringPulse(sc.ship.x, sc.ship.y, AMBER, 16, 3.6, 380);
      if (sc.showPopup) sc.showPopup(x, y - 30, type === 'speed' ? 'SPEED' : 'RAPID', AMBER);
    } else {
      cr.rewards.life++;
      cr.livesGiven++;
      gainLife(sc);
      if (sc.audio && sc.audio.crateOpen) sc.audio.crateOpen();
      if (sc.showPopup) sc.showPopup(x, y - 30, 'LIFE', 0x6bff9d);
    }
    cr.sndOpen++;
    if (sc.audio && sc.audio.crateOpen && rw.kind !== 'life') sc.audio.crateOpen();
  }

  function gainLife(sc) {
    if (sc.campaign && sc.levelDef) {
      var cap = sc.livesTotal || sc.levelDef.lives || 3;
      sc.hitsLeft = Math.min(cap, (sc.hitsLeft || 0) + 1);
      if (sc.shieldMax != null) {
        sc.shield = Math.min(sc.shieldMax, sc.shieldMax * (sc.hitsLeft / (sc.levelDef.lives || 1)));
      }
    } else if (sc.power) {
      sc.power.shield = Math.min(9, (sc.power.shield || 0) + 1);
    }
  }

  function breakCrate(sc) {
    var cr = sc._cr;
    var c = cr && cr.crate;
    if (!c) return;
    cr.crate = null;
    // shatter particles
    for (var i = 0; i < 12; i++) {
      var a = (Math.PI * 2 * i) / 12 + c.wobble;
      var sp = 90 + (i % 4) * 38;
      cr.shards.push({
        x: c.x, y: c.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 30,
        t: 0, dur: BURST_T + (i % 3) * 0.06, size: 4 + (i % 3) * 2, ang: a, spin: (i % 2 ? 1 : -1) * 6
      });
    }
    cr.burst = { x: c.x, y: c.y, t: 0 };
    cr.burstTex = DEF.broken.tex;
    if (sc.ringPulse) sc.ringPulse(c.x, c.y, AMBER, 14, 3.6, 340);
    if (sc.sparkBurst) sc.sparkBurst.explode(8, c.x, c.y);
    if (sc.audio && sc.audio.crateHit) sc.audio.crateHit();
    if (!reduceFlash() && sc.cameras && sc.cameras.main && sc.cameras.main.flash) {
      sc.cameras.main.flash(70, 40, 26, 8);
    }
    applyReward(sc, c);
  }

  /** A player hit on the crate. Returns true when the crate took the hit. */
  function hitCrate(sc, dmg, hx, hy) {
    var cr = sc && sc._cr;
    var c = cr && cr.crate;
    if (!c) return false;
    var d = dmg || 1;
    c.hp -= d;
    c.hits++;
    c.flash = 0.14;
    cr.sndHit++;
    if (sc.sparkBurst) sc.sparkBurst.explode(3, hx != null ? hx : c.x, hy != null ? hy : c.y);
    if (sc.audio && sc.audio.crateHit) sc.audio.crateHit();
    if (c.hp <= 0) breakCrate(sc);
    return true;
  }

  /* ------------------------------------------------------- hit hooks (shots) - */

  // 1. player shots (normal gun, triple, wide beam): before enemies so a bolt
  //    that reaches the crate stops there.
  var baseCheckHits = GameScene.prototype.checkHits;
  GameScene.prototype.checkHits = function () {
    var cr = this._cr;
    if (cr && cr.crate && this.mode === 'play') {
      var c = cr.crate;
      for (var i = this.shots.length - 1; i >= 0; i--) {
        var s = this.shots[i];
        if (!s) continue;
        if (Math.hypot(s.x - c.x, s.y - c.y) < c.r + (s.hr || 6)) {
          var sx = s.x, sy = s.y, sd = s.dmg || 1;
          this.shots.splice(i, 1);
          hitCrate(this, sd, sx, sy);
          if (!cr.crate) break;
        }
      }
    }
    return baseCheckHits.apply(this, arguments);
  };

  /** Drone bullet hook (called from laser-dodge-drone.js). */
  function droneShot(sc, s) {
    var cr = sc && sc._cr;
    var c = cr && cr.crate;
    if (!c || sc.mode !== 'play') return false;
    if (Math.hypot(s.x - c.x, s.y - c.y) >= c.r + 6) return false;
    return hitCrate(sc, s.dmg || 1, s.x, s.y);
  }

  /** Pickup missile hook (called from laser-dodge-pickups.js). */
  function missileHit(sc, m) {
    var cr = sc && sc._cr;
    var c = cr && cr.crate;
    if (!c || sc.mode !== 'play') return false;
    if (Math.hypot(m.x - c.x, m.y - c.y) >= c.r + 6) return false;
    return hitCrate(sc, m.dmg || 1, m.x, m.y);
  }

  /** Parry arrow hook (called from laser-dodge-parry.js). */
  function reflectHit(sc, p) {
    var cr = sc && sc._cr;
    var c = cr && cr.crate;
    if (!c || sc.mode !== 'play') return false;
    if (Math.hypot(p.x - c.x, p.y - c.y) >= c.r + 7) return false;
    return hitCrate(sc, p.dmg || 1, p.x, p.y);
  }

  /** Homing missile target helper: the crate is a valid target. */
  function nearest(sc, x, y) {
    var cr = sc && sc._cr;
    var c = cr && cr.crate;
    return c ? c : null;
  }

  /* ------------------------------------------------------------------ step --- */

  function step(sc, dt) {
    var cr = sc._cr;
    if (!cr) return;
    var mode = sc.mode;
    if (mode !== 'play' && mode !== 'pause') {
      cr.crate = null;
      cr.coinsFly.length = 0;
      cr.shards.length = 0;
      cr.burst = null;
      cr.buff = null;
      renderAll(sc);
      return;
    }
    if (mode === 'pause') { renderAll(sc); return; }
    if (sc.introT > 0) { renderAll(sc); return; }

    // temp buff timer
    if (cr.buff) {
      cr.buff.left -= dt;
      if (cr.buff.left <= 0) cr.buff = null;
    }

    // crate: wobble, flash, expiry, spawn timer
    var c = cr.crate;
    if (c) {
      c.t += dt;
      c.life -= dt;
      if (c.flash > 0) c.flash = Math.max(0, c.flash - dt);
      if (c.life <= 0) {
        cr.crate = null;
        cr.expired++;
        cr.lastReason = 'expire';
      }
    }
    // spawn clock: ticks while no boss is on screen; a new crate starts
    // 22-30 s after the previous one (the old one is long gone by then)
    if (eligible(sc) && !sc.levelDone && !(sc.boss && sc.boss.hp > 0)) {
      cr.next -= dt;
      if (!cr.crate && cr.next <= 0) {
        var made = spawnCrate(sc);
        if (made) cr.next = SPAWN_MIN + cr.rng() * (SPAWN_MAX - SPAWN_MIN);
        else cr.next = 0.2;
      }
    }

    // flying coins (credited at break; this is the visual trip to the HUD)
    for (var i = cr.coinsFly.length - 1; i >= 0; i--) {
      var f = cr.coinsFly[i];
      f.t += dt;
      if (f.t < 0) { f.x = f.sx; f.y = f.sy; continue; }
      var k = Math.min(1, f.t / f.dur);
      if (k >= 1) { cr.coinsFly.splice(i, 1); continue; }
      var e = k * k * (3 - 2 * k);
      var inv = 1 - e;
      f.x = inv * inv * f.sx + 2 * inv * e * f.cx + e * e * f.tx;
      f.y = inv * inv * f.sy + 2 * inv * e * f.cy + e * e * f.ty;
    }

    // shards + burst frame
    for (var j = cr.shards.length - 1; j >= 0; j--) {
      var p = cr.shards[j];
      p.t += dt;
      if (p.t >= p.dur) { cr.shards.splice(j, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vx *= (1 - 1.6 * dt); p.vy = p.vy * (1 - 1.6 * dt) + 60 * dt;
      p.ang += p.spin * dt;
    }
    if (cr.burst) {
      cr.burst.t += dt;
      if (cr.burst.t >= BURST_T) cr.burst = null;
    }

    renderAll(sc);
  }

  var baseUpdate = GameScene.prototype.update;
  GameScene.prototype.update = function (time, delta) {
    var out = baseUpdate.apply(this, arguments);
    try { step(this, Math.min(delta || 16.67, 50) / 1000); } catch (e) { /* never block the loop */ }
    return out;
  };

  /* ----------------------------------------------------------------- render -- */

  function renderAll(sc) {
    if (!sc._crG) return;
    var cr = sc._cr;
    var g = sc._crG;
    g.clear();
    if (!cr) { hideArt(sc); return; }
    var calm = reduceFlash();
    var now = sc.now || 0;
    var playing = sc.mode === 'play' || sc.mode === 'pause';

    // ---- crate ------------------------------------------------------------
    var c = playing ? cr.crate : null;
    if (c) {
      var k = Math.min(1, c.t / SPAWN_T);
      var ease = 1 - Math.pow(1 - k, 3);
      var pulseAmp = calm ? 0.02 : 0.06;
      var pulse = 1 + pulseAmp * Math.sin(now / 150 + c.wobble);
      var size = 46 * (0.55 + 0.45 * ease) * pulse;
      var glowA = (calm ? 0.10 : 0.14 + 0.05 * Math.sin(now / 170 + c.wobble)) * ease;
      // soft amber halo + spawn ring
      g.fillStyle(AMBER, glowA);
      g.fillCircle(c.x, c.y, 36 * pulse);
      g.fillStyle(AMBER, glowA * 0.7);
      g.fillCircle(c.x, c.y, 25 * pulse);
      if (c.t < SPAWN_T + 0.15) {
        var rk = Math.min(1, c.t / (SPAWN_T + 0.15));
        g.lineStyle(2, AMBER_HI, (1 - rk) * (calm ? 0.4 : 0.8));
        g.strokeCircle(c.x, c.y, 22 + rk * 20);
      }
      // small hit flash ring
      if (c.flash > 0) {
        g.lineStyle(2.4, AMBER_HI, Math.min(1, c.flash / 0.14) * (calm ? 0.5 : 0.9));
        g.strokeCircle(c.x, c.y, 27 + (1 - c.flash / 0.14) * 8);
      }
      // HP pips above the crate
      var pw = 30, ph = 4, px = c.x - pw / 2, py = c.y - 34;
      g.fillStyle(0x100c06, 0.8);
      g.fillRoundedRect(px - 1.5, py - 1.5, pw + 3, ph + 3, 3);
      var seg = pw / c.maxHp;
      for (var sI = 0; sI < c.maxHp; sI++) {
        if (sI < c.hp) g.fillStyle(sI === c.hp - 1 && c.hp === 1 ? 0xff5a3c : AMBER, 0.95);
        else g.fillStyle(0x3a2a14, 0.9);
        g.fillRoundedRect(px + sI * seg + 1, py, seg - 2, ph, 1.5);
      }
      // picture
      var hurt = c.hp < c.maxHp;
      var tex = hurt ? DEF.hurt.tex : DEF.ok.tex;
      var im = sc._crImg;
      if (im) {
        if (sc.textures && sc.textures.exists(tex)) {
          if (im.texture.key !== tex) im.setTexture(tex);
          im.setPosition(c.x, c.y)
            .setDisplaySize(size, size)
            .setAngle(Math.sin(c.t * 1.7 + c.wobble) * 4)
            .setAlpha(c.t < SPAWN_T + 0.15 ? 0.55 + 0.45 * ease : 1)
            .setVisible(true);
        } else {
          im.setVisible(false);
          g.fillStyle(AMBER, 0.95);
          g.fillRoundedRect(c.x - 18, c.y - 16, 36, 32, 6);
          g.fillStyle(AMBER_DEEP, 1);
          g.fillRect(c.x - 18, c.y - 3, 36, 6);
        }
      }
    } else if (sc._crImg) {
      sc._crImg.setVisible(false);
    }

    // ---- burst frame + shards --------------------------------------------
    if (playing && cr.burst) {
      var b = cr.burst;
      var bk = Math.min(1, b.t / BURST_T);
      if (sc._crBurstImg && sc.textures && sc.textures.exists(DEF.broken.tex)) {
        if (sc._crBurstImg.texture.key !== DEF.broken.tex) sc._crBurstImg.setTexture(DEF.broken.tex);
        var bs = 52 + 34 * bk;
        sc._crBurstImg.setPosition(b.x, b.y).setDisplaySize(bs, bs)
          .setAngle(bk * 24).setAlpha((1 - bk * bk) * (calm ? 0.8 : 1)).setVisible(true);
      }
    } else if (sc._crBurstImg) {
      sc._crBurstImg.setVisible(false);
    }
    if (playing) {
      for (var i = 0; i < cr.shards.length; i++) {
        var p = cr.shards[i];
        var pk = p.t / p.dur;
        var a = (1 - pk) * (calm ? 0.7 : 0.95);
        g.fillStyle(pk < 0.5 ? AMBER_HI : AMBER, a);
        var dx = Math.cos(p.ang) * p.size, dy = Math.sin(p.ang) * p.size;
        g.fillTriangle(p.x + dx, p.y + dy, p.x - dy * 0.7, p.y + dx * 0.7, p.x - dx, p.y - dy);
      }
    }

    // ---- coins flying to the HUD coin counter ----------------------------
    if (playing) {
      for (var m = 0; m < cr.coinsFly.length; m++) {
        var f = cr.coinsFly[m];
        if (f.t < 0) continue;
        var fa = f.t < f.dur * 0.8 ? 1 : Math.max(0, 1 - (f.t - f.dur * 0.8) / (f.dur * 0.2));
        g.fillStyle(COIN_COL, 0.28 * fa);
        g.fillCircle(f.x, f.y, 7.5);
        g.fillStyle(COIN_COL, 0.96 * fa);
        g.fillCircle(f.x, f.y, 4.6);
        g.fillStyle(0xfff4c2, 0.95 * fa);
        g.fillCircle(f.x - 1.2, f.y - 1.2, 1.8);
      }
    }

    // ---- buff sparkle around the ship (subtle) ---------------------------
    if (playing && cr.buff && sc.ship && sc.ship.visible) {
      var col = cr.buff.type === 'speed' ? 0x7ff0ff : AMBER;
      var ba = calm ? 0.25 : 0.35 + 0.18 * Math.sin(now / 120);
      g.lineStyle(2, col, ba);
      g.strokeCircle(sc.ship.x, sc.ship.y, 28 + (calm ? 0 : 3 * Math.sin(now / 110)));
    }
  }

  /* -------------------------------------------------------------------- HUD -- */

  function drawHud(sc) {
    if (!sc._crHudG) return;
    var cr = sc._cr;
    var g = sc._crHudG;
    var show = !!(cr && sc.hudOn && (sc.mode === 'play' || sc.mode === 'pause') && blockReason(sc) === '');
    var calm = reduceFlash();
    if (!show) {
      g.clear();
      if (sc.crTxt) sc.crTxt.setVisible(false);
      if (sc.crHudIcon) sc.crHudIcon.setVisible(false);
      sc._crHud = { on: false };
      return;
    }
    var bossOn = !!(sc.boss && sc.boss.hp > 0);
    var w = 150, h = 22;
    var x = Math.round(W / 2 - w / 2);
    var y = bossOn ? 216 : 158;
    var c = cr.crate;
    var buff = cr.buff;
    var mode = buff ? 'buff' : c ? 'crate' : 'next';
    var col = mode === 'buff' ? (buff.type === 'speed' ? 0x7ff0ff : AMBER) : AMBER;
    var ratio = 0, label = '', enLabel = '', left = 0, kw = 'GIFT', rest = '';
    if (mode === 'buff') {
      kw = buff.type === 'speed' ? 'SPEED' : 'RAPID';
      rest = '  ' + Math.max(0, buff.left).toFixed(1) + 's';
      ratio = Math.max(0, Math.min(1, buff.left / buff.max));
      left = buff.left;
    } else if (mode === 'crate') {
      rest = '  ' + c.hp + '/' + c.maxHp;
      ratio = Math.max(0, Math.min(1, c.life / LIFE));
      left = c.life;
    } else {
      var nx = Math.max(0, cr.next);
      rest = '  ' + Math.ceil(nx) + 's';
      ratio = 0;
      left = nx;
    }
    enLabel = kw + rest;
    label = tr(kw) + rest;
    var pulse = calm ? 0 : 0.5 + 0.5 * Math.sin((sc.now || 0) / 130);

    g.clear();
    g.fillStyle(0x0c1016, 0.82);
    g.fillRoundedRect(x, y, w, h, 11);
    g.lineStyle(1.4, col, (mode === 'next' ? 0.45 : 0.6) + 0.3 * pulse);
    g.strokeRoundedRect(x, y, w, h, 11);
    // small bar: buff timer / crate life
    if (mode !== 'next') {
      var bx = x + 32, bw = w - 40, by = y + h - 6.5, bh = 3;
      g.fillStyle(0x1c1608, 0.95);
      g.fillRoundedRect(bx, by, bw, bh, 1.5);
      g.fillStyle(col, 0.92);
      g.fillRoundedRect(bx, by, Math.max(2, bw * ratio), bh, 1.5);
    }
    var hasTex = !!(sc.textures && sc.textures.exists(DEF.ok.tex));
    if (sc.crHudIcon) {
      if (hasTex) {
        if (sc.crHudIcon.texture.key !== DEF.ok.tex) sc.crHudIcon.setTexture(DEF.ok.tex);
        sc.crHudIcon.setPosition(x + 16, y + h / 2 - (mode === 'next' ? 0 : 1)).setDisplaySize(18, 18)
          .setAlpha(mode === 'next' ? 0.75 : 1).setVisible(true);
      } else {
        sc.crHudIcon.setVisible(false);
        g.fillStyle(AMBER, 1);
        g.fillCircle(x + 16, y + h / 2, 7);
      }
    }
    if (sc.crTxt) {
      sc.crTxt._en = enLabel;
      if (sc.crTxt._setText) sc.crTxt._setText(label); else sc.crTxt.setText(label);
      sc.crTxt.setColor(LDD.hex(col)).setPosition(x + 30, y + 3).setVisible(true).setAlpha(mode === 'next' ? 0.8 : 1);
    }
    sc._crHud = {
      on: true, mode: mode, label: label, en: enLabel, left: +left.toFixed(2), ratio: +ratio.toFixed(3),
      x: x, y: y, w: w, h: h, calm: calm, pulse: +pulse.toFixed(3),
      icon: hasTex, iconX: x + 16, iconY: y + h / 2, iconSize: 18,
      buff: buff ? buff.type : '', crateHp: c ? c.hp : 0
    };
  }

  var baseRenderHud = GameScene.prototype.renderHud;
  GameScene.prototype.renderHud = function () {
    baseRenderHud.apply(this, arguments);
    drawHud(this);
  };

  /* ----------------------------------------------------------------- public -- */

  function state(sc) {
    sc = sc || sceneOf();
    if (!sc) return { ok: false };
    var cr = sc._cr || {};
    var c = cr.crate || null;
    var b = cr.buff || null;
    return {
      ok: true,
      mode: sc.mode,
      eligible: eligible(sc),
      blocked: blockReason(sc),
      level: sc.levelNum || 0,
      campaign: !!sc.campaign,
      endless: !sc.campaign && !sc.daily && !sc.weekly && !inBossRush(sc),
      boss: !!(sc.boss && sc.boss.hp > 0),
      levelDone: !!sc.levelDone,
      next: cr.next != null ? +cr.next.toFixed(3) : null,
      spawns: cr.spawns || 0,
      broken: cr.broken || 0,
      expired: cr.expired || 0,
      rewards: cr.rewards || { coins: 0, buff: 0, life: 0 },
      coinsGiven: cr.coinsGiven || 0,
      livesGiven: cr.livesGiven || 0,
      lastReward: cr.lastReward || '',
      lastBuff: cr.lastBuff || '',
      lastReason: cr.lastReason || '',
      sndHit: cr.sndHit || 0,
      sndOpen: cr.sndOpen || 0,
      sndCoins: cr.sndCoins || 0,
      sndBuff: cr.sndBuff || 0,
      crate: c ? {
        x: +c.x.toFixed(1), y: +c.y.toFixed(1), r: c.r,
        hp: c.hp, maxHp: c.maxHp, hits: c.hits,
        t: +c.t.toFixed(3), life: +Math.max(0, c.life).toFixed(3), flash: +c.flash.toFixed(3),
        reward: c.reward ? { kind: c.reward.kind, coins: c.reward.coins, buff: c.reward.buff } : null,
        tex: (sc.textures && sc.textures.exists(DEF.ok.tex)) ? (c.hp < c.maxHp ? DEF.hurt.tex : DEF.ok.tex) : '',
        imgVisible: !!(sc._crImg && sc._crImg.visible),
        imgW: sc._crImg && sc._crImg.visible ? Math.round(sc._crImg.displayWidth) : 0,
        imgTex: sc._crImg && sc._crImg.visible ? sc._crImg.texture.key : ''
      } : null,
      buff: b ? { type: b.type, left: +Math.max(0, b.left).toFixed(3), max: b.max, ratio: +Math.max(0, Math.min(1, b.left / b.max)).toFixed(3) } : null,
      speedMul: +(LDD.speedMul ? LDD.speedMul() : 1).toFixed(4),
      fireCd: +(LDD.fireCooldown ? LDD.fireCooldown() : 0).toFixed(4),
      coinsFly: (cr.coinsFly || []).map(function (f) { return { x: +f.x.toFixed(1), y: +f.y.toFixed(1), t: +f.t.toFixed(2) }; }),
      shards: (cr.shards || []).length,
      burst: cr.burst ? { x: cr.burst.x, y: cr.burst.y, t: +cr.burst.t.toFixed(3), img: !!(sc._crBurstImg && sc._crBurstImg.visible), tex: sc._crBurstImg && sc._crBurstImg.visible ? sc._crBurstImg.texture.key : '' } : null,
      hasArt: ART.every(function (a) { return !!(sc.textures && sc.textures.exists(a.tex)); }),
      hud: sc._crHud || { on: false },
      text: sc.crTxt ? { visible: !!sc.crTxt.visible, en: sc.crTxt._en || '', text: sc.crTxt.text, x: sc.crTxt.x, y: sc.crTxt.y } : null,
      reduceFlash: reduceFlash(),
      coinsRun: sc.coinsRun || 0,
      hitsLeft: sc.hitsLeft || 0
    };
  }

  LDD.crates = {
    DEF: DEF,
    ART: ART,
    MIN_LEVEL: MIN_LEVEL,
    SPAWN_MIN: SPAWN_MIN,
    SPAWN_MAX: SPAWN_MAX,
    MAX_ON: MAX_ON,
    LIFE: LIFE,
    SPAWN_T: SPAWN_T,
    HIT_R: HIT_R,
    HP_MIN: HP_MIN,
    HP_MAX: HP_MAX,
    R_COIN: R_COIN,
    R_BUFF: R_BUFF,
    COINS_MIN: COINS_MIN,
    COINS_MAX: COINS_MAX,
    BUFF_DUR: BUFF_DUR,
    SPEED_MUL: SPEED_MUL,
    FIRE_MUL: FIRE_MUL,
    BURST_T: BURST_T,
    eligible: eligible,
    blockReason: blockReason,
    hasArt: function (sc) {
      sc = sc || sceneOf();
      return ART.every(function (a) { return !!(sc && sc.textures && sc.textures.exists(a.tex)); });
    },
    hitCrate: function (dmg, sc) { sc = sc || sceneOf(); return hitCrate(sc, dmg == null ? 1 : dmg); },
    droneShot: droneShot,
    missileHit: missileHit,
    reflectHit: reflectHit,
    nearest: nearest,
    spawn: function (opt, sc) {
      sc = sc || sceneOf();
      if (!sc || !sc._cr) return null;
      var c = spawnPos(sc, opt && opt.x, opt && opt.y, opt || {});
      return c ? { x: c.x, y: c.y, hp: c.hp, maxHp: c.maxHp, reward: c.reward } : null;
    },
    state: state
  };
})(window.LDD);
