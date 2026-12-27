/**
 * Procedural Web Audio synthesizer for Jewel Vault.
 * Zero external audio files needed — crisp wood taps, glassy chimes, and celebrations.
 */

const STORAGE_KEY = 'jewel_vault_muted_v1';
const MUSIC_STORAGE_KEY = 'jewel_vault_music_muted_v1';

// Bright C-major pentatonic scale ascending across two octaves for satisfying cascades
const CHIME_SCALE_HZ = [
  523.25, 587.33, 659.25, 783.99, 880.0,
  1046.5, 1174.66, 1318.51, 1567.98, 1760.0,
];

// Cheerful upbeat marimba/kalimba melody (C -> G -> Am -> F), 32 eighth-note steps
const MUSIC_MELODY = [
  // Bar 1: C major
  523.25, 0, 659.25, 783.99, 1046.5, 0, 783.99, 659.25,
  // Bar 2: G major
  587.33, 0, 783.99, 880.0, 987.77, 0, 783.99, 587.33,
  // Bar 3: A minor
  523.25, 0, 659.25, 880.0, 1046.5, 0, 880.0, 659.25,
  // Bar 4: F major -> cheerful pickup
  698.46, 0, 880.0, 1046.5, 987.77, 880.0, 783.99, 659.25,
];

// Playful warm counter-notes / chord roots per bar
const MUSIC_BASS = [130.81, 196.0, 220.0, 174.61];
const MUSIC_CHORDS = [
  [261.63, 329.63, 392.0], // C
  [246.94, 293.66, 392.0], // G/B
  [220.0, 261.63, 329.63], // Am
  [174.61, 220.0, 261.63], // F
];

export class SoundManager {
  constructor() {
    this.ctx = null;
    this.muted = this._loadBool(STORAGE_KEY, false);
    this.musicMuted = this._loadBool(MUSIC_STORAGE_KEY, false);
    this.musicGain = null;
    this.musicTimer = null;
    this.musicStep = 0;
    this.lastLandSoundMs = 0;
    this.noiseBuffer = null;
  }

  _loadBool(key, fallback) {
    try {
      const v = window.localStorage.getItem(key);
      if (v === null) return fallback;
      return v === '1';
    } catch {
      return fallback;
    }
  }

  _saveBool(key, val) {
    try {
      window.localStorage.setItem(key, val ? '1' : '0');
    } catch {
      // Ignore storage errors in restricted iframes
    }
  }

