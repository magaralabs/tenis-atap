// Tiru Pose: tembok berlubang datang ke arah pemain, dan badan pemain harus meniru bentuk lubangnya.
// Berkas ini hanya aturan dan hitungan; gambarnya ada di wall.js.
// Sudut lengan dalam derajat, dicerminkan untuk tiap sisi: 0 = lurus ke samping, 90 = ke atas, -90 = ke bawah, 180 = ke arah badan.
// a: [lengan atas kiri, lengan bawah kiri, lengan atas kanan, lengan bawah kanan]; lean: badan miring (+ = ke kanan); s: tingkat.
// k: bentuk kaki, hanya empat: rapat, lebar, atau satu kaki diangkat ke samping (kiri / kanan).
const KAKI = { rapat: [4, 4], lebar: [25, 25], kiri: [34, 4], kanan: [4, 34] }, poseLegs = (p) => KAKI[p.k] || KAKI.rapat;
const POSES = [
  { n: 'Burung', a: [0, 0, 0, 0], s: 0 }, { n: 'Huruf Y', a: [50, 50, 50, 50], s: 0 }, { n: 'Binaragawan', a: [0, 90, 0, 90], s: 0 },
  { n: 'Orang-orangan sawah', a: [0, -90, 0, -90], s: 0 }, { n: 'Minta tolong', a: [80, 84, 80, 84], s: 0 },
  { n: 'Berkacak pinggang', a: [-34, -150, -34, -150], s: 1 }, { n: 'Gapura', a: [48, 122, 48, 122], s: 1 }, { n: 'Disko', a: [-50, -50, 50, 50], s: 1 },
  { n: 'Kaktus', a: [0, -90, 0, 90], s: 1 }, { n: 'Angkat bahu', a: [-50, 35, -50, 35], s: 1 }, { n: 'Tunjuk langit', a: [-80, -84, 80, 84], s: 1 },
  { n: 'Teko', a: [-34, -150, 5, 60], s: 1 }, { n: 'Bintang', a: [40, 40, 40, 40], k: 'lebar', s: 1 },
  { n: 'Pemanah', a: [0, 0, 5, 172], s: 2 }, { n: 'Hormat', a: [-80, -84, 8, 145], s: 2 }, { n: 'Pesawat oleng', a: [22, 22, -22, -22], lean: 21, s: 2 },
  { n: 'Tertiup angin', a: [112, 100, 48, 52], lean: 20, s: 2 }, { n: 'Tendangan samping', a: [0, 0, 0, 0], k: 'kanan', s: 2 },
  { n: 'Kuda-kuda', a: [0, 90, 0, 90], k: 'lebar', s: 2 }, { n: 'Balet', a: [48, 122, 48, 122], k: 'kanan', s: 2 },
];
const POSE_ARMS = [[0, 0], [50, 50], [0, 90], [0, -90], [-34, -150], [-50, 35], [80, 84], [-80, -84], [48, 122], [-50, -50], [5, 60]], POSE_ODD = ['Robot rusak', 'Salah urat', 'Senam pagi', 'Kesemutan', 'Pose misterius'];
// Bentuk karakter pada mode ini: lebih mirip manusia, kepala lebih kecil dan lengan serta kaki lebih panjang. Satuan sebelum diperbesar 1,22.
const FIG = { head: .78, arm: 1.4, leg: 1.5, hip: .66, body: .86, size: 1.22, l1: .31 * 1.4, l2: .33 * 1.4 };
const poseRad = Math.PI / 180, poseDir = (e, d) => [e * Math.cos(d * poseRad), Math.sin(d * poseRad)];
const poseFlip = (p) => ({ ...p, a: [p.a[2], p.a[3], p.a[0], p.a[1]], lean: -(p.lean || 0), k: { kiri: 'kanan', kanan: 'kiri' }[p.k] || p.k });

