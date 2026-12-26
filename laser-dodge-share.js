/* ============================================================================
 *  LASER DODGE & DASH — result share card (mission 6)
 *  The end card has one SHARE button. On tap it paints a 1080 x 1080 PNG card
 *  on a canvas with:
 *    - the SAKKA LABS logo (the real brand image, text logo if it cannot load)
 *    - the stage reached (stage number + name, or DAILY / WEEKLY / ENDLESS)
 *    - the score and the personal best
 *    - the equipped ship picture (vector ship if the picture cannot load)
 *    - the game link
 *  Then:
 *    - phone with Web Share API for files -> navigator.share({ files, title, text })
 *    - no file share -> the PNG is downloaded (a[download])
 *    - no canvas at all -> old text copy fallback
 *  Every share/download bumps the local counter laserdash.shared.v1 and the
 *  button shows "CARD SHARED ×N" (ar/fr/es/en). No server, no login.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var LINK = 'https://samisam8.github.io/Lazer_game/';
  var TITLE = 'Laser Dodge & Dash';
  var STAGE_TPL = 'I reached stage {n} in Laser Dodge & Dash with {score} points! Can you beat me?';
  var WAVE_TPL = 'I reached wave {n} in Laser Dodge & Dash with {score} points! Can you beat me?';
  var COPIED_MS = 2000;
  var LABEL_MS = 2600;
  var COUNT_KEY = 'laserdash.shared.v1';
  var CARD_SIZE = 1080;
  var FILE_NAME = 'lazer-dodge-card.png';
  var BRAND = 'SAKKA LABS';
  var GAME = 'LASER DODGE & DASH';
  var TAGLINE = 'CAN YOU BEAT ME?';
  var CARD_SHIP = 260;

  var last = null;

  function sceneOf() {
    var g = window.__lddGame;
    return g && g.scene && g.scene.scenes && g.scene.scenes[0];
  }

  function tr(s) {
    return LDD.t ? LDD.t(s) : s;
  }

  function getCount() {
    try {
      var v = parseInt(localStorage.getItem(COUNT_KEY), 10);
      return (isFinite(v) && v > 0) ? v : 0;
    } catch (e) { return 0; }
  }

  function setCount(n) {
    try { localStorage.setItem(COUNT_KEY, String(n)); } catch (e) { /* private mode */ }
  }

  function payload(sc) {
    if (sc.weekly && LDD.weekly) {
      // Weekly Challenge: exact fixed text, no translation, always English.
      var w = sc.weeklyInfo || LDD.weekly.current();
      var text = LDD.weekly.shareText(sc.score || 0, w);
      return { title: TITLE, text: text, url: LINK, weekly: true };
    }
    var camp = !!(sc.campaign && sc.levelNum > 0 && sc.levelDef);
    var tpl = camp ? STAGE_TPL : WAVE_TPL;
    var n = camp ? sc.levelNum : (sc.wave || 1);
    var score = LDD.fmt ? LDD.fmt(sc.score || 0) : String(sc.score || 0);
    var text = tr(tpl).replace('{n}', String(n)).replace('{score}', score);
    return { title: TITLE, text: text, url: LINK };
  }

  /* ------------------------------------------------------------ card data --- */

  function equipped() {
    var list = LDD.SKINS || [];
    var sk = null;
    try { sk = LDD.equippedSkin ? LDD.equippedSkin() : null; } catch (e) { sk = null; }
    if (!sk || !sk.id) {
      var id = '';
      try { id = (LDD.profile && LDD.profile.equipped) || ''; } catch (e2) { id = ''; }
      for (var i = 0; i < list.length; i++) if (list[i].id === id) { sk = list[i]; break; }
    }
    return sk || list[0] || { id: 'cyan', name: 'ION', body: 0x2ff3ff, core: 0xbdfbff };
  }

  function shipArt(sk) {
    if (!sk) return '';
    var tables = LDD.SPRITE_FILES || {};
    var f = '';
    var folder = '';
    if (sk.showroom) {
      f = tables.showroom && tables.showroom[sk.id];
      folder = 'showroom';
    } else if (tables.ship && tables.ship[sk.id]) {
      f = tables.ship[sk.id];
      folder = 'ships';
    } else if (tables.legendary && tables.legendary[sk.id]) {
      f = tables.legendary[sk.id];
      folder = 'legendary';
    }
    if (!f) return '';
    var path = 'assets/sprite/' + folder + '/' + f + '.webp';
    return LDD.asset ? LDD.asset(path) : path;
  }

  function fmt(n) {
    return LDD.fmt ? LDD.fmt(n || 0) : String(n || 0);
  }

  function cardMeta(sc) {
    var camp = !!(sc.campaign && sc.levelNum > 0 && sc.levelDef);
    var weekly = !camp && !!sc.weekly && !!LDD.weekly;
    var d = sc.levelDef;
    var stage, best = 0;
    if (camp) {
      stage = 'STAGE ' + d.n + ' \u00B7 ' + d.name;
      var lb = LDD.levelBest ? LDD.levelBest(d.n) : null;
      best = Math.max(sc.score || 0, lb && lb.s ? lb.s : 0);
    } else if (weekly) {
      stage = 'WEEKLY CHALLENGE';
      best = LDD.weekly.best ? (LDD.weekly.best() || 0) : 0;
    } else if (sc.daily) {
      stage = 'DAILY CHALLENGE';
      best = Math.max(sc.score || 0, sc.best || 0);
    } else {
      stage = 'ENDLESS \u00B7 WAVE ' + (sc.wave || 1);
      best = Math.max(sc.score || 0, sc.best || 0);
    }
    var sk = equipped();
    return {
      brand: BRAND,
      game: GAME,
      stage: stage,
      score: fmt(sc.score || 0),
      best: fmt(best),
      ship: sk.name || 'ION',
      shipId: sk.id || 'cyan',
      shipFile: (sk && LDD.shipKey) ? (LDD.shipKey(sk.id) || '') : '',
      shipColor: sk.body || 0x2ff3ff,
      shipCore: sk.core || 0xbdfbff,
      shipShape: sk.shape || 'interceptor',
      url: LINK,
      tagline: TAGLINE,
      width: CARD_SIZE,
      height: CARD_SIZE,
      login: false
    };
  }

  /* -------------------------------------------------------- canvas drawing --- */

  function loadImage(src) {
    return new Promise(function (resolve) {
      if (!src) { resolve(null); return; }
      var img = new Image();
      var done = false;
      var timer = setTimeout(function () { if (!done) { done = true; resolve(null); } }, 2500);
      img.onload = function () { if (!done) { done = true; clearTimeout(timer); resolve(img); } };
      img.onerror = function () { if (!done) { done = true; clearTimeout(timer); resolve(null); } };
      img.src = src;
    });
  }

  function hex(c) {
    return '#' + ('000000' + ((c >>> 0) & 0xffffff).toString(16)).slice(-6);
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  // centred text with letter spacing (canvas letterSpacing is not everywhere)
  function spaced(ctx, text, x, y, spacing) {
    var s = String(text);
    var total = 0, i, w;
    for (i = 0; i < s.length; i++) total += ctx.measureText(s[i]).width + spacing;
    total -= spacing;
    var cx = x - total / 2;
    ctx.textAlign = 'left';
    for (i = 0; i < s.length; i++) {
      w = ctx.measureText(s[i]).width;
      ctx.fillText(s[i], cx, y);
      cx += w + spacing;
    }
    ctx.textAlign = 'center';
  }

  function drawVectorShip(ctx, x, y, body, core) {
    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = body;
    ctx.shadowBlur = 30;
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(0, -96);
    ctx.lineTo(64, 46);
    ctx.lineTo(22, 32);
    ctx.lineTo(0, 70);
    ctx.lineTo(-22, 32);
    ctx.lineTo(-64, 46);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.moveTo(0, -56);
    ctx.lineTo(24, 20);
    ctx.lineTo(0, 30);
    ctx.lineTo(-24, 20);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function paintCard(canvas, m, logo, shipImg) {
    var S = CARD_SIZE;
    var ctx = canvas.getContext('2d');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // background
    var bg = ctx.createLinearGradient(0, 0, 0, S);
    bg.addColorStop(0, '#05080f');
    bg.addColorStop(0.55, '#0b1322');
    bg.addColorStop(1, '#160e06');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, S, S);

    // warm glow behind the ship
    var rg = ctx.createRadialGradient(540, 748, 20, 540, 748, 430);
    rg.addColorStop(0, 'rgba(255,150,40,0.30)');
    rg.addColorStop(0.55, 'rgba(255,120,20,0.09)');
    rg.addColorStop(1, 'rgba(255,120,20,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 380, S, 660);

    // faint grid
    ctx.strokeStyle = 'rgba(255,179,71,0.05)';
    ctx.lineWidth = 2;
    for (var gx = 60; gx < S; gx += 60) { ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, S); ctx.stroke(); }
    for (var gy = 60; gy < S; gy += 60) { ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(S, gy); ctx.stroke(); }

    // frame
    roundRect(ctx, 26, 26, S - 52, S - 52, 34);
    ctx.strokeStyle = 'rgba(255,179,71,0.85)';
    ctx.lineWidth = 5;
    ctx.stroke();
    roundRect(ctx, 40, 40, S - 80, S - 80, 26);
    ctx.strokeStyle = 'rgba(255,123,0,0.28)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // logo
    if (logo) {
      // screen blend: the logo's black plate disappears into the dark card
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.drawImage(logo, 540 - 150, 26, 300, 200);
      ctx.restore();
    } else {
      ctx.fillStyle = '#ffb347';
      ctx.font = '900 58px Arial, sans-serif';
      spaced(ctx, BRAND, 540, 118, 8);
      ctx.fillStyle = '#5f8ba3';
      ctx.font = '700 22px Arial, sans-serif';
      spaced(ctx, 'BUILDING WORLDS. BEYOND LIMITS.', 540, 178, 3);
    }

    // game title
    ctx.fillStyle = '#9aa4b5';
    ctx.font = '700 30px Arial, sans-serif';
    spaced(ctx, GAME, 540, 254, 6);

    // stage pill
    ctx.font = '900 40px Arial, sans-serif';
    var sw = ctx.measureText(m.stage).width;
    var pw = Math.min(920, Math.max(440, sw + 120));
    roundRect(ctx, 540 - pw / 2, 292, pw, 66, 33);
    ctx.fillStyle = 'rgba(255,140,20,0.16)';
    ctx.fill();
    ctx.strokeStyle = '#ffb347';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#ffd9a8';
    ctx.fillText(m.stage, 540, 326);

    // SCORE
    ctx.fillStyle = '#8a94a6';
    ctx.font = '700 26px Arial, sans-serif';
    spaced(ctx, 'SCORE', 540, 392, 10);

    // big score
    var fs = 150;
    ctx.font = '900 ' + fs + 'px Arial, sans-serif';
    while (fs > 76 && ctx.measureText(m.score).width > 900) {
      fs -= 8;
      ctx.font = '900 ' + fs + 'px Arial, sans-serif';
    }
    ctx.save();
    ctx.shadowColor = 'rgba(255,150,40,0.8)';
    ctx.shadowBlur = 42;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(m.score, 540, 470);
    ctx.restore();

    // personal best
    ctx.fillStyle = '#ffd257';
    ctx.font = '700 36px Arial, sans-serif';
    ctx.fillText('BEST ' + m.best, 540, 580);

    // equipped ship
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(540, 880, 150, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    if (shipImg && shipImg.naturalWidth > 0) {
      ctx.save();
      ctx.shadowColor = hex(m.shipColor);
      ctx.shadowBlur = 36;
      // ship sheets are 96 x 96 frames: always draw the first frame
      ctx.drawImage(shipImg, 0, 0, 96, 96, 540 - CARD_SHIP / 2, 748 - CARD_SHIP / 2, CARD_SHIP, CARD_SHIP);
      ctx.restore();
    } else {
      drawVectorShip(ctx, 540, 748, hex(m.shipColor), hex(m.shipCore));
    }

    // ship name
    ctx.fillStyle = '#eafcff';
    ctx.font = '800 32px Arial, sans-serif';
    ctx.fillText(m.ship, 540, 906);
    ctx.fillStyle = '#5f8ba3';
    ctx.font = '700 19px Arial, sans-serif';
    spaced(ctx, 'EQUIPPED SHIP', 540, 940, 4);

    // divider + footer
    ctx.strokeStyle = 'rgba(255,179,71,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(120, 962);
    ctx.lineTo(960, 962);
    ctx.stroke();
    ctx.fillStyle = '#9aa4b5';
    ctx.font = '700 26px Arial, sans-serif';
    ctx.fillText('samisam8.github.io/Lazer_game', 540, 990);
    ctx.fillStyle = '#ffb347';
    ctx.font = '800 24px Arial, sans-serif';
    spaced(ctx, m.tagline, 540, 1024, 4);
  }

  function makeCanvas() {
    var c = document.createElement('canvas');
    c.width = CARD_SIZE;
    c.height = CARD_SIZE;
    return c;
  }

  function canvasToBlob(canvas) {
    return new Promise(function (resolve) {
      try {
        if (canvas.toBlob) {
          canvas.toBlob(function (b) { resolve(b || null); }, 'image/png');
          return;
        }
      } catch (e) { /* fall through */ }
      resolve(null);
    });
  }

  function blobToDataUrl(blob) {
    return new Promise(function (resolve) {
      try {
        var fr = new FileReader();
        fr.onload = function () { resolve(String(fr.result || '')); };
        fr.onerror = function () { resolve(''); };
        fr.readAsDataURL(blob);
      } catch (e) { resolve(''); }
    });
  }

  // Builds the real 1080 x 1080 PNG card. Never rejects: resolves an object
  // { canvas, meta, blob, dataUrl, bytes, w, h, fileName, logoLoaded, shipLoaded }.
  function makeCard(sc) {
    sc = sc || sceneOf();
    if (!sc) return Promise.resolve(null);
    var meta = cardMeta(sc);
    var canvas = makeCanvas();
    if (!canvas.getContext || !canvas.getContext('2d')) return Promise.resolve({ canvas: canvas, meta: meta, blob: null, bytes: 0 });
    var logoUrl = LDD.asset ? LDD.asset('assets/brand/sakka-labs.webp') : 'assets/brand/sakka-labs.webp';
    var shipUrl = shipArt(equipped());
    return Promise.all([loadImage(logoUrl), loadImage(shipUrl)]).then(function (imgs) {
      var logo = imgs[0], shipImg = imgs[1];
      meta.logoLoaded = !!logo;
      meta.shipLoaded = !!shipImg;
      meta.shipUrl = shipUrl ? 'asset' : '';
      paintCard(canvas, meta, logo, shipImg);
      return canvasToBlob(canvas).then(function (blob) {
        if (!blob) {
          var url = '';
          try { url = canvas.toDataURL('image/png'); } catch (e) { url = ''; }
          return { canvas: canvas, meta: meta, blob: null, dataUrl: url, bytes: 0, w: CARD_SIZE, h: CARD_SIZE, fileName: FILE_NAME };
        }
        return blobToDataUrl(blob).then(function (dataUrl) {
          return {
            canvas: canvas, meta: meta, blob: blob, dataUrl: dataUrl,
            bytes: blob.size, w: canvas.width, h: canvas.height, fileName: FILE_NAME
          };
        });
      });
    }, function () {
      return { canvas: canvas, meta: meta, blob: null, bytes: 0, w: canvas.width, h: canvas.height, fileName: FILE_NAME };
    });
  }

  /* --------------------------------------------------------- end card label --- */

  function setShareLabel(sc, en, txt) {
    var cfg = sc && sc._runEnd;
    var b = cfg && cfg.buttons && cfg.buttons[4];
    if (!b) return;
    b.t._en = en;
    var out = txt || tr(en);
    if (b.t._setText) b.t._setText(out); else b.t.setText(out);
    if (LDD.syncShareIcon) LDD.syncShareIcon(sc);
  }

  function showCopied(sc) {
    if (last) { last.copied = true; last.copiedAt = Date.now(); }
    setShareLabel(sc, 'COPIED \u2713');
    if (sc._shareTimer) clearTimeout(sc._shareTimer);
    sc._shareTimer = setTimeout(function () {
      sc._shareTimer = 0;
      if (sc._runEnd && sc._runEndActive && sc._runEnd.layer.visible) setShareLabel(sc, 'SHARE');
    }, COPIED_MS);
  }

  function showShared(sc) {
    var count = getCount();
    var en = 'CARD SHARED \u00D7' + count;
    var txt = tr('CARD SHARED \u00D7{n}').replace('{n}', String(count));
    setShareLabel(sc, en, txt);
    if (sc._shareTimer) clearTimeout(sc._shareTimer);
    sc._shareTimer = setTimeout(function () {
      sc._shareTimer = 0;
      if (sc._runEnd && sc._runEndActive && sc._runEnd.layer.visible) setShareLabel(sc, 'SHARE');
    }, LABEL_MS);
  }

  function bump(sc) {
    var count = getCount() + 1;
    setCount(count);
    if (last) { last.count = count; last.countKey = COUNT_KEY; }
    showShared(sc);
    return count;
  }

  /* ------------------------------------------------------------- fallback --- */

  function legacyCopy(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      ta.style.top = '0';
      document.body.appendChild(ta);
      ta.select();
      var ok = !!(document.execCommand && document.execCommand('copy'));
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }

  function copyText(text) {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(text); });
      }
    } catch (e) { /* fall through to the old copy path */ }
    return Promise.resolve(legacyCopy(text));
  }

  function triggerDownload(blob, fileName) {
    try {
      var a = document.createElement('a');
      var href;
      var revoke = false;
      if (window.URL && window.URL.createObjectURL && blob) {
        href = window.URL.createObjectURL(blob);
        revoke = true;
      } else {
        var c = makeCanvas();
        void c;
        return false;
      }
      a.href = href;
      a.download = fileName || FILE_NAME;
      a.rel = 'noopener';
      a.style.position = 'fixed';
      a.style.left = '-9999px';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        if (a.parentNode) a.parentNode.removeChild(a);
        if (revoke) { try { window.URL.revokeObjectURL(href); } catch (e) { /* ignore */ } }
      }, 1500);
      return true;
    } catch (e) { return false; }
  }

  /* ---------------------------------------------------------------- share --- */

  function shareScore(sc, opts) {
    sc = sc || sceneOf();
    opts = opts || {};
    if (!sc) return Promise.resolve('none');
    var p = payload(sc);
    last = {
      mode: null, payload: p, copied: false, copiedAt: 0, shared: false, copyOk: false,
      at: Date.now(), card: null, bytes: 0, w: 0, h: 0, meta: null, count: getCount(),
      fileName: FILE_NAME, downloaded: false, cancelled: false, login: false
    };

    function doCopy() {
      last.mode = 'copy';
      var full = p.text + '\n' + p.url;
      last.copiedText = full;
      return copyText(full).then(function (ok) {
        last.copyOk = !!ok;
        if (ok) showCopied(sc);
        return ok ? 'copy' : 'failed';
      });
    }

    function doDownload(card) {
      last.mode = 'download';
      var ok = triggerDownload(card.blob, card.fileName);
      last.downloaded = !!ok;
      if (!ok) return doCopy();
      bump(sc);
      return 'download';
    }

    if (opts.forceCopy) return doCopy();

    return makeCard(sc).then(function (card) {
      if (!card || !card.meta || !card.blob) return doCopy();
      last.card = {
        w: card.w, h: card.h, bytes: card.bytes, fileName: card.fileName,
        meta: card.meta, dataUrl: card.dataUrl || ''
      };
      last.w = card.w; last.h = card.h; last.bytes = card.bytes; last.meta = card.meta;
      last.fileName = card.fileName;

      if (!opts.forceDownload) {
        var file = null;
        try { file = new File([card.blob], card.fileName, { type: 'image/png' }); } catch (e) { file = null; }
        var canShare = !!(navigator && typeof navigator.share === 'function' && file &&
          (typeof navigator.canShare !== 'function' || navigator.canShare({ files: [file] })));
        if (canShare) {
          last.mode = 'share';
          try {
            var r = navigator.share({ files: [file], title: p.title, text: p.text });
            if (r && typeof r.then === 'function') {
              return r.then(function () {
                last.shared = true;
                last.fileShared = true;
                bump(sc);
                return 'share';
              }, function (err) {
                if (err && err.name === 'AbortError') { last.cancelled = true; return 'cancelled'; }
                last.shareError = String((err && err.message) || err);
                return doDownload(card);
              });
            }
            last.shared = true;
            last.fileShared = true;
            bump(sc);
            return 'share';
          } catch (e) { last.shareError = String((e && e.message) || e); /* fall through to download */ }
        }
      }
      return doDownload(card);
    }, function () { return doCopy(); });
  }

  function state() {
    return {
      count: getCount(),
      key: COUNT_KEY,
      keyValue: (function () { try { return localStorage.getItem(COUNT_KEY); } catch (e) { return null; } })(),
      shared: !!(last && (last.shared || last.downloaded)),
      last: last,
      label: tr('CARD SHARED \u00D7{n}').replace('{n}', String(getCount())),
      file: FILE_NAME,
      size: CARD_SIZE,
      login: false
    };
  }

  LDD.SHARE_URL = LINK;
  LDD.share = {
    url: LINK,
    title: TITLE,
    size: CARD_SIZE,
    countKey: COUNT_KEY,
    fileName: FILE_NAME,
    payload: payload,
    cardMeta: cardMeta,
    makeCard: makeCard,
    score: shareScore,
    state: state,
    count: getCount,
    last: function () { return last; },
    copiedMs: COPIED_MS
  };
})(window.LDD);
