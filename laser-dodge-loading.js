/* ============================================================================
 *  LASER DODGE & DASH — brand loading screen + wide-screen page picture
 *  The overlay is plain HTML on top of the canvas. Its bar follows the real
 *  Phaser loader progress, then the overlay fades out when the scene is ready.
 *  On a wide window the current galaxy picture fills the page behind the
 *  centred portrait canvas.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  var OVERLAY = document.getElementById('boot');
  var FILL = document.getElementById('loadFill');
  var TRACK = document.getElementById('loadTrack');
  var PAGEBG = document.getElementById('pagebg');
  var faded = false;
  var bootStart = (window.performance && performance.now) ? performance.now() : 0;
  var BOOT_SHOW_AFTER = 650;
  // The overlay stays hidden while boot is fast; it shows only if loading drags on.
  var showTimer = setTimeout(function () {
    if (!faded && OVERLAY) OVERLAY.classList.add('show');
  }, BOOT_SHOW_AFTER);

  LDD.loadProgress = function (value) {
    var p = Math.max(0, Math.min(1, value || 0));
    if (FILL) FILL.style.width = Math.round(p * 100) + '%';
    if (TRACK) TRACK.setAttribute('aria-valuenow', String(Math.round(p * 100)));
  };

  LDD.hideLoading = function () {
    if (!OVERLAY || faded) return;
    faded = true;
    clearTimeout(showTimer);
    LDD.bootMs = Math.round(((window.performance && performance.now) ? performance.now() : 0) - bootStart);
    LDD.loadProgress(1);
    // Mission 7: the overlay stops taking input at once; only the fade keeps 350 ms
    OVERLAY.classList.add('done');
    setTimeout(function () { OVERLAY.style.display = 'none'; }, 520);
  };

  /* The page picture follows the galaxy on the map and in play. */
  LDD.setPageBg = function (galaxy) {
    if (!PAGEBG) return;
    var src = galaxy > 0 ? 'assets/bg/galaxy' + galaxy + '.webp' : 'assets/bg-menu.jpg';
    PAGEBG.style.backgroundImage = 'url("' + LDD.asset(src) + '")';
  };

  var basePreload = GameScene.prototype.preload;
  GameScene.prototype.preload = function () {
    var self = this;
    this.load.on('progress', function (v) { LDD.loadProgress(v); });
    this.load.on('loaderror', function () { /* one missing file must not stop the game */ });
    basePreload.call(this);
    // assets already in the browser cache may finish before create runs
    if (this.load.totalToLoad > 0 && this.load.progress >= 1) LDD.loadProgress(1);
  };

  // the overlay stays up until the first scene is fully built
  var baseCreate = GameScene.prototype.create;
  GameScene.prototype.create = function () {
    baseCreate.apply(this, arguments);
    LDD.hideLoading();
  };

  var baseShowMenu = GameScene.prototype.showMenu;
  GameScene.prototype.showMenu = function () {
    baseShowMenu.call(this);
    LDD.setPageBg(0);
  };

  var basePaintLevels = GameScene.prototype.paintLevels;
  GameScene.prototype.paintLevels = function () {
    basePaintLevels.call(this);
    LDD.setPageBg(this.mapGalaxy || 0);
  };

  var baseStartGame = GameScene.prototype.startGame;
  GameScene.prototype.startGame = function () {
    baseStartGame.apply(this, arguments);
    LDD.setPageBg(this.mapGalaxy || LDD.currentGalaxy());
  };

  LDD.setPageBg(0);

  // The scripts load one after another: if the scene was already built before
  // this file ran, the overlay must still fade out.
  try {
    var g0 = window.__lddGame;
    var sc0 = g0 && g0.scene && g0.scene.scenes && g0.scene.scenes[0];
    if (sc0 && sc0.ship) LDD.hideLoading();
  } catch (e) { /* ignore */ }
})(window.LDD);
