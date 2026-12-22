/* ============================================================================
 *  LASER DODGE & DASH — login streak, local dates, menu icons
 *  7-day strip on the home screen, coin rewards 10..100, one tap per local
 *  day. A missed day starts again at day 1. Also holds the shared date and
 *  toast helpers and the four small menu icons (awards, ranks, missions,
 *  prestige badge). New key: laserdash.streak.v1.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var MONO = LDD.MONO;
  var DISPLAY = LDD.DISPLAY || 'Orbitron, Arial, sans-serif';
  var GameScene = LDD.GameScene;

  var KEY = 'laserdash.streak.v1';
  var P_KEY = 'laserdash.prestige.v1';
  var REWARDS = [10, 15, 20, 30, 40, 60, 100];

  function pad(n) {
    return (n < 10 ? '0' : '') + n;
  }

  /* ---------------------------------------------------------- local dates --- */

  LDD.dateKey = function (d) {
    d = d || new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  };

  LDD.todayKey = function () {
    return LDD.dateKey(new Date());
  };

  function parseKey(k) {
    var a = String(k || '').split('-');
    return new Date(parseInt(a[0], 10) || 1970, (parseInt(a[1], 10) || 1) - 1, parseInt(a[2], 10) || 1);
  }

  LDD.addDayKey = function (k, delta) {
    var d = parseKey(k);
    d.setDate(d.getDate() + delta);
    return LDD.dateKey(d);
  };

  LDD.isoWeekKey = function (d) {
    d = d || new Date();
    var t = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    var day = (t.getDay() + 6) % 7;
    t.setDate(t.getDate() - day + 3);
    var y = t.getFullYear();
    var first = new Date(y, 0, 4);
    var fd = (first.getDay() + 6) % 7;
    first.setDate(first.getDate() - fd + 3);
    var wk = 1 + Math.round((t - first) / (7 * 86400000));
    return y + '-W' + pad(wk);
  };

  LDD.localDayNumber = function (k) {
    var d = parseKey(k || LDD.todayKey());
    var e = new Date(1970, 0, 1);
    return Math.round((d - e) / 86400000);
  };

  LDD.toast = function (scene, text, colour) {
    if (scene && scene.showPopup) {
      scene.showPopup(W / 2, scene.H * 0.2, text, colour || COL.gold);
    }
  };

  /* --------------------------------------------------------------- streak --- */

  function loadStreak() {
    var o = LDD.readJSON(KEY, null);
    if (!o || typeof o !== 'object') return { d: '', day: 0, best: 0 };
    return {
      d: typeof o.d === 'string' ? o.d : '',
      day: LDD.clamp(parseInt(o.day, 10) || 0, 0, 7),
      best: LDD.clamp(parseInt(o.best, 10) || 0, 0, 7)
    };
  }

  function saveStreak(s) {
    LDD.safeSet(KEY, JSON.stringify(s));
  }

  LDD.streakInfo = function () {
    var s = loadStreak();
    var today = LDD.todayKey();
    var claimed = s.d === today;
    var next;
    if (claimed) next = s.day;
    else if (s.d === LDD.addDayKey(today, -1)) next = s.day >= 7 ? 1 : s.day + 1;
    else next = 1;
    return {
      state: s,
      claimed: claimed,
      next: next,
      reward: REWARDS[Math.max(0, next - 1)],
      best: s.best
    };
  };

  function systemsOn() {
    return !LDD.systemsUnlocked || LDD.systemsUnlocked();
  }

  GameScene.prototype.claimStreak = function () {
    if (!systemsOn()) return false;
    var info = LDD.streakInfo();
    if (info.claimed) {
      LDD.toast(this, 'STREAK CLAIMED TODAY', COL.steel);
      this.audio.close();
      return false;
    }
    var day = info.next;
    var gain = REWARDS[day - 1];
    saveStreak({ d: LDD.todayKey(), day: day, best: Math.max(info.state.best, day) });
    LDD.addCoins(gain);
    this.audio.mission();
    LDD.toast(this, 'STREAK DAY ' + day + '  +' + gain + ' COINS', COL.gold);
    this.ringPulse(W / 2, this.H * 0.2, COL.gold, 20, 4, 500);
    this.paintStreak();
    this.refreshMenu();
    return true;
  };

  /* ----------------------------------------------------------- menu strip --- */

  var SY = 514;
  var SX = 25;
  var CW = 44;
  var GAP = 4;

  // the next-goal bar (piece 30) pushes the home panels down while it is shown
  function gshift() {
    return (LDD.goal && LDD.goal.shift) ? LDD.goal.shift() : 0;
  }

  GameScene.prototype.buildStreak = function () {
    if (!this.menuLayer || this.streakG) return;
    var g = this.add.graphics();
    this.menuLayer.add(g);
    this.streakG = g;

    this.streakCap = this.add.text(SX, 504, 'LOGIN STREAK  \u00B7  TAP TO CLAIM', {
      fontFamily: MONO, fontSize: '7px', color: '#7ea6bd'
    });
    this.menuLayer.add(this.streakCap);

    this.streakTexts = [];
    for (var i = 0; i < 7; i++) {
      var x = SX + i * (CW + GAP) + CW / 2;
      var t = this.add.text(x, SY + 5, String(i + 1), {
        fontFamily: DISPLAY, fontSize: '10px', fontStyle: 'bold', color: '#5f8ba3'
      }).setOrigin(0.5, 0);
      var c = this.add.text(x, SY + 20, String(REWARDS[i]), {
        fontFamily: MONO, fontSize: '7px', color: '#7ea6bd'
      }).setOrigin(0.5, 0);
      this.menuLayer.add([t, c]);
      this.streakTexts.push({ n: t, c: c });
    }
    this.paintStreak();
  };

  GameScene.prototype.paintStreak = function () {
    if (!this.streakG) return;
    var info = LDD.streakInfo();
    var st = info.state;
    var g = this.streakG;
    g.clear();
    var yesterday = LDD.addDayKey(LDD.todayKey(), -1);
    var linked = info.claimed || st.d === yesterday;
    var upto = info.claimed ? st.day : st.day + 1;
    var oy = gshift();
    var sy0 = SY + oy;

    for (var i = 0; i < 7; i++) {
      var day = i + 1;
      var x = SX + i * (CW + GAP);
      var done = linked && (day < upto || (info.claimed && day === st.day));
      var today = !info.claimed && day === info.next;
      var bg = done ? 0x0c2a1c : today ? 0x2a2208 : 0x0a1420;
      var line = done ? COL.orb : today ? COL.gold : 0x1d4a5c;
      g.fillStyle(bg, 0.95);
      g.fillRoundedRect(x, sy0, CW, 33, 8);
      g.lineStyle(today ? 2 : 1.1, line, today ? 1 : 0.7);
      g.strokeRoundedRect(x, sy0, CW, 33, 8);
      if (done) {
        g.lineStyle(1.8, COL.orb, 0.95);
        g.lineBetween(x + CW / 2 - 6, sy0 + 14, x + CW / 2 - 2, sy0 + 18);
        g.lineBetween(x + CW / 2 - 2, sy0 + 18, x + CW / 2 + 6, sy0 + 8);
      }
      var txt = this.streakTexts[i];
      txt.n.setY(sy0 + 5);
      txt.c.setY(sy0 + 20);
      txt.n.setColor(done ? '#6fbf52' : today ? '#ffd257' : '#5f8ba3');
      txt.c.setColor(done ? '#6fbf52' : today ? '#e0b44d' : '#4c6d7d');
    }
    this.streakCap.setY(504 + oy);
    this.streakCap.setText(info.claimed ?
      'STREAK  \u00B7  DAY ' + st.day + ' CLAIMED  \u00B7  BACK TOMORROW' :
      'STREAK  \u00B7  TAP TO CLAIM DAY ' + info.next + '  +' + info.reward)
      .setColor(info.claimed ? '#7ea6bd' : '#e0b44d');
  };

  /* ------------------------------------------------------- prestige badge --- */

  LDD.prestigeInfo = function () {
    var o = LDD.readJSON(P_KEY, null);
    var n = o ? Math.max(0, parseInt(o.n, 10) || 0) : 0;
    var full = LDD.LEVELS.length;
    var stars = LDD.levelTotalStars();
    return { n: n, done: stars >= full * 3, stars: stars, max: full * 3 };
  };

  LDD.savePrestige = function (n) {
    LDD.safeSet(P_KEY, JSON.stringify({ n: Math.max(0, n | 0), d: LDD.todayKey() }));
  };

  /* ---------------------------------------------------------- menu icons --- */

  var ICONS = [
    { id: 'awards', x: 26, colour: COL.gold },
    { id: 'ranks', x: 60, colour: COL.cyan },
    { id: 'daily', x: 94, colour: COL.magenta }
  ];

  GameScene.prototype.setMenuChrome = function (visible) {
    var on = !!visible && systemsOn();
    if (this.iconG) this.iconG.setVisible(on);
    if (this.prestigeNum) this.prestigeNum.setVisible(on);
    if (this.streakG) this.streakG.setVisible(on);
    if (this.streakCap) this.streakCap.setVisible(on);
    if (this.streakTexts) {
      for (var i = 0; i < this.streakTexts.length; i++) {
        this.streakTexts[i].n.setVisible(on);
        this.streakTexts[i].c.setVisible(on);
      }
    }
    if (this.misG) this.misG.setVisible(on);
    if (this.misLabels) {
      for (var j = 0; j < this.misLabels.length; j++) this.misLabels[j].setVisible(on);
    }
  };

  GameScene.prototype.buildMenuIcons = function () {
    if (!this.menuLayer || this.iconG) return;
    var g = this.add.graphics().setDepth(60);
    this.menuLayer.add(g);
    this.iconG = g;
    this.prestigeNum = this.add.text(140, 36, '', {
      fontFamily: DISPLAY, fontSize: '7px', fontStyle: 'bold', color: '#0b0510'
    }).setOrigin(0.5);
    this.menuLayer.add(this.prestigeNum);
    this.paintMenuIcons();
  };

  GameScene.prototype.paintMenuIcons = function () {
    if (!this.iconG) return;
    this.iconG.setVisible(systemsOn() && !this.awardsOpen && !this.boardOpen && !this.misOpen &&
      !this.nameOpen && !this.prestigeOpen);
    if (this.prestigeNum) this.prestigeNum.setVisible(systemsOn() && !this.awardsOpen && !this.boardOpen &&
      !this.misOpen && !this.nameOpen && !this.prestigeOpen);
    var g = this.iconG;
    var p = LDD.prestigeInfo();
    g.clear();
    for (var i = 0; i < ICONS.length; i++) {
      var ic = ICONS[i];
      g.fillStyle(0x0b1120, 0.92);
      g.fillCircle(ic.x, 26, 14);
      g.lineStyle(1.4, ic.colour, 0.9);
      g.strokeCircle(ic.x, 26, 14);
    }
    // trophy
    g.lineStyle(1.7, COL.gold, 0.95);
    g.beginPath();
    g.arc(26, 23, 4.2, 0.15, Math.PI - 0.15);
    g.strokePath();
    g.lineBetween(26, 27.2, 26, 30);
    g.lineBetween(22.8, 31, 29.2, 31);
    // rank bars
    g.fillStyle(COL.cyan, 0.95);
    g.fillRect(56, 25, 2.4, 5);
    g.fillRect(60, 21, 2.4, 9);
    g.fillRect(64, 18, 2.4, 12);
    // mission list
    g.lineStyle(1.4, COL.magenta, 0.95);
    for (var r = 0; r < 3; r++) {
      var y = 21 + r * 4;
      g.lineBetween(89, y, 93, y);
      g.lineBetween(95.4, y - 1.4, 97.8, y + 1.2);
    }
    // prestige badge
    g.fillStyle(0x140b18, 0.92);
    g.fillCircle(128, 26, 14);
    g.lineStyle(1.4, COL.violet, p.n > 0 ? 1 : 0.5);
    g.strokeCircle(128, 26, 14);
    if (p.n > 0) {
      g.fillStyle(COL.violet, 0.9);
      g.beginPath();
      for (var k = 0; k < 10; k++) {
        var ang = -Math.PI / 2 + Math.PI * k / 5;
        var rr = k % 2 === 0 ? 7 : 3;
        if (k === 0) g.moveTo(128 + Math.cos(ang) * rr, 26 + Math.sin(ang) * rr);
        else g.lineTo(128 + Math.cos(ang) * rr, 26 + Math.sin(ang) * rr);
      }
      g.closePath();
      g.fillPath();
      g.fillStyle(COL.violet, 1);
      g.fillCircle(140, 36, 6.5);
    } else {
      g.lineStyle(1.4, COL.violet, 0.7);
      g.strokeCircle(128, 26, 5);
    }
    if (this.prestigeNum) this.prestigeNum.setText(p.n > 0 ? String(p.n) : '');
  };

  function iconHit(p) {
    for (var i = 0; i < ICONS.length; i++) {
      if (Math.hypot(p.x - ICONS[i].x, p.y - 26) <= 20) return ICONS[i].id;
    }
    if (Math.hypot(p.x - 128, p.y - 26) <= 20) return 'prestige';
    return '';
  }

  /** One entry point for the icons, mission cards, streak strip and screens. */
  GameScene.prototype.retClick = function (p) {
    if (this.nameOpen && this.clickName) return this.clickName(p);
    if (this.boardOpen) return this.clickBoard(p);
    if (this.awardsOpen) return this.clickAwards(p);
    if (this.misOpen) return this.clickMissions(p);
    if (this.prestigeOpen) return this.clickPrestige(p);
    if (this.mode !== 'menu') return false;
    if (!systemsOn()) return false;

    var hit = iconHit(p);
    if (hit === 'awards' && this.openAwards) { LDD.audio.ui(); this.openAwards(); return true; }
    if (hit === 'ranks' && this.openBoard) { LDD.audio.ui(); this.openBoard(); return true; }
    if (hit === 'daily' && this.openMissions) { LDD.audio.ui(); this.openMissions(); return true; }
    if (hit === 'prestige' && this.openPrestige) {
      var pr = LDD.prestigeInfo();
      if (!pr.done) {
        this.audio.close();
        LDD.toast(this, 'PRESTIGE LOCKED  \u00B7  ' + pr.stars + '/' + pr.max + ' STARS', COL.steel);
        return true;
      }
      LDD.audio.ui();
      this.openPrestige();
      return true;
    }

    var py = p.y - this.uiOff;
    var oy = gshift();
    if (p.x >= SX - 4 && p.x <= SX + 7 * (CW + GAP) + 2 &&
      py >= 502 + oy && py <= SY + oy + 36) {
      this.claimStreak();
      return true;
    }
    return false;
  };

  var baseMenu = GameScene.prototype.buildMenu;
  GameScene.prototype.buildMenu = function () {
    baseMenu.call(this);
    this.buildStreak();
    this.buildMenuIcons();
  };

  var baseShow = GameScene.prototype.showMenu;
  GameScene.prototype.showMenu = function () {
    baseShow.call(this);
    this.setMenuChrome(true);
    this.paintStreak();
    this.paintMenuIcons();
  };

  var baseRefresh = GameScene.prototype.refreshMenu;
  GameScene.prototype.refreshMenu = function () {
    baseRefresh.call(this);
    this.paintStreak();
    this.paintMenuIcons();
  };
})(window.LDD);
