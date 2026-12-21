/* ============================================================================
 *  LASER DODGE & DASH — ghost rival for the daily challenge (piece 28)
 *
 *  Daily run only (never campaign, endless, weekly, crazy or Boss Rush).
 *  Every daily run records the ship path (one sample every ~100 ms:
 *  [t, x, y, score, kills], max 900 samples — longer runs thin the samples).
 *  The best run of the day is saved in laserdash.ghost.v1:
 *      { day: 'YYYY-MM-DD', score, kills, dur, s: [[t,x,y,score,kills],...], off: 0|1 }
 *  (saved when the day changed or the new score is higher than the saved one).
 *
 *  On a later daily run of the same day the saved run plays back as a faint
 *  blue ghost ship under the player ship.  The HUD shows the score gap
 *  ("GHOST +80" green when the player leads, "GHOST -120" when the ghost
 *  leads and the ghost glows faintly).  The result card shows
 *  "GHOST BEATEN" / "GHOST WON", or "No ghost yet — set your mark" when no
 *  ghost was saved for today.  Settings has a "GHOST" ON/OFF switch.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var KEY = 'laserdash.ghost.v1';
  var MAX_SAMPLES = 900;
  var INTERVAL = 0.1;        // seconds between samples (~100 ms)
  var GLOW = 0x8fe3ff;
  var DIM = 0x8fa3b8;
  var NO_GHOST = 'No ghost yet \u2014 set your mark';
  var W = LDD.W;
  var GameScene = LDD.GameScene;
  if (!GameScene) return;

  var data = { day: '', score: 0, kills: 0, dur: 0, s: [], off: 0 };
  var loaded = false;

  function validSamples(arr) {
    if (!Array.isArray(arr)) return [];
    var out = [];
    for (var i = 0; i < arr.length && out.length < MAX_SAMPLES; i++) {
      var p = arr[i];
      if (!p || p.length < 5) continue;
      var t = +p[0], x = +p[1], y = +p[2], sc = +p[3], k = +p[4];
      if (!isFinite(t) || !isFinite(x) || !isFinite(y)) continue;
      out.push([Math.max(0, +t.toFixed(2)), Math.round(x), Math.round(y), Math.max(0, Math.round(sc)), Math.max(0, k | 0)]);
    }
    out.sort(function (a, b) { return a[0] - b[0]; });
    return out;
  }

  function load() {
    if (loaded) return;
    loaded = true;
    var raw = LDD.readJSON(KEY, null);
    data = { day: '', score: 0, kills: 0, dur: 0, s: [], off: 0 };
    if (!raw || typeof raw !== 'object') return;
    if (typeof raw.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.day)) data.day = raw.day;
    data.score = Math.max(0, Math.round(+raw.score || 0));
    data.kills = Math.max(0, raw.kills | 0);
    data.dur = Math.max(0, +raw.dur || 0);
    data.s = validSamples(raw.s);
    if (raw.off) data.off = 1;
  }
  load();

  function save() {
    LDD.safeSet(KEY, JSON.stringify(data));
  }

  function on() {
    load();
    return !data.off;
  }

  function setOn(v) {
    load();
    data.off = v ? 0 : 1;
    save();
    return !!v;
  }

  function today() {
    try { return LDD.dayKey ? LDD.dayKey() : ''; } catch (e) { return ''; }
  }

  /** The saved run if it belongs to the current day and has a usable path. */
  function saved() {
    load();
    if (!data.day || data.s.length < 2 || data.score <= 0) return null;
    return {
      day: data.day, score: data.score, kills: data.kills, dur: data.dur,
      s: data.s, n: data.s.length
    };
  }

  function ghostForToday() {
    var g = saved();
    if (!g) return null;
    var td = today();
    if (td && g.day !== td) return null;
    return g;
  }

  /** Store the finished daily run if it beats the saved ghost (or a new day). */
  function commitRun(sc) {
    var rec = sc && sc._ghostRec;
    if (!rec) return false;
    load();
    var samples = rec.samples;
    if (samples.length > MAX_SAMPLES) {
      var th = [];
      var stride = Math.ceil(samples.length / MAX_SAMPLES);
      for (var i = 0; i < samples.length; i += stride) th.push(samples[i]);
      samples = th.slice(0, MAX_SAMPLES);
    }
    if (samples.length < 2) return false;
    var score = Math.max(0, Math.round(sc.score || 0));
    var run = {
      day: rec.day,
      score: score,
      kills: Math.max(0, sc.kills | 0),
      dur: +Math.max(0, sc.runTime || 0).toFixed(2),
      s: samples
    };
    if (data.day === run.day && data.s.length >= 2 && data.score >= run.score) return false;
    data.day = run.day;
    data.score = run.score;
    data.kills = run.kills;
    data.dur = run.dur;
    data.s = run.s;
    save();
    return true;
  }

  function isDaily(sc) {
    return !!(sc && sc.daily && !sc.campaign && !sc.weekly && !sc.crazy &&
      !(sc.bossRush && sc.bossRush.active));
  }

  function rawSet(o, en, txt) {
    if (!o) return;
    if (o._setText) { o._en = en; o._setText(txt); } else o.setText(txt);
  }
  function tr(s) { return LDD.t ? LDD.t(s) : s; }

  /* ------------------------------------------------------------- visuals --- */

  function drawHull(g, lead) {
    g.clear();
    var col = lead ? GLOW : DIM;
    g.fillStyle(col, 1);
    g.fillTriangle(0, -19, -12, 14, 12, 14);
    g.fillTriangle(-19, 15, -12, -3, -8, 15);
    g.fillTriangle(19, 15, 12, -3, 8, 15);
    g.lineStyle(1.5, col, 1);
    g.strokeTriangle(0, -19, -12, 14, 12, 14);
    g.fillStyle(0xdff6ff, 0.75);
    g.fillEllipse(0, -4, 6, 10);
    g.fillStyle(col, 1);
    g.fillCircle(-12, 11, 1.4);
    g.fillCircle(12, 11, 1.4);
  }

  var baseCreate = GameScene.prototype.create;
  GameScene.prototype.create = function () {
    baseCreate.apply(this, arguments);
    if (!this.ghostTxt) {
      this.ghostTxt = this.add.text(W - 16, 74, '', {
        fontFamily: LDD.MONO || 'monospace', fontSize: '10px', fontStyle: 'bold', color: '#9dff6b'
      }).setOrigin(1, 0).setDepth(23).setVisible(false);
    }
    if (!this.ghostShip) {
      var glow = this.add.image(0, 0, 'glow')
        .setScale(0.78).setTint(GLOW).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0.3).setVisible(false);
      var hull = this.add.graphics();
      drawHull(hull, false);
      this.ghostGlow = glow;
      this.ghostHull = hull;
      this.ghostLead = false;
      this.ghostShip = this.add.container(0, 0, [glow, hull]).setDepth(7).setVisible(false).setAlpha(0.35);
    }
  };

  /* ------------------------------------------------------------ run start --- */

  var baseReset = GameScene.prototype.resetRun;
  GameScene.prototype.resetRun = function (daily, level, weekly) {
    var out = baseReset.apply(this, arguments);
    this._ghostRec = null;
    this._ghost = null;
    this._ghostOutcome = null;
    if (isDaily(this)) {
      var td = today();
      this._ghostRec = { day: td, samples: [], step: INTERVAL, next: 0 };
      var g = on() ? ghostForToday() : null;
      if (g) {
        this._ghost = {
          g: g, idx: 0, x: g.s[0][1], y: g.s[0][2], score: g.s[0][3], kills: g.s[0][4],
          diff: 0, lead: false, finished: false, endT: g.s[g.s.length - 1][0]
        };
      }
    }
    if (this.ghostShip) this.ghostShip.setVisible(false);
    if (this.ghostTxt) this.ghostTxt.setVisible(false);
    return out;
  };

  /* -------------------------------------------------------------- sample --- */

  function recordSample(sc) {
    var r = sc._ghostRec;
    if (!r) return;
    var t = sc.runTime || 0;
    if (t < r.next) return;
    r.samples.push([+t.toFixed(2), Math.round(sc.ship.x), Math.round(sc.ship.y),
      Math.max(0, Math.round(sc.score || 0)), Math.max(0, sc.kills | 0)]);
    r.next = t + r.step;
    if (r.samples.length > MAX_SAMPLES) {
      // long run: keep every other sample and double the step (~90 s cap holds)
      var th = [];
      for (var i = 0; i < r.samples.length; i += 2) th.push(r.samples[i]);
      r.samples = th;
      r.step *= 2;
      r.next = t + r.step;
    }
  }

  function ghostAt(gh, t) {
    var s = gh.g.s;
    var last = s[s.length - 1];
    if (t >= last[0]) {
      gh.idx = s.length - 1;
      return { x: last[1], y: last[2], score: last[3], kills: last[4], done: true };
    }
    var i = gh.idx || 0;
    if (i > s.length - 2) i = s.length - 2;
    while (i < s.length - 2 && s[i + 1][0] <= t) i++;
    while (i > 0 && s[i][0] > t) i--;
    gh.idx = i;
    var a = s[i], b = s[i + 1];
    var span = Math.max(0.0001, b[0] - a[0]);
    var f = (t - a[0]) / span;
    if (f < 0) f = 0;
    if (f > 1) f = 1;
    return {
      x: a[1] + (b[1] - a[1]) * f,
      y: a[2] + (b[2] - a[2]) * f,
      score: a[3] + (b[3] - a[3]) * f,
      kills: a[4] + (b[4] - a[4]) * f,
      done: false
    };
  }

  /* ---------------------------------------------------------- game update --- */

  var baseUpdate = GameScene.prototype.update;
  GameScene.prototype.update = function () {
    var out = baseUpdate.apply(this, arguments);
    var sc = this;
    var daily = isDaily(sc);
    if (daily && sc.mode === 'play') recordSample(sc);

    var gh = daily ? sc._ghost : null;
    var showGhost = false, showHud = false;
    if (gh && sc.mode === 'play') {
      var p = ghostAt(gh, sc.runTime || 0);
      gh.x = p.x; gh.y = p.y; gh.kills = p.kills;
      gh.finished = p.done;
      gh.score = Math.round(p.score);
      gh.diff = Math.round((sc.score || 0) - gh.score);
      gh.lead = gh.diff < 0;
      showGhost = true;
      showHud = true;
    }
    if (sc.ghostShip) {
      if (showGhost) {
        if (sc.ghostLead !== gh.lead) {
          drawHull(sc.ghostHull, gh.lead);
          sc.ghostLead = gh.lead;
        }
        sc.ghostGlow.setVisible(gh.lead);
        sc.ghostShip.setPosition(gh.x, gh.y).setAlpha(gh.lead ? 0.5 : 0.35).setVisible(true);
      } else if (sc.ghostShip.visible) {
        sc.ghostShip.setVisible(false);
      }
    }
    if (sc.ghostTxt) {
      if (showHud && sc.hudOn) {
        var d = gh.diff;
        var body = d >= 0 ? (tr('GHOST') + ' +' + d) : (tr('GHOST') + ' \u2212' + Math.abs(d));
        rawSet(sc.ghostTxt, 'GHOST ' + (d >= 0 ? '+' : '\u2212') + Math.abs(d), body);
        sc.ghostTxt.setColor(d >= 0 ? '#9dff6b' : '#ff7a6b').setVisible(true);
      } else if (sc.ghostTxt.visible) {
        sc.ghostTxt.setVisible(false);
      }
    }
    return out;
  };

  /* -------------------------------------------------------- death / result -- */

  var baseDie = GameScene.prototype.die;
  GameScene.prototype.die = function () {
    if (this.mode === 'play' && isDaily(this)) {
      var had = !!this._ghost;
      var diff = 0, rival = 0, me = Math.max(0, Math.round(this.score || 0));
      if (this._ghost) {
        var gh = this._ghost;
        var p = ghostAt(gh, gh.finished ? gh.endT : (this.runTime || 0));
        rival = Math.round(p.score);
        diff = me - rival;
      }
      commitRun(this);
      if (!on()) {
        this._ghostOutcome = null;
      } else if (!had) {
        this._ghostOutcome = { had: false, kind: 'none', diff: 0, my: me, rival: 0 };
      } else {
        this._ghostOutcome = {
          had: true, kind: diff >= 0 ? 'beaten' : 'won', diff: diff, my: me, rival: rival
        };
      }
      if (this.ghostShip) this.ghostShip.setVisible(false);
      if (this.ghostTxt) this.ghostTxt.setVisible(false);
    }
    return baseDie.apply(this, arguments);
  };

  /** End-card line for the daily result (null = nothing to show). */
  function result(sc) {
    if (!isDaily(sc) || !on()) return null;
    var o = sc._ghostOutcome;
    if (!o) return null;
    if (o.kind === 'none') return { on: true, kind: 'none', key: NO_GHOST, color: '#8a94a6', diff: 0 };
    var won = o.kind === 'beaten';
    return {
      on: true, kind: o.kind, key: won ? 'GHOST BEATEN' : 'GHOST WON',
      color: won ? '#9dff6b' : '#ff7a6b', diff: o.diff, my: o.my, rival: o.rival
    };
  }

  /* -------------------------------------------------------------- public ---- */

  LDD.ghost = {
    KEY: KEY,
    MAX: MAX_SAMPLES,
    INTERVAL: INTERVAL,
    NO_GHOST: NO_GHOST,
    on: on,
    setOn: setOn,
    offset: setOn,
    saved: saved,
    bestForToday: ghostForToday,
    result: result,
    commit: commitRun,
    state: function (sc) {
      load();
      var gh = sc && sc._ghost;
      var g = ghostForToday();
      var rec = sc && sc._ghostRec;
      var card = null;
      if (sc && sc._runEnd) {
        card = {
          on: !!sc._runEnd.ghostOn,
          text: sc._runEnd.ghostTxt ? sc._runEnd.ghostTxt.text : '',
          visible: !!(sc._runEnd.ghostTxt && sc._runEnd.ghostTxt.visible),
          y: sc._runEnd.ghostTxt ? sc._runEnd.ghostTxt.y : 0,
          color: sc._runEnd.ghostTxt ? sc._runEnd.ghostTxt.style.color : ''
        };
      }
      return {
        on: on(),
        key: KEY,
        day: data.day,
        saved: data.s.length >= 2 && data.score > 0 ? {
          day: data.day, score: data.score, kills: data.kills, dur: data.dur,
          n: data.s.length, size: (LDD.safeGet(KEY, '') || '').length
        } : null,
        today: today(),
        hasGhost: !!g,
        daily: isDaily(sc),
        rec: rec ? { n: rec.samples.length, step: rec.step, day: rec.day } : null,
        race: gh ? {
          active: true, x: +gh.x.toFixed(1), y: +gh.y.toFixed(1), score: gh.score, kills: gh.kills,
          diff: gh.diff, lead: !!gh.lead, finished: !!gh.finished, endT: gh.endT, rival: gh.g.score
        } : null,
        outcome: sc && sc._ghostOutcome ? {
          had: !!sc._ghostOutcome.had, kind: sc._ghostOutcome.kind, diff: sc._ghostOutcome.diff,
          my: sc._ghostOutcome.my, rival: sc._ghostOutcome.rival
        } : null,
        proxy: sc && sc.ghostShip ? {
          visible: !!sc.ghostShip.visible, x: +sc.ghostShip.x.toFixed(1), y: +sc.ghostShip.y.toFixed(1),
          alpha: sc.ghostShip.alpha, depth: sc.ghostShip.depth, lead: !!sc.ghostLead,
          glow: !!(sc.ghostGlow && sc.ghostGlow.visible), hullClear: sc.ghostHull ? sc.ghostHull.commandBuffer.length > 0 : false
        } : null,
        hud: sc && sc.ghostTxt ? {
          visible: !!sc.ghostTxt.visible, text: sc.ghostTxt.text,
          color: sc.ghostTxt.style.color, x: sc.ghostTxt.x, y: sc.ghostTxt.y
        } : null,
        card: card
      };
    }
  };
})(window.LDD);
