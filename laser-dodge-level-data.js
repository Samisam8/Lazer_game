/* ============================================================================
 *  LASER DODGE & DASH — campaign table and progress save
 *  Twenty-four levels. Each one lists its timer, kill target, lives, laser
 *  settings, enemy mix and twist. Progress stays in laserdash.levels.v1: the
 *  first sixteen levels are unchanged, so old stars and unlocks carry over.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var KEY = 'laserdash.levels.v1';

  /* time: seconds · kills: target · lives: allowed hits
     warn: laser warning ms · interval: seconds between patterns
     maxBeams: hazards allowed · patterns: lane, sweep, wall, twin, follow
     mix: enemy weights (scout, dodger, gunship, drone, lasher, brute)
     spawnEvery: seconds · maxFoes · fireCd: gunship reload · speed: scale */
  var LEVELS = [
    { n: 1, name: 'FIRST FLIGHT', time: 45, kills: 6, lives: 3, twist: 'LEARN THE ROAD',
      warn: 1250, interval: 3.0, maxBeams: 1, patterns: ['lane'],
      mix: { scout: 1 }, spawnEvery: 1.6, maxFoes: 3, fireCd: 2.4, speed: 0.9 },
    { n: 2, name: 'FIRST BLOOD', time: 50, kills: 8, lives: 3, twist: 'ONE GUNSHIP',
      warn: 1150, interval: 2.7, maxBeams: 2, patterns: ['lane'],
      mix: { scout: 3, gunship: 1 }, spawnEvery: 1.5, maxFoes: 4, fireCd: 2.2, speed: 1.0 },
    { n: 3, name: 'NEEDLE', time: 48, kills: 8, lives: 3, twist: 'NARROW SWEEPS',
      warn: 1150, interval: 2.4, maxBeams: 2, patterns: ['lane', 'sweep'],
      mix: { scout: 2, dodger: 1 }, spawnEvery: 1.5, maxFoes: 4, fireCd: 2.1, speed: 1.0 },
    { n: 4, name: 'QUICK STRIKE', time: 30, kills: 6, lives: 3, twist: 'SHORT TIMER',
      warn: 1000, interval: 2.2, maxBeams: 2, patterns: ['lane'],
      mix: { scout: 1, dodger: 1 }, spawnEvery: 1.2, maxFoes: 4, fireCd: 2.0, speed: 1.05 },
    { n: 5, name: 'WEAVERS', time: 50, kills: 9, lives: 3, twist: 'SNAKE SCOUTS',
      warn: 1100, interval: 2.2, maxBeams: 2, patterns: ['lane', 'sweep'],
      mix: { scout: 2, dodger: 2 }, spawnEvery: 1.4, maxFoes: 5, fireCd: 1.95, speed: 1.0 },
    { n: 6, name: 'BARE HULL', time: 52, kills: 10, lives: 3, twist: 'NO POWER-UPS',
      warn: 1100, interval: 2.1, maxBeams: 2, patterns: ['lane', 'sweep'],
      mix: { scout: 2, dodger: 1, gunship: 1 }, spawnEvery: 1.4, maxFoes: 5, fireCd: 1.9,
      speed: 1.05, powers: false },
    { n: 7, name: 'CROSSFIRE', time: 55, kills: 10, lives: 3, twist: 'WALLS WITH A GAP',
      warn: 1000, interval: 2.0, maxBeams: 2, patterns: ['wall'],
      mix: { scout: 2, dodger: 1, gunship: 1 }, spawnEvery: 1.4, maxFoes: 5, fireCd: 1.85, speed: 1.05 },
    { n: 8, name: 'GUNLINE', time: 60, kills: 9, lives: 3, twist: 'GUNSHIPS ONLY',
      warn: 1050, interval: 2.2, maxBeams: 2, patterns: ['lane'],
      mix: { gunship: 1 }, spawnEvery: 1.9, maxFoes: 4, fireCd: 1.7, speed: 1.0 },
    { n: 9, name: 'TWIN BEAMS', time: 55, kills: 11, lives: 3, twist: 'TWO LANES LIT',
      warn: 980, interval: 1.9, maxBeams: 3, patterns: ['twin', 'sweep'],
      mix: { scout: 2, dodger: 2, gunship: 1 }, spawnEvery: 1.3, maxFoes: 5, fireCd: 1.8, speed: 1.1 },
    { n: 10, name: 'DREADNOUGHT', time: 70, kills: 20, lives: 3, twist: 'BOSS: 140 HP',
      warn: 1000, interval: 2.0, maxBeams: 2, patterns: ['lane', 'sweep'],
      mix: { scout: 2, dodger: 1 }, spawnEvery: 1.6, maxFoes: 4, fireCd: 1.8, speed: 1.05,
      boss: 140, bossKills: 12, bossShot: 1.5, bossFan: 3 },
    { n: 11, name: 'ONE LIFE', time: 48, kills: 10, lives: 1, twist: 'ONE HIT ONLY',
      warn: 1000, interval: 2.0, maxBeams: 2, patterns: ['lane', 'sweep'],
      mix: { scout: 2, dodger: 2 }, spawnEvery: 1.3, maxFoes: 5, fireCd: 1.8, speed: 1.1 },
    { n: 12, name: 'BLITZ', time: 35, kills: 14, lives: 3, twist: 'FAST SPAWNS',
      warn: 950, interval: 1.8, maxBeams: 2, patterns: ['lane'],
      mix: { scout: 3, dodger: 1 }, spawnEvery: 0.85, maxFoes: 6, fireCd: 1.7, speed: 1.1 },
    { n: 13, name: 'NO CRUTCHES', time: 50, kills: 12, lives: 3, twist: 'NO DROPS, NO MAGNET',
      warn: 950, interval: 1.7, maxBeams: 3, patterns: ['lane', 'sweep', 'wall'],
      mix: { scout: 2, dodger: 2, gunship: 1 }, spawnEvery: 1.2, maxFoes: 6,
      fireCd: 1.6, speed: 1.15, powers: false, noMagnet: true },
    { n: 14, name: 'SEEKER', time: 55, kills: 12, lives: 3, twist: 'BEAMS FOLLOW YOU',
      warn: 950, interval: 1.8, maxBeams: 2, patterns: ['follow', 'lane'],
      mix: { scout: 2, dodger: 2, gunship: 1 }, spawnEvery: 1.2, maxFoes: 6, fireCd: 1.6, speed: 1.15 },
    { n: 15, name: 'GAUNTLET', time: 62, kills: 16, lives: 3, twist: 'EVERY MACHINE',
      warn: 900, interval: 1.5, maxBeams: 3, patterns: ['lane', 'sweep', 'wall', 'twin'],
      mix: { scout: 2, dodger: 2, gunship: 2 }, spawnEvery: 1.0, maxFoes: 7, fireCd: 1.35, speed: 1.2 },
    { n: 16, name: 'LAST LIGHT', time: 80, kills: 26, lives: 3, twist: 'BOSS: 240 HP',
      warn: 850, interval: 1.4, maxBeams: 3, patterns: ['lane', 'sweep', 'wall', 'twin', 'follow'],
      mix: { scout: 2, dodger: 2, gunship: 2 }, spawnEvery: 1.0, maxFoes: 7, fireCd: 1.3, speed: 1.2,
      boss: 240, bossKills: 16, bossShot: 1.15, bossFan: 5 },

    { n: 17, name: 'SWARM', time: 55, kills: 14, lives: 3, twist: 'MANY AT ONCE',
      warn: 950, interval: 1.8, maxBeams: 2, patterns: ['lane', 'sweep'],
      mix: { scout: 3, dodger: 2, gunship: 1 }, spawnEvery: 1.05, maxFoes: 6, fireCd: 1.7, speed: 1.1 },
    { n: 18, name: 'HIVE', time: 60, kills: 16, lives: 3, twist: 'ALIENS JOIN',
      warn: 930, interval: 1.7, maxBeams: 3, patterns: ['lane', 'sweep', 'wall'],
      mix: { dodger: 2, gunship: 1, drone: 1, lasher: 1 }, spawnEvery: 1.2, maxFoes: 6, fireCd: 1.6, speed: 1.15 },
    { n: 19, name: 'LASHERS', time: 58, kills: 15, lives: 3, twist: 'CHARGED BEAMS',
      warn: 900, interval: 1.6, maxBeams: 3, patterns: ['lane', 'sweep'],
      mix: { scout: 2, lasher: 2 }, spawnEvery: 1.2, maxFoes: 6, fireCd: 1.6, speed: 1.15 },
    { n: 20, name: 'BULWARK', time: 65, kills: 16, lives: 3, twist: 'ARMOURED BRUTES',
      warn: 880, interval: 1.6, maxBeams: 3, patterns: ['lane', 'sweep', 'twin'],
      mix: { dodger: 1, drone: 1, brute: 1 }, spawnEvery: 1.5, maxFoes: 5, fireCd: 1.5, speed: 1.15 },
    { n: 21, name: 'TENTACLES', time: 62, kills: 18, lives: 3, twist: 'DRONES + BRUTES',
      warn: 860, interval: 1.5, maxBeams: 3, patterns: ['lane', 'sweep', 'wall', 'twin'],
      mix: { drone: 2, lasher: 1, brute: 1 }, spawnEvery: 1.3, maxFoes: 6, fireCd: 1.45, speed: 1.2 },
    { n: 22, name: 'PURE BREED', time: 60, kills: 20, lives: 3, twist: 'ALIENS ONLY',
      warn: 850, interval: 1.45, maxBeams: 3, patterns: ['lane', 'sweep', 'wall', 'twin', 'follow'],
      mix: { drone: 3, lasher: 2, brute: 1 }, spawnEvery: 1.15, maxFoes: 7, fireCd: 1.4, speed: 1.2 },
    { n: 23, name: 'THE HUNT', time: 65, kills: 22, lives: 2, twist: 'TWO LIVES, ALL ALIENS',
      warn: 840, interval: 1.4, maxBeams: 3, patterns: ['lane', 'sweep', 'wall', 'twin'],
      mix: { drone: 2, lasher: 2, brute: 1 }, spawnEvery: 1.05, maxFoes: 7, fireCd: 1.35, speed: 1.25,
      boss: 150, bossKills: 10, bossShot: 1.4, bossFan: 4 },
    { n: 24, name: "QUEEN'S GATE", time: 85, kills: 28, lives: 3, twist: 'FINAL BOSS: 300 HP',
      warn: 820, interval: 1.3, maxBeams: 3, patterns: ['lane', 'sweep', 'wall', 'twin', 'follow'],
      mix: { drone: 2, lasher: 2, brute: 2 }, spawnEvery: 1.1, maxFoes: 7, fireCd: 1.3, speed: 1.25,
      boss: 300, bossKills: 18, bossShot: 1.1, bossFan: 5, final: true, bossAliens: true }
  ];

  var save = { unlocked: 1, stars: {}, best: {} };

  function load() {
    save = { unlocked: 1, stars: {}, best: {} };
    var raw = LDD.readJSON(KEY, null);
    if (!raw || typeof raw !== 'object') return save;

    var u = parseInt(raw.unlocked, 10);
    if (isFinite(u)) save.unlocked = LDD.clamp(u, 1, LEVELS.length);

    if (raw.stars && typeof raw.stars === 'object') {
      for (var k in raw.stars) {
        if (!Object.prototype.hasOwnProperty.call(raw.stars, k)) continue;
        var n = parseInt(k, 10);
        if (n >= 1 && n <= LEVELS.length) {
          save.stars[n] = LDD.clamp(parseInt(raw.stars[k], 10) || 0, 0, 3);
        }
      }
    }

    if (raw.best && typeof raw.best === 'object') {
      for (var b in raw.best) {
        if (!Object.prototype.hasOwnProperty.call(raw.best, b)) continue;
        var bn = parseInt(b, 10);
        var v = raw.best[b];
        if (bn >= 1 && bn <= LEVELS.length && v && isFinite(v.s)) {
          save.best[bn] = {
            s: Math.max(0, Math.round(v.s)),
            t: Math.max(0, Number(v.t) || 0)
          };
        }
      }
    }
    return save;
  }

  function write() {
    LDD.safeSet(KEY, JSON.stringify(save));
  }

  function isOpen(n) {
    return n >= 1 && n <= save.unlocked;
  }

  function starsOf(n) {
    return save.stars[n] || 0;
  }

  function totalStars() {
    var t = 0;
    for (var i = 1; i <= LEVELS.length; i++) t += starsOf(i);
    return t;
  }

  function bestOf(n) {
    return save.best[n] || null;
  }

  function record(n, st, score, timeLeft) {
    var first = !save.stars[n];
    if (st > starsOf(n)) save.stars[n] = st;
    var b = save.best[n];
    if (!b) {
      save.best[n] = { s: Math.max(0, Math.round(score)), t: Math.max(0, timeLeft) };
    } else {
      if (score > b.s) b.s = Math.round(score);
      if (timeLeft > b.t) b.t = timeLeft;
    }
    if (n < LEVELS.length && n + 1 > save.unlocked) save.unlocked = n + 1;
    write();
    return first;
  }

  function objective(d) {
    return 'KILL ' + d.kills + ' \u00B7 ' + d.time + 's \u00B7 ' +
      d.lives + (d.lives === 1 ? ' LIFE' : ' LIVES');
  }

  function goalWords(d) {
    return 'Kill ' + d.kills + ' foes in ' + d.time + 's. You get ' +
      d.lives + (d.lives === 1 ? ' life.' : ' lives.');
  }

  function def(n) {
    return LEVELS[n - 1] || null;
  }

  LDD.LEVELS = LEVELS;
  LDD.LEVEL_KEY = KEY;
  LDD.loadLevels = load;
  LDD.levelsGot = function () { return save; };
  LDD.levelOpen = isOpen;
  LDD.levelStars = starsOf;
  LDD.levelTotalStars = totalStars;
  LDD.levelBest = bestOf;
  LDD.recordLevel = record;
  LDD.levelDef = def;
  LDD.levelObjective = objective;
  LDD.levelGoalWords = goalWords;
})(window.LDD);
