// ===== Paisatge sonor procedimental (Web Audio API, sense fitxers) =====
const Sfx = {
  ctx: null, master: null, noise: null, muted: false, loops: null, amb: null,
  nextBird: 0, nextDrum: 0, drumStep: 0, nextCheer: 0,

  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { this.ctx = new AC(); } catch (e) { return; }
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    const comp = this.ctx.createDynamicsCompressor();
    this.master.connect(comp); comp.connect(this.ctx.destination);
    const len = this.ctx.sampleRate * 2;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.startLoops();
    this.startAmbience();
  },

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.05);
  },

  noiseSrc(loop) {
    const s = this.ctx.createBufferSource();
    s.buffer = this.noise; s.loop = !!loop;
    s.playbackRate.value = 0.85 + Math.random() * 0.3;
    return s;
  },

  // Bucle de soroll filtrat amb guany controlable
  loop(type, freq, q, dest) {
    const src = this.noiseSrc(true);
    const f = this.ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = this.ctx.createGain(); g.gain.value = 0;
    src.connect(f); f.connect(g); g.connect(dest || this.master);
    src.start();
    return { src, f, g };
  },

  startLoops() {
    const fan = this.ctx.createOscillator(), fanG = this.ctx.createGain();
    fan.type = 'sawtooth'; fan.frequency.value = 55; fanG.gain.value = 0;
    const fanF = this.ctx.createBiquadFilter(); fanF.type = 'lowpass'; fanF.frequency.value = 400;
    fan.connect(fanF); fanF.connect(fanG); fanG.connect(this.master); fan.start();
    this.loops = {
      asphalt: this.loop('lowpass', 250, 0.7),
      gravel: this.loop('bandpass', 2200, 1.2),
      cobbles: this.loop('lowpass', 300, 0.8),  // remor suau, no espetec
      wind: this.loop('bandpass', 1000, 4),
      drift: this.loop('bandpass', 2600, 8),
      hiss: this.loop('highpass', 3500, 0.6),
      fan: { g: fanG, f: fanF, osc: fan }
    };
  },

  startAmbience() {
    const mk = () => { const g = this.ctx.createGain(); g.gain.value = 0; g.connect(this.master); return g; };
    this.amb = { costa: mk(), bosc: mk(), festa: mk() };
    // Onades: soroll greu modulat per un LFO lent
    const waves = this.loop('lowpass', 520, 0.6, this.amb.costa);
    waves.g.gain.value = 0.22;
    const lfo = this.ctx.createOscillator(), lfoG = this.ctx.createGain();
    lfo.frequency.value = 0.13; lfoG.gain.value = 0.18;
    lfo.connect(lfoG); lfoG.connect(waves.g.gain); lfo.start();
    const breeze = this.loop('highpass', 1800, 0.4, this.amb.costa); breeze.g.gain.value = 0.03;
    // Vent entre fulles
    const leaves = this.loop('bandpass', 900, 0.8, this.amb.bosc); leaves.g.gain.value = 0.08;
    const lfo2 = this.ctx.createOscillator(), lfo2G = this.ctx.createGain();
    lfo2.frequency.value = 0.21; lfo2G.gain.value = 0.06; lfo2.connect(lfo2G); lfo2G.connect(leaves.g.gain); lfo2.start();
    // Festa: remor de gent
    const murmur = this.loop('bandpass', 450, 1.5, this.amb.festa); murmur.g.gain.value = 0.07;
  },

  // levels: {costa, bosc, festa} 0..1
  setAmbience(levels) {
    if (!this.amb) return;
    const t = this.ctx.currentTime;
    for (const k in this.amb) this.amb[k].gain.setTargetAtTime((levels[k] || 0) * 0.9, t, 0.6);
    this.ambLevels = levels;
  },

  // Esdeveniments ambientals programats (ocells, percussió, ànims)
  tickAmbience(time) {
    if (!this.ctx || !this.ambLevels || this.muted) return;
    const L = this.ambLevels;
    if (L.bosc > 0.2 && time > this.nextBird) {
      this.nextBird = time + 1.2 + Math.random() * 3;
      const base = 2200 + Math.random() * 1800, n = 2 + (Math.random() * 4 | 0);
      for (let i = 0; i < n; i++) this.tone(base + Math.random() * 400, 0.07, 'sine', 0.05 * L.bosc, base * 1.3, i * 0.09, this.amb.bosc ? null : null);
    }
    if (L.festa > 0.2 && time > this.nextDrum) {
      // Percussió llunyana (tabal i bombo)
      this.nextDrum = time + 0.28;
      const st = this.drumStep++ % 8;
      const v = 0.09 * L.festa;
      if (st === 0 || st === 3 || st === 6) this.tone(75, 0.25, 'sine', v * 1.6, 45);
      if (st === 2 || st === 6) this.burst(0.09, 'bandpass', 1400, v);
      if (st % 2 === 1) this.burst(0.04, 'highpass', 5000, v * 0.5);
    }
    if (L.festa > 0.2 && time > this.nextCheer) {
      this.nextCheer = time + 4 + Math.random() * 6;
      this.cheer(0.12 * L.festa);
    }
  },

  // state: {speed, surface, drifting, air, hiss, fan}
  update(s) {
    if (!this.loops) return;
    const t = this.ctx.currentTime, L = this.loops;
    const set = (g, v, tc) => g.gain.setTargetAtTime(v, t, tc || 0.05);
    const sp = clamp(s.speed / 32, 0, 1), onGround = !s.air;
    set(L.asphalt.g, onGround && s.surface === 'asphalt' ? sp * 0.32 : 0);
    L.asphalt.f.frequency.setTargetAtTime(160 + s.speed * 12, t, 0.1);
    set(L.gravel.g, onGround && s.surface === 'dirt' ? sp * (0.06 + Math.random() * 0.08) : 0, 0.02);
    // llambordes: remor greu i suau amb un batec regular segons la velocitat
    set(L.cobbles.g, onGround && s.surface === 'cobbles' ? sp * (0.07 + 0.03 * Math.sin(t * (6 + s.speed * 0.6))) : 0, 0.08);
    set(L.wind.g, clamp((s.speed - 8) / 30, 0, 1) * (s.air ? 0.3 : 0.14));
    L.wind.f.frequency.setTargetAtTime(500 + s.speed * 45, t, 0.1);
    set(L.drift.g, s.drifting && onGround ? 0.13 + sp * 0.1 : 0, 0.04);
    L.drift.f.frequency.setTargetAtTime(s.surface === 'dirt' ? 1500 : 2700 + Math.sin(t * 30) * 200, t, 0.05);
    set(L.hiss.g, s.hiss ? 0.28 : 0);
    set(L.fan.g, s.fan ? 0.12 : (s.fanIdle ? 0.03 : 0));
    L.fan.osc.frequency.setTargetAtTime(s.fan ? 90 : 55, t, 0.2);
  },

  silenceRun() {
    if (!this.loops) return;
    const t = this.ctx.currentTime;
    for (const k in this.loops) this.loops[k].g.gain.setTargetAtTime(0, t, 0.08);
  },

  tone(freq, dur, type, vol, slideTo, delay) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + (delay || 0);
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.3, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.05);
  },

  burst(dur, type, freq, vol, delay) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + (delay || 0);
    const s = this.noiseSrc(false), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    f.type = type; f.frequency.value = freq; f.Q.value = 1;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t); s.stop(t + dur + 0.05);
  },

  hit(metal, strength) {
    const v = clamp(strength, 0.2, 1);
    if (metal) {
      this.tone(300 + Math.random() * 80, 0.4, 'triangle', 0.25 * v);
      this.tone(820 + Math.random() * 150, 0.3, 'sine', 0.12 * v);
      this.burst(0.08, 'highpass', 2500, 0.3 * v);
    } else {
      this.tone(130 + Math.random() * 40, 0.14, 'square', 0.14 * v, 60);
      this.burst(0.14, 'lowpass', 900, 0.6 * v);
    }
  },
  scrape() { this.burst(0.25, 'bandpass', 3000, 0.2); },
  thud() { this.tone(90, 0.2, 'sine', 0.35, 50); this.burst(0.1, 'lowpass', 400, 0.4); },
  splash() { this.burst(0.4, 'lowpass', 500, 0.45); },
  bolt() { this.tone(1175, 0.07, 'square', 0.09); this.tone(1568, 0.14, 'square', 0.09, null, 0.06); },
  repair() { [523, 784, 1047].forEach((f, i) => this.tone(f, 0.12, 'triangle', 0.15, null, i * 0.06)); this.burst(0.08, 'highpass', 4000, 0.15); },
  whoosh() { this.burst(0.35, 'bandpass', 1300, 0.3); },
  jump() { this.tone(260, 0.25, 'sine', 0.2, 520); },
  honk() {
    this.tone(330, 0.3, 'square', 0.2, 300); this.tone(440, 0.3, 'sawtooth', 0.1, 400);
    this.tone(330, 0.45, 'square', 0.2, 260, 0.34); this.tone(440, 0.45, 'sawtooth', 0.1, 350, 0.34);
  },
  bellRing() {
    [0, 0.7].forEach((d) => { this.tone(523, 1.6, 'sine', 0.22, null, d); this.tone(1046 * 1.19, 1.2, 'sine', 0.08, null, d); this.tone(1568, 0.8, 'triangle', 0.05, null, d); });
  },
  turbo() { this.burst(0.3, 'highpass', 2000, 0.4); this.tone(200, 0.5, 'sawtooth', 0.08, 600); },
  click() { this.tone(660, 0.05, 'square', 0.08); },
  buy() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.15, 'square', 0.1, null, i * 0.07)); },
  error() { this.tone(160, 0.18, 'sawtooth', 0.15, 120); },
  medal() { [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.15, null, i * 0.1)); },
  fanfare() { [523, 659, 784, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.22, 'square', 0.1, null, i * 0.12)); this.cheer(0.25); },
  crash() { this.hit(true, 1); this.hit(false, 1); this.burst(0.8, 'lowpass', 600, 0.5, 0.05); for (let i = 0; i < 6; i++) this.tone(400 + Math.random() * 800, 0.15, 'triangle', 0.08, null, 0.1 + i * 0.07); },
  countdown(last) { this.tone(last ? 880 : 520, last ? 0.4 : 0.15, 'square', 0.12); },
  cheer(vol) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const s = this.noiseSrc(false), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    f.type = 'bandpass'; f.frequency.value = 700; f.Q.value = 1.5;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + 1.7);
    for (let i = 0; i < 25; i++) this.burst(0.03, 'bandpass', 1500 + Math.random() * 1500, vol * 0.6, Math.random() * 1.2);
  }
};
