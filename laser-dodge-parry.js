/* ============================================================================
 *  LASER DODGE & DASH — PARRY (piece 32)
 *  Skill move: double-tap the screen (or press Space / F on a keyboard) and
 *  the ship opens a small blue shield for 0.55 s. A normal enemy bullet that
 *  touches the shield bounces back along the opposite direction as a player
 *  arrow (1 damage), gives +5 points and a small blue flash. Cooldown: 6 s.
 *
 *  Rules:
 *    - enemy bodies still hurt: only shots can be parried;
 *    - big boss shots (amber, r 7), freeze shots and big alien plasma (r 6)
 *      pass straight through the shield;
 *    - campaign only (from level 2), and off in ASSIST; never in endless,
 *      daily, weekly or Boss Rush;
 *    - HUD: small shield badge with a depleting cooldown ring, ready glow;
 *    - first time a run opens with parry (level 2+): a one-time tip
 *      "DOUBLE TAP TO PARRY" with a fake finger, saved in laserdash.parry.v1.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var MONO = LDD.MONO || 'monospace';
  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  var DUR = 0.55;            // shield time
  var CD = 6.0;              // cooldown from the moment the shield opens
  var R = 40;                // parry radius around the ship
  var MIN_LEVEL = 2;         // campaign levels 2 and up
  var SCORE_ADD = 5;         // small score for each parry
  var DMG = 1;               // reflected arrow damage
  var DOUBLE_TAP_MS = 320;   // max time between the two taps
  var DOUBLE_TAP_DIST = 40;  // max distance between the two taps
  var SHOT_LIFE = 3.0;
  var FLASH_T = 0.28;
  var TIP_KEY = 'laserdash.parry.v1';
  var TIP_TIME = 4.6;

  var BLUE = 0x2ff3ff;
  var ICE = 0xbdfbff;
  var BIG_COL = 0xffb020;

  function tr(s) { return LDD.t ? LDD.t(s) : s; }
  function sceneOf() {
    try {
      var g = window.__lddGame;
      return (g && g.scene && g.scene.scenes && g.scene.scenes[0]) || null;
    } catch (e) { return null; }
  }
  function reduceFlash() { return !!(LDD.reduceFlashOn && LDD.reduceFlashOn()); }
  function inBossRush(sc) { return !!(sc.bossRush && sc.bossRush.active); }

  function blockReason(sc) {
    if (!sc) return 'scene';
    if (sc.assist) return 'assist';
    if (sc.weekly) return 'weekly';
    if (sc.daily) return 'daily';
    if (inBossRush(sc)) return 'bossrush';
    if (!sc.campaign) return 'endless';
    if (!sc.levelNum || sc.levelNum < MIN_LEVEL) return 'level';
    return '';
  }
  function allowed(sc) {
    return !!(sc && sc.mode === 'play' && blockReason(sc) === '');
  }

  /* ---------------------------------------------------------------- storage - */

  function readTip() {
    try {
      var raw = LDD.safeGet(TIP_KEY, '');
      if (!raw) return false;
      if (raw === '1') return true;
      var o = JSON.parse(raw);
      return !!(o && o.tip);
    } catch (e) { return false; }
  }
  function saveTip() {
    try { LDD.safeSet(TIP_KEY, JSON.stringify({ tip: 1 })); } catch (e) { /* ignore */ }
  }

  /* -------------------------------------------------------------- run state - */

  function fresh(sc) {
    sc.parry = {
      active: false, left: 0, cd: 0, cdMax: CD,
      uses: 0, attempts: 0, blocked: 0, hits: 0, reflectedHits: 0,
      lastSource: '', lastEndReason: '',
      sndTing: 0, sndReady: 0, sndOpen: 0,
      lastTapT: 0, lastTapX: 0, lastTapY: 0,
      flashT: 0, openT: 0,
      tipActive: false, tipT: 0, tipShown: 0, tipSaved: false
    };
    sc._parryShots = [];
    sc._parryHud = { on: false };
    sc._parryRing = { on: false };
    return sc.parry;
  }

  var baseResetRun = GameScene.prototype.resetRun;
  GameScene.prototype.resetRun = function () {
    var out = baseResetRun.apply(this, arguments);
    fresh(this);
    hideTip(this, 'reset');
    if (this._parryG) this._parryG.clear();
    if (this._parryHudG) this._parryHudG.clear();
    if (this.parryTxt) this.parryTxt.setVisible(false);
    return out;
  };

  /* ---------------------------------------------------------------- create -- */

  var baseCreate = GameScene.prototype.create;
  GameScene.prototype.create = function () {
    baseCreate.apply(this, arguments);
    if (!this.parry) fresh(this);
    if (!this._parryG) this._parryG = this.add.graphics().setDepth(10);
    if (!this._parryHudG) this._parryHudG = this.add.graphics().setDepth(23);
    if (!this.parryTxt) {
      this.parryTxt = this.add.text(W - 112, 25, '', {
        fontFamily: MONO, fontSize: '9px', fontStyle: 'bold', color: '#04141c'
      }).setOrigin(0.5, 0).setDepth(24).setVisible(false);
    }
  };

  /* ----------------------------------------------------------------- input -- */

  GameScene.prototype.parryTap = function (p) {
    var sc = this;
    if (!p || !sc.parry || sc.mode !== 'play') return false;
    if (sc.settingsOpen || sc.cardPickerOpen || sc.introCard || sc.gateLayer || sc.introT > 0) return false;
    if (sc.hitMute && sc.hitMute(p)) return false;
    if (sc.hitPause && sc.hitPause(p)) return false;
    if (sc.isTouch && sc.hitDash && sc.hitDash(p)) return false;
    if (sc.isTouch && sc.hitBomb && sc.hitBomb(p)) return false;

    var st = sc.parry;
    var now = (typeof p.downTime === 'number' && p.downTime > 0) ? p.downTime : Date.now();
    var x = p.x, y = p.y;
    if (st.lastTapT > 0 && now >= st.lastTapT && now - st.lastTapT <= DOUBLE_TAP_MS &&
        Math.hypot(x - st.lastTapX, y - st.lastTapY) <= DOUBLE_TAP_DIST) {
      st.lastTapT = 0;
      st.attempts++;
      return sc.tryParry('tap');
    }
    st.lastTapT = now;
    st.lastTapX = x;
    st.lastTapY = y;
    return false;
  };

  var baseBindInput = GameScene.prototype.bindInput;
  GameScene.prototype.bindInput = function () {
    var out = baseBindInput.apply(this, arguments);
    var self = this;
    if (!this._parryBound && this.input && this.input.on) {
      this._parryBound = true;
      this.input.on('pointerdown', function (p) {
        try { self.parryTap(p); } catch (e) { /* keep input alive */ }
      });
    }
    if (this.input && this.input.keyboard && typeof Phaser !== 'undefined' && Phaser.Input && Phaser.Input.Keyboard) {
      try {
        if (!this.keys.parry) this.keys.parry = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.F);
      } catch (e) { /* keyboard optional */ }
    }
    return out;
  };

  var baseHandleActions = GameScene.prototype.handleActions;
  GameScene.prototype.handleActions = function () {
    var out = baseHandleActions.apply(this, arguments);
    var sc = this;
    if (sc.mode === 'play' && sc.parry && sc.keys && typeof Phaser !== 'undefined' && Phaser.Input && Phaser.Input.Keyboard && Phaser.Input.Keyboard.JustDown) {
      var kp = sc.keys.parry;
      var sp = sc.keys.space;
      if ((kp && Phaser.Input.Keyboard.JustDown(kp)) || (sp && Phaser.Input.Keyboard.JustDown(sp))) {
        sc.parry.attempts++;
        sc.tryParry('key');
      }
    }
    return out;
  };

  /* ---------------------------------------------------------------- parry --- */

  GameScene.prototype.tryParry = function (source) {
    var sc = this;
    var st = sc.parry;
    if (!st || !allowed(sc)) return false;
    if (st.active) { st.blocked++; return false; }
    if (st.cd > 0) { st.blocked++; return false; }
    st.active = true;
    st.left = DUR;
    st.cd = CD;
    st.cdMax = CD;
    st.uses++;
    st.openT = 0;
    st.lastSource = source || '';
    if (st.tipActive) hideTip(sc, 'used');
    st.sndOpen++;
    if (sc.audio && sc.audio.parryOpen) sc.audio.parryOpen();
    if (sc.ringPulse) sc.ringPulse(sc.ship.x, sc.ship.y, BLUE, 18, 3.0, 300);
    return true;
  };

  function endParry(sc, reason) {
    var st = sc.parry;
    if (!st || !st.active) return;
    st.active = false;
    st.left = 0;
    st.lastEndReason = reason || '';
  }

  /** Can this enemy shot bounce back? Big boss shots, freeze and r > 5 cannot. */
  function parryable(f) {
    if (!f) return false;
    if (f.big || f.freeze) return false;
    if ((f.r || 5) > 5) return false;
    return true;
  }

  function parryShots(sc, st) {
    var shots = sc.foeShots || [];
    var sx = sc.ship.x, sy = sc.ship.y;
    for (var i = shots.length - 1; i >= 0; i--) {
      var f = shots[i];
      if (!parryable(f)) continue;
      var r = f.r || 5;
      if (Math.hypot(f.x - sx, f.y - sy) > R + r) continue;
      shots.splice(i, 1);
      sc._parryShots.push({
        x: f.x, y: f.y, vx: -f.vx, vy: -f.vy, r: 5, dmg: DMG, life: SHOT_LIFE
      });
      st.hits++;
      st.flashT = FLASH_T;
      st.sndTing++;
      sc.score += SCORE_ADD;
      if (sc.borderFlash !== undefined) sc.borderFlash = Math.max(sc.borderFlash, 0.4);
      if (sc.ringPulse) sc.ringPulse(sx, sy, BLUE, 16, 4.6, 380);
      if (sc.showPopup) sc.showPopup(sx, sy - 30, '+5', BLUE);
      if (sc.audio && sc.audio.parryTing) sc.audio.parryTing();
      if (LDD.haptic) { try { LDD.haptic(12); } catch (e) { /* ignore */ } }
    }
  }

  function updateReflected(sc, st, dt) {
    var list = sc._parryShots || (sc._parryShots = []);
    for (var i = list.length - 1; i >= 0; i--) {
      var p = list[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0 || p.x < -30 || p.x > W + 30 || p.y < -30 || p.y > sc.H + 30) {
        list.splice(i, 1);
        continue;
      }
      var hit = false;
      for (var j = (sc.enemies || []).length - 1; j >= 0; j--) {
        var e = sc.enemies[j];
        if (!e || e.y > sc.H + 20) continue;
        if (Math.hypot(p.x - e.x, p.y - e.y) < (e.r || 14) + 7) {
          if (e.shieldHp > 0) {
            e.shieldHp--;
            e.flash = 0.12;
            if (sc.sparkBurst) sc.sparkBurst.explode(3, e.x, e.y);
          } else {
            sc.hitEnemy(e, p.dmg);
          }
          hit = true;
          break;
        }
      }
      if (!hit && LDD.crates && LDD.crates.reflectHit(sc, p)) hit = true;
      if (!hit && sc.boss && sc.boss.hp > 0) {
        var b = sc.boss;
        if (Math.abs(p.x - b.x) < 40 && Math.abs(p.y - b.y) < 42) {
          b.hp -= p.dmg;
          b.flash = 0.1;
          if (sc.bossPhaseBreak) sc.bossPhaseBreak();
          if (sc.sparkBurst) sc.sparkBurst.explode(3, p.x, p.y);
          if (b.hp <= 0) sc.killBoss();
          hit = true;
        }
      }
      if (hit) {
        st.reflectedHits++;
        if (sc.sparkBurst) sc.sparkBurst.explode(3, p.x, p.y);
        list.splice(i, 1);
      }
    }
  }

  /* ------------------------------------------------------------------- tip -- */

  function drawFinger(g, x, y, alpha) {
    // dock-style pointing hand, blue accent for parry
    g.fillStyle(0x0a2230, 0.97 * alpha);
    g.fillRoundedRect(x - 17, y + 2, 34, 30, 12);
    g.lineStyle(2, 0x06141c, 0.95 * alpha);
    g.strokeRoundedRect(x - 17, y + 2, 34, 30, 12);
    g.fillStyle(0x7fd8ea, 1 * alpha);
    g.fillCircle(x - 17, y + 12, 6);
    g.fillStyle(0x9be9fa, 1 * alpha);
    g.fillRoundedRect(x - 8, y - 32, 16, 46, 8);
    g.lineStyle(2.2, 0x0e2a38, 1 * alpha);
    g.strokeRoundedRect(x - 8, y - 32, 16, 46, 8);
    g.fillStyle(0xf2feff, 0.96 * alpha);
    g.fillCircle(x, y - 26, 5);
  }

  function hideTip(sc, reason) {
    var st = sc.parry;
    if (!st || !st.tipActive) return;
    if (sc._parryTipLayer) {
      if (sc.tweens) sc.tweens.killTweensOf(sc._parryTipLayer);
      sc._parryTipLayer.destroy(true);
      sc._parryTipLayer = null;
    }
    sc._parryTipUi = null;
    st.tipActive = false;
    st.tipEndReason = reason || '';
  }

  function showTip(sc) {
    var st = sc.parry;
    if (st.tipActive || readTip()) return false;
    if (!allowed(sc) || sc.levelNum < MIN_LEVEL) return false;
    // never over the piece 15 drag tutorial
    if (sc._tutorialState && sc._tutorialState.active) return false;
    var H = sc.H || 844;
    var cx = W / 2;
    var cy = Math.round(H * 0.40);
    var layer = sc.add.container(0, 0).setDepth(62);
    var g = sc.add.graphics();
    var text = sc.add.text(cx, cy - 92, 'DOUBLE TAP TO PARRY', {
      fontFamily: MONO, fontSize: '13px', fontStyle: 'bold', color: '#dffaff',
      align: 'center', backgroundColor: '#062230ee', padding: { x: 12, y: 7 }
    }).setOrigin(0.5);
    if (text._i18n) text._en = 'DOUBLE TAP TO PARRY';
    layer.add(g);
    layer.add(text);
    sc._parryTipLayer = layer;
    sc._parryTipUi = { g: g, text: text, cx: cx, cy: cy };
    st.tipActive = true;
    st.tipT = 0;
    st.tipShown++;
    saveTip();
    st.tipSaved = true;
    return true;
  }

  function drawTip(sc, dt) {
    var st = sc.parry;
    var ui = sc._parryTipUi;
    if (!st.tipActive || !ui) return;
    st.tipT += dt;
    if (st.tipT >= TIP_TIME) { hideTip(sc, 'time'); return; }
    var g = ui.g;
    var T = st.tipT;
    g.clear();

    // two tap points joined by a short line (double tap)
    var ax = ui.cx - 26, ay = ui.cy + 12;
    var bx = ui.cx + 26, by = ui.cy + 12;
    g.lineStyle(2, BLUE, 0.3);
    g.lineBetween(ax, ay, bx, by);

    // move the finger: tap point A, ripple, point B, ripple, repeat
    var cycle = 1.5;
    var k = (T % cycle) / cycle;
    var onB = k >= 0.5;
    var local = onB ? (k - 0.5) * 2 : k * 2;
    var fx = onB ? bx : ax;
    var fy = onB ? by : ay;
    var dip = Math.sin(Math.min(1, local * 2.2) * Math.PI);   // quick press in/out
    var fyDraw = fy + dip * 7 - 26;

    // pulsing rings at both tap points
    for (var i = 0; i < 2; i++) {
      var px = i === 0 ? ax : bx;
      var py = i === 0 ? ay : by;
      var age = (k - i * 0.5 + 1) % 1;
      var near = (i === 0 && !onB) || (i === 1 && onB);
      var rr = 8 + (near ? local : 0.55) * 20;
      g.lineStyle(2, BLUE, (near ? 0.85 : 0.3) * (1 - (near ? local : 0.55) * 0.6));
      g.strokeCircle(px, py, rr);
      g.fillStyle(0x062230, 0.85);
      g.fillCircle(px, py, 7);
      g.lineStyle(2, ICE, near ? 0.95 : 0.45);
      g.strokeCircle(px, py, 7);
    }
    // ship-side crescent echo at the tap point
    g.lineStyle(3, BLUE, 0.4);
    g.beginPath();
    g.arc(fx, fy, 21, -Math.PI * 0.86, -Math.PI * 0.14);
    g.strokePath();

    drawFinger(g, fx, fyDraw, 1);
  }

  /* ------------------------------------------------------------------ step -- */

  function step(sc, dt) {
    var st = sc.parry;
    if (!st) return;
    var mode = sc.mode;
    if (mode !== 'play' && mode !== 'pause') {
      if (st.active) endParry(sc, 'run');
      if (st.tipActive) hideTip(sc, 'run');
      st.lastTapT = 0;
      if (sc._parryShots && sc._parryShots.length) sc._parryShots.length = 0;
      renderAll(sc);
      return;
    }
    if (mode === 'pause') { renderAll(sc); return; }
    if (sc.introT > 0) { renderAll(sc); return; }

    // cooldown
    if (st.cd > 0) {
      st.cd = Math.max(0, st.cd - dt);
      if (st.cd === 0) {
        st.sndReady++;
        if (sc.audio && sc.audio.parryReady) sc.audio.parryReady();
      }
    }
    if (st.flashT > 0) st.flashT = Math.max(0, st.flashT - dt);
    if (st.active) {
      st.openT += dt;
      st.left -= dt;
      parryShots(sc, st);
      if (st.left <= 0) endParry(sc, 'time');
    }
    updateReflected(sc, st, dt);

    // one-time tip: first run with parry open (level 2+), campaign, not assist
    if (allowed(sc) && !readTip() && !st.tipActive && !sc.levelDone) showTip(sc);
    if (st.tipActive) drawTip(sc, dt);

    renderAll(sc);
  }

  var baseUpdate = GameScene.prototype.update;
  GameScene.prototype.update = function (time, delta) {
    var out = baseUpdate.apply(this, arguments);
    try {
      step(this, Math.min(delta || 16.67, 50) / 1000);
    } catch (e) {
      // never block the loop; keep the last error for tests
      LDD.parry.lastError = String((e && e.stack) || e);
      if (this.parry) this.parry.err = LDD.parry.lastError;
    }
    return out;
  };

  /* ---------------------------------------------------------------- render -- */

  function renderAll(sc) {
    if (!sc._parryG) return;
    var g = sc._parryG;
    g.clear();
    var st = sc.parry;
    sc._parryRing = { on: false };
    if (!st) return;
    var calm = reduceFlash();
    var now = sc.now || 0;

    // reflected arrows (blue chevrons flying along their direction)
    var list = sc._parryShots || [];
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      var len = Math.hypot(p.vx, p.vy) || 1;
      var ux = p.vx / len, uy = p.vy / len;
      var nx = -uy, ny = ux;
      var tx = p.x + ux * 11, ty = p.y + uy * 11;
      var lx = p.x - ux * 7 + nx * 6, ly = p.y - uy * 7 + ny * 6;
      var rx = p.x - ux * 7 - nx * 6, ry = p.y - uy * 7 - ny * 6;
      g.fillStyle(BLUE, calm ? 0.18 : 0.28);
      g.fillCircle(p.x, p.y, 10);
      g.fillStyle(ICE, 0.97);
      g.fillTriangle(tx, ty, lx, ly, rx, ry);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(p.x + ux * 2, p.y + uy * 2, 2.2);
    }

    if (sc.mode !== 'play' && sc.mode !== 'pause') return;
    if (!sc.ship || !sc.ship.visible) return;
    var sx = sc.ship.x, sy = sc.ship.y;

    if (st.active) {
      var rr = 34 + (calm ? 0 : 3 * Math.sin(now / 90));
      var pulse = calm ? 0 : 0.5 + 0.5 * Math.sin(now / 70);
      // light glow ring
      g.fillStyle(BLUE, calm ? 0.05 : 0.08 + 0.06 * pulse);
      g.fillCircle(sx, sy, rr + 9);
      g.lineStyle(2, BLUE, calm ? 0.35 : 0.5 + 0.25 * pulse);
      g.strokeCircle(sx, sy, rr);
      // crescent in front (top arc)
      g.lineStyle(5, ICE, 0.95);
      g.beginPath();
      g.arc(sx, sy, rr - 4, -Math.PI * 0.86, -Math.PI * 0.14);
      g.strokePath();
      g.lineStyle(2, BLUE, 0.85);
      g.beginPath();
      g.arc(sx, sy, rr - 1, -Math.PI * 0.78, -Math.PI * 0.22);
      g.strokePath();
      sc._parryRing = {
        on: true, x: sx, y: sy, r: rr, crescent: true, alpha: +(calm ? 0.35 : 0.5 + 0.25 * pulse).toFixed(3),
        calm: calm, left: +Math.max(0, st.left).toFixed(3), flash: st.flashT > 0
      };
    }
    if (st.flashT > 0) {
      var k = 1 - st.flashT / FLASH_T;
      var fr = 36 + k * 26;
      g.lineStyle(3.2, BLUE, (1 - k) * (calm ? 0.55 : 0.9));
      g.strokeCircle(sx, sy, fr);
      g.lineStyle(1.6, 0xffffff, (1 - k) * (calm ? 0.4 : 0.7));
      g.strokeCircle(sx, sy, fr + 3);
      if (sc._parryRing.on) { sc._parryRing.flash = true; sc._parryRing.flashR = +fr.toFixed(1); }
      else sc._parryRing = { on: false, flash: true, flashR: +fr.toFixed(1), x: sx, y: sy };
    }
  }

  /* -------------------------------------------------------------------- HUD -- */

  function drawHud(sc) {
    if (!sc._parryHudG) return;
    var g = sc._parryHudG;
    var st = sc.parry;
    var show = !!(st && sc.hudOn && (sc.mode === 'play' || sc.mode === 'pause') && blockReason(sc) === '');
    if (!show) {
      g.clear();
      if (sc.parryTxt) sc.parryTxt.setVisible(false);
      sc._parryHud = { on: false };
      return;
    }
    var cx = W - 112, cy = 30, r = 15;
    var ready = !st.active && st.cd <= 0;
    var calm = reduceFlash();
    var pulse = calm ? 0 : 0.5 + 0.5 * Math.sin((sc.now || 0) / 160);
    g.clear();
    g.fillStyle(0x06131d, 0.82);
    g.fillCircle(cx, cy, r + 2);
    if (st.active) {
      g.fillStyle(BLUE, calm ? 0.16 : 0.22 + 0.1 * pulse);
      g.fillCircle(cx, cy, r);
      g.lineStyle(2.4, ICE, 0.95);
      g.strokeCircle(cx, cy, r + 1);
    } else if (ready) {
      g.lineStyle(2.2, BLUE, calm ? 0.75 : 0.7 + 0.3 * pulse);
      g.strokeCircle(cx, cy, r + 1);
      if (!calm) {
        g.lineStyle(1.2, BLUE, 0.3 + 0.25 * pulse);
        g.strokeCircle(cx, cy, r + 5);
      }
    } else {
      g.lineStyle(2, 0x1d4a5c, 0.85);
      g.strokeCircle(cx, cy, r + 1);
      var p = 1 - Math.max(0, st.cd) / (st.cdMax || CD);
      g.lineStyle(3.2, BLUE, 0.75);
      g.beginPath();
      g.arc(cx, cy, r + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p);
      g.strokePath();
    }
    // crescent glyph (shield = front arc + dot)
    var gc = st.active || ready ? ICE : 0x5d8b9c;
    g.lineStyle(3, gc, st.active || ready ? 0.95 : 0.7);
    g.beginPath();
    g.arc(cx, cy + 2, 8, -Math.PI * 0.88, -Math.PI * 0.12);
    g.strokePath();
    g.fillStyle(gc, st.active || ready ? 0.95 : 0.6);
    g.fillCircle(cx, cy + 4, 2.6);
    if (sc.parryTxt) {
      if (st.active || ready) {
        sc.parryTxt.setVisible(false);
      } else {
        var s = Math.max(0, st.cd).toFixed(1);
        if (sc.parryTxt.text !== s) sc.parryTxt.setText(s);
        sc.parryTxt.setPosition(cx, cy + 2).setVisible(true);
      }
    }
    sc._parryHud = {
      on: true, x: cx, y: cy, r: r, ready: ready, active: !!st.active,
      cd: +Math.max(0, st.cd).toFixed(3), cdMax: st.cdMax || CD,
      ratio: ready ? 0 : +Math.max(0, Math.min(1, st.cd / (st.cdMax || CD))).toFixed(3),
      pulse: +pulse.toFixed(3), calm: calm
    };
  }

  var baseRenderHud = GameScene.prototype.renderHud;
  GameScene.prototype.renderHud = function () {
    baseRenderHud.apply(this, arguments);
    drawHud(this);
  };

  /* -------------------------------------------------------------- boss shots - */

  // Bosses and mini bosses fire big amber shots: they pass through PARRY.
  var baseFoeShoot = GameScene.prototype.foeShoot;
  GameScene.prototype.foeShoot = function (x, y, vx, vy, big) {
    var before = this.warns ? this.warns.length : 0;
    var out = baseFoeShoot.apply(this, arguments);
    if (big && this.warns && this.warns.length > before) {
      var w = this.warns[this.warns.length - 1];
      if (w) { w.big = true; w.col = BIG_COL; }
    }
    return out;
  };

  /* ----------------------------------------------------------------- public -- */

  function state(sc) {
    sc = sc || sceneOf();
    if (!sc) return { ok: false };
    var st = sc.parry || {};
    var tipUi = sc._parryTipUi;
    return {
      ok: true,
      mode: sc.mode,
      allowed: allowed(sc),
      blocked: blockReason(sc),
      level: sc.levelNum || 0,
      campaign: !!sc.campaign,
      assist: !!sc.assist,
      endless: !sc.campaign && !sc.daily && !sc.weekly && !inBossRush(sc),
      active: !!st.active,
      left: +Math.max(0, st.left || 0).toFixed(3),
      dur: DUR,
      cd: +Math.max(0, st.cd || 0).toFixed(3),
      cdMax: st.cdMax || CD,
      ready: !st.active && !(st.cd > 0),
      uses: st.uses || 0,
      attempts: st.attempts || 0,
      blockedCount: st.blocked || 0,
      hits: st.hits || 0,
      reflectedHits: st.reflectedHits || 0,
      lastSource: st.lastSource || '',
      lastEndReason: st.lastEndReason || '',
      sndTing: st.sndTing || 0,
      sndReady: st.sndReady || 0,
      sndOpen: st.sndOpen || 0,
      flashT: +(st.flashT || 0).toFixed(3),
      tip: {
        active: !!st.tipActive, t: +(st.tipT || 0).toFixed(3), shown: st.tipShown || 0,
        saved: readTip(), key: LDD.safeGet(TIP_KEY, ''), layer: !!sc._parryTipLayer,
        text: tipUi && tipUi.text ? tipUi.text.text : '', en: tipUi && tipUi.text ? tipUi.text._en : '',
        x: tipUi ? tipUi.cx : 0, y: tipUi ? tipUi.cy : 0, endReason: st.tipEndReason || '',
        tutorialActive: !!(sc._tutorialState && sc._tutorialState.active)
      },
      shots: (sc._parryShots || []).map(function (p) {
        return { x: +p.x.toFixed(1), y: +p.y.toFixed(1), vx: +p.vx.toFixed(1), vy: +p.vy.toFixed(1), dmg: p.dmg, life: +p.life.toFixed(2) };
      }),
      hud: sc._parryHud || { on: false },
      ring: sc._parryRing || { on: false },
      reduceFlash: reduceFlash()
    };
  }

  LDD.parry = {
    DUR: DUR,
    CD: CD,
    R: R,
    MIN_LEVEL: MIN_LEVEL,
    SCORE_ADD: SCORE_ADD,
    DMG: DMG,
    DOUBLE_TAP_MS: DOUBLE_TAP_MS,
    DOUBLE_TAP_DIST: DOUBLE_TAP_DIST,
    SHOT_LIFE: SHOT_LIFE,
    TIP_TIME: TIP_TIME,
    KEY: TIP_KEY,
    allowed: allowed,
    blockReason: blockReason,
    parryable: parryable,
    tipSeen: readTip,
    active: function (sc) {
      var s = sc || sceneOf();
      return !!(s && s.parry && s.parry.active);
    },
    state: state
  };
})(window.LDD);
