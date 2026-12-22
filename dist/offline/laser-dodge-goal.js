/* ============================================================================
 *  LASER DODGE & DASH — NEXT GOAL BAR (piece 30)
 *
 *  One goal only, picked by priority from the saved profile:
 *    1. a shop ship that is not owned yet and close (<= 60% of its price left)
 *         "N COINS TO <ship>"      (ready: "<ship> READY — UNLOCK")
 *    2. the next ship upgrade (cheapest line of upgrades, or ship XP level
 *       when every line is maxed)
 *         "N COINS TO UPGRADE <line>" / "N XP TO LV <n>"
 *    3. this month's legendary ship is locked and rewarded ads work
 *         "LEGENDARY SHIP IS WAITING" + small OPEN button
 *    4. the next level is missing stars (or its secret star)
 *         "LEVEL N: 2 STARS LEFT" / "LEVEL N: SECRET STAR"
 *    5. finish the current galaxy ("CLEAR GALAXY N"), else ALL GOALS DONE
 *
 *  A thin dock card (~54 px) sits under PLAY on the home menu.  The weekly
 *  panel, the LEVELS card, the mode tiles, the BOSS RUSH panel and the stats
 *  move down by 60 px while the bar is shown (LDD.goal.shift()).
 *  Like the rest of the simple menu (piece 7) the bar stays hidden until
 *  level 3.  Tap the bar -> shop or galaxy map; OPEN -> the legendary panel.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  var W = LDD.W;
  var FONT = LDD.FONT;
  var MONO = LDD.MONO;

  var BAR = { x: 20, y: 200, w: W - 40, h: 54 };
  var SHIFT = 60;                         // extra top space while the bar shows
  var ICON = { x: 40, y: 227 };
  var TXT = { x: 57, y: 216 };
  var TRACK = { x: 57, y: 234, w: W - 57 - 24, h: 6 };
  var OPEN = { x: W - 90, y: 206, w: 64, h: 22 };

  var ORANGE = 0xff8a1f;
  var ORANGE_HI = 0xffd27a;
  var AMBER = 0xffb700;
  var GOLD0 = 0xffe600;
  var GOLD1 = 0xff8800;

  function tr(s) { return LDD.t ? LDD.t(s) : s; }
  function clamp01(n) { return Math.max(0, Math.min(1, n)); }

  /** English source text on an i18n-patched text object. */
  function raw(o, s) {
    if (!o) return;
    o._en = s;
    if (o._setText) o._setText(tr(s));
    else o.setText(s);
  }

  /** Translate a template and put the values in. */
  function fill(tpl, map) {
    var s = tr(tpl);
    for (var k in map) {
      if (Object.prototype.hasOwnProperty.call(map, k)) s = s.split('{' + k + '}').join(String(map[k]));
    }
    return s;
  }

  function fmt(n) { return LDD.fmt ? LDD.fmt(n) : String(Math.round(n)); }

  function scene() {
    try {
      var g = window.__lddGame || LDD.game;
      return (g && g.scene && g.scene.scenes && g.scene.scenes[0]) || null;
    } catch (e) { return null; }
  }

  function stage() {
    var n = 1;
    try { n = (LDD.levelsGot && LDD.levelsGot().unlocked) || 1; } catch (e) { n = 1; }
    var len = (LDD.LEVELS && LDD.LEVELS.length) ? LDD.LEVELS.length : 1;
    return LDD.clamp ? LDD.clamp(n, 1, len) : Math.max(1, Math.min(len, n));
  }

  function daysLabel(n) {
    if (n <= 1) return tr('1 DAY LEFT');
    return fill('{n} DAYS LEFT', { n: n });
  }

  /* ---------------------------------------------------------------- rules -- */

  // 1. shop ship: not owned, unlocked, and the rest is <= 60% of the price.
  function shipGoal(coins) {
    var list = LDD.SKINS || [];
    var ready = null;
    var near = null;
    for (var i = 0; i < list.length; i++) {
      var sk = list[i];
      if (!sk || sk.id === 'v1a') continue;
      // only ships sold in the shop: the dock fleet; no showroom / legendary /
      // old hidden skins
      if (LDD.isHiddenSkin && LDD.isHiddenSkin(sk)) continue;
      if (LDD.isDockShip ? !LDD.isDockShip(sk) : !/^v[1-6][abc]$/.test(sk.id)) continue;
      var price = Math.round(sk.price || 0);
      if (price <= 0) continue;
      if (LDD.skinOwned && LDD.skinOwned(sk.id)) continue;
      if (LDD.skinUnlocked && !LDD.skinUnlocked(sk)) continue;
      var rem = price - coins;
      if (rem <= 0) {
        if (!ready || price < ready.price) ready = { sk: sk, price: price, rem: rem };
      } else if (rem <= Math.ceil(price * 0.6)) {
        if (!near || rem < near.rem || (rem === near.rem && price < near.price)) near = { sk: sk, price: price, rem: rem };
      }
    }
    var pick = ready || near;
    if (!pick) return null;
    var cur = Math.max(0, Math.min(coins, pick.price));
    var isReady = pick.rem <= 0;
    return {
      kind: 'ship', id: pick.sk.id, ship: pick.sk.id, name: pick.sk.name,
      cur: cur, target: pick.price, n: Math.max(0, pick.rem),
      pct: clamp01(coins / pick.price), ready: isReady,
      text: isReady
        ? fill('{name} READY — UNLOCK', { name: pick.sk.name })
        : fill('{n} COINS TO {name}', { n: fmt(pick.rem), name: pick.sk.name }),
      value: fmt(cur) + '/' + fmt(pick.price),
      action: 'shop', tab: 'fleet'
    };
  }

  // 2a. next upgrade: the cheapest line that still has a price.
  function upgradeGoal(coins) {
    var list = LDD.UPGRADES || [];
    var best = null;
    for (var i = 0; i < list.length; i++) {
      var u = list[i];
      if (!u || u.id === 'drone') continue;
      var price = LDD.upgPrice ? LDD.upgPrice(u.id) : 0;
      if (!(price > 0)) continue;
      if (!best || price < best.price) best = { up: u, price: price };
    }
    if (!best) return null;
    var rem = best.price - coins;
    var ready = rem <= 0;
    var line = tr(best.up.name);
    var cur = Math.max(0, Math.min(coins, best.price));
    return {
      kind: 'upgrade', sub: 'upgrade', id: best.up.id, up: best.up.id,
      cur: cur, target: best.price, n: Math.max(0, rem),
      pct: clamp01(coins / best.price), ready: ready,
      text: ready
        ? fill('UPGRADE {line} READY', { line: line })
        : fill('{n} COINS TO UPGRADE {line}', { n: fmt(rem), line: line }),
      value: fmt(cur) + '/' + fmt(best.price),
      action: 'shop', tab: 'upgrades'
    };
  }

  // 2b. every upgrade line maxed and the ship has XP: its next XP level.
  function xpGoal() {
    var eq = LDD.profile && LDD.profile.equipped;
    if (!eq || !LDD.shipxp || !LDD.shipxp.info) return null;
    var inf = LDD.shipxp.info(eq);
    if (!inf || inf.next == null) return null;
    // only once this ship has earned some XP: a fresh ship keeps the other goals
    if (!(inf.xp > 0)) return null;
    var cur = Math.max(0, Math.min(inf.xp, inf.next));
    var rem = Math.max(0, inf.next - inf.xp);
    return {
      kind: 'upgrade', sub: 'xp', id: eq, ship: eq,
      cur: cur, target: inf.next, n: rem,
      pct: clamp01(inf.pct), ready: false,
      text: fill('{n} XP TO LV {lv}', { n: fmt(rem), lv: String(inf.lvl + 1) }),
      value: fmt(cur) + '/' + fmt(inf.next),
      action: 'shop', tab: 'fleet'
    };
  }

  // 3. the legendary ship of this month (rewarded ad).
  function legendaryGoal() {
    if (!LDD.legendary || !LDD.legendary.current) return null;
    var c = LDD.legendary.current();
    if (!c || c.owned || !c.available) return null;
    return {
      kind: 'legendary', id: c.id, name: c.name,
      cur: 1, target: 1, n: 0, pct: 1, ready: true, button: 'OPEN',
      text: tr('LEGENDARY SHIP IS WAITING'),
      value: daysLabel(c.daysLeft),
      action: 'legendary'
    };
  }

  // 4. the next level: missing stars, then its secret star.
  function starGoal() {
    var lv = stage();
    var stars = LDD.levelStars ? LDD.levelStars(lv) : 0;
    if (stars < 3) {
      var left = 3 - stars;
      return {
        kind: 'star', level: lv,
        cur: stars, target: 3, n: left, pct: clamp01(stars / 3), ready: false,
        text: left === 1
          ? fill('LEVEL {lv}: 1 STAR LEFT', { lv: lv })
          : fill('LEVEL {lv}: {s} STARS LEFT', { lv: lv, s: left }),
        value: stars + '/3',
        action: 'map'
      };
    }
    if (LDD.levelHidden && !LDD.levelHidden(lv)) {
      return {
        kind: 'secret', level: lv,
        cur: 1, target: 1, n: 0, pct: 1, ready: true,
        text: fill('LEVEL {lv}: SECRET STAR', { lv: lv }),
        value: '3/3',
        action: 'map'
      };
    }
    return null;
  }

  // 5. finish the galaxy of the next level (or the next galaxy not cleared).
  function galaxyGoal() {
    var lv = stage();
    var g = LDD.levelGalaxy ? LDD.levelGalaxy(lv) : 1;
    var clearedAll = LDD.galaxyCleared ? LDD.galaxyCleared : function () { return false; };
    if (clearedAll(g)) {
      var found = 0;
      for (var i = g + 1; i <= 10; i++) if (!clearedAll(i)) { found = i; break; }
      if (!found) return null;
      g = found;
    }
    var r = LDD.galaxyRange ? LDD.galaxyRange(g) : { from: 1, to: 20, count: 20 };
    var cleared = 0;
    for (var n = r.from; n <= r.to; n++) if ((LDD.levelStars ? LDD.levelStars(n) : 0) > 0) cleared++;
    if (cleared >= r.count) return null;
    return {
      kind: 'galaxy', galaxy: g,
      cur: cleared, target: r.count, n: r.count - cleared,
      pct: clamp01(cleared / r.count), ready: false,
      text: fill('CLEAR GALAXY {g}', { g: g }),
      value: cleared + '/' + r.count,
      action: 'map'
    };
  }

  /** The single next goal from the saved state, or the done line. */
  function compute() {
    var coins = Math.max(0, Math.round((LDD.profile && LDD.profile.coins) || 0));
    var g = shipGoal(coins) || upgradeGoal(coins) || xpGoal() || legendaryGoal() || starGoal() || galaxyGoal();
    if (!g) {
      g = {
        kind: 'done', cur: 0, target: 0, n: 0, pct: 0, ready: false,
        text: tr('ALL GOALS DONE'), value: '', action: ''
      };
    }
    g.coins = coins;
    return g;
  }

  /** Hidden before level 3, like the rest of the simple menu. */
  function visible() {
    try {
      return LDD.systemsUnlocked ? !!LDD.systemsUnlocked() : true;
    } catch (e) { return false; }
  }

  /** Extra top space for the home menu panels while the bar is shown. */
  function shift() { return visible() ? SHIFT : 0; }

  function go(g) {
    g = g || compute();
    if (!g || !g.action) return false;
    var sc = scene();
    if (g.action === 'shop' || g.action === 'legendary') {
      if (!LDD.shipyard) return false;
      var tab = g.action === 'legendary' ? 'showroom' : (g.tab || 'fleet');
      LDD.shipyard.open(tab);
      if (tab === 'fleet' && g.ship && LDD.shipyard.ships) {
        var list = LDD.shipyard.ships();
        for (var i = 0; i < list.length; i++) {
          if (list[i].id === g.ship) { LDD.shipyard.go(i); break; }
        }
      }
      if (tab === 'upgrades' && g.up) {
        try {
          var el = document.querySelector('.sy-up[data-up="' + g.up + '"]');
          if (el && el.scrollIntoView) el.scrollIntoView({ block: 'center' });
        } catch (e) { /* scroll is a bonus */ }
      }
      return true;
    }
    if (g.action === 'map') {
      if (sc && sc.openLevels) { sc.openLevels(); return true; }
    }
    return false;
  }

  /* ------------------------------------------------------------------- UI -- */

  function starPath(g, cx, cy, r) {
    g.beginPath();
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + (Math.PI * i) / 5;
      var rr = i % 2 === 0 ? r : r * 0.45;
      if (i === 0) g.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
      else g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    g.closePath();
  }

  function drawIcon(g, kind, sub, x, y) {
    if (kind === 'ship' || kind === 'upgrade') {
      if (sub === 'xp') {
        // XP: green diamond
        g.fillStyle(0x9dff6b, 0.95);
        g.beginPath();
        g.moveTo(x, y - 9);
        g.lineTo(x + 7.5, y);
        g.lineTo(x, y + 9);
        g.lineTo(x - 7.5, y);
        g.closePath();
        g.fillPath();
        g.lineStyle(1.4, 0x1f4d0d, 0.9);
        g.strokePath();
        return;
      }
      // coin
      g.fillStyle(0xffd257, 0.96);
      g.fillCircle(x, y, 10);
      g.lineStyle(1.6, AMBER, 1);
      g.strokeCircle(x, y, 10);
      g.lineStyle(1.3, 0xb06a00, 0.9);
      g.strokeCircle(x, y, 6.2);
      g.fillStyle(0xb06a00, 0.95);
      g.fillRoundedRect(x - 1.2, y - 3.6, 2.4, 7.2, 1.2);
      return;
    }
    if (kind === 'legendary') {
      // violet diamond with a bright core
      g.fillStyle(0x9d4edd, 0.98);
      g.beginPath();
      g.moveTo(x, y - 9.5);
      g.lineTo(x + 7.5, y);
      g.lineTo(x, y + 9.5);
      g.lineTo(x - 7.5, y);
      g.closePath();
      g.fillPath();
      g.lineStyle(1.5, 0xf0d8ff, 0.95);
      g.strokePath();
      g.fillStyle(0xffffff, 0.95);
      g.fillCircle(x, y, 2);
      return;
    }
    if (kind === 'star' || kind === 'secret') {
      starPath(g, x, y, 9.5);
      g.fillStyle(kind === 'secret' ? 0x9dff6b : 0xffd257, 0.97);
      g.fillPath();
      g.lineStyle(1.4, AMBER, 1);
      g.strokePath();
      return;
    }
    if (kind === 'galaxy') {
      g.fillStyle(ORANGE, 0.95);
      g.fillCircle(x, y, 6.2);
      g.lineStyle(1.6, ORANGE_HI, 0.95);
      g.strokeEllipse(x, y, 22, 7.5);
      return;
    }
    // done: green check in a ring
    g.lineStyle(1.5, 0x9dff6b, 0.9);
    g.strokeCircle(x, y, 10);
    g.lineStyle(2.2, 0x9dff6b, 0.95);
    g.beginPath();
    g.moveTo(x - 4.6, y + 0.4);
    g.lineTo(x - 1.4, y + 3.8);
    g.lineTo(x + 5, y - 3.6);
    g.strokePath();
  }

  GameScene.prototype.buildGoalBar = function () {
    if (!this.menuLayer || this.goalG) return;
    var add = this.add;
    this.goalG = add.graphics();
    this.goalFillG = add.graphics();
    this.goalT = add.text(TXT.x, TXT.y, '', {
      fontFamily: FONT, fontSize: '12px', fontStyle: 'bold', color: '#f3f5f8'
    }).setOrigin(0, 0.5);
    this.goalVal = add.text(W - 24, TXT.y, '', {
      fontFamily: MONO, fontSize: '9px', fontStyle: 'bold', color: '#ffb700'
    }).setOrigin(1, 0.5);
    this.goalOpenT = add.text(OPEN.x + OPEN.w / 2, OPEN.y + OPEN.h / 2, 'OPEN', {
      fontFamily: FONT, fontSize: '10px', fontStyle: 'bold', color: '#1a1206'
    }).setOrigin(0.5);
    this.menuLayer.add([this.goalG, this.goalFillG, this.goalT, this.goalVal, this.goalOpenT]);
    this.goalData = null;
    this.goalShown = 0;
    this.goalTarget = 0;
    this.paintGoal();
  };

  GameScene.prototype.paintGoal = function () {
    if (!this.goalG) return;
    var g = visible() ? compute() : null;
    this.goalData = g;
    var gg = this.goalG;
    gg.clear();
    this.goalFillG.clear();
    var show = !!g;
    this.goalT.setVisible(show);
    this.goalVal.setVisible(show);
    this.goalOpenT.setVisible(show && !!g.button);
    if (!show) {
      this.goalShown = 0;
      this.goalTarget = 0;
      return;
    }

    // dock card: black panel, orange frame, sharp corners (same as WEEKLY / BOSS RUSH)
    gg.fillStyle(0x140d05, 0.94);
    gg.fillRoundedRect(BAR.x, BAR.y, BAR.w, BAR.h, 8);
    gg.lineStyle(1.6, ORANGE, 0.92);
    gg.strokeRoundedRect(BAR.x, BAR.y, BAR.w, BAR.h, 8);
    gg.lineStyle(1, ORANGE, 0.2);
    gg.strokeRoundedRect(BAR.x + 3, BAR.y + 3, BAR.w - 6, BAR.h - 6, 6);
    gg.fillStyle(ORANGE, 1);
    gg.fillRect(BAR.x + 1, BAR.y + 10, 3, BAR.h - 20);

    drawIcon(gg, g.kind, g.sub, ICON.x, ICON.y);

    // texts
    raw(this.goalT, g.text);
    raw(this.goalVal, g.value || '');
    this.goalVal.setColor(g.kind === 'legendary' ? '#ffd257' : '#ffb700');
    if (g.button) raw(this.goalOpenT, tr('OPEN'));

    // OPEN button (reward goal: legendary ship)
    if (g.button) {
      gg.fillStyle(ORANGE, 1);
      gg.fillRoundedRect(OPEN.x, OPEN.y, OPEN.w, OPEN.h, 7);
      gg.fillStyle(0xffb347, 0.8);
      gg.fillRoundedRect(OPEN.x + 2, OPEN.y + 2, OPEN.w - 4, OPEN.h * 0.42, 5);
      gg.lineStyle(1.4, ORANGE_HI, 1);
      gg.strokeRoundedRect(OPEN.x, OPEN.y, OPEN.w, OPEN.h, 7);
    }

    // progress track
    gg.fillStyle(0x000000, 0.55);
    gg.fillRoundedRect(TRACK.x, TRACK.y, TRACK.w, TRACK.h, 3);
    gg.lineStyle(1, ORANGE, 0.35);
    gg.strokeRoundedRect(TRACK.x, TRACK.y, TRACK.w, TRACK.h, 3);

    // text must fit left of the value / OPEN button
    this.goalT.setScale(1);
    var right = g.button ? OPEN.x - 8 : W - 24 - this.goalVal.width - 10;
    var maxW = Math.max(40, right - TXT.x);
    if (this.goalT.width > maxW) this.goalT.setScale(maxW / this.goalT.width);

    // bar fill eases in toward the current ratio
    this.goalShown = 0;
    this.goalTarget = clamp01(g.pct);
    this.drawGoalFill();
  };

  GameScene.prototype.drawGoalFill = function () {
    if (!this.goalFillG) return;
    var g = this.goalFillG;
    g.clear();
    var v = clamp01(this.goalShown || 0);
    if (v <= 0.004) return;
    var w = Math.max(4, TRACK.w * v);
    g.fillGradientStyle(GOLD0, GOLD1, GOLD0, GOLD1, 0.95);
    g.fillRoundedRect(TRACK.x, TRACK.y, w, TRACK.h, 3);
    g.lineStyle(1, ORANGE_HI, 0.55);
    g.strokeRoundedRect(TRACK.x, TRACK.y, w, TRACK.h, 3);
  };

  GameScene.prototype.stepGoalFill = function (delta) {
    if (!this.goalFillG || !this.goalData) return;
    if (this.goalShown >= this.goalTarget) return;
    var step = (delta || 16) / 260;
    this.goalShown = Math.min(this.goalTarget, this.goalShown + Math.max(0.004, step));
    this.drawGoalFill();
  };

  /* ---------------------------------------------------------------- hooks -- */

  var baseBuildMenu = GameScene.prototype.buildMenu;
  GameScene.prototype.buildMenu = function () {
    var r = baseBuildMenu.apply(this, arguments);
    this.buildGoalBar();
    return r;
  };

  var baseRefreshMenu = GameScene.prototype.refreshMenu;
  GameScene.prototype.refreshMenu = function () {
    var r = baseRefreshMenu.apply(this, arguments);
    this.paintGoal();
    return r;
  };

  var baseUpdate = GameScene.prototype.update;
  GameScene.prototype.update = function (time, delta) {
    baseUpdate.apply(this, arguments);
    if (this.mode === 'menu' && this.goalData) this.stepGoalFill(delta);
  };

  var baseClickHome = GameScene.prototype.clickHome;
  GameScene.prototype.clickHome = function (p) {
    if (this.goalData && !this.weeklyOpen && !this.bossRushOpen && !this.helpOpen &&
        !this.settingsOpen && !this.skinsOpen && !this.showroomOpen && !this.levelsOpen) {
      var py = p.y - (this.uiOff || 0);
      if (p.x >= BAR.x && p.x <= BAR.x + BAR.w && py >= BAR.y && py <= BAR.y + BAR.h) {
        var done = go(this.goalData);
        if (done && LDD.audio && LDD.audio.ui) LDD.audio.ui();
        return true;
      }
    }
    return baseClickHome.apply(this, arguments);
  };

  /* ----------------------------------------------------------- public API -- */

  function state() {
    var g = compute();
    var sc = scene();
    var out = {};
    for (var k in g) if (Object.prototype.hasOwnProperty.call(g, k)) out[k] = g[k];
    out.visible = visible();
    out.shift = shift();
    out.bar = { x: BAR.x, y: BAR.y, w: BAR.w, h: BAR.h };
    out.shown = !!(sc && sc.goalData && sc.goalT && sc.goalT.visible);
    out.shownKind = sc && sc.goalData ? sc.goalData.kind : '';
    out.shownText = sc && sc.goalT ? sc.goalT.text : '';
    return out;
  }

  LDD.goal = {
    BAR: BAR,
    SHIFT: SHIFT,
    compute: compute,
    visible: visible,
    shift: shift,
    go: go,
    open: go,
    state: state
  };
})(window.LDD);
