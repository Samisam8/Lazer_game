/* ============================================================================
 *  LASER DODGE & DASH — menu art, background images and fonts
 *  Rahal's look: deep space photo, dark top/bottom scrim, animated perspective
 *  cyber grid, two laser beams, a dashed radar ring and a hovering ship.
 *  Also loads the three local backgrounds and the dim parallax sky used in
 *  play. Fonts come from Google Fonts with a system fallback; if they fail,
 *  the canvas still draws with the fallback stack.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var BASE_H = LDD.BASE_H;
  var GameScene = LDD.GameScene;

  var C = {
    bg: 0x070b14,
    cyan: 0x00f0ff,
    pink: 0xff2a7a,
    gold: 0xffb800,
    purple: 0x9d4edd,
    text: 0xffffff,
    muted: 0x94a3b8
  };
  LDD.HOME = C;
  LDD.DISPLAY = 'Orbitron, Arial, "Helvetica Neue", Helvetica, sans-serif';
  LDD.UI = 'Rajdhani, Arial, "Helvetica Neue", Helvetica, sans-serif';

  var HERO_Y = 232;

  /* -------------------------------------------------------------- preload --- */

  // Before PLAY the menu picture and the player's own galaxy picture load
  // only, so level 1 of that galaxy shows its picture at once. The sky, the
  // next galaxy, enemy and boss art load after PLAY, galaxy by galaxy (see
  // laser-dodge-artlazy.js).
  GameScene.prototype.preload = function () {
    this.load.image('bgMenu', LDD.asset('assets/bg-menu.jpg'));
    var pg = (LDD.currentGalaxy && LDD.currentGalaxy()) || 1;
    this.load.image('bgGalaxy' + pg, LDD.asset('assets/bg/galaxy' + pg + '.webp'));
  };

  /* --------------------------------------------------------------- scrim ---- */

  function scrim(g, H) {
    var i;
    g.fillStyle(C.bg, 0.2);
    g.fillRect(0, 0, W, H);
    var steps = 40;
    for (i = 0; i < steps; i++) {
      var t = i / steps;
      g.fillStyle(C.bg, 0.92 * (1 - t) * (1 - t));
      g.fillRect(0, t * 300, W, 300 / steps + 1);
    }
    for (i = 0; i < steps; i++) {
      var b = i / steps;
      g.fillStyle(C.bg, 0.1 + 0.8 * b);
      g.fillRect(0, H * 0.4 + b * H * 0.6, W, (H * 0.6) / steps + 1);
    }
  }

  /* ---------------------------------------------------------------- build --- */

  var baseCreate = GameScene.prototype.create;
  GameScene.prototype.create = function () {
    baseCreate.call(this);
    this.buildSky();
    this.buildGalaxyBg();
    this.buildHomeArt();
    refreshFonts(this);
  };

  GameScene.prototype.buildHomeArt = function () {
    this.menuBg = this.add.image(W / 2, 0, 'bgMenu').setOrigin(0.5, 0).setDepth(50).setVisible(false);
    this.menuScrim = this.add.graphics().setDepth(51).setVisible(false);
    this.menuFx = this.add.graphics().setDepth(52).setVisible(false);
    this.radarG = this.add.graphics().setDepth(53).setVisible(false);
    // Piece 39: the menu hero ship is the equipped ship webp (frame 0 of its
    // sprite sheet), never a code drawing. Missing picture -> nothing shown.
    this.heroImg = this.add.image(W / 2, (this.uiOff || 0) + HERO_Y, 'bgMenu')
      .setDepth(54).setVisible(false).setDisplaySize(74, 74);
    this.menuBgT = 0;
    this.layoutHomeArt();
    this.paintHero();
    this.showHomeArt(this.mode === 'menu');
  };

  GameScene.prototype.layoutHomeArt = function () {
    var H = this.H;
    var off = this.uiOff;
    if (this.galaxyBgA) {
      var key = 'bgGalaxy' + (this.currentGalaxy || 1);
      if (this.textures.exists(key)) {
        var src = this.textures.get(key).getSourceImage();
        var sc = Math.max(W / src.width, H / src.height);
        this.galaxyBgScale = sc;
        this.galaxyBgDims = { w: src.width, h: src.height };
        this.galaxyBgA.setScale(sc).setPosition(W / 2, H / 2);
      }
    }
    if (this.menuBg) {
      var sc2 = Math.max(W / 752, H / 1392);
      this.menuBg.setScale(sc2).setPosition(W / 2, 0);
      this.menuScrim.clear();
      scrim(this.menuScrim, H);
    }
    if (this.radarG) this.radarG.setPosition(W / 2, off + HERO_Y);
    if (this.heroImg) {
      this.heroBaseY = off + HERO_Y;
      this.heroImg.setPosition(W / 2, this.heroBaseY).setDisplaySize(74, 74);
    }
    if (this.sky) {
      this.sky.setPosition(W / 2, H / 2).setSize(W, H);
      this.sky.setTileScale(W / 752, W / 752);
    }
  };

  GameScene.prototype.showHomeArt = function (on) {
    if (this.menuBg) {
      this.menuBg.setVisible(on);
      this.menuScrim.setVisible(on);
      this.menuFx.setVisible(on);
      this.radarG.setVisible(on);
      if (this.heroImg) this.heroImg.setVisible(on && this.heroHasArt !== false);
    }
    if (this.sky) this.sky.setVisible(!on);
  };

  /* ------------------------------------------------------------------ sky --- */

  GameScene.prototype.buildSky = function () {
    if (!this.textures.exists('bgSpace')) { this.sky = null; return; }
    if (this.sky) { this.sky.destroy(); this.sky = null; }
    this.sky = this.add.tileSprite(W / 2, this.H / 2, W, this.H, 'bgSpace')
      .setDepth(-1).setAlpha(0.5).setVisible(false);
    this.skyY = 0;
  };

  GameScene.prototype.buildGalaxyBg = function () {
    this.galaxyBgA = null;
    this.galaxyBgB = null;
    this.currentGalaxy = 0;
  };

  function galaxyForLevel(level) {
    if (!level || level < 1) return 1;
    if (level <= 20) return 1;
    var g = Math.floor((level - 21) / 10) + 2;
    if (g < 2) g = 2;
    if (g > 10) g = 10;
    return g;
  }

  GameScene.prototype.showGalaxyBg = function (galaxy) {
    if (!galaxy) galaxy = 1;
    if (galaxy < 1) galaxy = 1;
    if (galaxy > 10) galaxy = 10;
    var key = 'bgGalaxy' + galaxy;
    var hasTex = this.textures.exists(key);
    // fallback to existing space background if file missing
    if (!hasTex) {
      if (this.galaxyBgA) this.galaxyBgA.setVisible(false);
      if (this.galaxyBgB) this.galaxyBgB.setVisible(false);
      this.currentGalaxy = galaxy;
      if (this.sky) this.sky.setVisible(true);
      return;
    }
    if (galaxy === this.currentGalaxy && this.galaxyBgA && this.galaxyBgA.visible) {
      return;
    }
    var img = this.add.image(W / 2, this.H / 2, key).setDepth(-2).setAlpha(0);
    var tex = this.textures.get(key);
    var src = tex.getSourceImage();
    var scale = Math.max(W / src.width, this.H / src.height);
    img.setScale(scale).setPosition(W / 2, this.H / 2);
    // play-field drift: base cover scale + source size, used every frame by
    // updateGalaxyDrift (slow pan / zoom, kept inside the cover margins).
    this.galaxyBgScale = scale;
    this.galaxyBgDims = { w: src.width, h: src.height };
    var old = this.galaxyBgA;
    this.galaxyBgA = img;
    this.currentGalaxy = galaxy;
    if (old) {
      this.tweens.add({ targets: img, alpha: 1, duration: 800, ease: 'Sine.easeInOut' });
      this.tweens.add({ targets: old, alpha: 0, duration: 800, ease: 'Sine.easeInOut', onComplete: function () { old.destroy(); } });
    } else {
      img.setAlpha(1);
    }
    if (this.sky) this.sky.setVisible(false);
  };

  /** Slow live drift of the play-field galaxy photo: gentle pan left/right,
   *  slight breathing zoom and a small parallax follow of the ship. All moves
   *  are clamped to the cover margins, so no edge of the photo ever shows.
   *  One position + one scale write per frame, no new objects (LIGHT safe). */
  GameScene.prototype.updateGalaxyDrift = function (time, delta) {
    var a = this.galaxyBgA;
    if (!a || !a.visible) return;
    var H = this.H;
    var base = this.galaxyBgScale || a.scaleX;
    var dims = this.galaxyBgDims;
    if (!dims) {
      var src = this.textures.get(a.texture.key).getSourceImage();
      dims = this.galaxyBgDims = { w: src.width, h: src.height };
    }
    var t = time || 0;
    // Piece 39: the galaxy now drifts clearly: about 3x the old pan and zoom.
    // LIGHT mode and reduce-motion keep it alive but calmer (never zero).
    var calm = 1;
    if (LDD.reduceFlashOn && LDD.reduceFlashOn()) calm = 0.45;
    if (LDD.perf && LDD.perf.active && LDD.perf.active()) calm *= 0.75;
    var zoom = 1 + calm * (0.11 + 0.045 * Math.sin(t * 0.00058));
    var s = base * zoom;
    var roomX = Math.max(0, (dims.w * s - W) / 2 - 1);
    var roomY = Math.max(0, (dims.h * s - H) / 2 - 1);
    var px = (Math.sin(t * 0.00047) * 22 + Math.sin(t * 0.00019 + 0.7) * 10) * calm;
    var py = (Math.sin(t * 0.00053) * 14 + Math.sin(t * 0.00021 + 1.3) * 10) * calm;
    // the photo slides against the ship, like a far parallax layer
    if (this.mode === 'play' && this.ship) px += (this.ship.x - W / 2) * 0.05;
    if (px > roomX) px = roomX; else if (px < -roomX) px = -roomX;
    if (py > roomY) py = roomY; else if (py < -roomY) py = -roomY;
    a.setScale(s);
    a.setPosition(W / 2 + px, H / 2 + py);
  };

  GameScene.prototype.hideGalaxyBg = function () {
    if (this.galaxyBgA) { this.galaxyBgA.setVisible(false); }
    if (this.galaxyBgB) { this.galaxyBgB.setVisible(false); }
  };

  /* ------------------------------------------------------------ menu art ---- */

  GameScene.prototype.paintHomeFx = function () {
    if (!this.menuFx || this.mode !== 'menu') return;
    var g = this.menuFx;
    var t = this.now || 0;
    var H = this.H;
    var off = this.uiOff;
    var bottom = off + BASE_H;
    var horizon = off + 470;
    var scroll = (t / 38) % 34;
    g.clear();

    // perspective grid
    g.lineStyle(1, C.cyan, 0.13);
    var i;
    for (i = -12; i <= 12; i++) {
      g.lineBetween(W / 2 + i * 6, horizon, W / 2 + i * 92, bottom + 40);
    }
    for (i = 0; i < 9; i++) {
      var p = i / 9;
      var y = horizon + Math.pow(p + scroll / 320, 1.9) * (bottom - horizon + 40);
      if (y < horizon) continue;
      g.lineBetween(0, y, W, y);
    }

    // two laser beams
    var cy = off + 300;
    g.lineStyle(2, C.cyan, 0.55 + 0.2 * Math.sin(t / 420));
    g.lineBetween(-24, cy + 56, 150, cy - 38);
    g.lineStyle(2, C.pink, 0.55 + 0.2 * Math.sin(t / 380 + 2));
    g.lineBetween(W + 24, cy + 66, W - 150, cy - 28);
  };

  GameScene.prototype.paintHomeRadar = function () {
    if (!this.radarG || this.mode !== 'menu') return;
    var g = this.radarG;
    var t = (this.now || 0) / 1000;
    var R = 74;
    g.clear();
    g.lineStyle(1, C.cyan, 0.18);
    g.strokeCircle(0, 0, R);
    g.lineStyle(1, C.cyan, 0.10);
    g.strokeCircle(0, 0, R - 12);
    g.lineStyle(1, C.cyan, 0.10);
    g.strokeCircle(0, 0, 30);
    for (var i = 0; i < 24; i++) {
      var a = t * 0.35 + (Math.PI * 2 * i) / 24;
      g.lineStyle(1.6, C.cyan, 0.4);
      g.lineBetween(Math.cos(a) * (R - 6), Math.sin(a) * (R - 6),
        Math.cos(a + 0.12) * (R - 6), Math.sin(a + 0.12) * (R - 6));
    }
    // sweep wedge
    var sw = t * 0.35;
    g.lineStyle(1, C.cyan, 0.16);
    g.lineBetween(0, 0, Math.cos(sw) * R, Math.sin(sw) * R);
    // ship bobs (the picture, not a code drawing)
    if (this.heroImg) this.heroImg.y = this.heroBaseY + Math.sin(t * 3.4) * 6;
  };

  /** Menu hero ship: frame 0 of the equipped ship webp sheet. */
  GameScene.prototype.paintHero = function () {
    if (!this.heroImg) return;
    var sk = null;
    try { sk = LDD.equippedSkin(); } catch (e) { sk = null; }
    var want = (sk && LDD.shipKey && LDD.shipKey(sk.id)) || '';
    var v1 = (LDD.shipKey && LDD.shipKey('v1a')) || '';
    var tex = want;
    if (!tex || !this.textures.exists(tex)) {
      // Mission 8: the equipped ship sheet may still be on its way (late
      // profile or a skin picked in MY FLEET). Ask for it and show v1a now.
      if (LDD.art && LDD.art.ensureShip) { try { LDD.art.ensureShip(sk && sk.id, this); } catch (e) { /* lazy art off */ } }
      tex = (v1 && this.textures.exists(v1)) ? v1 : '';
    }
    if (!tex) {
      this.heroHasArt = false;
      this.heroImg.setVisible(false);
      return;
    }
    this.heroHasArt = true;
    this.heroImg.setTexture(tex).setFrame(0).setDisplaySize(74, 74);
    if (this.mode === 'menu' && this.menuBg && this.menuBg.visible) this.heroImg.setVisible(true);
  };

  /* ------------------------------------------------------------- icon art --- */

  LDD.drawGear = function (g, x, y, r, colour) {
    var i;
    g.lineStyle(2, colour, 0.95);
    g.strokeCircle(x, y, r * 0.42);
    g.fillStyle(colour, 0.95);
    g.fillCircle(x, y, r * 0.2);
    for (i = 0; i < 8; i++) {
      var a = (Math.PI * 2 * i) / 8;
      g.fillRect(x + Math.cos(a) * r * 0.62 - 1.4, y + Math.sin(a) * r * 0.62 - 1.4, 2.8, 2.8);
    }
  };

  /* ---------------------------------------------------------------- fonts --- */

  function rerenderList(list) {
    for (var i = 0; i < list.length; i++) {
      var o = list[i];
      if (!o) continue;
      if (o.type === 'Text' && o.updateText) o.updateText();
      if (o.list) rerenderList(o.list);
    }
  }

  function rerenderText(scene) {
    if (!scene || !scene.children) return;
    rerenderList(scene.children.list);
  }

  function refreshFonts(scene) {
    if (!document.fonts) return;
    var rerun = function () { rerenderText(scene); };
    try {
      if (document.fonts.load) {
        Promise.all([
          document.fonts.load('700 20px Orbitron'),
          document.fonts.load('500 16px Rajdhani')
        ]).then(rerun, rerun);
      }
      if (document.fonts.addEventListener) {
        document.fonts.addEventListener('loadingdone', rerun);
      }
    } catch (e) { /* fonts are optional: the fallback stays */ }
  }

  /* --------------------------------------------------------------- layout --- */

  var baseLayout = GameScene.prototype.layout;
  GameScene.prototype.layout = function () {
    baseLayout.call(this);
    this.layoutHomeArt();
    this.paintHero();
  };

  var baseShow = GameScene.prototype.showMenu;
  GameScene.prototype.showMenu = function () {
    baseShow.call(this);
    this.showHomeArt(true);
    this.hideGalaxyBg();
    this.paintHero();
  };

  var baseStart = GameScene.prototype.startGame;
  GameScene.prototype.startGame = function (daily, level, weekly) {
    baseStart.call(this, daily, level, weekly);
    this.showHomeArt(false);
    if (this.paintTopIcons) this.paintTopIcons();
    if (this.campaign && level) {
      this.showGalaxyBg(galaxyForLevel(level));
    } else {
      // Mission 8: weekly / daily / endless / crazy / boss rush use the
      // player's own galaxy picture too (never a plain black sky).
      var g = (LDD.currentGalaxy && LDD.currentGalaxy()) || 1;
      this.showGalaxyBg(g);
    }
  };

  var baseUpdate = GameScene.prototype.update;
  GameScene.prototype.update = function (time, delta) {
    baseUpdate.call(this, time, delta);
    if (this.mode === 'menu') {
      this.paintHomeFx();
      this.paintHomeRadar();
    } else if (this.sky && this.sky.visible) {
      this.sky.tilePositionY -= delta * 0.006;
    }
    if (this.galaxyBgA && this.galaxyBgA.visible) {
      this.updateGalaxyDrift(time, delta);
    }
  };
})(window.LDD);
