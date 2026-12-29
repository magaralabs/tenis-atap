// Joget Atap: pose datang mengikuti ketukan musik; tiru tepat saat ketukannya. Bagian atas berkas ini aturan dan musik, bagian bawah gambar.
const JOGET = { bagian: [[100, 10], [112, 10], [124, 12]], intro: 2, late: .12, win: .5 }; // bagian: [ketukan per menit, jumlah birama]; late: jeda kamera
const JOGET_BEATS = JOGET.bagian.reduce((a, q) => a + q[1] * 4, 0);
// Ketukan ke detik, dan sebaliknya
const jogetTime = (b) => { let t = 0; for (const [bpm, n] of JOGET.bagian) { const k = Math.min(b, n * 4); t += k * 60 / bpm; b -= k; if (b <= 0) return t; } return t + b * 60 / JOGET.bagian[2][0]; };
const jogetBeat = (s) => { let b = 0; for (const [bpm, n] of JOGET.bagian) { const d = n * 240 / bpm; if (s <= d) return b + s * bpm / 60; s -= d; b += n * 4; } return b + s * JOGET.bagian[2][0] / 60; };
// t: mulai dipakai di bagian ke berapa; e: lebih ketat, karena mirip lengan yang menggantung
const GOYANG = [
  { n: 'Goyang atas', a: [50, 50, 50, 50], t: 0 }, { n: 'Disko', a: [-50, -50, 50, 50], t: 0 }, { n: 'Binaragawan', a: [0, 90, 0, 90], t: 0 }, { n: 'Kaktus', a: [0, -90, 0, 90], t: 0 }, { n: 'Burung', a: [0, 0, 0, 0], t: 0 },
  { n: 'Tunjuk langit', a: [-80, -84, 80, 84], t: 0 }, { n: 'Ombak', a: [30, 30, -30, -30], t: 0 }, { n: 'Berkacak pinggang', a: [-34, -150, -34, -150], e: .82, t: 1 }, { n: 'Teko', a: [-34, -150, 50, 50], t: 1 }, { n: 'Gapura', a: [48, 122, 48, 122], t: 1 },
  { n: 'Angkat bahu', a: [-50, 35, -50, 35], t: 1 }, { n: 'Oleng', a: [20, 20, -20, -20], lean: 18, t: 1 }, { n: 'Kuda-kuda', a: [0, 90, 0, 90], k: 'lebar', t: 1 }, { n: 'Bintang', a: [40, 40, 40, 40], k: 'lebar', t: 2 }, { n: 'Hormat', a: [-34, -150, 8, 145], t: 2 },
];
const LONCAT = { n: 'Lompat!', a: [78, 84, 78, 84], hop: true };

