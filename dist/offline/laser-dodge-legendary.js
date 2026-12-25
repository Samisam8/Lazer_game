/* ============================================================================
 *  LASER DODGE & DASH — Legendary Ship of the Month (piece 29)
 *
 *  One special ship per month.  The month key (YYYY-MM, UTC) picks the ship
 *  from a fixed list of three, so every player sees the same ship in the same
 *  month and the list rotates every month:
 *      leg_cyan   ASTRAL LEVIATHAN
 *      leg_gold   SOLAR EMPEROR
 *      leg_violet VOID SOVEREIGN
 *
 *  Saved in laserdash.legendary.v1:
 *      { month: 'YYYY-MM', owned: { leg_xxx: true }, seen: { 'YYYY-MM': 1 } }
 *  A ship unlocked in its month stays owned for later months; the new month's
 *  ship starts locked.  The showcase panel lives in the NEON SHIPYARD
 *  SHOWROOM tab (laser-dodge-shop.js).  It is unlocked with one rewarded ad
 *  (LDD.ads.rewarded); when rewarded ads are not available the UNLOCK button
 *  is hidden and "Not available now" shows instead.
 *
 *  Small balance-safe bonus: +10% coins from a run while it is equipped.
 *  Score, stars and the leaderboard are not changed.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var KEY = 'laserdash.legendary.v1';
  var ORDER = ['leg_cyan', 'leg_gold', 'leg_violet'];
  var COIN_BONUS = 0.10;
  var NA_KEY = 'Not available now';

  var data = { month: '', owned: {}, seen: {} };
  var loaded = false;
  var pending = false;
  var nowOverride = 0;       // test hook: fixed clock for the month rollover

  function pad2(n) { return (n < 10 ? '0' : '') + n; }

  function nowDate(d) {
    if (d) return d;
    return nowOverride ? new Date(nowOverride) : new Date();
  }

  /** 'YYYY-MM' for a date (UTC, like LDD.dayKey). */
  function monthKey(d) {
    d = nowDate(d);
    return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1);
  }

  /** Whole days left in the month of date d (UTC). */
  function daysLeft(d) {
    d = nowDate(d);
    var last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0));
    return Math.max(0, last.getUTCDate() - d.getUTCDate());
  }

  function isLegendaryId(id) {
    return ORDER.indexOf(id) >= 0;
  }

  /** Fixed month seed -> same ship for every player in the same month. */
  function pickForMonth(mk) {
    var p = String(mk || '').split('-');
    var y = parseInt(p[0], 10) || 0;
    var m = parseInt(p[1], 10) || 1;
    var n = y * 12 + (m - 1);
    var idx = ((n % ORDER.length) + ORDER.length) % ORDER.length;
    return ORDER[idx];
  }

  function syncProfile() {
    if (!LDD.profile) return;
    for (var i = 0; i < ORDER.length; i++) {
      if (data.owned[ORDER[i]]) LDD.profile.owned[ORDER[i]] = true;
    }
    var eq = LDD.profile.equipped;
    if (isLegendaryId(eq) && !data.owned[eq]) {
      LDD.profile.equipped = 'v1a';
      if (LDD.saveProfile) LDD.saveProfile();
    }
  }

  function load() {
    if (loaded) return;
    loaded = true;
    var raw = LDD.readJSON(KEY, null);
    data = { month: '', owned: {}, seen: {} };
    if (raw && typeof raw === 'object') {
      if (typeof raw.month === 'string' && /^\d{4}-\d{2}$/.test(raw.month)) data.month = raw.month;
      if (raw.owned && typeof raw.owned === 'object') {
        for (var i = 0; i < ORDER.length; i++) if (raw.owned[ORDER[i]]) data.owned[ORDER[i]] = true;
      }
      if (raw.seen && typeof raw.seen === 'object') {
        for (var k in raw.seen) {
          if (Object.prototype.hasOwnProperty.call(raw.seen, k) && raw.seen[k]) data.seen[k] = 1;
        }
      }
    }
    syncProfile();
  }
  load();

  function save() {
    LDD.safeSet(KEY, JSON.stringify(data));
  }

  /** New month: keep owned ships, show the new month's ship as new. */
  function ensureMonth(d) {
    load();
    var mk = monthKey(d);
    if (data.month !== mk) {
      data.month = mk;
      save();
    }
    return mk;
  }
  ensureMonth();

  function owned(id) {
    load();
    return !!data.owned[id];
  }

  function skinOf(id) {
    return (LDD.getSkin && LDD.getSkin(id)) || null;
  }

  /** The ship of the given month (default: the current month). */
  function current(d) {
    load();
    var mk = ensureMonth(d);
    var id = pickForMonth(mk);
    var sk = skinOf(id);
    return {
      month: mk,
      id: id,
      name: sk ? sk.name : id,
      skin: sk,
      daysLeft: daysLeft(d),
      owned: owned(id),
      available: rewardedAvailable(),
      coinBonus: COIN_BONUS
    };
  }

  function rewardedAvailable() {
    return !!(LDD.ads && LDD.ads.rewardedAvailable && LDD.ads.rewardedAvailable());
  }

  function markSeen(d) {
    load();
    var mk = monthKey(d);
    if (!data.seen[mk]) {
      data.seen[mk] = 1;
      save();
    }
  }

  /** Give the ship (rewarded ad finished or test hook). */
  function unlock(id) {
    load();
    if (!isLegendaryId(id) || data.owned[id]) return false;
    data.owned[id] = true;
    data.month = monthKey();
    save();
    if (LDD.profile) LDD.profile.owned[id] = true;
    if (LDD.unlockSkin) LDD.unlockSkin(id);
    if (LDD.equipSkin) LDD.equipSkin(id);
    return true;
  }

  function equip(id) {
    load();
    if (!owned(id)) return false;
    return LDD.equipSkin ? LDD.equipSkin(id) : false;
  }

  /**
   * The UNLOCK button action.  Resolves:
   *   'owned'       already owned: just equip it
   *   'unlocked'    rewarded ad finished: owned and equipped
   *   'cancelled'   ad dismissed, skipped or rejected: nothing changes
   *   'unavailable' rewarded ads are not offered right now
   *   'pending'     an ad request is already open
   */
  function requestUnlock() {
    load();
    ensureMonth();
    var c = current();
    if (c.owned) {
      equip(c.id);
      return Promise.resolve('owned');
    }
    if (pending) return Promise.resolve('pending');
    if (!rewardedAvailable()) return Promise.resolve('unavailable');
    pending = true;
    return LDD.ads.rewarded('legendary').then(function (ok) {
      pending = false;
      if (!ok) return 'cancelled';
      unlock(c.id);
      return 'unlocked';
    }, function () {
      pending = false;
      return 'cancelled';
    });
  }

  /** Owned legendary ships in list order (current month first). */
  function ownedList() {
    load();
    var out = [];
    var cur = pickForMonth(monthKey());
    if (data.owned[cur]) out.push(cur);
    for (var i = 0; i < ORDER.length; i++) {
      if (ORDER[i] !== cur && data.owned[ORDER[i]]) out.push(ORDER[i]);
    }
    return out;
  }

  /** 1.1 while a legendary ship is equipped, otherwise 1. No effect on score. */
  function coinMul() {
    load();
    var eq = LDD.profile && LDD.profile.equipped;
    if (isLegendaryId(eq) && data.owned[eq]) return 1 + COIN_BONUS;
    return 1;
  }

  function state() {
    load();
    var c = current();
    return {
      key: KEY,
      month: monthKey(),
      storedMonth: data.month,
      owned: ownedList(),
      seen: Object.keys(data.seen),
      current: {
        id: c.id, name: c.name, month: c.month, daysLeft: c.daysLeft,
        owned: c.owned, available: c.available, bonus: c.coinBonus
      },
      coinMul: coinMul(),
      pending: pending,
      order: ORDER.slice()
    };
  }

  LDD.legendary = {
    KEY: KEY,
    ORDER: ORDER,
    COIN_BONUS: COIN_BONUS,
    NA_KEY: NA_KEY,
    monthKey: monthKey,
    daysLeft: daysLeft,
    _setNow: function (ms) { nowOverride = ms || 0; },
    pickForMonth: pickForMonth,
    current: current,
    ensureMonth: ensureMonth,
    owned: owned,
    ownedList: ownedList,
    unlock: unlock,
    equip: equip,
    requestUnlock: requestUnlock,
    markSeen: markSeen,
    coinMul: coinMul,
    state: state
  };

  /** Shared coin helper: +10% run coins while the legendary ship is equipped. */
  LDD.coinMul = function () { return coinMul(); };
  LDD.coinBonus = function (n) {
    n = Math.round(+n || 0);
    if (n <= 0) return 0;
    return Math.round(n * coinMul());
  };
})(window.LDD);
