/* ============================================================================
 *  LASER DODGE & DASH — profile, coins, skins, upgrades, missions, daily seed
 *  Every persistent value lives here. Reads and writes are wrapped so a
 *  browser with blocked storage still plays.
 *
 *  Keys (the original best-score key is untouched):
 *    laserdash.best.v1      normal best score
 *    laserdash.daily.v1     { d: 'YYYY-MM-DD', s: score }
 *    laserdash.coins.v1     coin balance
 *    laserdash.skins.v1     { owned, equipped }
 *    laserdash.upgrades.v1  { fire, shield, magnet }
 *    laserdash.scores.v1    top five runs
 *    laserdash.mute.v1      '1' / '0'
 *    laserdash.tutorial.v1  '1' once the hint has been seen
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var COL = LDD.COL;
  var clamp = LDD.clamp;
  var safeGet = LDD.safeGet;
  var safeSet = LDD.safeSet;
  var readNum = LDD.readNum;
  var readJSON = LDD.readJSON;
  var GameScene = LDD.GameScene;

  var KEYS = {
    best: 'laserdash.best.v1',
    daily: 'laserdash.daily.v1',
    coins: 'laserdash.coins.v1',
    skins: 'laserdash.skins.v1',
    upgrades: 'laserdash.upgrades.v1',
    drone: 'laserdash.drone.v1',
    scores: 'laserdash.scores.v1',
    mute: 'laserdash.mute.v1',
    tutorial: 'laserdash.tutorial.v1'
  };

  var SKINS = [
    { id: 'cyan', name: 'ION', price: 0, body: COL.cyan, core: 0x6ff9ff, trim: 0x0b3b4d },
    { id: 'pulse', name: 'PULSE', price: 150, body: COL.magenta, core: 0xffb3d4, trim: 0x4d0d2d },
    { id: 'toxic', name: 'TOXIC', price: 300, body: COL.orb, core: 0xe6ffd2, trim: 0x1f4d0d },
    { id: 'solar', name: 'SOLAR', price: 600, body: COL.gold, core: 0xfff3c4, trim: 0x4d3b0d },
    { id: 'nova', name: 'NOVA', price: 0, boss: true, body: COL.violet, core: 0xe7d7ff, trim: 0x2d1450 },
    { id: 'void', name: 'VOID', price: 0, prestige: 1, body: 0x2b2b3d, core: 0xb9b9ff, trim: 0x08080f },
    { id: 'rift', name: 'RIFT', price: 0, prestige: 3, body: 0x00c2a8, core: 0xc8fff2, trim: 0x053b34 },
    { id: 'eclipse', name: 'ECLIPSE', price: 0, prestige: 6, body: 0xff5a1f, core: 0xffe0b8, trim: 0x3d1405 },
    // Galaxy Gate ships, one per galaxy 2..10. Price rises with the galaxy.
    { id: 'comet', name: 'COMET', price: 250, hull: 20, body: 0x7dd3fc, core: 0xe8f8ff, trim: 0x0c3a52 },
    { id: 'lance', name: 'LANCE', price: 450, fire: 0.10, body: 0x86efac, core: 0xf0fff4, trim: 0x0f3d22 },
    { id: 'ghost', name: 'GHOST', price: 700, hull: 15, fire: 0.05, body: 0xc4b5fd, core: 0xf6f0ff, trim: 0x2b1a52 },
    { id: 'aegis', name: 'AEGIS', price: 1000, hull: 30, body: 0xfca5a5, core: 0xfff0f0, trim: 0x4a1414 },
    { id: 'vector', name: 'VECTOR', price: 1400, fire: 0.15, body: 0xfde68a, core: 0xfffbe6, trim: 0x4a3a06 },
    { id: 'raven', name: 'RAVEN', price: 1900, hull: 25, fire: 0.08, body: 0x94a3b8, core: 0xe9eef5, trim: 0x1e293b },
    { id: 'titan', name: 'TITAN', price: 2500, hull: 40, body: 0xfb923c, core: 0xfff2e6, trim: 0x4a1f06 },
    { id: 'zenith', name: 'ZENITH', price: 3200, fire: 0.20, body: 0x67e8f9, core: 0xf0feff, trim: 0x0a3d4a },
    { id: 'abyss', name: 'ABYSS', price: 4000, hull: 35, fire: 0.20, body: 0xa855f7, core: 0xf6e8ff, trim: 0x2e0a4a },
    // V10 vehicles: 18 ordinary (6 tiers x 3) + 6 showroom specials.
    { id: 'v1a', name: 'CYAN INTERCEPTOR', tier: 1, price: 120, galaxy: 1, body: 0x2ff3ff, core: 0xbdfbff, trim: 0x0b3b4d, shape: 'interceptor', hull: 0, fire: 0.00, shots: 1 },
    { id: 'v1b', name: 'CATAMARAN RACER', tier: 1, price: 150, galaxy: 1, body: 0x7dd3fc, core: 0xe8f8ff, trim: 0x0c3a52, shape: 'racer', hull: 2, fire: 0.02, shots: 1 },
    { id: 'v1c', name: 'NEON STEALTH DRONE', tier: 1, price: 180, galaxy: 1, body: 0xc4b5fd, core: 0xf6f0ff, trim: 0x2b1a52, shape: 'drone', hull: 0, fire: 0.04, shots: 1 },
    { id: 'v2a', name: 'GOLDEN DREADNOUGHT', tier: 2, price: 350, galaxy: 2, body: 0xffd257, core: 0xfff3c4, trim: 0x4d3b0d, shape: 'dreadnought', hull: 8, fire: 0.05, shots: 1 },
    { id: 'v2b', name: 'ASYMMETRIC GUNSHIP', tier: 2, price: 400, galaxy: 2, body: 0xff9a3c, core: 0xffe0b8, trim: 0x3d1405, shape: 'gunship', hull: 10, fire: 0.06, shots: 1 },
    { id: 'v2c', name: 'COBALT TRI-WING', tier: 2, price: 450, galaxy: 3, body: 0x67e8f9, core: 0xf0feff, trim: 0x0a3d4a, shape: 'triwing', hull: 6, fire: 0.08, shots: 1 },
    { id: 'v3a', name: 'BIO-PURPLE CRESCENT', tier: 3, price: 700, galaxy: 3, body: 0xb47bff, core: 0xe7d7ff, trim: 0x2d1450, shape: 'crescent', hull: 14, fire: 0.08, shots: 2 },
    { id: 'v3b', name: 'EMERALD RING CRUISER', tier: 3, price: 800, galaxy: 4, body: 0x9dff6b, core: 0xe6ffd2, trim: 0x1f4d0d, shape: 'ring', hull: 16, fire: 0.09, shots: 2 },
    { id: 'v3c', name: 'SOLAR SCORPION', tier: 3, price: 900, galaxy: 4, body: 0xffc94d, core: 0xfff3c4, trim: 0x4d3b0d, shape: 'scorpion', hull: 12, fire: 0.10, shots: 2 },
    { id: 'v4a', name: 'CRIMSON HAMMERHEAD', tier: 4, price: 1400, galaxy: 5, body: 0xff2d55, core: 0xff8aa6, trim: 0x4a1414, shape: 'hammerhead', hull: 22, fire: 0.10, shots: 2 },
    { id: 'v4b', name: 'VIOLET NEEDLE LANCE', tier: 4, price: 1600, galaxy: 5, body: 0x9d4edd, core: 0xe7d7ff, trim: 0x2e0a4a, shape: 'needle', hull: 20, fire: 0.12, shots: 2 },
    { id: 'v4c', name: 'RUST SCRAPPER RIG', tier: 4, price: 1800, galaxy: 6, body: 0xfb923c, core: 0xfff2e6, trim: 0x4a1f06, shape: 'scrapper', hull: 26, fire: 0.09, shots: 2 },
    { id: 'v5a', name: 'CHRONO HOURGLASS', tier: 5, price: 2600, galaxy: 6, body: 0xffd257, core: 0xfff3c4, trim: 0x4d3b0d, shape: 'hourglass', hull: 30, fire: 0.12, shots: 2 },
    { id: 'v5b', name: 'INFERNO TRIDENT', tier: 5, price: 2800, galaxy: 7, body: 0xff6b35, core: 0xffe0b8, trim: 0x3d1405, shape: 'trident', hull: 32, fire: 0.14, shots: 2 },
    { id: 'v5c', name: 'CRYSTAL PRISM', tier: 5, price: 3000, galaxy: 7, body: 0xbdfbff, core: 0xffffff, trim: 0x0a3d4a, shape: 'prism', hull: 28, fire: 0.16, shots: 2 },
    { id: 'v6a', name: 'TESLA COIL BOMBER', tier: 6, price: 4200, galaxy: 8, body: 0x9d4edd, core: 0xe7d7ff, trim: 0x2e0a4a, shape: 'bomber', hull: 42, fire: 0.16, shots: 3 },
    { id: 'v6b', name: 'MANTA RAY GLIDER', tier: 6, price: 4500, galaxy: 9, body: 0x35e0c0, core: 0xc8fff2, trim: 0x053b34, shape: 'manta', hull: 40, fire: 0.18, shots: 3 },
    { id: 'v6c', name: 'ORBITAL TURRET POD', tier: 6, price: 4800, galaxy: 10, body: 0x94a3b8, core: 0xe9eef5, trim: 0x1e293b, shape: 'turret', hull: 45, fire: 0.15, shots: 3 },
    // Showroom specials (unlocked by watching an ad after reaching a level).
    { id: 's_scarab', name: 'GOLDEN PHARAOH SCARAB', price: 0, showroom: true, unlockLevel: 15, body: 0xffd257, core: 0xfff3c4, trim: 0x4d3b0d, shape: 'scarab', hull: 25, fire: 0.12, shots: 2 },
    { id: 's_snow', name: 'ARCTIC FROST SNOWFLAKE', price: 0, showroom: true, unlockLevel: 35, body: 0xbdfbff, core: 0xffffff, trim: 0x0a3d4a, shape: 'snowflake', hull: 28, fire: 0.13, shots: 2 },
    { id: 's_oni', name: 'CYBER SAMURAI ONI', price: 0, showroom: true, unlockLevel: 55, body: 0xff2d55, core: 0xff8aa6, trim: 0x4a1414, shape: 'oni', hull: 32, fire: 0.15, shots: 2 },
    { id: 's_hydra', name: 'TOXIC ACID HYDRA', price: 0, showroom: true, unlockLevel: 75, body: 0x9dff6b, core: 0xe6ffd2, trim: 0x1f4d0d, shape: 'hydra', hull: 35, fire: 0.14, shots: 3 },
    { id: 's_cube', name: 'OBSIDIAN VOID CUBE', price: 0, showroom: true, unlockLevel: 95, body: 0x2b2b3d, core: 0xb9b9ff, trim: 0x08080f, shape: 'cube', hull: 40, fire: 0.16, shots: 3 },
    { id: 's_sail', name: 'SOLAR SAIL CATAMARAN', price: 0, showroom: true, unlockLevel: 110, body: 0xffd257, core: 0xfff3c4, trim: 0x4d3b0d, shape: 'sail', hull: 45, fire: 0.18, shots: 3 },
    // Legendary ships of the month (piece 29): unlocked with a rewarded ad in the
    // NEON SHIPYARD showroom, one per month. +10% run coins, nothing else.
    { id: 'leg_cyan', name: 'ASTRAL LEVIATHAN', price: 0, legendary: true, body: 0x67e8f9, core: 0xf0feff, trim: 0x0a3d4a, shape: 'leviathan', hull: 30, fire: 0.12, shots: 2 },
    { id: 'leg_gold', name: 'SOLAR EMPEROR', price: 0, legendary: true, body: 0xffd257, core: 0xfff3c4, trim: 0x4d3b0d, shape: 'emperor', hull: 30, fire: 0.12, shots: 2 },
    { id: 'leg_violet', name: 'VOID SOVEREIGN', price: 0, legendary: true, body: 0x9d4edd, core: 0xe7d7ff, trim: 0x2e0a4a, shape: 'sovereign', hull: 30, fire: 0.12, shots: 2 }
  ];

  // Ten segments per line. Each level costs 1.25x the one before.
  var UPGRADES = [
    { id: 'fire', name: 'FIREPOWER', max: 10, base: 120, step: 1.25, note: 'Faster shots' },
    { id: 'shield', name: 'SHIELD', max: 10, base: 100, step: 1.25, note: 'More armour' },
    { id: 'magnet', name: 'MAGNET', max: 10, base: 90, step: 1.25, note: 'Pulls orbs' },
    { id: 'speed', name: 'SPEED', max: 10, base: 90, step: 1.25, note: 'Faster ship' },
    // Wingman drone: level 1 comes free with the unlock, then 2 paid steps.
    { id: 'drone', name: 'DRONE', max: 3, base: 150, step: 2.5, prices: [150, 400], note: 'Wingman drone' }
  ];
  // Drone unlocks on its own after galaxy 2 is cleared (level 21 is open).
  var DRONE_UNLOCK_LEVEL = 21;
  var DRONE_ART = {
    1: { dmg: 1, cd: 0.9, spd: 480, range: 310, size: 44, tex: 'sp_drone_1' },
    2: { dmg: 2, cd: 0.78, spd: 540, range: 340, size: 48, tex: 'sp_drone_2' },
    3: { dmg: 3, cd: 0.66, spd: 600, range: 370, size: 54, tex: 'sp_drone_3' }
  };
  // the three lines the dock shows
  LDD.DOCK_UPGRADES = ['fire', 'shield', 'speed'];

  var profile = {
    coins: 0,
    owned: { v1a: true },
    equipped: 'v1a',
    daily: 0,
    dailyDate: '',
    scores: [],
    mute: false,
    upg: { fire: 0, shield: 0, magnet: 0, speed: 0, drone: 0 }
  };

  function loadProfile() {
    profile.coins = Math.max(0, readNum(KEYS.coins, 0));

    var saved = readJSON(KEYS.skins, null);
    if (saved && typeof saved === 'object') {
      if (saved.owned && typeof saved.owned === 'object') {
        for (var k in saved.owned) if (saved.owned[k]) profile.owned[k] = true;
      }
      if (typeof saved.equipped === 'string') profile.equipped = saved.equipped;
    }
    // v1a is the free starter ship. Old code-drawn skins (cyan..abyss) are
    // hidden and have no picture, so any save still pointing at one is moved
    // to v1a here and written back at once. Coins, upgrades and progress stay.
    profile.owned.v1a = true;
    var migrated = false;
    if (isHiddenSkin(getSkin(profile.equipped)) || !profile.owned[profile.equipped]) {
      profile.equipped = 'v1a';
      migrated = true;
    }

    var up = readJSON(KEYS.upgrades, null);
    if (up && typeof up === 'object') {
      for (var i = 0; i < UPGRADES.length; i++) {
        var id = UPGRADES[i].id;
        if (id === 'drone') continue;
        profile.upg[id] = Math.round(clamp(parseInt(up[id], 10) || 0, 0, UPGRADES[i].max));
      }
    }
    profile.upg.drone = droneSaved();

    var daily = readJSON(KEYS.daily, null);
    if (daily && typeof daily === 'object') {
      profile.daily = Math.max(0, parseInt(daily.s, 10) || 0);
      profile.dailyDate = typeof daily.d === 'string' ? daily.d : '';
    } else {
      profile.daily = Math.max(0, readNum(KEYS.daily, 0));
    }

    var scores = readJSON(KEYS.scores, []);
    if (Array.isArray(scores)) {
      profile.scores = scores.filter(function (r) {
        return r && isFinite(r.s) && r.s > 0;
      }).slice(0, 5);
    }

    profile.mute = safeGet(KEYS.mute, '0') === '1';
    // Write the migrated save only after every field is loaded, so coins,
    // upgrades, missions and daily scores are never overwritten with zeros.
    if (migrated) saveProfile();
    return profile;
  }

  function saveProfile() {
    safeSet(KEYS.coins, Math.max(0, Math.round(profile.coins)));
    safeSet(KEYS.skins, JSON.stringify({ owned: profile.owned, equipped: profile.equipped }));
    safeSet(KEYS.upgrades, JSON.stringify(profile.upg));
    safeSet(KEYS.daily, JSON.stringify({ d: profile.dailyDate, s: profile.daily }));
    safeSet(KEYS.scores, JSON.stringify(profile.scores.slice(0, 5)));
    safeSet(KEYS.mute, profile.mute ? '1' : '0');
  }

  function getSkin(id) {
    for (var i = 0; i < SKINS.length; i++) if (SKINS[i].id === id) return SKINS[i];
    return SKINS[0];
  }

  /** Old code-drawn ships (cyan..abyss) have no picture and stay hidden. */
  function isHiddenSkin(sk) {
    return !!sk && !sk.showroom && !sk.legendary && !/^v[1-6][abc]$/.test(sk.id);
  }

  function equippedSkin() {
    return getSkin(profile.equipped);
  }

  /* The 18 dock ships need a galaxy. The six showroom ships need a level. */
  function isDockShip(sk) {
    return !!sk && !sk.showroom && /^v[1-6][abc]$/.test(sk.id);
  }

  function skinUnlocked(sk) {
    if (!sk) return false;
    var u = (LDD.levelsGot && LDD.levelsGot().unlocked) || 1;
    if (sk.legendary) return owned(sk.id);
    if (sk.showroom) return u >= (sk.unlockLevel || 1);
    if (!sk.galaxy || sk.galaxy <= 1) return true;
    return LDD.levelGalaxy ? LDD.levelGalaxy(u) >= sk.galaxy : true;
  }

  function firstUnlockedDock() {
    for (var i = 0; i < SKINS.length; i++) {
      if (isDockShip(SKINS[i]) && skinUnlocked(SKINS[i])) return SKINS[i].id;
    }
    return 'v1a';
  }

  /** Never keep a locked ship equipped after progress changes. */
  function ensureSkinUnlocked() {
    var sk = getSkin(profile.equipped);
    if (isDockShip(sk) && !skinUnlocked(sk)) {
      profile.equipped = firstUnlockedDock();
      saveProfile();
      return true;
    }
    return false;
  }

  function owned(id) {
    return !!profile.owned[id];
  }

  function addCoins(n) {
    n = Math.round(n);
    if (!isFinite(n) || n === 0) return 0;
    profile.coins = Math.max(0, profile.coins + n);
    saveProfile();
    return n;
  }

  function buySkin(id) {
    var sk = getSkin(id);
    if (!sk || sk.boss || sk.legendary || isHiddenSkin(sk) || owned(id) || id === 'v1a') return false;
    if (!skinUnlocked(sk)) return false;
    if (profile.coins < sk.price) return false;
    profile.coins -= sk.price;
    profile.owned[id] = true;
    profile.equipped = id;
    saveProfile();
    return true;
  }

  function equipSkin(id) {
    var sk = getSkin(id);
    if (!sk || isHiddenSkin(sk) || !owned(id) || !skinUnlocked(sk)) return false;
    profile.equipped = id;
    saveProfile();
    return true;
  }

  function unlockSkin(id) {
    if (owned(id)) return false;
    profile.owned[id] = true;
    saveProfile();
    return true;
  }

  /* ------------------------------------------------------------- upgrades -- */

  function droneUnlocked() {
    var u = (LDD.levelsGot && LDD.levelsGot().unlocked) || 1;
    return u >= DRONE_UNLOCK_LEVEL;
  }

  function droneSaved() {
    return Math.round(clamp(parseInt(safeGet(KEYS.drone, '0'), 10) || 0, 0, 3));
  }

  /** Drone level 1..3, or 0 while it is still locked. */
  function droneLevel() {
    if (!droneUnlocked()) return 0;
    return Math.max(1, droneSaved());
  }

  function droneStats(level) {
    var lvl = Math.round(clamp(level || droneLevel(), 1, 3));
    var a = DRONE_ART[lvl];
    return { level: lvl, dmg: a.dmg, cd: a.cd, spd: a.spd, range: a.range, size: a.size, tex: a.tex };
  }

  function upgLevel(id) {
    if (id === 'drone') return droneLevel();
    return Math.round(clamp(profile.upg[id] || 0, 0, upgMax(id) || 3));
  }



  function upgMax(id) {
    for (var i = 0; i < UPGRADES.length; i++) if (UPGRADES[i].id === id) return UPGRADES[i].max;
    return 0;
  }

  function upgPrice(id) {
    var u = null;
    for (var i = 0; i < UPGRADES.length; i++) if (UPGRADES[i].id === id) u = UPGRADES[i];
    if (!u) return 0;
    var lvl = upgLevel(id);
    if (id === 'drone') {
      if (!droneUnlocked() || lvl >= u.max) return 0;
      return u.prices[lvl - 1] || 0;
    }
    return lvl >= u.max ? 0 : Math.round(u.base * Math.pow(u.step, lvl));
  }

  /** One dock line at its next level, or 0 when it is full. */
  function dockPrice(id) {
    return upgPrice(id);
  }

  function buyUpgrade(id) {
    var lvl = upgLevel(id);
    var price = upgPrice(id);
    if (!price || profile.coins < price) return false;
    profile.coins -= price;
    if (id === 'drone') {
      profile.upg.drone = lvl + 1;
      safeSet(KEYS.drone, lvl + 1);
    } else {
      profile.upg[id] = lvl + 1;
    }
    saveProfile();
    return true;
  }

  /** Real gameplay bonus of the equipped ship: { hull: +points, fire: 0..1, shots: 1..3 } */
  function skinBonus() {
    var sk = getSkin(profile.equipped);
    return { hull: sk.hull || 0, fire: sk.fire || 0, shots: sk.shots || 1 };
  }

  function shotCount() {
    var sk = getSkin(profile.equipped);
    return Math.max(1, Math.min(3, sk.shots || 1));
  }

  function shieldMax() {
    return 100 + upgLevel('shield') * 10 + skinBonus().hull;
  }

  function fireCooldown() {
    return LDD.FIRE_CD * Math.pow(0.94, upgLevel('fire')) *
      (1 - skinBonus().fire);
  }

  function speedMul() {
    return 1 + 0.025 * upgLevel('speed');
  }

  /** Total of the three dock lines at 20% off. 0 when all are full. */
  function dockAllPrice() {
    var sum = 0;
    for (var i = 0; i < LDD.DOCK_UPGRADES.length; i++) sum += upgPrice(LDD.DOCK_UPGRADES[i]);
    return sum > 0 ? Math.round(sum * 0.8) : 0;
  }

  function buyDockAll() {
    var total = dockAllPrice();
    if (!total || profile.coins < total) return false;
    profile.coins -= total;
    for (var i = 0; i < LDD.DOCK_UPGRADES.length; i++) {
      var id = LDD.DOCK_UPGRADES[i];
      var lvl = upgLevel(id);
      if (lvl < upgMax(id)) profile.upg[id] = lvl + 1;
    }
    saveProfile();
    return true;
  }

  function magnetRadius() {
    return upgLevel('magnet') * 60;
  }

  /* -------------------------------------------------------------- scores -- */

  function recordScore(score, mode) {
    if (!(score > 0)) return;
    profile.scores.push({
      s: Math.round(score),
      d: dayKey(),
      m: mode === 'daily' ? 'DAILY' : 'NORMAL'
    });
    profile.scores.sort(function (a, b) { return b.s - a.s; });
    if (profile.scores.length > 5) profile.scores.length = 5;
    saveProfile();
  }

  function recordDaily(score) {
    var today = dayKey();
    if (profile.dailyDate !== today) {
      profile.dailyDate = today;
      profile.daily = 0;
    }
    if (score > profile.daily) {
      profile.daily = Math.round(score);
      profile.dailyDate = today;
      saveProfile();
      return true;
    }
    saveProfile();
    return false;
  }

  function pad6(n) {
    var s = String(n);
    while (s.length < 6) s = ' ' + s;
    return s;
  }

  function leaderText() {
    if (!profile.scores.length) return 'NO SCORES YET';
    var out = [];
    for (var i = 0; i < profile.scores.length; i++) {
      var r = profile.scores[i];
      out.push(
        (i + 1) + '.  ' + pad6(r.s) +
        '   ' + (r.m === 'DAILY' ? 'DLY' : 'NRM') +
        '  ' + String(r.d || '').slice(5)
      );
    }
    return out.join('\n');
  }

  function dayKey() {
    var d = new Date();
    var m = d.getUTCMonth() + 1;
    var day = d.getUTCDate();
    return d.getUTCFullYear() + '-' +
      (m < 10 ? '0' : '') + m + '-' +
      (day < 10 ? '0' : '') + day;
  }

  function dayNumber() {
    return Math.floor(Date.now() / 86400000);
  }

  function mulberry32(a) {
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function seedRng(seed) {
    return mulberry32(seed | 0);
  }

  function fmt(n) {
    var s = String(Math.round(n));
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  /** One active mission, scaled to the player's best so it stays reachable. */
  function makeMission(best, lastType) {
    var b = Math.max(0, best || 0);
    var defs = [
      { type: 'orbs', n: Math.round(clamp(12 + b / 500, 12, 30)), coins: 40, text: 'COLLECT {n} ORBS' },
      { type: 'kills', n: Math.round(clamp(8 + b / 700, 8, 22)), coins: 45, text: 'DESTROY {n} FOES' },
      { type: 'score', n: Math.min(9000, Math.max(400, Math.round(b * 0.45 + 300))), coins: 60, text: 'REACH {n}' },
      { type: 'near', n: Math.round(clamp(2 + b / 1500, 2, 6)), coins: 50, text: '{n} CLOSE CALLS' },
      { type: 'dash', n: Math.round(clamp(7 + b / 900, 7, 16)), coins: 35, text: 'DASH {n} TIMES' },
      { type: 'wave', n: Math.round(clamp(2 + b / 3000, 2, 4)), coins: 55, text: 'SURVIVE WAVE {n}' }
    ];

    var pool = defs.filter(function (d) { return d.type !== lastType; });
    var d = pool[Math.floor(Math.random() * pool.length)];
    if (!d) d = defs[0];

    return {
      type: d.type,
      target: d.n,
      prog: 0,
      coins: d.coins,
      text: d.text.replace('{n}', d.type === 'score' ? fmt(d.n) : String(d.n))
    };
  }

  /* ---------------------------------------------------- scene-level RNG ---- */

  GameScene.prototype.rand = function () {
    return this.rng ? this.rng() : Math.random();
  };

  GameScene.prototype.randBetween = function (a, b) {
    return a + (b - a) * this.rand();
  };

  GameScene.prototype.randPick = function (arr) {
    var i = Math.floor(this.rand() * arr.length);
    return arr[Math.min(arr.length - 1, Math.max(0, i))];
  };

  LDD.KEYS = KEYS;
  LDD.SKINS = SKINS;
  LDD.UPGRADES = UPGRADES;
  LDD.profile = profile;
  LDD.loadProfile = loadProfile;
  LDD.saveProfile = saveProfile;
  LDD.getSkin = getSkin;
  LDD.isHiddenSkin = isHiddenSkin;
  LDD.equippedSkin = equippedSkin;
  LDD.skinOwned = owned;
  LDD.skinUnlocked = skinUnlocked;
  LDD.isDockShip = isDockShip;
  LDD.firstUnlockedDock = firstUnlockedDock;
  LDD.ensureSkinUnlocked = ensureSkinUnlocked;
  LDD.addCoins = addCoins;
  LDD.buySkin = buySkin;
  LDD.equipSkin = equipSkin;
  LDD.unlockSkin = unlockSkin;
  LDD.upgLevel = upgLevel;
  LDD.upgMax = upgMax;
  LDD.upgPrice = upgPrice;
  LDD.dockPrice = dockPrice;
  LDD.dockAllPrice = dockAllPrice;
  LDD.buyDockAll = buyDockAll;
  LDD.speedMul = speedMul;
  LDD.buyUpgrade = buyUpgrade;
  LDD.droneUnlocked = droneUnlocked;
  LDD.droneLevel = droneLevel;
  LDD.droneStats = droneStats;
  LDD.skinBonus = skinBonus;
  LDD.shotCount = shotCount;
  LDD.shieldMax = shieldMax;
  LDD.fireCooldown = fireCooldown;
  LDD.magnetRadius = magnetRadius;
  LDD.recordScore = recordScore;
  LDD.recordDaily = recordDaily;
  LDD.leaderText = leaderText;
  LDD.dayKey = dayKey;
  LDD.dayNumber = dayNumber;
  LDD.seedRng = seedRng;
  LDD.makeMission = makeMission;
  LDD.fmt = fmt;
})(window.LDD);
