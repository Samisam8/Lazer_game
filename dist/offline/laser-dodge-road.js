/* ============================================================================
 *  LASER DODGE & DASH — the space highway
 *  An endless vertical track: glowing edge rails, moving lane markers, a
 *  three-layer starfield, drifting debris and a slow passing planet. All of
 *  it is plain Graphics redrawn every frame, so it scales to any window.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var ROAD = LDD.ROAD;
  var COL = LDD.COL;
  var GameScene = LDD.GameScene;

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  GameScene.prototype.buildRoad = function () {
    this.gRoad = this.add.graphics().setDepth(0);
    this.scroll = 0;

    this.stars = [];
    var counts = [34, 26, 18];
    for (var layer = 0; layer < 3; layer++) {
      for (var i = 0; i < counts[layer]; i++) {
        this.stars.push({
          x: rand(0, W),
          y: rand(0, this.H),
          sp: 20 + layer * 46 + rand(0, 16),
          s: 0.9 + layer * 0.7 + rand(0, 0.8),
          a: 0.18 + layer * 0.18 + rand(0, 0.2)
        });
      }
    }

    this.streaks = [];
    for (var k = 0; k < 12; k++) {
      this.streaks.push({
        x: rand(ROAD.x + 8, ROAD.right - 8),
        y: rand(0, this.H),
        len: rand(30, 110),
        sp: rand(240, 520),
        a: rand(0.04, 0.12)
      });
    }

    this.rocks = [];
    for (var r = 0; r < 5; r++) {
      this.rocks.push({
        x: Math.random() < 0.5 ? rand(2, ROAD.x - 2) : rand(ROAD.right + 2, W - 2),
        y: rand(0, this.H),
        rad: rand(5, 13),
        sp: rand(70, 150),
        rot: rand(0, 6.28),
        spin: rand(-1.4, 1.4),
        pts: this.rockShape()
      });
    }

    this.planet = {
      x: rand(W * 0.3, W * 0.7),
      y: -140,
      rad: rand(46, 74),
      sp: rand(10, 18),
      hue: Math.random() < 0.5 ? COL.violet : COL.magenta
    };

    this.nebA = this.add.image(W * 0.25, this.H * 0.25, 'glow')
      .setScale(5.5).setTint(COL.cyan).setAlpha(0.07)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(0);
    this.nebB = this.add.image(W * 0.8, this.H * 0.7, 'glow')
      .setScale(6.0).setTint(COL.magenta).setAlpha(0.06)
      .setBlendMode(Phaser.BlendModes.ADD).setDepth(0);
  };

  GameScene.prototype.rockShape = function () {
    var pts = [];
    var n = 6;
    for (var i = 0; i < n; i++) {
      var a = (i / n) * Math.PI * 2;
      var r = rand(0.68, 1.05);
      pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
    return pts;
  };

  GameScene.prototype.resizeRoad = function () {
    if (this.nebA) this.nebA.setPosition(W * 0.25, this.H * 0.25);
    if (this.nebB) this.nebB.setPosition(W * 0.8, this.H * 0.7);
  };

  GameScene.prototype.updateRoad = function (dt) {
    var active = this.mode === 'play' && !this.paused;
    var speed = active ? (this.power.slow > 0 ? 0.62 : 1) : 0.4;
    this.scroll += dt * 210 * speed;

    var i, s;
    for (i = 0; i < this.stars.length; i++) {
      s = this.stars[i];
      s.y += s.sp * dt * speed * (active ? 1 : 0.5);
      if (s.y > this.H + 4) {
        s.y = -4;
        s.x = rand(0, W);
      }
    }

    for (i = 0; i < this.streaks.length; i++) {
      s = this.streaks[i];
      s.y += s.sp * dt * speed;
      if (s.y - s.len > this.H) {
        s.y = -s.len;
        s.x = rand(ROAD.x + 8, ROAD.right - 8);
        s.len = rand(24, 110);
      }
    }

    for (i = 0; i < this.rocks.length; i++) {
      var r = this.rocks[i];
      r.y += r.sp * dt * speed;
      r.rot += r.spin * dt;
      if (r.y - r.rad * 2 > this.H) {
        r.y = -r.rad * 2;
        r.x = Math.random() < 0.5 ? rand(2, ROAD.x - 2) : rand(ROAD.right + 2, W - 2);
        r.rad = rand(5, 13);
        r.pts = this.rockShape();
      }
    }

    var p = this.planet;
    p.y += p.sp * dt * speed;
    if (p.y - p.rad > this.H) {
      p.y = -p.rad * 2;
      p.x = rand(W * 0.25, W * 0.75);
      p.rad = rand(40, 74);
      p.hue = Math.random() < 0.5 ? COL.violet : COL.magenta;
    }

    this.drawRoad();
  };

  GameScene.prototype.drawRoad = function () {
    var g = this.gRoad;
    var H = this.H;
    var i;

    g.clear();
    // keep the galaxy background visible behind the play field
    g.fillStyle(0x02030a, 0.35);
    g.fillRect(0, 0, W, H);

    // ---- faint cyan grid --------------------------------------------------
    g.lineStyle(1, 0x2ff3ff, 0.06);
    for (var gx = 0; gx <= W; gx += 40) g.lineBetween(gx, 0, gx, H);
    for (var gy = 0; gy <= H; gy += 40) g.lineBetween(0, gy, W, gy);

    // ---- distant planet with rings ---------------------------------------
    var p = this.planet;
    g.fillStyle(p.hue, 0.10);
    g.fillCircle(p.x, p.y, p.rad * 1.25);
    g.fillStyle(p.hue, 0.16);
    g.fillCircle(p.x, p.y, p.rad);
    g.lineStyle(1.5, p.hue, 0.28);
    g.strokeCircle(p.x, p.y, p.rad);
    // rings
    g.lineStyle(2, p.hue, 0.35);
    g.strokeEllipse(p.x, p.y, p.rad * 3.4, p.rad * 0.9);
    g.lineStyle(1, p.hue, 0.2);
    g.strokeEllipse(p.x, p.y, p.rad * 4.0, p.rad * 1.1);

    // ---- small moon -------------------------------------------------------
    var mx = W * 0.82;
    var my = H * 0.16;
    g.fillStyle(0xcfd8e3, 0.18);
    g.fillCircle(mx, my, 11);
    g.fillStyle(0x8a96a6, 0.25);
    g.fillCircle(mx - 3, my - 2, 3);
    g.fillCircle(mx + 4, my + 2, 2);

    // ---- corner brackets --------------------------------------------------
    g.lineStyle(1.4, 0x2ff3ff, 0.5);
    var cb = 18;
    // top left
    g.lineBetween(6, 6, 6 + cb, 6);
    g.lineBetween(6, 6, 6, 6 + cb);
    // top right
    g.lineBetween(W - 6, 6, W - 6 - cb, 6);
    g.lineBetween(W - 6, 6, W - 6, 6 + cb);
    // bottom left
    g.lineBetween(6, H - 6, 6 + cb, H - 6);
    g.lineBetween(6, H - 6, 6, H - 6 - cb);
    // bottom right
    g.lineBetween(W - 6, H - 6, W - 6 - cb, H - 6);
    g.lineBetween(W - 6, H - 6, W - 6, H - 6 - cb);

    // ---- small hexagons ---------------------------------------------------
    function hex(cx, cy, r) {
      g.beginPath();
      for (var i = 0; i < 6; i++) {
        var a = (i / 6) * Math.PI * 2;
        var x = cx + Math.cos(a) * r;
        var y = cy + Math.sin(a) * r;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.closePath();
      g.strokePath();
    }
    g.lineStyle(1, 0x2ff3ff, 0.25);
    hex(W * 0.18, H * 0.3, 9);
    hex(W * 0.78, H * 0.55, 7);
    hex(W * 0.25, H * 0.75, 6);

    // ---- starfield --------------------------------------------------------
    for (i = 0; i < this.stars.length; i++) {
      var s = this.stars[i];
      g.fillStyle(0xdff6ff, s.a);
      g.fillRect(s.x, s.y, s.s, s.s * 2.2);
    }

    // ---- ground under the track ------------------------------------------
    g.fillStyle(0x050b16, 0.5);
    g.fillRect(0, 0, ROAD.x, H);
    g.fillRect(ROAD.right, 0, W - ROAD.right, H);

    g.fillStyle(0x07101d, 0.45);
    g.fillRect(ROAD.x, 0, ROAD.w, H);

    // scrolling plates give the road its forward motion
    var plate = 150;
    var off = this.scroll % plate;
    g.lineStyle(1, 0x2ff3ff, 0.055);
    for (var y = -plate + off; y < H + plate; y += plate) {
      g.lineBetween(ROAD.x + 2, y, ROAD.right - 2, y);
    }

    // faint inner glow down the centre of the track
    g.fillStyle(0x2ff3ff, 0.028);
    g.fillRect(ROAD.x + ROAD.w * 0.28, 0, ROAD.w * 0.44, H);

    // ---- lane markers -----------------------------------------------------
    var dash = 30;
    var gap = 44;
    var step = dash + gap;
    var laneOff = this.scroll % step;
    for (var l = 1; l < ROAD.lanes; l++) {
      var lx = ROAD.x + (ROAD.w * l) / ROAD.lanes;
      g.lineStyle(2, 0x9fe9ff, 0.13);
      for (var ly = -step + laneOff; ly < H + step; ly += step) {
        g.lineBetween(lx, ly, lx, ly + dash);
      }
    }

    // ---- speed streaks ----------------------------------------------------
    for (i = 0; i < this.streaks.length; i++) {
      var st = this.streaks[i];
      g.lineStyle(1.4, 0xdff6ff, st.a);
      g.lineBetween(st.x, st.y, st.x, st.y - st.len);
    }

    // ---- edge rails -------------------------------------------------------
    var hot = this.fever && this.mode === 'play';
    var accent = hot ? COL.magenta : COL.cyan;
    var pulse = 0.72 + 0.28 * Math.sin(this.now / 340);

    g.lineStyle(18, accent, 0.05 * pulse);
    g.lineBetween(ROAD.x, 0, ROAD.x, H);
    g.lineBetween(ROAD.right, 0, ROAD.right, H);
    g.lineStyle(7, accent, 0.16 * pulse);
    g.lineBetween(ROAD.x, 0, ROAD.x, H);
    g.lineBetween(ROAD.right, 0, ROAD.right, H);
    g.lineStyle(2.5, accent, 0.75 * pulse);
    g.lineBetween(ROAD.x, 0, ROAD.x, H);
    g.lineBetween(ROAD.right, 0, ROAD.right, H);
    g.lineStyle(1, 0xffffff, 0.35 * pulse);
    g.lineBetween(ROAD.x, 0, ROAD.x, H);
    g.lineBetween(ROAD.right, 0, ROAD.right, H);

    // chevrons on the outside of each rail, sliding down
    var chStep = 62;
    var chOff = this.scroll % chStep;
    g.lineStyle(2, accent, 0.3);
    for (var cy = -chStep + chOff; cy < H + chStep; cy += chStep) {
      g.lineBetween(ROAD.x - 3, cy + 12, ROAD.x - 12, cy);
      g.lineBetween(ROAD.right + 3, cy + 12, ROAD.right + 12, cy);
    }

    // ---- debris rocks at the edges ---------------------------------------
    for (i = 0; i < this.rocks.length; i++) {
      var r = this.rocks[i];
      if (r.x > ROAD.x - 4 && r.x < ROAD.right + 4) continue;
      g.fillStyle(0x18293d, 0.9);
      g.fillStyle(0x1b2c40, 0.95);
      g.beginPath();
      g.moveTo(r.x + r.pts[0].x * r.rad, r.y + r.pts[0].y * r.rad);
      for (var k = 1; k < r.pts.length; k++) {
        g.lineTo(r.x + r.pts[k].x * r.rad, r.y + r.pts[k].y * r.rad);
      }
      g.closePath();
      g.fillPath();
      g.lineStyle(1, 0x33556b, 0.8);
      g.strokePath();
    }
  };
})(window.LDD);