// Siku dan pergelangan relatif ke bahu, panjang lengan = 1
const poseArm = (u, f) => [[u[0] * .48, u[1] * .48], [u[0] * .48 + f[0] * .52, u[1] * .48 + f[1] * .52]];
const poseGoal = (p, i) => poseArm(poseDir(i ? 1 : -1, p.a[i * 2]), poseDir(i ? 1 : -1, p.a[i * 2 + 1]));
const poseGap = (p, q) => Math.max(...[0, 1].map((i) => { const A = poseGoal(p, i), B = poseGoal(q, i); return Math.max(...[0, 1].map((k) => Math.hypot(A[k][0] - B[k][0], A[k][1] - B[k][1]))); }), Math.abs((p.lean || 0) - (q.lean || 0)) / 30, ...[0, 1].map((i) => Math.abs(poseLegs(p)[i] - poseLegs(q)[i]) / 35));

// Seberapa pas gerak pemain (rig) dengan pose. Nilai tiap bagian: 0 = tepat, 1 = batas lolos. ease > 1 lebih longgar.
function poseFit(p, rig, ease = 1) {
  const out = { arms: [9, 9], lean: 0, legs: [0, 0] }; if (!rig) return { ...out, err: 9, tip: 'Badan tidak terlihat' };
  out.arms = [0, 1].map((i) => { const r = rig.arms && rig.arms[i]; if (!r) return 9; const G = poseGoal(p, i), H = poseArm(r.u, r.f), d = (k) => Math.hypot(G[k][0] - H[k][0], G[k][1] - H[k][1]); return Math.max(d(0) / .27, d(1) / .46) / ease; });
  out.lean = Math.abs((rig.lean || 0) / poseRad - (p.lean || 0)) / 16 / ease;
  // Kaki dinilai dari bukaannya; dilewati kalau kamera tidak melihat kaki
  if (p.k && rig.legs) {
    const L = rig.legs.map((v) => v / poseRad), mid = (L[0] + L[1]) / 2, far = (v, g, b) => Math.max(0, (g - v) / (g - b / ease)), up = p.k === 'kiri' ? 0 : 1;
    out.legs = p.k === 'rapat' ? [0, 1].map(() => Math.max(0, mid - 4) / (11 * ease - 4)) : p.k === 'lebar' ? L.map((v) => Math.max(far(v, 22, 8), far(mid, 24, 12))) : L.map((v, i) => (i === up ? far(v, 32, 17) : Math.max(0, v - 4) / (14 * ease - 4)));
  }
  const arm = (i) => { const s = i ? 'kanan' : 'kiri'; return out.arms[i] > 7 && !(rig.arms && rig.arms[i]) ? 'Tangan ' + s + ' tidak terlihat' : 'Cek tangan ' + s; }, all = [[out.arms[0], arm(0)], [out.arms[1], arm(1)], [out.lean, p.lean ? 'Miringkan badan' : 'Tegakkan badan'], [Math.max(...out.legs), { rapat: 'Rapatkan kaki', lebar: 'Lebarkan kaki', kiri: 'Angkat kaki kiri', kanan: 'Angkat kaki kanan' }[p.k]]].sort((x, y) => y[0] - x[0]);
  return { ...out, err: all[0][0], tip: all[0][1] };
}
// Gerak buatan untuk peraga di lobi
function poseRig(p) {
  const v = (e, d) => [...poseDir(e, d), 0]; return { arms: [{ u: v(-1, p.a[0]), f: v(-1, p.a[1]) }, { u: v(1, p.a[2]), f: v(1, p.a[3]) }], yaw: 0, lean: (p.lean || 0) * poseRad, legs: (p.legs || poseLegs(p)).map((g) => g * poseRad) };
}

