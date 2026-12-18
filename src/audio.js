// Retro Web Audio API chiptune & SFX engine (zero external assets)
export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bgmPlaying = false;
  }

  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      this.stopBgm();
    }
    return this.muted;
  }

  _tone(freq, duration, type = 'square', gainPeak = 0.12, delay = 0, slideTo = null) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playDrop() {
    this._tone(420, 0.07, 'square', 0.08, 0, 210);
  }

  playLand() {
    this._tone(130, 0.09, 'triangle', 0.18, 0, 68);
    this._tone(90, 0.06, 'square', 0.07, 0.01, 55);
  }

  playPerfect(combo = 1) {
    // Pentatonic ascending chime scaled gently with combo
    const scale = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1318.51];
    const idx = Math.min(combo - 1, scale.length - 1);
    const root = scale[Math.max(0, idx)];
    this._tone(root, 0.12, 'square', 0.1, 0);
    this._tone(root * 1.25, 0.16, 'triangle', 0.12, 0.05);
  }

  playSlice() {
    this._tone(320, 0.08, 'sawtooth', 0.07, 0, 140);
  }

  playSplash() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const bufferSize = Math.floor(ctx.sampleRate * 0.22);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(650, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 0.2);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.22);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start();
  }

  playMilestone() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this._tone(n, 0.14, 'square', 0.09, i * 0.07);
    });
  }

  playMenuMove() {
    this._tone(440, 0.04, 'square', 0.06);
  }

  playMenuSelect() {
    this._tone(523.25, 0.07, 'square', 0.08, 0);
    this._tone(783.99, 0.11, 'square', 0.08, 0.06);
  }

  startBgm() {
    if (this.muted || this.bgmPlaying) return;
    this.ensureContext();
    this.bgmPlaying = true;
    // Chill 8-bit harbor melody (C major pentatonic)
    const melody = [
      261.63, 0, 329.63, 392.0, 329.63, 0, 293.66, 0,
      261.63, 0, 392.0, 440.0, 392.0, 0, 329.63, 0,
    ];
    const bass = [
      130.81, 0, 130.81, 0, 146.83, 0, 146.83, 0,
      164.81, 0, 164.81, 0, 130.81, 0, 196.0, 0,
    ];
    this.bgmTimer = setInterval(() => {
      if (this.muted || !this.bgmPlaying) return;
      const step = this.bgmStep % melody.length;
      if (melody[step] > 0) {
        this._tone(melody[step], 0.18, 'triangle', 0.035);
      }
      if (bass[step] > 0) {
        this._tone(bass[step], 0.22, 'sine', 0.045);
      }
      this.bgmStep++;
    }, 240);
  }

  stopBgm() {
    this.bgmPlaying = false;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}