class JogetGame extends Ajang {
  make() {
    this.s = 0; this.b = 0; this.k = 0; this.cues = []; for (const p of this.players) Object.assign(p, { skor: 0, combo: 0, best: 0, kena: 0, sum: 0, hopS: -9, rank: '', fit: null, bot: [-70, -70, -70, -70, 0, 4, 4], meleset: false });
    // Susunan gerak: tiap frasa berisi empat gerak yang berulang supaya mudah dihafal
    const add = (beat, q) => this.cues.push({ id: this.cues.length, T: jogetTime(beat), beat, q, res: [], best: this.players.map(() => null), done: false }), J = JOGET.bagian; let bar = JOGET.intro, prev = null;
    const pick = (lv, apart) => { let p; for (let i = 0; i < 40; i++) { const L = GOYANG.filter((g) => g.t <= lv && (lv < 1 || g.t || this.rnd() < .5)); p = L[this.rnd() * L.length | 0]; if (this.rnd() < .5) p = poseFlip(p); if (!apart || poseGap(p, apart) > .55) break; } return p; };
    const frasa = (lv) => { const a = pick(lv, prev), f = poseFlip(a), b = poseGap(a, f) > .55 ? f : pick(lv, a); prev = b; return [a, b, this.rnd() < .6 ? a : pick(lv, b), b]; };
    for (let i = 0; i < 2; i++) { const f = frasa(0); f.forEach((q, j) => add((bar + j) * 4, q)); bar += 4; }
    for (let i = 0; i < 5; i++) { const f = frasa(i < 2 ? 0 : 1); if (i === 0) add(bar * 4, f[0]), add(bar * 4 + 4, f[1]); else f.forEach((q, j) => add(bar * 4 + j * 2, q)); bar += 2; }
    for (let i = 0; i < 6; i++) { const f = frasa(i < 1 ? 1 : 2); if (i % 2) f[3] = LONCAT; f.forEach((q, j) => add(bar * 4 + j * 2, q)); bar += 2; }
    this.dur = jogetTime(JOGET_BEATS); this.cues.forEach((c, i) => { const g = Math.min(c.T - (i ? this.cues[i - 1].T : 0), i + 1 < this.cues.length ? this.cues[i + 1].T - c.T : 9); c.w = Math.min(JOGET.win, g * .52); });
  }
  get cue() { return this.cues[this.k] || null; }
  get max() { return this.cues.length; }
  input(i, kind) { if (kind === 'hop') this.players[i].hopS = this.s; }
  // Nilai waktu: 1 kalau tepat di ketukan, turun kalau terlambat
  static pas(d, w) { const a = Math.abs(d); return a < .17 ? 1 : a > w ? 0 : lerp(.9, .25, (a - .17) / Math.max(.05, w - .17)); }
  play(dt) {
    if (this.phase !== 'play') return; this.s += dt; this.b = jogetBeat(this.s); if (this.demo) this.bots(dt);
    for (const c of this.cues) {
      if (c.done) continue; const d = this.s - c.T - (this.demo ? 0 : JOGET.late); if (d < -c.w) break;
      this.players.forEach((p, i) => {
        if (c.res[i]) return; let v = 0, err = 0; if (c.q.hop) { const h = p.hopS - c.T - .06; if (Math.abs(h) < c.w) v = JogetGame.pas(h, c.w); }
        else { const f = poseFit(c.q, p.rig, 1.3 * (c.q.e || 1)); p.fit = f; err = f.err; if (err <= 1) v = JogetGame.pas(d, c.w) * (err < .6 ? 1 : lerp(1, .62, (err - .6) / .4)); if (!c.tip) c.tip = []; if (Math.abs(d) < .2) c.tip[i] = f.tip; }
        if (v && (!c.best[i] || v > c.best[i])) c.best[i] = v; if ((c.best[i] || 0) > .95 && d > 0 || d >= c.w) this.nilai(c, i, p);
      });
      if (c.res.filter(Boolean).length === this.n) { c.done = true; this.k = c.id + 1; }
    }
    if (this.s >= this.dur) { const [a, b] = this.players; this.end(this.n < 2 ? 0 : a.skor === b.skor ? -1 : a.skor > b.skor ? 0 : 1); if (this.demo) this.make(); }
  }
  nilai(c, i, p) {
    const v = c.best[i] || 0, r = v > .92 ? 'Sempurna!' : v > .68 ? 'Asyik!' : v > 0 ? 'Lumayan' : 'Lewat'; c.res[i] = { v, r }; p.rank = r; p.sum += v; if (v > 0) { p.kena++; p.combo++; p.best = Math.max(p.best, p.combo); p.passT = this.t; p.skor += Math.round(100 * v * (1 + Math.min(15, p.combo - 1) * .04)); } else { p.combo = 0; p.hitT = this.t; }
    this.cb('nilai', { i, v, r, p, c, tip: c.tip && c.tip[i] });
  }
  end(w) { if (this.demo) return; super.end(w); }
  bots(dt) { const c = this.cue; this.players.forEach((p, i) => { const go = c && c.T - this.s < .42 - i * .08, g = go ? c.q : p.now || { a: [-70, -70, -70, -70] }; if (go) p.now = c.q; if (go && c.q.hop && p.hopK !== c.id) { p.hopK = c.id; p.hopS = c.T; } const to = [...g.a, g.lean || 0, ...poseLegs(g)]; p.bot = p.bot.map((v, k) => v + (to[k] - v) * (1 - Math.exp(-dt * 10))); p.rig = poseRig({ a: p.bot, lean: p.bot[4], legs: [p.bot[5], p.bot[6]] }); }); }
}

