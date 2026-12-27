/* ============================================================================
 *  LASER DODGE & DASH — power pickups (piece 31)
 *  Timed weapons that fall from the top of the play field. Pick one up and
 *  your gun changes for a few seconds; a new pickup replaces the old one.
 *
 *    TRIPLE     3 bolts in a fan (±14°)                    10 s
 *    WIDE BEAM  one wide bolt (width ×2.2, damage ×1.5)     8 s
 *    HOMING     2 homing missiles every 0.5 s (light hit)  10 s
 *
 *  Drops: from campaign level 4 (not on boss levels, not on "no power-up"
 *  levels) and in endless. Never in Boss Rush, Weekly, Daily, Crazy Night or
 *  ASSIST. One drop every 18–28 s from a seeded generator, max 2 on screen.
 *  Score, kills and stars use the normal enemy path, so nothing else changes.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var MONO = LDD.MONO || 'monospace';
  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  var DUR = { triple: 10, beam: 8, homing: 10 };
  var ORDER = ['triple', 'beam', 'homing'];
  var DEF = {
    triple: { label: 'TRIPLE', color: 0xff9a3c, tex: 'pk_triple', src: 'assets/sprite/pickups/pk_triple.webp' },
    beam: { label: 'WIDE BEAM', color: 0xff3d9a, tex: 'pk_beam', src: 'assets/sprite/pickups/pk_beam.webp' },
    homing: { label: 'HOMING', color: 0x9dff6b, tex: 'pk_homing', src: 'assets/sprite/pickups/pk_homing.webp' }
  };

  var MIN_LEVEL = 4;        // campaign levels 4 and up
  var SPAWN_MIN = 18;       // seconds between drops (seeded random in range)
  var SPAWN_MAX = 28;
  var MAX_ON = 2;           // pickups allowed on screen at once
  var FALL_SPEED = 62;      // px/s, slow float from the top
  var PICK_R = 30;          // collect radius around the ship
  var TOP_Y = -22;          // spawn point above the top edge

  var TRI_DEG = 14;
  var TRI_ANG = TRI_DEG * Math.PI / 180;
  var BEAM_W = 2.2;         // beam width multiplier
  var BEAM_DMG = 1.5;       // beam damage multiplier
  var HOMING_CD = 0.5;      // seconds between homing volleys
  var HOMING_DMG = 1;       // light hit per missile
  var HOMING_SPEED = 440;
  var HOMING_LIFE = 2.6;
  var HOMING_TURN = 5.5;    // rad/s
  var MISSILE_MAX = 16;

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

  /** Why a run cannot get pickups ('' = allowed). */
  function blockReason(sc) {
    if (!sc) return 'scene';
    if (inBossRush(sc)) return 'bossrush';
    if (sc.weekly) return 'weekly';
    if (sc.daily) return 'daily';
    if (sc.crazy) return 'crazy';
    if (sc.assist) return 'assist';
    if (sc.campaign) {
      if (!sc.levelNum || sc.levelNum < MIN_LEVEL) return 'level';
      if (sc.levelDef && sc.levelDef.boss) return 'boss';
      if (sc.levelDef && sc.levelDef.powers === false) return 'nopowers';
    }
    return '';
  }

  function eligible(sc) {
    return !!(sc && sc.mode === 'play' && blockReason(sc) === '');
  }

  /* ------------------------------------------------------------ run state --- */

  var baseResetRun = GameScene.prototype.resetRun;
  GameScene.prototype.resetRun = function () {
    var out = baseResetRun.apply(this, arguments);
    var sc = this;
    // one seeded generator per run, so the drop times and types repeat
    var seed = 0x5151 + ((sc.levelNum || 0) * 7919) + (sc.weekly ? 101 : sc.daily ? 202 : sc.campaign ? 303 : 404);
    sc._pk = {
      rng: LDD.seedRng(seed),
      next: 0,
      spawns: 0, collected: 0, replaced: 0, ends: 0,
      sndPickup: 0, sndEnd: 0,
      lastType: '', lastReason: '',
      list: [], active: null, missiles: [], homingCd: 0
    };
    sc._pk.next = SPAWN_MIN + sc._pk.rng() * (SPAWN_MAX - SPAWN_MIN);
    if (sc._pkImgs) for (var i = 0; i < sc._pkImgs.length; i++) sc._pkImgs[i].setVisible(false);
    if (sc._pkG) sc._pkG.clear();
    if (sc._pkHudG) sc._pkHudG.clear();
    if (sc.pkTxt) sc.pkTxt.setVisible(false);
    if (sc.pkHudIcon) sc.pkHudIcon.setVisible(false);
    sc._pkHud = { on: false };
    return out;
  };

  /* ---------------------------------------------------------------- preload - */

  var basePreload = GameScene.prototype.preload;
  GameScene.prototype.preload = function () {
    basePreload.apply(this, arguments);
    for (var i = 0; i < ORDER.length; i++) {
      var d = DEF[ORDER[i]];
      if (LDD.atlasTex) LDD.atlasTex(this, d.tex, d.src);
      else if (!this.textures.exists(d.tex)) this.load.image(d.tex, LDD.asset(d.src));
    }
  };

  /* ------------------------------------------------------------------ create - */

  var baseCreate = GameScene.prototype.create;
  GameScene.prototype.create = function () {
    baseCreate.apply(this, arguments);
    if (this._pkHudG) return;
    this._pkG = this.add.graphics().setDepth(7);
    this._pkHudG = this.add.graphics().setDepth(23);
    this._pkImgs = [];
    this.pkTxt = this.add.text(0, 0, '', {
      fontFamily: MONO, fontSize: '10px', fontStyle: 'bold', color: '#ffffff'
    }).setOrigin(0, 0).setDepth(24).setVisible(false);
    this.pkHudIcon = this.add.image(0, 0, DEF.triple.tex).setDepth(24).setVisible(false);
  };

  /* ------------------------------------------------------------- spawning ---- */

  function spawnPickup(sc, forceType) {
    var pk = sc._pk;
    if (!pk) return null;
    var rng = pk.rng;
    var road = LDD.ROAD;
    var type = forceType && DEF[forceType] ? forceType : ORDER[Math.floor(rng() * ORDER.length)];
    var x = road.x + 42 + rng() * (road.w - 84);
    var amp = 9 + rng() * 14;
    var phase = rng() * 6.28;
    // keep the field at MAX_ON: a forced drop replaces the oldest one
    while (pk.list.length >= MAX_ON) pk.list.shift();
    var p = { type: type, x: x, x0: x, y: TOP_Y, t: 0, amp: amp, phase: phase, vy: FALL_SPEED };
    pk.list.push(p);
    pk.spawns++;
    return p;
  }

  function collect(sc, p, idx) {
    var pk = sc._pk;
    pk.list.splice(idx, 1);
    var d = DEF[p.type];
    if (pk.active) pk.replaced++;
    pk.collected++;
    pk.lastType = p.type;
    pk.active = { type: p.type, left: DUR[p.type], max: DUR[p.type] };
    pk.homingCd = 0;
    pk.sndPickup++;
    if (sc.audio && sc.audio.pickup) sc.audio.pickup();
    if (sc.ringPulse) sc.ringPulse(sc.ship.x, sc.ship.y, d.color, 18, 3.4, 420);
    if (sc.showPopup) sc.showPopup(sc.ship.x, sc.ship.y - 34, d.label + '!', d.color);
    if (!reduceFlash() && sc.cameras && sc.cameras.main && sc.cameras.main.flash) sc.cameras.main.flash(90, 20, 40, 50);
  }

  function endWeapon(sc, reason) {
    var pk = sc._pk;
    if (!pk || !pk.active) return;
    pk.active = null;
    pk.ends++;
    pk.lastReason = reason || '';
    if (reason === 'time') {
      pk.sndEnd++;
      if (sc.audio && sc.audio.pickupEnd) sc.audio.pickupEnd();
    }
  }

  /* ---------------------------------------------------------------- homing --- */

  function nearestTarget(sc, x, y) {
    var best = null;
    var bd = Infinity;
    var list = sc.enemies || [];
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (!e || e.y > sc.H + 20) continue;
      var dx = e.x - x, dy = e.y - y;
      var q = dx * dx + dy * dy;
      if (q < bd) { bd = q; best = e; }
    }
    if (LDD.crates) {
      var c = LDD.crates.nearest(sc, x, y);
      if (c) {
        var cdx = c.x - x, cdy = c.y - y, cq = cdx * cdx + cdy * cdy;
        if (cq < bd) { bd = cq; best = c; }
      }
    }
    return best;
  }

  function launchPair(sc) {
    var pk = sc._pk;
    for (var k = -1; k <= 1; k += 2) {
      if (pk.missiles.length >= MISSILE_MAX) break;
      pk.missiles.push({
        x: sc.ship.x + k * 15, y: sc.ship.y - 8,
        vx: k * 80, vy: -300, ang: -Math.PI / 2,
        life: HOMING_LIFE, dmg: HOMING_DMG, age: 0
      });
    }
    pk.sndShot = (pk.sndShot || 0) + 1;
  }

  function normAngle(a) {
    while (a > Math.PI) a -= Math.PI * 2;
    while (a < -Math.PI) a += Math.PI * 2;
    return a;
  }

  function updateMissiles(sc, dt) {
    var pk = sc._pk;
    var list = pk.missiles;
    for (var i = list.length - 1; i >= 0; i--) {
      var m = list[i];
      m.age += dt;
      m.life -= dt;
      var tgt = nearestTarget(sc, m.x, m.y) || ((sc.boss && sc.boss.hp > 0) ? sc.boss : null);
      if (tgt) {
        var want = Math.atan2(tgt.y - m.y, tgt.x - m.x);
        var diff = normAngle(want - m.ang);
        var step = HOMING_TURN * dt;
        m.ang += Math.max(-step, Math.min(step, diff));
      }
      var spd = Math.min(HOMING_SPEED, 240 + m.age * 620);
      m.vx = Math.cos(m.ang) * spd;
      m.vy = Math.sin(m.ang) * spd;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.life <= 0 || m.y < -30 || m.y > sc.H + 30 || m.x < -30 || m.x > W + 30) {
        list.splice(i, 1);
        continue;
      }
      var hit = false;
      for (var j = (sc.enemies || []).length - 1; j >= 0; j--) {
        var e = sc.enemies[j];
        if (Math.hypot(m.x - e.x, m.y - e.y) < e.r + 6) {
          if (e.shieldHp > 0) {
            e.shieldHp--;
            e.flash = 0.12;
            if (sc.sparkBurst) sc.sparkBurst.explode(2, e.x, e.y);
          } else {
            sc.hitEnemy(e, m.dmg);
          }
          hit = true;
          break;
        }
      }
      if (!hit && LDD.crates && LDD.crates.missileHit(sc, m)) hit = true;
      if (!hit && sc.boss && sc.boss.hp > 0) {
        var b = sc.boss;
        if (Math.abs(m.x - b.x) < 40 && Math.abs(m.y - b.y) < 42) {
          b.hp -= m.dmg;
          b.flash = 0.1;
          if (sc.bossPhaseBreak) sc.bossPhaseBreak();
          if (sc.sparkBurst) sc.sparkBurst.explode(3, m.x, m.y);
          if (b.hp <= 0) sc.killBoss();
          hit = true;
        }
      }
      if (hit) {
        if (sc.sparkBurst) sc.sparkBurst.explode(3, m.x, m.y);
        list.splice(i, 1);
      }
    }
  }

  /* ---------------------------------------------------------------- shooting - */

  var baseTryShoot = GameScene.prototype.tryShoot;
  GameScene.prototype.tryShoot = function (rateScale) {
    var pk = this._pk;
    var a = pk && pk.active;
    if (!a || a.left <= 0 || this.mode !== 'play' || this.fireCd > 0) {
      return baseTryShoot.apply(this, arguments);
    }
    var scale = rateScale || 1;
    this.fireCd = LDD.fireCooldown() * scale;
    var y = this.ship.y - 22;
    var spd = LDD.BULLET_SPD;
    var od = (this.overdrive && this.overdrive.active && !(this.bossRush && this.bossRush.active)) ? LDD.overdrive.MUL : 1;

    if (a.type === 'triple') {
      var sx = Math.sin(TRI_ANG), cx = Math.cos(TRI_ANG);
      this.shots.push({ x: this.ship.x - 8, y: y, vx: -sx * spd, vy: -cx * spd, dmg: od, pk: 'triple' });
      this.shots.push({ x: this.ship.x, y: y - 6, vx: 0, vy: -spd * 1.05, dmg: od, pk: 'triple' });
      this.shots.push({ x: this.ship.x + 8, y: y, vx: sx * spd, vy: -cx * spd, dmg: od, pk: 'triple' });
    } else if (a.type === 'beam') {
      this.shots.push({
        x: this.ship.x, y: y - 2, vx: 0, vy: -spd * 1.05,
        dmg: od * BEAM_DMG, pk: 'beam', hr: 6 * BEAM_W, pw: BEAM_W
      });
    } else {
      // homing: the main gun is off, the missiles do the work
      return;
    }

    // ship XP level 4 extra wide bolt stays on
    if (LDD.shipxp && LDD.shipxp.weaponActive && LDD.shipxp.weaponActive()) {
      this.shots.push({ x: this.ship.x, y: y + 4, vx: 0, vy: -spd * 0.92, wide: true, dmg: od });
    }
    if (this.sparkBurst) this.sparkBurst.explode(2, this.ship.x, y);
    if (this.audio) this.audio.shoot();
  };

  /* ----------------------------------------------------------------- update - */

  function step(sc, dt) {
    var pk = sc._pk;
    if (!pk) return;
    var mode = sc.mode;
    if (mode !== 'play' && mode !== 'pause') {
      if (pk.active) endWeapon(sc, 'run');
      pk.list.length = 0;
      pk.missiles.length = 0;
      renderAll(sc);
      return;
    }
    if (mode === 'pause') { renderAll(sc); return; }
    if (sc.introT > 0) { renderAll(sc); return; }

    // weapon timer
    if (pk.active) {
      pk.active.left -= dt;
      if (pk.active.left <= 0) endWeapon(sc, 'time');
    }

    // homing volleys: two missiles every 0.5 s
    if (pk.active && pk.active.type === 'homing' && !sc.levelDone) {
      pk.homingCd -= dt;
      var guard = 0;
      while (pk.homingCd <= 0 && guard++ < 3) {
        launchPair(sc);
        pk.homingCd += HOMING_CD;
      }
    }
    updateMissiles(sc, dt);

    // falling pickups
    var road = LDD.ROAD;
    for (var i = pk.list.length - 1; i >= 0; i--) {
      var p = pk.list[i];
      p.t += dt;
      p.y += p.vy * dt;
      p.x = p.x0 + Math.sin(p.t * 1.5 + p.phase) * p.amp;
      if (p.x < road.x + 24) p.x = road.x + 24;
      else if (p.x > road.right - 24) p.x = road.right - 24;
      if (p.y > sc.H + 26) { pk.list.splice(i, 1); continue; }
      if (sc.ship && Math.hypot(p.x - sc.ship.x, p.y - sc.ship.y) < PICK_R) collect(sc, p, i);
    }

    // drop timer: only where the run allows it, never during a boss fight
    if (eligible(sc) && !sc.boss && !sc.levelDone) {
      if (pk.list.length < MAX_ON) {
        pk.next -= dt;
        if (pk.next <= 0) {
          spawnPickup(sc);
          pk.next = SPAWN_MIN + pk.rng() * (SPAWN_MAX - SPAWN_MIN);
        }
      }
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
    var pk = sc._pk;
    if (!sc._pkG) return;
    var g = sc._pkG;
    g.clear();
    var imgs = sc._pkImgs || (sc._pkImgs = []);
    if (!pk) {
      for (var k = 0; k < imgs.length; k++) imgs[k].setVisible(false);
      return;
    }
    for (var k2 = 0; k2 < imgs.length; k2++) imgs[k2].setVisible(false);
    if (sc.mode !== 'play' && sc.mode !== 'pause') return;
    var now = sc.now || 0;
    var calm = reduceFlash();

    // ---- falling pickups ---------------------------------------------------
    for (var i = 0; i < pk.list.length; i++) {
      var p = pk.list[i];
      var d = DEF[p.type];
      var pulse = 1 + (calm ? 0.03 : 0.09) * Math.sin(now / 150 + p.phase);
      var r = 19 * pulse;
      // soft glow + ring so it shines on the dark road
      g.fillStyle(d.color, 0.13);
      g.fillCircle(p.x, p.y, r * 2.2);
      g.fillStyle(d.color, 0.18);
      g.fillCircle(p.x, p.y, r * 1.5);
      g.lineStyle(1.8, d.color, 0.55 + (calm ? 0.1 : 0.3 * pulse));
      g.strokeCircle(p.x, p.y, r * 1.25);
      // sparkle ticks
      var tw = 0.6 + 0.4 * Math.sin(now / 90 + p.phase * 3);
      g.lineStyle(1.6, 0xffffff, 0.35 + 0.4 * tw);
      g.lineBetween(p.x - r * 1.7, p.y, p.x - r * 1.25, p.y);
      g.lineBetween(p.x + r * 1.25, p.y, p.x + r * 1.7, p.y);
      var hasTex = !!(sc.textures && sc.textures.exists(d.tex));
      if (hasTex) {
        var im = imgs[i];
        if (!im) { im = sc.add.image(p.x, p.y, d.tex).setDepth(8); imgs[i] = im; }
        if (im.texture.key !== d.tex) im.setTexture(d.tex);
        var sz = 32 * pulse;
        im.setPosition(p.x, p.y).setDisplaySize(sz, sz).setAngle(Math.sin(p.t * 2.1 + p.phase) * 9).setVisible(true).setAlpha(0.97);
      } else {
        // drawn stand-in while the picture is not there
        g.fillStyle(d.color, 1);
        g.fillTriangle(p.x, p.y - r, p.x + r, p.y, p.x, p.y + r);
        g.fillTriangle(p.x, p.y - r, p.x - r, p.y, p.x, p.y + r);
        g.fillStyle(0x06131d, 0.9);
        g.fillCircle(p.x, p.y, r * 0.45);
      }
    }

    // ---- homing missiles ---------------------------------------------------
    for (var m = 0; m < pk.missiles.length; m++) {
      var q = pk.missiles[m];
      var c = DEF.homing.color;
      g.fillStyle(c, 0.22);
      g.fillCircle(q.x, q.y, 9);
      var ca = Math.cos(q.ang), sa = Math.sin(q.ang);
      var nx = -sa, ny = ca;
      var tipX = q.x + ca * 8, tipY = q.y + sa * 8;
      var b1x = q.x - ca * 5 + nx * 4, b1y = q.y - sa * 5 + ny * 4;
      var b2x = q.x - ca * 5 - nx * 4, b2y = q.y - sa * 5 - ny * 4;
      g.fillStyle(c, 0.95);
      g.fillTriangle(tipX, tipY, b1x, b1y, b2x, b2y);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(q.x + ca * 2, q.y + sa * 2, 1.8);
      g.fillStyle(0xffd257, 0.85);
      g.fillCircle(q.x - ca * 8, q.y - sa * 8, 2.6);
    }
  }

  /* -------------------------------------------------------------------- HUD -- */

  function drawHud(sc) {
    if (!sc._pkHudG) return;
    var pk = sc._pk;
    var g = sc._pkHudG;
    var a = pk && pk.active;
    var show = !!(a && a.left > 0 && sc.hudOn && (sc.mode === 'play' || sc.mode === 'pause'));
    if (!show) {
      g.clear();
      if (sc.pkTxt) sc.pkTxt.setVisible(false);
      if (sc.pkHudIcon) sc.pkHudIcon.setVisible(false);
      sc._pkHud = { on: false };
      return;
    }
    var d = DEF[a.type];
    var bossOn = !!(sc.boss && sc.boss.hp > 0);
    var w = 164, h = 26;
    var x = Math.round(W / 2 - w / 2);
    var y = bossOn ? 186 : 128;
    var ratio = Math.max(0, Math.min(1, a.left / a.max));
    var calm = reduceFlash();
    var pulse = calm ? 0 : 0.5 + 0.5 * Math.sin((sc.now || 0) / 110);

    g.clear();
    g.fillStyle(0x06131d, 0.86);
    g.fillRoundedRect(x, y, w, h, 13);
    g.lineStyle(1.6, d.color, 0.55 + 0.35 * pulse);
    g.strokeRoundedRect(x, y, w, h, 13);
    // depleting time bar inside the badge
    var bx = x + 36, bw = w - 48, by = y + h - 8, bh = 3.4;
    g.fillStyle(0x0a2030, 0.95);
    g.fillRoundedRect(bx, by, bw, bh, 2);
    g.fillStyle(d.color, 0.92);
    g.fillRoundedRect(bx, by, Math.max(2, bw * ratio), bh, 2);

    var hasTex = !!(sc.textures && sc.textures.exists(d.tex));
    if (sc.pkHudIcon) {
      if (hasTex) {
        if (sc.pkHudIcon.texture.key !== d.tex) sc.pkHudIcon.setTexture(d.tex);
        sc.pkHudIcon.setPosition(x + 18, y + h / 2 - 1).setDisplaySize(22, 22).setVisible(true);
      } else {
        sc.pkHudIcon.setVisible(false);
        g.fillStyle(d.color, 1);
        g.fillCircle(x + 18, y + h / 2 - 1, 8);
      }
    }
    if (sc.pkTxt) {
      raw(sc.pkTxt, tr(d.label) + '  ' + Math.max(0, a.left).toFixed(1) + 's');
      sc.pkTxt.setColor(LDD.hex(d.color)).setPosition(x + 36, y + 5).setVisible(true);
    }
    sc._pkHud = {
      on: true, type: a.type, label: tr(d.label), left: +a.left.toFixed(2), ratio: +ratio.toFixed(3),
      x: x, y: y, w: w, h: h, barX: bx, barY: by, barW: bw, barH: bh,
      icon: hasTex, iconX: x + 18, iconY: y + h / 2 - 1, iconSize: 22,
      calm: calm, pulse: +pulse.toFixed(3)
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
    var pk = sc._pk || {};
    var a = pk.active || null;
    var withBoss = !!(sc.boss && sc.boss.hp > 0);
    return {
      ok: true,
      mode: sc.mode,
      eligible: eligible(sc),
      blocked: blockReason(sc),
      level: sc.levelNum || 0,
      campaign: !!sc.campaign,
      endless: !sc.campaign && !sc.daily && !sc.weekly && !inBossRush(sc),
      boss: withBoss,
      levelDone: !!sc.levelDone,
      next: pk.next != null ? +pk.next.toFixed(3) : null,
      spawns: pk.spawns || 0,
      collected: pk.collected || 0,
      replaced: pk.replaced || 0,
      ends: pk.ends || 0,
      lastReason: pk.lastReason || '',
      lastType: pk.lastType || '',
      sndPickup: pk.sndPickup || 0,
      sndEnd: pk.sndEnd || 0,
      sndShot: pk.sndShot || 0,
      active: a ? {
        type: a.type, left: +Math.max(0, a.left).toFixed(3), max: a.max,
        ratio: +Math.max(0, Math.min(1, a.left / a.max)).toFixed(3),
        dmgMul: a.type === 'beam' ? BEAM_DMG : 1,
        widthMul: a.type === 'beam' ? BEAM_W : 1
      } : null,
      list: (pk.list || []).map(function (p) { return { type: p.type, x: +p.x.toFixed(1), y: +p.y.toFixed(1) }; }),
      missiles: (pk.missiles || []).length,
      hud: sc._pkHud || { on: false },
      imgs: (pk.list || []).map(function (p) { return !!(sc.textures && sc.textures.exists(DEF[p.type].tex)); }),
      hasArt: ORDER.every(function (t) { return !!(sc.textures && sc.textures.exists(DEF[t].tex)); }),
      hudIconTex: (sc.pkHudIcon && sc.pkHudIcon.visible && sc.pkHudIcon.texture) ? sc.pkHudIcon.texture.key : '',
      text: sc.pkTxt ? { visible: !!sc.pkTxt.visible, en: sc.pkTxt._en || '', text: sc.pkTxt.text, x: sc.pkTxt.x, y: sc.pkTxt.y } : null,
      shots: (sc.shots || []).slice(-6).map(function (s) {
        return { pk: s.pk || '', dmg: s.dmg, hr: s.hr || 0, vx: +(s.vx || 0).toFixed(2), vy: +(s.vy || 0).toFixed(2), pw: s.pw || 1 };
      }),
      reduceFlash: reduceFlash()
    };
  }

  LDD.pickups = {
    TYPES: ORDER,
    DUR: DUR,
    DEF: DEF,
    MIN_LEVEL: MIN_LEVEL,
    SPAWN_MIN: SPAWN_MIN,
    SPAWN_MAX: SPAWN_MAX,
    MAX_ON: MAX_ON,
    PICK_R: PICK_R,
    FALL_SPEED: FALL_SPEED,
    TRI_DEG: TRI_DEG,
    BEAM_W: BEAM_W,
    BEAM_DMG: BEAM_DMG,
    HOMING_CD: HOMING_CD,
    HOMING_DMG: HOMING_DMG,
    HOMING_SPEED: HOMING_SPEED,
    eligible: eligible,
    blockReason: blockReason,
    active: function (sc) {
      var s = sc || sceneOf();
      return !!(s && s._pk && s._pk.active && s._pk.active.left > 0);
    },
    spawn: function (type, sc) {
      sc = sc || sceneOf();
      if (!sc || !sc._pk) return null;
      var p = spawnPickup(sc, type);
      return p ? { type: p.type, x: p.x, y: p.y } : null;
    },
    state: state
  };
})(window.LDD);
