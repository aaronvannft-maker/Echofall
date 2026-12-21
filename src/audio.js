// Audio procédural (WebAudio) : aucun fichier son, tout est synthétisé
export class Audio {
  constructor(settings) { this.settings = settings; this.ctx = null; this.listener = { x: 0, y: 0, z: 0, yaw: 0 }; this.onSpatial = null; this.last = {}; }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination);
    const comp = this.ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4;
    this.sfx = this.ctx.createGain(); this.sfx.connect(comp); comp.connect(this.master);
    this.music = this.ctx.createGain(); this.music.connect(this.master);
    const len = this.ctx.sampleRate * 1.5;
    this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.applyVolumes();
  }
  applyVolumes() {
    if (!this.ctx) return;
    this.master.gain.value = this.settings.master;
    this.sfx.gain.value = this.settings.sfx;
    this.music.gain.value = this.settings.music * 0.5;
  }
  setListener(x, y, z, yaw) { this.listener.x = x; this.listener.y = y; this.listener.z = z; this.listener.yaw = yaw; }
  _out(vol, pos, maxD = 160) {
    const g = this.ctx.createGain();
    let v = vol, pan = 0;
    if (pos) {
      const L = this.listener;
      const dx = pos[0] - L.x, dz = pos[2] - L.z, dy = pos[1] - L.y;
      const d = Math.hypot(dx, dy, dz);
      v *= Math.pow(Math.max(0, 1 - d / maxD), 1.6);
      const ang = Math.atan2(dx, -dz) + L.yaw; // relatif à la vue
      pan = Math.max(-1, Math.min(1, Math.sin(ang) * Math.min(1, d / 4)));
    }
    if (v < 0.003) return null;
    g.gain.value = v;
    if (this.ctx.createStereoPanner) { const p = this.ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(this.sfx); }
    else g.connect(this.sfx);
    return g;
  }
  _noise(out, t0, dur, type, freq, q, attack = 0.002, gain = 1, sweepTo) {
    const s = this.ctx.createBufferSource(); s.buffer = this.noise; s.playbackRate.value = 0.8 + Math.random() * 0.4;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(freq, t0); f.Q.value = q;
    if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
    const e = this.ctx.createGain(); e.gain.setValueAtTime(0, t0); e.gain.linearRampToValueAtTime(gain, t0 + attack); e.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    s.connect(f); f.connect(e); e.connect(out); s.start(t0, Math.random()); s.stop(t0 + dur + 0.05);
  }
  _tone(out, t0, dur, type, f0, f1, gain = 1, attack = 0.003) {
    const o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t0);
    if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t0 + dur);
    const e = this.ctx.createGain(); e.gain.setValueAtTime(0, t0); e.gain.linearRampToValueAtTime(gain, t0 + attack); e.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(e); e.connect(out); o.start(t0); o.stop(t0 + dur + 0.05);
  }
  play(name, pos, vol = 1, extra) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    // anti-spam
    const key = name + (pos ? 'p' : '');
    if (this.last[key] && now - this.last[key] < 0.025) return;
    this.last[key] = now;
    const S = SOUNDS[name]; if (!S) return;
    const out = this._out(vol * (S.vol || 1), pos, S.maxD || 160); if (!out) return;
    S.fn(this, out, now, extra);
    if (pos && this.onSpatial && S.viz) this.onSpatial(pos, S.viz);
  }
  startMusic() {
    if (!this.ctx || this.musicOn) return; this.musicOn = true;
    const t = this.ctx.currentTime;
    const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700; lp.connect(this.music);
    const lfo = this.ctx.createOscillator(); lfo.frequency.value = 0.05; const lg = this.ctx.createGain(); lg.gain.value = 350; lfo.connect(lg); lg.connect(lp.frequency); lfo.start();
    this.pad = [];
    [110, 164.8, 220, 277.2, 329.6].forEach((f, i) => {
      const o = this.ctx.createOscillator(); o.type = i % 2 ? 'triangle' : 'sawtooth'; o.frequency.value = f; o.detune.value = (Math.random() - 0.5) * 14;
      const g = this.ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05 / (1 + i * 0.4), t + 4);
      o.connect(g); g.connect(lp); o.start(); this.pad.push(o);
    });
  }
}

