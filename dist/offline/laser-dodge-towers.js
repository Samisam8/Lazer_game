/* ============================================================================
 *  LASER DODGE & DASH — one tower for each galaxy
 *  Ten towers (plus two in reserve) live here. Every tower draws its static
 *  art once and then moves a few small parts from update(time), so the map
 *  never rebuilds graphics while playing.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var BOSS_Y = 150;
  var TOP = 202;
  var BOTTOM = 538;

  var TOWERS = [
    { id: 1, name: 'STEPPED ELECTROMAGNETIC RINGS TOWER', style: 'stepped', galaxy: 1, span: 0.9 },
    { id: 2, name: 'CRYSTAL PRISM SPIRAL TOWER', style: 'crystal', galaxy: 2, span: 0.85 },
    { id: 3, name: 'ORBITAL SPACE ELEVATOR SPIRE', style: 'spire', galaxy: 3, span: 0.4 },
    { id: 4, name: 'VORTEX GRAVITY SPIRAL', style: 'vortex', galaxy: 4, span: 0.95 },
    { id: 5, name: 'SOLAR PLASMA CONDUIT', style: 'plasma', galaxy: 5, span: 0.8 },
    { id: 6, name: 'CYBER CIRCUIT MATRIX', style: 'circuit', galaxy: 6, span: 0.95 },
    { id: 7, name: 'ASTEROID CHAIN ASCENSION', style: 'asteroid', galaxy: 7, span: 0.85 },
    { id: 8, name: 'QUANTUM WORMHOLE RINGS', style: 'wormhole', galaxy: 8, span: 0.85 },
    { id: 9, name: 'CONSTELLATION STARLIGHT HELIX', style: 'constellation', galaxy: 9, span: 0.9 },
    { id: 10, name: 'PLASMA RAILGUN ACCELERATOR', style: 'railgun', galaxy: 10, span: 0.7 },
    { id: 11, name: 'BIOLUMINESCENT ALIEN SPORE TOWER', style: 'spore', galaxy: 0, span: 0.9 },
    { id: 12, name: 'CHRONO TIME-WARP PENDULUM', style: 'chrono', galaxy: 0, span: 1.0 }
  ];

  LDD.TOWERS = TOWERS;
  LDD.TOWER_RESERVE = TOWERS.filter(function (t) { return !t.galaxy; });

  LDD.towerForGalaxy = function (g) {
    for (var i = 0; i < TOWERS.length; i++) {
      if (TOWERS[i].galaxy === g) return TOWERS[i];
    }
    return TOWERS[0];
  };

  /* ---------------------------------------------------------------- shape --- */

  function shapeOf(style, t, tier) {
    switch (style) {
      case 'stepped': return (tier % 2 ? 1 : -1) * 0.85;
      case 'crystal': return Math.cos(t * Math.PI * 4 + 0.4) * 0.85;
      case 'spire': return Math.sin(t * Math.PI * 2) * 0.22;
      case 'vortex': return Math.cos(t * Math.PI * 5) * 0.9;
      case 'plasma': return Math.sin(t * Math.PI * 3) * 0.75;
      case 'circuit': return ((tier % 4) < 2 ? -1 : 1) * 0.92;
      case 'asteroid': return Math.sin(t * Math.PI * 2.6 + 0.6) * 0.8;
      case 'wormhole': return Math.cos(t * Math.PI * 4) * 0.82;
      case 'constellation': return Math.sin(t * Math.PI * 3 + 0.4) * 0.85;
      case 'railgun': return Math.sin(t * Math.PI * 6) * 0.55;
      case 'spore': return Math.sin(t * Math.PI * 2.2) * 0.9;
      case 'chrono': return Math.sin(t * Math.PI * 3.5) * 0.95;
      default: return Math.sin(t * Math.PI * 3) * 0.8;
    }
  }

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

  /* -------------------------------------------------------------- helpers --- */

  function addG(scene, c) {
    var g = scene.add.graphics();
    c.add(g);
    return g;
  }

  function ring(scene, c, x, y, w, h, color, alpha, lw) {
    var e = scene.add.ellipse(x, y, w, h, 0x000000, 0);
    e.setStrokeStyle(lw || 2, color, alpha === undefined ? 0.35 : alpha);
    c.add(e);
    return e;
  }

  function dot(scene, c, x, y, r, color, alpha) {
    var o = scene.add.circle(x, y, r, color, alpha === undefined ? 0.8 : alpha);
    c.add(o);
    return o;
  }

  function plinth(g, cx, acc) {
    g.fillStyle(acc, 0.1);
    g.fillEllipse(cx, BOTTOM + 14, 210, 30);
    g.lineStyle(1.5, acc, 0.3);
    g.strokeEllipse(cx, BOTTOM + 14, 210, 30);
  }

  /* ============================================================== towers === */

  var STYLES = {};

  /* 1 — stepped electromagnetic rings */
  STYLES.stepped = function (scene, c, lay, acc, soft) {
    var cx = LDD.W / 2;
    var g = addG(scene, c);
    var i, tier = {}, rings = [];

    g.fillStyle(acc, 0.05); g.fillRect(cx - 26, BOSS_Y, 52, BOTTOM + 16 - BOSS_Y);
    g.fillStyle(acc, 0.1); g.fillRect(cx - 13, BOSS_Y, 26, BOTTOM + 16 - BOSS_Y);
    g.fillStyle(soft, 0.26); g.fillRect(cx - 3, BOSS_Y, 6, BOTTOM + 16 - BOSS_Y);
    g.lineStyle(1, soft, 0.14);
    g.lineBetween(cx - 19, BOSS_Y, cx - 19, BOTTOM + 16);
    g.lineBetween(cx + 19, BOSS_Y, cx + 19, BOTTOM + 16);
    plinth(g, cx, acc);

    for (i = 0; i < lay.nodes.length; i++) {
      var n = lay.nodes[i];
      if (tier[n.tier]) continue;
      tier[n.tier] = 1;
      var w = n.tier % 2 ? 160 : 188;
      g.lineStyle(1.2, soft, 0.16);
      g.lineBetween(cx - w / 2, n.y + 7, cx + w / 2, n.y + 7);
      rings.push({
        a: ring(scene, c, cx, n.y + 7, w, 17, acc, 0.28, 2),
        b: ring(scene, c, cx, n.y + 7, w + 12, 26, soft, 0.14, 1),
        ph: i * 0.55
      });
    }
    var halo = ring(scene, c, cx, BOSS_Y + 2, 82, 82, soft, 0.3, 2);
    var core = dot(scene, c, cx, BOSS_Y + 2, 5, soft, 0.5);

    return function (t) {
      var s = t / 1000;
      for (var k = 0; k < rings.length; k++) {
        var a = 0.2 + 0.12 * Math.sin(s * 1.6 + rings[k].ph);
        rings[k].a.setStrokeStyle(2, acc, a);
        rings[k].b.setStrokeStyle(1, soft, a * 0.5);
      }
      halo.setScale(1 + 0.05 * Math.sin(s * 2));
      core.setAlpha(0.35 + 0.2 * Math.sin(s * 3));
    };
  };

  /* 2 — crystal prism spiral */
  STYLES.crystal = function (scene, c, lay, acc, soft) {
    var cx = LDD.W / 2;
    var g = addG(scene, c);
    var i, n, shards = [];

    g.fillStyle(acc, 0.12); g.fillRect(cx - 12, BOSS_Y, 24, BOTTOM - BOSS_Y + 10);
    g.fillStyle(soft, 0.1); g.fillRect(cx - 4, BOSS_Y, 8, BOTTOM - BOSS_Y + 10);
    plinth(g, cx, acc);

    for (i = 0; i < lay.nodes.length; i++) {
      n = lay.nodes[i];
      var ang = i * 2.399;
      var sx = n.x + Math.cos(ang) * 26;
      var sy = n.y + Math.sin(ang) * 14;
      var sz = 8 + (i % 3) * 4;
      var tri = scene.add.triangle(sx, sy, 0, -sz, -sz * 0.62, sz * 0.6, sz * 0.62, sz * 0.6, acc, 0.3);
      tri.setStrokeStyle(1, soft, 0.5);
      c.add(tri);
      shards.push({ o: tri, y0: sy, ph: i * 0.9 });
    }
    var boss = scene.add.triangle(cx, BOSS_Y, 0, -24, -16, 16, 16, 16, 0xbe123c, 0.35);
    boss.setStrokeStyle(2, 0xfb7185, 0.7);
    c.add(boss);
    var aura = ring(scene, c, cx, BOSS_Y, 78, 62, 0xfb7185, 0.25, 2);

    return function (t) {
      var s = t / 1000;
      for (var k = 0; k < shards.length; k++) {
        var sh = shards[k];
        sh.o.y = sh.y0 + Math.sin(s * 1.4 + sh.ph) * 3;
        sh.o.rotation = Math.sin(s * 0.6 + sh.ph) * 0.25;
      }
      boss.setScale(1 + 0.04 * Math.sin(s * 2.2));
      aura.setScale(1 + 0.06 * Math.sin(s * 2.2));
    };
  };

  /* 3 — orbital space elevator spire */
  STYLES.spire = function (scene, c, lay, acc, soft) {
    var cx = LDD.W / 2;
    var g = addG(scene, c);
    var i, lights = [], flows = [];

    g.fillStyle(0x1e293b, 0.9); g.fillRect(cx - 18, BOSS_Y, 36, BOTTOM - BOSS_Y + 16);
    g.fillStyle(0x38bdf8, 0.22); g.fillRect(cx - 6, BOSS_Y + 6, 12, BOTTOM - BOSS_Y + 2);
    g.lineStyle(1.4, 0x7dd3fc, 0.4);
    g.lineBetween(cx - 18, BOSS_Y, cx - 18, BOTTOM + 16);
    g.lineBetween(cx + 18, BOSS_Y, cx + 18, BOTTOM + 16);
    for (i = 0; i < 7; i++) {
      var by = BOSS_Y + 24 + i * ((BOTTOM - BOSS_Y) / 7);
      g.fillStyle(0x475569, 0.85); g.fillRect(cx - 24, by, 48, 7);
      g.fillStyle(0x94a3b8, 0.35); g.fillRect(cx - 24, by, 48, 1.5);
    }
    // base frame
    g.fillStyle(0x0b1520, 0.9);
    g.fillPoints([{ x: cx - 44, y: BOTTOM + 20 }, { x: cx + 44, y: BOTTOM + 20 },
      { x: cx + 26, y: BOTTOM - 6 }, { x: cx - 26, y: BOTTOM - 6 }], true);
    g.lineStyle(1.4, 0x38bdf8, 0.4); g.strokePoints([{ x: cx - 44, y: BOTTOM + 20 }, { x: cx + 44, y: BOTTOM + 20 },
      { x: cx + 26, y: BOTTOM - 6 }, { x: cx - 26, y: BOTTOM - 6 }], true);
    // orbital station
    g.fillStyle(0x334155, 0.95);
    g.fillPoints([{ x: cx - 34, y: BOSS_Y - 6 }, { x: cx + 34, y: BOSS_Y - 6 },
      { x: cx + 22, y: BOSS_Y + 20 }, { x: cx - 22, y: BOSS_Y + 20 }], true);
    g.lineStyle(1.6, 0x7dd3fc, 0.5);
    g.strokePoints([{ x: cx - 34, y: BOSS_Y - 6 }, { x: cx + 34, y: BOSS_Y - 6 },
      { x: cx + 22, y: BOSS_Y + 20 }, { x: cx - 22, y: BOSS_Y + 20 }], true);
    g.fillStyle(0x94a3b8, 0.5); g.fillEllipse(cx, BOSS_Y - 6, 54, 18);

    for (i = 0; i < 4; i++) {
      lights.push(dot(scene, c, cx - 24 + i * 16, BOSS_Y + 14, 2.2, 0xef4444, 0.8));
    }
    for (i = 0; i < 4; i++) {
      flows.push({ o: dot(scene, c, cx, BOTTOM - 20, 2, 0x7dd3fc, 0.7), ph: i * 0.25 });
    }
    // arms out to the nodes
    for (i = 0; i < lay.nodes.length; i++) {
      var n = lay.nodes[i];
      g.lineStyle(4, 0x334155, 0.7);
      g.lineBetween(cx, n.y, n.x, n.y);
      g.lineStyle(1.4, 0x38bdf8, 0.35);
      g.lineBetween(cx, n.y, n.x, n.y);
    }

    return function (t) {
      var s = t / 1000;
      for (var k = 0; k < lights.length; k++) {
        lights[k].setAlpha(0.35 + 0.55 * Math.abs(Math.sin(s * 1.4 + k)));
      }
      for (var f = 0; f < flows.length; f++) {
        var p = (s * 0.18 + flows[f].ph) % 1;
        flows[f].o.y = BOTTOM - p * (BOTTOM - BOSS_Y - 30);
        flows[f].o.setAlpha(0.15 + 0.6 * (1 - p));
      }
    };
  };

  /* 4 — vortex gravity spiral */
  STYLES.vortex = function (scene, c, lay, acc, soft) {
    var cx = LDD.W / 2;
    var g = addG(scene, c);
    var i, orbs = [];

    // energy cone
    g.fillStyle(acc, 0.08);
    g.fillPoints([{ x: cx - 5, y: BOTTOM }, { x: cx + 5, y: BOTTOM },
      { x: cx + 16, y: BOSS_Y + 8 }, { x: cx - 16, y: BOSS_Y + 8 }], true);
    g.lineStyle(1.2, soft, 0.22);
    g.lineBetween(cx - 5, BOTTOM, cx - 16, BOSS_Y + 8);
    g.lineBetween(cx + 5, BOTTOM, cx + 16, BOSS_Y + 8);

    // helix strands
    var k, t, strand;
    for (strand = 0; strand < 2; strand++) {
      g.lineStyle(1.8, strand ? acc : soft, strand ? 0.3 : 0.22);
      for (k = 0; k < 44; k++) {
        var t0 = k / 44, t1 = (k + 1) / 44;
        var a0 = t0 * Math.PI * 6 + strand * Math.PI;
        var a1 = t1 * Math.PI * 6 + strand * Math.PI;
        var r0 = 26 - t0 * 12, r1 = 26 - t1 * 12;
        g.lineBetween(cx + Math.cos(a0) * r0, BOTTOM - t0 * (BOTTOM - BOSS_Y - 30),
          cx + Math.cos(a1) * r1, BOTTOM - t1 * (BOTTOM - BOSS_Y - 30));
      }
    }
    plinth(g, cx, acc);
    // vortex mouth
    g.fillStyle(0x0a0414, 0.9); g.fillEllipse(cx, BOSS_Y + 2, 90, 34);
    g.lineStyle(2, 0xfb7185, 0.5); g.strokeEllipse(cx, BOSS_Y + 2, 90, 34);
    for (i = 0; i < 4; i++) {
      var arm = ring(scene, c, cx, BOSS_Y + 2, 88, 36, i % 2 ? 0xe11d48 : 0xfb7185, 0.25, 2);
      arm.setRotation(i * 0.5);
      orbs.push(arm);
    }
    var core = dot(scene, c, cx, BOSS_Y + 2, 4, 0xfda4af, 0.8);

    return function (t) {
      var s = t / 1000;
      for (var q = 0; q < orbs.length; q++) orbs[q].rotation = q * 0.5 + s * (0.35 + q * 0.12);
      core.setAlpha(0.5 + 0.35 * Math.sin(s * 3));
    };
  };

  /* 5 — solar plasma conduit */
  STYLES.plasma = function (scene, c, lay, acc, soft) {
    var cx = LDD.W / 2;
    var g = addG(scene, c);
    var i, sparks = [];

    g.fillStyle(0xf97316, 0.1); g.fillRect(cx - 42, BOSS_Y + 10, 84, BOTTOM - BOSS_Y);
    g.fillStyle(0xfbbf24, 0.08); g.fillRect(cx - 18, BOSS_Y + 10, 36, BOTTOM - BOSS_Y);
    g.fillStyle(0xfef08a, 0.16); g.fillRect(cx - 3, BOSS_Y + 14, 6, BOTTOM - BOSS_Y - 10);

    // crown
    g.fillStyle(0x291512, 0.95); g.fillEllipse(cx, BOSS_Y, 76, 30);
    g.lineStyle(2, 0xfb923c, 0.55); g.strokeEllipse(cx, BOSS_Y, 76, 30);
    for (i = 0; i < 7; i++) {
      var a = Math.PI + (i / 6) * Math.PI;
      g.fillStyle(0xdc2626, 0.5);
      g.fillTriangle(cx + Math.cos(a) * 36, BOSS_Y + Math.sin(a) * 14,
        cx + Math.cos(a) * 54, BOSS_Y + Math.sin(a) * 30,
        cx + Math.cos(a + 0.12) * 36, BOSS_Y + Math.sin(a + 0.12) * 14);
    }
    plinth(g, cx, 0xf97316);
    for (i = 0; i < 10; i++) {
      sparks.push({ o: dot(scene, c, cx + (i % 2 ? 1 : -1) * (8 + (i % 3) * 6), BOTTOM - (i * 22) % 300, 1.8, i > 6 ? 0xef4444 : 0xfde047, 0.7), ph: i / 10 });
    }
    var glow = ring(scene, c, cx, BOSS_Y, 68, 34, 0xfb923c, 0.2, 2);

    return function (t) {
      var s = t / 1000;
      for (var k = 0; k < sparks.length; k++) {
        var p = (s * 0.25 + sparks[k].ph) % 1;
        sparks[k].o.y = BOTTOM - p * (BOTTOM - BOSS_Y - 20);
        sparks[k].o.setAlpha(0.1 + 0.7 * (1 - p));
      }
      glow.setScale(1 + 0.08 * Math.sin(s * 2.4));
    };
  };

  /* 6 — cyber circuit matrix */
  STYLES.circuit = function (scene, c, lay, acc, soft) {
    var cx = LDD.W / 2;
    var g = addG(scene, c);
    var i, pulses = [];

    // board grid
    g.lineStyle(1, acc, 0.08);
    for (i = 0; i < 10; i++) {
      g.lineBetween(40 + i * 36, BOSS_Y - 10, 40 + i * 36, BOTTOM + 20);
      g.lineBetween(30, BOSS_Y - 10 + i * 40, LDD.W - 30, BOSS_Y - 10 + i * 40);
    }
    g.fillStyle(0x0a1420, 0.9); g.fillRect(cx - 28, BOSS_Y, 56, BOTTOM - BOSS_Y + 14);
    g.lineStyle(2.5, acc, 0.4); g.lineBetween(cx, BOSS_Y, cx, BOTTOM + 14);
    for (i = 0; i < 4; i++) {
      g.lineStyle(1.2, soft, 0.2);
      g.lineBetween(cx - 18 + i * 12, BOSS_Y, cx - 18 + i * 12, BOTTOM + 14);
    }
    // pcb traces to the nodes
    for (i = 0; i < lay.nodes.length; i++) {
      var n = lay.nodes[i];
      var midX = (cx + n.x) / 2;
      g.lineStyle(1.6, acc, 0.35);
      g.lineBetween(cx, n.y, midX, n.y);
      g.lineBetween(midX, n.y, midX, n.y + (i % 2 ? -6 : 6));
      g.lineBetween(midX, n.y + (i % 2 ? -6 : 6), n.x, n.y);
    }
    g.fillStyle(0xfb7185, 0.35); g.fillRect(cx - 32, BOSS_Y - 4, 64, 12);
    g.lineStyle(1.4, 0xfb7185, 0.6); g.strokeRect(cx - 32, BOSS_Y - 4, 64, 12);
    plinth(g, cx, acc);

    for (i = 0; i < 8; i++) pulses.push({ o: dot(scene, c, cx - 18 + (i % 4) * 12, BOTTOM, 2, i > 5 ? 0xfb7185 : 0x7dd3fc, 0.8), ph: i / 8 });
    var scan = scene.add.rectangle(cx, BOTTOM, 64, 8, 0xfb7185, 0.16);
    c.add(scan);

    return function (t) {
      var s = t / 1000;
      for (var k = 0; k < pulses.length; k++) {
        var p = (s * 0.22 + pulses[k].ph) % 1;
        pulses[k].o.y = BOTTOM - p * (BOTTOM - BOSS_Y - 10);
        pulses[k].o.setAlpha(0.15 + 0.7 * (1 - p));
      }
      scan.y = BOSS_Y + ((s * 40) % (BOTTOM - BOSS_Y));
      scan.setAlpha(0.1 + 0.1 * Math.sin(s * 3));
    };
  };

  /* 7 — asteroid chain ascension */
  STYLES.asteroid = function (scene, c, lay, acc, soft) {
    var cx = LDD.W / 2;
    var g = addG(scene, c);
    var i, rocks = [];

    g.fillStyle(0x38bdf8, 0.06); g.fillEllipse(cx, 350, 190, 320);
    g.fillStyle(0x0284c7, 0.05); g.fillEllipse(cx, 350, 120, 280);

    // chain links between nodes
    for (i = 0; i < lay.nodes.length - 1; i++) {
      var a = lay.nodes[i], b = lay.nodes[i + 1];
      var steps = Math.max(2, Math.round(Math.hypot(b.x - a.x, b.y - a.y) / 18));
      g.lineStyle(1.2, soft, 0.18);
      g.lineBetween(a.x, a.y, b.x, b.y);
      for (var s2 = 1; s2 < steps; s2++) {
        var lx = a.x + (b.x - a.x) * (s2 / steps);
        var ly = a.y + (b.y - a.y) * (s2 / steps);
        g.lineStyle(1, acc, 0.3);
        g.strokeEllipse(lx, ly, 9, 5);
      }
    }
    // rocks at each node
    for (i = 0; i < lay.nodes.length; i++) {
      var n = lay.nodes[i];
      var pts = [];
      for (var k = 0; k < 8; k++) {
        var ang = (k / 8) * Math.PI * 2;
        var rr = n.r + 8 + ((i * 7 + k * 5) % 6) - 3;
        pts.push({ x: n.x + Math.cos(ang) * rr, y: n.y + Math.sin(ang) * rr * 0.72 });
      }
      g.fillStyle(0x23293d, 0.55);
      g.fillPoints(pts, true);
      g.lineStyle(1.2, 0x475569, 0.5);
      g.strokePoints(pts, true);
    }
    // boss rock
    g.fillStyle(0x1a0e08, 0.95); g.fillEllipse(cx, BOSS_Y, 84, 44);
    g.lineStyle(2, 0xf97316, 0.55); g.strokeEllipse(cx, BOSS_Y, 84, 44);
    g.lineStyle(1.4, 0xef4444, 0.45);
    g.lineBetween(cx - 20, BOSS_Y + 10, cx - 4, BOSS_Y - 4);
    g.lineBetween(cx - 4, BOSS_Y - 4, cx + 12, BOSS_Y + 8);
    plinth(g, cx, acc);

    for (i = 0; i < 5; i++) {
      var rd = 3 + (i % 3) * 2;
      rocks.push({ o: dot(scene, c, 50 + i * 74, 120 + (i * 97) % 400, rd, 0x64748b, 0.35), y0: 120 + (i * 97) % 400, ph: i * 0.8 });
    }
    return function (t) {
      var s = t / 1000;
      for (var q = 0; q < rocks.length; q++) {
        rocks[q].o.y = rocks[q].y0 + Math.sin(s * 0.8 + rocks[q].ph) * 6;
        rocks[q].o.rotation = s * 0.2 + rocks[q].ph;
      }
    };
  };

  /* 8 — quantum wormhole rings */
  STYLES.wormhole = function (scene, c, lay, acc, soft) {
    var cx = LDD.W / 2;
    var g = addG(scene, c);
    var i, gyros = [], orbs = [];

    g.fillStyle(0x6366f1, 0.09);
    g.fillPoints([{ x: cx - 13, y: BOTTOM }, { x: cx + 13, y: BOTTOM },
      { x: cx + 6, y: 360 }, { x: cx + 14, y: TOP }, { x: cx - 14, y: TOP },
      { x: cx - 6, y: 360 }], true);
    g.lineStyle(1.2, 0x38bdf8, 0.22);
    g.lineBetween(cx, BOTTOM, cx, TOP);
    g.lineStyle(1, 0xa855f7, 0.16);
    g.lineBetween(cx - 9, BOTTOM, cx - 11, TOP);
    g.lineBetween(cx + 9, BOTTOM, cx + 11, TOP);
    plinth(g, cx, acc);

    var heights = [0.28, 0.52, 0.74];
    var cols = [0x38bdf8, 0xa855f7, 0x7dd3fc];
    for (i = 0; i < 3; i++) {
      var y = BOTTOM - heights[i] * (BOTTOM - TOP);
      var gy = ring(scene, c, cx, y, 112 - i * 10, 44 - i * 4, cols[i], 0.3, 2);
      gyros.push({ o: gy, tilt: i === 1 ? 0.25 : -0.18, sp: 0.25 + i * 0.15 });
      orbs.push({ o: dot(scene, c, cx, y, 2.6, cols[i], 0.85), y: y, r: (112 - i * 10) / 2, ph: i * 2 });
    }
    // gate
    for (i = 0; i < 3; i++) {
      var gr = ring(scene, c, cx, BOSS_Y, 52 + i * 26, 24 + i * 12, 0xf43f5e, 0.3, 2);
      gyros.push({ o: gr, tilt: 0, sp: (i % 2 ? -1 : 1) * (0.2 + i * 0.15) });
    }
    g.fillStyle(0x0a0414, 0.85); g.fillEllipse(cx, BOSS_Y, 32, 14);
    g.lineStyle(1.4, 0xfb7185, 0.6); g.strokeEllipse(cx, BOSS_Y, 32, 14);

    return function (t) {
      var s = t / 1000;
      for (var k = 0; k < gyros.length; k++) {
        gyros[k].o.rotation = gyros[k].tilt + s * gyros[k].sp;
      }
      for (var o = 0; o < orbs.length; o++) {
        var a = s * 0.9 + orbs[o].ph;
        orbs[o].o.x = cx + Math.cos(a) * orbs[o].r;
        orbs[o].o.y = orbs[o].y + Math.sin(a) * 8;
      }
    };
  };

  /* 9 — constellation starlight helix */
  STYLES.constellation = function (scene, c, lay, acc, soft) {
    var cx = LDD.W / 2;
    var g = addG(scene, c);
    var i, stars = [], beads = [];

    g.fillStyle(0xfbbf24, 0.05); g.fillEllipse(cx, 350, 190, 290);
    g.fillStyle(0x8b5cf6, 0.05); g.fillEllipse(cx, 380, 130, 240);

    // constellation lines through the nodes
    for (i = 0; i < lay.nodes.length - 1; i++) {
      g.lineStyle(1.4, i % 2 ? 0xfacc15 : 0x7dd3fc, 0.35);
      g.lineBetween(lay.nodes[i].x, lay.nodes[i].y, lay.nodes[i + 1].x, lay.nodes[i + 1].y);
    }
    // double helix
    var strand, k;
    for (strand = 0; strand < 2; strand++) {
      g.lineStyle(1.6, strand ? 0xc4b5fd : 0xbae6fd, strand ? 0.35 : 0.4);
      for (k = 0; k < 40; k++) {
        var t0 = k / 40, t1 = (k + 1) / 40;
        var a0 = t0 * Math.PI * 8 + strand * Math.PI;
        var a1 = t1 * Math.PI * 8 + strand * Math.PI;
        var r0 = 24 - t0 * 6, r1 = 24 - t1 * 6;
        g.lineBetween(cx + Math.sin(a0) * r0, BOTTOM - t0 * (BOTTOM - TOP),
          cx + Math.sin(a1) * r1, BOTTOM - t1 * (BOTTOM - TOP));
      }
    }
    // supernova at the top
    g.fillStyle(0xfb7185, 0.12); g.fillCircle(cx, BOSS_Y, 34);
    g.lineStyle(2, 0xfb7185, 0.5); g.strokeCircle(cx, BOSS_Y, 30);
    var ringTop = ring(scene, c, cx, BOSS_Y, 84, 28, 0xfda4af, 0.25, 1.5);
    ringTop.setRotation(0.3);
    plinth(g, cx, 0xfbbf24);

    for (i = 0; i < lay.nodes.length; i++) {
      var n = lay.nodes[i];
      stars.push({ o: dot(scene, c, n.x, n.y, 1.6, 0xffffff, 0.5), ph: i * 0.7 });
      beads.push({ o: dot(scene, c, n.x, n.y, 1.2, 0xfef9c3, 0.6), ph: i });
    }
    var flare = dot(scene, c, cx, BOSS_Y, 5, 0xfff1f2, 0.9);

    return function (t) {
      var s = t / 1000;
      for (var q = 0; q < stars.length; q++) {
        stars[q].o.setAlpha(0.25 + 0.4 * Math.abs(Math.sin(s * 1.3 + stars[q].ph)));
      }
      for (var b = 0; b < beads.length; b++) {
        var y = BOTTOM - ((s * 30 + beads[b].ph * 30) % (BOTTOM - TOP));
        beads[b].o.y = y;
        beads[b].o.x = LDD.W / 2 + Math.sin(y * 0.05 + s) * 18;
      }
      flare.setScale(1 + 0.25 * Math.sin(s * 3.2));
      ringTop.setScale(1 + 0.05 * Math.sin(s * 2));
    };
  };

  /* 10 — plasma railgun accelerator */
  STYLES.railgun = function (scene, c, lay, acc, soft) {
    var cx = LDD.W / 2;
    var g = addG(scene, c);
    var i, coils = [], pulses = [];

    // base
    g.fillStyle(0x1e293b, 0.95);
    g.fillPoints([{ x: cx - 44, y: BOTTOM + 22 }, { x: cx + 44, y: BOTTOM + 22 },
      { x: cx + 26, y: BOTTOM - 8 }, { x: cx - 26, y: BOTTOM - 8 }], true);
    g.lineStyle(1.6, 0x475569, 0.7);
    g.strokePoints([{ x: cx - 44, y: BOTTOM + 22 }, { x: cx + 44, y: BOTTOM + 22 },
      { x: cx + 26, y: BOTTOM - 8 }, { x: cx - 26, y: BOTTOM - 8 }], true);
    g.fillStyle(0x38bdf8, 0.25);
    g.fillRect(cx - 20, BOTTOM + 4, 12, 8);
    g.fillRect(cx + 8, BOTTOM + 4, 12, 8);

    // glass tube
    g.fillStyle(0x0284c7, 0.12); g.fillRect(cx - 15, BOSS_Y + 18, 30, BOTTOM - BOSS_Y - 18);
    g.fillStyle(0x7dd3fc, 0.18); g.fillRect(cx - 6, BOSS_Y + 18, 12, BOTTOM - BOSS_Y - 18);
    g.lineStyle(1.4, 0x7dd3fc, 0.4);
    g.lineBetween(cx - 15, BOSS_Y + 18, cx - 15, BOTTOM);
    g.lineBetween(cx + 15, BOSS_Y + 18, cx + 15, BOTTOM);

    // accelerator coils
    for (i = 0; i < 7; i++) {
      var y = BOSS_Y + 40 + i * ((BOTTOM - BOSS_Y - 50) / 6);
      var coil = ring(scene, c, cx, y, 52, 16, i === 6 ? 0xef4444 : 0x64748b, 0.45, 6);
      coil.setRotation(-0.22);
      coils.push(coil);
    }
    // turret
    g.fillStyle(0x334155, 0.98); g.fillEllipse(cx, BOSS_Y, 76, 28);
    g.lineStyle(1.6, 0x94a3b8, 0.5); g.strokeEllipse(cx, BOSS_Y, 76, 28);
    g.lineStyle(2, 0xef4444, 0.4); g.strokeEllipse(cx, BOSS_Y, 60, 20);

    var barrel = scene.add.graphics();
    barrel.fillStyle(0x475569, 0.95);
    barrel.fillRect(0, -6, 54, 12);
    barrel.fillStyle(0x64748b, 0.9);
    barrel.fillRect(8, -10, 12, 20);
    barrel.fillStyle(0x38bdf8, 0.4);
    barrel.fillRect(18, -3, 30, 6);
    barrel.lineStyle(1.4, 0x94a3b8, 0.6);
    barrel.strokeRect(0, -6, 54, 12);
    var turret = scene.add.container(cx, BOSS_Y - 2, [barrel]);
    turret.rotation = -0.38;
    c.add(turret);
    var muzzle = dot(scene, c, cx + 40, BOSS_Y - 24, 3, 0xef4444, 0.8);

    for (i = 0; i < 6; i++) {
      pulses.push({ o: scene.add.rectangle(cx, BOTTOM, 24, 5, 0x7dd3fc, 0.55), ph: i / 6 });
      c.add(pulses[i].o);
    }
    plinth(g, cx, acc);

    return function (t) {
      var s = t / 1000;
      for (var k = 0; k < pulses.length; k++) {
        var p = (s * 0.3 + pulses[k].ph) % 1;
        pulses[k].o.y = BOTTOM - p * (BOTTOM - BOSS_Y - 40);
        pulses[k].o.setAlpha(0.12 + 0.6 * (1 - p));
      }
      turret.rotation = -0.38 + Math.sin(s * 0.9) * 0.22;
      muzzle.setAlpha(0.3 + 0.5 * Math.abs(Math.sin(s * 2)));
      for (var q = 0; q < coils.length; q++) {
        coils[q].setStrokeStyle(6, q === 6 ? 0xef4444 : 0x64748b, 0.35 + 0.15 * Math.sin(s * 2 + q * 0.6));
      }
    };
  };

  /* reserve styles reuse simple shapes until their galaxy exists */
  STYLES.spore = function (scene, c, lay, acc, soft) {
    var cx = LDD.W / 2;
    var g = addG(scene, c);
    var i, pods = [];
    g.fillStyle(acc, 0.09); g.fillRect(cx - 9, BOSS_Y, 18, BOTTOM - BOSS_Y + 8);
    plinth(g, cx, acc);
    for (i = 0; i < lay.nodes.length; i++) {
      var n = lay.nodes[i];
      g.lineStyle(1.4, soft, 0.18);
      g.lineBetween(cx, BOTTOM, n.x, n.y);
      pods.push({ o: dot(scene, c, cx, BOTTOM, 3.2, soft, 0.35), to: n, ph: i / 6 });
    }
    return function (t) {
      var s = t / 1000;
      for (var k = 0; k < pods.length; k++) {
        var p = (s * 0.25 + pods[k].ph) % 1;
        pods[k].o.x = cx + (pods[k].to.x - cx) * p;
        pods[k].o.y = BOTTOM + (pods[k].to.y - BOTTOM) * p;
        pods[k].o.setAlpha(0.1 + 0.5 * (1 - p));
      }
    };
  };

  STYLES.chrono = function (scene, c, lay, acc, soft) {
    var cx = LDD.W / 2;
    var g = addG(scene, c);
    g.fillStyle(acc, 0.09); g.fillRect(cx - 8, BOSS_Y, 16, BOTTOM - BOSS_Y + 8);
    plinth(g, cx, acc);
    var bob = ring(scene, c, cx, BOSS_Y, 84, 30, soft, 0.3, 2);
    var p = scene.add.rectangle(cx, BOTTOM - 10, 6, 26, soft, 0.4);
    c.add(p);
    return function (t) {
      var s = t / 1000;
      p.rotation = Math.sin(s * 1.6) * 0.5;
      p.x = cx + Math.sin(s * 1.6) * 22;
      bob.setScale(1 + 0.05 * Math.sin(s * 2));
    };
  };

  /* --------------------------------------------------------------- create --- */

  function build(scene, style, lay, acc, soft) {
    var c = scene.add.container(0, 0);
    var update = null;
    var fn = STYLES[style];
    if (fn) {
      try { update = fn(scene, c, lay, acc, soft); }
      catch (err) { update = null; }
    }
    if (!update) {
      try { c.destroy(true); } catch (e) { }
      c = scene.add.container(0, 0);
      update = STYLES.stepped(scene, c, lay, acc, soft);
    }
    return { container: c, update: update };
  }

  LDD.createTower = function (scene, tower, lay, acc, soft) {
    var style = tower && STYLES[tower.style] ? tower.style : 'stepped';
    try {
      return build(scene, style, lay, acc, soft);
    } catch (err) {
      var fallback = build(scene, 'stepped', lay, acc, soft);
      return fallback;
    }
  };
})(window.LDD);
