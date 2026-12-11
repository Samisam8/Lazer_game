/* ============================================================================
 *  LASER DODGE & DASH — languages
 *  One strings table for EN / AR / ES / PT. Screens keep their layout; every
 *  visible text is translated here, and Arabic gets RTL direction plus a
 *  system Arabic font stack (Orbitron and Rajdhani have no Arabic glyphs).
 *  Key: laserdash.lang.v1 (new). Default EN, or AR on an Arabic device.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var KEY = 'laserdash.lang.v1';
  var LANGS = ['en', 'ar', 'es', 'pt'];
  var NAMES = { en: 'EN', ar: 'AR', es: 'ES', pt: 'PT' };
  var AR_FONT = '"Geeza Pro", "Noto Naskh Arabic", "Segoe UI", Tahoma, Arial, sans-serif';
  var W = LDD.W;

  var KEYS = ["LEVELS","LEVEL","CONTINUE","ENDLESS","SURVIVE","DAILY","ONE RUN","HANGAR","SHIPS","BEST","COINS","STARS","SETTINGS","LANGUAGE","CONTROL MODE","AUTO-FIRE","SCREEN SHAKE","SOUND FX","ON","OFF","RELATIVE","ON SHIP","CLOSE","BACK","HOW TO PLAY","LOCKED","PLAY","READY","GALAXY","ENTER","TIP","NODES","LEVEL CLEAR","SHIP DOWN","OUT OF TIME","CAMPAIGN COMPLETE","NEXT LEVEL","REPLAY","MAP","SHARE","COPIED","COPY FAILED","SCORE","BEST SCORE","KILLS","LEFT","GALAXY GATE","SUPPORT THE GAME","PLEASE WAIT","CLAIM AND GO ON","GO ON","NEW SHIP","EDGE","OWNED","PRICE","NOT NOW","BACK TO MAP","REVIVE","DOUBLE COINS","NO AD","AD NOT AVAILABLE","MISSION","ACHIEVEMENTS","CLAIM","FINISH GALAXY","CLEAR LEVEL","One thumb. A highway of lasers.","DRAG TO FLY  ·  AUTO-FIRE ON","ORION GATE","CYGNUS VEIL","ANDROMEDA RIFT","SIRIUS BURN","VEGA DRIFT","LYRA HALO","TAURUS MAW","DRACO COIL","PHOENIX CORE","QUEEN'S ABYSS","Where every pilot starts.","A dust cloud full of guns.","The old galaxy is torn open.","Blue sun, hot lanes.","Aliens ride the current.","A ring of dead ships.","The maw eats fleets.","The coil tightens.","Born again in fire.","The last light dies here.","Drag anywhere. The ship follows your thumb.","Sweep beams come in pairs. Stay between them.","Wall patterns always leave one gap. Find it early.","Dash cancels damage. Save it for the wall.","Drones dive. Shoot them before they reach you.","Graze lasers to charge the screen clear.","Brutes take many hits. Keep moving sideways.","Follow beams chase you. Turn late, not early.","Boss fans spread wide. Cut through the middle.","Everything you learned, at once. Good luck."];
  var RAW = {"ar":"المستويات\nالمستوى\nمتابعة\nبلا نهاية\nانجُ\nيومي\nجولة واحدة\nالحظيرة\nالسفن\nالأفضل\nعملات\nنجوم\nالإعدادات\nاللغة\nوضع التحكم\nإطلاق تلقائي\nاهتزاز الشاشة\nالمؤثرات الصوتية\nتشغيل\nإيقاف\nنسبي\nعلى السفينة\nإغلاق\nرجوع\nكيف تلعب\nمقفل\nالعب\nجاهز\nالمجرة\nدخول\nنصيحة\nعقد\nاكتمل المستوى\nتحطمت السفينة\nانتهى الوقت\nاكتملت الحملة\nالمستوى التالي\nإعادة\nالخريطة\nمشاركة\nتم النسخ\nفشل النسخ\nالنقاط\nأفضل نتيجة\nقتلات\nمتبقٍ\nبوابة المجرة\nادعم اللعبة\nالرجاء الانتظار\nاحصل وتابع\nتابع\nسفينة جديدة\nالميزة\nمملوكة\nالسعر\nليس الآن\nعودة للخريطة\nإحياء\nضاعف العملات\nلا إعلان\nالإعلان غير متاح\nالمهمة\nالإنجازات\nاستلام\nأكمل المجرة\nأكمل المستوى\niseconds. The ship follows your thumb.\n... [line clipped: 3,022 more characters]
  var S = { en: {} };
  ["ar","es","pt"].forEach(function (l) {
    S[l] = {};
    RAW[l].split("\n").forEach(function (v, i) { if (i < KEYS.length) S[l][KEYS[i]] = v; });
  });

    function deviceLang() {
    var l = '';
    try {
      l = (navigator.languages && navigator.languages[0]) || navigator.language || '';
    } catch (e) { l = ''; }
    l = String(l).toLowerCase();
    if (l.indexOf('ar') === 0) return 'ar';
    if (l.indexOf('pt') === 0) return 'pt';
    if (l.indexOf('es') === 0) return 'es';
    return 'en';
  }

  var lang = LDD.safeGet(KEY, '');
  if (LANGS.indexOf(lang) < 0) lang = deviceLang();
  LDD.lang = lang;

  try { document.documentElement.lang = lang; } catch (e) { /* no DOM */ }
  try { document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; } catch (e) { /* no DOM */ }

  function tr(s) {
    if (!s) return s;
    var dict = S[lang];
    if (dict && dict[s]) return dict[s];
    if (lang === 'en') return s;
    var m;
    if ((m = /^LEVEL\s+(\d+)\s*·\s*(.+)$/.exec(s))) return S[lang].LEVEL + ' ' + m[1] + ' · ' + tr(m[2]);
    if ((m = /^GALAXY\s+(\d+)\s*·\s*(.+)$/.exec(s))) return S[lang].GALAXY + ' ' + m[1] + ' · ' + tr(m[2]);
    if ((m = /^GALAXY (\d+)$/.exec(s))) return S[lang].GALAXY + ' ' + m[1];
    if ((m = /^LEVEL (\d+)$/.exec(s))) return S[lang].LEVEL + ' ' + m[1];
    if ((m = /^LEVELS (\d+)-(\d+)$/.exec(s))) return S[lang].LEVELS + ' ' + m[1] + '-' + m[2];
    if ((m = /^STARS ([\d,]+)\/([\d,]+)$/.exec(s))) return S[lang].STARS + ' ' + m[1] + '/' + m[2];
    if ((m = /^COINS ([\d,]+)$/.exec(s))) return S[lang].COINS + ' ' + m[1];
    if ((m = /^PRICE ([\d,]+) COINS$/.exec(s))) return S[lang].PRICE + ' ' + m[1] + ' ' + S[lang].COINS;
    if ((m = /^BUY FOR ([\d,]+) COINS$/.exec(s))) return S[lang].PRICE + ' ' + m[1] + ' ' + S[lang].COINS;
    if ((m = /^CONTINUE TO GALAXY (\d+)$/.exec(s))) return S[lang].CONTINUE + ' · ' + S[lang].GALAXY + ' ' + m[1];
    if ((m = /^FINISH GALAXY (\d+) FIRST$/.exec(s))) return S[lang]['FINISH GALAXY'] + ' ' + m[1];
    if ((m = /^CLEAR LEVEL (\d+) FIRST$/.exec(s))) return S[lang]['CLEAR LEVEL'] + ' ' + m[1];
    return s;
  }

  LDD.t = tr;
  LDD.langName = function () { return NAMES[lang]; };

  function pickFont(f) {
    if (lang !== 'ar') return f;
    if (/mono/i.test(f || '')) return AR_FONT;
    return AR_FONT;
  }

  var doing = false;
  function walk(node, force) {
    if (!node) return;
    var list = node.list || (node.children && node.children.list) || node.children;
    if (list && typeof list.length === 'number') {
      for (var i = 0; i < list.length; i++) walk(list[i], false);
    }
    if (node.type !== 'Text' || typeof node.text !== 'string') return;
    if (typeof node.__en !== 'string') node.__en = node.text;
    var out = tr(node.__en);
    if (out !== node.text) node.setText(out);
    if (lang === 'ar') {
      try {
        node.setFontFamily(AR_FONT);
        if (node.style && node.style.wordWrapWidth) node.setAlign('right');
      } catch (e) { /* text gone */ }
    }
  }

  /** Translate every text in the scene (cheap enough on menu/result changes). */
  LDD.localize = function (scene) {
    if (!scene || doing || lang === 'en') return;
    doing = true;
    try { walk(scene, true); } catch (e) { /* keep playing */ }
    doing = false;
  };

  LDD.setLang = function (code) {
    if (LANGS.indexOf(code) < 0) code = 'en';
    LDD.safeSet(KEY, code);
    LDD.lang = code;
    try { location.reload(); } catch (e) { /* no reload possible */ }
  };

  LDD.langKey = KEY;
  LDD.langPicker = function (scene, first) {
    if (scene.langPickerLayer) return;
    var W = LDD.W;
    var layer = scene.add.container(0, scene.uiOff || 0).setDepth(99);
    var g = scene.add.graphics();
    g.fillStyle(0x02050c, 0.93);
    g.fillRect(0, -300, W, 1400);
    g.fillStyle(0x050d16, 0.99);
    g.fillRoundedRect(24, 200, W - 48, 220, 18);
    g.lineStyle(1.6, LDD.COL.gold, 0.9);
    g.strokeRoundedRect(24, 200, W - 48, 220, 18);
    layer.add(g);
    layer.add(scene.add.text(W / 2, 232, 'LANGUAGE  \u00B7  \u0627\u0644\u0644\u063A\u0629', {
      fontFamily: LDD.MONO, fontSize: '10px', color: '#9fd8e8'
    }).setOrigin(0.5));
    var chips = [];
    for (var i = 0; i < LANGS.length; i++) {
      var x = W / 2 + (i - 1.5) * 80;
      var cg = scene.add.graphics();
      cg.fillStyle(LANGS[i] === lang ? 0x7a4a06 : 0x0b1928, 0.95);
      cg.fillRoundedRect(x - 34, 274, 68, 46, 10);
      cg.lineStyle(1.4, LANGS[i] === lang ? LDD.COL.gold : LDD.COL.cyan, 0.9);
      cg.strokeRoundedRect(x - 34, 274, 68, 46, 10);
      var txt = scene.add.text(x, 297, NAMES[LANGS[i]], {
        fontFamily: LDD.FONT, fontSize: '16px', fontStyle: 'bold', color: '#eafcff'
      }).setOrigin(0.5);
      layer.add([cg, txt]);
      chips.push({ x: x - 34, y: 274, w: 68, h: 46, code: LANGS[i] });
    }
    layer.add(scene.add.text(W / 2, 366, 'EN  \u00B7  \u0627\u0644\u0639\u0631\u0628\u064A\u0629  \u00B7  ES  \u00B7  PT', {
      fontFamily: LDD.MONO, fontSize: '8px', color: '#7ea6bd'
    }).setOrigin(0.5));
    scene.langPickerLayer = layer;
    scene.langChips = chips;
    scene.langFirst = !!first;
  };

  LDD.langHit = function (scene, p) {
    var chips = scene.langChips || [];
    var py = p.y - (scene.uiOff || 0);
    for (var i = 0; i < chips.length; i++) {
      var c = chips[i];
      if (p.x >= c.x && p.x <= c.x + c.w && py >= c.y && py <= c.y + c.h) {
        LDD.audio.ui();
        LDD.setLang(c.code);
        return true;
      }
    }
    return !!scene.langPickerLayer;
  };

  /* First run without a saved language: ask once. */
  var baseShow = LDD.GameScene.prototype.showMenu;
  LDD.GameScene.prototype.showMenu = function () {
    baseShow.call(this);
    var self = this;
    if (!LDD.safeGet(KEY, '')) {
      this.time.delayedCall(300, function () {
        if (self.mode === 'menu' && !self.langPickerLayer) LDD.langPicker(self, true);
      });
    }
  };

  var baseClick = LDD.GameScene.prototype.clickButtons;
  LDD.GameScene.prototype.clickButtons = function (p, off) {
    if (this.langPickerLayer) { LDD.langHit(this, p); return true; }
    return baseClick.call(this, p, off);
  };

  var baseHome = LDD.GameScene.prototype.clickHome;
  LDD.GameScene.prototype.clickHome = function (p) {
    if (this.langPickerLayer) { LDD.langHit(this, p); return true; }
    return baseHome.call(this, p);
  };

  /* Settings: a LANGUAGE row with four chips, added once. */
  var baseBuild = LDD.GameScene.prototype.buildSettings;
  LDD.GameScene.prototype.buildSettings = function () {
    baseBuild.call(this);
    var self = this;
    if (!this.settingsLayer || this.langRowBuilt) return;
    this.langRowBuilt = true;
    var g = this.add.graphics();
    var t = this.add.text(42, 418, 'LANGUAGE', {
      fontFamily: LDD.MONO, fontSize: '10px', fontStyle: 'bold', color: '#cbd5e1'
    });
    this.settingsLayer.add([g, t]);
    this.langBtns = [];
    for (var i = 0; i < LANGS.length; i++) {
      var x = 272 + (i - 1.5) * 46;
      var txt = this.add.text(x, 422, NAMES[LANGS[i]], {
        fontFamily: LDD.MONO, fontSize: '11px', fontStyle: 'bold', color: '#eafcff'
      }).setOrigin(0.5);
      this.settingsLayer.add(txt);
      this.langBtns.push({ x: x - 20, y: 408, w: 40, h: 28, code: LANGS[i], txt: txt, g: g });
    }
    g.lineStyle(1, 0xffffff, 0.08);
    g.lineBetween(42, 444, LDD.W - 42, 444);
    this.paintLangRow();
  };

  LDD.GameScene.prototype.paintLangRow = function () {
    if (!this.langBtns) return;
    var g = this.langBtns[0].g;
    g.clear();
    for (var i = 0; i < this.langBtns.length; i++) {
      var b = this.langBtns[i];
      var on = b.code === lang;
      g.fillStyle(on ? 0x7a4a06 : 0x0b1928, 0.95);
      g.fillRoundedRect(b.x, b.y, b.w, b.h, 8);
      g.lineStyle(1.2, on ? LDD.COL.gold : 0x24505f, 0.9);
      g.strokeRoundedRect(b.x, b.y, b.w, b.h, 8);
      b.txt.setColor(on ? '#ffe9b0' : '#9fc0d4');
    }
  };

  var baseSettings = LDD.GameScene.prototype.clickSettings;
  LDD.GameScene.prototype.clickSettings = function (p) {
    var py = p.y - this.uiOff;
    var btns = this.langBtns || [];
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      if (p.x >= b.x && p.x <= b.x + b.w && py >= b.y && py <= b.y + b.h) {
        LDD.setLang(b.code);
        return;
      }
    }
    return baseSettings.call(this, p);
  };

  /* Translate new screens a few times a second (no per-frame cost). */
  var baseCreate = LDD.GameScene.prototype.create;
  LDD.GameScene.prototype.create = function () {
    baseCreate.call(this);
    var self = this;
    if (lang === 'en') return;
    this.time.addEvent({
      delay: 450, loop: true, callback: function () { LDD.localize(self); }
    });
    this.time.delayedCall(120, function () { LDD.localize(self); });
  };

  LDD.localize(lang);
})(window.LDD);
