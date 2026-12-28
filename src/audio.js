// Sonidos sintetizados: no hace falta ningún archivo de audio.
let ctx, master, noise;
export const audio = {
  on: true,
  engines: [],
  start() {
    if (ctx) { ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = this.on ? 0.5 : 0;
    master.connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    for (let i = 0; i < 2; i++) {
      const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = 45; f.frequency.value = 220; g.gain.value = 0;
      o.connect(f).connect(g).connect(master); o.start();
      this.engines.push({ o, f, g });
    }
  },
  toggle() { this.on = !this.on; if (master) master.gain.value = this.on ? 0.5 : 0; return this.on; },
  engine(i, active, rev) {
    const e = this.engines[i];
    if (!e) return;
    const t = ctx.currentTime;
    e.g.gain.setTargetAtTime(active ? 0.07 + rev * 0.07 : 0, t, 0.1);
    e.o.frequency.setTargetAtTime(42 + rev * 55, t, 0.12);
    e.f.frequency.setTargetAtTime(180 + rev * 420, t, 0.12);
  },
  tone(freq, dur = 0.15, type = 'square', vol = 0.15, delay = 0, to = freq) {
    if (!ctx) return;
    const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(master); o.start(t); o.stop(t + dur);
  },
  hiss(dur, freq, vol) {
    if (!ctx) return;
    const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + dur);
  },
  horn() { this.tone(330, 0.45, 'square', 0.1); this.tone(415, 0.45, 'square', 0.1); },
  dig() { this.hiss(0.35, 700, 0.5); },
  pour() { this.hiss(0.18, 1100, 0.12); },
  thud(v, mass = 500) { const a = Math.min(1, v / 14); this.hiss(0.25 + a * 0.3, 240 + a * 500, 0.3 + a * 0.6); const big = mass > 1200; this.tone(big ? 78 : 130, big ? 0.45 : 0.2, 'sine', (big ? 0.55 : 0.25) * a + 0.05, 0, big ? 28 : 45); if (big && v > 5) this.tone(410, 0.12, 'sawtooth', 0.09 * a, 0, 90); },
  hit(tipo, v, m) { // cada material suena distinto y el volumen depende de la masa que choca
    const a = Math.min(1, v / 14);
    if (tipo === 'cono' || tipo === 'pino') { this.tone(tipo === 'pino' ? 720 : 420, 0.07, 'triangle', 0.16 * a + 0.05, 0, 240); return this.hiss(0.07, 1800, 0.12 * a); }
    if (tipo === 'playa') return this.tone(170, 0.18, 'sine', 0.25 * a, 0, 90);
    if (tipo === 'barril' || tipo === 'bano' || tipo === 'cartel') { this.tone(tipo === 'barril' ? 230 : 160, 0.22, 'triangle', 0.3 * a + 0.05, 0, 110); return this.hiss(0.12, 900, 0.25 * a); }
    if (tipo === 'arbol') { this.tone(150, 0.16, 'square', 0.16 * a, 0, 60); this.hiss(0.6, 2600, 0.22 * a); }
    if (tipo === 'tubo' || tipo === 'auto') this.tone(tipo === 'auto' ? 520 : 300, 0.16, 'sawtooth', 0.09 * a, 0, 120);
    this.thud(v * Math.min(1, 0.35 + m / 1700), m);
  },
  creak() { this.tone(190, 1.6, 'sawtooth', 0.12, 0, 55); this.tone(260, 1.1, 'sawtooth', 0.08, 0.3, 80); },
  clank() { this.tone(900, 0.09, 'triangle', 0.25); this.tone(1400, 0.12, 'triangle', 0.15, 0.04); },
  beep() { this.tone(1050, 0.22, 'square', 0.035); },
  jump() { this.tone(180, 0.3, 'square', 0.1, 0, 640); },
  good() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.25, i * 0.09)); },
  party() { [523, 523, 659, 784, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.28, 'triangle', 0.3, i * 0.15)); },
  bad() { this.tone(220, 0.25, 'triangle', 0.25, 0, 140); },
};
