/* ============================================================================
 *  LASER DODGE & DASH — showroom link inside the hangar
 *  The dock draws its own layout, so this small file adds the SHOWROOM button
 *  to it and makes sure the six-ship layer is built before it opens.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var MONO = LDD.MONO;
  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  var baseBuild = GameScene.prototype.buildSkins;
  GameScene.prototype.buildSkins = function () {
    baseBuild.call(this);
    if (this.buildShowroom && !this.showroomCards) this.buildShowroom();

    this.dockShowroom = this.add.text(W / 2, 566, 'SHOWROOM', {
      fontFamily: MONO,
      fontSize: '9px',
      fontStyle: 'bold',
      color: '#c4b5fd'
    }).setOrigin(0.5);
    this.skinsLayer.add(this.dockShowroom);
  };

  var baseAct = GameScene.prototype.dockAct;
  GameScene.prototype.dockAct = function (h) {
    if (h.act === 'showroom') {
      LDD.audio.ui();
      this.openShowroom();
      return;
    }
    return baseAct.apply(this, arguments);
  };

  var baseOpen = GameScene.prototype.openShowroom;
  GameScene.prototype.openShowroom = function () {
    if (!this.showroomCards && this.buildShowroom) this.buildShowroom();
    return baseOpen.apply(this, arguments);
  };

  // click zone under the fleet grid
  var baseClick = GameScene.prototype.clickSkins;
  GameScene.prototype.clickSkins = function (p) {
    var py = p.y - this.uiOff;
    if (this.showroomCards && Math.abs(p.x - W / 2) <= 70 && py >= 554 && py <= 578) {
      this.dockAct({ act: 'showroom' });
      return;
    }
    return baseClick.apply(this, arguments);
  };
})(window.LDD);
