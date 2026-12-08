/* ============================================================================
 *  LASER DODGE & DASH — generated sound
 *  Every sound is synthesised with WebAudio (oscillators + filtered noise).
 *  There are no audio files. The context is created on the first user gesture,
 *  the master gain stays low, and every call is wrapped in try/catch so a
 *  blocked or suspended AudioContext can never break the game.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var ctx = null;
  var master = null;
  var noiseBuf = null;
  var muted = false;
  var failed = false;
  var lastOrb = 0;
  var lastTick = 0;

  function readMuted() {
    try {
      return LDD.safeGet(LDD.KEYS.mute, '0') === '1';
    } catch (e) {
      return false;
    }
  }

  function ensure() {
    if (ctx || failed) return ctx;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) {
        failed = true;
        return null;
      }
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.22;
      master.connect(ctx.destination);
    } catch (e) {
      failed = true;
      ctx = null;
    }
    return ctx;
  }

  function unlock() {
    var c = ensure();
    if (!c) return;
    try {
      if (c.state !== 'running') c.resume();
    } catch (e) {
      /* blocked until a real gesture — ignore */
    }
  }

  function live() {
    return !muted && !!ctx && ctx.state === 'running';
  }

  function now() {
    return ctx.currentTime;
  }

  /** One short oscillator with an exponential envelope. */
  function tone(o) {
    if (!live()) return;
    try {
      var dur = o.dur || 0.1;
      var t0 = now() + (o.delay || 0);
      var osc = ctx.createOscillator();
      var g = ctx.createGain();
      osc.type = o.type || 'sine';
      osc.frequency.setValueAtTime(Math.max(30, o.f0), t0);
      if (o.f1) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(30, o.f1), t0 + dur);
      }
      var peak = Math.min(0.16, o.vol === undefined ? 0.06 : o.vol);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak, t0 + (o.attack || 0.01));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

      var out = g;
      if (o.filter) {
        var f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = o.filter;
        f.Q.value = 0.7;
        g.connect(f);
        out = f;
      }
      osc.connect(g);
      out.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    } catch (e) {
      /* never let audio throw into the game loop */
    }
  }

  function noise(o) {
    if (!live()) return;
    try {
      var dur = o.dur || 0.15;
      var t0 = now() + (o.delay || 0);
      if (!noiseBuf) {
        var len = Math.floor(ctx.sampleRate * 0.6);
        noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
        var data = noiseBuf.getChannelData(0);
        for (var i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      }
      var src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      var bp = ctx.createBiquadFilter();
      bp.type = o.high ? 'highpass' : 'bandpass';
      bp.frequency.setValueAtTime(o.f0 || 900, t0);
      if (o.f1) bp.frequency.exponentialRampToValueAtTime(Math.max(60, o.f1), t0 + dur);
      bp.Q.value = o.q || 1.2;
      var g = ctx.createGain();
      var peak = Math.min(0.13, o.vol === undefined ? 0.05 : o.vol);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak, t0 + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(bp);
      bp.connect(g);
      g.connect(master);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    } catch (e) {
      /* ignore */
    }
  }

  var audio = {
    /** Create or resume the context. Safe to call anywhere. */
    unlock: unlock,

    isMuted: function () { return muted; },

    setMuted: function (v) {
      muted = !!v;
      try {
        LDD.safeSet(LDD.KEYS.mute, muted ? '1' : '0');
      } catch (e) { /* ignore */ }
      if (muted && master) {
        try { master.gain.value = 0; } catch (e) {}
      } else if (master) {
        try { master.gain.value = 0.22; } catch (e) {}
      }
    },

    toggleMute: function () {
      audio.setMuted(!muted);
      if (!muted) {
        unlock();
        audio.ui();
      }
      return muted;
    },

    /** Laser warning: a very short, soft tick. */
    tick: function () {
      var t = Date.now();
      if (t - lastTick < 90) return;
      lastTick = t;
      tone({ type: 'triangle', f0: 1180, f1: 900, dur: 0.055, vol: 0.025, filter: 3200 });
    },

    /** Beam ignition: low thump plus a breath of noise. */
    fire: function () {
      tone({ type: 'sawtooth', f0: 190, f1: 62, dur: 0.2, vol: 0.075, filter: 900 });
      noise({ dur: 0.14, f0: 1400, f1: 320, vol: 0.035 });
    },

    /** Dash: filtered air whoosh. */
    dash: function () {
      noise({ dur: 0.2, f0: 1100, f1: 220, vol: 0.05, q: 0.8 });
      tone({ type: 'sine', f0: 340, f1: 120, dur: 0.16, vol: 0.045 });
    },

    /** Orb pickup: pitch climbs with the combo counter. */
    orb: function (combo, gold) {
      var t = Date.now();
      if (t - lastOrb < 45) return;
      lastOrb = t;
      var step = Math.min(12, Math.max(0, combo || 0));
      var f = (gold ? 700 : 460) * Math.pow(1.12, step);
      tone({ type: 'sine', f0: f, f1: f * 1.5, dur: 0.11, vol: gold ? 0.07 : 0.05 });
      if (gold) tone({ type: 'triangle', f0: f * 2, dur: 0.16, vol: 0.03, delay: 0.05 });
    },

    fever: function () {
      var notes = [520, 660, 880];
      for (var i = 0; i < notes.length; i++) {
        tone({ type: 'triangle', f0: notes[i], dur: 0.18, vol: 0.055, delay: i * 0.06 });
      }
    },

    death: function () {
      tone({ type: 'sawtooth', f0: 300, f1: 44, dur: 0.55, vol: 0.09, filter: 1200 });
      noise({ dur: 0.42, f0: 900, f1: 120, vol: 0.06 });
    },

    coin: function () {
      tone({ type: 'sine', f0: 1040, dur: 0.07, vol: 0.05 });
      tone({ type: 'sine', f0: 1560, dur: 0.1, vol: 0.04, delay: 0.07 });
    },

    close: function () {
      tone({ type: 'triangle', f0: 1520, f1: 1240, dur: 0.06, vol: 0.03, filter: 4000 });
    },

    wave: function () {
      tone({ type: 'sine', f0: 150, f1: 82, dur: 0.34, vol: 0.08, filter: 600 });
      tone({ type: 'triangle', f0: 420, dur: 0.16, vol: 0.035, delay: 0.1 });
    },

    mission: function () {
      var notes = [660, 880, 1100];
      for (var i = 0; i < notes.length; i++) {
        tone({ type: 'sine', f0: notes[i], dur: 0.16, vol: 0.05, delay: i * 0.07 });
      }
    },

    ui: function () {
      tone({ type: 'sine', f0: 720, f1: 860, dur: 0.06, vol: 0.03 });
    }
  };

  muted = readMuted();
  LDD.audio = audio;
})(window.LDD);
