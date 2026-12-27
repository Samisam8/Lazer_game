/* ============================================================================
 *  LASER DODGE & DASH — galaxy-scoped lazy art (Mission 7)
 *
 *  Boot loads only the menu pictures, the equipped ship and the small atlas.
 *  After the PLAY screen is visible it loads the galaxy the player is in plus
 *  the next one (enemies, boss, galaxy picture). The other galaxies wait until
 *  the player opens their map, unlocks them or starts one of their levels.
 *  Endless / daily / weekly / boss rush can use any enemy or boss, so those
 *  modes load every galaxy once.
 *
 *  Ship, showroom and legendary ship pictures load when the fleet / shipyard
 *  screen is opened. Towers and the store images are not loaded at boot.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var GameScene = LDD.GameScene;
  if (!GameScene || !LDD.SPRITE_FILES) return;

  var PAGES = 10;
  var NEED = {};
  var NEED_READY = false;

  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  function enemyFile(type) {
    var t = LDD.SPRITE_FILES.enemy || {};
    return t[type] || '';
  }

  function bossArt(key) {
    var t = LDD.SPRITE_FILES.boss || {};
    if (!key || key === 'dread' || !t[key]) {
      return { dread: true, file: LDD.DREAD_KEYS.file };
    }
    return { dread: false, file: t[key] };
  }

  function bossKeyFor(n) {
    if (GameScene.prototype.bossKeyForLevel) return GameScene.prototype.bossKeyForLevel(n);
    return 'dread';
  }

  function buildNeeds() {
    if (NEED_READY) return;
    NEED_READY = true;
    var g;
    for (g = 1; g <= PAGES; g++) NEED[g] = { enemies: {}, bosses: {}, bg: 'bgGalaxy' + g, files: [] };
    for (var i = 0; i < LDD.LEVELS.length; i++) {
      var d = LDD.LEVELS[i];
      if (!d || !d.n) continue;
      g = LDD.levelGalaxy ? LDD.levelGalaxy(d.n) : 1;
      var E = NEED[g].enemies;
      // the guardian alien can join any campaign level from level 5
      E.guardian = 1;
      var k, f;
      if (d.mix) {
        for (k in d.mix) {
          if (!has(d.mix, k)) continue;
          f = enemyFile(k);
          if (f) E[f] = 1;
        }
      }
      if (d.boss) {
        var bk = bossKeyFor(d.n);
        var ba = bossArt(bk);
        NEED[g].bosses[ba.file] = { dread: ba.dread, file: ba.file };
        // aliens the boss can call in (campaign updateBoss)
        if (d.bossAliens) {
          ['drone', 'lasher', 'viper'].forEach(function (a) { var ff = enemyFile(a); if (ff) E[ff] = 1; });
        }
        if (bk === 'bio' || bk === 'omega') {
          ['swarmer', 'hornet'].forEach(function (a) { var ff = enemyFile(a); if (ff) E[ff] = 1; });
        }
      }
    }
  }

  /** Every texture key + source file galaxy g needs: picture, enemies, boss. */
  function galaxyKeys(g) {
    buildNeeds();
    var n = NEED[g];
    if (!n) return [];
    var out = [];
    out.push({ galaxy: g, key: n.bg, kind: 'image', src: 'assets/bg/galaxy' + g + '.webp', file: 'galaxy' + g });
    var f, b, bd;
    for (f in n.enemies) {
      if (!has(n.enemies, f)) continue;
      out.push({
        galaxy: g, key: LDD.spriteTextureKey('enemy', f), kind: 'sheet', frame: LDD.SPRITE_FRAME.enemy,
        src: 'assets/sprite/' + LDD.SHEET_FOLDERS.enemy + '/' + f + '.webp', file: f
      });
    }
    for (b in n.bosses) {
      if (!has(n.bosses, b)) continue;
      bd = n.bosses[b];
      if (bd.dread) {
        out.push({
          galaxy: g, key: LDD.DREAD_KEYS.tex, kind: 'image',
          src: 'assets/sprite/' + LDD.SHEET_FOLDERS.boss + '/' + bd.file + '.webp', file: bd.file
        });
      } else {
        out.push({
          galaxy: g, key: LDD.spriteTextureKey('boss', bd.file), kind: 'sheet', frame: LDD.SPRITE_FRAME.boss,
          src: 'assets/sprite/' + LDD.SHEET_FOLDERS.boss + '/' + bd.file + '.webp', file: bd.file
        });
      }
    }
    return out;
  }

  /** One ship sheet task for a skin id (ship / showroom / legendary). */
  function shipTask(id) {
    if (!id) return null;
    var kinds = ['ship', 'showroom', 'legendary'];
    for (var i = 0; i < kinds.length; i++) {
      var kind = kinds[i];
      var table = LDD.SPRITE_FILES[kind] || {};
      var file = table[id];
      if (!file) continue;
      return {
        key: LDD.spriteTextureKey(kind, file), kind: 'sheet', frame: LDD.SPRITE_FRAME[kind],
        src: 'assets/sprite/' + LDD.SHEET_FOLDERS[kind] + '/' + file + '.webp', file: file
      };
    }
    return null;
  }

  /** Mission 8: load one ship sheet (+ v1a as the always-ready fallback). */
  function ensureShip(scene, id) {
    if (!scene) return 0;
    var list = [];
    var v1 = shipTask('v1a');
    if (v1) list.push(v1);
    var eq = id;
    if (!eq) {
      try { var sk = LDD.equippedSkin(); eq = sk && sk.id; } catch (e) { eq = ''; }
    }
    var t = shipTask(eq);
    if (t) list.push(t);
    return enqueue(scene, list);
  }

  function shipKeys() {
    var out = [];
    var kinds = ['ship', 'showroom', 'legendary'];
    for (var i = 0; i < kinds.length; i++) {
      var kind = kinds[i];
      var table = LDD.SPRITE_FILES[kind] || {};
      var seen = {};
      for (var id in table) {
        if (!has(table, id)) continue;
        var file = table[id];
        if (seen[file]) continue;
        seen[file] = 1;
        out.push({
          key: LDD.spriteTextureKey(kind, file), kind: 'sheet', frame: LDD.SPRITE_FRAME[kind],
          src: 'assets/sprite/' + LDD.SHEET_FOLDERS[kind] + '/' + file + '.webp', file: file
        });
      }
    }
    return out;
  }

  /* ---------------------------------------------------------------- queue --- */

  var q = [];
  var queued = {};       // texture key -> true (in queue or loading now)
  var running = false;
  var requested = [];    // picture files asked for, in order (test hook)
  var wanted = {};       // galaxy -> true
  var shipsWanted = false;
  var bossesWanted = false;
  var state = { retries: 0, calls: 0, why: '' };

  function currentScene() {
    try {
      var g = window.__lddGame;
      var s = g && g.scene && g.scene.scenes && g.scene.scenes[0];
      return s || null;
    } catch (e) { return null; }
  }

  function sceneOk(scene) {
    return !!(scene && scene.load && scene.sys && scene.sys.isActive && scene.sys.isActive());
  }

  function loaderBusy(scene) {
    var l = scene.load;
    if (!l) return true;
    if (typeof l.isLoading === 'function') return l.isLoading();
    return !!l.isLoading;
  }

  function addTask(scene, t) {
    if (t.kind === 'sheet') {
      scene.load.spritesheet(t.key, LDD.asset(t.src), { frameWidth: t.frame, frameHeight: t.frame });
    } else {
      scene.load.image(t.key, LDD.asset(t.src));
    }
  }

  function refresh(scene) {
    if (!scene) return;
    // the sky picture arrived after the menu was built: build the sky now
    if (!scene.sky && scene.textures.exists('bgSpace') && scene.buildSky) {
      scene.buildSky();
      if (scene.layoutHomeArt) scene.layoutHomeArt();
      var bgOn = scene.galaxyBgA && scene.galaxyBgA.visible;
      if (scene.mode !== 'menu' && scene.sky) scene.sky.setVisible(!bgOn);
    }
    var pb = scene._pendingBgGalaxy;
    if (pb && scene.textures.exists('bgGalaxy' + pb) && scene.showGalaxyBg && scene.mode === 'play') {
      scene._pendingBgGalaxy = 0;
      try { scene.showGalaxyBg(pb); } catch (e) { /* keep the sky */ }
    }
    if (bossesWanted && scene.bossRushOpen && scene.paintBossRushBoard && !scene._brRepaint) {
      var cards = scene._brCards || [];
      var need = false;
      for (var ci = 0; ci < cards.length; ci++) {
        var card = cards[ci];
        if (card.tex && scene.textures.exists(card.tex)) continue;
        // a card without a picture gets one as soon as its boss file is here
        var bkey = bossKeyOf(card.key);
        if (bkey && scene.textures.exists(bkey)) { need = true; break; }
      }
      if (need) {
        scene._brRepaint = true;
        try { scene.paintBossRushBoard(); } catch (e2) { /* board keeps its fallback */ }
        scene._brRepaint = false;
      }
    }
    if (scene.levelsOpen && scene.paintLevels && !scene._artRepaint) {
      var g = scene.mapGalaxy || 1;
      if (scene.textures.exists('bgGalaxy' + g)) {
        scene._artRepaint = true;
        try { scene.paintLevels(); } catch (e) { /* map stays as it is */ }
        scene._artRepaint = false;
      }
    }
    // Mission 8: a ship sheet arrived -> swap the player ship (or the menu
    // hero) to the equipped picture at once.
    if (scene.mode === 'menu') {
      if (scene.paintHero) { try { scene.paintHero(); } catch (e3) { /* hero stays */ } }
    } else if (scene.syncShipArt) {
      try { scene.syncShipArt(); } catch (e4) { /* ship stays */ }
    }
  }

  function pump(scene) {
    state.calls++;
    if (running) { state.why = 'running'; return; }
    if (!sceneOk(scene)) {
      state.why = 'notok:' + !!(scene && scene.sys) + ':' + (scene && scene.sys && typeof scene.sys.isActive);
      // the scene can still be starting right after create: try again shortly
      if (scene && (state.retries = (state.retries || 0) + 1) < 120) setTimeout(function () { pump(scene); }, 60);
      return;
    }
    state.retries = 0;
    if (loaderBusy(scene)) { state.why = 'busy'; setTimeout(function () { pump(scene); }, 40); return; }
    state.why = 'go';
    while (q.length && scene.textures.exists(q[0].key)) { delete queued[q[0].key]; q.shift(); }
    if (!q.length) { refresh(scene); return; }
    running = true;
    var batch = q.splice(0, q.length);
    var added = 0;
    var i, t;
    for (i = 0; i < batch.length; i++) {
      t = batch[i];
      if (scene.textures.exists(t.key)) { delete queued[t.key]; continue; }
      try {
        addTask(scene, t);
        added++;
        requested.push(t.src);
      } catch (e) { delete queued[t.key]; }
    }
    if (!added) { running = false; return; }
    var done = false;
    var finish = function () {
      if (done) return;
      done = true;
      for (var j = 0; j < batch.length; j++) delete queued[batch[j].key];
      running = false;
      refresh(scene);
      if (q.length) setTimeout(function () { pump(scene); }, 0);
    };
    scene.load.once('complete', finish);
    try {
      scene.load.start();
    } catch (e) { finish(); }
  }

  function enqueue(scene, list) {
    if (!scene) return 0;
    var n = 0;
    for (var i = 0; i < list.length; i++) {
      var t = list[i];
      if (queued[t.key] || scene.textures.exists(t.key)) continue;
      queued[t.key] = true;
      q.push(t);
      n++;
    }
    if (n) pump(scene);
    return n;
  }

  /* ----------------------------------------------------------------- api --- */

  /** Load galaxy g and the one after it (the player's galaxy + next). */
  function ensureGalaxy(scene, g, withNext) {
    g = Math.max(1, Math.min(PAGES, g || 1));
    var gs = [g];
    if (withNext !== false && g < PAGES) gs.push(g + 1);
    var list = [{ key: 'bgSpace', kind: 'image', src: 'assets/bg-space.jpg', file: 'bg-space' }];
    for (var i = 0; i < gs.length; i++) {
      wanted[gs[i]] = true;
      list = list.concat(galaxyKeys(gs[i]));
    }
    return enqueue(scene, list);
  }

  /** Every boss picture (11 files, ~330 KB): the BOSS RUSH pick board lists them. */
  function bossKeys() {
    buildNeeds();
    var out = [];
    var seen = {};
    for (var g = 1; g <= PAGES; g++) {
      var n = NEED[g];
      for (var b in n.bosses) {
        if (!has(n.bosses, b) || seen[b]) continue;
        seen[b] = 1;
        var bd = n.bosses[b];
        if (bd.dread) {
          out.push({
            key: LDD.DREAD_KEYS.tex, kind: 'image',
            src: 'assets/sprite/' + LDD.SHEET_FOLDERS.boss + '/' + bd.file + '.webp', file: bd.file
          });
        } else {
          out.push({
            key: LDD.spriteTextureKey('boss', bd.file), kind: 'sheet', frame: LDD.SPRITE_FRAME.boss,
            src: 'assets/sprite/' + LDD.SHEET_FOLDERS.boss + '/' + bd.file + '.webp', file: bd.file
          });
        }
      }
    }
    return out;
  }

  function ensureBosses(scene) {
    if (bossesWanted) return 0;
    bossesWanted = true;
    return enqueue(scene, bossKeys());
  }

  /** Endless / daily / weekly / boss rush: any enemy and any boss may appear. */
  function ensureAll(scene) {
    var list = [{ key: 'bgSpace', kind: 'image', src: 'assets/bg-space.jpg', file: 'bg-space' }];
    for (var g = 1; g <= PAGES; g++) {
      wanted[g] = true;
      list = list.concat(galaxyKeys(g));
    }
    // the equipped ship must always be among the pictures a run can show
    var v1 = shipTask('v1a');
    if (v1) list.push(v1);
    var eq = '';
    try { var sk = LDD.equippedSkin(); eq = sk && sk.id; } catch (e) { eq = ''; }
    var st = shipTask(eq);
    if (st) list.push(st);
    return enqueue(scene, list);
  }

  /** Fleet / shipyard screens show every ship: load the remaining ship sheets once. */
  function ensureShips(scene) {
    shipsWanted = true;
    return enqueue(scene, shipKeys());
  }

  function doneGalaxies(scene) {
    var out = [];
    if (!scene || !scene.textures) return out;
    for (var g = 1; g <= PAGES; g++) {
      var keys = galaxyKeys(g);
      var ok = keys.length > 0;
      for (var i = 0; i < keys.length; i++) {
        if (!scene.textures.exists(keys[i].key)) { ok = false; break; }
      }
      if (ok) out.push(g);
    }
    return out;
  }

  function shipsDone(scene) {
    if (!scene || !scene.textures) return false;
    var keys = shipKeys();
    for (var i = 0; i < keys.length; i++) if (!scene.textures.exists(keys[i].key)) return false;
    return true;
  }

  LDD.art = {
    pages: PAGES,
    galaxy: function (g) {
      var keys = galaxyKeys(g);
      return {
        galaxy: g,
        bg: (NEED[g] || {}).bg || '',
        enemies: Object.keys((NEED[g] || {}).enemies || {}),
        bosses: Object.keys((NEED[g] || {}).bosses || {}),
        keys: keys.map(function (t) { return t.key; }),
        files: keys.map(function (t) { return t.src; })
      };
    },
    ensure: function (g, scene) { return ensureGalaxy(scene || currentScene(), g, true); },
    ensureBosses: function (scene) { return ensureBosses(scene || currentScene()); },
    ensureAll: function (scene) { return ensureAll(scene || currentScene()); },
    ensureShips: function (scene) { return ensureShips(scene || currentScene()); },
    ensureShip: function (id, scene) { return ensureShip(scene || currentScene(), id); },
    done: function () { return doneGalaxies(currentScene()); },
    shipsDone: function () { return shipsDone(currentScene()); },
    state: function () {
      var sc = currentScene();
      return {
        galaxiesDone: doneGalaxies(sc),
        wanted: Object.keys(wanted).map(Number).sort(function (a, b) { return a - b; }),
        queued: Object.keys(queued),
        requested: requested.slice(),
        shipsWanted: shipsWanted,
        shipsDone: shipsDone(sc),
        atlas: !!(LDD.ATLAS && LDD.ATLAS.loaded),
        dbg: { running: running, qlen: q.length, busy: sc ? loaderBusy(sc) : null, calls: state.calls, retries: state.retries, why: state.why }
      };
    }
  };

  /* ---------------------------------------------------------------- hooks --- */

  // After the first menu frame: the player's galaxy + the next one.
  var baseCreate = GameScene.prototype.create;
  GameScene.prototype.create = function () {
    baseCreate.apply(this, arguments);
    var self = this;
    setTimeout(function () {
      if (!sceneOk(self)) return;
      var g = LDD.currentGalaxy ? LDD.currentGalaxy() : 1;
      ensureGalaxy(self, g, true);
    }, 140);
  };

  // A galaxy picture asked for while still missing: load that galaxy + next, then show it.
  var baseShowBg = GameScene.prototype.showGalaxyBg;
  GameScene.prototype.showGalaxyBg = function (galaxy) {
    var g = Math.max(1, Math.min(PAGES, galaxy || 1));
    if (!this.textures.exists('bgGalaxy' + g)) {
      this._pendingBgGalaxy = g;
      ensureGalaxy(this, g, true);
    }
    return baseShowBg.apply(this, arguments);
  };

  var basePaintLevels = GameScene.prototype.paintLevels;
  GameScene.prototype.paintLevels = function () {
    // only when the galaxy map is really open (buildLevels paints it once while hidden)
    if (!this._artRepaint && this.levelsOpen) ensureGalaxy(this, this.mapGalaxy || 1, true);
    return basePaintLevels.apply(this, arguments);
  };

  var baseStartLevel = GameScene.prototype.startLevel;
  GameScene.prototype.startLevel = function (n) {
    ensureGalaxy(this, LDD.levelGalaxy ? LDD.levelGalaxy(n) : 1, true);
    return baseStartLevel.apply(this, arguments);
  };

  function equippedId() {
    try { var sk = LDD.equippedSkin(); return sk && sk.id; } catch (e) { return ''; }
  }

  var baseStartGame = GameScene.prototype.startGame;
  GameScene.prototype.startGame = function (daily, level, weekly) {
    ensureShip(this, equippedId());
    if (level && level > 0) {
      ensureGalaxy(this, LDD.levelGalaxy ? LDD.levelGalaxy(level) : 1, true);
    } else {
      // Mission 8: a mode without a stage (weekly / daily / endless / crazy)
      // shows the player's own galaxy: load that picture first, then the rest
      // of the art those modes can use.
      ensureGalaxy(this, (LDD.currentGalaxy && LDD.currentGalaxy()) || 1, true);
      ensureAll(this);
    }
    return baseStartGame.apply(this, arguments);
  };

  // Mission 8: the equipped ship sheet loads as soon as the skin is applied,
  // the ship is drawn, the run resets or the menu refreshes (never waits for
  // the MY FLEET screen to open).
  var baseApplySkin = GameScene.prototype.applySkin;
  if (baseApplySkin) {
    GameScene.prototype.applySkin = function () {
      ensureShip(this, equippedId());
      return baseApplySkin.apply(this, arguments);
    };
  }
  var baseDrawShip = GameScene.prototype.drawShip;
  if (baseDrawShip) {
    GameScene.prototype.drawShip = function () {
      ensureShip(this, equippedId());
      return baseDrawShip.apply(this, arguments);
    };
  }
  var baseResetRun = GameScene.prototype.resetRun;
  if (baseResetRun) {
    GameScene.prototype.resetRun = function () {
      ensureShip(this, equippedId());
      return baseResetRun.apply(this, arguments);
    };
  }
  var baseRefreshMenu = GameScene.prototype.refreshMenu;
  if (baseRefreshMenu) {
    GameScene.prototype.refreshMenu = function () {
      ensureShip(this, equippedId());
      var r = baseRefreshMenu.apply(this, arguments);
      if (this.paintHero) { try { this.paintHero(); } catch (e) { /* hero stays */ } }
      return r;
    };
  }

  // BOSS RUSH: its pick board lists every beaten boss, so bring in all boss
  // pictures when the board (or a run) opens; the board repaints when they land.
  function bossKeyOf(key) {
    if (!key) return '';
    if (key === 'dread' || key === '') return LDD.DREAD_KEYS ? LDD.DREAD_KEYS.tex : '';
    var t = LDD.SPRITE_FILES.boss || {};
    if (!t[key]) return '';
    return LDD.spriteTextureKey('boss', t[key]);
  }
  // Fleet / shipyard screens list every ship: bring in the remaining ship sheets.
  var baseOpenSkins = GameScene.prototype.openSkins;
  if (baseOpenSkins) {
    GameScene.prototype.openSkins = function () {
      ensureShips(this);
      return baseOpenSkins.apply(this, arguments);
    };
  }
  var baseOpenShowroom = GameScene.prototype.openShowroom;
  if (baseOpenShowroom) {
    GameScene.prototype.openShowroom = function () {
      ensureShips(this);
      return baseOpenShowroom.apply(this, arguments);
    };
  }
})(window.LDD);
