/* ============================================================================
 *  LASER DODGE & DASH — weapon branch
 *  After three power-ups in one run, the game stops for a short card pick:
 *  SPREAD 5 (wide, weaker) or SUPER 3 (narrow, stronger). The choice lasts
 *  until the run ends and shows in the HUD. Plain words, two big taps.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var FONT = LDD.FONT;
  var MONO = LDD.MONO;
  var GameScene = LDD.GameScene;

  var NEED = 3;

  GameScene.prototype.resetWeapon = function () {
    this.powerPicked = 0;
    this.weapon = '';
    this.weaponPick = false;
    if (this.weaponLayer) this.weaponLayer.setVisible(false);
  };

  var baseReset = GameScene.prototype.resetRun;
  GameScene.prototype.resetRun = function (daily, level) {
    baseReset.call(this, daily, level);
    this.resetWeapon();
  };

  var baseCreate = GameScene.prototype.create;
  GameScene.prototype.create = function () {
    baseCreate.call(this);
    this.weaponTag = this.add.text(140, 104, '', {
      fontFamily: MONO, fontSize: '8px', fontStyle: 'bold', color: '#9dff6b'
    }).setDepth(23).setVisible(false);
    this.buildWeaponPick();
  };

  var basePower = GameScene.prototype.applyPower;
  GameScene.prototype.applyPower = function (type) {
    basePower.call(this, type);
    if (this.mode !== 'play' || this.weapon || this.weaponPick) return;
    this.powerPicked = (this.powerPicked || 0) + 1;
    if (this.powerPicked >= NEED) this.openWeaponPick();
  };

  /* --------------------------------------------------------------- picker --- */

  GameScene.prototype.buildWeaponPick = function () {
    var self = this;
    var layer = this.add.container(0, 0).setDepth(84).setVisible(false);
    var dim = this.add.graphics();
    dim.fillStyle(0x02030a, 0.88);
    dim.fillRect(0, -1200, W, 3000);
    var head = this.add.text(W / 2, this.H * 0.3, 'CHOOSE A WEAPON', {
      fontFamily: FONT, fontSize: '24px', fontStyle: 'bold', color: '#eafcff'
    }).setOrigin(0.5);
    var sub = this.add.text(W / 2, this.H * 0.3 + 28, 'It lasts for this run.', {
      fontFamily: FONT, fontSize: '11px', color: '#9fc0d4'
    }).setOrigin(0.5);
    layer.add([dim, head, sub]);
    this.weaponLayer = layer;
    this.weaponHead = head;
    this.weaponSub = sub;

    var y = this.H * 0.46;
    this.weaponCards = [
      this.makeCard(layer, 'SPREAD 5', 'Five shots. Wide net, each one weaker.', W / 2, y, COL.orb, function () {
        self.pickWeapon('spread');
      }, 'spread'),
      this.makeCard(layer, 'SUPER 3', 'Three shots in a tight line. Stronger.', W / 2, y + 108, COL.magenta, function () {
        self.pickWeapon('super');
      }, 'super')
    ];
    layer.setVisible(false);
  };

  GameScene.prototype.makeCard = function (layer, title, desc, cx, cy, colour, fn, key) {
    var self = this;
    var g = this.add.graphics();
    var t = this.add.text(cx, cy - 12, title, {
      fontFamily: FONT, fontSize: '19px', fontStyle: 'bold', color: '#eafcff'
    }).setOrigin(0.5);
    var d = this.add.text(cx, cy + 12, desc, {
      fontFamily: FONT, fontSize: '10px', color: '#9fc0d4', align: 'center', wordWrap: { width: 250 }
    }).setOrigin(0.5);
    layer.add([g, t, d]);
    var card = { g: g, t: t, d: d, cx: cx, cy: cy, w: 300, h: 88, key: key, fn: fn };
    this.paintCard(card, colour, false);
    return card;
  };

  GameScene.prototype.paintCard = function (c, colour, hot) {
    var g = c.g;
    g.clear();
    g.fillStyle(colour, hot ? 0.2 : 0.07);
    g.fillRoundedRect(c.cx - c.w / 2 - 6, c.cy - c.h / 2 - 6, c.w + 12, c.h + 12, 20);
    g.fillStyle(hot ? 0x0e2e42 : 0x081a28, 0.97);
    g.fillRoundedRect(c.cx - c.w / 2, c.cy - c.h / 2, c.w, c.h, 14);
    g.lineStyle(2, colour, hot ? 1 : 0.75);
    g.strokeRoundedRect(c.cx - c.w / 2, c.cy - c.h / 2, c.w, c.h, 14);
  };

  GameScene.prototype.openWeaponPick = function () {
    if (this.weaponPick || this.weapon || this.mode !== 'play') return;
    this.weaponPick = true;
    this.cancelDrag();
    this.fireHeld = false;
    this.weaponLayer.setVisible(true).setAlpha(0);
    this.tweens.add({ targets: this.weaponLayer, alpha: 1, duration: 160 });
    this.audio.power();
  };

  GameScene.prototype.pickWeapon = function (key) {
    this.weapon = key;
    this.weaponPick = false;
    this.weaponLayer.setVisible(false);
    this.weaponTag.setText(key === 'spread' ? 'SPREAD 5' : 'SUPER 3')
      .setColor(key === 'spread' ? LDD.hex(COL.orb) : LDD.hex(COL.magenta))
      .setVisible(true);
    this.showPopup(W / 2, this.H * 0.52, key === 'spread' ? 'SPREAD 5' : 'SUPER 3', COL.gold);
    this.audio.mission();
    if (LDD.haptic) LDD.haptic(20);
  };

  GameScene.prototype.hitWeaponPick = function (p) {
    if (!this.weaponPick) return false;
    var py = p.y - (this.uiOff || 0);
    for (var i = 0; i < this.weaponCards.length; i++) {
      var c = this.weaponCards[i];
      if (Math.abs(p.x - c.cx) <= c.w / 2 && Math.abs(py - c.cy) <= c.h / 2) {
        this.audio.ui();
        c.fn();
        return true;
      }
    }
    return true;
  };

  var baseCreate2 = GameScene.prototype.create;
  GameScene.prototype.create = function () {
    baseCreate2.call(this);
    var self = this;
    this.input.on('pointerdown', function (p) {
      if (self.hitWeaponPick(p)) return;
    });
    this.weaponLayer.setPosition(0, this.uiOff);
  };

  /* ---------------------------------------------------------------- fire --- */

  var baseShoot = GameScene.prototype.tryShoot;
  GameScene.prototype.tryShoot = function (rateScale) {
    if (this.mode !== 'play' || this.fireCd > 0) return;
    if (!this.weapon) return baseShoot.call(this, rateScale);

    var scale = rateScale || 1;
    this.fireCd = LDD.fireCooldown() * scale;
    var y = this.ship.y - 22;
    var spd = LDD.BULLET_SPD;
    var i, ox;

    if (this.weapon === 'spread') {
      for (i = -2; i <= 2; i++) {
        ox = i * 11;
        this.shots.push({ x: this.ship.x + ox, y: y, vx: i * 55, vy: -spd * 0.92 });
      }
    } else {
      this.shots.push({ x: this.ship.x, y: y, vx: 0, vy: -spd * 1.12 });
      this.shots.push({ x: this.ship.x - 5, y: y + 8, vx: 0, vy: -spd });
      this.shots.push({ x: this.ship.x + 5, y: y + 8, vx: 0, vy: -spd });
    }
    this.sparkBurst.explode(2, this.ship.x, y);
    this.audio.shoot();
  };

  var baseUpdate = GameScene.prototype.update;
  GameScene.prototype.update = function (time, delta) {
    if (this.weaponPick) return;
    baseUpdate.call(this, time, delta);
  };

  var baseRender = GameScene.prototype.renderHud;
  GameScene.prototype.renderHud = function () {
    baseRender.call(this);
    if (!this.weaponTag) return;
    this.weaponTag.setVisible(!!this.weapon && this.mode === 'play' && this.hudOn);
  };

  var baseLayout = GameScene.prototype.layout;
  GameScene.prototype.layout = function () {
    baseLayout.call(this);
    if (this.weaponLayer) this.weaponLayer.setPosition(0, this.uiOff);
    if (this.weaponHead) this.weaponHead.setPosition(W / 2, this.H * 0.3);
    if (this.weaponSub) this.weaponSub.setPosition(W / 2, this.H * 0.3 + 28);
    if (this.weaponCards) {
      var y = this.H * 0.46;
      for (var i = 0; i < this.weaponCards.length; i++) {
        var c = this.weaponCards[i];
        var ny = y + i * 108;
        c.cy = ny;
        c.t.setY(ny - 12);
        c.d.setY(ny + 12);
      }
    }
  };
})(window.LDD);
