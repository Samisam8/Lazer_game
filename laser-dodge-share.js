/* ============================================================================
 *  LASER DODGE & DASH — result share button
 *  Copies a short line (level, galaxy, score) to the clipboard. If the async
 *  clipboard is blocked, it falls back to a hidden textarea. No network call.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var MONO = LDD.MONO;
  var GameScene = LDD.GameScene;

  function shareText(scene) {
    var d = scene.levelDef || {};
    var g = LDD.galaxyDef ? LDD.galaxyDef(d.galaxy || 1) : { name: '' };
    return 'Laser Dodge & Dash \u2014 ' + LDD.t('LEVEL') + ' ' + (scene.levelNum || 1) +
      ' \u00B7 ' + g.name + ' \u00B7 ' + LDD.t('SCORE') + ' ' + LDD.fmt(scene.score || 0);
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
      ta.setSelectionRange(0, text.length);
      var ok = document.execCommand && document.execCommand('copy');
      document.body.removeChild(ta);
      return !!ok;
    } catch (e) {
      return false;
    }
  }

  function copy(text, done) {
    var finish = function (ok) { done(ok); };
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () { finish(true); }, function () {
          finish(legacyCopy(text));
        });
        return;
      }
    } catch (e) { /* fall through */ }
    finish(legacyCopy(text));
  }

  var baseBuild = GameScene.prototype.buildLevelResult;
  GameScene.prototype.buildLevelResult = function () {
    baseBuild.call(this);
    if (!this.resultLayer || this.shareChip) return;
    var g = this.add.graphics();
    g.fillStyle(0x0b1928, 0.96);
    g.fillRoundedRect(316, 42, 48, 28, 8);
    g.lineStyle(1.1, COL.cyan, 0.9);
    g.strokeRoundedRect(316, 42, 48, 28, 8);
    var t = this.add.text(340, 56, 'SHARE', {
      fontFamily: MONO, fontSize: '7.5px', fontStyle: 'bold', color: '#bdfbff'
    }).setOrigin(0.5);
    this.resultLayer.add([g, t]);
    this.shareChip = { x: 316, y: 42, w: 48, h: 28, g: g, t: t, on: false };
  };

  var baseResult = GameScene.prototype.showLevelResult;
  GameScene.prototype.showLevelResult = function (win, reason) {
    baseResult.call(this, win, reason);
    var c = this.shareChip;
    if (!c) return;
    c.g.setVisible(true);
    c.t.setVisible(true).setText(LDD.t('SHARE'));
  };

  var baseClick = GameScene.prototype.clickButtons;
  GameScene.prototype.clickButtons = function (p, off) {
    var c = this.shareChip;
    if (c && this.resultLayer && this.resultLayer.visible) {
      var py = p.y - off;
      if (p.x >= c.x && p.x <= c.x + c.w && py >= c.y && py <= c.y + c.h) {
        LDD.audio.ui();
        var self = this;
        copy(shareText(this), function (ok) {
          LDD.toast(self, LDD.t(ok ? 'COPIED' : 'COPY FAILED'), ok ? COL.gold : COL.laser);
        });
        return true;
      }
    }
    return baseClick.call(this, p, off);
  };
})(window.LDD);
