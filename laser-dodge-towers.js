/* ============================================================================
 *  LASER DODGE & DASH — tower maps for the ten galaxies
 *  Twelve tower shapes live here. Galaxies 1-10 each take one different tower;
 *  the two left over stay in LDD.TOWER_RESERVE for later galaxies.
 *  Every shape is procedural: nodes climb a spine, the art is drawn in code.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var BOSS_Y = 150;
  var TOP = 202;
  var BOTTOM = 538;

  var TOWERS = [
    { id: 1, name: 'STEPPED ELECTROMAGNETIC RINGS TOWER', style: 'stepped', galaxy: 1, span: 0.9 },
    { id: 2, name: 'CRYSTAL PRISM SPIRAL TOWER', style: 'crystal', galaxy: 6, span: 0.85 },
    { id: 3, name: 'ORBITAL SPACE ELEVATOR SPIRE', style: 'spire', galaxy: 0, span: 0.35 },
    { id: 4, name: 'VORTEX GRAVITY SPIRAL', style: 'vortex', galaxy: 5, span: 0.95 },
    { id: 5, name: 'SOLAR PLASMA CONDUIT', style: 'plasma', galaxy: 2, span: 0.8 },
    { id: 6, name: 'CYBER CIRCUIT MATRIX', style: 'circuit', galaxy: 10, span: 0.95 },
    { id: 7, name: 'ASTEROID CHAIN ASCENSION', style: 'asteroid', galaxy: 7, span: 0.85 },
    { id: 8, name: 'QUANTUM WORMHOLE RINGS', style: 'wormhole', galaxy: 8, span: 0.85 },
    { id: 9, name: 'CONSTELLATION STARLIGHT HELIX', style: 'constellation', galaxy: 9, span: 0.9 },
    { id: 10, name: 'PLASMA RAILGUN ACCELERATOR', style: 'railgun', galaxy: 4, span: 0.7 },
    { id: 11, name: 'BIOLUMINESCENT ALIEN SPORE TOWER', style: 'spore', galaxy: 3, span: 0.9 },
    { id: 12, name: 'CHRONO TIME-WARP PENDULUM', style: 'chrono', galaxy: 0, span: 1.0 }
  ];

  LDD.TOWERS = TOWERS;

  LDD.TOWER_RESERVE = TOWERS.filter(function (t) { return !t.galaxy; });

  LDD.towerForGalaxy = function (g) {
    for (var i = 0; i < TOWERS.length; i++) {
      if (TOWERS[i].galaxy === g) return TOWERS[i];
    }
    return TOWERS[9];
  };

  /* ---------------------------------------------------------------- shape --- */

  function shapeOf(style, t, tier) {
    switch (style) {
      case 'stepped': return (tier % 2 ? 1 : -1) * 0.85;
      case 'crystal': return Math.sin(t * Math.PI * 4) * 0.85;
      case 'spire': return Math.sin(t * Math.PI * 2) * 0.3;
      case 'vortex': return Math.sin(t * Math.PI * 5) * 0.9;
      case 'plasma': return Math.sin(t * Math.PI * 3) * 0.75;
      case 'circuit': return ((tier % 4) < 2 ? -1 : 1) * 0.92;
      case 'asteroid': return Math.sin(t * Math.PI * 2.6 + 0.6) * 0.8;
      case 'wormhole': return Math.cos(t * Math.PI * 4) * 0.82;
      case 'constellation': return Math.sin(t * Math.PI * 3 + 0.4) * 0.85;
      case 'railgun': return Math.sin(t * Math.PI * 6) * 0.62;
      case 'spore': return Math.sin(t * Math.PI * 2.2) * 0.9;
      case 'chrono': return Math.sin(t * Math.PI * 3.5) * 0.95;
      default: return Math.sin(t * Math.PI * 3) * 0.8;
    }
  }

  /* --------------------------------------------------------------- layout --- */

  LDD.towerLayout = function (tower, count) {
    var W = LDD.W;
    var paired = count > 10;
    var tiers = paired ? Math.ceil(count / 2) : Math.max(1, count);
    var nodeR = paired ? 11 : 14;
    var span = (paired ? 100 : 114) * (tower && tower.span ? tower.span : 1);
    var off = paired ? 36 : 0;
    var nodes = [];
    for (var i = 0; i < count; i++) {
      var tier = paired ? Math.floor(i / 2) : i;
      var t = tiers > 1 ? tier / (tiers - 1) : 0;
      var s = shapeOf(tower ? tower.style : 'constellation', t, tier);
      var y = BOTTOM - t * (BOTTOM - TOP);
      var x = W / 2 + s * span + (paired ? (i % 2 === 0 ? -off : off) : 0);
      nodes.push({
        x: Math.round(Math.max(44, Math.min(W - 44, x))),
        y: Math.round(y),
        r: nodeR,
        tier: tier
      });
    }
    return { nodes: nodes, boss: { x: W / 2, y: BOSS_Y, r: 26 } };
  };

  /* ----------------------------------------------------------------- art ---- */

  function band(g, x, y0, y1, w, color, a) {
    g.fillStyle(color, a);
    g.fillRect(x - w / 2, y0, w, y1 - y0);
  }

  function gear(g, cx, cy, r, teeth, color, a) {
    g.lineStyle(2, color, a);
    g.strokeCircle(cx, cy, r);
    for (var i = 0; i < teeth; i++) {
      var ang = (Math.PI * 2 * i) / teeth;
      g.lineBetween(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r,
        cx + Math.cos(ang) * (r + 5), cy + Math.sin(ang) * (r + 5));
    }
    g.fillStyle(color, a * 0.45);
    g.fillCircle(cx, cy, Math.max(2, r * 0.22));
  }

  function drawArt(g, tower, lay, acc, soft) {
    var W = LDD.W;
    var cx = W / 2;
    var nodes = lay.nodes;
    var i, n, k, t, y, x;

    if (tower.style === 'stepped') {
      // glowing electromagnetic core column
      band(g, cx, BOSS_Y, BOTTOM + 16, 52, acc, 0.05);
      band(g, cx, BOSS_Y, BOTTOM + 16, 26, acc, 0.1);
      band(g, cx, BOSS_Y, BOTTOM + 16, 6, soft, 0.28);
      for (k = -1; k <= 1; k++) {
        g.lineStyle(1, soft, k === 0 ? 0.32 : 0.14);
        g.lineBetween(cx + k * 19, BOSS_Y, cx + k * 19, BOTTOM + 16);
      }
      // one stepped ring per floor, wide enough to hold the paired nodes
      var drawn = {};
      for (i = 0; i < nodes.length; i++) {
        n = nodes[i];
        if (drawn[n.tier]) continue;
        drawn[n.tier] = 1;
        var ringW = n.tier % 2 ? 78 : 92;
        g.lineStyle(2, acc, 0.3);
        g.strokeEllipse(cx, n.y + 7, ringW * 2, 17);
        g.lineStyle(1, soft, 0.16);
        g.strokeEllipse(cx, n.y + 7, ringW * 2 + 12, 26);
        g.lineStyle(1.4, soft, 0.2);
        g.lineBetween(cx - ringW, n.y + 7, cx + ringW, n.y + 7);
      }
      // stepped rails that carry the pairs
      g.lineStyle(2, acc, 0.18);
      for (i = 0; i + 1 < nodes.length; i += 2) {
        g.lineBetween(nodes[i].x, nodes[i].y, nodes[i + 1].x, nodes[i + 1].y);
      }
    } else if (tower.style === 'crystal') {
      band(g, cx, BOSS_Y, BOTTOM + 10, 22, acc, 0.13);
      band(g, cx, BOSS_Y, BOTTOM + 10, 5, soft, 0.3);
      for (i = 0; i < nodes.length; i++) {
        n = nodes[i];
        var ang = i * 2.399;
        var sx = n.x + Math.cos(ang) * 24;
        var sy = n.y + Math.sin(ang) * 13;
        var sz = 10 + (i % 3) * 4;
        g.fillStyle(acc, 0.45);
        g.fillTriangle(sx, sy - sz, sx - sz * 0.6, sy + sz * 0.6, sx + sz * 0.6, sy + sz * 0.6);
        g.lineStyle(1.2, soft, 0.65);
        g.strokeTriangle(sx, sy - sz, sx - sz * 0.6, sy + sz * 0.6, sx + sz * 0.6, sy + sz * 0.6);
      }
    } else if (tower.style === 'spire') {
      band(g, cx, BOSS_Y, BOTTOM + 16, 34, acc, 0.16);
      g.lineStyle(1.5, soft, 0.35);
      g.lineBetween(cx - 17, BOSS_Y, cx - 17, BOTTOM + 16);
      g.lineBetween(cx + 17, BOSS_Y, cx + 17, BOTTOM + 16);
      for (y = BOTTOM; y > BOSS_Y + 10; y -= 18) {
        g.lineStyle(1, acc, 0.2);
        g.lineBetween(cx - 17, y, cx + 17, y - 18);
        g.lineBetween(cx - 17, y - 18, cx + 17, y);
      }
      for (i = 0; i < nodes.length; i++) {
        n = nodes[i];
        band(g, n.x, n.y - 3, n.y + 3, 34, acc, 0.28);
        g.lineStyle(1, soft, 0.3);
        g.lineBetween(n.x, n.y, cx, n.y);
      }
    } else if (tower.style === 'vortex') {
      for (k = 0; k < 2; k++) {
        for (t = 0; t <= 1; t += 0.012) {
          var ra = t * Math.PI * 7 + k * Math.PI;
          var rr = 14 + t * 128;
          x = cx + Math.cos(ra) * rr;
          y = BOTTOM - t * (BOTTOM - BOSS_Y);
          g.fillStyle(t < 0.5 ? acc : soft, 0.16);
          g.fillCircle(x, y, 2.4);
        }
      }
      band(g, cx, BOSS_Y + 20, BOTTOM, 8, soft, 0.12);
    } else if (tower.style === 'plasma') {
      for (k = 0; k < 2; k++) {
        var width = k === 0 ? 20 : 6;
        var alpha = k === 0 ? 0.12 : 0.42;
        g.lineStyle(width, k === 0 ? acc : soft, alpha);
        var prev = null;
        for (t = 0; t <= 1.001; t += 0.02) {
          x = cx + Math.sin(t * Math.PI * 3) * 58;
          y = BOTTOM - t * (BOTTOM - BOSS_Y);
          if (prev) g.lineBetween(prev.x, prev.y, x, y);
          prev = { x: x, y: y };
        }
      }
      g.fillStyle(acc, 0.18);
      g.fillEllipse(cx, BOSS_Y + 6, 66, 20);
    } else if (tower.style === 'circuit') {
      var buses = [cx - 76, cx + 76];
      for (k = 0; k < 2; k++) {
        g.lineStyle(2, acc, 0.22);
        g.lineBetween(buses[k], BOSS_Y + 10, buses[k], BOTTOM + 10);
      }
      for (i = 0; i < nodes.length; i++) {
        n = nodes[i];
        var bus = n.x < cx ? buses[0] : buses[1];
        g.lineStyle(1.4, soft, 0.26);
        g.lineBetween(n.x, n.y, bus, n.y);
        g.fillStyle(acc, 0.35);
        g.fillRect(bus - 4, n.y - 4, 8, 8);
      }
      g.lineStyle(1, soft, 0.16);
      for (y = BOSS_Y + 26; y < BOTTOM; y += 34) {
        g.lineBetween(cx - 20, y, cx + 20, y);
      }
    } else if (tower.style === 'asteroid') {
      for (i = 0; i < nodes.length; i++) {
        n = nodes[i];
        var ar = 9 + (i % 4) * 4;
        var ax = n.x + Math.cos(i * 1.7) * 30;
        var ay = n.y + Math.sin(i * 1.3) * 22;
        g.fillStyle(acc, 0.16);
        g.fillCircle(ax, ay, ar);
        g.lineStyle(1, soft, 0.22);
        g.strokeCircle(ax, ay, ar);
      }
      g.lineStyle(1.6, soft, 0.2);
      for (i = 0; i < nodes.length - 1; i++) {
        g.lineBetween(nodes[i].x, nodes[i].y, nodes[i + 1].x, nodes[i + 1].y);
      }
    } else if (tower.style === 'wormhole') {
      for (i = 0; i < 9; i++) {
        t = i / 8;
        var wy = BOSS_Y + 10 + t * (BOTTOM - BOSS_Y - 10);
        var ww = 34 + t * 190;
        g.lineStyle(2, i % 2 ? soft : acc, 0.22 - t * 0.1);
        g.strokeEllipse(cx, wy, ww, ww * 0.26);
      }
      band(g, cx, BOSS_Y + 20, BOTTOM, 6, soft, 0.2);
    } else if (tower.style === 'constellation') {
      g.lineStyle(1.6, acc, 0.55);
      for (i = 0; i < nodes.length - 1; i++) {
        g.lineBetween(nodes[i].x, nodes[i].y, nodes[i + 1].x, nodes[i + 1].y);
      }
      g.lineStyle(1, soft, 0.15);
      for (i = 0; i < nodes.length; i += 2) {
        if (nodes[i + 2]) g.lineBetween(nodes[i].x, nodes[i].y, nodes[i + 2].x, nodes[i + 2].y);
      }
      for (i = 0; i < nodes.length; i++) {
        n = nodes[i];
        g.fillStyle(soft, 0.16);
        g.fillCircle(n.x, n.y, n.r + 7);
        g.fillStyle(0xffffff, 0.5);
        g.fillCircle(n.x + Math.cos(i * 2.3) * 30, n.y + Math.sin(i * 2.9) * 26, 1.4);
      }
    } else if (tower.style === 'railgun') {
      g.lineStyle(3, acc, 0.25);
      g.lineBetween(cx - 30, BOSS_Y + 8, cx - 30, BOTTOM + 10);
      g.lineBetween(cx + 30, BOSS_Y + 8, cx + 30, BOTTOM + 10);
      g.lineStyle(1.4, soft, 0.3);
      for (y = BOSS_Y + 20; y < BOTTOM; y += 12) {
        g.strokeEllipse(cx, y, 84, 16);
      }
      g.fillStyle(acc, 0.3);
      g.fillCircle(cx, BOSS_Y + 2, 18);
      g.lineStyle(2, soft, 0.5);
      g.strokeCircle(cx, BOSS_Y + 2, 24);
    } else if (tower.style === 'spore') {
      for (i = 0; i < nodes.length; i++) {
        n = nodes[i];
        var bend = (n.x < cx ? -1 : 1) * (30 + (i % 3) * 12);
        var px = cx, py = BOTTOM + 8;
        for (k = 1; k <= 10; k++) {
          t = k / 10;
          var bx = (1 - t) * (1 - t) * cx + 2 * (1 - t) * t * (cx + bend) + t * t * n.x;
          var by = (1 - t) * (1 - t) * py + 2 * (1 - t) * t * (n.y + 60) + t * t * n.y;
          g.fillStyle(acc, 0.22);
          g.fillCircle(bx, by, 2.6);
        }
        g.fillStyle(soft, 0.14);
        g.fillCircle(n.x, n.y, n.r + 10);
      }
    } else {
      for (i = 0; i < nodes.length; i += 2) {
        n = nodes[i];
        gear(g, n.x, n.y, 15, 8, acc, 0.3);
        if (nodes[i + 1]) gear(g, nodes[i + 1].x, nodes[i + 1].y, 11, 8, soft, 0.2);
      }
      g.lineStyle(2, soft, 0.22);
      g.lineBetween(cx, BOSS_Y + 14, cx, BOTTOM);
      g.lineStyle(1, acc, 0.18);
      g.strokeEllipse(cx, BOSS_Y + 30, 150, 40);
    }

    // base plinth, drawn last so it sits under the lowest node
    g.fillStyle(acc, 0.1);
    g.fillEllipse(cx, BOTTOM + 14, 210, 30);
    g.lineStyle(1.5, acc, 0.3);
    g.strokeEllipse(cx, BOTTOM + 14, 210, 30);
  }

  LDD.drawTowerArt = drawArt;
})(window.LDD);
