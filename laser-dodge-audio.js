/* ============================================================================
 *  LASER DODGE & DASH — generated audio
 *  Every sound is synthesised with WebAudio, so there are no audio files.
 *  The context is created on the first tap (mobile browsers need that) and
 *  every call is guarded, so a blocked or missing audio API is harmless.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var ac = null;
  var master = null;
  var muted = false;
  var noiseBuf = null;
  var VOL_KEY = 'laserdash.vol.v1';

  function readVol() {
    var v = 0;
    try { v = parseFloat(LDD.safeGet(VOL_KEY, '1')); } catch (e) { v = 1; }
    if (!isFinite(v) || v <= 0) v = v === 0 ? 0 : 1;
    return Math.max(0, Math.min(1, v));
  }

  var volume = readVol();

  function applyGain() {
    if (!master) return;
    try { master.gain.value = muted ? 0 : 0.2 * volume; } catch (e) { /* ignore */ }
  }

  function init() {
    if (ac) return ac;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ac = new AC();
      master = ac.createGain();
      master.gain.value = muted ? 0 : 0.2 * volume;
      master.connect(ac.destination);
    } catch (e) {
      ac = null;
    }
    return ac;
  }

  function noise() {
    if (!ac) return null;
    if (noiseBuf) return noiseBuf;
    var len = Math.floor(ac.sampleRate * 0.5);
    noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return noiseBuf;
  }

  /** Simple oscillator note with an optional glide. */
  function tone(freq, dur, type, vol, toFreq, delay) {
    if (!ac || muted) return;
    try {
      var t0 = ac.currentTime + (delay || 0);
      var o = ac.createOscillator();
      var g = ac.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      if (toFreq) o.frequency.exponentialRampToValueAtTime(Math.max(20, toFreq), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.001, vol), t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      g.connect(master);
      o.start(t0);
      o.stop(t0 + dur + 0.02);
    } catch (e) { /* ignore */ }
  }

  /** Filtered noise burst: explosions, laser fire, thruster. */
  function burst(dur, vol, freq, q, type, toFreq) {
    if (!ac || muted) return;
    try {
      var b = noise();
      if (!b) return;
      var t0 = ac.currentTime;
      var src = ac.createBufferSource();
      src.buffer = b;
      var f = ac.createBiquadFilter();
      f.type = type || 'bandpass';
      f.frequency.setValueAtTime(freq, t0);
      if (toFreq) f.frequency.exponentialRampToValueAtTime(Math.max(40, toFreq), t0 + dur);
      f.Q.value = q || 1;
      var g = ac.createGain();
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f);
      f.connect(g);
      g.connect(master);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
    } catch (e) { /* ignore */ }
  }

  var audio = {
    unlock: function () {
      var c = init();
      if (!c) return;
      try {
        if (c.state === 'suspended') c.resume();
      } catch (e) { /* ignore */ }
    },

    isMuted: function () {
      return muted;
    },

    toggleMute: function () {
      muted = !muted;
      applyGain();
      if (!muted) tone(660, 0.08, 'triangle', 0.12, 880);
      return muted;
    },

    getVolume: function () {
      return volume;
    },

    setVolume: function (v) {
      volume = Math.max(0.05, Math.min(1, Number(v) || 0.05));
      LDD.safeSet(VOL_KEY, String(volume));
      applyGain();
      return volume;
    },

    ui: function () {
      tone(520, 0.05, 'square', 0.05, 700);
    },

    close: function () {
      tone(300, 0.09, 'square', 0.05, 160);
    },

    tick: function () {
      tone(1250, 0.035, 'square', 0.035);
    },

    fire: function () {
      burst(0.22, 0.16, 1800, 1.2, 'bandpass', 320);
      tone(180, 0.18, 'sawtooth', 0.06, 70);
    },

    shoot: function () {
      tone(900, 0.05, 'square', 0.035, 1500);
    },

    dash: function () {
      burst(0.25, 0.14, 600, 0.8, 'lowpass', 2400);
      tone(220, 0.2, 'sawtooth', 0.06, 660);
    },

    hit: function () {
      burst(0.2, 0.2, 380, 1.1, 'lowpass', 80);
      tone(140, 0.18, 'square', 0.09, 60);
    },

    /** Kill crunch that climbs in pitch with the combo multiplier. */
    comboHit: function (combo) {
      var p = 1 + Math.min(10, combo || 0) * 0.07;
      burst(0.16, 0.16, 420 * p, 1.0, 'lowpass', 90 * p);
      tone(150 * p, 0.14, 'square', 0.05, 62 * p);
    },

    boom: function () {
      burst(0.38, 0.22, 520, 0.9, 'lowpass', 70);
      tone(90, 0.32, 'triangle', 0.1, 40);
    },

    bigBoom: function () {
      burst(0.75, 0.26, 700, 0.7, 'lowpass', 50);
      tone(70, 0.7, 'sawtooth', 0.12, 28);
    },

    orb: function (combo, gold) {
      var base = gold ? 740 : 520 + Math.min(10, combo || 0) * 42;
      tone(base, 0.09, 'triangle', 0.09, base * 1.5);
      if (gold) tone(base * 2, 0.16, 'sine', 0.07, base * 2.6, 0.06);
    },

    coin: function () {
      tone(880, 0.07, 'square', 0.05);
      tone(1320, 0.1, 'square', 0.04, 1320, 0.07);
    },

    fever: function () {
      tone(440, 0.1, 'sawtooth', 0.07, 660);
      tone(660, 0.1, 'sawtooth', 0.07, 990, 0.08);
      tone(880, 0.18, 'triangle', 0.08, 1320, 0.16);
    },

    power: function () {
      tone(600, 0.08, 'triangle', 0.08, 900);
      tone(900, 0.09, 'triangle', 0.08, 1350, 0.07);
      tone(1350, 0.12, 'sine', 0.06, 1800, 0.14);
    },

    mission: function () {
      tone(660, 0.1, 'triangle', 0.09);
      tone(880, 0.1, 'triangle', 0.09, 880, 0.1);
      tone(1320, 0.2, 'triangle', 0.08, 1320, 0.2);
    },

    wave: function () {
      tone(300, 0.14, 'sawtooth', 0.06, 600);
      tone(600, 0.2, 'triangle', 0.05, 900, 0.1);
    },

    boss: function () {
      tone(110, 0.5, 'sawtooth', 0.12, 70);
      tone(70, 0.7, 'square', 0.08, 50, 0.2);
      burst(0.6, 0.14, 300, 0.8, 'lowpass', 90);
    },

    alienDrone: function () {
      tone(430, 0.2, 'sine', 0.07, 170);
      burst(0.16, 0.06, 1100, 2.2, 'bandpass', 320);
    },

    alienCharge: function () {
      tone(170, 0.55, 'sawtooth', 0.04, 920);
    },

    alienBeam: function () {
      burst(0.32, 0.16, 2400, 0.9, 'bandpass', 220);
      tone(140, 0.24, 'square', 0.06, 55);
    },

    alienBrute: function () {
      tone(88, 0.3, 'square', 0.09, 58);
      burst(0.3, 0.1, 420, 0.7, 'lowpass', 90);
    },

    alienBurst: function () {
      burst(0.36, 0.12, 760, 1.5, 'bandpass', 150);
      tone(250, 0.26, 'sine', 0.05, 70);
    },

    pause: function () {
      tone(440, 0.06, 'square', 0.05, 330);
    },

    death: function () {
      burst(0.9, 0.28, 900, 0.7, 'lowpass', 40);
      tone(320, 0.7, 'sawtooth', 0.11, 40);
      tone(160, 0.9, 'square', 0.07, 35, 0.08);
    }
  };

  LDD.audio = audio;
})(window.LDD);