// Badan sebagai kumpulan batang membulat: [x0, y0, x1, y1, jari-jari, bagian]
function poseCaps(p) {
  const F = FIG, L = poseLegs(p).map((g) => g * poseRad), drop = F.hip * (1 - Math.cos(Math.min(...L))), t = -(p.lean || 0) * poseRad, by = F.body - drop, R = (x, y) => [x * Math.cos(t) - y * Math.sin(t), by + x * Math.sin(t) + y * Math.cos(t)];
  const out = [[...R(0, .02), ...R(0, .34), .35, 'b'], [...R(0, .82), ...R(0, .86), .35, 'h']];
  [-1, 1].forEach((e, i) => {
    const S = R(e * .36, .43), u = poseDir(e, p.a[i * 2]), f = poseDir(e, p.a[i * 2 + 1]), E = [S[0] + u[0] * F.l1, S[1] + u[1] * F.l1], W = [E[0] + f[0] * F.l2, E[1] + f[1] * F.l2]; out.push([...S, ...E, .1, 'a' + i], [...E, ...W, .1, 'a' + i], [...W, ...W, .13, 'a' + i]);
    const hx = e * .17, hy = F.hip - drop, k = .55, fx = hx + e * Math.sin(L[i]) * k, fy = hy - Math.cos(L[i]) * k; out.push([hx, hy, fx, fy, .12, 'l' + i], [fx, fy, fx, fy, .15, 'l' + i]);
  });
  return out;
}
// Garis tepi lubang: badan yang sedikit dilebarkan, ditelusuri dengan marching squares. Pulau di dalam lubang dibuang.
function poseHole(p, pad = .1, h = .045) {
  const C = poseCaps(p), dist = (x, y) => { let m = 9; for (const c of C) { const dx = c[2] - c[0], dy = c[3] - c[1], l = dx * dx + dy * dy, t = l ? Math.min(1, Math.max(0, ((x - c[0]) * dx + (y - c[1]) * dy) / l)) : 0, d = Math.hypot(x - c[0] - dx * t, y - c[1] - dy * t) - c[4]; if (d < m) m = d; } return m - pad; };
  const X0 = -1.75, Y0 = -.45, nx = Math.ceil(3.5 / h), ny = Math.ceil(3.2 / h), g = new Float32Array((nx + 1) * (ny + 1)); for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) g[j * (nx + 1) + i] = dist(X0 + i * h, Y0 + j * h) || 1e-6;
  const at = (i, j) => g[j * (nx + 1) + i], nxt = new Map(), pos = new Map();
  // titik potong pada sisi sel; kunci unik per sisi
  const H = (i, j) => { const k = 'h' + i + ',' + j; if (!pos.has(k)) { const a = at(i, j), b = at(i + 1, j); pos.set(k, [X0 + (i + a / (a - b)) * h, Y0 + j * h]); } return k; }, V = (i, j) => { const k = 'v' + i + ',' + j; if (!pos.has(k)) { const a = at(i, j), b = at(i, j + 1); pos.set(k, [X0 + i * h, Y0 + (j + a / (a - b)) * h]); } return k; };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = (at(i, j) < 0 ? 1 : 0) | (at(i + 1, j) < 0 ? 2 : 0) | (at(i + 1, j + 1) < 0 ? 4 : 0) | (at(i, j + 1) < 0 ? 8 : 0); if (!c || c === 15) continue;
    const B = () => H(i, j), T = () => H(i, j + 1), L = () => V(i, j), R = () => V(i + 1, j), E = { 1: [[B, L]], 2: [[R, B]], 3: [[R, L]], 4: [[T, R]], 5: [[B, R], [T, L]], 6: [[T, B]], 7: [[T, L]], 8: [[L, T]], 9: [[B, T]], 10: [[R, T], [L, B]], 11: [[R, T]], 12: [[L, R]], 13: [[B, R]], 14: [[L, B]] }[c]; for (const [a, b] of E) nxt.set(a(), b());
  }
  let best = [], area = 0; while (nxt.size) { const s = nxt.keys().next().value, l = []; let k = s; while (nxt.has(k)) { l.push(pos.get(k)); const q = nxt.get(k); nxt.delete(k); k = q; } let A = 0; l.forEach((a, i) => { const b = l[(i + 1) % l.length]; A += a[0] * b[1] - b[0] * a[1]; }); if (Math.abs(A) > area) { area = Math.abs(A); best = l; } }
  // buang titik yang nyaris segaris
  const thin = (l) => { if (l.length < 3) return l; const a = l[0], b = l[l.length - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6; let m = 0, k = 0; for (let i = 1; i < l.length - 1; i++) { const d = Math.abs((b[0] - a[0]) * (a[1] - l[i][1]) - (a[0] - l[i][0]) * (b[1] - a[1])) / L; if (d > m) { m = d; k = i; } } return m < .006 ? [a, b] : [...thin(l.slice(0, k + 1)).slice(0, -1), ...thin(l.slice(k))]; };
  const half = best.length >> 1; return [...thin(best.slice(0, half + 1)).slice(0, -1), ...thin([...best.slice(half), best[0]]).slice(0, -1)];
}
// Gambar kecil pose untuk papan pemain
function poseIcon(p) { return `<svg viewBox="-1.45 -2.5 2.9 2.62" aria-hidden="true">${poseCaps(p).map((c) => `<line x1="${c[0].toFixed(3)}" y1="${(-c[1]).toFixed(3)}" x2="${(c[2] + .0001).toFixed(4)}" y2="${(-c[3]).toFixed(3)}" stroke-width="${(c[4] * 2).toFixed(2)}" class="${c[5]}"/>`).join('')}</svg>`; }

