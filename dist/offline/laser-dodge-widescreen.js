/* ============================================================================
 *  LASER DODGE & DASH — wide-screen dock panels
 *  On a landscape desktop window (width > 1.2 x height) the portrait play
 *  field stays centred at its 390-wide logical size, so the run plays exactly
 *  like on a phone. The empty sides are filled with two dark/orange dock
 *  panels drawn in plain HTML + CSS:
 *    left  — big PAUSE / DASH / SOUND / VIBRATION buttons, keyboard hint and
 *            the current upgrade lines;
 *    right — stage card: stage and galaxy, score, best, coins, lives / HP,
 *            stars and kills.
 *  On a phone (portrait) the panels are hidden and nothing changes.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  var UPG = [
    { id: 'fire', key: 'FIREPOWER' },
    { id: 'shield', key: 'SHIELD' },
    { id: 'speed', key: 'SPEED' },
    { id: 'magnet', key: 'MAGNET' }
  ];
  var HINT = 'WASD / ARROWS  \u00B7  SPACE FIRE  \u00B7  SHIFT DASH  \u00B7  ESC PAUSE';

  var root = null;
  var els = {};
  var wide = false;
  var timer = 0;

  function T(key) {
    if (!LDD.t) return key;
    var s = LDD.t(key);
    return s || key;
  }

  function scene() {
    var g = window.__lddGame;
    return g && g.scene && g.scene.scenes && g.scene.scenes[0];
  }

  function isWide() {
    var w = window.innerWidth || 0;
    var h = window.innerHeight || 0;
    return w >= 900 && w > h * 1.2;
  }

  function fmt(n) {
    return LDD.fmt ? LDD.fmt(n || 0) : String(n || 0);
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = text;
    return n;
  }

  function setText(node, value) {
    if (!node) return;
    var v = String(value);
    if (node.__ws !== v) {
      node.__ws = v;
      node.textContent = v;
    }
  }

  function setClass(node, cls, on) {
    if (!node) return;
    if (node.classList.contains(cls) !== !!on) node.classList.toggle(cls, !!on);
  }

  /* ---------------------------------------------------------------- build --- */

  function build() {
    if (root) return;
    root = el('div');
    root.id = 'widescreen';
    root.setAttribute('aria-hidden', 'true');

    /* ---- left panel: controls + upgrades ---- */
    var left = el('aside', 'ws-panel ws-left');
    var brand = el('div', 'ws-brand');
    brand.appendChild(el('b', null, 'LASER DODGE & DASH'));
    brand.appendChild(el('span', null, 'TACTICAL DOCK'));
    left.appendChild(brand);

    var actions = el('div', 'ws-block');
    actions.appendChild(el('div', 'ws-label', 'CONTROLS'));
    els.pause = el('button', 'ws-btn ws-primary', T('PAUSE'));
    els.pause.type = 'button';
    els.pause.setAttribute('data-act', 'pause');
    els.dash = el('button', 'ws-btn', T('DASH'));
    els.dash.type = 'button';
    els.dash.setAttribute('data-act', 'dash');
    actions.appendChild(els.pause);
    actions.appendChild(els.dash);
    var row = el('div', 'ws-row');
    els.sound = el('button', 'ws-btn ws-half', T('SOUND  ON'));
    els.sound.type = 'button';
    els.sound.setAttribute('data-act', 'sound');
    els.haptic = el('button', 'ws-btn ws-half', T('VIBRATION') + ' ' + T('ON'));
    els.haptic.type = 'button';
    els.haptic.setAttribute('data-act', 'haptic');
    row.appendChild(els.sound);
    row.appendChild(els.haptic);
    actions.appendChild(row);
    actions.appendChild(el('div', 'ws-hint', HINT));
    left.appendChild(actions);

    var upg = el('div', 'ws-block ws-upg');
    upg.appendChild(el('div', 'ws-label', T('UPGRADES')));
    els.upg = [];
    for (var i = 0; i < UPG.length; i++) {
      var r = el('div', 'ws-upg-row');
      r.appendChild(el('div', 'nm', T(UPG[i].key)));
      var segs = el('div', 'ws-segs');
      var cells = [];
      for (var s = 0; s < 10; s++) {
        var c = el('i');
        segs.appendChild(c);
        cells.push(c);
      }
      r.appendChild(segs);
      var lv = el('div', 'lv', '0/10');
      r.appendChild(lv);
      upg.appendChild(r);
      els.upg.push({ id: UPG[i].id, cells: cells, lv: lv });
    }
    left.appendChild(upg);
    root.appendChild(left);

    /* ---- right panel: stage / pilot card ---- */
    var right = el('aside', 'ws-panel ws-right');
    var card = el('div', 'ws-card');
    els.kicker = el('div', 'ws-kicker', '');
    els.title = el('div', 'ws-title', '');
    els.sub = el('div', 'ws-sub', '');
    card.appendChild(els.kicker);
    card.appendChild(els.title);
    card.appendChild(els.sub);

    var stats = el('div', 'ws-stats');
    function stat(label) {
      var box = el('div', 'ws-stat');
      var l = el('span', null, label);
      var v = el('b', null, '0');
      box.appendChild(l);
      box.appendChild(v);
      stats.appendChild(box);
      return { box: box, label: l, value: v };
    }
    els.s1 = stat(T('SCORE'));
    els.s2 = stat(T('BEST'));
    els.s3 = stat(T('COINS'));
    els.s4 = stat(T('LIVES'));
    els.s3.box.classList.add('gold');
    card.appendChild(stats);

    var bar = el('div', 'ws-bar');
    els.barFill = el('i');
    bar.appendChild(els.barFill);
    card.appendChild(bar);

    var stars = el('div', 'ws-stars');
    els.stars = [];
    for (var k = 0; k < 3; k++) {
      var st = el('span', null, '\u2605');
      stars.appendChild(st);
      els.stars.push(st);
    }
    card.appendChild(stars);
    els.starsBox = stars;
    els.extra = el('div', 'ws-extra', '');
    card.appendChild(els.extra);
    right.appendChild(card);

    var gcard = el('div', 'ws-card ws-galaxy');
    gcard.appendChild(el('div', 'ws-label', T('GALAXY')));
    els.galaxy = el('div', 'ws-sub', '');
    gcard.appendChild(els.galaxy);
    right.appendChild(gcard);
    root.appendChild(right);

    document.body.appendChild(root);

    root.addEventListener('click', function (ev) {
      var b = ev.target && ev.target.closest ? ev.target.closest('[data-act]') : null;
      if (!b) return;
      act(b.getAttribute('data-act'));
    });
  }

  /* ---------------------------------------------------------------- input --- */

  function act(what) {
    var sc = scene();
    if (!sc) return;
    if (what === 'pause') {
      if (sc.mode === 'play') sc.pauseGame();
      else if (sc.mode === 'pause') sc.resumeGame();
    } else if (what === 'dash') {
      if (sc.mode === 'play') sc.tryDash();
    } else if (what === 'sound') {
      if (sc.toggleMute) sc.toggleMute();
    } else if (what === 'haptic') {
      if (LDD.setHaptic) {
        var on = LDD.hapticOn ? LDD.hapticOn() : true;
        LDD.setHaptic(!on);
        if (sc.paintSettings) sc.paintSettings();
      }
    }
    refresh();
  }

  /* --------------------------------------------------------------- layout --- */

  function place() {
    if (!root) return;
    var w = window.innerWidth || 0;
    var h = window.innerHeight || 0;
    var c = document.querySelector('#game canvas');
    var l = 0;
    var r = 0;
    if (c) {
      var rect = c.getBoundingClientRect();
      l = Math.max(0, Math.round(rect.left));
      r = Math.max(0, Math.round(w - rect.right));
    } else {
      l = r = Math.max(0, Math.round((w - h * 390 / 866) / 2));
    }
    root.style.setProperty('--ws-side-l', l + 'px');
    root.style.setProperty('--ws-side-r', r + 'px');
  }

  /* -------------------------------------------------------------- refresh --- */

  function refresh() {
    if (!wide || !root) return;
    var sc = scene();
    if (!sc) return;
    place();

    var mode = sc.mode || 'menu';
    var playing = mode === 'play' || mode === 'pause';
    var over = mode === 'over';
    var es = (over && LDD.feel && LDD.feel.endState) ? LDD.feel.endState() : null;
    var showEnd = !!(es && es.visible);

    // left buttons
    els.pause.style.display = playing ? '' : 'none';
    els.dash.style.display = playing ? '' : 'none';
    setText(els.pause, mode === 'pause' ? T('RESUME') : T('PAUSE'));
    setText(els.dash, T('DASH'));
    var muted = !!(sc.audio && sc.audio.isMuted && sc.audio.isMuted());
    setText(els.sound, muted ? T('SOUND  OFF') : T('SOUND  ON'));
    var vib = LDD.hapticOn ? LDD.hapticOn() : true;
    setText(els.haptic, T('VIBRATION') + ' ' + (vib ? T('ON') : T('OFF')));

    // upgrades
    for (var i = 0; i < els.upg.length; i++) {
      var row = els.upg[i];
      var lvl = LDD.upgLevel ? LDD.upgLevel(row.id) : 0;
      for (var s = 0; s < row.cells.length; s++) setClass(row.cells[s], 'on', s < lvl);
      setText(row.lv, lvl + '/10');
    }

    // right card
    var gnum = 1;
    var gname = '';
    var kicker = '';
    var title = '';
    var sub = '';
    var score = '0';
    var best = '0';
    var coins = '0';
    var s4label = T('LIVES');
    var s4val = '0';
    var bar = 0;
    var showBar = false;
    var stars = 0;
    var showStars = false;
    var extra = '';
    var titleCls = '';

    if (showEnd) {
      kicker = es.stage || '';
      title = es.title || '';
      titleCls = /CLEAR|COMPLETE/.test(title) ? 'win' : 'loss';
      score = es.score || '0';
      best = String(es.best || '').replace(/^[^0-9]*/, '') || '0';
      coins = String(es.coins || '').replace(/^[^0-9+-]*/, '') || '0';
      s4label = T('STARS');
      stars = (sc.campaign && sc.levelStars) ? sc.levelStars : 0;
      s4val = stars + '/3';
      showStars = true;
      extra = es.extra || '';
      if (sc.campaign && sc.levelDef) {
        gnum = LDD.levelGalaxy ? LDD.levelGalaxy(sc.levelDef.n) : 1;
      } else {
        gnum = LDD.currentGalaxy ? LDD.currentGalaxy() : 1;
      }
      gname = LDD.galaxyDef ? LDD.galaxyDef(gnum).name : '';
    } else if (playing) {
      if (sc.campaign && sc.levelDef) {
        var d = sc.levelDef;
        gnum = LDD.levelGalaxy ? LDD.levelGalaxy(d.n) : 1;
        gname = LDD.galaxyDef ? LDD.galaxyDef(gnum).name : '';
        kicker = T('STAGE') + ' ' + d.n + ' \u00B7 ' + d.name + (sc.crazy ? ' \u00B7 ' + T('CRAZY') : '');
        sub = T('GALAXY') + ' ' + gnum + ' \u00B7 ' + gname;
        score = fmt(sc.score);
        var lb = LDD.levelBest ? LDD.levelBest(d.n) : null;
        best = fmt(Math.max(sc.score || 0, lb ? lb.s : 0));
        coins = fmt((LDD.profile ? LDD.profile.coins : 0) + (sc.coinsRun || 0));
        s4label = T('LIVES');
        s4val = (Math.round((sc.hitsLeft || 0) * 10) / 10) + '/' + d.lives;
        bar = d.lives > 0 ? (sc.hitsLeft || 0) / d.lives : 0;
        showBar = true;
        extra = Math.min(sc.kills || 0, d.kills) + '/' + d.kills + ' ' + T('KILLS') +
          '  \u00B7  ' + T('TIME') + ' ' + Math.max(0, Math.ceil(sc.timeLeft || 0)) + 's';
      } else {
        gnum = LDD.currentGalaxy ? LDD.currentGalaxy() : 1;
        gname = LDD.galaxyDef ? LDD.galaxyDef(gnum).name : '';
        kicker = sc.weekly ? T('WEEKLY') : (sc.daily ? T('DAILY') : T('ENDLESS'));
        sub = T('WAVE') + ' ' + (sc.wave || 1);
        score = fmt(sc.score);
        best = fmt(Math.max(sc.score || 0, sc.best || 0));
        coins = fmt((LDD.profile ? LDD.profile.coins : 0) + (sc.coinsRun || 0));
        s4label = T('SHIELD');
        var pct = sc.shieldMax > 0 ? Math.round((sc.shield / sc.shieldMax) * 100) : 100;
        s4val = pct + '%';
        bar = sc.shieldMax > 0 ? sc.shield / sc.shieldMax : 1;
        showBar = true;
        extra = (sc.kills || 0) + ' ' + T('KILLS');
      }
    } else {
      // menu and its sub-screens: pilot card with best run, coins and stars
      var lv = 1;
      try { lv = (LDD.levelsGot() && LDD.levelsGot().unlocked) || 1; } catch (e) { lv = 1; }
      var len = (LDD.LEVELS && LDD.LEVELS.length) ? LDD.LEVELS.length : 1;
      if (lv > len) lv = len;
      gnum = LDD.currentGalaxy ? LDD.currentGalaxy() : 1;
      gname = LDD.galaxyDef ? LDD.galaxyDef(gnum).name : '';
      var def = (LDD.levelDef && LDD.levelDef(lv)) || (LDD.LEVELS ? LDD.LEVELS[lv - 1] : null);
      var totalStars = LDD.levelTotalStars ? LDD.levelTotalStars() : 0;
      var maxStars = len * 3;
      var cleared = 0;
      for (var n = 1; n <= len; n++) if (LDD.levelStars && LDD.levelStars(n) > 0) cleared++;
      kicker = T('GALAXY') + ' ' + gnum;
      title = T('BEST') + ' ' + fmt(sc.best || 0);
      sub = T('LEVEL') + ' ' + lv + (def ? ' \u00B7 ' + def.name : '');
      score = fmt(sc.best || 0);
      best = fmt(sc.best || 0);
      coins = fmt(LDD.profile ? LDD.profile.coins : 0);
      s4label = T('STARS');
      s4val = totalStars + '/' + maxStars;
      bar = maxStars ? totalStars / maxStars : 0;
      showBar = true;
      stars = LDD.levelStars ? LDD.levelStars(lv) : 0;
      showStars = true;
      extra = T('LEVELS') + ' ' + cleared + '/' + len;
    }

    var bossIntro = !!(playing && sc._bossIntro && sc._bossIntro.active);
    if (bossIntro) {
      kicker = T('WARNING');
      title = sc._bossIntro.name || T('BOSS');
      sub = T('BOSS APPROACHING');
      titleCls = 'boss';
    }
    if (root) root.classList.toggle('boss-intro', bossIntro);

    setText(els.kicker, kicker);
    setText(els.title, title);
    setClass(els.title, 'win', titleCls === 'win');
    setClass(els.title, 'loss', titleCls === 'loss');
    setClass(els.title, 'boss', titleCls === 'boss');
    setText(els.sub, sub);
    setText(els.s1.label, T('SCORE'));
    setText(els.s1.value, score);
    setText(els.s2.label, T('BEST'));
    setText(els.s2.value, best);
    setText(els.s3.label, T('COINS'));
    setText(els.s3.value, coins);
    setText(els.s4.label, s4label);
    setText(els.s4.value, s4val);
    els.barFill.parentNode.style.display = showBar ? '' : 'none';
    if (showBar) {
      var w = Math.max(0, Math.min(1, bar)) * 100;
      var ws = Math.round(w) + '%';
      if (els.barFill.__w !== ws) {
        els.barFill.__w = ws;
        els.barFill.style.width = ws;
      }
    }
    els.starsBox.style.display = showStars ? '' : 'none';
    for (var q = 0; q < els.stars.length; q++) setClass(els.stars[q], 'on', q < stars);
    setText(els.extra, extra);
    setText(els.galaxy, T('GALAXY') + ' ' + gnum + (gname ? ' \u00B7 ' + gname : ''));
  }

  /* ----------------------------------------------------------------- sync --- */

  function sync() {
    build();
    wide = isWide();
    root.classList.toggle('on', wide);
    root.setAttribute('aria-hidden', wide ? 'false' : 'true');
    if (wide) refresh();
  }

  function start() {
    build();
    sync();
    window.addEventListener('resize', sync);
    window.addEventListener('orientationchange', sync);
    if (!timer) timer = setInterval(function () { if (wide) refresh(); }, 120);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }

  /* ------------------------------------------------------------------ api --- */

  LDD.widescreen = {
    active: function () { return wide; },
    refresh: function () { sync(); },
    state: function () {
      if (!root) return { active: false };
      var c = document.querySelector('#game canvas');
      var r = c ? c.getBoundingClientRect() : null;
      return {
        active: wide,
        canvas: r ? { left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width), height: Math.round(r.height) } : null,
        left: root.querySelector('.ws-left') ? Math.round(root.querySelector('.ws-left').getBoundingClientRect().width) : 0,
        right: root.querySelector('.ws-right') ? Math.round(root.querySelector('.ws-right').getBoundingClientRect().width) : 0,
        kicker: els.kicker ? els.kicker.textContent : '',
        title: els.title ? els.title.textContent : '',
        sub: els.sub ? els.sub.textContent : '',
        score: els.s1 ? els.s1.value.textContent : '',
        best: els.s2 ? els.s2.value.textContent : '',
        coins: els.s3 ? els.s3.value.textContent : '',
        fourth: els.s4 ? els.s4.value.textContent : '',
        extra: els.extra ? els.extra.textContent : '',
        pauseLabel: els.pause ? els.pause.textContent : '',
        pauseVisible: !!(els.pause && els.pause.style.display !== 'none'),
        dashVisible: !!(els.dash && els.dash.style.display !== 'none'),
        soundLabel: els.sound ? els.sound.textContent : '',
        hapticLabel: els.haptic ? els.haptic.textContent : '',
        upgrades: els.upg ? els.upg.map(function (u) { return u.lv.textContent; }) : []
      };
    }
  };
})(window.LDD);