const SH = (a, out, t, p) => {
  a._noise(out, t, p.d, 'lowpass', p.f, 0.7, 0.001, 1.0, p.sw);
  a._noise(out, t, p.d * 0.5, 'bandpass', p.f2, 1.2, 0.001, 0.6);
  a._tone(out, t, p.d * 0.8, 'sine', p.th, 40, 0.9);
};
const SOUNDS = {
  shot_aiguille: { fn: (a, o, t) => SH(a, o, t, { d: 0.18, f: 4000, f2: 2500, th: 220, sw: 900 }), maxD: 140, viz: 'shot' },
  shot_ruche: { fn: (a, o, t) => SH(a, o, t, { d: 0.12, f: 5200, f2: 3200, th: 260, sw: 1200 }), vol: 0.7, maxD: 130, viz: 'shot' },
  shot_strate: { fn: (a, o, t) => SH(a, o, t, { d: 0.22, f: 3000, f2: 1800, th: 160, sw: 600 }), vol: 0.9, maxD: 180, viz: 'shot' },
  shot_bullpup: { fn: (a, o, t) => SH(a, o, t, { d: 0.19, f: 3200, f2: 1900, th: 150, sw: 650 }), vol: 0.88, maxD: 175, viz: 'shot' },
  shot_eventail: { fn: (a, o, t) => SH(a, o, t, { d: 0.45, f: 2200, f2: 900, th: 110, sw: 300 }), vol: 1.2, maxD: 160, viz: 'shot' },
  shot_lancier: { fn: (a, o, t) => { SH(a, o, t, { d: 0.9, f: 2600, f2: 1200, th: 90, sw: 200 }); a._noise(o, t + 0.05, 1.2, 'lowpass', 600, 0.5, 0.05, 0.4); }, vol: 1.3, maxD: 320, viz: 'shot' },
  shot_refracteur: { fn: (a, o, t) => { a._tone(o, t, 0.09, 'sawtooth', 900, 700, 0.25); a._tone(o, t, 0.09, 'square', 1800, 1500, 0.08); }, vol: 0.6, maxD: 90, viz: 'shot' },
  shot_tonnerre: { fn: (a, o, t) => { SH(a, o, t, { d: 0.5, f: 2400, f2: 1100, th: 120, sw: 260 }); a._tone(o, t, 0.25, 'sine', 160, 50, 0.6); }, vol: 1.2, maxD: 200, viz: 'shot' },
  shot_faucheuse: { fn: (a, o, t) => SH(a, o, t, { d: 0.2, f: 2600, f2: 1500, th: 140, sw: 500 }), vol: 0.85, maxD: 190, viz: 'shot' },
  shot_vigie: { fn: (a, o, t) => { SH(a, o, t, { d: 0.6, f: 2900, f2: 1400, th: 100, sw: 260 }); a._noise(o, t + 0.04, 0.7, 'lowpass', 700, 0.5, 0.05, 0.3); }, vol: 1.15, maxD: 260, viz: 'shot' },
  shot_orage: { fn: (a, o, t) => { a._tone(o, t, 0.5, 'sine', 300, 60, 0.9); a._noise(o, t, 0.4, 'bandpass', 800, 2, 0.01, 0.6, 3000); }, vol: 1, maxD: 160, viz: 'shot' },
  punch: { fn: (a, o, t) => { a._noise(o, t, 0.12, 'lowpass', 1200, 0.8, 0.001, 0.9); a._tone(o, t, 0.1, 'sine', 140, 60, 0.8); }, vol: 0.8, maxD: 30 },
  dry: { fn: (a, o, t) => a._tone(o, t, 0.05, 'square', 1800, 1700, 0.2), vol: 0.5 },
  hit: { fn: (a, o, t) => a._tone(o, t, 0.06, 'sine', 1400, 1100, 0.5), vol: 0.6 },
  head: { fn: (a, o, t) => { a._tone(o, t, 0.08, 'sine', 1900, 1700, 0.5); a._tone(o, t + 0.04, 0.12, 'triangle', 2600, 2400, 0.4); }, vol: 0.7 },
  shieldhit: { fn: (a, o, t) => { a._tone(o, t, 0.07, 'triangle', 2400, 1600, 0.4); a._noise(o, t, 0.05, 'highpass', 5000, 1, 0.001, 0.3); }, vol: 0.5 },
  shieldbreak: { fn: (a, o, t) => { a._noise(o, t, 0.4, 'bandpass', 3000, 3, 0.001, 0.8, 600); a._tone(o, t, 0.35, 'triangle', 1500, 300, 0.4); }, vol: 0.8 },
  kill: { fn: (a, o, t) => { [880, 1108, 1318].forEach((f, i) => a._tone(o, t + i * 0.06, 0.35, 'triangle', f, f, 0.35)); }, vol: 0.7 },
  hurt: { fn: (a, o, t) => { a._noise(o, t, 0.2, 'lowpass', 500, 1, 0.002, 1); a._tone(o, t, 0.15, 'sine', 90, 50, 0.7); }, vol: 0.7 },
  step: { fn: (a, o, t) => a._noise(o, t, 0.07, 'lowpass', 700 + Math.random() * 400, 1, 0.003, 0.5), vol: 0.35, maxD: 28, viz: 'step' },
  jump: { fn: (a, o, t) => a._noise(o, t, 0.1, 'lowpass', 500, 1, 0.003, 0.4), vol: 0.4, maxD: 25 },
  land: { fn: (a, o, t) => { a._noise(o, t, 0.16, 'lowpass', 400, 1, 0.002, 0.8); }, vol: 0.5, maxD: 30, viz: 'step' },
  reload: { fn: (a, o, t, x) => { a._noise(o, t, 0.05, 'bandpass', 2500, 4, 0.001, 0.6); a._noise(o, t + (x || 0.5), 0.06, 'bandpass', 1800, 4, 0.001, 0.7); }, vol: 0.6, maxD: 25 },
  pickup: { fn: (a, o, t) => { a._tone(o, t, 0.08, 'sine', 700, 1000, 0.35); a._tone(o, t + 0.06, 0.1, 'sine', 1050, 1400, 0.3); }, vol: 0.6 },
  fusion: { fn: (a, o, t) => { [523, 659, 784, 1046].forEach((f, i) => a._tone(o, t + i * 0.07, 0.4, 'triangle', f, f * 1.01, 0.35)); }, vol: 0.8 },
  ui: { fn: (a, o, t) => a._tone(o, t, 0.05, 'sine', 900, 1100, 0.25), vol: 0.5 },
  tick: { fn: (a, o, t) => { a._noise(o, t, 0.025, 'bandpass', 3200, 5, 0.001, 0.5); a._tone(o, t, 0.03, 'square', 1500, 1300, 0.08); }, vol: 0.45 },
  uiback: { fn: (a, o, t) => a._tone(o, t, 0.06, 'sine', 700, 500, 0.25), vol: 0.5 },
  warn: { fn: (a, o, t) => { for (let i = 0; i < 3; i++) { a._tone(o, t + i * 0.35, 0.3, 'square', 620, 620, 0.12); a._tone(o, t + i * 0.35 + 0.15, 0.15, 'square', 470, 470, 0.12); } }, vol: 0.6 },
  rumble: { fn: (a, o, t) => { a._noise(o, t, 3.5, 'lowpass', 160, 1, 0.4, 1.0, 50); a._tone(o, t, 3, 'sine', 45, 25, 0.6, 0.3); }, vol: 1, maxD: 400 },
  grapple: { fn: (a, o, t) => { a._tone(o, t, 0.06, 'square', 1200, 800, 0.2); a._noise(o, t, 0.5, 'bandpass', 600, 2, 0.01, 0.5, 2400); }, vol: 0.6, maxD: 50 },
  pulse: { fn: (a, o, t) => { a._tone(o, t, 1.2, 'sine', 900, 120, 0.6, 0.01); a._tone(o, t + 0.1, 1.0, 'triangle', 450, 80, 0.3, 0.01); }, vol: 0.8, maxD: 120 },
  boom: { fn: (a, o, t) => { a._noise(o, t, 1.2, 'lowpass', 2500, 0.7, 0.002, 1.2, 80); a._tone(o, t, 0.6, 'sine', 120, 30, 1); }, vol: 1.2, maxD: 220, viz: 'shot' },
  smoke: { fn: (a, o, t) => a._noise(o, t, 1.5, 'highpass', 1500, 0.5, 0.05, 0.4, 400), vol: 0.6, maxD: 60 },
  throw: { fn: (a, o, t) => a._noise(o, t, 0.2, 'bandpass', 900, 2, 0.01, 0.4, 2000), vol: 0.5, maxD: 30 },
  heal: { fn: (a, o, t) => { [660, 880].forEach((f, i) => a._tone(o, t + i * 0.08, 0.3, 'sine', f, f, 0.3)); }, vol: 0.6 },
  healing: { fn: (a, o, t) => a._tone(o, t, 0.3, 'sine', 500, 700, 0.12, 0.1), vol: 0.5 },
  echo: { fn: (a, o, t) => { [392, 494, 587, 784].forEach((f, i) => a._tone(o, t + i * 0.12, 1.2, 'sine', f, f * 0.99, 0.25, 0.05)); }, vol: 0.8 },
  shard: { fn: (a, o, t) => { a._tone(o, t, 0.4, 'sine', 1200, 1800, 0.35); a._tone(o, t + 0.05, 0.5, 'triangle', 1800, 2400, 0.2); }, vol: 0.7 },
  glide: { fn: (a, o, t) => a._noise(o, t, 0.6, 'bandpass', 500, 0.7, 0.2, 0.4), vol: 0.5 },
  slide: { fn: (a, o, t) => a._noise(o, t, 0.5, 'lowpass', 900, 1, 0.02, 0.5, 300), vol: 0.5, maxD: 25 },
  crate: { fn: (a, o, t) => { a._noise(o, t, 0.2, 'bandpass', 1200, 3, 0.002, 0.7); a._tone(o, t + 0.1, 0.5, 'triangle', 660, 990, 0.3); }, vol: 0.8, maxD: 40 },
  relic: { fn: (a, o, t) => { [330, 415, 494, 659].forEach((f, i) => a._tone(o, t + i * 0.18, 1.4, 'triangle', f, f, 0.25, 0.05)); }, vol: 0.8 },
  win: { fn: (a, o, t) => { [523, 659, 784, 1046, 1318].forEach((f, i) => a._tone(o, t + i * 0.12, 1.5, 'triangle', f, f, 0.3, 0.02)); }, vol: 0.9 },
  skid: { fn: (a, o, t) => { a._noise(o, t, 0.28, 'bandpass', 1500, 6, 0.02, 0.5); a._tone(o, t, 0.25, 'triangle', 820, 760, 0.06); }, vol: 0.5, maxD: 60 },
  boost: { fn: (a, o, t) => { a._noise(o, t, 0.9, 'bandpass', 500, 1.5, 0.02, 0.8, 3200); a._tone(o, t, 0.7, 'sawtooth', 180, 620, 0.12, 0.02); a._tone(o, t + 0.05, 0.6, 'sine', 360, 1240, 0.18, 0.02); }, vol: 0.8 },
  forge: { fn: (a, o, t) => { for (let i = 0; i < 3; i++) { a._tone(o, t + 0.3 + i * 0.32, 0.5, 'triangle', 1320 - i * 90, 1250 - i * 90, 0.3); a._noise(o, t + 0.3 + i * 0.32, 0.12, 'highpass', 3000, 1, 0.001, 0.6); } a._tone(o, t + 1.2, 1.4, 'sine', 70, 40, 0.9); a._noise(o, t + 1.2, 0.8, 'lowpass', 1800, 0.7, 0.002, 1, 200); }, vol: 0.9 },
  // ouverture de caisse : battement de cœur (tension), montée, impact de révélation, scintillement
  heartbeat: { fn: (a, o, t) => { a._tone(o, t, 0.16, 'sine', 70, 38, 1); a._tone(o, t + 0.2, 0.2, 'sine', 62, 34, 0.8); a._noise(o, t, 0.08, 'lowpass', 180, 1, 0.002, 0.5); }, vol: 1 },
  riser: { fn: (a, o, t, x) => { const d = x || 1.4; a._noise(o, t, d, 'bandpass', 300, 1.2, d * 0.9, 0.5, 5200); a._tone(o, t, d, 'sawtooth', 110, 880, 0.08, d * 0.9); a._tone(o, t, d, 'sine', 220, 1760, 0.12, d * 0.9); }, vol: 0.8 },
  reveal: { fn: (a, o, t) => { a._noise(o, t, 1.6, 'lowpass', 3000, 0.7, 0.002, 1.1, 90); a._tone(o, t, 0.9, 'sine', 140, 32, 1); [523, 784, 1046, 1568, 2093].forEach((f, i) => a._tone(o, t + 0.04 + i * 0.03, 2.2, 'triangle', f, f, 0.18, 0.01)); }, vol: 1.1 },
  sparkle: { fn: (a, o, t) => { for (let i = 0; i < 7; i++) { const f = 1800 + ((i * 937) % 7) * 260; a._tone(o, t + i * 0.07, 0.35, 'sine', f, f * 1.02, 0.12, 0.005); } }, vol: 0.6 },
  eject: { fn: (a, o, t) => a._noise(o, t, 1.2, 'bandpass', 400, 0.7, 0.05, 0.7, 1500), vol: 0.7 },
};