const POSE_LIFE = 3, POSE_REST = { a: [-78, -78, -78, -78] };
class PoseGame {
  constructor(cb) { this.cb = cb; this.rnd = Math.random; this.start(1, { demo: true }); }
  // Waktu tempuh tembok ke-k, detik: makin lama makin singkat
  static time(k) { return Math.max(1.7, 6 * Math.pow(.94, k)); }
  static ease(k) { return Math.max(.92, 1.14 - .015 * k); }
  start(n, o = {}) {
    this.n = n; this.demo = !!o.demo; this.t = 0; this.k = 0; this.walls = []; this.phase = 'play'; this.wait = this.demo ? .4 : 3.3; this.say = 4; this.held = 0; this.lost = -1; this.last = []; this.legs = false;
    this.players = Array.from({ length: n }, () => ({ life: POSE_LIFE, ok: 0, sum: 0, run: 0, rig: null, seenT: 0, hist: [], fit: null, hitT: -9, passT: -9, bot: [...POSE_REST.a, 0, 4, 4], wrong: null }));
  }
  input() {} // ayunan, lompatan, dan tombol tidak dipakai: yang dinilai hanya posisi badan
  get wall() { return this.walls.find((w) => !w.judged) || null; }
  pick() {
    const k = this.k, r = this.rnd, prev = this.last[0], lv = k < 4 ? 0 : k < 9 ? 1 : 2; let p;
    for (let i = 0; i < 60; i++) {
      if (k > 11 && r() < .45) { const a = POSE_ARMS[r() * POSE_ARMS.length | 0], b = POSE_ARMS[r() * POSE_ARMS.length | 0]; if (a === b) continue; p = { n: POSE_ODD[r() * POSE_ODD.length | 0], a: [...a, ...b], s: 3 }; }
      else { const L = POSES.filter((q) => q.s <= lv && (this.legs || !q.k) && (lv < 2 || q.s || r() < .4)); p = L[r() * L.length | 0]; if (r() < .5) p = poseFlip(p); }
      // Kaki terlihat: tiap pose mendapat bentuk kaki. Melebar mulai tembok ke-4, angkat satu kaki mulai tembok ke-9.
      if (this.legs && !p.k) { const c = r(); p = { ...p, k: p.lean || k < 3 ? 'rapat' : c < .3 ? 'lebar' : k > 7 && c < .5 ? (c < .4 ? 'kiri' : 'kanan') : 'rapat' }; }
      if (!this.last.some((q) => q.n === p.n) && (!prev || poseGap(prev, p) > .55)) break;
    }
    this.last.unshift(p); this.last.length = Math.min(this.last.length, 4); return p;
  }
  launch() { const k = this.k, pose = this.pick(); this.k++; this.held = 0; for (const p of this.players) { p.hist = []; p.fit = null; p.wrong = this.demo && this.rnd() < .14 ? this.rnd() * POSES.length | 0 : null; } const w = { id: this.k, pose, T: this.demo ? 4.6 : PoseGame.time(k), ease: PoseGame.ease(k), u: 0, age: 0, judged: false, res: [] }; this.walls.push(w); this.cb('new', w); }
  // rigs: gerak tiap pemain (lihat rig.js), null kalau tidak terlihat kamera
  step(dt, rigs) {
    this.t += dt; if (this.demo) rigs = this.bots(dt); const P = this.players;
    P.forEach((p, i) => { p.rig = rigs[i] || null; if (p.rig) p.seenT = this.t; });
    for (const w of this.walls) { w.age += dt; if (w.judged) w.u += dt / w.T; } this.walls = this.walls.filter((w) => w.u < 1.55);
    if (this.phase !== 'play') return;
    // Pemain keluar dari pandangan kamera: tembok menunggu sebentar
    const gone = this.demo ? -1 : P.findIndex((p) => this.t - p.seenT > .6); if (gone !== this.lost) { this.lost = gone; this.cb('lost', gone); } if (gone >= 0 && this.held < 8) { this.held += dt; return; }
    const w = this.wall; if (!w) { this.wait -= dt; if (this.k === 0 && !this.demo && Math.ceil(this.wait) < this.say) { this.say = Math.ceil(this.wait); if (this.say > 0) this.cb('count', this.say); } if (this.wait <= 0) { this.legs = P.every((p) => p.rig && p.rig.legs); this.launch(); } return; }
    const u0 = w.u; w.u += dt / w.T; for (const q of [.7, .8, .9]) if (u0 < q && w.u >= q) this.cb('tick', q);
    for (const p of P) { p.fit = poseFit(w.pose, p.rig, w.ease); p.hist.push([this.t, p.fit]); while (p.hist.length && this.t - p.hist[0][0] > .35) p.hist.shift(); }
    if (w.u >= 1) this.judge(w);
  }
  // Yang dinilai adalah pose terbaik dalam 0,35 detik terakhir, supaya jeda kamera tidak merugikan pemain
  judge(w) {
    w.judged = true; const P = this.players;
    P.forEach((p, i) => {
      const b = p.hist.reduce((a, [, f]) => (!a || f.err < a.err ? f : a), null) || p.fit, ok = b.err <= 1; w.res[i] = ok;
      if (ok) { p.ok++; p.run++; p.sum += 1 - b.err / 2; p.passT = this.t; } else { p.life--; p.run = 0; p.hitT = this.t; } this.cb('wall', { i, ok, err: b.err, tip: b.tip, p, w });
    });
    this.wait = Math.max(.35, .95 - .03 * w.id);
    if (this.demo) { P.forEach((p) => { p.life = POSE_LIFE; }); return; }
    if (P.some((p) => p.life <= 0)) { this.phase = 'over'; let win = 0; if (this.n > 1) { const [a, b] = P; win = a.life > 0 ? 0 : b.life > 0 ? 1 : Math.abs(a.sum - b.sum) < .02 ? -1 : a.sum > b.sum ? 0 : 1; } this.cb('over', { w: win }); }
  }
  bots(dt) {
    const w = this.wall; return this.players.map((p, i) => { const g = w && w.age > .7 + i * .25 ? (p.wrong !== null ? POSES[p.wrong] : w.pose) : POSE_REST, to = [...g.a, g.lean || 0, ...poseLegs(g)]; p.bot = p.bot.map((v, k) => v + (to[k] - v) * (1 - Math.exp(-dt * 6))); return poseRig({ a: p.bot, lean: p.bot[4], legs: [p.bot[5], p.bot[6]] }); });
  }
}
if (typeof module !== 'undefined') module.exports = { KAKI, poseLegs, POSES, POSE_ARMS, FIG, poseFit, poseRig, poseCaps, poseHole, poseIcon, poseFlip, poseGap, PoseGame };
