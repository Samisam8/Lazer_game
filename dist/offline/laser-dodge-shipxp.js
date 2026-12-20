/* ============================================================================
 *  LASER DODGE & DASH — SHIP XP (per-ship experience, levels and rewards)
 *  Every ship earns its own XP when the player finishes a campaign level or
 *  a weekly challenge run (daily / endless give no XP). XP is saved in
 *  laserdash.shipxp.v1 as { shipId: { xp, lvl } }.
 *
 *  Levels (1..5): 0 / 1,500 / 5,000 / 12,000 / 25,000 XP
 *    Lv2  alternate paint of the same ship picture (tint + CSS filter)
 *    Lv3  +150 coins and a badge on the card
 *    Lv4  light weapon: one extra wide bolt on every burst
 *    Lv5  +300 coins and a badge on the card
 *  The chosen paint is saved in laserdash.shipcolor.v1 as { shipId: 1 }.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var GameScene = LDD.GameScene;
  var XP_KEY = 'laserdash.shipxp.v1';
  var COLOR_KEY = 'laserdash.shipcolor.v1';
  var THRESH = [0, 1500, 5000, 12000, 25000];
  var MAX = 5;
  var COIN_REWARD = { 3: 150, 5: 300 };
  var REWARD_KEY = {
    2: 'LV 2 COLOR',
    3: 'LV 3 +150 COINS',
    4: 'LV 4 WEAPON',
    5: 'LV 5 +300 COINS'
  };

  var xp = {};       // { shipId: { xp, lvl } }
  var colors = {};   // { shipId: 1 } alternate paint selected

  function isDock(id) { return /^v[1-6][abc]$/.test(id); }

  function validShip(id) {
    if (typeof id !== 'string' || !id) return false;
    var sk = LDD.getSkin ? LDD.getSkin(id) : null;
    if (!sk || sk.id !== id) return false;
    if (sk.showroom) return true;
    return isDock(id);
  }

  function levelFor(n) {
    var lv = 1;
    for (var i = 0; i < THRESH.length; i++) if (n >= THRESH[i]) lv = i + 1;
    return Math.min(MAX, lv);
  }

  /* ------------------------------------------------------------ storage --- */

  function load() {
    xp = {};
    colors = {};
    var raw = LDD.readJSON ? LDD.readJSON(XP_KEY, null) : null;
    if (raw && typeof raw === 'object') {
      for (var k in raw) {
        if (!Object.prototype.hasOwnProperty.call(raw, k)) continue;
        if (!validShip(k)) continue;
        var v = raw[k];
        var n = 0;
        if (typeof v === 'number') n = v;            // old plain number: migrate
        else if (v && typeof v === 'object') n = Number(v.xp);
        if (!isFinite(n) || n < 0) n = 0;
        n = Math.round(n);
        xp[k] = { xp: n, lvl: levelFor(n) };
      }
    }
    var rawC = LDD.readJSON ? LDD.readJSON(COLOR_KEY, null) : null;
    if (rawC && typeof rawC === 'object') {
      for (var c in rawC) {
        if (!Object.prototype.hasOwnProperty.call(rawC, c)) continue;
        if (validShip(c) && (rawC[c] === 1 || rawC[c] === true)) colors[c] = 1;
      }
    }
    // migrate / clean the stored files once (drops bad entries, adds lvl)
    if (raw !== null && raw !== undefined) save();
    if (rawC !== null && rawC !== undefined) saveColors();
    return xp;
  }

  function save() {
    if (LDD.safeSet) LDD.safeSet(XP_KEY, JSON.stringify(xp));
  }

  function saveColors() {
    if (LDD.safeSet) LDD.safeSet(COLOR_KEY, JSON.stringify(colors));
  }

  function rec(id) {
    return xp[id] || { xp: 0, lvl: 1 };
  }

  /* --------------------------------------------------------------- info --- */

  function info(id) {
    var r = rec(id);
    var lvl = r.lvl;
    var next = lvl < MAX ? THRESH[lvl] : null;
    var prev = THRESH[lvl - 1] || 0;
    var pct = next ? Math.max(0, Math.min(1, (r.xp - prev) / (next - prev))) : 1;
    return {
      id: id, xp: r.xp, lvl: lvl, prev: prev, next: next, pct: pct,
      colorUnlocked: lvl >= 2, weaponUnlocked: lvl >= 4,
      badgeA: lvl >= 3, badgeB: lvl >= 5,
      variant: colorVariant(id),
      nextKey: lvl < MAX ? REWARD_KEY[lvl + 1] : null
    };
  }

  /** XP for one finished run. The crazy bonus is applied here ONCE. */
  function xpFor(score, kills, stars, crazy) {
    var s = Math.max(0, Number(score) || 0);
    var k = Math.max(0, Number(kills) || 0);
    var st = Math.max(0, Math.min(3, Number(stars) || 0));
    var base = Math.round(s * 0.05) + k * 6 + st * 40;
    if (base < 1 && s > 0) base = 1;
    return Math.max(0, Math.round(base * (crazy ? 1.5 : 1)));
  }

  /** Add XP to one ship. Locked / unowned ships earn nothing. */
  function add(id, amount) {
    amount = Math.round(Number(amount) || 0);
    var cur = rec(id);
    var out = { gain: 0, before: cur.lvl, after: cur.lvl, color: false, weapon: false, coins: 0, xp: cur.xp };
    if (!(amount > 0) || !validShip(id)) return out;
    if (!LDD.skinOwned || !LDD.skinOwned(id)) return out;
    var sk = LDD.getSkin(id);
    if (LDD.skinUnlocked && !LDD.skinUnlocked(sk)) return out;
    var before = cur.lvl;
    var n = cur.xp + amount;
    var after = levelFor(n);
    xp[id] = { xp: n, lvl: after };
    save();
    var coins = 0;
    for (var lv = before + 1; lv <= after; lv++) {
      if (COIN_REWARD[lv]) coins += COIN_REWARD[lv];
    }
    if (coins > 0 && LDD.addCoins) LDD.addCoins(coins);
    out.gain = amount;
    out.after = after;
    out.xp = n;
    out.color = before < 2 && after >= 2;
    out.weapon = before < 4 && after >= 4;
    out.coins = coins;
    return out;
  }

  /* -------------------------------------------------------------- paint --- */

  function rgbOf(hex) { return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255]; }
  function hexOf(r, g, b) {
    return ((Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b)) & 0xffffff;
  }
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    var h = 0, s = 0, l = (mx + mn) / 2;
    if (mx !== mn) {
      var d = mx - mn;
      s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      if (mx === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    return [h, s, l];
  }
  function hslToRgb(h, s, l) {
    function hue(p, q, t) {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    }
    if (s === 0) return [l * 255, l * 255, l * 255];
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    var p = 2 * l - q;
    return [hue(p, q, h + 1 / 3) * 255, hue(p, q, h) * 255, hue(p, q, h - 1 / 3) * 255];
  }
  /** Rotate the hue by 150 degrees and lift dull greys so the change shows. */
  function shiftColor(hex, deg, satLift, lightAdd) {
    var c = rgbOf(hex);
    var hsl = rgbToHsl(c[0], c[1], c[2]);
    var h = ((hsl[0] * 360 + deg) % 360 + 360) % 360 / 360;
    var s = Math.min(1, hsl[1] * 1.15 + satLift);
    var l = Math.max(0.16, Math.min(0.9, hsl[2] + lightAdd));
    var o = hslToRgb(h, s, l);
    return hexOf(o[0], o[1], o[2]);
  }

  /** Alternate palette of a ship (same picture, new colours). */
  function altPalette(sk) {
    if (!sk) return null;
    return {
      body: shiftColor(sk.body, 150, 0.55, 0),
      core: shiftColor(sk.core, 150, 0.35, 0),
      trim: shiftColor(sk.trim, 150, 0.25, 0.06)
    };
  }

  function colorVariant(id) {
    return (colors[id] === 1 && rec(id).lvl >= 2) ? 1 : 0;
  }

  function toggleColor(id) {
    if (!validShip(id) || rec(id).lvl < 2) return 0;
    if (colors[id] === 1) delete colors[id];
    else colors[id] = 1;
    saveColors();
    return colorVariant(id);
  }

  /** Phaser tint for the in-play ship picture: white = default art. */
  function shipTint(id) {
    if (colorVariant(id) !== 1) return 0xffffff;
    var p = altPalette(LDD.getSkin(id));
    return p ? p.body : 0xffffff;
  }

  function weaponActive() {
    var id = LDD.profile && LDD.profile.equipped;
    return !!id && validShip(id) && rec(id).lvl >= 4;
  }

  /* -------------------------------------------------------------- hooks --- */

  // Effective skin colours: default skin, or the unlocked alternate paint.
  var origEquipped = LDD.equippedSkin;
  LDD.equippedSkin = function () {
    var sk = origEquipped ? origEquipped() : null;
    if (!sk) return sk;
    if (colorVariant(sk.id) !== 1) return sk;
    var p = altPalette(sk);
    if (!p) return sk;
    var c = {};
    for (var k in sk) if (Object.prototype.hasOwnProperty.call(sk, k)) c[k] = sk[k];
    c.body = p.body;
    c.core = p.core;
    c.trim = p.trim;
    c.variant = 1;
    return c;
  };

  // The ship picture in play gets the alternate tint as well.
  var baseDraw = GameScene.prototype.drawShip;
  GameScene.prototype.drawShip = function () {
    baseDraw.apply(this, arguments);
    if (this.shipArt && this.shipArt.setTint) {
      this.shipArt.setTint(shipTint(LDD.profile.equipped));
    }
  };

  // Campaign win: XP for the equipped ship (score + kills + stars).
  var baseWin = GameScene.prototype.campaignWin;
  GameScene.prototype.campaignWin = function () {
    if (this.levelDone || this.mode !== 'play') return baseWin.apply(this, arguments);
    var d = this.levelDef;
    var st = 1;
    if (d) {
      var margin = this.timeLeft / d.time;
      var lost = d.lives - this.hitsLeft;
      st = lost === 0 && margin >= 0.25 ? 3 : lost <= 1 && margin >= 0.08 ? 2 : 1;
    }
    var shipId = LDD.profile.equipped;
    var gain = xpFor(this.score, this.kills, st, !!this.crazy);
    var res = baseWin.apply(this, arguments);
    var up = add(shipId, gain);
    this.shipXp = up;
    this.shipXpStars = st;
    return res;
  };

  // Weekly challenge: XP for the equipped ship (score + kills, no stars).
  if (LDD.weekly && typeof LDD.weekly.record === 'function') {
    var baseRec = LDD.weekly.record;
    LDD.weekly.record = function (score, timeSec) {
      var out = baseRec.apply(LDD.weekly, arguments);
      var scn = null;
      try {
        var g = window.__lddGame;
        scn = g && g.scene && g.scene.scenes && g.scene.scenes[0];
      } catch (e) { scn = null; }
      if (scn && scn.weekly && score > 0) {
        var shipId = LDD.profile && LDD.profile.equipped;
        var up = add(shipId, xpFor(score, scn.kills, 0, false));
        scn.shipXp = up;
      }
      return out;
    };
  }

  load();

  LDD.shipxp = {
    KEY: XP_KEY,
    COLOR_KEY: COLOR_KEY,
    THRESH: THRESH,
    MAX: MAX,
    COIN_REWARD: COIN_REWARD,
    REWARD_KEY: REWARD_KEY,
    load: load,
    levelFor: levelFor,
    info: info,
    xpFor: xpFor,
    add: add,
    rec: rec,
    altPalette: altPalette,
    colorVariant: colorVariant,
    toggleColor: toggleColor,
    shipTint: shipTint,
    weaponActive: weaponActive
  };
})(window.LDD);
