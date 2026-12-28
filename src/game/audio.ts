export class VoxelAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private xpPitchStep = 0;
  private lastXpTime = 0;

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private ready(): AudioContext | null {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  playSwordSwing() {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.11);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.1);
    filter.Q.value = 1.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    noise.connect(filter).connect(gain).connect(ctx.destination);
    noise.start(now);
  }

  playGolemSmash() {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Deep resonant iron thump
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.18);

    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.24, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(oscGain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);

    // Heavy air displacement whoosh
    const bufferSize = Math.floor(ctx.sampleRate * 0.14);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(160, now + 0.13);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.18, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    noise.connect(filter).connect(nGain).connect(ctx.destination);
    noise.start(now);
  }

  playHit(crit = false) {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = crit ? 'triangle' : 'square';
    osc.frequency.setValueAtTime(crit ? 280 : 170, now);
    osc.frequency.exponentialRampToValueAtTime(60, now + 0.09);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(crit ? 0.2 : 0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);

    if (crit) {
      const ding = ctx.createOscillator();
      ding.type = 'sine';
      ding.frequency.setValueAtTime(880, now);
      ding.frequency.exponentialRampToValueAtTime(1320, now + 0.08);
      const dg = ctx.createGain();
      dg.gain.setValueAtTime(0.14, now);
      dg.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
      ding.connect(dg).connect(ctx.destination);
      ding.start(now);
      ding.stop(now + 0.13);
    }
  }

  playBowShoot() {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.13);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  playZombieDefeat() {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.22);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 460;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);

    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  playZombieGroan(deep = false) {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const base = deep ? 68 : 108 + Math.random() * 28;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.linearRampToValueAtTime(base * 0.78, now + 0.34);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(deep ? 240 : 380, now);
    filter.Q.value = 3.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(deep ? 0.1 : 0.055, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.37);
  }

  playPlayerHurt() {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(195, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.14);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.22, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playBlockPlace() {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.06);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.07);
  }

  playBlockBreak() {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.12);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.5);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 950;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
  }

  playTntFuse() {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.35);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * 0.6;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 3200;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.35);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
  }

  playExplosion() {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Sub punch
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.55);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.35, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
    osc.connect(og).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.56);

    // Filtered boom noise
    const bufferSize = Math.floor(ctx.sampleRate * 0.55);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.4);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(120, now + 0.5);
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.3, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    src.connect(filter).connect(ng).connect(ctx.destination);
    src.start(now);
  }

  playXpPickup() {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (now - this.lastXpTime > 0.7) {
      this.xpPitchStep = 0;
    } else {
      this.xpPitchStep = Math.min(7, this.xpPitchStep + 1);
    }
    this.lastXpTime = now;
    const scale = [587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.5, 1567.98];
    const freq = scale[this.xpPitchStep];

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 1.18, now + 0.08);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playLevelUp() {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      const t = now + idx * 0.08;
      osc.frequency.setValueAtTime(n, t);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  }

  playEatApple() {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    [0, 0.09, 0.18].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520 + i * 160, now + offset);
      osc.frequency.exponentialRampToValueAtTime(760 + i * 180, now + offset + 0.07);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.09);
      osc.connect(g).connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.09);
    });
  }

  playDash() {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.09);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playWaveStart(isBoss: boolean) {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = isBoss ? [146.8, 138.6, 130.8, 98] : [329.6, 392, 493.9];
    notes.forEach((n, idx) => {
      const osc = ctx.createOscillator();
      osc.type = isBoss ? 'sawtooth' : 'triangle';
      const t = now + idx * 0.11;
      osc.frequency.setValueAtTime(n, t);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = isBoss ? 480 : 1200;
      const g = ctx.createGain();
      g.gain.setValueAtTime(isBoss ? 0.13 : 0.1, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(filter).connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  playEndermanTeleport() {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.22);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);

    const shimmer = ctx.createOscillator();
    shimmer.type = 'triangle';
    shimmer.frequency.setValueAtTime(1180, now + 0.02);
    shimmer.frequency.exponentialRampToValueAtTime(520, now + 0.19);

    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.08, now + 0.02);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    shimmer.connect(sg).connect(ctx.destination);
    shimmer.start(now + 0.02);
    shimmer.stop(now + 0.21);
  }

  playEndermanRoar() {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(132, now);
    osc.frequency.linearRampToValueAtTime(290, now + 0.12);
    osc.frequency.exponentialRampToValueAtTime(54, now + 0.55);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, now);
    filter.frequency.exponentialRampToValueAtTime(210, now + 0.52);
    filter.Q.value = 2.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.2, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

    osc.connect(filter).connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.6);
  }

  playBlasterFire() {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.16);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.2, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playPlayerBlaster() {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(860, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.14);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.14);
    filter.Q.value = 1.6;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc.connect(filter).connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  playCoreBeamStart() {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Harmonic diamond power surge
    const sub = ctx.createOscillator();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(110, now);
    sub.frequency.exponentialRampToValueAtTime(220, now + 0.25);
    sub.frequency.exponentialRampToValueAtTime(140, now + 0.65);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(600, now);
    filter.frequency.exponentialRampToValueAtTime(2600, now + 0.2);
    filter.frequency.exponentialRampToValueAtTime(950, now + 0.65);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
    sub.connect(filter).connect(g).connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.7);

    // Crystalline chime chord
    [783.99, 1046.5, 1567.98].forEach((freq, idx) => {
      const chime = ctx.createOscillator();
      chime.type = 'triangle';
      const t = now + idx * 0.04;
      chime.frequency.setValueAtTime(freq, t);
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(0.09, t);
      cg.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      chime.connect(cg).connect(ctx.destination);
      chime.start(t);
      chime.stop(t + 0.38);
    });
  }

  playCoreBeamTick() {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(360 + Math.random() * 80, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.09);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.065, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playFlightStart() {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.28);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(700, now);
    filter.frequency.exponentialRampToValueAtTime(2200, now + 0.25);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.01, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);

    osc.connect(filter).connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.35);
  }

  playSummonAlly() {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = [392.0, 523.25, 659.25];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.04, t + 0.16);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.23);
    });
  }

  playTankCannon() {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Heavy low-end tank cannon thump
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.34);
    const og = ctx.createGain();
    og.gain.setValueAtTime(0.32, now);
    og.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(og).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.37);

    // Breech blast noise burst
    const bufferSize = Math.floor(ctx.sampleRate * 0.28);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.5);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1200, now);
    filter.frequency.exponentialRampToValueAtTime(180, now + 0.26);

    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.24, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    noise.connect(filter).connect(ng).connect(ctx.destination);
    noise.start(now);
  }

  private lastOioioiAt = 0;

  // Synthesizes the iconic Minecraft "Oi-oi-oi-oi-oi" meme chant with dual-formant vowel sweeps (O -> I)
  playOioioiChant(force = false) {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (!force && now - this.lastOioioiAt < 1.05) return;
    this.lastOioioiAt = now;

    // 5-beat cadence: "Oi! Oi! Oi-oi-oiii!"
    const syllables = [
      { offset: 0.0, dur: 0.13, f0: 158, fEnd: 134, vol: 0.22 },
      { offset: 0.15, dur: 0.13, f0: 168, fEnd: 140, vol: 0.22 },
      { offset: 0.31, dur: 0.11, f0: 178, fEnd: 148, vol: 0.21 },
      { offset: 0.43, dur: 0.11, f0: 164, fEnd: 132, vol: 0.21 },
      { offset: 0.55, dur: 0.27, f0: 152, fEnd: 112, vol: 0.25 },
    ];

    for (const s of syllables) {
      const t = now + s.offset;
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(s.f0, t);
      osc.frequency.exponentialRampToValueAtTime(s.fEnd, t + s.dur);

      // Subharmonic layer for creepy deep resonance
      const sub = ctx.createOscillator();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(s.f0 * 0.5, t);
      sub.frequency.exponentialRampToValueAtTime(s.fEnd * 0.5, t + s.dur);

      // Vowel formant 1: "O" (~520 Hz) -> "I" (~310 Hz)
      const f1 = ctx.createBiquadFilter();
      f1.type = 'bandpass';
      f1.frequency.setValueAtTime(520, t);
      f1.frequency.exponentialRampToValueAtTime(300, t + s.dur * 0.75);
      f1.Q.value = 4.2;

      // Vowel formant 2: "O" (~880 Hz) -> "I" (~2150 Hz)
      const f2 = ctx.createBiquadFilter();
      f2.type = 'bandpass';
      f2.frequency.setValueAtTime(880, t);
      f2.frequency.exponentialRampToValueAtTime(2150, t + s.dur * 0.78);
      f2.Q.value = 4.8;

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.001, t);
      env.gain.linearRampToValueAtTime(s.vol, t + 0.022);
      env.gain.setValueAtTime(s.vol * 0.85, t + s.dur * 0.58);
      env.gain.exponentialRampToValueAtTime(0.001, t + s.dur);

      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.001, t);
      subGain.gain.linearRampToValueAtTime(s.vol * 0.45, t + 0.02);
      subGain.gain.exponentialRampToValueAtTime(0.001, t + s.dur);

      osc.connect(f1);
      osc.connect(f2);
      f1.connect(env);
      f2.connect(env);
      env.connect(ctx.destination);

      sub.connect(subGain).connect(ctx.destination);

      osc.start(t);
      osc.stop(t + s.dur + 0.02);
      sub.start(t);
      sub.stop(t + s.dur + 0.02);
    }
  }

  playOioioiBurn() {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;

    const bufferSize = Math.floor(ctx.sampleRate * 0.24);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.3);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(260, now + 0.22);
    filter.Q.value = 1.5;

    const ng = ctx.createGain();
    ng.gain.setValueAtTime(0.2, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
    noise.connect(filter).connect(ng).connect(ctx.destination);
    noise.start(now);

    this.playOioioiChant(false);
  }

  playOioioiConvert() {
    const ctx = this.ready();
    if (!ctx) return;
    const now = ctx.currentTime;

    const sweep = ctx.createOscillator();
    sweep.type = 'sawtooth';
    sweep.frequency.setValueAtTime(140, now);
    sweep.frequency.exponentialRampToValueAtTime(420, now + 0.16);
    sweep.frequency.exponentialRampToValueAtTime(95, now + 0.34);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1600, now);
    lp.frequency.exponentialRampToValueAtTime(340, now + 0.34);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.36);

    sweep.connect(lp).connect(g).connect(ctx.destination);
    sweep.start(now);
    sweep.stop(now + 0.37);

    this.playOioioiChant(false);
  }

  dispose() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
