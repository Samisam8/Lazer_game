/* ============================================================================
 *  LASER DODGE & DASH — share the score (Web Share + clipboard fallback)
 *  The end card has one SHARE SCORE button. On tap:
 *    - navigator.share available -> shares { title, text, url } with the game
 *      link https://samisam8.github.io/Lazer_game/
 *    - not available -> copies the same short text (plus the link) to the
 *      clipboard and shows COPIED in the button for two seconds
 *  The message follows the current language (en / ar / fr / es) and tells the
 *  stage number and the score. A rejected share also falls back to the copy.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var URL = 'https://samisam8.github.io/Lazer_game/';
  var TITLE = 'Laser Dodge & Dash';
  var STAGE_TPL = 'I reached stage {n} in Laser Dodge & Dash with {score} points! Can you beat me?';
  var WAVE_TPL = 'I reached wave {n} in Laser Dodge & Dash with {score} points! Can you beat me?';
  var COPIED_MS = 2000;

  var last = null;

  function sceneOf() {
    var g = window.__lddGame;
    return g && g.scene && g.scene.scenes && g.scene.scenes[0];
  }

  function tr(s) {
    return LDD.t ? LDD.t(s) : s;
  }

  function payload(sc) {
    if (sc.weekly && LDD.weekly) {
      // Weekly Challenge: exact fixed text, no translation, always English.
      var w = sc.weeklyInfo || LDD.weekly.current();
      var text = LDD.weekly.shareText(sc.score || 0, w);
      return { title: TITLE, text: text, url: URL, weekly: true };
    }
    var camp = !!(sc.campaign && sc.levelNum > 0 && sc.levelDef);
    var tpl = camp ? STAGE_TPL : WAVE_TPL;
    var n = camp ? sc.levelNum : (sc.wave || 1);
    var score = LDD.fmt ? LDD.fmt(sc.score || 0) : String(sc.score || 0);
    var text = tr(tpl).replace('{n}', String(n)).replace('{score}', score);
    return { title: TITLE, text: text, url: URL };
  }

  function setShareLabel(sc, en) {
    var cfg = sc && sc._runEnd;
    var b = cfg && cfg.buttons && cfg.buttons[4];
    if (!b) return;
    b.t._en = en;
    var txt = tr(en);
    if (b.t._setText) b.t._setText(txt); else b.t.setText(txt);
    if (LDD.syncShareIcon) LDD.syncShareIcon(sc);
  }

  function showCopied(sc) {
    if (last) { last.copied = true; last.copiedAt = Date.now(); }
    setShareLabel(sc, 'COPIED \u2713');
    if (sc._shareTimer) clearTimeout(sc._shareTimer);
    sc._shareTimer = setTimeout(function () {
      sc._shareTimer = 0;
      if (sc._runEnd && sc._runEndActive && sc._runEnd.layer.visible) setShareLabel(sc, sc.weekly ? 'SHARE' : 'SHARE SCORE');
    }, COPIED_MS);
  }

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

  function shareScore(sc, forceCopy) {
    sc = sc || sceneOf();
    if (!sc) return Promise.resolve('none');
    var p = payload(sc);
    last = { mode: null, payload: p, copied: false, copiedAt: 0, shared: false, copyOk: false, at: Date.now() };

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

    if (!forceCopy && navigator && typeof navigator.share === 'function') {
      last.mode = 'share';
      try {
        var r = navigator.share({ title: p.title, text: p.text, url: p.url });
        if (r && typeof r.then === 'function') {
          return r.then(function () { last.shared = true; return 'share'; }, function () { return doCopy(); });
        }
        last.shared = true;
        return Promise.resolve('share');
      } catch (e) {
        return doCopy();
      }
    }
    return doCopy();
  }

  LDD.SHARE_URL = URL;
  LDD.share = {
    url: URL,
    title: TITLE,
    payload: payload,
    score: shareScore,
    last: function () { return last; },
    copiedMs: COPIED_MS
  };
})(window.LDD);
