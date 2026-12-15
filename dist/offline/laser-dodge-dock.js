/* ============================================================================
 *  LASER DODGE & DASH — TACTICAL ORANGE DOCK
 *  The hangar: one big ship on a holo platform, three upgrade lines with ten
 *  segments each, and the fleet grid (five ships per page). Coins, levels and
 *  the equipped ship are saved by laser-dodge-save.js.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var FONT = LDD.FONT;
  var MONO = LDD.MONO;
  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  var C = {
    bg0: 0x07080b,
    bg1: 0x0d1015,
    bg2: 0x231912,
    panel: 0x181c24,
    orange: 0xff7b00,
    amber: 0xffb700,
    text: 0xf3f5f8,
    grey: 0x8a94a6,
    gold0: 0xffe600,
    gold1: 0xff8800
  };
  var TEXT = '#f3f5f8';
  var GREY = '#8a94a6';
  var ORANGE = '#ff7b00';
  var AMBER = '#ffb700';

  var PER_PAGE = 5;
  var CARD_W = 64;
  var CARD_H = 80;
  var ROW_Y = 358;
  var UP_Y = 252;
  var ROW_GAP = 24;
  var LABEL = { fire: 'FIREPOWER', shield: 'SHIELD', speed: 'SPEED', magnet: 'MAGNET' };

  function lerpCol(a, b, t) {
    var ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
    var br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
    return (Math.round(ar + (br - ar) * t) << 16) |
      (Math.round(ag + (bg - ag) * t) << 8) |
      Math.round(ab + (bb - ab) * t);
  }

  /** The 24 dock ships: 18 sheet ships and 6 showroom specials. */
  function fleet() {
    var out = [];
    for (var i = 0; i < LDD.SKINS.length; i++) {
      var sk = LDD.SKINS[i];
      if (sk.showroom || /^v[1-6][abc]$/.test(sk.id)) out.push(sk);
    }
    return out;
  }

  function reached(sk) {
    return (LDD.levelsGot().unlocked || 1) >= (sk.unlockLevel || 1);
  }

  function unlockedOf(sk) {
    return LDD.skinUnlocked ? LDD.skinUnlocked(sk) : reached(sk);
  }

  function lockIcon(g, x, y, s, color) {
    g.lineStyle(2.2 * s, color, 0.95);
    g.beginPath();
    g.arc(x, y - 4 * s, 5 * s, Math.PI, 0);
    g.strokePath();
    g.fillStyle(color, 0.95);
    g.fillRoundedRect(x - 7.5 * s, y - 3.5 * s, 15 * s, 11 * s, 2.5 * s);
    g.fillStyle(0x1a1206, 1);
    g.fillCircle(x, y + 1.5 * s, 1.4 * s);
  }

  function cost(sk) {
    return Math.max(0, Math.round(sk.price || 0));
  }

  /** Set the English source text; the i18n layer turns it into Arabic. */
  function setEn(o, v) {
    if (!o) return;
    o._en = v;
    if (o.setText) o.setText(v);
    else if (o._setText) o._setText(v);
  }

  function shortName(name) {
    var w = String(name || '').split(' ')[0];
    return w.length > 8 ? w.slice(0, 8) : w;
  }

  /* ---------------------------------------------------------------- build --- */

  GameScene.prototype.buildSkins = function () {
    var self = this;
    var layer = this.add.container(0, 0).setDepth(65).setVisible(false);
    this.skinsLayer = layer;
    this.skinsOpen = false;
    this.showroomOpen = false;
    this.dockPage = 0;
    if (LDD.ensureSkinUnlocked) LDD.ensureSkinUnlocked();
    this.dockSel = LDD.profile.equipped;
    this.dockShips = fleet();
    this.dockHits = [];
    this.dockArt = {};

    // background
    var bg = this.add.graphics();
    bg.fillStyle(C.bg0, 1);
    bg.fillRect(0, -400, W, 1600);
    var rings = 8;
    for (var r = 0; r < rings; r++) {
      var t = r / (rings - 1);
      bg.fillStyle(lerpCol(C.bg1, C.bg2, t), 1);
      bg.fillCircle(W / 2, 210, 430 - r * 42);
    }
    layer.add(bg);

    var grid = this.add.graphics();
    for (var gx = 0; gx <= W; gx += 28) {
      grid.lineStyle(1, C.orange, 0.055);
      grid.lineBetween(gx, 0, gx, 640);
    }
    for (var gy = 0; gy <= 640; gy += 28) {
      grid.lineStyle(1, C.orange, 0.055);
      grid.lineBetween(0, gy, W, gy);
    }
    layer.add(grid);

    this.dockG = this.add.graphics();
    layer.add(this.dockG);

    // top bar
    this.dockTitle = this.add.text(58, 25, 'HANGAR', {
      fontFamily: FONT, fontSize: '16px', fontStyle: 'bold', color: TEXT
    }).setOrigin(0, 0.5);
    this.dockTitle2 = this.add.text(58 + this.dockTitle.width + 6, 26, '/ UPGRADES', {
      fontFamily: MONO, fontSize: '9px', color: GREY
    }).setOrigin(0, 0.5);
    this.dockCoins = this.add.text(W - 40, 32, '0', {
      fontFamily: MONO, fontSize: '11px', fontStyle: 'bold', color: '#1a1206'
    }).setOrigin(0.5);
    layer.add([this.dockTitle, this.dockTitle2, this.dockCoins]);

    // showcase
    this.dockName = this.add.text(W / 2, 78, '', {
      fontFamily: FONT, fontSize: '13px', fontStyle: 'bold', color: TEXT,
      letterSpacing: 1
    }).setOrigin(0.5);
    this.dockSub = this.add.text(W / 2, 94, '', {
      fontFamily: MONO, fontSize: '8px', color: GREY
    }).setOrigin(0.5);
    layer.add([this.dockName, this.dockSub]);

    this.dockBig = this.add.image(W / 2, 168, '__DEFAULT');
    this.dockBig.setVisible(false);
    layer.add(this.dockBig);
    this.dockBigBase = 168;

    // lock mark and condition sit above the big picture
    this.dockLockG = this.add.graphics();
    this.dockLock = this.add.text(W / 2, 108, '', {
      fontFamily: MONO, fontSize: '9px', fontStyle: 'bold', color: '#ff9a3c'
    }).setOrigin(0.5);
    layer.add([this.dockLockG, this.dockLock]);

    // horizontal swipe over the showcase steps through the fleet
    var swipe = null;
    this.input.on('pointerdown', function (p) {
      if (!self.skinsOpen) return;
      var py = p.y - self.uiOff;
      if (py < 56 || py > 236) return;
      swipe = { x: p.x };
    });
    this.input.on('pointerup', function (p) {
      if (!swipe || !self.skinsOpen) { swipe = null; return; }
      var dx = p.x - swipe.x;
      swipe = null;
      if (Math.abs(dx) > 44) self.dockStep(dx < 0 ? 1 : -1);
    });

    // upgrade labels and prices
    this.dockUp = [];
    for (var u = 0; u < LDD.DOCK_UPGRADES.length; u++) {
      var id = LDD.DOCK_UPGRADES[u];
      var up = null;
      for (var j = 0; j < LDD.UPGRADES.length; j++) if (LDD.UPGRADES[j].id === id) up = LDD.UPGRADES[j];
      var name = this.add.text(26, UP_Y + u * ROW_GAP + 11, up ? up.name : id.toUpperCase(), {
        fontFamily: MONO, fontSize: '10px', fontStyle: 'bold', color: TEXT
      }).setOrigin(0, 0.5);
      var price = this.add.text(W - 26, UP_Y + u * ROW_GAP + 11, '', {
        fontFamily: MONO, fontSize: '9.5px', color: AMBER
      }).setOrigin(1, 0.5);
      layer.add([name, price]);
      this.dockUp.push({ id: id, name: name, price: price, y: UP_Y + u * ROW_GAP });
    }

    // fleet grid
    this.dockFleetHead = this.add.text(22, 338, 'FLEET', {
      fontFamily: MONO, fontSize: '9px', fontStyle: 'bold', color: GREY
    }).setOrigin(0, 0.5);
    this.dockPageText = this.add.text(W - 22, 338, '', {
      fontFamily: MONO, fontSize: '9px', color: GREY
    }).setOrigin(1, 0.5);
    layer.add([this.dockFleetHead, this.dockPageText]);

    var pages = Math.max(1, Math.ceil(this.dockShips.length / PER_PAGE));
    var gap = 5;
    var x0 = (W - (PER_PAGE * CARD_W + (PER_PAGE - 1) * gap)) / 2;
    this.dockCards = [];
    for (var p = 0; p < pages * PER_PAGE; p++) {
      var sk = this.dockShips[p];
      if (!sk) break;
      var cx = x0 + (p % PER_PAGE) * (CARD_W + gap);
      var nm = this.add.text(cx + CARD_W / 2, ROW_Y + 52, shortName(sk.name), {
        fontFamily: MONO, fontSize: '5.6px', fontStyle: 'bold', color: TEXT
      }).setOrigin(0.5);
      var st = this.add.text(cx + CARD_W / 2, ROW_Y + 65, '', {
        fontFamily: MONO, fontSize: '6px', fontStyle: 'bold', color: GREY
      }).setOrigin(0.5);
      layer.add([nm, st]);
      this.dockCards.push({ sk: sk, page: Math.floor(p / PER_PAGE), x0: cx, name: nm, state: st });
    }

    this.dockAllText = this.add.text(W / 2, 474, '', {
      fontFamily: MONO, fontSize: '11px', fontStyle: 'bold', color: '#1a1206'
    }).setOrigin(0.5);
    this.dockMainText = this.add.text(W / 2, 512, '', {
      fontFamily: MONO, fontSize: '12px', fontStyle: 'bold', color: '#1a1206'
    }).setOrigin(0.5);
    this.dockHint = this.add.text(W / 2, 542, 'TAP A LINE TO BUY ONE LEVEL', {
      fontFamily: MONO, fontSize: '7px', color: GREY
    }).setOrigin(0.5);
    layer.add([this.dockAllText, this.dockMainText, this.dockHint]);

    this.placeSkins();
    this.paintSkins();
  };

  /* ---------------------------------------------------------------- paint --- */

  GameScene.prototype.dockSelect = function (id, dir) {
    this.dockSel = id;
    for (var i = 0; i < this.dockShips.length; i++) {
      if (this.dockShips[i].id === id) this.dockPage = Math.floor(i / PER_PAGE);
    }
    this.paintSkins();
    this.dockSlide(dir || 0);
  };

  GameScene.prototype.dockStep = function (dir) {
    var i, at = 0;
    for (i = 0; i < this.dockShips.length; i++) if (this.dockShips[i].id === this.dockSel) at = i;
    at = (at + dir + this.dockShips.length) % this.dockShips.length;
    this.dockSelect(this.dockShips[at].id, dir);
  };

  /** Smooth hand-off: the new ship slides in, the labels fade in. */
  GameScene.prototype.dockSlide = function (dir) {
    var sk = this.dockShip();
    var locked = !unlockedOf(sk);
    var owned = sk && LDD.skinOwned(sk.id);
    var target = locked ? 0.3 : owned ? 1 : 0.55;
    if (this.dockBig && this.dockBig.visible) {
      this.tweens.killTweensOf(this.dockBig);
      this.dockBig.x = W / 2 + dir * 74;
      this.dockBig.alpha = 0;
      this.tweens.add({
        targets: this.dockBig, x: W / 2, alpha: target,
        duration: dir ? 240 : 200, ease: 'Cubic.easeOut'
      });
    }
    var labels = [this.dockName, this.dockSub, this.dockLock];
    this.tweens.killTweensOf(labels);
    for (var i = 0; i < labels.length; i++) labels[i].setAlpha(0);
    this.tweens.add({ targets: labels, alpha: 1, duration: 220, ease: 'Cubic.easeOut' });
  };

  GameScene.prototype.dockShip = function () {
    for (var i = 0; i < this.dockShips.length; i++) {
      if (this.dockShips[i].id === this.dockSel) return this.dockShips[i];
    }
    return this.dockShips[0];
  };

  GameScene.prototype.paintSkins = function () {
    if (!this.dockG) return;
    var g = this.dockG;
    var i;
    g.clear();
    this.dockHits = [];

    var sk = this.dockShip();
    var owned = sk && LDD.skinOwned(sk.id);
    var equipped = sk && LDD.profile.equipped === sk.id;
    var unlocked = sk ? unlockedOf(sk) : true;
    var pages = Math.max(1, Math.ceil(this.dockShips.length / PER_PAGE));
    this.dockPage = Math.max(0, Math.min(pages - 1, this.dockPage || 0));

    // round back button
    g.fillStyle(C.panel, 0.95);
    g.fillCircle(30, 32, 17);
    g.lineStyle(1.4, C.orange, 0.55);
    g.strokeCircle(30, 32, 17);
    g.lineStyle(2, C.orange, 0.95);
    g.beginPath();
    g.moveTo(34, 25);
    g.lineTo(26, 32);
    g.lineTo(34, 39);
    g.strokePath();
    this.dockHits.push({ x: 12, y: 14, w: 38, h: 38, act: 'back' });

    // coin badge, gold to orange
    var cw = Math.max(62, this.dockCoins.width + 34);
    var bx = W - 14 - cw;
    g.fillGradientStyle(C.gold0, C.gold1, C.gold0, C.gold1, 0.95);
    g.fillRoundedRect(bx, 19, cw, 26, 13);
    g.lineStyle(1, 0xfff3a8, 0.6);
    g.strokeRoundedRect(bx, 19, cw, 26, 13);
    this.dockCoins.setPosition(bx + cw - 16, 32);

    // showcase arrows
    var ay = 168;
    [-1, 1].forEach(function (dir) {
      var ax = dir < 0 ? 22 : W - 22;
      g.fillStyle(C.panel, 0.9);
      g.fillCircle(ax, ay, 15);
      g.lineStyle(1.2, C.orange, 0.4);
      g.strokeCircle(ax, ay, 15);
      g.lineStyle(2, C.amber, 0.95);
      g.beginPath();
      g.moveTo(ax + 3.4 * dir, ay - 5.5);
      g.lineTo(ax - 3.4 * dir, ay);
      g.lineTo(ax + 3.4 * dir, ay + 5.5);
      g.strokePath();
      this.dockHits.push({ x: ax - 16, y: ay - 16, w: 32, h: 32, act: dir < 0 ? 'prev' : 'next' });
    }, this);

    // holo platform
    g.fillStyle(C.orange, 0.08);
    g.fillEllipse(W / 2, 238, 196, 44);
    g.fillStyle(C.orange, 0.1);
    g.fillEllipse(W / 2, 238, 140, 30);
    g.lineStyle(1.4, C.amber, 0.55);
    g.strokeEllipse(W / 2, 240, 150, 30);
    g.lineStyle(1, C.orange, 0.25);
    g.strokeEllipse(W / 2, 242, 196, 40);
    g.fillStyle(C.amber, 0.35);
    g.fillCircle(W / 2, 240, 2.4);

    // upgrade panel
    g.fillStyle(C.panel, 0.88);
    g.fillRoundedRect(14, UP_Y - 6, W - 28, 80, 10);
    g.lineStyle(1, C.orange, 0.25);
    g.strokeRoundedRect(14, UP_Y - 6, W - 28, 80, 10);

    var segW = 12, segGap = 3, segX = 108;
    for (i = 0; i < this.dockUp.length; i++) {
      var row = this.dockUp[i];
      var lvl = LDD.upgLevel(row.id);
      var price = LDD.upgPrice(row.id);
      for (var s = 0; s < 10; s++) {
        var sx = segX + s * (segW + segGap);
        var on = s < lvl;
        g.fillStyle(on ? C.orange : C.orange, on ? 0.95 : 0.12);
        g.fillRoundedRect(sx, row.y + 4, segW, 9, 3);
        g.lineStyle(1, on ? C.amber : C.orange, on ? 0.7 : 0.2);
        g.strokeRoundedRect(sx, row.y + 4, segW, 9, 3);
      }
      setEn(row.name, LABEL[row.id] || row.id.toUpperCase());
      row.price.setText(price ? LDD.fmt(price) : 'MAX')
        .setColor(price ? AMBER : GREY);
      this.dockHits.push({ x: 18, y: row.y - 2, w: W - 36, h: 22, act: 'up', arg: row.id });
    }

    // fleet cards
    for (i = 0; i < this.dockCards.length; i++) {
      var c = this.dockCards[i];
      var shown = c.page === this.dockPage;
      var own = LDD.skinOwned(c.sk.id);
      var unl = unlockedOf(c.sk);
      var on = c.sk.id === this.dockSel;
      var eq = LDD.profile.equipped === c.sk.id;
      c.name.setVisible(shown);
      c.state.setVisible(shown);
      if (!shown) {
        var hidden = this.dockArt[c.sk.id];
        if (hidden) hidden.setVisible(false);
        continue;
      }
      g.fillStyle(C.panel, 0.9);
      g.fillRoundedRect(c.x0, ROW_Y, CARD_W, CARD_H, 9);
      if (on) {
        g.fillStyle(C.orange, 0.14);
        g.fillRoundedRect(c.x0, ROW_Y, CARD_W, CARD_H, 9);
      }
      g.lineStyle(on ? 1.8 : 1, on ? C.orange : C.orange, on ? 1 : 0.22);
      g.strokeRoundedRect(c.x0, ROW_Y, CARD_W, CARD_H, 9);

      var tex = LDD.shipKey(c.sk.id);
      var img = this.dockArt[c.sk.id];
      if (tex && this.textures.exists(tex)) {
        if (!img) {
          img = this.add.image(0, 0, tex).setFrame(0);
          this.skinsLayer.add(img);
          this.dockArt[c.sk.id] = img;
        }
        img.setTexture(tex).setFrame(0)
          .setPosition(c.x0 + CARD_W / 2, ROW_Y + 26)
          .setDisplaySize(40, 40)
          .setAlpha(own && unl ? 1 : 0.24)
          .setVisible(true);
        if (unl) img.clearTint();
        else img.setTint(0x20262c);
      } else {
        if (img) img.setVisible(false);
        g.fillStyle(c.sk.body, own ? 0.9 : 0.3);
        g.fillCircle(c.x0 + CARD_W / 2, ROW_Y + 26, 12);
        g.lineStyle(1.4, c.sk.core, own ? 0.9 : 0.3);
        g.strokeCircle(c.x0 + CARD_W / 2, ROW_Y + 26, 16);
      }

      c.state.setText(eq ? 'EQUIPPED' : !unl ? 'G' + (c.sk.galaxy || 1)
        : own ? 'LVL ' + (c.sk.tier || 7)
        : c.sk.showroom ? 'AD' : (cost(c.sk) ? cost(c.sk) + ' C' : 'FREE'))
        .setColor(eq ? ORANGE : unl ? (own ? AMBER : '#c9a35a') : '#ff9a3c');
      this.dockHits.push({ x: c.x0, y: ROW_Y, w: CARD_W, h: CARD_H, act: 'ship', arg: c.sk.id });
    }

    // page dots
    var dotsW = pages * 12 - 6;
    for (i = 0; i < pages; i++) {
      var dx = W / 2 - dotsW / 2 + i * 12 + 3;
      var active = i === this.dockPage;
      g.fillStyle(active ? C.orange : C.orange, active ? 1 : 0.22);
      g.fillCircle(dx, 448, active ? 3.2 : 2.2);
      this.dockHits.push({ x: dx - 6, y: 440, w: 12, h: 16, act: 'page', arg: i });
    }
    this.dockPageText.setText((this.dockPage + 1) + ' / ' + pages);

    // UPGRADE ALL
    var allPrice = LDD.dockAllPrice();
    var canAll = allPrice > 0;
    g.fillGradientStyle(0x2a2018, 0x2a2018, 0x1c1712, 0x1c1712, 1);
    g.fillRoundedRect(W / 2 - 125, 462, 250, 28, 12);
    g.lineStyle(1.2, C.orange, canAll ? 0.6 : 0.2);
    g.strokeRoundedRect(W / 2 - 125, 462, 250, 28, 12);
    this.dockAllText.setText(canAll ? 'UPGRADE ALL \u2022 ' + LDD.fmt(allPrice) : 'ALL MAXED')
      .setColor(canAll ? AMBER : GREY);
    this.dockHits.push({ x: W / 2 - 125, y: 462, w: 250, h: 28, act: 'all' });

    // main action button
    var label, live = true;
    if (!owned) {
      if (!unlocked) {
        label = 'LOCKED \u2022 GALAXY ' + (sk.galaxy || 1);
        live = false;
      } else if (sk.showroom && !reached(sk)) {
        label = 'LOCKED \u2022 REACH LVL ' + sk.unlockLevel;
        live = false;
      } else {
        label = 'UNLOCK SHIP \u2022 ' + (cost(sk) ? LDD.fmt(cost(sk)) : 'FREE');
      }
    } else if (!equipped) {
      label = 'EQUIP SHIP';
    } else {
      label = 'MAXED & EQUIPPED';
      live = false;
    }
    g.fillGradientStyle(C.gold0, C.gold1, C.gold0, C.gold1, live ? 0.95 : 0.18);
    g.fillRoundedRect(W / 2 - 125, 498, 250, 32, 14);
    g.lineStyle(1.2, live ? 0xffd27a : C.orange, live ? 0.9 : 0.22);
    g.strokeRoundedRect(W / 2 - 125, 498, 250, 32, 14);
    this.dockMainText.setText(label)
      .setColor(live ? '#1a1206' : GREY);
    if (live) this.dockHits.push({ x: W / 2 - 125, y: 498, w: 250, h: 32, act: 'main' });

    // texts
    this.dockCoins.setText(LDD.fmt(LDD.profile.coins));
    setEn(this.dockTitle, 'HANGAR');
    this.dockTitle2.setPosition(58 + this.dockTitle.width + 6, 26);
    this.dockName.setText(sk.name);
    this.dockSub.setText(
      (sk.tier ? 'TIER ' + sk.tier + '  \u00B7  ' : '') +
      'HP +' + (sk.hull || 0) + '  \u00B7  WPN x' + (sk.shots || 1) +
      (owned || !unlocked ? '' : '  \u00B7  ' + (cost(sk) ? cost(sk) + ' C' : 'FREE'))
    );
    this.dockLock.setText(unlocked ? '' : 'LOCKED \u00B7 GALAXY ' + (sk.galaxy || 1))
      .setVisible(!unlocked);

    // big picture: webp when loaded, drawn ring otherwise
    var bigTex = LDD.shipKey(sk.id);
    if (bigTex && this.textures.exists(bigTex)) {
      this.dockBig.setTexture(bigTex).setFrame(0)
        .setDisplaySize(170, 170)
        .setPosition(W / 2, this.dockBigBase)
        .setAlpha(!unlocked ? 0.3 : owned ? 1 : 0.55)
        .setVisible(true);
      if (unlocked) this.dockBig.clearTint();
      else this.dockBig.setTint(0x141a20);
      this.dockFloat = this.dockBig;
    } else {
      this.dockBig.setVisible(false);
      this.dockFloat = null;
      g.fillStyle(sk.body, unlocked ? 0.85 : 0.22);
      g.fillCircle(W / 2, this.dockBigBase, 52);
      g.lineStyle(2, sk.core, unlocked ? 0.9 : 0.3);
      g.strokeCircle(W / 2, this.dockBigBase, 62);
    }

    // big lock mark over the dim picture
    this.dockLockG.clear();
    if (!unlocked) lockIcon(this.dockLockG, W / 2, 170, 2.6, C.amber);
  };

  /* ----------------------------------------------------------------- open --- */

  GameScene.prototype.setSkinsVisible = function (on) {
    if (this.skinsLayer) this.skinsLayer.setVisible(on);
  };

  GameScene.prototype.hideSkins = function () {
    this.skinsOpen = false;
    if (this.skinsLayer) this.setSkinsVisible(false);
  };

  GameScene.prototype.openSkins = function () {
    if (this.settingsOpen && this.closeSettings) this.closeSettings();
    if (this.helpOpen && this.hideHelp) this.hideHelp();
    this.helpOpen = false;
    if (this.helpLayer) this.helpLayer.setVisible(false);
    if (this.introCard && this.closeIntro) this.closeIntro();
    this.showMenu();
    this.skinsOpen = true;
    if (LDD.ensureSkinUnlocked) LDD.ensureSkinUnlocked();
    this.dockSel = LDD.profile.equipped;
    for (var i = 0; i < this.dockShips.length; i++) {
      if (this.dockShips[i].id === this.dockSel) this.dockPage = Math.floor(i / PER_PAGE);
    }
    if (this.menuLayer) this.menuLayer.setVisible(false);
    this.setButtons(false);
    this.paintSkins();
    this.setSkinsVisible(true);
    if (this.topIcons) this.topIcons.setVisible(false);
    if (this.gTop) this.gTop.clear();
  };

  GameScene.prototype.closeSkins = function () {
    this.hideSkins();
    this.setButtons(true);
    this.showMenu();
    if (this.menuLayer) this.menuLayer.setVisible(true);
    this.refreshMenu();
  };

  GameScene.prototype.placeSkins = function () {
    if (this.skinsLayer) this.skinsLayer.y = this.uiOff;
  };

  /* ---------------------------------------------------------------- input --- */

  GameScene.prototype.clickSkins = function (p) {
    var py = p.y - this.uiOff;
    for (var i = 0; i < this.dockHits.length; i++) {
      var h = this.dockHits[i];
      if (p.x >= h.x && p.x <= h.x + h.w && py >= h.y && py <= h.y + h.h) {
        this.dockAct(h);
        return;
      }
    }
  };

  GameScene.prototype.dockAct = function (h) {
    var sk = this.dockShip();
    if (h.act === 'back') {
      LDD.audio.ui();
      this.closeSkins();
      return;
    }
    if (h.act === 'prev' || h.act === 'next') {
      LDD.audio.ui();
      this.dockStep(h.act === 'prev' ? -1 : 1);
      return;
    }
    if (h.act === 'page') {
      LDD.audio.ui();
      this.dockPage = h.arg;
      this.paintSkins();
      return;
    }
    if (h.act === 'ship') {
      LDD.audio.ui();
      this.dockSelect(h.arg);
      return;
    }
    if (h.act === 'up') {
      this.dockBuyUp(h.arg);
      return;
    }
    if (h.act === 'all') {
      this.dockBuyAll();
      return;
    }
    if (h.act === 'main') {
      this.dockMain(sk);
    }
  };

  GameScene.prototype.dockBuyUp = function (id) {
    var price = LDD.upgPrice(id);
    if (!price) {
      LDD.audio.close();
      this.showPopup(W / 2, 470 + this.uiOff, 'MAX LEVEL', C.grey);
      return;
    }
    if (!LDD.buyUpgrade(id)) {
      LDD.audio.close();
      this.showPopup(W / 2, 470 + this.uiOff, 'NEED ' + LDD.fmt(price - LDD.profile.coins) + ' MORE', C.orange);
      return;
    }
    LDD.audio.power();
    if (this.mode !== 'play') this.shieldMax = LDD.shieldMax();
    this.paintSkins();
  };

  GameScene.prototype.dockBuyAll = function () {
    var price = LDD.dockAllPrice();
    if (!price) {
      LDD.audio.close();
      this.showPopup(W / 2, 470 + this.uiOff, 'ALL LINES MAXED', C.grey);
      return;
    }
    if (!LDD.buyDockAll()) {
      LDD.audio.close();
      this.showPopup(W / 2, 470 + this.uiOff, 'NEED ' + LDD.fmt(price - LDD.profile.coins) + ' MORE', C.orange);
      return;
    }
    LDD.audio.power();
    if (this.mode !== 'play') this.shieldMax = LDD.shieldMax();
    this.paintSkins();
  };

  GameScene.prototype.dockMain = function (sk) {
    if (!sk) return;
    if (!unlockedOf(sk)) {
      LDD.audio.close();
      this.showPopup(W / 2, 470 + this.uiOff,
        'LOCKED \u00B7 GALAXY ' + (sk.galaxy || 1), C.orange);
      return;
    }
    var owned = LDD.skinOwned(sk.id);
    if (owned) {
      if (LDD.profile.equipped === sk.id) return;
      LDD.equipSkin(sk.id);
      this.applySkin();
      LDD.audio.ui();
      this.paintSkins();
      this.showPopup(W / 2, 470 + this.uiOff, sk.name + ' READY', C.orange);
      return;
    }
    if (sk.showroom && !reached(sk)) {
      LDD.audio.close();
      this.showPopup(W / 2, 470 + this.uiOff, 'REACH LEVEL ' + sk.unlockLevel, C.orange);
      return;
    }
    var price = cost(sk);
    if (!price) {
      LDD.unlockSkin(sk.id);
      LDD.equipSkin(sk.id);
      this.applySkin();
      LDD.audio.coin();
      this.paintSkins();
      this.showPopup(W / 2, 470 + this.uiOff, sk.name + ' UNLOCKED', C.orange);
      return;
    }
    if (LDD.profile.coins < price) {
      LDD.audio.close();
      this.showPopup(W / 2, 470 + this.uiOff, 'NEED ' + LDD.fmt(price - LDD.profile.coins) + ' MORE', C.orange);
      return;
    }
    if (LDD.buySkin(sk.id)) {
      this.applySkin();
      LDD.audio.coin();
      this.paintSkins();
      this.showPopup(W / 2, 470 + this.uiOff, sk.name + ' UNLOCKED', C.orange);
    }
  };

  /* --------------------------------------------------------------- float --- */

  // the first-run help card must not open on top of the dock
  var baseShowHelp = GameScene.prototype.showHelp;
  if (baseShowHelp) {
    GameScene.prototype.showHelp = function () {
      if (this.skinsOpen) return;
      baseShowHelp.apply(this, arguments);
    };
  }

  var baseUpdateDock = GameScene.prototype.update;
  GameScene.prototype.update = function (time, delta) {
    baseUpdateDock.call(this, time, delta);
    if (this.skinsOpen && this.dockFloat && this.dockFloat.visible) {
      var bob = Math.sin((time / 3000) * Math.PI * 2) * 9;
      this.dockFloat.setY(this.dockBigBase + bob);
    }
  };
})(window.LDD);
