/* ============================================================================
 *  LASER DODGE & DASH â€” art polish and feel
 *  Deep nebula layers, a soft vignette, richer blasts, a glowing engine,
 *  thin HUD frames, and the moment-to-moment juice: a short hit-stop on boss
 *  hits, a red flash when hurt, and a wave-clear beat. All Graphics/Text.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var MONO = LDD.MONO;
  var GameScene = LDD.GameScene;

  var baseCreate = GameScene.prototype.create;
  GameScene.prototype.create = function () {
    baseCreate.call(this);
    this.buildPretty();
  };

  GameScene.prototype.buildPretty = function () {
    this.hitStopT = 0;

    // soft vignette, built once into a canvas texture
    if (!this.textures.exists('vignette')) {
      var size = 160;
      var tex = this.textures.createCanvas('vignette', size, size);
      var ctx = tex.context;
      var grad = ctx.createRadialGradient(80, 80, 26, 80, 80, 84);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.62, 'rgba(0,0,0,0.10)');
      grad.addColorStop(1, 'rgba(0,0,0,0.55)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
      tex.refresh();
    }

    if (!this.vignette) {
      this.vignette = this.add.image(W / 2, this.H / 2, 'vignette')
        .setDisplaySize(W * 1.04, this.H * 1.04)
        .setDepth(15)
        .setAlpha(0.9);
    }

    if (!this.nebLayers) {
      this.nebLayers = [];
      var specs = [
        { x: 0.22, y: 0.18, s: 6.2, c: COL.violet, a: 0.07, sp: 9 },
        { x: 0.82, y: 0.52, s: 7.0, c: COL.magenta, a: 0.05, sp: 5 },
        { x: 0.36, y: 0.82, s: 6.6, c: COL.cyan, a: 0.045, sp: 13 }
      ];
      for (var i = 0; i < specs.length; i++) {
        var s = specs[i];
        var img = this.add.image(W * s.x, this.H * s.y, 'glow')
          .setScale(s.s)
          .setTint(s.c)
          .setAlpha(s.a)
          .setBlendMode(Phaser.BlendModes.ADD)
          .setDepth(0.5);
        this.tweens.add({
          targets: img,
          y: img.y + 26,
          alpha: s.a * 0.55,
          duration: 5200 + i * 1400,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut'
        });
        this.nebLayers.push(img);
      }
    }

    if (!this.alienBurst) {
      this.alienBurst = this.add.particles(0, 0, 'glow', {
        lifespan: { min: 280, max: 640 },
        speed: { min: 50, max: 260 },
        scale: { start: 0.3, end: 0 },
        alpha: { start: 1, end: 0 },
        tint: [0xb47bff, 0x35e0c0, 0xff6ad5, 0xffffff],
        blendMode: 'ADD',
        emitting: false
      }).setDepth(9);
    }

    if (!this.gEngine) {
      this.gEngine = this.add.graphics().setDepth(7).setBlendMode(Phaser.BlendModes.ADD);
    }
    if (!this.gPanel) {
      this.gPanel = this.add.graphics().setDepth(21);
    }
  };

  GameScene.prototype.resizePretty = function () {
    if (this.vignette) {
      this.vignette.setPosition(W / 2, this.H / 2).setDisplaySize(W * 1.04, this.H * 1.04);
    }
    if (this.nebLayers) {
      var xs = [0.22, 0.82, 0.36];
      var ys = [0.18, 0.52, 0.82];
      for (var i = 0; i < this.nebLayers.length; i++) {
        this.nebLayers[i].setPosition(W * xs[i], this.H * ys[i]);
      }
    }
  };

  /* ------------------------------------------------------------ hit-stop --- */

  GameScene.prototype.hitStop = function (ms) {
    this.hitStopT = Math.max(this.hitStopT || 0, Math.min(90, ms) / 1000);
  };

  var baseUpdate = GameScene.prototype.update;
  GameScene.prototype.update = function (time, delta) {
    if (this.hitStopT > 0) {
      this.hitStopT -= Math.min(delta, 50) / 1000;
      baseUpdate.call(this, time, Math.max(2, delta * 0.16));
      return;
    }
    baseUpdate.call(this, time, delta);
  };

  /* ---------------------------------------------------------- shockwave ---- */

  GameScene.prototype.shockwave = function (x, y, color, size) {
    var s = size || 40;
    this.ringPulse(x, y, color, s * 0.25, 2.4, 420);
    this.ringPulse(x, y, 0xffffff, s * 0.12, 3.2, 300);
  };

  /* --------------------------------------------------------- ship shading -- */

  var baseDrawShip = GameScene.prototype.drawShip;
  GameScene.prototype.drawShip = function () {
    baseDrawShip.call(this);
    var g = this.shipBody;
    var sk = this.skin || LDD.equippedSkin();

    g.fillStyle(0xffffff, 0.13);
    g.fillTriangle(0, -20.5, -2.2, -6, 0, -3);
    g.lineStyle(1, 0xffffff, 0.22);
    g.lineBetween(-6.4, -9, -8.4, 3);

    g.fillStyle(sk.core, 0.30);
    g.fillEllipse(2.6, -6.6, 2.2, 5.2);

    g.fillStyle(0x000000, 0.30);
    g.fillTriangle(0, 12, -3, 9, 3, 9);
    g.lineStyle(1, sk.body, 0.55);
    g.lineBetween(-6.6, 12.5,!¬¹½É”°€À¸ÄØ€¨™±¥¬¤ì(€€€œ¹™¥±±¥É±”¡Ñ¡¥Ì¹Í¡¥À¹à€´€ÄÀ°ä°€ÄÀ€¨‰½½ÍĞ¤ì(€€€œ¹™¥±±¥É±”¡Ñ¡¥Ì¹Í¡¥À¹à€¬€ÄÀ°ä°€ÄÀ€¨‰½½ÍĞ¤ì(€€€œ¹™¥±±MÑå±”¡Í¬¹‰½‘ä°€À¸ĞÔ€¨™±¥¬¤ì(€€€œ¹™¥±±¥É±”¡Ñ¡¥Ì¹Í¡¥À¹à€´€ÄÀ°ä°€Ğ¸Ø€¨‰½½ÍĞ¤ì(€€€œ¹™¥±±¥É±”¡Ñ¡¥Ì¹Í¡¥À¹à€¬€ÄÀ°ä°€Ğ¸Ø€¨‰½½ÍĞ¤ì(€€€œ¹™¥±±MÑå±” Áá™™™™™˜°€À¸ÔÔ€¨™±¥¬¤ì(€€€œ¹™¥±±¥É±”¡Ñ¡¥Ì¹Í¡¥À¹à°ä€´€Ä°€È¸È¤ì(€ôì((€€¼¨€´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´´™••‘‰…¬€´´€¨¼((€Ù…È‰…Í•…µ…”€ô…µ•M•¹”¹ÁÉ½Ñ½ÑåÁ”¹‘…µ…•A±…å•Èì(€…µ•M•¹”¹ÁÉ½Ñ½ÑåÁ”¹‘…µ…•A±…å•È€ô™Õ¹Ñ¥½¸€¡‘µœ°Íà°Íä¤ì(€€€Ù…È‰•™½É”€ôÑ¡¥Ì¹…µÁ…¥¸€üÑ¡¥Ì¹¡¥ÑÍ1•™Ğ€èÑ¡¥Ì¹Í¡¥•±ì(€€€Ù…È¥¹Ø€ôÑ¡¥Ì¹¥¹ÙÕ±¹5Ìì(€€€‰…Í•…µ…”¹…±°¡Ñ¡¥Ì°‘µœ°Íà°Íä¤ì(€€€Ù…È…™Ñ•È€ôÑ¡¥Ì¹…µÁ…¥¸€üÑ¡¥Ì¹¡¥ÑÍ1•™Ğ€èÑ¡¥Ì¹Í¡¥•±ì(€€€¥˜€¡…™Ñ•È€„ôô‰•™½É”€˜˜Ñ¡¥Ì¹¥¹ÙÕ±¹5Ì€„ôô¥¹Ø¤ì(€€€€€Ñ¡¥Ì¹…µ•É…Ì¹µ…¥¸¹™±…Í  ÄÄÀ°€ÄÈÀ°€ÄĞ°€ÌĞ¤ì(€€€€€Ñ¡¥Ì¹Í¡½­İ…Ù”¡Ñ¡¥Ì¹Í¡¥À¹à°Ñ¡¥Ì¹Í¡¥À¹ä°=0¹±…Í•È°€ÔÈ¤ì(€€€ô(€ôì((€Ù…È‰…Í•=Éˆ€ô…µ•M•¹”¹ÁÉ½Ñ½ÑåÁ”¹½±±•Ñ=Éˆì(€…µ•M•¹”¹ÁÉ½Ñ½ÑåÁ”¹½±±•Ñ=Éˆ€ô™Õ¹Ñ¥½¸€¡½Éˆ¤ì(€€€‰…Í•=Éˆ¹…±°¡Ñ¡¥Ì°½Éˆ¤ì(€€€¥˜€¡Ñ¡¥Ì¹Á½İ•È¹µ…¹•Ğ€ø€À¤ì(€€€€€Ñ¡¥Ì¹É¥¹AÕ±Í”¡Ñ¡¥Ì¹Í¡¥À¹à°Ñ¡¥Ì¹Í¡¥À¹ä°=0¹½±°€ÈØ°€È¸à°€ÌÈÀ¤ì(€€€ô(€ôì((€Ù…È‰…Í•]…Ù•Ì€ô…µ•M•¹”¹ÁÉ½Ñ½ÑåÁ”¹ÕÁ‘…Ñ•]…Ù•Ìì(€…µ•M•¹”¹ÁÉ½Ñ½ÑåÁ”¹ÕÁ‘…Ñ•]…Ù•Ì€ô™Õ¹Ñ¥½¸€¡‘Ğ¤ì(€€€Ù…È‰•™½É”€ôÑ¡¥Ì¹İ…Ù”ì(€€€‰…Í•]…Ù•Ì¹…±°¡Ñ¡¥Ì°‘Ğ¤ì(€€€¥˜€¡Ñ¡¥Ì¹İ…Ù”€ø‰•™½É”€˜˜€…Ñ¡¥Ì¹‰½ÍÌ¤ì(€€€€€Ñ¡¥Ì¹Í½É”€¬ô€ÄÈÀì(€€€€€Ñ¡¥Ì¹É¥¹AÕ±Í”¡Ñ¡¥Ì¹Í¡¥À¹à°Ñ¡¥Ì¹Í¡¥À¹ä°=0¹¥”°€ÄØ°€Ô°€ĞĞÀ¤ì(€€€€€Ñ¡¥Ì¹Í¡½­İ…Ù”¡Ñ¡¥Ì¹Í¡¥À¹à°Ñ¡¥Ì¹Í¡¥À¹ä°=0¹å…¸°€ÔØ¤ì(€€€€€Ñ¡¥Ì¹Í¡½İA½ÁÕÀ¡Ñ¡¥Ì¹Í¡¥À¹à°Ñ¡¥Ì¹Í¡¥À¹ä€´€ĞØ°€]Y1H€€¬ÄÈÀœ°=0¹½±¤ì(€€€ô(€ôì((€Ù…È‰…Í•I•¹‘•É!Õ€ô…µ•M•¹”¹ÁÉ½Ñ½ÑåÁ”¹É•¹‘•É!Õì(€…µ•M•¹”¹ÁÉ½Ñ½ÑåÁ”¹É•¹‘•É!Õ€ô™Õ¹Ñ¥½¸€ ¤ì(€€€‰…Í•I•¹‘•É!Õ¹…±°¡Ñ¡¥Ì¤ì(€€€Ù…Èœ€ôÑ¡¥Ì¹A…¹•°ì(€€€¥˜€ …œ¤É•ÑÕÉ¸ì(€€€œ¹±•…È ¤ì(€€€¥˜€ …Ñ¡¥Ì¹¡Õ‘=¸ñğÑ¡¥Ì¹µ½‘”€ôôô€½Ù•ÈœñğÑ¡¥Ì¹µ½‘”€ôôô€µ•¹Ôœ¤É•ÑÕÉ¸ì((€€€€¼¼Í±¥´™É…µ•Ì¥Ù”Ñ¡”!U„±•…È¡¥•É…É¡ä(€€€œ¹™¥±±MÑå±” ÁàÀÈÀÌÁ„°€À¸Ô¤ì(€€€œ¹™¥±±I½Õ¹‘•‘I•Ğ ä°€Ô°€ÄÌà°€ØÈ°€ä¤ì(€€€œ¹±¥¹•MÑå±” Ä°=0¹å…¸°€À¸ÈÈ¤ì(€€€œ¹ÍÑÉ½­•I½Õ¹‘•‘I•Ğ ä°€Ô°€ÄÌà°€ØÈ°€ä¤ì(€€€œ¹™¥±±MÑå±”¡=0¹å…¸°€À¸Ü¤ì(€€€œ¹™¥±±I•Ğ ä°€Ô°€È°€ØÈ¤ì((€€€œ¹±¥¹•MÑå±” Ä°=0¹å…¸°€À¸Äà¤ì(€€€œ¹ÍÑÉ½­•I½Õ¹‘•‘I•Ğ¡\€´€ÄÈĞ°€Ô°€ÄÄÔ°€ÌÀ°€ä¤ì(€€€œ¹™¥±±MÑå±” ÁàÀÈÀÌÁ„°€À¸ĞÔ¤ì(€€€œ¹™¥±±I½Õ¹‘•‘I•Ğ¡\€´€ÄÈĞ°€Ô°€ÄÄÔ°€ÌÀ°€ä¤ì(€€€œ¹±¥¹•MÑå±” Ä°=0¹½±°€À¸ÌÔ¤ì(€€€œ¹±¥¹•	•Ñİ••¸¡\€´€ÄÄØ°€Ô°\€´€ÈÈ°€Ô¤ì(€ôì)ô¤¡İ¥¹‘½Ü¹1¤ì(