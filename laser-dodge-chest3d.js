/* ============================================================================
 *  LASER DODGE & DASH — 3D Daily Chest (mission 5, decoration only)
 *  A small transparent WebGL canvas sits above the game canvas, only for the
 *  Daily Chest reward box on the home screen and its opening moment (1.6 s:
 *  the chest spins, shines, the lid opens and gold coins fly out). After that
 *  the normal HTML/2D panel and the webp pictures take over again.
 *
 *  Three.js is local (assets/vendor/three-lite.min.js, tree-shaken build) and
 *  is loaded lazily, never during boot. It is used ONLY when everything is
 *  healthy: Three.js loaded, WebGL works, normal mode (not LIGHT), measured
 *  FPS is 45 or more, and reduce-motion is off. In every other case this file
 *  does nothing and the game keeps the chest_closed / chest_open webp images.
 *  No gameplay rule, timer or score depends on this file.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var SRC = 'assets/vendor/three-lite.min.js?v=11';
  var OPEN_MS = 1600;          // the open moment: about 1.6 s
  var MIN_FPS = 45;
  var THREE = null;
  var loading = false;
  var failed = false;

  var canvas = null, renderer = null, scene = null, camera = null;
  var root = null, lid = null, glow = null, keyLight = null, rimLight = null;
  var sparks = [], coins = [];
  var built = false;
  var raf = 0;
  var st = {
    active: false, opening: false, ready: false, lastOpenMs: 0, scene: null, rect: null,
    openStart: 0, openDone: null, fpsOverride: null,
    frames: 0, rendered: 0, lastReason: '', reason: ''
  };

  function now() {
    return (window.performance && performance.now) ? performance.now() : Date.now();
  }

  function reduceOn() {
    try {
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    } catch (e) { /* no matchMedia */ }
    return !!(LDD.reduceFlashOn && LDD.reduceFlashOn());
  }

  function perfFps() {
    if (typeof st.fpsOverride === 'number') return st.fpsOverride;
    var p = (LDD.perf && LDD.perf.state) ? LDD.perf.state() : null;
    if (!p || !p.sampled) return 0;
    return p.avgFps || 0;
  }

  // Probe WebGL once and free the probe context at once, so repeated gate()
  // calls never leak contexts or hit the browser context limit.
  var glSupport = null;
  function webglOk() {
    if (failed) return false;
    if (glSupport !== null) return glSupport;
    try {
      var c = document.createElement('canvas');
      var gl = c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl');
      glSupport = !!gl;
      if (gl) {
        var ext = gl.getExtension('WEBGL_lose_context');
        if (ext) ext.loseContext();
      }
    } catch (e) { glSupport = false; }
    if (!glSupport) failed = true;
    return glSupport;
  }

  function loadThree() {
    if (THREE || loading || failed) return;
    loading = true;
    var s = document.createElement('script');
    s.src = SRC;
    s.async = true;
    s.onload = function () {
      loading = false;
      THREE = window.LDDThree || null;
      if (!THREE) { failed = true; return; }
      // repaint the menu once so a ready chest can show the 3D box right away
      try {
        var g = LDD.game || window.__lddGame;
        var sc = g && g.scene && g.scene.scenes && g.scene.scenes[0];
        if (sc && sc.paintDailych) sc.paintDailych();
      } catch (e) { /* ignore */ }
    };
    s.onerror = function () { loading = false; failed = true; };
    (document.head || document.documentElement).appendChild(s);
  }

  /** Why the 3D box can (or cannot) run now. Returns '3d' when it can. */
  function gate() {
    if (reduceOn()) return 'reduce-motion';
    if (LDD.perf && LDD.perf.active && LDD.perf.active()) return 'light';
    // unknown / low FPS falls back before any WebGL probe: no context is
    // created at boot, so the home screen keeps its boot time.
    if (perfFps() < MIN_FPS) return 'low-fps';
    if (!webglOk()) return 'no-webgl';
    if (!THREE) {
      loadThree();
      return loading ? 'loading' : 'no-three';
    }
    return '3d';
  }

  function overlayOpen(sc) {
    return sc.mode !== 'menu' || !sc.menuLayer || !sc.menuLayer.visible ||
      sc.helpOpen || sc.settingsOpen || sc.skinsOpen || sc.showroomOpen || sc.levelsOpen ||
      sc.weeklyOpen || sc.bossRushOpen || sc.helpOpen || sc.gateLayer || sc.introCard;
  }

  /* ------------------------------------------------------------- the scene --- */

  function glowTexture() {
    var c = document.createElement('canvas');
    c.width = c.height = 64;
    var g = c.getContext('2d');
    var gr = g.createRadialGradient(32, 32, 2, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,220,140,0.95)');
    gr.addColorStop(0.45, 'rgba(255,160,40,0.45)');
    gr.addColorStop(1, 'rgba(255,120,0,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    var t = new THREE.CanvasTexture(c);
    return t;
  }

  function build() {
    if (built) return true;
    if (!THREE) return false;
    canvas = document.createElement('canvas');
    canvas.id = 'chest3d';
    canvas.setAttribute('aria-hidden', 'true');
    renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: false, powerPreference: 'low-power' });
    renderer.setClearColor(0x000000, 0);
    if (THREE.SRGBColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;
    canvas.style.opacity = '0';
    canvas.style.pointerEvents = 'none';
    canvas.style.background = 'transparent';
    canvas.style.position = 'absolute';
    canvas.style.zIndex = '8';
    var host = document.getElementById('app') || document.body;
    host.appendChild(canvas);

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(30, 1, 0.1, 30);
    camera.position.set(0, 1.15, 4.05);
    camera.lookAt(0, 0.58, 0);

    scene.add(new THREE.AmbientLight(0x9db4ff, 1.15));
    keyLight = new THREE.DirectionalLight(0xffe2b0, 2.5);
    keyLight.position.set(-2.2, 3.2, 3.0);
    scene.add(keyLight);
    rimLight = new THREE.PointLight(0xffb347, 2.1, 9);
    rimLight.position.set(0.2, 0.9, 1.7);
    scene.add(rimLight);

    root = new THREE.Group();
    scene.add(root);

    var bodyMat = new THREE.MeshStandardMaterial({ color: 0x7a3c0c, metalness: 0.55, roughness: 0.34, emissive: 0x2a1000 });
    var darkMat = new THREE.MeshStandardMaterial({ color: 0x2a1608, metalness: 0.45, roughness: 0.5, emissive: 0x140800 });
    var trimMat = new THREE.MeshStandardMaterial({ color: 0xffb020, metalness: 0.85, roughness: 0.24, emissive: 0x4a2600 });
    var lockMat = new THREE.MeshStandardMaterial({ color: 0xffe08a, metalness: 0.9, roughness: 0.2, emissive: 0x5a3600 });
    var bitMat = new THREE.MeshBasicMaterial({ color: 0xffd257 });

    function box(w, h, d, mat, x, y, z, parent) {
      var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      (parent || root).add(m);
      return m;
    }

    // base box + gold bands + lid
    box(1.4, 0.66, 0.92, bodyMat, 0, 0.33, 0);
    box(1.44, 0.1, 0.96, trimMat, 0, 0.62, 0);
    box(1.44, 0.08, 0.96, trimMat, 0, 0.07, 0);
    box(0.13, 0.68, 0.95, trimMat, -0.45, 0.34, 0);
    box(0.13, 0.68, 0.95, trimMat, 0.45, 0.34, 0);
    box(0.24, 0.28, 0.07, trimMat, 0, 0.36, 0.48);
    box(0.07, 0.13, 0.04, darkMat, 0, 0.36, 0.52);

    lid = new THREE.Group();
    lid.position.set(0, 0.67, -0.46);
    root.add(lid);
    var lz = 0.46;
    box(1.42, 0.34, 0.94, bodyMat, 0, 0.17, lz, lid);
    box(1.46, 0.1, 0.98, trimMat, 0, 0.35, lz, lid);
    box(0.13, 0.36, 0.96, trimMat, -0.45, 0.17, lz, lid);
    box(0.13, 0.36, 0.96, trimMat, 0.45, 0.17, lz, lid);
    box(1.42, 0.07, 0.08, trimMat, 0, 0.05, 0.92, lid);

    // soft gold glow behind the chest (one small procedural texture)
    glow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.1, 2.5),
      new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    glow.position.set(0, 0.62, -0.9);
    root.add(glow);

    // small idle sparkles around the closed chest
    for (var i = 0; i < 9; i++) {
      var s = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.055, 0.055), bitMat.clone());
      s.userData = { r: 0.62 + (i % 3) * 0.16, a: i * 0.7, y: 0.25 + (i % 4) * 0.2, sp: 0.5 + (i % 3) * 0.25 };
      root.add(s);
      sparks.push(s);
    }
    // coins that fly out when the lid opens
    var coinMat = new THREE.MeshStandardMaterial({ color: 0xffc42e, metalness: 0.9, roughness: 0.22, emissive: 0x7a4400 });
    var coinGeo = new THREE.BoxGeometry(0.15, 0.15, 0.035);
    for (var c = 0; c < 9; c++) {
      var m = new THREE.Mesh(coinGeo, coinMat);
      m.visible = false;
      m.userData = { seed: c * 1.7 + 0.4 };
      root.add(m);
      coins.push(m);
    }

    built = true;
    return true;
  }

  function gameRect(rect) {
    var gc = document.querySelector('#game canvas');
    if (!gc) return null;
    var r = gc.getBoundingClientRect();
    var app = (document.getElementById('app') || document.body).getBoundingClientRect();
    var logicalH = (st.scene && st.scene.H) || 1;
    var scale = r.height / logicalH;
    var off = (st.scene && st.scene.uiOff) || 0;
    var x = r.left + (r.width - LDD.W * scale) / 2 + rect.x * scale;
    var y = r.top + (rect.y + off) * scale; // menuLayer sits at y = uiOff
    var w = rect.size * 1.72 * scale;
    return { x: x - app.left - w / 2, y: y - app.top - w / 2, w: w };
  }

  function placeCanvas() {
    if (!canvas || !st.rect) return;
    var g = gameRect(st.rect);
    if (!g) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.style.left = g.x.toFixed(1) + 'px';
    canvas.style.top = g.y.toFixed(1) + 'px';
    canvas.style.width = g.w.toFixed(1) + 'px';
    canvas.style.height = g.w.toFixed(1) + 'px';
    var px = Math.max(8, Math.round(g.w * dpr));
    if (canvas.width !== px || canvas.height !== px) {
      canvas.width = px;
      canvas.height = px;
      renderer.setSize(px, px, false);
      camera.aspect = 1;
      camera.updateProjectionMatrix();
    }
  }

  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
  function easeOut(t) { t = clamp01(t); return 1 - Math.pow(1 - t, 3); }

  function renderFrame(t) {
    if (!built || !renderer) return;
    var p = -1;
    if (st.opening) p = clamp01((t - st.openStart) / OPEN_MS);
    var spin, open, glowA, pop;
    if (st.opening) {
      // windup (0..0.15), spin + lid (0.15..0.55), coins (0.2..0.85), fade (0.86..1)
      spin = 0.15 + p * Math.PI * 2.5;
      open = easeOut((p - 0.14) / 0.28);
      glowA = 0.3 + 0.7 * open + 0.25 * Math.sin(Math.PI * p);
      pop = 1 + 0.09 * Math.sin(Math.PI * clamp01((p - 0.08) / 0.3));
      var shake = p < 0.13 ? Math.sin(p * 70) * 0.05 * (1 - p / 0.13) : 0;
      root.position.x = shake;
    } else {
      // idle: slow turn and a gentle bob
      spin = 0.35 + Math.sin(t / 1100) * 0.55;
      open = 0.04 + 0.03 * Math.sin(t / 700);
      glowA = 0.26 + 0.1 * Math.sin(t / 650);
      pop = 1 + 0.025 * Math.sin(t / 500);
      root.position.x = 0;
    }
    root.rotation.y = spin;
    root.position.y = 0.03 * Math.sin(t / 520);
    root.scale.set(pop, pop, pop);
    lid.rotation.x = -open * 1.88;
    glow.material.opacity = clamp01(glowA);
    rimLight.intensity = 1.7 + 0.9 * (st.opening ? open : 0.3 + 0.2 * Math.sin(t / 480));
    keyLight.intensity = 2.2 + 0.5 * (st.opening ? open : 0.25);

    for (var i = 0; i < sparks.length; i++) {
      var s = sparks[i], u = s.userData;
      if (st.opening && p > 0.1) {
        var q = clamp01((p - 0.1) / 0.62);
        var rr = u.r + q * 1.15;
        s.position.set(Math.cos(u.a + q * 3) * rr, u.y + q * 0.75, Math.sin(u.a + q * 3) * rr * 0.55);
        s.scale.setScalar(Math.max(0.001, 1 - q));
      } else {
        var ang = u.a + (t / 1000) * u.sp;
        s.position.set(Math.cos(ang) * u.r, u.y + 0.05 * Math.sin(ang * 2), Math.sin(ang) * u.r * 0.5);
        s.scale.setScalar(0.75 + 0.35 * Math.sin(ang * 3));
      }
      s.rotation.y = (t / 700) * u.sp + u.a;
    }
    for (var c = 0; c < coins.length; c++) {
      var m = coins[c], sd = m.userData.seed;
      if (!st.opening) { m.visible = false; continue; }
      var qc = (p - 0.2 - (c % 3) * 0.02) / 0.62;
      if (qc < 0 || qc >= 1) { m.visible = false; continue; }
      m.visible = true;
      var k = clamp01(qc);
      m.position.set((c - 4) * 0.14 + Math.sin(k * 5 + sd) * 0.2, 0.55 + k * 2.1 - k * k * 1.5, 0.15 + Math.cos(k * 4 + sd) * 0.25);
      m.rotation.set(k * 7 + sd, k * 5, sd);
      m.scale.setScalar(Math.max(0.05, 1 - k * 0.55));
    }
    if (canvas) canvas.style.opacity = st.opening ? (p > 0.86 ? String(Math.max(0, 1 - (p - 0.86) / 0.14)) : '1') : '1';
    renderer.render(scene, camera);
    st.frames++;
  }

  function finishOpen() {
    var cb = st.openDone;
    st.openDone = null;
    st.lastOpenMs = Math.round(now() - st.openStart);
    st.opening = false;
    st.active = false;
    if (canvas) canvas.style.opacity = '0';
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (cb) { try { cb(); } catch (e) { /* ignore */ } }
  }

  function loop(t) {
    raf = 0;
    if (!st.active && !st.opening) return;
    var sc = st.scene;
    if (sc && (overlayOpen(sc) || (!st.opening && sc.mode !== 'menu'))) {
      release();
      return;
    }
    try {
      placeCanvas();
      renderFrame(t || now());
    } catch (e) {
      // any WebGL problem: stop for good and let the webp pictures run
      failed = true;
      release();
      return;
    }
    if (st.opening && (t || now()) - st.openStart >= OPEN_MS) {
      finishOpen();
      return;
    }
    raf = requestAnimationFrame(loop);
  }

  function start() {
    if (!raf) raf = requestAnimationFrame(loop);
  }

  function release() {
    st.active = false;
    st.opening = false;
    st.ready = false;
    st.openDone = null;
    st.scene = null;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (canvas) {
      canvas.style.opacity = '0';
      canvas.style.display = 'none';
    }
  }

  /* ------------------------------------------------------------------ API --- */

  /** Called from paintDailych. Returns true when the 3D box replaces the webp. */
  function card(sc, rect) {
    var reason = gate();
    st.lastReason = reason;
    if (reason !== '3d') {
      if (st.active && st.scene === sc) release();
      return false;
    }
    if (!rect || overlayOpen(sc)) { release(); return false; }
    var okBuild = false;
    try { okBuild = build(); } catch (e) { failed = true; release(); return false; }
    if (!okBuild) return false;
    if (canvas) canvas.style.display = 'block';
    st.scene = sc;
    st.rect = rect;
    st.active = true;
    st.ready = true;
    start();
    return true;
  }

  /** Start the 1.6 s opening moment. Returns false when the webp fallback runs. */
  function open(sc, rect, done) {
    var reason = gate();
    st.lastReason = reason;
    if (reason !== '3d' || !rect) return false;
    var okBuild = false;
    try { okBuild = build(); } catch (e) { failed = true; release(); return false; }
    if (!okBuild) return false;
    if (canvas) canvas.style.display = 'block';
    st.scene = sc;
    st.rect = rect;
    st.active = true;
    st.ready = false;
    st.opening = true;
    st.openStart = now();
    st.lastOpenMs = 0;
    st.openDone = done || null;
    start();
    return true;
  }

  function hidesBox(sc) {
    if (st.opening) return true;
    return !!(st.active && st.ready && st.scene === sc);
  }

  LDD.chest3d = {
    OPEN_MS: OPEN_MS,
    MIN_FPS: MIN_FPS,
    gate: gate,
    card: card,
    open: open,
    hidesBox: hidesBox,
    release: release,
    state: function () {
      return {
        active: st.active, opening: st.opening, reason: gate(), lastReason: st.lastReason,
        frames: st.frames, hasCanvas: !!canvas, three: !!THREE, fps: perfFps(),
        failed: failed, openingMs: st.opening ? Math.round(now() - st.openStart) : 0, lastOpenMs: st.lastOpenMs || 0
      };
    },
    /** Test hooks only: force the measured FPS and clear a failed WebGL flag. */
    setFpsOverride: function (v) { st.fpsOverride = (typeof v === 'number') ? v : null; },
    reset: function () { release(); failed = false; glSupport = null; st.fpsOverride = null; st.reason = ''; }
  };

  // leaving the menu for a run always clears the overlay
  if (LDD.GameScene) {
    var baseStartGame = LDD.GameScene.prototype.startGame;
    if (baseStartGame) {
      LDD.GameScene.prototype.startGame = function () {
        release();
        return baseStartGame.apply(this, arguments);
      };
    }
    var baseStartLevel = LDD.GameScene.prototype.startLevel;
    if (baseStartLevel) {
      LDD.GameScene.prototype.startLevel = function () {
        release();
        return baseStartLevel.apply(this, arguments);
      };
    }
  }
})(window.LDD);
