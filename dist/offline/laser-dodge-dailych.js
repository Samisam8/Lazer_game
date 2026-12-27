/* ============================================================================
 *  LASER DODGE & DASH — piece 36: DAILY CHEST (TACTICAL ORANGE DOCK card)
 *  One free chest per local day on the home screen. LOCKED before stage 3,
 *  READY when it can be opened, CLAIMED after the open with a live countdown
 *  to the next chest.
 *  Storage: laserdash.dailych.v1 = { v: 1, lastClaim: 'YYYY-MM-DD', streak: N }
 *  Device local dates only, so midnight UTC never flips the day.
 *
 *  Tiered 7-day cycle (pos = ((day - 1) % 7) + 1):
 *    D1  30 coins
 *    D2  50 coins
 *    D3  75 coins + temporary upgrade (a TACTICAL ORANGE run card)
 *    D4 100 coins
 *    D5 130 coins + temporary upgrade (run card)
 *    D6 160 coins
 *    D7 250 coins + rare ship module (TWIN CANNON / SECOND WIND)
 *  The card of a tier is picked by a seeded RNG from the day key
 *  (seedFor(dateKey, day)): the same day always gives the same reward, so a
 *  reload or a rerolled clock never changes the offer. A missed day resets
 *  the streak to 0. A run card lasts for the current run (like every run
 *  card); a new run clears it.
 *
 *  Art: two real webp pictures (chest_closed / chest_open), 128x128 RGBA.
 * ========================================================================== */
