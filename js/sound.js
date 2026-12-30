// Semua suara disintesis di tempat; musik disusun acak dari tangga nada lima nada.
const Sound = {
  on: true, ctx: null,
  unlock() {
    if (!this.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return; this.ctx = new C(); this.out = this.ctx.createGain(); this.out.gain.value = this.on ? .8 : 0; this.out.connect(this.ctx.destination); const n = this.ctx.sampleRate, b = this.noise = this.ctx.createBuffer(1, n, n), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
  },
  mute(v) { this.on = !v; if (this.out) this.out.gain.value = v ? 0 : .8; },
  tone(f, dur, vol, type = 'sine', to = f, at = 0) { const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g).connect(this.out); o.start(t); o.stop(t + dur + .02); },
  hiss(f, q, dur, vol, type = 'bandpass', rise = .004) { const c = this.ctx; if (!c || c.state !== 'running') return; const t = c.currentTime, s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; s.loop = true; l.type = type; l.frequency.value = f; l.Q.value = q; g.gain.setValueAtTime(.0008, t); g.gain.exponentialRampToValueAtTime(vol, t + rise); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(l).connect(g).connect(this.out); s.start(t, Math.random() * .5); s.stop(t + dur + .02); },
  hit(p = .5) { this.tone(420 + p * 160, .11, .5, 'triangle', 150); this.hiss(1900, .8, .06, .5 + p * .4); },
  bounce() { this.tone(210, .07, .3, 'sine', 95); this.hiss(700, 1, .035, .14); },
  whoosh(p = .5) { this.hiss(900 + p * 900, 1.1, .2, .16 + p * .2, 'bandpass', .07); },
  net() { this.hiss(420, .7, .24, .4); },
  cheer(big) { this.hiss(1100, .5, big ? 2.4 : 1.2, big ? .3 : .16, 'bandpass', .25); if (big) [0, 1, 2, 4].forEach((n, i) => this.tone(this.note(n + 5), .5, .16, 'triangle', this.note(n + 5), i * .12)); },
  clang(p = .5) { [1720, 2590, 3870, 5230].forEach((f, i) => this.tone(f * (1 + p * .12), .16 + p * .3 - i * .03, .13 - i * .024, i % 2 ? 'square' : 'triangle', f * (1 + p * .12) * .985)); this.hiss(4200, .7, .05, .4); this.tone(300, .05, .3, 'triangle', 160); },
  gong() { [98, 147.5, 219, 331].forEach((f, i) => this.tone(f, 2.2 - i * .4, .3 - i * .06, 'sine', f * .985)); this.hiss(700, .6, .5, .14); },
  boing(p = .5, v = 1) { this.tone(190 + p * 90, .16, .3 * v, 'sine', 330 + p * 160); this.hiss(500, .8, .05, .16 * v); },
  kick() { this.tone(150, .12, .6, 'sine', 60); this.hiss(900, .7, .06, .4); this.tone(2300, .16, .06, 'square', 2360); },
  // Tinju: jotosan ke badan, pukulan yang ditahan sarung, dan lonceng ronde
  jotos(p = .5) { this.tone(165 - p * 30, .13 + p * .09, .55 + p * .3, 'sine', 42); this.hiss(1500, .7, .045, .35 + p * .35); this.hiss(330, .7, .12 + p * .08, .35 + p * .25); },
  sarung() { this.hiss(1000, .9, .05, .4); this.tone(240, .07, .32, 'triangle', 120); },
  lonceng(n = 1) { for (let i = 0; i < n; i++) [1244, 2489, 3110, 4186].forEach((f, k) => this.tone(f, 1.1 - k * .2, .2 - k * .045, k % 2 ? 'triangle' : 'sine', f * .997, i * .24)); },
  slash(n = 0) { this.hiss(2600 + n * 200, .9, .11, .3, 'bandpass', .015); this.hiss(700, .7, .09, .35); this.tone(this.note(8 + Math.min(6, n)), .12, .16, 'triangle'); },
  sumbu() { this.hiss(5200, .5, .5, .1, 'bandpass', .1); },
  // Tiru Pose: lolos (makin beruntun makin tinggi), menabrak, dan ketukan saat tembok hampir sampai
  pass(run) { const n = 4 + Math.min(8, run); [0, 2, 4].forEach((k, i) => this.tone(this.note(n + k), .3, .22, 'triangle', this.note(n + k), i * .06)); this.whoosh(.8); },
  crash() { this.tone(130, .32, .7, 'sine', 42); this.hiss(320, .6, .3, .6); this.tone(500, .4, .16, 'square', 110, .05); },
  tick(p) { this.tone(420 + p * 500, .06, .2, 'triangle'); },
  click() { this.tone(660, .06, .16, 'triangle', 880); },
  note(n) { const s = [0, 2, 5, 7, 9]; return 220 * Math.pow(2, (s[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12); },
  music(level) {
    this.lvl = level; if (this.tm) return; let i = 0, m = [];
    const fresh = () => { let n = 5; m = Array.from({ length: 16 }, (_, k) => { n = Math.min(10, Math.max(1, n + Math.floor(Math.random() * 5) - 2)); return k % 2 && Math.random() < .45 ? null : n; }); }; fresh();
    this.tm = setInterval(() => { if (!this.ctx || !this.lvl || document.hidden) return; const s = i % 16; if (i % 64 === 0) fresh(); const v = this.lvl; if (m[s] !== null) { this.tone(this.note(m[s] + 5), .34, .07 * v, 'sine'); this.tone(this.note(m[s] + 5) * 3.93, .07, .018 * v, 'sine'); } if (s % 4 === 0) this.tone(this.note([0, 0, 3, 2][s / 4]) / 2, .42, .13 * v, 'triangle'); if (s % 4 === 2) this.hiss(5200, 1, .045, .035 * v); i++; }, 172);
  },
};