// Musik koplo, disintesis langsung: kendang, bas, kecrek, kibor, dan suling. Lagunya disusun acak tiap main, dari akor yang tetap.
const Lagu = {
  // semitone dari A; empat birama per putaran
  akor: [[[0, 3, 7], [-2, 2, 5], [-4, 0, 3], [-5, -1, 2]], [[0, 3, 7], [5, 8, 12], [-5, -1, 2], [0, 3, 7]]],
  baru(rnd = Math.random) {
    const S = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15, 17, 19], kalimat = (P) => P.flatMap((ch, b) => { const out = Array(16).fill(null); let i = 4 + (rnd() * 3 | 0); for (let k = 0; k < 16; k += 2) { if (b === 3 && k > 9) break; if (k % 4 && rnd() < .35) continue; let n = S[(i = clamp(i + (rnd() * 5 | 0) - 2, 2, 11))]; if (k % 8 === 0) { const c = ch.map((v) => [v, v + 12]).flat().filter((v) => v >= 0); n = c.reduce((a, v) => (Math.abs(v - n) < Math.abs(a - n) ? v : a), 99); i = S.reduce((a, v, j) => (Math.abs(v - n) < Math.abs(S[a] - n) ? j : a), 0); } out[k] = n; if (rnd() < .18) out[k + 1] = S[Math.max(0, i - 1)]; } return out; });
    const A = kalimat(this.akor[0]), B = kalimat(this.akor[1]), C = [...A.slice(0, 48), ...kalimat(this.akor[0]).slice(48)]; this.nada = [A, C, B, A]; this.kk = 0;
  },
  f: (n) => 220 * 2 ** (n / 12),
  osc(c, out, t, type, f0, f1, dur, vol, glide = dur) { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + glide); g.gain.setValueAtTime(.0008, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(g).connect(out); o.start(t); o.stop(t + dur + .02); return o; },
  des(c, out, t, f, q, dur, vol, type = 'bandpass') { const s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = Sound.noise; l.type = type; l.frequency.value = f; l.Q.value = q; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(l).connect(g).connect(out); s.start(t, (t * 7.3) % .8); s.stop(t + dur + .02); },
  // Satu langkah (seperenam belas) ke-k pada waktu t
  step(c, out, k, t) {
    const beat = k / 4, bar = beat / 4 | 0, s = k % 16, O = (...a) => this.osc(c, out, t, ...a), N = (...a) => this.des(c, out, t, ...a); if (beat >= JOGET_BEATS) { if (beat === JOGET_BEATS) { O('sine', 140, 46, .4, .7); N(5200, .5, 1.1, .16, 'highpass'); [0, 7, 12, 15].forEach((n) => O('triangle', this.f(n), this.f(n), 1.2, .13)); } return; }
    const J = JOGET.bagian, seg = bar < J[0][1] ? 0 : bar < J[0][1] + J[1][1] ? 1 : 2, intro = bar < JOGET.intro, from = seg ? J[0][1] + (seg > 1 ? J[1][1] : 0) : 0, m = bar - (seg ? from : JOGET.intro), ph = ((m >> 2) % 4 + 4) % 4, ch = this.akor[ph === 2 ? 1 : 0][((m % 4) + 4) % 4], last = bar === from + J[seg][1] - 1;
    // kendang: "dut" naik nadanya, "tak" pendek dan nyaring
    if ([0, 8].includes(s) || (seg && [3, 11].includes(s))) O('sine', 150, 48, .2, .62, .12); if (!intro || bar) { if ([2, 6, 10, 14].includes(s)) O('sine', 92, 178, .2, .34, .1); if ([4, 12].includes(s) || (seg && [7, 15].includes(s))) { N(2300, .9, .075, .34); O('triangle', 780, 520, .05, .16); } if (seg > 1 && [5, 13].includes(s)) O('sine', 210, 320, .09, .2, .06); }
    if (last && s > 7) { N(1900, 1, .06, .1 + (s - 7) * .035); if (s % 2) O('sine', 110 + s * 9, 200 + s * 12, .1, .26, .06); } if (s % 2 === 0) N(7600, .7, .04, s % 4 === 2 ? .1 : .045, 'highpass'); if (seg && s % 8 === 4) N(1400, .8, .14, .2);
    const r = ch[0]; if ([0, 3, 6, 8, 11, 14].includes(s)) { const n = s === 3 || s === 11 ? r + 7 : s === 14 ? r + 10 : r; O('triangle', this.f(n) / 4, this.f(n) / 4, .19, .42); O('sine', this.f(n) / 2, this.f(n) / 2, .12, .1); }
    if (!intro && s % 4 === 2) for (const n of ch) O('square', this.f(n + (n < 0 ? 12 : 0)), this.f(n + (n < 0 ? 12 : 0)), .1, .028);
    // suling, dengan sedikit cengkok dan getar
    if (!intro) { const L = this.nada[ph], i = (m % 4) * 16 + s, n = L[i]; if (n !== null && n !== undefined) { let len = 1; while (len < 5 && i + len < 64 && L[i + len] === null) len++; const d = len * 60 / J[seg][0] / 4 * .95, o = O('sine', this.f(n + 11), this.f(n + 12), d + .06, .15, .045), v = c.createOscillator(), g = c.createGain(); v.frequency.value = 5.6; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(this.f(n) * .022, t + Math.min(.3, d)); v.connect(g).connect(o.frequency); v.start(t); v.stop(t + d + .08); O('triangle', this.f(n + 12), this.f(n + 12), d, .035); if (seg > 1) O('square', this.f(n), this.f(n), .09, .022); } }
  },
  // Dipanggil tiap gambar: jadwalkan nada yang jatuh sedikit ke depan, mengikuti jam permainan
  // lead: di perangkat pelan nada dijadwalkan lebih jauh ke depan. off: selisih jam suara dan jam permainan, dihaluskan supaya ketukan tidak bergetar
  run(g) {
    const c = Sound.ctx; if (!c || c.state !== 'running') return; if (this.g !== g || g.s < this.s) { this.baru(); this.g = g; this.s = g.s; this.off = null; } const now = c.currentTime - g.s, lead = clamp((g.s - this.s) * 2.2, .15, .5); this.s = g.s; this.off = this.off === null || Math.abs(now - this.off) > .07 ? now : this.off + (now - this.off) * .04; if (!this.bus) { this.bus = c.createDynamicsCompressor(); this.bus.threshold.value = -14; this.bus.ratio.value = 5; this.gain = c.createGain(); this.gain.gain.value = 1; this.bus.connect(this.gain).connect(Sound.out); }
    for (; ;) { const T = jogetTime(this.kk / 4); if (T > g.s + lead || this.kk > JOGET_BEATS * 4) break; if (T > g.s - .03) this.step(c, this.bus, this.kk, Math.max(c.currentTime + .005, T + this.off)); this.kk++; }
  },
};