window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var W = LDD.W;
  var COL = LDD.COL;
  var MONO = LDD.MONO;
  var DISPLAY = 'Orbitron, Arial, "Helvetica Neue", Helvetica, sans-serif';
  var GameScene = LDD.GameScene;

  var KEY = 'laserdash.dailych.v1';
  var CYCLE = 7;
  var MIN_LEVEL = 3;
  var TEX_CLOSED = 'sp_chest_closed';
  var TEX_OPEN = 'sp_chest_open';
  var FILE_CLOSED = 'assets/sprite/chest/chest_closed.webp';
  var FILE_OPEN = 'assets/sprite/chest/chest_open.webp';

  // Tier table: coins every day; day 3 / 5 add a temporary run upgrade card;
  // day 7 adds a rare ship module. 'common' / 'rare' pick from the pools.
  var TIERS = [
    { coins: 30, card: '' },
    { coins: 50, card: '' },
    { coins: 75, card: 'common' },
    { coins: 100, card: '' },
    { coins: 130, card: 'common' },
    { coins: 160, card: '' },
    { coins: 250, card: 'rare' }
  ];
  var POOLS = {
    common: ['rapid', 'power', 'hull', 'speed', 'magnet', 'slow', 'coins'],
    rare: ['double', 'life']
  };

  // bottom-anchored card: 10 px above the bottom edge of the real canvas
  // (the menu layer is shifted by uiOff, so the local top moves with it)
  var R = { x: 20, w: W - 40, h: 92 };
  var IMG = { x: 50, y: 46, size: 62 };
  var PIPS = { x: 90, y: 52, w: 32, h: 34, gap: 4 };

  var ORANGE = 0xff8a1f;
  var GOLD = 0xffb800;
  var GOLD_HI = 0xffd257;
  var STEEL = 0x64748b;

  var STATE = { today: null };

  /* ------------------------------------------------------------ storage --- */

  function today() {
    if (STATE.today) return STATE.today;
    return LDD.todayKey ? LDD.todayKey() : LDD.dateKey(new Date());
  }

  function yester(k) {
    return LDD.addDayKey(k, -1);
  }

  function load() {
    var o = LDD.readJSON(KEY, null);
    var last = (o && typeof o.lastClaim === 'string') ? o.lastClaim.slice(0, 10) : '';
    var streak = LDD.clamp(parseInt(o && o.streak, 10) || 0, 0, 99999);
    return { lastClaim: last, streak: streak };
  }

  function save(o) {
    LDD.safeSet(KEY, JSON.stringify({ v: 1, lastClaim: o.lastClaim || '', streak: o.streak || 0 }));
  }

  // a full missed day sends the streak back to 0 and stays in storage that way
  function normalize(o) {
    var t = today();
    if (o.lastClaim && o.lastClaim > t) {           // clock moved back
      o.lastClaim = '';
      o.streak = 0;
      save(o);
      return true;
    }
    if (o.lastClaim && o.lastClaim < yester(t) && o.streak !== 0) {
      o.streak = 0;
      save(o);
      return true;
    }
    return false;
  }

  function unlocked() {
    return !LDD.systemsUnlocked || LDD.systemsUnlocked();
  }

  /* ---------------------------------------------------------------- seed --- */

  // Deterministic value in [0, 1) from the local day key (YYYY-MM-DD) and a
  // salt (the tier position). FNV-1a + mulberry32 finalizer. No Math.random:
  // the same day always rolls the same module, reload or not.
  function seedFor(dateKey, salt) {
    var s = String(dateKey || '') + '#' + String(salt == null ? 0 : salt);
    var h = 2166136261 >>> 0;
    for (var i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    h = (h + 0x6D2B79F5) >>> 0;
    var t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function cardName(id) {
    var all = (LDD.cards && LDD.cards.all) || [];
    for (var i = 0; i < all.length; i++) if (all[i].id === id) return all[i].name;
    return String(id || '').toUpperCase();
  }

  function posFor(day) {
    return ((Math.max(1, parseInt(day, 10) || 1) - 1) % CYCLE) + 1;
  }

  /** Reward for the given streak day opened on dateKey (default: today). */
  function rewardFor(day, dateKey) {
    var d = Math.max(1, parseInt(day, 10) || 1);
    var pos = posFor(d);
    var tier = TIERS[pos - 1];
    var key = dateKey || today();
    var out = {
      day: d, pos: pos, coins: tier.coins,
      cardId: '', cardName: '', card: null,
      rare: false, kind: 'coins', seed: seedFor(key, pos)
    };
    if (tier.card) {
      var pool = POOLS[tier.card];
      var idx = Math.floor(out.seed * pool.length) % pool.length;
      out.cardId = pool[idx];
      out.cardName = cardName(out.cardId);
      out.card = out.cardId;
      out.rare = tier.card === 'rare';
      out.kind = out.rare ? 'module' : 'upgrade';
    }
    return out;
  }

  function nextMidnightMs() {
    var n = new Date();
    var m = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1, 0, 0, 0, 0);
    return Math.max(0, m.getTime() - n.getTime());
  }

  function fmtLeft(ms) {
    var mins = Math.max(0, Math.ceil(ms / 60000));
    var h = Math.floor(mins / 60);
    var m = mins % 60;
    if (h > 0) return h + 'h ' + (m < 10 ? '0' : '') + m + 'm';
    return m + 'm';
  }

  function info() {
    var o = load();
    normalize(o);
    var t = today();
    var claimed = o.lastClaim === t;
    var linked = claimed || o.lastClaim === yester(t);
    var streak = linked ? o.streak : 0;
    var nextStreak = claimed ? streak + 1 : (o.lastClaim === yester(t) ? streak + 1 : 1);
    var nextDate = claimed ? LDD.addDayKey(t, 1) : t;
    var un = unlocked();
    var state = !un ? 'LOCKED' : (claimed ? 'CLAIMED' : 'READY');
    var ms = nextMidnightMs();
    return {
      state: state,
      unlocked: un,
      ready: state === 'READY',
      claimedToday: claimed,
      lastClaim: o.lastClaim,
      streak: streak,
      nextStreak: nextStreak,
      nextDay: nextStreak,
      nextPos: posFor(nextStreak),
      nextDate: nextDate,
      reward: rewardFor(nextStreak, nextDate),
      claimedReward: claimed ? rewardFor(streak, t) : null,
      nextInMs: ms,
      nextInText: fmtLeft(ms)
    };
  }

  function claim() {
    var inf = info();
    if (inf.state !== 'READY') return { ok: false, state: inf.state, gain: 0, coins: 0, cardId: '', granted: false };
    var o = load();
    var t = today();
    var streak = (o.lastClaim === yester(t)) ? o.streak + 1 : 1;
    var rw = rewardFor(streak, t);
    save({ lastClaim: t, streak: streak });
    LDD.addCoins(rw.coins);
    var granted = false;
    if (rw.cardId && LDD.cards && LDD.cards.grant) granted = LDD.cards.grant(rw.cardId);
    return {
      ok: true, state: 'CLAIMED', day: streak, pos: rw.pos,
      gain: rw.coins, coins: rw.coins,
      cardId: rw.cardId, cardName: rw.cardName, rare: rw.rare, granted: granted,
      reward: rw
    };
  }

  /* --------------------------------------------------------------- assets --- */

  var basePreload = GameScene.prototype.preload;
  GameScene.prototype.preload = function () {
    basePreload.apply(this, arguments);
    if (LDD.atlasTex) {
      LDD.atlasTex(this, TEX_CLOSED, FILE_CLOSED);
      LDD.atlasTex(this, TEX_OPEN, FILE_OPEN);
    } else {
      if (!this.textures.exists(TEX_CLOSED)) this.load.image(TEX_CLOSED, LDD.asset(FILE_CLOSED));
      if (!this.textures.exists(TEX_OPEN)) this.load.image(TEX_OPEN, LDD.asset(FILE_OPEN));
    }
  };

  /* ---------------------------------------------------------------- layout --- */

  function gshift() {
    return (LDD.goal && LDD.goal.shift) ? LDD.goal.shift() : 0;
  }

  /** Local y of the card top inside menuLayer (which sits at uiOff). */
  function cardTop(sc) {
    var H = (sc && sc.H) || 866;
    return H - 10 - R.h - ((sc && sc.uiOff) || 0);
  }

  /** Visual rect of the card in game canvas coordinates (uiOff included). */
  function rectOf(sc) {
    var off = (sc && sc.uiOff) || 0;
    return { x: R.x, y: cardTop(sc) + off, w: R.w, h: R.h };
  }

  /** The menu drag hint sits at 626, or at 668 with the NEXT GOAL bar on.
   *  With the bar on, the stats bar + time row + this card leave no room for
   *  it, so it stays hidden while the bar is shown and comes back without it. */
  function keepHintClear(sc) {
    var h = sc.hintTouch;
    if (!h) return;
    if (gshift() > 0) {
      if (h.visible) h.setVisible(false);
    } else if (!h.visible) {
      h.setVisible(true);
    }
  }

  function calm() {
    return !!(LDD.reduceFlashOn && LDD.reduceFlashOn());
  }

  function sceneOf() {
    var g = LDD.game || window.__lddGame;
    var list = (g && g.scene && g.scene.scenes) || [];
    return list[0] || null;
  }

  function tr(key, map) {
    var s = LDD.t ? LDD.t(key) : key;
    if (map) {
      for (var k in map) {
        if (Object.prototype.hasOwnProperty.call(map, k)) s = s.split('{' + k + '}').join(map[k]);
      }
    }
    return s;
  }

  /** Localised reward line for a reward object from rewardFor(). */
  function rewardText(rw) {
    var card = rw.cardId ? tr(rw.cardName) : '';
    if (rw.rare) return tr('DAY {n} · +{c} COINS + RARE MODULE {card}', { n: rw.pos, c: rw.coins, card: card });
    if (rw.cardId) return tr('DAY {n} · +{c} COINS + {card}', { n: rw.pos, c: rw.coins, card: card });
    return tr('DAY {n} · +{c} COINS', { n: rw.pos, c: rw.coins });
  }

  function popupCoins(coins) {
    var unit = (LDD.lang && LDD.lang() === 'en') ? 'COINS' : tr('COIN');
    return tr('DAILY CHEST') + '  +' + coins + ' ' + unit;
  }

  GameScene.prototype.buildDailych = function () {
    if (!this.menuLayer || this.dcG) return;
    var add = this.add;
    var y0 = cardTop(this);
    this.dcG = add.graphics();
    this.dcGlow = add.circle(R.x + IMG.x, y0 + IMG.y, 31, GOLD, 0.2);
    this.dcDot = add.circle(R.x + R.w - 12, y0 + 13, 5, ORANGE, 1);
    this.dcBox = add.image(R.x + IMG.x, y0 + IMG.y, TEX_CLOSED).setDisplaySize(IMG.size, IMG.size);
    this.dcTitle = add.text(R.x + 90, y0 + 8, 'DAILY CHEST', {
      fontFamily: DISPLAY, fontSize: '12.5px', fontStyle: 'bold', color: '#ffd257'
    });
    this.dcStreakT = add.text(R.x + R.w - 24, y0 + 9, '', {
      fontFamily: MONO, fontSize: '8.5px', fontStyle: 'bold', color: '#ffd257'
    }).setOrigin(1, 0);
    this.dcState = add.text(R.x + 90, y0 + 25, '', {
      fontFamily: MONO, fontSize: '8.5px', fontStyle: 'bold', color: '#ffb347'
    });
    this.dcReward = add.text(R.x + 90, y0 + 39, '', {
      fontFamily: MONO, fontSize: '7.5px', fontStyle: 'bold', color: '#e2e8f0'
    });
    this.dcPips = [];
    for (var i = 0; i < CYCLE; i++) {
      var px = R.x + PIPS.x + i * (PIPS.w + PIPS.gap);
      var tier = TIERS[i];
      var mark = tier.card === 'rare' ? '◆' : tier.card ? '★' : '';
      var dT = add.text(px + PIPS.w / 2, y0 + PIPS.y + 4, mark + 'D' + (i + 1), {
        fontFamily: DISPLAY, fontSize: '6.5px', fontStyle: 'bold', color: '#7ea6bd'
      }).setOrigin(0.5, 0);
      var cT = add.text(px + PIPS.w / 2, y0 + PIPS.y + 16, String(tier.coins), {
        fontFamily: DISPLAY, fontSize: '8px', fontStyle: 'bold', color: '#eafcff'
      }).setOrigin(0.5, 0);
      this.dcPips.push({ d: dT, c: cT });
    }
    // gentle glow + ready dot pulses (both stay still with reduce flashing)
    this.dcGlowTween = this.tweens.add({
      targets: this.dcGlow, alpha: { from: 0.08, to: 0.42 }, duration: 820, yoyo: true, repeat: -1
    });
    this.dcDotTween = this.tweens.add({
      targets: this.dcDot, scale: { from: 1, to: 1.28 }, duration: 520, yoyo: true, repeat: -1
    });
    var items = [this.dcG, this.dcGlow, this.dcDot, this.dcBox, this.dcTitle, this.dcStreakT, this.dcState, this.dcReward];
    for (var k = 0; k < this.dcPips.length; k++) items.push(this.dcPips[k].d, this.dcPips[k].c);
    this.menuLayer.add(items);
    this.paintDailych();
  };

  GameScene.prototype.paintDailych = function () {
    if (!this.dcG) return;
    var inf = LDD.dailych.info();
    var st = inf.state;
    var x = R.x, y = cardTop(this), w = R.w, h = R.h;
    var g = this.dcG;
    keepHintClear(this);
    var quiet = calm();
    var ready = st === 'READY';
    var locked = st === 'LOCKED';
    var claimed = st === 'CLAIMED';
    // Mission 4: the fresh menu shows only PLAY, MY FLEET and SETTINGS.
    // The chest card stays completely off screen until the game systems unlock.
    var fresh = LDD.systemsUnlocked && !LDD.systemsUnlocked();
    var parts = [g, this.dcBox, this.dcTitle, this.dcState, this.dcStreakT, this.dcReward, this.dcGlow, this.dcDot];
    for (var pi = 0; pi < this.dcPips.length; pi++) parts.push(this.dcPips[pi].d, this.dcPips[pi].c);
    if (fresh) {
      g.clear();
      for (var pj = 0; pj < parts.length; pj++) if (parts[pj]) parts[pj].setVisible(false);
      if (this.dcGlowTween) this.dcGlowTween.pause();
      if (this.dcDotTween) this.dcDotTween.pause();
      return;
    }
    for (var pk = 0; pk < parts.length; pk++) if (parts[pk]) parts[pk].setVisible(true);

    g.clear();

    // dock card: black panel + thin inner frame + left accent bar
    g.fillStyle(0x140d05, 0.94);
    g.fillRoundedRect(x, y, w, h, 10);
    g.lineStyle(1.6, locked ? STEEL : ORANGE, locked ? 0.6 : 0.92);
    g.strokeRoundedRect(x, y, w, h, 10);
    g.lineStyle(1, locked ? STEEL : ORANGE, locked ? 0.16 : 0.22);
    g.strokeRoundedRect(x + 3, y + 3, w - 6, h - 6, 8);
    if (!locked) {
      g.fillStyle(ready ? GOLD : ORANGE, ready ? 1 : 0.6);
      g.fillRect(x + 1, y + 14, 3, h - 28);
    }

    // day pips for the 7-day cycle
    var doneCount = 0;
    if (claimed) doneCount = ((inf.streak - 1) % CYCLE) + 1;
    else if (inf.streak > 0) doneCount = ((inf.streak - 1) % CYCLE) + 1;
    for (var i = 0; i < CYCLE; i++) {
      var pos = i + 1;
      var px = x + PIPS.x + i * (PIPS.w + PIPS.gap);
      var py = y + PIPS.y;
      var done = pos <= doneCount;
      var dayDone = !claimed && !locked && pos === inf.nextPos;
      var bg = done ? 0x2a2006 : dayDone ? 0x2a2208 : 0x0a1420;
      var line = done ? GOLD : dayDone ? GOLD_HI : 0x1d4a5c;
      g.fillStyle(bg, 0.95);
      g.fillRoundedRect(px, py, PIPS.w, PIPS.h, 6);
      g.lineStyle(dayDone ? 2 : 1.1, locked ? 0x334155 : line, done || dayDone ? 1 : 0.7);
      g.strokeRoundedRect(px, py, PIPS.w, PIPS.h, 6);
      if (done) {
        g.lineStyle(1.8, COL.orb, 0.95);
        g.lineBetween(px + 10, py + 24, px + 14, py + 27);
        g.lineBetween(px + 14, py + 27, px + 21, py + 20);
      }
      var pip = this.dcPips[i];
      var mark = TIERS[i].card === 'rare' ? '◆' : TIERS[i].card ? '★' : '';
      pip.d.setPosition(px + PIPS.w / 2, py + 4)
        .setColor(locked ? '#475569' : (done || dayDone ? '#ffe9b0' : '#7ea6bd'));
      pip.c.setPosition(px + PIPS.w / 2, py + 16)
        .setColor(locked ? '#475569' : (done ? '#ffd257' : (dayDone ? '#ffffff' : '#cbd5e1')));
    }

    // chest picture: closed when waiting or locked, open once claimed
    var tex = (claimed && this.textures.exists(TEX_OPEN)) ? TEX_OPEN : TEX_CLOSED;
    if (!this.textures.exists(tex)) tex = this.textures.exists(TEX_CLOSED) ? TEX_CLOSED : tex;
    this.dcBox.setTexture(tex).setPosition(x + IMG.x, y + IMG.y).setDisplaySize(IMG.size, IMG.size);
    if (locked) {
      this.dcBox.setTint(0x5b6a7a).setAlpha(0.55);
      // small padlock over the chest
      g.fillStyle(0x0b1120, 0.92);
      g.fillRoundedRect(x + IMG.x + 10, y + IMG.y + 12, 20, 17, 4);
      g.lineStyle(2, 0xcbd5e1, 0.9);
      g.beginPath();
      g.arc(x + IMG.x + 20, y + IMG.y + 12, 6, Math.PI, Math.PI * 2);
      g.strokePath();
      g.fillStyle(0xcbd5e1, 0.95);
      g.fillCircle(x + IMG.x + 20, y + IMG.y + 21, 2.2);
    } else {
      this.dcBox.clearTint().setAlpha(claimed ? 0.95 : 1);
    }

    // Mission 5: in normal mode (healthy FPS, WebGL, no reduce-motion) a small
    // transparent Three.js canvas shows the closed chest and its opening.
    // Every other case keeps the webp picture above, unchanged.
    if (LDD.chest3d) {
      if (st === 'READY' && LDD.chest3d.card(this, { x: x + IMG.x, y: y + IMG.y, size: IMG.size })) {
        this.dcBox.setVisible(false);
      }
      if (LDD.chest3d.hidesBox(this)) this.dcBox.setVisible(false);
    }

    // glow behind an open-ready chest
    this.dcGlow.setPosition(x + IMG.x, y + IMG.y).setVisible(ready);
    if (this.dcGlowTween) {
      if (ready && !quiet) this.dcGlowTween.resume();
      else { this.dcGlowTween.pause(); if (ready) this.dcGlow.alpha = 0.24; }
    }
    // orange ready dot on the card
    this.dcDot.setPosition(x + w - 12, y + 13).setVisible(ready);
    if (this.dcDotTween) {
      if (ready && !quiet) this.dcDotTween.resume();
      else { this.dcDotTween.pause(); this.dcDot.setScale(1); }
    }

    // texts
    this.dcTitle.setPosition(x + 90, y + 8).setColor(locked ? '#94a3b8' : '#ffd257');
    var stTxt;
    if (locked) stTxt = tr('LOCKED · AFTER STAGE 3');
    else if (claimed) stTxt = tr('CLAIMED · NEXT IN {t}', { t: inf.nextInText });
    else stTxt = tr('READY · TAP TO OPEN');
    this.dcState.setPosition(x + 90, y + 25)
      .setColor(locked ? '#64748b' : (claimed ? '#94a3b8' : '#ffb347')).setText(stTxt);
    this.dcStreakT.setPosition(x + w - 24, y + 9).setVisible(!locked).setColor(claimed ? '#94a3b8' : '#ffd257')
      .setText(tr('STREAK {n}', { n: inf.streak }));
    // what is inside the next chest (colour follows the reward kind)
    var rw = inf.reward;
    var rCol = locked ? '#64748b' : (rw.rare ? '#ffd257' : (rw.cardId ? '#ffb347' : '#e2e8f0'));
    this.dcReward.setPosition(x + 90, y + 39).setColor(rCol).setText(rewardText(rw));
  };

  /* ----------------------------------------------------------------- open --- */

  function flyCoins(scene, cx, cy, count, colour, ring) {
    for (var i = 0; i < count; i++) {
      var t = i / Math.max(1, count - 1);
      var ang = -Math.PI * (0.14 + 0.72 * t);
      var dist = 34 + (i % 3) * 11;
      var piece = scene.add.circle(cx + (i - 4) * 3, cy - 4, 4.2, colour, 1)
        .setStrokeStyle(1.2, ring, 1).setDepth(70);
      scene.tweens.add({
        targets: piece,
        x: cx + Math.cos(ang) * dist * 1.35,
        y: cy - 8 + Math.sin(ang) * dist,
        alpha: 0, scale: 0.55,
        duration: 600, delay: i * 16, ease: 'Cubic.easeOut',
        onComplete: function () { piece.destroy(); }
      });
    }
  }

  GameScene.prototype.claimDailych = function () {
    var self = this;
    var res = claim();
    if (!res || !res.ok) {
      var inf0 = LDD.dailych.info();
      this.audio.close();
      if (inf0.state === 'LOCKED') LDD.toast(this, tr('LOCKED · AFTER STAGE 3'), COL.steel);
      else LDD.toast(this, tr('CLAIMED · NEXT IN {t}', { t: inf0.nextInText }), COL.steel);
      return false;
    }
    if (this.audio.chestOpen) this.audio.chestOpen();
    if (this.audio.chestCoins) this.audio.chestCoins();
    var top = cardTop(this);
    var cx = R.x + IMG.x;
    var cy = top + IMG.y;
    var quiet = calm();
    this.ringPulse(cx, cy, GOLD, 18, 3.4, 520);
    this.ringPulse(cx, cy, 0xfff3c4, 10, 2.4, 420);
    if (!quiet) this.cameras.main.flash(120, 70, 50, 10);
    // short 0.6 s open: glow + coins flying up and out (gold module coins
    // fly too when the chest holds a card)
    flyCoins(this, cx, cy, 9, 0xffc42e, 0xfff0a8);
    if (res.cardId) {
      flyCoins(this, cx, cy, res.rare ? 5 : 4, res.rare ? 0x9dff6b : 0x00f0ff, 0xffffff);
    }
    this.showPopup(W / 2, top - 6, popupCoins(res.gain), COL.gold);
    if (res.cardId) {
      var line = res.rare ? tr('RARE MODULE') : tr('UPGRADE MODULE');
      this.showPopup(W / 2, top - 6, line + '  ' + tr(res.cardName), res.rare ? COL.violet : COL.cyan);
    }
    var anim3d = false;
    if (LDD.chest3d) {
      anim3d = LDD.chest3d.open(this, { x: cx, y: cy, size: IMG.size }, function () {
        if (self.paintDailych) self.paintDailych();
        if (self.refreshMenu) self.refreshMenu();
      });
      if (anim3d && this.dcBox) this.dcBox.setVisible(false);
    }
    this.paintDailych();
    this.refreshMenu();
    if (this.time && this.time.delayedCall) {
      this.time.delayedCall(640, function () { if (self.paintDailych) self.paintDailych(); });
      if (anim3d) {
        this.time.delayedCall(LDD.chest3d.OPEN_MS + 60, function () { if (self.paintDailych) self.paintDailych(); });
      }
    }
    return true;
  };

  /* ---------------------------------------------------------------- clicks --- */

  function overlayOpen(sc) {
    return sc.mode !== 'menu' || sc.helpOpen || sc.settingsOpen || sc.skinsOpen || sc.showroomOpen ||
      sc.levelsOpen || sc.weeklyOpen || sc.awardsOpen || sc.boardOpen || sc.misOpen || sc.prestigeOpen || sc.nameOpen ||
      sc.gateLayer || sc.introCard;
  }

  function hitChest(sc, p) {
    var py = p.y - (sc.uiOff || 0);
    var ty = cardTop(sc);
    return p.x >= R.x && p.x <= R.x + R.w && py >= ty && py <= ty + R.h;
  }

  var baseClickHome = GameScene.prototype.clickHome;
  GameScene.prototype.clickHome = function (p) {
    // the fresh menu has only PLAY, MY FLEET and SETTINGS
    if (LDD.systemsUnlocked && !LDD.systemsUnlocked()) return baseClickHome.apply(this, arguments);
    if (!overlayOpen(this) && hitChest(this, p)) {
      this.clickDailych();
      return true;
    }
    return baseClickHome.apply(this, arguments);
  };

  GameScene.prototype.clickDailych = function () {
    var inf = LDD.dailych.info();
    if (inf.state === 'READY') return this.claimDailych();
    this.audio.ui();
    if (inf.state === 'LOCKED') {
      LDD.toast(this, tr('LOCKED · AFTER STAGE 3'), COL.steel);
      this.audio.close();
    } else {
      LDD.toast(this, tr('CLAIMED · NEXT IN {t}', { t: inf.nextInText }), COL.steel);
      this.audio.close();
    }
    return false;
  };

  /* ---------------------------------------------------------------- hooks --- */

  var baseBuild = GameScene.prototype.buildMenu;
  GameScene.prototype.buildMenu = function () {
    var r = baseBuild.apply(this, arguments);
    this.buildDailych();
    return r;
  };

  var baseShow = GameScene.prototype.showMenu;
  GameScene.prototype.showMenu = function () {
    var r = baseShow.apply(this, arguments);
    if (this.buildDailych) this.buildDailych();
    this.paintDailych();
    return r;
  };

  var baseRefresh = GameScene.prototype.refreshMenu;
  GameScene.prototype.refreshMenu = function () {
    var r = baseRefresh.apply(this, arguments);
    this.paintDailych();
    return r;
  };

  // repaint after a language switch
  if (LDD.setLang) {
    var baseSetLang = LDD.setLang;
    LDD.setLang = function () {
      var r = baseSetLang.apply(LDD, arguments);
      try {
        var sc = sceneOf();
        if (sc && sc.paintDailych) sc.paintDailych();
      } catch (e) { /* ignore */ }
      return r;
    };
  }

  /* ------------------------------------------------------------------- API --- */

  LDD.dailych = {
    KEY: KEY,
    CYCLE: CYCLE,
    TIERS: TIERS,
    POOLS: POOLS,
    MIN_LEVEL: MIN_LEVEL,
    RECT: R,
    today: today,
    info: info,
    claim: claim,
    read: load,
    rewardFor: rewardFor,
    seedFor: seedFor,
    cardName: cardName,
    /** Test hook: pretend today is another local day ('YYYY-MM-DD'); null = real clock. */
    setToday: function (k) {
      STATE.today = (typeof k === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(k)) ? k : null;
      return today();
    },
    /** UI snapshot for tests (card rectangle and shown texts). */
    ui: function (sc) {
      sc = sc || sceneOf();
      if (!sc || !sc.dcG) return null;
      return {
        rect: rectOf(sc),
        state: LDD.dailych.info().state,
        title: sc.dcTitle ? sc.dcTitle.text : '',
        sub: sc.dcState ? sc.dcState.text : '',
        streak: sc.dcStreakT ? sc.dcStreakT.text : '',
        reward: sc.dcReward ? sc.dcReward.text : '',
        pips: sc.dcPips ? sc.dcPips.map(function (p) { return { d: p.d.text, c: p.c.text }; }) : [],
        box: sc.dcBox ? { tex: sc.dcBox.texture.key, visible: sc.dcBox.visible, alpha: sc.dcBox.alpha } : null,
        dot: sc.dcDot ? sc.dcDot.visible : false,
        glow: sc.dcGlow ? sc.dcGlow.visible : false,
        layer: !!sc.menuLayer,
        menuVisible: !!(sc.menuLayer && sc.menuLayer.visible)
      };
    }
  };
})(window.LDD);
