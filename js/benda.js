// Benda di tangan (botol minum, gelas, remote, dan sejenisnya) sebagai acuan arah pedang.
// Dua pembaca bekerja di proses terpisah (pembaca.js): pengenal benda umum menentukan tangan mana yang memegang sesuatu,
// dan jaringan kecil membaca arah bendanya dari potongan gambar tiap tangan yang ditegakkan mengikuti lengan bawah.
if (typeof Jaring === 'undefined' && typeof require === 'function') Object.assign(globalThis, require('./pembaca.js'));
const putar = (a) => Math.atan2(Math.sin(a), Math.cos(a)); // sudut ke -pi..pi
const JANGKAU = .8; // setengah lebar potongan, dalam lebar bahu

// Satu tangan. Sudut dihitung di layar (sudah dicerminkan) dengan y ke atas; jarak dalam lebar bahu.
class Genggam {
  constructor() { this.reset(); }
  reset() { this.e = 0; this.r = -1; this.m = [0, 0]; this.lihatT = [-9, -9]; this.giliran = 0; this.lalu = null; this.ada = false; this.sejak = this.hitT = -9; this.a = null; this.z = .3; this.yakin = 0; this.h = []; this.v = 0; this.t = this.tanyaT = -9; }
  // Tiap gambar pose. w: pergelangan, s: siku, k: arah kelingking ke telunjuk (y ke bawah); left: tangan kiri pemain
  pose(t, w, s, k, u, left) {
    const dt = t - this.t, o = this.h[this.h.length - 1]; if (dt <= 0 || dt > .6) this.h.length = 0; this.t = t; const f = [w[0] - s[0], w[1] - s[1]], fl = Math.max(1e-4, Math.hypot(...f)), af = fl < .1 * u && o ? o.af : Math.atan2(-f[1], f[0]), ak = Math.atan2(-k[1], k[0]), m = Math.min(.32 * u, .28 * Math.max(fl, .6 * u)), g = [w[0] + Math.cos(af) * m, w[1] - Math.sin(af) * m];
    if (this.a === null) this.a = af + (left ? -1 : 1) * .6;
    // Di antara dua pembacaan, pedang berputar bersama lengan bawah dan genggaman
    if (o && this.h.length) { const wf = Math.min(1, fl / u / .4), wk = Math.min(1, Math.hypot(...k) / u / .16) * .3, r = (wf * putar(af - o.af) + wk * putar(ak - o.ak)) / (wf + wk + .1), q = 14 * dt; this.a = putar(this.a + Math.max(-q, Math.min(q, r))); this.v = this.v * .5 + Math.hypot(g[0] - o.g[0], g[1] - o.g[1]) / u / dt * .5; }
    this.h.push({ t, g, u, af, ak, left, a: this.a }); while (this.h.length > 2 && t - this.h[0].t > .7) this.h.shift(); return this.h[this.h.length - 1];
  }
  // Bacaan jaringan untuk gambar pada waktu t0 (sudah lewat sebentar). r: [nilai, x, y, cos 2a, sin 2a] dalam bingkai lengan bawah; th: ambang nilai
  baca(t0, r, th, sendiri = true) {
    const o = this.h.reduce((m, c) => (!m || Math.abs(c.t - t0) < Math.abs(m.t - t0) ? c : m), null); if (!o || !r) return; const dt = Math.min(.12, Math.max(.01, t0 - this.hitT)); this.hitT = t0;
    // Saat tangan bergerak cepat gambarnya buram, jadi bacaan "kosong" hampir tidak dihitung
    const p = 1 / (1 + Math.exp(-1.5 * (r[0] - th))), slow = this.v > 2.5 ? .15 : 1; this.r += (Math.max(-4, Math.min(2.5, r[0])) - this.r) * .12; if (sendiri) { this.e += (p - this.e) * (1 - Math.exp(-dt * (p > this.e ? 3.2 : 1.6 * slow))); this.putus(t0); }
    const D = Math.hypot(r[1], r[2]), ax = Math.atan2(r[4], r[3]) / 2, A = Math.hypot(r[3], r[4]), s = Math.cos(ax) * r[1] + Math.sin(ax) * r[2] < 0 ? Math.PI : 0;
    // Sumbu benda lebih teliti daripada arahnya; keduanya digabung menurut keyakinannya
    const x = Math.cos(ax + s) * A * .8 + r[1] * .7, y = Math.sin(ax + s) * A * .8 + r[2] * .7, c = Math.min(1, Math.hypot(x, y)) * p, lc = Math.atan2(y, x), e = o.left ? 1 : -1, sn = Math.sin(o.af), cs = Math.cos(o.af), X = Math.cos(lc) * e * sn + Math.sin(lc) * cs, Y = -Math.cos(lc) * e * cs + Math.sin(lc) * sn;
    this.yakin += (c - this.yakin) * .2; this.z += (Math.min(.75, .2 + .8 * Math.max(0, .75 - Math.max(D, A * .8))) - this.z) * .1; const S = Math.atan2(Y, X), d = putar(S - o.a), L = this.lalu;
    // Satu bacaan yang meleset jauh diredam. Dua bacaan berturut-turut yang sepakat langsung diikuti
    const cocok = L && t0 - L.t < .25 && Math.min(Math.abs(putar(S - L.s)), Math.abs(putar(S - L.s - putar(o.a - L.a)))) < .6, g = 1 - Math.exp(-dt * 20 * c * (Math.abs(d) > 1.2 ? .6 : 1)); this.belok(t0, S, cocok ? Math.max(g, Math.min(.8, c * 1.6)) : g); this.lalu = { t: t0, s: S, a: o.a + d * g };
  }
  // Hasil pengenal benda pada waktu t0. b: null atau [nilai, x, y tengah kotak] dari pusat tangan, dalam lebar bahu dengan y ke atas; c: 0 potongan tegak, 1 diputar
  lihat(t0, b, c = 0) {
    // Potongan tegak dan potongan yang diputar menurut arah benda bergantian; nilai keduanya dirata-rata terpisah. Gambar yang buram karena gerakan hampir tidak dihitung
    const dt = Math.min(.3, Math.max(.05, t0 - this.lihatT[c])), n = b ? b[0] : 0; this.lihatT[c] = t0; this.m[c] += (n - this.m[c]) * (1 - Math.exp(-dt * (n > this.m[c] ? 5 : this.v > 2.5 ? .2 : 1))); const C = this.m[0] + this.m[1] + .12 * this.r;
    this.e += (Math.max(0, Math.min(1, (C - .05) / .5)) - this.e) * (1 - Math.exp(-dt * 6)); this.putus(t0);
    // Letak benda terhadap tangan: petunjuk arah yang kasar, tetapi jarang terbalik
    if (b && n > .2 && Math.hypot(b[1], b[2]) > .13) this.belok(t0, Math.atan2(b[2], b[1]), .35 * Math.min(1, n * 1.6));
  }
  // Menggeser arah di gambar pada waktu t0 ke sudut s, dan semua gambar sesudahnya
  belok(t0, s, w) { const o = this.h.reduce((m, c) => (!m || Math.abs(c.t - t0) < Math.abs(m.t - t0) ? c : m), null); if (!o) return; const er = putar(s - o.a) * w; this.a = putar(this.a + er); for (const q of this.h) q.a = putar(q.a + er); }
  putus(t0) { if (!this.ada && this.e > .52) { this.ada = true; this.sejak = t0; } else if (this.ada && this.e < .1) { this.ada = false; this.sejak = t0; } }
  // Arah pedang [x, y, z]: x kanan, y atas, z ke depan (ke arah lawan)
  get arah() { const a = this.a === null ? Math.PI / 2 : this.a, r = Math.sqrt(1 - this.z * this.z); return [Math.cos(a) * r, Math.sin(a) * r, this.z]; }
}

