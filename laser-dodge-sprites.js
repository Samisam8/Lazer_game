/* ============================================================================
 *  LASER DODGE & DASH — sprite sheets for ships, enemies, bosses and showroom
 *  Every picture is a webp strip of four frames: 0 idle, 1 bank left,
 *  2 bank right, 3 thrust. If a sheet is missing the foe stays unseen: no
 *  code-drawn fallback exists any more (piece 39).
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var GameScene = LDD.GameScene;
  var W = LDD.W;

  // game type -> file name (one file per picture)
  var ENEMY = {
    viper: 'viper', mantis: 'mantis', stalker: 'void_stalker', cruiser: 'overlord',
    stinger: 'stinger', phantom: 'phantom', swarmer: 'swarmer', aegis: 'aegis',
    arachnid: 'arachnid', golem: 'golem', voidray: 'void_ray', eye: 'nebula_eye',
    hornet: 'hornet', slime: 'slime', scarab: 'scarab', hydra: 'hydra',
    wraith: 'wraith', leech: 'leech', guardian: 'guardian',
    // endless enemies share the same pictures
    scout: 'viper', dodger: 'hornet', gunship: 'overlord', guard: 'aegis', hexer: 'mantis',
    drone: 'wraith', lasher: 'leech', brute: 'golem'
  };

  var SHIP = {
    v1a: 's1_cyan_interceptor', v1b: 's4_catamaran', v1c: 's5_neon_drone',
    v2a: 's2_golden_dreadnought', v2b: 's6_gunship', v2c: 's9_cobalt_triwing',
    v3a: 's3_bio_crescent', v3b: 's7_emerald_ring', v3c: 's10_solar_scorpion',
    v4a: 's8_crimson_hammerhead', v4b: 's11_violet_needle', v4c: 's12_rust_scrapper',
    v5a: 's13_chrono_hourglass', v5b: 's14_inferno_trident', v5c: 's15_crystal_prism',
    v6a: 's16_tesla_bomber', v6b: 's17_manta', v6c: 's18_orbital_pod'
  };

  var SHOWROOM = {
    s_scarab: 'sp1_pharaoh_scarab', s_snow: 'sp2_snowflake', s_oni: 'sp3_oni',
    s_hydra: 'sp4_acid_hydra', s_cube: 'sp5_void_cube', s_sail: 'sp6_solar_sail'
  };

  // Legendary ships of the month (piece 29)
  var LEGENDARY = {
    leg_cyan: 'lg3_astral_leviathan', leg_gold: 'lg1_solar_emperor', leg_violet: 'lg2_void_sovereign'
  };

  var BOSS = {
    ignis: 'b1_ignis_core', cryo: 'b2_cryolith', bio: 'b3_bio_matriarch',
    volt: 'b4_volt_titan', void: 'b5_void_singularity', medusa: 'b6_nebula_medusa',
    chrono: 'b7_chrono_sphinx', kraken: 'b8_abyssal_kraken',
    fortress: 'b9_oblivion_fortress', omega: 'b10_omega_seraph'
  };

  // DREADNOUGHT boss: one 640x640 picture on pure black, keyed on canvas
  var DREAD_FILE = 'boss_dreadnought';
  var DREAD_TEX = 'sp_boss_dread';
  var DREAD_CLEAN = 'sp_boss_dread_clean';
  var DREAD_ART = Math.round(W * 0.62);   // about 62% of the view width

  LDD.SPRITE_FILES = { enemy: ENEMY, ship: SHIP, showroom: SHOWROOM, legendary: LEGENDARY, boss: BOSS };
  LDD.SPRITE_FRAME = { enemy: 72, ship: 96, showroom: 96, legendary: 96, boss: 128 };
  LDD.DREAD_ART = DREAD_ART;
  // Wingman drone pictures, one per level (256x256 single image each).
  LDD.DRONE_ART = {
    1: 'assets/sprite/drone/drone_1.webp',
    2: 'assets/sprite/drone/drone_2.webp',
    3: 'assets/sprite/drone/drone_3.webp'
  };
  LDD.droneTexKey = function (lvl) { return 'sp_drone_' + Math.max(1, Math.min(3, lvl || 1)); };

  function key(kind, file) {
    return 'sp_' + kind + '_' + file;
  }

  function artKey(kind, name) {
    var table = LDD.SPRITE_FILES[kind];
    var file = table && table[name];
    return file ? key(kind, file) : '';
  }

  LDD.shipKey = function (id) {
    return artKey(SHIP[id] ? 'ship' : (SHOWROOM[id] ? 'showroom' : 'legendary'), id);
  };

  function has(scene, texKey) {
    return !!(texKey && scene.textures && scene.textures.exists(texKey));
  }

  // one entry per picture, so nothing loads twice
  function unique(kind) {
    var table = LDD.SPRITE_FILES[kind];
    var seen = {};
    var out = [];
    for (var k in table) {
      if (!table.hasOwnProperty(k)) continue;
      if (seen[table[k]]) continue;
      seen[table[k]] = 1;
      out.push(table[k]);
    }
    return out;
  }

  /* ------------------------------------------------------------ small atlas --- */
  // Mission 7: the small pictures that boot needs (temporary weapons, crate
  // pictures, daily-chest pictures) live in ONE atlas file
  // (assets/atlas/small.webp + small.json). Loading it takes 2 requests instead
  // of 8. Each atlas frame is registered under the old texture key, so the
  // rest of the game keeps asking for 'pk_triple', 'crate_ok', 'sp_chest_closed'...
  var ATLAS_KEY = 'atlasSmall';
  var ATLAS_IMG = 'assets/atlas/small.webp';
  var ATLAS_JSON = 'assets/atlas/small.json';
  // texture key -> frame name inside small.json
  var ATLAS_ALIAS = {
    pk_beam: 'pk_beam', pk_homing: 'pk_homing', pk_triple: 'pk_triple',
    crate_ok: 'crate_ok', crate_hurt: 'crate_hurt', crate_broken: 'crate_broken',
    sp_chest_closed: 'chest_closed', sp_chest_open: 'chest_open'
  };
  LDD.ATLAS = { key: ATLAS_KEY, img: ATLAS_IMG, json: ATLAS_JSON, aliases: ATLAS_ALIAS, loaded: false };

  function makeAlias(scene, key) {
    if (scene.textures.exists(key)) return true;
    if (!scene.textures.exists(ATLAS_KEY) || !ATLAS_ALIAS[key]) return false;
    try {
      var fr = scene.textures.get(ATLAS_KEY).get(ATLAS_ALIAS[key]);
      if (!fr) return false;
      scene.textures.addSpriteSheetFromAtlas(key, {
        atlas: ATLAS_KEY, frame: ATLAS_ALIAS[key],
        frameWidth: fr.cutWidth, frameHeight: fr.cutHeight
      });
      var t = scene.textures.get(key);
      if (t && !t.has('__BASE')) {
        var f = t.get('0') || t.frames && t.frames[t.firstFrame];
        if (f) t.add('__BASE', 0, f.cutX, f.cutY, f.cutWidth, f.cutHeight);
      }
    } catch (e) { return false; }
    return scene.textures.exists(key);
  }

  /** Preload helper: queue a small picture from the atlas instead of its own file.
   *  Returns true when the atlas owns this picture. Falls back to load.image
   *  if the atlas was not queued (e.g. a scene built without the boot preload). */
  LDD.atlasTex = function (scene, key, src) {
    if (scene.textures.exists(key)) return true;
    if (scene._atlasQueued) {
      if (scene._atlasLoaded) {
        if (makeAlias(scene, key)) return true;
      } else {
        if (!scene._atlasWanted) scene._atlasWanted = {};
        scene._atlasWanted[key] = src;
        return true;
      }
    }
    scene.load.image(key, LDD.asset(src));
    return false;
  };

  function buildAtlasTexture(scene) {
    if (scene._atlasLoaded) return;
    if (!scene._atlasImg || !scene._atlasJson) return;
    if (!scene.textures.exists(ATLAS_KEY)) {
      try { scene.textures.addAtlas(ATLAS_KEY, scene._atlasImg, scene._atlasJson); } catch (e) { /* fall through */ }
    }
    scene._atlasLoaded = true;
    LDD.ATLAS.loaded = scene.textures.exists(ATLAS_KEY);
    for (var k in ATLAS_ALIAS) {
      if (Object.prototype.hasOwnProperty.call(ATLAS_ALIAS, k)) makeAlias(scene, k);
    }
    // safety net: anything wanted but missing from the atlas loads as its own file
    for (var w in scene._atlasWanted) {
      if (!Object.prototype.hasOwnProperty.call(scene._atlasWanted, w)) continue;
      if (!scene.textures.exists(w)) {
        try { scene.load.image(w, LDD.asset(scene._atlasWanted[w])); } catch (e2) { /* ignore */ }
      }
    }
  }

  function queueAtlas(scene) {
    if (scene._atlasQueued || scene.textures.exists(ATLAS_KEY)) {
      if (scene.textures.exists(ATLAS_KEY)) { scene._atlasQueued = true; scene._atlasLoaded = true; }
      return;
    }
    scene._atlasQueued = true;
    scene._atlasLoaded = false;
    scene._atlasWanted = {};
    scene._atlasImg = null;
    scene._atlasJson = null;
    var IMG_KEY = ATLAS_KEY + '__img';
    var JSON_KEY = ATLAS_KEY + '__json';
    // Offline build: the JSON is already in the asset map, decoded to an object.
    var inline = LDD.offlineJson ? LDD.offlineJson(ATLAS_JSON) : null;
    if (inline) scene._atlasJson = inline;
    scene.load.image(IMG_KEY, LDD.asset(ATLAS_IMG));
    if (!inline) scene.load.json(JSON_KEY, LDD.asset(ATLAS_JSON));
    scene.load.on('filecomplete', function (key, type, payload) {
      if (key === IMG_KEY) {
        scene._atlasImg = payload && payload instanceof HTMLImageElement
          ? payload
          : (scene.textures.exists(IMG_KEY) ? scene.textures.get(IMG_KEY).getSourceImage() : payload);
        buildAtlasTexture(scene);
      } else if (key === JSON_KEY) {
        scene._atlasJson = payload;
        buildAtlasTexture(scene);
      }
    });
  }

  /* -------------------------------------------------------------- preload --- */

  // Boot loads only the equipped ship picture (and the v1a fallback) and the
  // small atlas. Enemies, bosses, galaxy pictures and other ships load after
  // PLAY appears, galaxy by galaxy (laser-dodge-artlazy.js) or when the fleet
  // screen is opened.
  var SHEET_FOLDERS = { ship: 'ships', showroom: 'showroom', legendary: 'legendary', enemy: 'enemies', boss: 'bosses' };
  LDD.SHEET_FOLDERS = SHEET_FOLDERS;
  LDD.DREAD_KEYS = { tex: DREAD_TEX, clean: DREAD_CLEAN, file: DREAD_FILE };
  LDD.spriteTextureKey = key;

  var basePreload = GameScene.prototype.preload;
  GameScene.prototype.preload = function () {
    basePreload.call(this);
    // one atlas for the small boot pictures (weapons, crates, chest, drones)
    queueAtlas(this);
    var ids = ['v1a'];
    try {
      var sk = LDD.equippedSkin();
      if (sk && sk.id && ids.indexOf(sk.id) < 0) ids.push(sk.id);
    } catch (e) { /* fall back to v1a only */ }
    for (var n = 0; n < ids.length; n++) {
      var id = ids[n];
      var kind = SHIP[id] ? 'ship' : (SHOWROOM[id] ? 'showroom' : 'legendary');
      var file = SHIP[id] || SHOWROOM[id] || LEGENDARY[id];
      if (!file) continue;
      var k = key(kind, file);
      if (this.textures.exists(k)) continue;
      var size = LDD.SPRITE_FRAME[kind];
      this.load.spritesheet(
        k,
        LDD.asset('assets/sprite/' + SHEET_FOLDERS[kind] + '/' + file + '.webp'),
        { frameWidth: size, frameHeight: size }
      );
    }
    // The wingman drone: only when it is already unlocked (never for a new player).
    if (LDD.droneUnlocked && LDD.droneUnlocked()) {
      for (var dl = 1; dl <= 3; dl++) {
        var dk = LDD.droneTexKey(dl);
        if (this.textures.exists(dk)) continue;
        this.load.image(dk, LDD.asset(LDD.DRONE_ART[dl]));
      }
    }
  };

  /* ----------------------------------------------------------------- ship --- */

  var baseBuildShip = GameScene.prototype.buildShip;
  GameScene.prototype.buildShip = function () {
    baseBuildShip.call(this);
    this.shipArt = null;
    this.shipArtKey = '';
    this.syncShipArt();
  };

  GameScene.prototype.syncShipArt = function () {
    var sk = LDD.equippedSkin();
    // Mission 8: the player ship never disappears. If the equipped skin sheet
    // is not here yet (late profile or a skin picked in MY FLEET), ask lazy
    // art for it and show the v1a picture now. When the sheet lands, artlazy
    // calls syncShipArt again and the ship swaps to the equipped picture.
    var want = (sk && LDD.shipKey(sk.id)) || '';
    var v1 = LDD.shipKey('v1a');
    var tex = want;
    if (!has(this, tex)) {
      if (LDD.art && LDD.art.ensureShip) { try { LDD.art.ensureShip(sk && sk.id, this); } catch (e) { /* lazy art off */ } }
      if (has(this, v1)) tex = v1;
      else if (this.shipArt && has(this, this.shipArtKey)) tex = this.shipArtKey;
      else tex = '';
    }
    if (!tex) {
      if (this.shipArt) this.shipArt.setVisible(false);
      if (this.shipBody) this.shipBody.setVisible(false);
      if (this.shipFlame) this.shipFlame.setVisible(false);
      return;
    }
    if (!this.shipArt) {
      this.shipArt = this.add.image(0, 0, tex).setOrigin(0.5);
      this.ship.add(this.shipArt);
    }
    this.shipArt.setTexture(tex).setFrame(0).setDisplaySize(54, 54).setVisible(true);
    this.shipArtKey = tex;
    this.ship.setDepth(8);
    if (this.shipBody) this.shipBody.setVisible(false);
    if (this.shipFlame) this.shipFlame.setVisible(false);
  };

  var baseDrawShip = GameScene.prototype.drawShip;
  GameScene.prototype.drawShip = function () {
    baseDrawShip.call(this);
    this.syncShipArt();
  };

  var baseRenderShip = GameScene.prototype.renderShip;
  GameScene.prototype.renderShip = function () {
    baseRenderShip.call(this);
    if (!this.shipArt || !this.shipArt.visible) return;
    var frame = 0;
    if (this.dashT > 0 || Math.abs(this.vy || 0) > 320) frame = 3;
    else if ((this.vx || 0) < -40) frame = 1;
    else if ((this.vx || 0) > 40) frame = 2;
    this.shipArt.setFrame(frame);

    // the plume graphics are hidden with the art, so keep the shield ring
    if (!this.shipShield) {
      this.shipShield = this.add.circle(0, 0, 27)
        .setStrokeStyle(2, 0x00f0ff, 0.65);
      this.ship.add(this.shipShield);
    }
    var on = this.power && this.power.shield > 0;
    this.shipShield.setVisible(on);
    if (on) this.shipShield.setAlpha(0.4 + 0.35 * Math.sin((this.now || 0) / 140));
  };

  /* -------------------------------------------------------------- enemies --- */

  function artLayer(scene, depth) {
    if (!scene.artLayer) {
      scene.artLayer = scene.add.container(0, 0).setDepth(depth);
    }
    return scene.artLayer;
  }

  GameScene.prototype.syncEnemyArt = function () {
    var list = this.enemies || [];
    var layer = artLayer(this, 6);
    if (!this.enemyArt) this.enemyArt = [];
    if (this.mode === 'menu') {
      for (var h = 0; h < this.enemyArt.length; h++) this.enemyArt[h].setVisible(false);
      return;
    }
    var i, e, tex, img, f;
    for (i = 0; i < list.length; i++) {
      e = list[i];
      tex = artKey('enemy', e.type);
      img = this.enemyArt[i];
      if (!has(this, tex)) {
        if (img) img.setVisible(false);
        continue;
      }
      if (!img) {
        img = this.add.image(0, 0, tex);
        layer.add(img);
        this.enemyArt[i] = img;
      }
      if (img.texture.key !== tex) img.setTexture(tex);
      var last = e.artX === undefined ? e.x : e.artX;
      var dx = e.x - last;
      e.artX = e.x;
      f = dx < -0.4 ? 1 : dx > 0.4 ? 2 : 0;
      var pulse = 1 + 0.04 * Math.sin((this.now || 0) / 190 + i);
      img.setPosition(e.x, e.y)
        .setFrame(f)
        .setDisplaySize(e.r * 2.7, e.r * 2.7)
        .setScale(img.scaleX * pulse, img.scaleY * pulse)
        .setVisible(true);
      if (e.flash > 0) img.setTintFill(0xffffff);
      else img.clearTint();
    }
    for (i = list.length; i < this.enemyArt.length; i++) {
      if (this.enemyArt[i]) this.enemyArt[i].setVisible(false);
    }
  };

  /** True when a sheet is loaded, so the code drawing can stay off. */
  GameScene.prototype.foeArtReady = function (e) {
    return !!e && has(this, artKey('enemy', e.type));
  };

  // Piece 39: the old code-drawn alien/enemy fallback is never called.
  GameScene.prototype.drawAlien = function () {};

  var baseRenderEnemies = GameScene.prototype.renderEnemies;
  GameScene.prototype.renderEnemies = function () {
    baseRenderEnemies.call(this);
    if (this.syncEnemyArt) this.syncEnemyArt();
    if (!this.boss && this.bossArt) this.bossArt.setVisible(false);
  };

  var baseShowMenuArt = GameScene.prototype.showMenu;
  GameScene.prototype.showMenu = function () {
    if (this.bossArt) this.bossArt.setVisible(false);
    baseShowMenuArt.call(this);
  };

  /* ---------------------------------------------------------------- bosses --- */

  /** The DREADNOUGHT has its own 640x640 picture on a pure black background.
   *  Canvas threshold turns near-black pixels to alpha 0, once, and the clean
   *  canvas texture is reused. If the picture is missing nothing is drawn. */
  function dreadTex(scene) {
    if (has(scene, DREAD_CLEAN)) return DREAD_CLEAN;
    if (!has(scene, DREAD_TEX)) return '';
    var src = scene.textures.get(DREAD_TEX);
    var img = src && src.getSourceImage ? src.getSourceImage() : null;
    if (!img || !img.width || !img.height || !scene.textures.createCanvas) return '';
    var w = img.width, h = img.height;
    var canvas = scene.textures.createCanvas(DREAD_CLEAN, w, h);
    if (!canvas) return '';
    var ctx = canvas.getContext();
    ctx.drawImage(img, 0, 0, w, h);
    var data = ctx.getImageData(0, 0, w, h);
    var d = data.data;
    for (var i = 0; i < d.length; i += 4) {
      var m = Math.max(d[i], d[i + 1], d[i + 2]);
      if (m <= 16) d[i + 3] = 0;
      else if (m < 44) d[i + 3] = Math.round(d[i + 3] * ((m - 16) / 28));
    }
    ctx.putImageData(data, 0, 0);
    canvas.refresh();
    return DREAD_CLEAN;
  }

  GameScene.prototype.drawBoss = function (g, b) {
    var isDread = !b.key || b.key === 'dread';
    var tex = isDread ? dreadTex(this) : artKey('boss', b.key);
    if (!has(this, tex)) {
      // no picture: show nothing (no code-drawn boss fallback)
      if (this.bossArt) this.bossArt.setVisible(false);
      return;
    }
    if (!this.bossArt || this.bossArt.texture.key !== tex) {
      if (this.bossArt) this.bossArt.destroy();
      this.bossArt = this.add.image(b.x, b.y, tex).setDepth(6);
    }
    if (isDread) {
      // one picture, no sheet frames, bigger than the other bosses
      this.bossArt
        .setPosition(b.x, b.y + 10)
        .setDisplaySize(DREAD_ART, DREAD_ART)
        .setVisible(b.hp > 0);
    } else {
      var last = b.artX === undefined ? b.x : b.artX;
      var dx = b.x - last;
      b.artX = b.x;
      var frame = dx < -0.3 ? 1 : dx > 0.3 ? 2 : 0;
      this.bossArt
        .setPosition(b.x, b.y + 10)
        .setDisplaySize(108, 108)
        .setFrame(frame)
        .setVisible(b.hp > 0);
    }
    if (b.flash > 0) this.bossArt.setTintFill(0xffffff);
    else if (b.color) this.bossArt.setTint(b.color);   // phase colour (piece 34)
    else this.bossArt.clearTint();
  };

  /* ------------------------------------------------------- hangar & showroom --- */

  var basePaintSkins = GameScene.prototype.paintSkins;
  GameScene.prototype.paintSkins = function () {
    basePaintSkins.call(this);
    var i, c, tex, img;
    if (!this.skinArt) this.skinArt = {};
    for (i = 0; i < this.skinCards.length; i++) {
      c = this.skinCards[i];
      tex = LDD.shipKey(c.id);
      img = this.skinArt[c.id];
      if (!has(this, tex)) {
        if (img) img.setVisible(false);
        continue;
      }
      if (!img) {
        img = this.add.image(0, 0, tex).setFrame(0);
        this.skinsLayer.add(img);
        this.skinArt[c.id] = img;
      }
      if (img.texture.key !== tex) img.setTexture(tex);
      img.setPosition(c.x0 + 27, c.y0 + c.h / 2)
        .setDisplaySize(38, 38)
        .setFrame(0)
        .setVisible(c.page === this.skinPage);
    }
  };

  var basePaintShowroom = GameScene.prototype.paintShowroom;
  GameScene.prototype.paintShowroom = function () {
    basePaintShowroom.call(this);
    var i, c, tex, img;
    if (!this.showroomArt) this.showroomArt = {};
    for (i = 0; i < this.showroomCards.length; i++) {
      c = this.showroomCards[i];
      tex = LDD.shipKey(c.id);
      img = this.showroomArt[c.id];
      if (!has(this, tex)) {
        if (img) img.setVisible(false);
        continue;
      }
      if (!img) {
        img = this.add.image(0, 0, tex).setFrame(0);
        this.showroomLayer.add(img);
        this.showroomArt[c.id] = img;
      }
      if (img.texture.key !== tex) img.setTexture(tex);
      // keep the text clear of the picture
      c.name.x = c.x0 + 54;
      c.stats.x = c.x0 + 54;
      c.cond.x = c.x0 + 54;
      img.setPosition(c.x0 + 27, c.y0 + c.h / 2 - 30)
        .setDisplaySize(38, 38)
        .setFrame(0)
        .setVisible(true);
    }
  };
})(window.LDD);