  _getNoiseBuffer() {
    if (!this.ctx) return null;
    if (!this.noiseBuffer) {
      const len = Math.floor(this.ctx.sampleRate * 0.6);
      const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.noiseBuffer;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = this.musicMuted ? 0 : 0.088;
        this.musicGain.connect(this.ctx.destination);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    this._syncMusicLoop();
  }

  isMuted() {
    return this.muted;
  }

  isMusicMuted() {
    return this.musicMuted;
  }

  toggleMute() {
    this.muted = !this.muted;
    this._saveBool(STORAGE_KEY, this.muted);
    if (!this.muted) {
      this.unlock();
      this.playSelect();
    }
    return this.muted;
  }

  toggleMusic() {
    this.musicMuted = !this.musicMuted;
    this._saveBool(MUSIC_STORAGE_KEY, this.musicMuted);
    if (this.musicGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(this.musicMuted ? 0 : 0.088, now, 0.08);
    }
    if (!this.musicMuted) {
      this.unlock();
    }
    this._syncMusicLoop();
    return this.musicMuted;
  }

  _syncMusicLoop() {
    if (this.musicMuted) {
      if (this.musicTimer) {
        clearInterval(this.musicTimer);
        this.musicTimer = null;
      }
      return;
    }
    if (this.musicTimer || !this.ctx || !this.musicGain) return;

    this.musicTimer = window.setInterval(() => {
      if (this.musicMuted || !this.ctx || this.ctx.state !== 'running' || document.hidden) return;
      const t = this.ctx.currentTime;
      const step = this.musicStep % MUSIC_MELODY.length;
      const bar = Math.floor(step / 8);
      const beatInBar = step % 8;
      const freq = MUSIC_MELODY[step];

      // Cheerful marimba/kalimba melody note
      if (freq > 0) {
        const osc = this.ctx.createOscillator();
        const overtone = this.ctx.createOscillator();
        const noteGain = this.ctx.createGain();
        const oGain = this.ctx.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t);

        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(freq * 2, t);
        oGain.gain.setValueAtTime(0.09, t);
        oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);

        noteGain.gain.setValueAtTime(0.001, t);
        noteGain.gain.linearRampToValueAtTime(0.32, t + 0.015);
        noteGain.gain.exponentialRampToValueAtTime(0.001, t + 0.34);

        osc.connect(noteGain);
        overtone.connect(oGain).connect(noteGain);
        noteGain.connect(this.musicGain);
        osc.start(t);
        overtone.start(t);
        osc.stop(t + 0.36);
        overtone.stop(t + 0.12);
      }

      // Bouncy triangle bass on beats 0 and 4
      if (beatInBar === 0 || beatInBar === 4) {
        const bassFreq = MUSIC_BASS[bar % MUSIC_BASS.length] * (beatInBar === 4 ? 1.5 : 1);
        const bOsc = this.ctx.createOscillator();
        const bGain = this.ctx.createGain();
        bOsc.type = 'triangle';
        bOsc.frequency.setValueAtTime(bassFreq, t);
        bGain.gain.setValueAtTime(0.001, t);
        bGain.gain.linearRampToValueAtTime(beatInBar === 0 ? 0.32 : 0.22, t + 0.02);
        bGain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
        bOsc.connect(bGain).connect(this.musicGain);
        bOsc.start(t);
        bOsc.stop(t + 0.44);
      }

      // Soft off-beat plucked ukulele/harp harmony on beats 2 and 6
      if (beatInBar === 2 || beatInBar === 6) {
        const chord = MUSIC_CHORDS[bar % MUSIC_CHORDS.length];
        chord.forEach((cFreq, i) => {
          const st = t + i * 0.014;
          const pOsc = this.ctx.createOscillator();
          const pGain = this.ctx.createGain();
          pOsc.type = 'sine';
          pOsc.frequency.setValueAtTime(cFreq, st);
          pGain.gain.setValueAtTime(0.001, st);
          pGain.gain.linearRampToValueAtTime(0.095, st + 0.015);
          pGain.gain.exponentialRampToValueAtTime(0.001, st + 0.26);
          pOsc.connect(pGain).connect(this.musicGain);
          pOsc.start(st);
          pOsc.stop(st + 0.28);
        });
      }

      // Light shaker tick on off-beats to keep groove cheerful
      if (beatInBar % 2 === 1) {
        const nb = this._getNoiseBuffer();
        if (nb) {
          const src = this.ctx.createBufferSource();
          src.buffer = nb;
          const hp = this.ctx.createBiquadFilter();
          hp.type = 'highpass';
          hp.frequency.setValueAtTime(6200, t);
          const sGain = this.ctx.createGain();
          sGain.gain.setValueAtTime(beatInBar === 3 || beatInBar === 7 ? 0.08 : 0.045, t);
          sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.045);
          src.connect(hp).connect(sGain).connect(this.musicGain);
          src.start(t, Math.random() * 0.2, 0.055);
        }
      }

      this.musicStep += 1;
    }, 240);
  }

  _ready() {
    if (this.muted) return false;
    if (!this.ctx) this.unlock();
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  playSelect() {
    // Click/tap sounds disabled by user request.
  }

  playSwap() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;

    // Layer 1: smooth wooden slide tone
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, t);
    osc.frequency.exponentialRampToValueAtTime(560, t + 0.065);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.078, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.09);

    // Layer 2: gentle filtered air whoosh
    const nb = this._getNoiseBuffer();
    if (nb) {
      const src = this.ctx.createBufferSource();
      src.buffer = nb;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.6;
      bp.frequency.setValueAtTime(1100, t);
      bp.frequency.exponentialRampToValueAtTime(2400, t + 0.065);
      const wGain = this.ctx.createGain();
      wGain.gain.setValueAtTime(0.001, t);
      wGain.gain.linearRampToValueAtTime(0.045, t + 0.015);
      wGain.gain.exponentialRampToValueAtTime(0.001, t + 0.078);
      src.connect(bp).connect(wGain).connect(this.ctx.destination);
      src.start(t, Math.random() * 0.15, 0.085);
    }

    // Layer 3: tiny crystalline click
    const tick = this.ctx.createOscillator();
    const tGain = this.ctx.createGain();
    tick.type = 'sine';
    tick.frequency.setValueAtTime(1180, t + 0.018);
    tick.frequency.exponentialRampToValueAtTime(840, t + 0.042);
    tGain.gain.setValueAtTime(0.032, t + 0.018);
    tGain.gain.exponentialRampToValueAtTime(0.001, t + 0.046);
    tick.connect(tGain).connect(this.ctx.destination);
    tick.start(t + 0.018);
    tick.stop(t + 0.05);
  }

  playInvalid() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    [225, 170].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const start = t + i * 0.075;
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.76, start + 0.09);
      gain.gain.setValueAtTime(0.11, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.11);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.12);
    });
  }

  playMatch(comboStep = 1, clusterSize = 3) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const idx = Math.min(CHIME_SCALE_HZ.length - 1, Math.max(0, comboStep - 1));
    const root = CHIME_SCALE_HZ[idx];
    const extraLift = comboStep > CHIME_SCALE_HZ.length ? Math.min(1.35, 1 + (comboStep - CHIME_SCALE_HZ.length) * 0.06) : 1;
    const base = root * extraLift;

    // Layer 1: glassy pop transient
    const pop = this.ctx.createOscillator();
    const popGain = this.ctx.createGain();
    pop.type = 'sine';
    pop.frequency.setValueAtTime(base * 0.52, t);
    pop.frequency.exponentialRampToValueAtTime(base * 1.12, t + 0.048);
    popGain.gain.setValueAtTime(0.075, t);
    popGain.gain.exponentialRampToValueAtTime(0.001, t + 0.062);
    pop.connect(popGain).connect(this.ctx.destination);
    pop.start(t);
    pop.stop(t + 0.07);

    // Layer 2: rich harmonic bell chord (bigger cluster / higher combo = fuller chord)
    const chord = clusterSize >= 5 || comboStep >= 4
      ? [base, base * 1.25, base * 1.5]
      : clusterSize === 4 || comboStep >= 2
        ? [base, base * 1.25]
        : [base];

    chord.forEach((freq, i) => {
      const start = t + i * 0.026;
      const osc = this.ctx.createOscillator();
      const overtone = this.ctx.createOscillator();
      const overtoneGain = this.ctx.createGain();
      const gain = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);

      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(freq * 2, start);
      overtoneGain.gain.setValueAtTime(0.036, start);
      overtoneGain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.135 / Math.sqrt(chord.length), start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.44);

      osc.connect(gain);
      overtone.connect(overtoneGain).connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(start);
      overtone.start(start);
      osc.stop(start + 0.46);
      overtone.stop(start + 0.2);
    });

    // Layer 3: bright crystalline sparkle tail rising with combo
    const sparkle = this.ctx.createOscillator();
    const sGain = this.ctx.createGain();
    sparkle.type = 'sine';
    sparkle.frequency.setValueAtTime(base * 2.5, t + 0.018);
    sparkle.frequency.exponentialRampToValueAtTime(base * 3.05, t + 0.11);
    sGain.gain.setValueAtTime(Math.min(0.06, 0.032 + comboStep * 0.004), t + 0.018);
    sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    sparkle.connect(sGain).connect(this.ctx.destination);
    sparkle.start(t + 0.018);
    sparkle.stop(t + 0.15);
  }

  playComboAccent(chainCombo = 2) {
    if (!this._ready() || chainCombo < 2) return;
    const t = this.ctx.currentTime;
    const steps = Math.min(5, chainCombo);
    const startIdx = Math.min(CHIME_SCALE_HZ.length - 3, Math.max(1, chainCombo - 1));
    const lift = chainCombo >= 5 ? 1.12 : 1;

    for (let i = 0; i < steps; i += 1) {
      const idx = Math.min(CHIME_SCALE_HZ.length - 1, startIdx + i);
      const freq = CHIME_SCALE_HZ[idx] * lift * (i === steps - 1 && chainCombo >= 4 ? 1.25 : 1);
      const start = t + 0.04 + i * 0.045;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.03, start + 0.16);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(Math.min(0.085, 0.045 + chainCombo * 0.006), start + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.26);
    }
  }

  playLand() {
    if (!this._ready()) return;
    const now = performance.now();
    if (now - this.lastLandSoundMs < 55) return;
    this.lastLandSoundMs = now;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    const jitter = 0.92 + Math.random() * 0.16;
    osc.frequency.setValueAtTime(195 * jitter, t);
    osc.frequency.exponentialRampToValueAtTime(92 * jitter, t + 0.045);
    gain.gain.setValueAtTime(0.042, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  playBonusTick(step = 0) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const freq = 580 + Math.min(step, 14) * 45;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.075, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  playShuffle() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    [392, 493.88, 587.33, 783.99].forEach((freq, i) => {
      const start = t + i * 0.05;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.08, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.19);
    });
  }

  playWin() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;

    // Layer 1: warm celebratory chord pad (C major 9)
    [261.63, 329.63, 392.0, 493.88].forEach((freq) => {
      const pOsc = this.ctx.createOscillator();
      const pGain = this.ctx.createGain();
      pOsc.type = 'triangle';
      pOsc.frequency.setValueAtTime(freq, t);
      pGain.gain.setValueAtTime(0.001, t);
      pGain.gain.linearRampToValueAtTime(0.048, t + 0.08);
      pGain.gain.exponentialRampToValueAtTime(0.001, t + 1.15);
      pOsc.connect(pGain).connect(this.ctx.destination);
      pOsc.start(t);
      pOsc.stop(t + 1.2);
    });

    // Layer 2: bright ascending victory bell fanfare
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    notes.forEach((freq, i) => {
      const start = t + i * 0.075;
      const osc = this.ctx.createOscillator();
      const over = this.ctx.createOscillator();
      const oGain = this.ctx.createGain();
      const gain = this.ctx.createGain();
      const isLast = i === notes.length - 1;
      osc.type = isLast ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, start);
      over.type = 'sine';
      over.frequency.setValueAtTime(freq * 2, start);
      oGain.gain.setValueAtTime(0.032, start);
      oGain.gain.exponentialRampToValueAtTime(0.001, start + 0.25);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.115, start + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.001, start + (isLast ? 1.0 : 0.45));

      osc.connect(gain);
      over.connect(oGain).connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(start);
      over.start(start);
      osc.stop(start + (isLast ? 1.05 : 0.48));
      over.stop(start + 0.28);
    });

    // Layer 3: shimmering sparkle cascade tail
    [1760, 2093, 2637].forEach((freq, i) => {
      const st = t + 0.42 + i * 0.055;
      const sp = this.ctx.createOscillator();
      const sGain = this.ctx.createGain();
      sp.type = 'sine';
      sp.frequency.setValueAtTime(freq, st);
      sGain.gain.setValueAtTime(0.04, st);
      sGain.gain.exponentialRampToValueAtTime(0.001, st + 0.3);
      sp.connect(sGain).connect(this.ctx.destination);
      sp.start(st);
      sp.stop(st + 0.32);
    });
  }

  playLose() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const notes = [440, 392, 349.23, 293.66];
    notes.forEach((freq, i) => {
      const start = t + i * 0.12;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.09, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.36);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.38);
    });
  }

  playBombCreate() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    // Layer 1: sweeping upward arpeggio chime
    [523.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((freq, i) => {
      const start = t + i * 0.028;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.088, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.24);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.26);
    });

    // Layer 2: shimmering flash swell
    const sw = this.ctx.createOscillator();
    const sGain = this.ctx.createGain();
    sw.type = 'sine';
    sw.frequency.setValueAtTime(420, t);
    sw.frequency.exponentialRampToValueAtTime(1680, t + 0.16);
    sGain.gain.setValueAtTime(0.001, t);
    sGain.gain.linearRampToValueAtTime(0.075, t + 0.09);
    sGain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    sw.connect(sGain).connect(this.ctx.destination);
    sw.start(t);
    sw.stop(t + 0.24);
  }

  playLineBlast() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;

    // Layer 1: bright sweeping laser beam
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1040, t);
    osc.frequency.exponentialRampToValueAtTime(165, t + 0.26);
    filter.type = 'bandpass';
    filter.Q.value = 2.0;
    filter.frequency.setValueAtTime(2200, t);
    filter.frequency.exponentialRampToValueAtTime(480, t + 0.26);
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    osc.connect(filter).connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.3);

    // Layer 2: crisp high transient shimmer
    const hi = this.ctx.createOscillator();
    const hGain = this.ctx.createGain();
    hi.type = 'triangle';
    hi.frequency.setValueAtTime(1620, t);
    hi.frequency.exponentialRampToValueAtTime(520, t + 0.22);
    hGain.gain.setValueAtTime(0.088, t);
    hGain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    hi.connect(hGain).connect(this.ctx.destination);
    hi.start(t);
    hi.stop(t + 0.25);

    // Layer 3: filtered air sweep whoosh
    const nb = this._getNoiseBuffer();
    if (nb) {
      const src = this.ctx.createBufferSource();
      src.buffer = nb;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(3200, t);
      bp.frequency.exponentialRampToValueAtTime(700, t + 0.22);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.09, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.23);
      src.connect(bp).connect(nGain).connect(this.ctx.destination);
      src.start(t, 0, 0.24);
    }
  }

  playAreaCharge() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(520, t + 0.125);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.11, t + 0.11);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  playAreaBoom(heavy = false) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;

    // Layer 1: punchy sub-bass drop
    const sub = this.ctx.createOscillator();
    const sGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(heavy ? 195 : 165, t);
    sub.frequency.exponentialRampToValueAtTime(32, t + (heavy ? 0.44 : 0.3));
    sGain.gain.setValueAtTime(heavy ? 0.28 : 0.21, t);
    sGain.gain.exponentialRampToValueAtTime(0.001, t + (heavy ? 0.46 : 0.32));
    sub.connect(sGain).connect(this.ctx.destination);
    sub.start(t);
    sub.stop(t + (heavy ? 0.48 : 0.34));

    // Layer 2: filtered crunch debris noise
    const dur = heavy ? 0.38 : 0.25;
    const nb = this._getNoiseBuffer();
    if (nb) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = nb;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(heavy ? 2100 : 1550, t);
      filter.frequency.exponentialRampToValueAtTime(190, t + dur);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(heavy ? 0.18 : 0.135, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      noise.connect(filter).connect(nGain).connect(this.ctx.destination);
      noise.start(t, 0, dur);
    }

    // Layer 3: metallic ring tail for crystal bomb character
    const ring = this.ctx.createOscillator();
    const rGain = this.ctx.createGain();
    ring.type = 'sine';
    ring.frequency.setValueAtTime(heavy ? 660 : 520, t);
    ring.frequency.exponentialRampToValueAtTime(heavy ? 310 : 280, t + 0.26);
    rGain.gain.setValueAtTime(heavy ? 0.065 : 0.045, t);
    rGain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    ring.connect(rGain).connect(this.ctx.destination);
    ring.start(t);
    ring.stop(t + 0.3);
  }

  playColorZap() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;

    // Layer 1: electric shimmering arpeggio
    [659.25, 880, 1174.66, 1567.98, 1760, 2093].forEach((freq, i) => {
      const start = t + i * 0.032;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i % 2 === 0 ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, start);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.22, start + 0.11);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 3400;
      gain.gain.setValueAtTime(i % 2 === 0 ? 0.085 : 0.042, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.19);
      osc.connect(filter).connect(gain).connect(this.ctx.destination);
      osc.start(start);
      osc.stop(start + 0.21);
    });

    // Layer 2: crisp high-pass electric crackle
    const nb = this._getNoiseBuffer();
    if (nb) {
      const src = this.ctx.createBufferSource();
      src.buffer = nb;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(3800, t);
      const cGain = this.ctx.createGain();
      cGain.gain.setValueAtTime(0.08, t);
      cGain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      src.connect(hp).connect(cGain).connect(this.ctx.destination);
      src.start(t, Math.random() * 0.1, 0.18);
    }
  }

  playColorPop(step = 0) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const idx = Math.min(CHIME_SCALE_HZ.length - 1, step % CHIME_SCALE_HZ.length);
    const freq = CHIME_SCALE_HZ[idx] * (step >= 10 ? 1.25 : 1);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 0.72, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.35, t + 0.055);
    gain.gain.setValueAtTime(0.072, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.1);
  }

  playVaultWipe() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    this.playAreaBoom(true);
    this.playColorZap();

    // Sweeping rainbow harmonic glissando
    [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0].forEach((freq, i) => {
      const st = t + 0.08 + i * 0.042;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, st);
      gain.gain.setValueAtTime(0.001, st);
      gain.gain.linearRampToValueAtTime(0.08, st + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, st + 0.55);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(st);
      osc.stop(st + 0.58);
    });
  }

  playHammerSmash() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(300, t);
    osc.frequency.exponentialRampToValueAtTime(64, t + 0.13);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  playChestOpen() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;

    // Warm lid pop
    const pop = this.ctx.createOscillator();
    const popGain = this.ctx.createGain();
    pop.type = 'triangle';
    pop.frequency.setValueAtTime(220, t);
    pop.frequency.exponentialRampToValueAtTime(520, t + 0.09);
    popGain.gain.setValueAtTime(0.2, t);
    popGain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    pop.connect(popGain).connect(this.ctx.destination);
    pop.start(t);
    pop.stop(t + 0.16);

    // Sparkling treasure chord fanfare
    [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((freq, i) => {
      const st = t + 0.06 + i * 0.055;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i >= 3 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, st);
      gain.gain.setValueAtTime(0.001, st);
      gain.gain.linearRampToValueAtTime(0.11, st + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, st + 0.48);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(st);
      osc.stop(st + 0.52);
    });
  }

  playChestCrack(opened = false) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;

    // Layer 1: hollow wooden thunk / splinter pop
    const wood = this.ctx.createOscillator();
    const wGain = this.ctx.createGain();
    wood.type = 'triangle';
    wood.frequency.setValueAtTime(opened ? 260 : 195, t);
    wood.frequency.exponentialRampToValueAtTime(opened ? 74 : 88, t + (opened ? 0.16 : 0.095));
    wGain.gain.setValueAtTime(opened ? 0.24 : 0.16, t);
    wGain.gain.exponentialRampToValueAtTime(0.001, t + (opened ? 0.19 : 0.11));
    wood.connect(wGain).connect(this.ctx.destination);
    wood.start(t);
    wood.stop(t + 0.21);

    // Layer 2: crisp splinter crackle noise
    const nb = this._getNoiseBuffer();
    if (nb) {
      const src = this.ctx.createBufferSource();
      src.buffer = nb;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 1.8;
      bp.frequency.setValueAtTime(opened ? 2200 : 1650, t);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(opened ? 0.15 : 0.1, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + (opened ? 0.18 : 0.09));
      src.connect(bp).connect(nGain).connect(this.ctx.destination);
      src.start(t, Math.random() * 0.15, opened ? 0.2 : 0.1);
    }

    // Layer 3: sparkling gold burst when chest breaks open
    if (opened) {
      [783.99, 1046.5, 1318.51, 1567.98].forEach((freq, i) => {
        const st = t + 0.03 + i * 0.04;
        const chime = this.ctx.createOscillator();
        const cGain = this.ctx.createGain();
        chime.type = 'sine';
        chime.frequency.setValueAtTime(freq, st);
        cGain.gain.setValueAtTime(0.001, st);
        cGain.gain.linearRampToValueAtTime(0.09, st + 0.015);
        cGain.gain.exponentialRampToValueAtTime(0.001, st + 0.28);
        chime.connect(cGain).connect(this.ctx.destination);
        chime.start(st);
        chime.stop(st + 0.3);
      });
    }
  }

  playIceShatter(heavy = false) {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;

    // Layer 1: bright crystalline tinkle shards
    const pitches = heavy ? [1860, 2349, 2793, 3322] : [2093, 2637, 3136];
    pitches.forEach((freq, i) => {
      const st = t + i * 0.016;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, st);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.08, st + 0.09);
      gain.gain.setValueAtTime(heavy ? 0.068 : 0.052, st);
      gain.gain.exponentialRampToValueAtTime(0.001, st + 0.14);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(st);
      osc.stop(st + 0.15);
    });

    // Layer 2: sharp frosty noise snap
    const nb = this._getNoiseBuffer();
    if (nb) {
      const src = this.ctx.createBufferSource();
      src.buffer = nb;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(4200, t);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(heavy ? 0.1 : 0.072, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
      src.connect(hp).connect(nGain).connect(this.ctx.destination);
      src.start(t, Math.random() * 0.2, 0.095);
    }
  }

  playCrownCollect() {
    if (!this._ready()) return;
    const t = this.ctx.currentTime;
    [659.25, 880, 1046.5, 1318.51, 1760].forEach((freq, i) => {
      const st = t + i * 0.048;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i === 4 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, st);
      gain.gain.setValueAtTime(0.001, st);
      gain.gain.linearRampToValueAtTime(0.11, st + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, st + 0.38);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(st);
      osc.stop(st + 0.4);
    });
  }
}

export const soundManager = new SoundManager();
