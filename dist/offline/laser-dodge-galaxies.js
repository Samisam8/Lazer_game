/* ============================================================================
 *  LASER DODGE & DASH — ten galaxies, 110 levels
 *  Galaxy 1 keeps levels 1-24 exactly as they were (old saves stay valid).
 *  Levels 25-110 are generated here with a smooth difficulty curve and a boss
 *  on the last level of every galaxy. One save key: laserdash.galaxy.v1.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var GKEY = 'laserdash.galaxy.v1';

  var GALAXIES = [
    { n: 1, name: 'ORION GATE', line: 'Where every pilot starts.', tip: 'Drag anywhere. The ship follows your thumb.' },
    { n: 2, name: 'CYGNUS VEIL', line: 'A dust cloud full of guns.', tip: 'Sweep beams come in pairs. Stay between them.' },
    { n: 3, name: 'ANDROMEDA RIFT', line: 'The old galaxy is torn open.', tip: 'Wall patterns always leave one gap. Find it early.' },
    { n: 4, name: 'SIRIUS BURN', line: 'Blue sun, hot lanes.', tip: 'Dash cancels damage. Save it for the wall.' },
    { n: 5, name: 'VEGA DRIFT', line: 'Aliens ride the current.', tip: 'Drones dive. Shoot them before they reach you.' },
    { n: 6, name: 'LYRA HALO', line: 'A ring of dead ships.', tip: 'Graze lasers to charge the screen clear.' },
    { n: 7, name: 'TAURUS MAW', line: 'The maw eats fleets.', tip: 'Brutes take many hits. Keep moving sideways.' },
    { n: 8, name: 'DRACO COIL', line: 'The coil tightens.', tip: 'Follow beams chase you. Turn late, not early.' },
    { n: 9, name: 'PHOENIX CORE', line: 'Born again in fire.', tip: 'Boss fans spread wide. Cut through the middle.' },
    { n: 10, name: "QUEEN'S ABYSS", line: 'The last light dies here.', tip: 'Everything you learned, at once. Good luck.' }
  ];

  var PRE = ['IRON', 'VOID', 'EMBER', 'PALE', 'BLACK', 'STORM', 'GLASS', 'NOVA', 'HOLLOW', 'ASH'];
  var SUF = ['RUN', 'WAKE', 'EDGE', 'LANCE', 'GATE', 'VEIL', 'FALL', 'BURN', 'RIFT', 'CORE'];

  /* ------------------------------------------------------------ geometry --- */

  function defOf(g) {
    return GALAXIES[g - 1] || GALAXIES[0];
  }

  function rangeOf(g) {
    var from = 1;
    for (var i = 0; i < g - 1; i++) from += i === 0 ? 20 : 10;
    var count = g === 1 ? 20 : 10;
    return { from: from, to: from + count - 1, count: count };
  }

  LDD.GALAXIES = GALAXIES;
  LDD.galaxyDef = defOf;
  LDD.galaxyRange = rangeOf;

  LDD.levelGalaxy = function (n) {
    if (n <= 20) return 1;
    return Math.min(10, 2 + Math.floor((n - 21) / 10));
  };

  LDD.currentGalaxy = function () {
    var u = LDD.levelsGot().unlocked || 1;
    return LDD.levelGalaxy(u);
  };

  LDD.galaxyCleared = function (g) {
    var r = rangeOf(g);
    for (var n = r.from; n <= r.to; n++) {
      if (LDD.levelStars(n) <= 0) return false;
    }
    return true;
  };

  LDD.galaxyUnlocked = function (g) {
    if (g <= 1) return true;
    if (g > GALAXIES.length) return false;
    return LDD.galaxyCleared(g - 1);
  };

  LDD.galaxyStars = function (g) {
    var r = rangeOf(g);
    var t = 0;
    for (var n = r.from; n <= r.to; n++) t += LDD.levelStars(n);
    return t;
  };

  /* --------------------------------------------------------------- saves --- */

  LDD.galaxySave = function () {
    var o = LDD.readJSON(GKEY, null);
    if (!o || typeof o !== 'object') o = {};
    return { intro: o.intro && typeof o.intro === 'object' ? o.intro : {},
      gate: o.gate && typeof o.gate === 'object' ? o.gate : {},
      seen: o.seen && typeof o.seen === 'object' ? o.seen : {} };
  };

  LDD.saveGalaxy = function (o) {
    LDD.safeSet(GKEY, JSON.stringify(o));
  };

  /* ------------------------------------------------------------ level gen --- */

  function scale(n) {
    return Math.max(0, Math.min(1, (n - 25) / 85));
  }

  function nameFor(g, i, boss) {
    var d = defOf(g);
    if (boss) return d.name + ' BOSS';
    var a = (g * 3 + i) % PRE.length;
    var b = (g * 5 + i * 2) % SUF.length;
    return PRE[a] + ' ' + SUF[b];
  }

  function patternsFor(u) {
    var p = ['lane', 'sweep'];
    if (u > 0.06) p.push('wall');
    if (u > 0.22) p.push('twin');
    if (u > 0.40) p.push('follow');
    return p;
  }

  function mixFor(n, g, u) {
    var m = {};
    m.viper = Math.max(1, 3 - Math.round(u * 2));
    m.stinger = 1 + Math.round(u * 1.5);
    m.hornet = u > 0.12 ? 1 + Math.round(u * 2) : 0;
    if (u > 0.18) m.mantis = 1 + Math.round(u * 1.5);
    if (u > 0.28) m.phantom = 1 + Math.round(u * 1.2);
    if (u > 0.34) m.swarmer = 1 + Math.round(u * 1.0);
    if (u > 0.42) m.cruiser = 1 + Math.round((u - 0.42) * 2);
    if (u > 0.50) m.aegis = 1 + Math.round((u - 0.50) * 2);
    if (u > 0.58) m.arachnid = 1 + Math.round((u - 0.58) * 2);
    if (u > 0.66) m.golem = 1 + Math.round((u - 0.66) * 2);
    if (u > 0.72) m.voidray = 1 + Math.round((u - 0.72) * 2);
    if (u > 0.78) m.eye = 1;
    if (u > 0.84) m.slime = 1;
    if (u > 0.90) m.scarab = 1;
    if (u > 0.94) m.hydra = 1;
    if (g >= 9) m.wraith = 1 + Math.floor((g - 8) * 0.5);
    if (g >= 10) m.leech = 1 + Math.floor((g - 9) * 0.5);
    for (var k in m) if (m[k] <= 0) delete m[k];
    if (Object.keys(m).length === 0) m.viper = 1;
    return m;
  }

  function bossHp(g) {
    return Math.round((330 + 1170 * ((g - 2) / 8)) / 10) * 10;
  }

  function twistFor(n, g, u, boss) {
    if (boss) return 'GALAXY BOSS: ' + bossHp(g) + ' HP';
    var list = [
      'FAST SPAWNS', 'NARROW LANES', 'ARMOURED WAVE', 'NO DROPS',
      'TWIN BEAMS', 'SEEKER BEAMS', 'ALIEN SWARM', 'TIGHT TIMER'
    ];
    return list[(n + g) % list.length];
  }

  function makeLevel(n) {
    var g = LDD.levelGalaxy(n);
    var r = rangeOf(g);
    var u = scale(n);
    var boss = n === r.to;
    var d = {
      n: n,
      name: nameFor(g, n - r.from, boss),
      time: Math.round(44 + 6 * u + (boss ? 38 : 0)),
      kills: Math.round(13 + 24 * u + (boss ? 2 : 0)),
      lives: u > 0.50 ? 2 : 3,
      twist: '',
      warn: Math.max(620, Math.round(1000 - 420 * u)),
      interval: Math.max(0.55, 1.68 - 1.0 * u),
      maxBeams: u > 0.15 ? 3 : 2,
      patterns: patternsFor(u),
      mix: mixFor(n, g, u),
      spawnEvery: Math.max(0.42, 1.28 - 0.68 * u),
      maxFoes: Math.min(10, 5 + Math.floor(u * 5)),
      fireCd: Math.max(0.42, 1.8 - 1.35 * u),
      speed: 1.05 + 0.5 * u,
      galaxy: g
    };
    if (boss) {
      d.boss = bossHp(g);
      d.bossKills = 12 + Math.floor(g * 0.6);
      d.bossShot = Math.max(0.8, 1.35 - g * 0.045);
      d.bossFan = 3 + Math.floor(g / 4);
      if (g >= 5) d.bossAliens = true;
      if (g === 10) d.final = true;
      // the boss brings its own shots and sweeps, so the regular wave is
      // lighter on boss levels (also keeps the screen readable)
      d.spawnEvery *= 1.6;
      d.maxFoes = Math.max(4, d.maxFoes - 3);
      d.interval *= 1.5;
      d.maxBeams = Math.min(d.maxBeams, 2);
      d.lives += 1;
    }
    if (n === 25) { d.lives = 3; d.time = 48; d.kills = 14; }
    d.twist = twistFor(n, g, u, boss);
    return d;
  }

  function extend() {
    if (LDD.LEVELS.length >= 110) return;
    for (var n = LDD.LEVELS.length + 1; n <= 110; n++) {
      LDD.LEVELS.push(makeLevel(n));
    }
    for (var i = 0; i < LDD.LEVELS.length; i++) {
      LDD.LEVELS[i].galaxy = LDD.levelGalaxy(i + 1);
    }
    // Level 20 closes galaxy 1, so it gets a boss without touching its goals.
    var d20 = LDD.LEVELS[19];
    if (d20 && !d20.boss) {
      d20.boss = 220;
      d20.bossKills = 10;
      d20.bossShot = 1.4;
      d20.bossFan = 3;
      d20.twist = 'GALAXY BOSS: 220 HP';
    }
    LDD.loadLevels();
  }

  extend();

  /* ------------------------------------------------------------- the gate --- */

  var SKIN_AT = ['', 'comet', 'lance', 'ghost', 'aegis', 'vector', 'raven', 'titan', 'zenith', 'abyss'];

  LDD.gateShip = function (g) {
    return SKIN_AT[g - 1] || '';
  };

  LDD.gateInfo = function (g) {
    var s = LDD.galaxySave();
    var rec = s.gate[g] || {};
    var id = SKIN_AT[g - 1] || '';
    var sk = id ? LDD.getSkin(id) : null;
    return {
      galaxy: g,
      name: defOf(g).name,
      ad: !!rec.ad,
      done: !!rec.done,
      ship: sk,
      owned: !!(sk && LDD.skinOwned(sk.id)),
      price: sk ? sk.price : 0,
      seen: !!s.seen[g]
    };
  };

  LDD.markGate = function (g, patch) {
    var s = LDD.galaxySave();
    s.gate[g] = s.gate[g] || {};
    for (var k in patch) if (Object.prototype.hasOwnProperty.call(patch, k)) s.gate[g][k] = patch[k];
    LDD.saveGalaxy(s);
  };

  LDD.markGateSeen = function (g) {
    var s = LDD.galaxySave();
    s.seen[g] = 1;
    LDD.saveGalaxy(s);
  };

  LDD.markIntro = function (g) {
    var s = LDD.galaxySave();
    s.intro[g] = 1;
    LDD.saveGalaxy(s);
  };

  LDD.introPending = function (g) {
    var s = LDD.galaxySave();
    return !!g && !s.intro[g] && LDD.galaxyUnlocked(g);
  };

  /* ------------------------------------------------------------- themes --- */
  // Visual identity per galaxy (code-drawn, no images). Used by the galaxy map.
  var THEMES = [
    { g: 1, name: 'ORION GATE', accent: 0x2ff3ff, ink: 0x0a2a3a, soft: 0xbdfbff, detail: 'stars' },
    { g: 2, name: 'CYGNUS VEIL', accent: 0xff5a3c, ink: 0x2a0a08, soft: 0xffb09a, detail: 'lava' },
    { g: 3, name: 'ANDROMEDA RIFT', accent: 0x3cff9a, ink: 0x0a2a18, soft: 0xbfffe0, detail: 'organic' },
    { g: 4, name: 'SIRIUS BURN', accent: 0xffd257, ink: 0x2a2008, soft: 0xfff0b0, detail: 'sun' },
    { g: 5, name: 'VEGA DRIFT', accent: 0xb47bff, ink: 0x1a0a2a, soft: 0xe0c8ff, detail: 'vortex' },
    { g: 6, name: 'LYRA HALO', accent: 0x9fd8ff, ink: 0x0a1a2a, soft: 0xd8f0ff, detail: 'crystal' },
    { g: 7, name: 'TAURUS MAW', accent: 0xff2a7a, ink: 0x2a0a1a, soft: 0xffa0c8, detail: 'pulsar' },
    { g: 8, name: 'DRACO COIL', accent: 0xff9a3c, ink: 0x0a0a08, soft: 0xffc090, detail: 'hole' },
    { g: 9, name: 'PHOENIX CORE', accent: 0x4ade80, ink: 0x0a1a0a, soft: 0xb0ffc0, detail: 'ruins' },
    { g: 10, name: "QUEEN'S ABYSS", accent: 0xff2d55, ink: 0x1a0408, soft: 0xff9ab0, detail: 'eclipse' }
  ];

  LDD.galaxyTheme = function (g) {
    g = Math.max(1, Math.min(10, g || 1));
    return THEMES[g - 1];
  };
})(window.LDD);