// Memotong gambar semua tangan dan mengirimnya ke pembaca
class Pengamat {
  constructor(tracks) { this.tracks = tracks; this.g = [0, 1].map(() => [new Genggam(), new Genggam()]); this.dekat = [0, 0]; this.on = false; this.busy = 0; this.id = 0; this.job = null; this.sz = 96; this.th = 0; }
  start() {
    this.on = true; return this.siap || (this.siap = (async () => { const r = await fetch(new URL('model/genggam.bin?v=2', document.baseURI)); if (!r.ok) throw new Error('unduh'); const m = await r.arrayBuffer(); try { if (typeof OffscreenCanvas !== 'function') throw new Error('kanvas'); await this.worker(m.slice(0)); } catch (e) { this.w = null; this.J = new Jaring(m); this.th = this.J.th; } this.up = true; this.mata(); })().catch((e) => { this.siap = null; throw e; }));
  }
  worker(model) { return new Promise((ok, no) => { const src = document.querySelector('script[src*="pembaca"]'), w = new Worker(src ? src.src : new URL('js/pembaca.js', document.baseURI)); let up = false; const bad = (e) => { clearTimeout(t); if (!up) { w.terminate(); no(e); } else this.busy = 0; }, t = setTimeout(() => bad(new Error('lama')), 8000); w.onerror = bad; w.onmessage = ({ data: d }) => { if (d.siap) { up = true; clearTimeout(t); this.w = w; this.th = d.th; ok(); } else if (d.gagal) bad(new Error(d.gagal)); else this.terima(d.id, d.L, d.ms); }; w.postMessage({ model }); }); }
  // Pengenal benda umum. Kalau tidak bisa dimuat, jaringan kecil menentukan semuanya sendiri
  async mata() {
    if (this.M || this.mw) return; const dir = new URL('vendor/mediapipe/', document.baseURI).href;
    try { if (!this.w) throw new Error('satu proses'); await new Promise((ok, no) => { const src = document.querySelector('script[src*="pembaca"]'), w = new Worker(src ? src.src : new URL('js/pembaca.js', document.baseURI)); let up = false; const t = setTimeout(() => bad(new Error('lama')), 90000), bad = (e) => { clearTimeout(t); if (!up) { w.terminate(); no(e); } else this.sibuk = 0; }; w.onerror = bad; w.onmessage = ({ data: d }) => { if (d.siap) { up = true; clearTimeout(t); this.mw = w; ok(); } else if (d.gagal) bad(new Error(d.gagal)); else this.hasil(d.id, d.r, d.ms); }; w.postMessage({ mata: dir }); }); }
    catch { try { this.M = await Mata.buat(dir); } catch { this.M = null; this.buta = true; } }
  }
  stop() { this.on = false; this.g.flat().forEach((g) => g.reset()); this.job = this.tanya = null; this.dekat = [0, 0]; }
  // Tiap gambar webcam, setelah pose dibaca
  frame(v, t, people) {
    if (!this.on) return; const vw = v.videoWidth, vh = v.videoHeight, L = [];
    this.tracks.slice(0, people).forEach((k, i) => { const p = k.p, u = k.arm.unit; if (!p || !u) return; [[15, 13, 17, 19], [16, 14, 18, 20]].forEach(([w, e, q, n], j) => { const W = p[w], E = p[e]; if (W.v < .25) return; L.push({ i, j, asp: k.asp, ...this.g[i][j].pose(t, [W.x, W.y], [E.x, E.y], [p[n].x - p[q].x, p[n].y - p[q].y], u, j === 0) }); });
      const [a, b] = this.g[i].map((g) => g.h[g.h.length - 1]), near = a && b && a.t === t && b.t === t && Math.hypot(a.g[0] - b.g[0], a.g[1] - b.g[1]) / u < .42; this.dekat[i] += ((near ? 1 : 0) - this.dekat[i]) * .08; });
    this.tengok(v, t, L); const now = performance.now(); if (!this.up || !L.length || (this.busy && now - this.busy < 1500) || (this.J && now - this.last < 90)) return; this.last = now; if (this.J && L.length > 1) L.splice(0, L.length, L[this.id % L.length]);
    const S = this.sz; if (!this.cv) { this.cv = this.w ? new OffscreenCanvas(S, S * 4) : Object.assign(document.createElement('canvas'), { width: S, height: S * 4 }); this.cx = this.cv.getContext('2d', this.w ? {} : { willReadFrequently: true }); } const x = this.cx; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#777'; x.fillRect(0, 0, S, S * 4);
    L.forEach((q, n) => { const s = 2 * JANGKAU * q.u * vh / S, U = [Math.cos(q.af), -Math.sin(q.af)], e = q.left ? 1 : -1, R = [e * Math.sin(q.af), e * Math.cos(q.af)], gx = vw - q.g[0] / q.asp * vw, gy = q.g[1] * vh; x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.beginPath(); x.rect(0, n * S, S, S); x.clip(); x.setTransform(-R[0] / s, U[0] / s, R[1] / s, -U[1] / s, S / 2 + (gx * R[0] - gy * R[1]) / s, n * S + S / 2 - (gx * U[0] - gy * U[1]) / s); x.imageSmoothingQuality = 'medium'; x.drawImage(v, 0, 0); x.restore(); });
    this.busy = now; const id = ++this.id; this.job = { id, t, L };
    if (this.w) { const b = this.cv.transferToImageBitmap(); this.w.postMessage({ id, b, n: L.length }, [b]); } else { const px = x.getImageData(0, 0, S, S * L.length).data; this.terima(id, L.map((_, n) => this.J.run(px, n * S * S)), performance.now() - now); }
  }
  // Satu tangan bergantian dilihat pengenal benda: potongan tegak selebar dua kali bahu
  tengok(v, t, L) {
    const now = performance.now(), jeda = this.mw ? 0 : 260; if (!(this.mw || this.M) || !L.length || (this.sibuk && now - this.sibuk < 2500) || now - (this.tT || 0) < jeda) return; const q = L.reduce((m, c) => (this.g[c.i][c.j].tanyaT < this.g[m.i][m.j].tanyaT ? c : m)); const G = this.g[q.i][q.j], c = G.giliran ^= 1, ro = c ? Math.PI / 2 - q.a : 0; G.tanyaT = t; this.tT = this.sibuk = now;
    const vw = v.videoWidth, vh = v.videoHeight, R = q.u * vh; if (!this.mc) { this.mc = this.mw ? new OffscreenCanvas(320, 320) : Object.assign(document.createElement('canvas'), { width: 320, height: 320 }); this.mx = this.mc.getContext('2d'); } const x = this.mx; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#777'; x.fillRect(0, 0, 320, 320); x.translate(160, 160); x.rotate(ro); x.scale(160 / R, 160 / R); x.drawImage(v, q.g[0] / q.asp * vw - vw, -q.g[1] * vh);
    const id = ++this.id; this.tanya = { id, t, q, c, ro }; if (this.mw) { const b = this.mc.transferToImageBitmap(); this.mw.postMessage({ id, lihat: b }, [b]); } else { let r = null; try { r = this.M.lihat(this.mc); } catch { /* dianggap tidak terlihat */ } this.hasil(id, r, performance.now() - now); }
  }
  hasil(id, r, ms) { const T = this.tanya; this.sibuk = 0; if (ms) this.msM = this.msM ? this.msM * .9 + ms * .1 : ms; if (!T || T.id !== id || !this.on) return; let b = null; if (r) { const X = (r[1] - .5) * 2, Y = (r[2] - .5) * 2, k = Math.cos(T.ro), s = Math.sin(T.ro); b = [r[0], -(X * k + Y * s), -(Y * k - X * s)]; } this.g[T.q.i][T.q.j].lihat(T.t, b, T.c); }
  terima(id, R, ms) { const J = this.job; this.busy = 0; if (ms) this.ms = this.ms ? this.ms * .9 + ms * .1 : ms; if (!J || J.id !== id || !this.on) return; J.L.forEach((q, n) => this.g[q.i][q.j].baca(J.t, R[n], this.th, !!this.buta)); }
  get muat() { return this.on && !(this.mw || this.M || this.buta); }
  // Keadaan tangan pemain i untuk permainan. satu: satu benda dipegang dua tangan
  of(i) { const T = this.g[i]; return { t: T.map((g) => ({ ada: g.ada, e: g.e, d: g.arah })), satu: this.dekat[i] > .6 }; }
}
if (typeof module !== 'undefined') module.exports = { Genggam, Pengamat, Jaring };
