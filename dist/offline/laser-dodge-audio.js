/* ============================================================================
 *  LASER DODGE & DASH — generated audio. No audio files: every sound is made
 *  with WebAudio. The context starts on the first tap, and every call is
 *  guarded, so a blocked or missing audio API is harmless.
 *
 *  Chain: sources -> master gain (0.7 at 100%) -> limiter -> speakers.
 *  The limiter keeps many sounds at once clean on a phone speaker.
 *
 *  Saved values: laserdash.mute.v1 ('1'/'0'), laserdash.vol.v1 (0.25..1).
 *  A generated music loop sits under every run on its own quiet bus, and the
 *  boss layer makes it faster and brighter while a boss is alive.
 *  Add ?audiodebug to the URL to log every sound with the real state.
 * ========================================================================== */

window.LDD = window.LDD || {};

(function (LDD) {
  'use strict';

  var ac = null, master = null, limiter = null, noiseBuf = null;
  var VOL_KEY = 'laserdash.vol.v1';
  var MUTE_KEY = 'laserdash.mute.v1';
  var MAX_GAIN = 0.7;
  var STEPS = [0.25, 0.5, 0.75, 1];
  var DEBUG = /(\?|&)audiodebug/.test(window.location.search);
  var plays = 0;
  var musicGain = null, musicTimer = 0, musicOn = false, bossMusic = false, overMusic = false;
  var musicStep = 0, musicNotes = 0;
  var MUSIC_BUS = 0.5;
  // Eight-step loop in A minor. Boss mode halves the step time and adds a
  // sawtooth top line, so the fight sounds faster without a new audio file.
  var BASS = [110, 110, 130.81, 110, 98, 98, 130.81, 146.83];
  var LEAD = [440, 523.25, 659.25, 587.33, 440, 392, 523.25, 659.25];
  var BOSS_BASS = [110, 110, 110, 146.83, 110, 110, 164.81, 146.83];
  var BOSS_LEAD = [880, 1046.5, 880, 1174.66, 987.77, 880, 1174.66, 1318.5];
  // OVERDRIVE: fastest loop, an octave up, with an extra triangle top layer
  var OD_BASS = [110, 164.81, 110, 164.81, 130.81, 110, 164.81, 196];
  var OD_LEAD = [1174.66, 1318.5, 1174.66, 1567.98, 1318.5, 1174.66, 1567.98, 1760];
  var OD_TOP = [587.33, 659.25, 783.99, 659.25, 587.33, 783.99, 880, 783.99];

  function clampVolume(v) {
    return Math.max(0.25, Math.min(1, v));
  }

  // A stored 0 (or junk) must never silence the game: fall back to full.
  function readVolume() {
    var v = 1;
    try { v = parseFloat(LDD.safeGet(VOL_KEY, '1')); } catch (e) { v = 1; }
    if (!isFinite(v) || v <= 0) v = 1;
    return clampVolume(v);
  }

  function readMute() {
    try { return LDD.safeGet(MUTE_KEY, '0') === '1'; } catch (e) { return false; }
  }

  var volume = readVolume();
  var muted = readMute();

  function targetGain() {
    return muted ? 0 : MAX_GAIN * volume;
  }

  function applyGain() {
    if (!master) return;
    try { master.gain.value = targetGain(); } catch (e) { /* ignore */ }
  }

  function init() {
    if (ac && ac.state === 'closed') { ac = null; master = null; limiter = null; }
    if (ac) return ac;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ac = new AC();
      master = ac.createGain();
      master.gain.value = targetGain();
      // Soft ceiling: boss and explosion together must not distort.
      limiter = ac.createDynamicsCompressor();
      limiter.threshold.value = -8;
      limiter.knee.value = 6;
      limiter.ratio.value = 12;
      limiter.attack.value = 0.003;
      limiter.release.value = 0.25;
      master.connect(limiter);
      limiter.connect(ac.destination);
    } catch (e) {
      ac = null; master = null; limiter = null;
    }
    return ac;
  }

  // A suspended context still takes notes (they play on resume); a hidden
  // page does not, and a closed one is rebuilt.
  function live() {
    if (ac && ac.state === 'closed') { ac = null; master = null; limiter = null; }
    if (!ac) init();
    if (!ac || muted) return false;
    if (ac.state === 'running') return true;
    if (document.hidden) return false;
    try { ac.resume(); } catch (e) { /* ignore */ }
    return true;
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

  function count() {
    plays++;
    if (!DEBUG) return;
    console.log('[audio] play #' + plays + ' state=' + (ac && ac.state) +
      ' gain=' + (master ? master.gain.value.toFixed(3) : 'n/a') +
      ' vol=' + volume + ' muted=' + muted);
  }

  /** One oscillator note. The peak is held, then it falls away: a short blip
      that decays over its whole length is far too quiet to hear. */
  function tone(freq, dur, type, vol, toFreq, delay) {
    if (!live()) return;
    try {
      var t0 = ac.currentTime + (delay || 0);
      var o = ac.createOscillator();
      var g = ac.createGain();
      var peak = Math.max(0.001, vol);
      var atk = Math.min(0.012, dur * 0.2);
      var hold = Math.min(dur * 0.55, atk + 0.045);
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, t0);
      if (toFreq) o.frequency.exponentialRampToValueAtTime(Math.max(20, toFreq), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(peak, t0 + atk);
      g.gain.setValueAtTime(peak, t0 + hold);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      g.connect(master);
      o.start(t0);
      o.stop(t0 + dur + 0.02);
      count();
    } catch (e) { /* ignore */ }
  }

  /** Filtered noise burst: laser fire, explosions, impacts. */
  function burst(dur, vol, freq, q, type, toFreq) {
    if (!live()) return;
    try {
      var b = noise();
      if (!b) return;
      var t0 = ac.currentTime;
      var src = ac.createBufferSource();
      var f = ac.createBiquadFilter();
      var g = ac.createGain();
      var hold = Math.min(dur * 0.35, 0.05);
      src.buffer = b;
      f.type = type || 'bandpass';
      f.frequency.setValueAtTime(freq, t0);
      if (toFreq) f.frequency.exponentialRampToValueAtTime(Math.max(40, toFreq), t0 + dur);
      f.Q.value = q || 1;
      g.gain.setValueAtTime(vol, t0);
      g.gain.setValueAtTime(vol, t0 + hold);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(f);
      f.connect(g);
      g.connect(master);
      src.start(t0);
      src.stop(t0 + dur + 0.02);
      count();
    } catch (e) { /* ignore */ }
  }

  /* ---------------------------------------------------------------- music --- */

  function mnote(freq, dur, type, vol, delay) {
    if (!ac || muted || ac.state !== 'running') return;
    try {
      var t0 = ac.currentTime + (delay || 0);
      var o = ac.createOscillator();
      var g = ac.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g);
      g.connect(musicGain || master);
      o.start(t0);
      o.stop(t0 + dur + 0.02);
      musicNotes++;
    } catch (e) { /* ignore */ }
  }

  function musicTick() {
    musicTimer = 0;
    if (!musicOn) return;
    if (ac && ac.state === 'running' && !muted) {
      var i = musicStep % 8;
      var boss = bossMusic;
      var od = overMusic;
      // bass is the floor, the lead sits above it; both stay under the SFX
      if (od) {
        mnote(OD_BASS[i], 0.09, 'square', 0.12);
        mnote(OD_LEAD[i], 0.08, 'sawtooth', 0.045);
        mnote(OD_TOP[i], 0.06, 'triangle', 0.03);
      } else {
        mnote((boss ? BOSS_BASS : BASS)[i], boss ? 0.14 : 0.28, boss ? 'square' : 'triangle', boss ? 0.13 : 0.1);
        if (boss) mnote(BOSS_LEAD[i], 0.11, 'sawtooth', 0.04);
        else if (i % 2 === 0) mnote(LEAD[i], 0.2, 'sine', 0.035);
      }
    }
    musicStep++;
    musicTimer = setTimeout(musicTick, musicStepMs());
  }

  function musicStart() {
    if (musicOn) return;
    var c = init();
    if (!c || !master) return;
    try {
      if (!musicGain) {
        musicGain = ac.createGain();
        musicGain.gain.value = MUSIC_BUS;
        musicGain.connect(master);
      }
    } catch (e) { /* ignore */ }
    musicOn = true;
    musicStep = 0;
    if (!musicTimer) musicTimer = setTimeout(musicTick, 20);
  }

  function musicStop() {
    musicOn = false;
    overMusic = false;
    if (musicTimer) { clearTimeout(musicTimer); musicTimer = 0; }
  }

  function musicSetBoss(on) {
    bossMusic = !!on;
  }

  function musicSetOverdrive(on) {
    overMusic = !!on;
  }

  function musicStepMs() {
    return overMusic ? 110 : (bossMusic ? 150 : 300);
  }

  function musicState() {
    return {
      on: musicOn, boss: bossMusic, overdrive: overMusic, notes: musicNotes,
      stepMs: musicStepMs(), bus: MUSIC_BUS
    };
  }

  var audio = {
    /** First tap or key press. Wakes a suspended or interrupted iOS context. */
    unlock: function () {
      var c = init();
      if (!c || c.state === 'running') return;
      try {
        var p = c.resume();
        if (p && typeof p.then === 'function') {
          p.then(function () { applyGain(); }, function () { /* ignore */ });
        }
      } catch (e) { /* ignore */ }
      applyGain();
    },

    /** Stop the clock while the page is hidden; iOS keeps the context alive. */
    suspend: function () {
      if (!ac) return;
      try {
        var p = ac.suspend();
        if (p && typeof p.catch === 'function') p.catch(function () { /* ignore */ });
      } catch (e) { /* ignore */ }
    },

    /** Never creates the context: a page nobody touched stays silent. */
    resume: function () {
      var c = ac;
      if (!c) return;
      if (c.state === 'running') { applyGain(); return; }
      try {
        var p = c.resume();
        if (p && typeof p.then === 'function') p.then(function () { applyGain(); }, function () { /* ignore */ });
      } catch (e) { /* ignore */ }
    },

    isMuted: function () {
      return muted;
    },

    /** The one mute flag. It is saved under laserdash.mute.v1. */
    setMuted: function (v) {
      muted = !!v;
      applyGain();
      try { LDD.safeSet(MUTE_KEY, muted ? '1' : '0'); } catch (e) { /* ignore */ }
      return muted;
    },

    toggleMute: function () {
      this.setMuted(!muted);
      if (!muted) tone(660, 0.1, 'triangle', 0.28, 880);
      return muted;
    },

    getVolume: function () {
      return volume;
    },

    steps: function () {
      return STEPS.slice();
    },

    setVolume: function (v) {
      volume = clampVolume(Number(v) || 1);
      try { LDD.safeSet(VOL_KEY, String(volume)); } catch (e) { /* ignore */ }
      applyGain();
      return volume;
    },

    /** Generated background music: starts with a run, stops on menus. */
    musicStart: musicStart,
    musicStop: musicStop,
    musicBoss: musicSetBoss,
    musicOverdrive: musicSetOverdrive,
    musicState: musicState,

    /** Read-only snapshot for tests and the debug log. */
    status: function () {
      return {
        state: ac ? ac.state : 'none',
        gain: master ? master.gain.value : 0,
        volume: volume,
        muted: muted,
        plays: plays,
        music: musicOn,
        musicBoss: bossMusic,
        musicOverdrive: overMusic,
        musicNotes: musicNotes,
        debug: DEBUG
      };
    },

    /** Analyser on the output, so a test can measure the signal. */
    tap: function () {
      var c = init();
      if (!c || !limiter || !c.createAnalyser) return null;
      var a = c.createAnalyser();
      a.fftSize = 2048;
      try { limiter.connect(a); } catch (e) { return null; }
      return a;
    },

    // ------------------------------------------------------------- sounds ---
    // UI sits low. Shots, hits and explosions sit high.

    ui: function () { tone(520, 0.09, 'square', 0.16, 700); },

    /** A card is picked between levels: two light rising notes. */
    card: function () {
      tone(660, 0.1, 'triangle', 0.18, 990);
      tone(990, 0.12, 'sine', 0.12, 1320, 0.06);
    },
    close: function () { tone(300, 0.12, 'square', 0.16, 160); },
    pause: function () { tone(440, 0.07, 'square', 0.14, 330); },
    tick: function () { tone(1250, 0.06, 'square', 0.12); },
    shoot: function () { tone(900, 0.09, 'square', 0.22, 1500); },

    coin: function () {
      tone(880, 0.08, 'square', 0.16);
      tone(1320, 0.1, 'square', 0.14, 1320, 0.07);
    },

    power: function () {
      tone(600, 0.08, 'triangle', 0.22, 900);
      tone(900, 0.09, 'triangle', 0.22, 1350, 0.07);
      tone(1350, 0.12, 'sine', 0.18, 1800, 0.14);
    },

    mission: function () {
      tone(660, 0.1, 'triangle', 0.24);
      tone(880, 0.1, 'triangle', 0.24, 880, 0.1);
      tone(1320, 0.2, 'triangle', 0.2, 1320, 0.2);
    },

    fever: function () {
      tone(440, 0.1, 'sawtooth', 0.2, 660);
      tone(660, 0.1, 'sawtooth', 0.2, 990, 0.08);
      tone(880, 0.18, 'triangle', 0.22, 1320, 0.16);
    },

    /** OVERDRIVE entry: three rising saw notes and a bright triangle tail. */
    overdrive: function () {
      tone(523.25, 0.08, 'sawtooth', 0.22, 784);
      tone(784, 0.08, 'sawtooth', 0.22, 1046.5, 0.07);
      tone(1046.5, 0.16, 'triangle', 0.24, 1568, 0.14);
    },

    /** Gift crate takes a hit: short metal clank, small and dry. */
    crateHit: function () {
      tone(300, 0.05, 'square', 0.06, 190);
      tone(620, 0.045, 'triangle', 0.07, 420);
    },

    /** Gift crate opens: short rising chime. */
    crateOpen: function () {
      tone(523, 0.07, 'triangle', 0.11, 660);
      tone(784, 0.1, 'triangle', 0.11, 1046, 0.06);
      tone(1046, 0.13, 'sine', 0.09, 1318, 0.12);
    },

    /** Coins from a crate: quick coin clink. */
    coins: function () {
      tone(1318, 0.05, 'square', 0.06, 1568);
      tone(1760, 0.09, 'square', 0.05, 2093, 0.05);
    },

    /** Temp buff from a crate: soft power-up blip. */
    buffUp: function () {
      tone(440, 0.08, 'sine', 0.09, 660);
      tone(660, 0.12, 'sine', 0.08, 880, 0.08);
    },

    /** Boss phase up: short rising three-note tone, brighter on phase 3. */
    phaseUp: function (n) {
      var hi = n === 3 ? 1.12 : 1;
      tone(392, 0.11, 'triangle', 0.17, 494 * hi);
      tone(494, 0.11, 'triangle', 0.16, 587 * hi, 0.09);
      tone(587 * hi, 0.22, 'sine', 0.14, 880 * hi, 0.19);
    },

    /** Boss charge telegraph: rising zip, 0.8 s before the dash. */
    chargeWarn: function () {
      tone(240, 0.55, 'sawtooth', 0.14, 560);
      tone(560, 0.2, 'square', 0.09, 740, 0.56);
    },

    /** Boss summon: short falling call. */
    summon: function () {
      tone(300, 0.1, 'square', 0.11, 190);
      tone(220, 0.1, 'square', 0.1, 140, 0.09);
    },

    /** GUARDIAN appears: soft two-step alert, never loud. */
    guardian: function () {
      tone(660, 0.09, 'triangle', 0.12, 660);
      tone(880, 0.13, 'triangle', 0.11, 880, 0.1);
    },

    /** GUARDIAN shield breaks: glassy shatter + short low thump. */
    shieldBreak: function () {
      burst(0.3, 0.5, 2600, 1.3, 'bandpass', 420);
      tone(520, 0.18, 'square', 0.1, 120);
      tone(180, 0.22, 'sine', 0.16, 60, 0.02);
    },

    /** DAILY CHEST opens: short rising creak + warm chime. */
    chestOpen: function () {
      tone(392, 0.08, 'triangle', 0.16, 494);
      tone(494, 0.08, 'triangle', 0.15, 587, 0.07);
      tone(659, 0.1, 'triangle', 0.15, 784, 0.14);
      tone(988, 0.22, 'sine', 0.13, 1318, 0.24);
      burst(0.18, 0.2, 700, 1.2, 'bandpass', 1600);
    },

    /** DAILY CHEST coins: bright little coin spill. */
    chestCoins: function () {
      tone(1318, 0.05, 'square', 0.09, 1568);
      tone(1568, 0.06, 'square', 0.08, 1976, 0.05);
      tone(1976, 0.1, 'square', 0.07, 2349, 0.11);
      tone(1760, 0.16, 'triangle', 0.07, 2637, 0.17);
    },

    /** PARRY success: short metal "ting". */
    parryTing: function () {
      tone(1760, 0.07, 'triangle', 0.2, 2100);
      tone(2640, 0.12, 'sine', 0.14, 2400, 0.02);
      tone(1320, 0.05, 'square', 0.05);
    },

    /** PARRY cooldown finished: soft two-note signal, never loud. */
    parryReady: function () {
      tone(660, 0.07, 'sine', 0.1, 880);
      tone(880, 0.1, 'sine', 0.08, 1100, 0.07);
    },

    /** PARRY shield opens: very short soft airy blip. */
    parryOpen: function () {
      tone(520, 0.06, 'sine', 0.09, 780);
    },

    /** Power pickup grabbed: a short bright two-note chime. */
    pickup: function () {
      tone(880, 0.07, 'triangle', 0.2, 1320);
      tone(1320, 0.1, 'sine', 0.18, 1760, 0.06);
    },

    /** Power pickup ran out: a soft falling blip, never loud. */
    pickupEnd: function () {
      tone(520, 0.09, 'sine', 0.1, 410);
      tone(410, 0.12, 'sine', 0.07, 300, 0.08);
    },

    wave: function () {
      tone(300, 0.14, 'sawtooth', 0.2, 600);
      tone(600, 0.2, 'triangle', 0.18, 900, 0.1);
    },

    orb: function (combo, gold) {
      var base = gold ? 740 : 520 + Math.min(10, combo || 0) * 42;
      tone(base, 0.1, 'triangle', 0.26, base * 1.5);
      if (gold) tone(base * 2, 0.16, 'sine', 0.2, base * 2.6, 0.06);
    },

    fire: function () {
      burst(0.24, 0.7, 1500, 0.9, 'bandpass', 320);
      tone(180, 0.2, 'sawtooth', 0.3, 70);
    },

    dash: function () {
      burst(0.25, 0.45, 600, 0.8, 'lowpass', 2400);
      tone(220, 0.2, 'sawtooth', 0.2, 660);
    },

    hit: function () {
      burst(0.2, 0.55, 380, 1.1, 'lowpass', 80);
      tone(140, 0.18, 'square', 0.28, 60);
    },

    /** Kill crunch that climbs in pitch with the combo multiplier. */
    comboHit: function (combo) {
      var p = 1 + Math.min(10, combo || 0) * 0.07;
      burst(0.16, 0.5, 420 * p, 1.0, 'lowpass', 90 * p);
      tone(150 * p, 0.14, 'square', 0.18, 62 * p);
    },

    boom: function () {
      burst(0.38, 0.6, 520, 0.9, 'lowpass', 70);
      tone(90, 0.32, 'triangle', 0.32, 40);
    },

    bigBoom: function () {
      burst(0.75, 0.65, 700, 0.7, 'lowpass', 50);
      tone(70, 0.7, 'sawtooth', 0.36, 28);
    },

    death: function () {
      burst(0.9, 0.65, 900, 0.7, 'lowpass', 40);
      tone(320, 0.7, 'sawtooth', 0.3, 40);
      tone(160, 0.9, 'square', 0.22, 35, 0.08);
    },

    boss: function () {
      tone(110, 0.5, 'sawtooth', 0.34, 70);
      tone(70, 0.7, 'square', 0.24, 50, 0.2);
      burst(0.6, 0.4, 300, 0.8, 'lowpass', 90);
    },

    /** Boss entry klaxon. Short version plays on a retry. Mute/volume apply. */
    warning: function (short) {
      if (short) {
        tone(760, 0.14, 'sawtooth', 0.26, 560);
        tone(560, 0.16, 'square', 0.2, 420, 0.12);
        return;
      }
      tone(780, 0.2, 'sawtooth', 0.28, 540);
      tone(540, 0.22, 'square', 0.22, 400, 0.18);
      tone(780, 0.2, 'sawtooth', 0.22, 540, 0.42);
      tone(540, 0.24, 'square', 0.18, 380, 0.6);
    },

    /** Boss name reveal: deep hit with a bright spike. */
    reveal: function () {
      tone(140, 0.36, 'sawtooth', 0.34, 70);
      tone(280, 0.28, 'square', 0.22, 140, 0.05);
      burst(0.45, 0.42, 420, 0.8, 'lowpass', 80);
      tone(880, 0.16, 'triangle', 0.18, 1240, 0.2);
    },

    alienDrone: function () {
      tone(430, 0.2, 'sine', 0.22, 170);
      burst(0.16, 0.2, 1100, 2.2, 'bandpass', 320);
    },

    alienCharge: function () { tone(170, 0.55, 'sawtooth', 0.14, 920); },

    alienBeam: function () {
      burst(0.32, 0.5, 2400, 0.9, 'bandpass', 220);
      tone(140, 0.24, 'square', 0.2, 55);
    },

    alienBrute: function () {
      tone(88, 0.3, 'square', 0.28, 58);
      burst(0.3, 0.3, 420, 0.7, 'lowpass', 90);
    },

    alienBurst: function () {
      burst(0.36, 0.4, 760, 1.5, 'bandpass', 150);
      tone(250, 0.26, 'sine', 0.16, 70);
    }
  };

  // Stop the audio clock while the tab is hidden; wake it when it comes back.
  try {
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) audio.suspend();
      else audio.resume();
    });
    window.addEventListener('pagehide', function () { audio.suspend(); });
    window.addEventListener('pageshow', function () { audio.resume(); });
  } catch (e) { /* ignore */ }

  // laser-dodge-save.js keeps profile.mute as a plain field. Tie it to this
  // flag, so the two can never disagree and laserdash.mute.v1 stays the only
  // saved value.
  if (LDD.profile) {
    try {
      Object.defineProperty(LDD.profile, 'mute', {
        enumerable: true,
        configurable: true,
        get: function () { return muted; },
        set: function (v) { audio.setMuted(!!v); }
      });
    } catch (e) { /* ignore */ }
  }

  LDD.audio = audio;
})(window.LDD);