const LED = { w: 8.8, h: 3.1, y: 4.2, z: -2.3, k: 2.2, x: -2.95, v: 2.42 }; // layar: ukuran, letak, lebar kartu, letak kotak kuning, laju kartu (meter per detik)
const NEON = ['#ff2e63', '#ffb400', '#12d6c5', '#3f7bff', '#c04bff', '#7de32a'];
class JogetStage extends Panggung {
  paint(p, x, k, ky, X, Y) { x.fillStyle = p.court; x.fillRect(X(-7.4), Y(-8), 14.8 * k, 17.5 * ky); x.strokeStyle = '#ffd23f'; x.lineWidth = .14 * k; x.strokeRect(X(-7.4), Y(-8), 14.8 * k, 17.5 * ky); x.font = `${1.5 * k}px "Lilita One", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(255,244,214,.92)'; x.fillText('JOGET ATAP', X(0), Y(7.6)); }
  build(G) {
    const W = this.W, cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return { c, x: c.getContext('2d'), t }; };
    // lantai menyala 10 x 6 kotak
    const f = (this.fl = cv(320, 192)), fm = new THREE.MeshStandardMaterial({ map: f.t, emissive: '#ffffff', emissiveMap: f.t, emissiveIntensity: .75, roughness: .25 }), fp = new THREE.Mesh(new THREE.PlaneGeometry(10, 6).rotateX(-Math.PI / 2), fm); fp.position.set(0, .13, 2.2); fp.receiveShadow = true; G.add(fp); W.kind = 'logam'; W.mesh(new THREE.BoxGeometry(10.3, .12, 6.3), '#20262e', 0, .06, 2.2, G);
    // layar besar: kartu gerak bergeser ke kotak kuning dan sampai tepat di ketukannya
    const bg = cv(1024, 384), y = bg.x, gr = y.createLinearGradient(0, 0, 0, 384); gr.addColorStop(0, '#1d2f78'); gr.addColorStop(1, '#0a1030'); y.fillStyle = gr; y.fillRect(0, 0, 1024, 384); y.fillStyle = 'rgba(120,160,255,.13)'; for (let i = 0; i < 9; i++) y.fillRect(330 + i * 78, 188, 40, 8);
    const sm = new THREE.MeshBasicMaterial({ map: bg.t }); sm.userData.raw = 1; W.mesh(new THREE.BoxGeometry(LED.w + .3, LED.h + .3, .3), '#161b21', 0, LED.y, LED.z - .17, G); const q = new THREE.Mesh(new THREE.PlaneGeometry(LED.w, LED.h), sm); q.position.set(0, LED.y, LED.z); G.add(q); W.kind = 'logam'; for (const e of [-1, 1]) W.mesh(new THREE.CylinderGeometry(.09, .09, 6, 10), '#39434d', e * (LED.w / 2 + .1), 3, LED.z - .3, G); W.kind = '';
    const flat = (c) => { const m = new THREE.MeshBasicMaterial({ color: c, transparent: true }); m.userData.raw = 1; return m; }; this.cards = Array.from({ length: 8 }, () => { const o = new THREE.Mesh(new THREE.PlaneGeometry(LED.k, LED.k * 1.25), flat('#ffffff')); o.visible = false; o.renderOrder = 2; G.add(o); return o; }); this.tex = new Map(); this.cv = cv;
    this.box = new THREE.Group(); this.box.position.set(LED.x, LED.y, LED.z + .05); G.add(this.box); const ym = flat('#ffd23f'), a = LED.k / 2 + .09, b = LED.k * .625 + .06; for (const e of [-1, 1]) { const v = new THREE.Mesh(new THREE.PlaneGeometry(.1, 2 * b + .1), ym), h = new THREE.Mesh(new THREE.PlaneGeometry(2 * a + .1, .1), ym); v.position.x = e * a; h.position.y = e * b; this.box.add(v, h); }
    // tumpukan pengeras suara
    this.cone = []; for (const e of [-1, 1]) for (let i = 0; i < 3; i++) { const y = .75 + i * 1.42; W.kind = ''; W.mesh(new THREE.BoxGeometry(1.7, 1.38, 1.1), '#1c1f26', e * 5.55, y, -2.2, G); W.mesh(new THREE.TorusGeometry(.5, .05, 10, 30), '#ffb400', e * 5.55, y, -1.64, G); const c = W.mesh(new THREE.SphereGeometry(.46, 24, 12, 0, 7, 0, 1.2).rotateX(Math.PI / 2).scale(1, 1, .45), '#3a4048', e * 5.55, y, -1.78, G); W.mesh(new THREE.SphereGeometry(.15, 16, 10).scale(1, 1, .5), '#d9dde2', 0, 0, .2, c); this.cone.push(c); }
    // sorot lampu dan bola cermin
    this.beam = [-1, 1, -1, 1].map((e, i) => { const m = new THREE.MeshBasicMaterial({ color: NEON[i], transparent: true, opacity: .13, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }); m.userData.raw = 1; const o = new THREE.Mesh(new THREE.ConeGeometry(1, 9, 28, 1, true).translate(0, -4.5, 0), m); o.position.set(e * (i < 2 ? 5.5 : 2.6), i < 2 ? 5.1 : 6.05, -2.1); o.userData.e = e; G.add(o); return o; });
    W.kind = 'raket'; this.ball = W.mesh(new THREE.IcosahedronGeometry(.42, 2), new THREE.MeshStandardMaterial({ color: '#dfe9f2', metalness: .75, roughness: .15, flatShading: true, emissive: '#6f8296', emissiveIntensity: .35 }), 0, 6.65, -1.4, G); W.kind = '';
  }
  clear() { this.fk = undefined; }
  show(on, n) { super.show(on, n); if (!on && !this.W.look.real) this.W.hemi.intensity = STAGES[this.W.sid].hemiI; }
  // Kartu satu gerak; gambarnya disimpan supaya tidak dibuat ulang
  card(q) {
    const k = q.n + q.a + (q.lean || 0) + (q.k || ''); if (this.tex.has(k)) return this.tex.get(k); const { x, t } = this.cv(288, 360); x.fillStyle = 'rgba(9,14,44,.72)'; x.beginPath(); x.moveTo(26, 0); x.arcTo(288, 0, 288, 360, 26); x.arcTo(288, 360, 0, 360, 26); x.arcTo(0, 360, 0, 0, 26); x.arcTo(0, 0, 288, 0, 26); x.fill();
    x.save(); x.translate(144, 292); x.scale(104, -104); x.lineCap = 'round'; x.strokeStyle = '#fff'; if (q.hop) x.translate(0, .22); for (const L of poseCaps(q)) { x.lineWidth = L[4] * 2; x.beginPath(); x.moveTo(L[0], L[1]); x.lineTo(L[2] + .0001, L[3]); x.stroke(); } x.restore(); x.fillStyle = '#ffd23f'; if (q.hop) for (const e of [-1, 1]) { x.beginPath(); x.moveTo(144 + e * 96, 190); x.lineTo(144 + e * 122, 226); x.lineTo(144 + e * 70, 226); x.fill(); x.fillRect(144 + e * 96 - 9, 224, 18, 46); }
    x.textAlign = 'center'; x.textBaseline = 'middle'; let f = 38; do x.font = `${f}px "Lilita One", sans-serif`; while (x.measureText(q.n).width > 262 && --f > 18); x.fillText(q.n, 144, 332); this.tex.set(k, t); return t;
  }
  led(g) {
    const on = g.phase !== 'count' || g.demo, u = on ? g.b % 1 : 1; this.box.scale.setScalar(1 + Math.exp(-u * 7) * .07); let n = 0; for (const c of g.cues) {
      const d = c.T - g.s, x = LED.x + Math.max(0, d) * LED.v, far = LED.w / 2 - LED.k / 2 - .06; if (d < -.4) continue; if (x > far + .5 || n >= 8) break; const o = this.cards[n++], m = o.material, tx = this.card(c.q), res = g.n === 1 && c.res[0], out = clamp(-d / .4, 0, 1); if (m.map !== tx) { const was = m.map; m.map = tx; if (!was) m.needsUpdate = true; }
      o.visible = true; const s = clamp(1 - (x - far) / .5, .05, 1) * (1 + out * .25); o.scale.setScalar(s); o.position.set(Math.min(x, far + .5 - s * .5 * .9), LED.y + out * .3, LED.z + .03 + n * .002); m.opacity = 1 - out * out; m.color.set(res ? (res.v > 0 ? '#7dff6a' : '#ff6a5c') : Math.abs(d) < .13 ? '#fff27a' : '#ffffff');
    } for (; n < 8; n++) this.cards[n].visible = false;
  }
  floor(b) { const { x, t } = this.fl, m = Math.floor(b / 8) % 4; x.fillStyle = '#0b0f18'; x.fillRect(0, 0, 320, 192); for (let i = 0; i < 10; i++) for (let j = 0; j < 6; j++) { const k = m === 0 ? (i + j + b) % 6 : m === 1 ? Math.floor(Math.hypot(i - 4.5, j - 2.5) + 60 - b % 6) % 6 : m === 2 ? ((i ^ j) + b) % 6 : (Math.abs(i * 7 + j * 13 + b * 5)) % 6, on = m === 3 ? (i * 3 + j * 5 + b) % 3 : (i + j + b) % 2; x.globalAlpha = on ? .95 : .3; x.fillStyle = NEON[k]; x.fillRect(i * 32 + 1.5, j * 32 + 1.5, 29, 29); } x.globalAlpha = 1; t.needsUpdate = true; }
  draw(g, dt, o) {
    const W = this.W, t = (W.t = g.t), T = performance.now() / 1000, n = g.n, b = g.phase === 'play' ? g.b : t * 1.7, u = b % 1, kick = Math.exp(-u * 6); this.led(g); if (Math.floor(b) !== this.fk) { this.fk = Math.floor(b); this.floor(this.fk); }
    this.cone.forEach((q, i) => { q.position.z = -1.78 + kick * .16; }); if (!W.look.real) W.hemi.intensity = 1.15; this.ball.rotation.y = T * .7; this.beam.forEach((q, i) => { q.rotation.set(-.42 + Math.sin(T * .9 + i) * .2, 0, q.userData.e * (.12 + Math.sin(T * 1.1 + i * 2) * .42)); q.material.color.set(NEON[(Math.floor(b / 4) + i) % 6]); q.material.opacity = .07 + kick * .09; });
    W.players.forEach((P, i) => { P.g.visible = i < n; }); g.players.forEach((p, i) => {
      const P = W.players[i]; if (!P) return; const hop = clamp((g.s - p.hopS) / .5, 0, 1), y = p.hopS > -1 && hop < 1 ? Math.sin(hop * Math.PI) * .5 : 0, end = g.phase === 'over'; P.g.position.set(this.laneX(i, n), .13 + y + (end ? Math.abs(Math.sin(t * 8)) * .2 : 0), 2.4); P.g.rotation.set(0, Math.PI, 0);
      this.limbs(P, i, p.rig && rigMirror(p.rig), dt, t, { sit: (1 - Math.abs(Math.sin(b * Math.PI))) * .07 * (y ? 0 : 1), nod: Math.sin(b * Math.PI * 2) * .07, turn: Math.sin(b * Math.PI) * .12 });
    });
    this.shoot(dt, { attract: o.attract, party: true, need: n > 1 ? 3.9 : 3, dist: 7.6, pos: [o.attract ? Math.sin(T * .2) * 1.2 + .6 : 0, 3.1, 10], at: [0, 2.35, 2.2] });
  }
}

MINI.joget = {
  nama: 'Joget Atap', senyap: true, ikon: '<path d="M4 38h40v5H4z" fill="#12d6c5"/><path d="M4 38h10v5H4zM24 38h10v5H24z" fill="#ff2e63"/><path d="M22 6a5 5 0 0 1 4 8l4 3 9-7 3 4-11 9-1 6 6 8h-5l-6-7-6 7h-5l5-9v-7l-7 5v7H8v-9l10-9 1-1a5 5 0 0 1 3-8z" fill="#ffd23f"/>',
  ket: 'Tiru gerak yang datang tepat saat ketukannya sampai di kotak kuning. Makin pas bentuk dan waktunya, makin besar nilainya, dan gerak yang kena beruntun menambah bonus. Musik makin cepat di tiap bagian.', aba: 'Tiru gerak saat sampai di kotak kuning',
  rekor: (v) => v + ' poin', Game: JogetGame, Stage: JogetStage, stage: () => 'malam',
  panel: () => '<span class="runtun"></span><div class="bar"><i></i></div>', board(e, p, g) { e.querySelector('strong').textContent = p.skor; e.querySelector('.runtun').textContent = p.combo > 1 ? p.combo + ' beruntun' : ''; e.querySelector('.bar i').style.width = Math.min(1, p.combo / 16) * 100 + '%'; },
  frame(e, p, g) { if (!p.i) Lagu.run(g); },
  peraga(k, d, ui, g) { if (k === 'nilai' && d.v > .9) ui.world.burst(ui.world.act.laneX(d.i, g.n), 2.3, 2.6, 4, 2.6); },
  on(k, d, ui, g) { if (k !== 'nilai') return; ui.tell(d.i, d.v ? d.r : d.c.q.hop ? 'Lewat! Lompat' : 'Lewat! ' + (d.tip || ''), d.v > .6); if (d.v > .92) ui.world.burst(ui.world.act.laneX(d.i, g.n), 2.4, 2.6, 8, 3.4); ui.board(); if (d.c.id === 7 && d.i === 0) ui.laju('Makin cepat: 112 ketukan'); if (d.c.id === 25 && d.i === 0) ui.laju('Paling cepat: 124 ketukan'); },
  hasil(g) { const P = g.players, q = P[0].sum / g.max; return g.n === 1 ? { judul: q > .85 ? 'Juara joget!' : q > .6 ? 'Jogetnya asyik!' : q > .3 ? 'Lumayan luwes!' : 'Ayo coba lagi!', teks: `${P[0].skor} poin · ${P[0].kena} dari ${g.max} gerak kena · ${P[0].best} beruntun`, nilai: P[0].skor } : { teks: `Poin: ${P[0].skor} lawan ${P[1].skor}`, nilai: Math.max(P[0].skor, P[1].skor) }; },
};
