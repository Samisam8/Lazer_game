/* ============================================================================
 *  LASER DODGE & DASH — piece 37: DAILY DEAL (NEON SHIPYARD)
 *  One dock ship is on sale every local day: a clear -30% / -40% discount, a
 *  DEAL badge, the old price struck through and a countdown to the next deal.
 *
 *  The pick is seeded from the local day key (YYYY-MM-DD) with the same
 *  FNV-1a + mulberry32 hash as the DAILY CHEST. No Math.random is used, so a
 *  reload, a second visit or a rerolled render never changes the offer, and
 *  the same ship never comes two days in a row.
 *
 *  Storage: laserdash.deal.v1 = { v: 1, lastBought: 'YYYY-MM-DD', id, price,
 *  base, disc }.  It only records the purchase of today's deal; the offer
 *  itself is always derived from the day, so it stays the same after a reload.
 *
 *  This file is logic + API only; laser-dodge-shop.js draws the card.
 *  It touches coins through LDD.addCoins and skins through LDD.unlockSkin /
 *  LDD.equipSkin, so the legendary unlock and the DAILY CHEST stay untouched.
 * ========================================================================== */
window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var KEY = 'laserdash.deal.v1';
  var DISCOUNTS = [30, 40];
  var ANCHOR = '2024-01-01';
  var MAX_WALK = 30000;
  var STATE = { today: null, idxCache: {} };

  /* ---------------------------------------------------------------- dates --- */

  function today() {
    if (STATE.today) return STATE.today;
    return LDD.todayKey ? LDD.todayKey() : LDD.dateKey(new Date());
  }

  function yester(k) {
    return LDD.addDayKey(k, -1);
  }

  function nextMidnightMs() {
    var n = new Date();
    var m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 0, 0, 0, 0);
    return Math.max(0, m.getTime() - n.getTime());
  }

  function fmtLeft(ms) {
    var mins = Math.max(0, Math.ceil(ms / 60000));
    var h = Math.floor(mins / 60);
    var m = mins % 60;
    if (h > 0) return h + 'h ' + (m < 10 ? '0' : '') + m + 'm';
    return m + 'm';
  }

  /* ----------------------------------------------------------------- seed --- */

  // Same hash as the DAILY CHEST: FNV-1a over "day#salt", then a mulberry32
  // finalizer. Returns a stable value in [0, 1). No Math.random.
  function seedFor(dateKey, salt) {
    var s = String(dateKey || '') + '#' + String(salt == null ? 0 : salt);
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    h = (h + 0x6D2B79F5) >>> 0;
    var t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /* --------------------------------------------------------------- storage --- */

  function load() {
    var o = LDD.readJSON(KEY, null);
    var lb = (o && typeof o.lastBought === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.lastBought)) ? o.lastBought : '';
    return {
      lastBought: lb,
      id: (o && typeof o.id === 'string') ? o.id : '',
      price: Math.max(0, parseInt(o && o.price, 10) || 0),
      base: Math.max(0, parseInt(o && o.base, 10) || 0),
      disc: Math.max(0, parseInt(o && o.disc, 10) || 0)
    };
  }

  function save(o) {
    LDD.safeSet(KEY, JSON.stringify({
      v: 1,
      lastBought: o.lastBought || '',
      id: o.id || '',
      price: o.price || 0,
      base: o.base || 0,
      disc: o.disc || 0
    }));
  }

  /* ----------------------------------------------------------------- pool --- */

  /** Dock ships that cost coins: not the free starter, not a boss / showroom /
   *  legendary ship, and not a hidden code-drawn skin. */
  function pool() {
    var out = [];
    var list = LDD.SKINS || [];
    for (var i = 0; i < list.length; i++) {
      var sk = list[i];
      if (!sk || sk.showroom || sk.legendary || sk.boss) continue;
      if (!/^v[1-6][abc]$/.test(sk.id)) continue;
      if (sk.id === 'v1a') continue;
      if (!(sk.price > 0)) continue;
      out.push(sk);
    }
    return out;
  }

  /** Day index in the pool. Walks from ANCHOR day by day and bumps a pick that
   *  would repeat the day before, so two consecutive days never share a ship. */
  function idxFor(dateKey, n) {
    if (!n) n = pool().length;
    if (!n) return 0;
    var key = String(dateKey || '');
    var ck = key + '/' + n;
    if (STATE.idxCache[ck] !== undefined) return STATE.idxCache[ck];
    var k = key < ANCHOR ? key : ANCHOR;
    var prev = -1;
    var guard = 0;
    while (k <= key && guard++ < MAX_WALK) {
      var b = Math.floor(seedFor(k, 'deal') * n) % n;
      if (b < 0) b = 0;
      if (b === prev) b = (b + 1) % n;
      prev = b;
      k = LDD.addDayKey(k, 1);
    }
    if (prev < 0) prev = 0;
    STATE.idxCache[ck] = prev;
    return prev;
  }

  /** Discount for a day: 30% or 40%, picked by the same seed. */
  function discFor(dateKey) {
    var r = seedFor(dateKey, 'deal-disc');
    return DISCOUNTS[Math.floor(r * DISCOUNTS.length) % DISCOUNTS.length];
  }

  function stageOf(sk) {
    if (sk.showroom) return sk.unlockLevel || 1;
    var g = sk.galaxy || 1;
    return g <= 1 ? 1 : 21 + (g - 2) * 10;
  }

  function dealFor(dateKey) {
    var p = pool();
    if (!p.length) return null;
    var t = dateKey || today();
    var idx = idxFor(t, p.length);
    var sk = p[idx];
    var base = Math.max(0, Math.round(sk.price || 0));
    var disc = discFor(t);
    var price = Math.max(1, Math.round(base * (100 - disc) / 100));
    return { date: t, idx: idx, skin: sk, id: sk.id, name: sk.name, base: base, disc: disc, price: price, saved: base - price };
  }

  /* ------------------------------------------------------------------ info --- */

  function info() {
    var d = dealFor(today());
    if (!d) return null;
    var sk = d.skin;
    var o = load();
    var t = d.date;
    var boughtToday = o.lastBought === t && o.id === d.id;
    var own = LDD.skinOwned ? LDD.skinOwned(d.id) : false;
    var un = LDD.skinUnlocked ? LDD.skinUnlocked(sk) : true;
    var state = boughtToday ? 'BOUGHT' : own ? 'OWNED' : !un ? 'LOCKED' : 'READY';
    var ms = nextMidnightMs();
    return {
      date: t, id: d.id, name: d.name, tier: sk.tier || 1, stage: stageOf(sk),
      base: d.base, disc: d.disc, price: d.price, saved: d.saved,
      state: state, owned: own, unlocked: un, boughtToday: boughtToday,
      lastBought: o.lastBought, nextInMs: ms, nextInText: fmtLeft(ms)
    };
  }

  /** Buy today's deal for its discounted price. Coins go down by price only,
   *  never by the base price. Returns { ok, reason?, ... }. */
  function buy(id) {
    var inf = info();
    if (!inf) return { ok: false, reason: 'empty' };
    if (inf.state !== 'READY') return { ok: false, reason: inf.state.toLowerCase(), id: inf.id, price: inf.price };
    if (id && id !== inf.id) return { ok: false, reason: 'wrong', id: inf.id, price: inf.price };
    if (inf.owned) return { ok: false, reason: 'owned', id: inf.id, price: inf.price };
    if (!LDD.profile || LDD.profile.coins < inf.price) return { ok: false, reason: 'coins', id: inf.id, price: inf.price };
    if (LDD.addCoins) LDD.addCoins(-inf.price);
    if (LDD.unlockSkin) LDD.unlockSkin(inf.id);
    if (LDD.equipSkin) LDD.equipSkin(inf.id);
    save({ lastBought: inf.date, id: inf.id, price: inf.price, base: inf.base, disc: inf.disc });
    return { ok: true, state: 'BOUGHT', id: inf.id, name: inf.name, price: inf.price, base: inf.base, disc: inf.disc, saved: inf.saved };
  }

  LDD.dailydeal = {
    KEY: KEY,
    DISCOUNTS: DISCOUNTS,
    pool: pool,
    seedFor: seedFor,
    idxFor: idxFor,
    discFor: discFor,
    dealFor: dealFor,
    info: info,
    buy: buy,
    read: load,
    fmtLeft: fmtLeft,
    /** Test hook: pretend today is another local day ('YYYY-MM-DD'); null = real clock. */
    setToday: function (k) {
      STATE.today = (typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k)) ? k : null;
      return today();
    }
  };
})(window.LDD);
