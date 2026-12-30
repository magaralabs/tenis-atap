// Pedang Atap: duel orang pertama. Tiap tangan memegang benda (botol minum dan sejenisnya) yang menjadi pedang.
// Hitungan memakai layar tiap pemain: x kanan, y atas dari lantai, z ke depan (ke arah lawan), dalam meter. Kanan lawan = kiri kita.
const DUEL = { jarak: 2.5, darah: 100, menang: 2, detik: 60, siap: .8, lewat: 14, pj: [.98, 1.3], bahu: [.44, 1.57], l1: FIG.l1 * FIG.size, l2: FIG.l2 * FIG.size };
const ARAH = { atas: [0, -1], miringKiri: [-.74, -.67], miringKanan: [.74, -.67], kiri: [-1, -.06], kanan: [1, -.06] }; // arah tebasan dilihat penyerang
// Sikap jaga lawan komputer untuk tangan [kiri, kanan]: letak tangan dan arah pedang
const JAGA = {
  tegak: [[[-.44, 1.32, .55], [.18, .95, .25]], [[.44, 1.32, .55], [-.18, .95, .25]]], palangKiri: [[[-.55, 1.98, .5], [.97, .1, .25]], [[.46, 1.25, .55], [-.1, .97, .25]]], palangKanan: [[[-.46, 1.25, .55], [.1, .97, .25]], [[.55, 1.98, .5], [-.97, .1, .25]]],
  silang: [[[-.36, 1.28, .6], [.66, .7, .25]], [[.36, 1.28, .6], [-.66, .7, .25]]], turun: [[[-.62, .95, .45], [-.16, .3, .94]], [[.62, .95, .45], [.16, .3, .94]]],
};
const mati = (v, l) => { const s = Math.hypot(...v) || 1; return v.map((q) => q / s * (l || 1)); };

class PedangGame extends Ajang {
  make() {
    this.ronde = 0; this.antre = []; this.lewat = false; this.tungguT = 0; this.lambat = 0; this.players.forEach((p) => Object.assign(p, { menang: 0, kena: 0, tangkis: 0, siapT: 0, sat: 0, on: [true, true], H: [], D: [], T: [], V: [0, 0], VD: [[0, 0], [0, 0]], q: [[], []], gerakT: [-9, -9], tebasT: [-9, -9], arm: [true, true], off: 0, duck: 0, hilang: [0, 0] })); this.baru();
    if (!this.demo) this.phase = 'siap';
  }
  baru() { this.ronde++; this.disebut = false; this.rt = 0; this.sisa = DUEL.detik; this.st = 'aba'; this.stT = this.t; this.antre.length = 0; this.players.forEach((p) => { p.hp = p.hpTampil = DUEL.darah; p.ten = 100; p.tenT = -9; p.stun = -9; p.kenaT = -9; p.jatuh = 0; if (p.ai) this.otak(p, 'jaga', this.r(.9, 1.6)); }); }
  start(n, o) { super.start(n, o); if (!this.demo) { this.phase = 'siap'; this.cb('siap', null); } }
  // Tahap siap: semua pemain harus memegang benda di kedua tangan sebelum hitungan mundur
  step(dt, inp) {
    if (this.phase !== 'siap') return super.step(dt, inp); this.t += dt; let ok = true;
    this.players.forEach((p, i) => { const q = p.ai ? null : inp[i]; p.inp = q; p.rig = q ? q.rig || null : null; p.mv = q ? q.mv || null : null; if (p.ai || q) p.seenT = this.t; this.badan(p, dt); if (p.ai) return; const g = q && q.pg, both = !!g && (this.lewat ? true : g.satu ? g.t[0].ada || g.t[1].ada : g.t[0].ada && g.t[1].ada); p.siapT = both ? p.siapT + dt : 0; if (p.siapT < DUEL.siap) ok = false; });
    this.tungguT += dt; this.pikir(dt); if (ok) { this.phase = 'count'; this.wait = 3.3; this.say = 4; this.cb('pegang'); }
  }
  tanpaBenda() { this.lewat = true; }
  idle(dt) { this.players.forEach((p) => this.badan(p, dt)); }

  // Letak tangan dan pedang tiap pemain
  badan(p, dt) {
    const t = this.t, g = p.inp && p.inp.pg, r = p.rig; if (p.ai) return this.badanAi(p, dt);
    const k = 1 - Math.exp(-dt * 12); p.off += ((p.mv ? clamp(p.mv.x * .62, -.7, .7) : 0) - p.off) * k; p.duck += ((p.mv ? clamp((-p.mv.y - .12) * 1.9, 0, 1) : 0) - p.duck) * k; p.sat += ((g && g.satu ? 1 : 0) - p.sat) * (1 - Math.exp(-dt * 5)); p.satu = p.sat > .5;
    if (!r) { p.q.forEach((q) => { q.length = 0; }); return; } const R = rigPoints(r), fresh = r !== p.rigLama; p.rigLama = r; const dz = (a) => clamp(-(a.u[2] * DUEL.l1 + a.f[2] * DUEL.l2), -.2, 1);
    const ar = [0, 1].map((j) => { const a = r.arms[j]; return a ? { h: [R.arms[j][2][0], R.arms[j][2][1], Math.max(.25, dz(a))], e: [R.arms[j][1][0], R.arms[j][1][1], clamp(-a.u[2] * DUEL.l1, -.2, .6)], d: this.lewat && !(g && g.t[j].ada) ? mati([a.f[0], a.f[1] + .35, .3]) : g ? g.t[j].d : [0, .94, .34] } : null; });
    if (p.satu && ar[0] && ar[1]) { const A = g && g.t[0].e > g.t[1].e * 1.6 ? 0 : g && g.t[1].e > g.t[0].e * 1.6 ? 1 : -1, d = A >= 0 ? ar[A].d : mati(ar[0].d.map((v, c) => v + ar[1].d[c])), m = ar[0].h.map((v, c) => (v + ar[1].h[c]) / 2); ar[0].d = ar[1].d = d; p.H[0] = m; p.D[0] = d; ar[1].h = m.map((v, c) => v + d[c] * .16); ar[0].h = m; }
    ar.forEach((a, j) => {
      const ada = this.lewat || !g || g.t[j].ada || (p.satu && (g.t[0].ada || g.t[1].ada)); p.hilang[j] = ada ? 0 : p.hilang[j] + dt; const on = ada || p.hilang[j] < .8; if (on !== p.on[j]) { p.on[j] = on; if (this.phase === 'play') this.cb(on ? 'pungut' : 'lepas', { i: p.i, j }); }
      if (!a) return; p.H[j] = a.h; p.E = p.E || []; p.E[j] = a.e; p.D[j] = a.d; if (fresh) this.catat(p, j, t);
    }); this.ujung(p);
  }
  ujung(p) { for (const j of [0, 1]) if (p.H[j]) { const L = DUEL.pj[p.satu ? 1 : 0]; p.T[j] = p.H[j].map((v, c) => v + p.D[j][c] * L); } }
  // Kecepatan dihitung dari tangan; putaran pedang ikut dihitung paling banyak secepat tangannya, supaya bacaan sudut yang meloncat tidak menjadi tebasan
  catat(p, j, t) {
    const q = p.q[j], h = p.H[j], d = p.D[j]; if (q.length && t - q[q.length - 1].t > .25) q.length = 0; q.push({ t, x: h[0], y: h[1], z: h[2], a: d[0], b: d[1] }); while (q.length > 2 && t - q[0].t > .3) q.shift(); const n = q.length; if (n < 3) { p.V[j] = 0; return; }
    const A = q[n - 1], B = q[n - 2], C = q[n - 3], dt = Math.max(.02, A.t - C.t), vx = (A.x - C.x) / dt, vy = (A.y - C.y) / dt, vz = (A.z - C.z) / dt, sama = (A.x - B.x) * (B.x - C.x) + (A.y - B.y) * (B.y - C.y) > 0, v = Math.hypot(vx, vy, vz * .5) * (sama ? 1 : .5); let wx = (A.a - C.a) * .55 / dt, wy = (A.b - C.b) * .55 / dt; const w = Math.hypot(wx, wy), m = Math.min(1, v / (w || 1)); wx *= m; wy *= m;
    p.V[j] = v + w * m * .6; const X = vx + wx * .7, Y = vy + wy * .7, l = Math.hypot(X, Y) || 1; p.VD[j] = [X / l, Y / l]; p.Vh = v; if (p.V[j] > 2) p.gerakT[j] = t; this.deteksi(p, j, t, v);
  }
  deteksi(p, j, t, v) {
    if (p.satu && j === 0) return; const s = p.V[j], q = p.q[j], [dx, dy] = p.VD[j]; if (!p.arm[j]) { if (s < 2.9 || t - p.tebasT[j] > .55) p.arm[j] = true; return; } if (this.phase !== 'play' || this.st !== 'main' || !p.on[j] || t - p.stun < p.stunL || t - Math.max(...p.tebasT) < .2) return;
    // Harus menuju badan lawan: dari titik mulai, garis gerakannya lewat dekat dada
    const a = q[Math.max(0, q.length - 5)], cx = -a.x - a.a * .4, cy = 1.55 - a.y - a.b * .4, maju = cx * dx + cy * dy, lewat = Math.abs(cx * dy - cy * dx), naik = (dy > .5 ? 1.35 : 1) * (t - p.tebasT[j] < .8 ? 1.3 : 1); if (s < 5.4 * naik || v < 2.7 * naik || (maju < .05 && Math.hypot(cx, cy) > .5) || lewat > .95) return;
    this.tebas(p, j, [dx, dy], clamp((s - 5) / 9, 0, 1));
  }
  tebas(p, j, d, pw) { const L = this.players[1 - p.i], big = !!p.satu, cost = big ? 21 : 16, lemah = p.ten < cost * .6; p.arm[j] = false; p.tebasT[j] = this.t; this.pakai(p, cost); const s = { i: p.i, j, d, pw, big, lemah, at: this.t + .09, t: this.t }; this.antre.push(s); this.cb('tebas', s); if (L && L.ai) this.tanggap(L, s); return s; }
  pakai(p, n) { p.ten = Math.max(0, p.ten - n); p.tenT = this.t; }

  // Apakah pedang pemain p menahan tebasan arah d (dilihat dari layar p)? Pedangnya harus di sisi datangnya tebasan dan melintang terhadap arahnya.
  tahan(p, d) {
    let best = null; const E = [-d[0] * .52, 1.55 - d[1] * .56]; for (const j of [0, 1]) { if (!p.on[j] || !p.T[j] || (p.satu && j) || this.t - p.tebasT[j] < .22) continue; const a = p.H[j], b = p.T[j], x = p.D[j][0], y = p.D[j][1], l = Math.hypot(x, y); if (l < .58) continue; const s = Math.abs(d[0] * y - d[1] * x) / l, r = segDist(E[0], E[1], a, b); if (s < .6 || r > (p.satu ? .62 : .52)) continue; if (!best || s > best.s) best = { j, s, r }; } return best;
  }
  selesaikan(s) {
    const A = this.players[s.i], B = this.players[1 - s.i], d = [-s.d[0], s.d[1]], at = { i: B.i, by: A.i, d, j: s.j, big: s.big }; if (this.st !== 'main') return;
    if (!A.ai && !s.ulang) { const v = A.VD[s.j]; if (A.V[s.j] > 3 && v[0] * s.d[0] + v[1] * s.d[1] > .4) { d[0] = -(s.d[0] + v[0]) / 2; d[1] = (s.d[1] + v[1]) / 2; const l = Math.hypot(...d) || 1; d[0] /= l; d[1] /= l; s.d = [-d[0], d[1]]; } }
    // Kedua pedang beradu di tengah
    const L = this.antre.find((q) => q !== s && q.i !== s.i && Math.abs(q.t - s.t) < .15); if (L) { this.antre.splice(this.antre.indexOf(L), 1); this.pakai(A, 4); this.pakai(B, 4); if (B.ai) this.otak(B, 'pulih', .35); if (A.ai) this.otak(A, 'pulih', .35); return this.cb('adu', at); }
    // Menghindar: badan bergeser menjauhi jalur tebasan, atau menunduk dari tebasan mendatar
    const sisi = Math.abs(B.off) > .34 && (Math.abs(s.d[1]) > .6 || Math.sign(d[0]) === Math.sign(B.off)), bawah = B.duck > .5 && Math.abs(d[1]) < .35; if (sisi || bawah) return this.cb('luput', at);
    const beku = this.t - B.stun < B.stunL, T = beku ? null : B.ai ? this.t < B.o.sigap ? { j: B.o.sj, s: 1 } : B.o.st === 'jaga' ? this.tahan(B, d) : null : this.tahan(B, d);
    if (T) {
      const pas = B.ai ? this.t < B.o.sigap && this.rnd() < B.ai.react * 1.4 : this.t - B.gerakT[T.j] < .3 && this.t - B.gerakT[T.j] > .02, cost = (9 + s.pw * 7) * (s.big ? 1.4 : 1) * (1 + 1.5 * (1 - T.s)) * (B.satu ? .75 : 1) * (pas ? .2 : 1); at.j2 = T.j; at.pas = pas; B.tangkis++; B.tahanT = this.t;
      if (B.ten < cost) { this.pakai(B, 100); this.beku(B, 1.1); this.cb('patah', at); return; } this.pakai(B, cost); if (!pas && !B.ai) { at.tembus = Math.round((8 + 7 * s.pw) * .22 * (s.big ? 1.45 : 1)); B.hp = Math.max(1, B.hp - at.tembus); } if (pas) { this.beku(A, .85); } else if (A.ai) this.otak(A, 'pulih', this.r(.5, .8)); return this.cb('tangkis', at);
    }
    let dmg = (8 + 7 * s.pw) * (s.big ? 1.45 : 1) * (s.lemah ? .45 : 1) * (beku ? 1.35 : 1); if (s.d[1] < -.85) dmg *= 1.15; if (A.ai && !this.demo) dmg *= [.9, 1.65, 1.25][FOES.indexOf(A.ai)] || 1; if (B.ai && !this.demo) dmg *= [1, .8, .8][FOES.indexOf(B.ai)] || 1;
    B.hp = Math.max(0, B.hp - dmg); B.kenaT = this.t; A.kena++; at.dmg = dmg; at.beku = beku; if (B.ai) { const lv = Math.max(0, FOES.indexOf(B.ai)); B.o.sakit = (B.o.sakit || 0) + 1; B.o.balas = this.rnd() < [.45, .7, .9][lv]; if (B.o.st !== 'tebas' && !(B.o.st === 'angkat' && this.rnd() < [.15, .5, .75][lv])) this.otak(B, 'pulih', this.r(.2, .4)); } if (A.ai) A.o.sakit = 0; this.cb('kena', at); if (B.hp <= 0) this.tutup(A.i);
  }
  beku(p, s) { p.stun = this.t; p.stunL = s; if (p.ai) this.otak(p, 'pulih', s + .1); }
  tutup(w) { this.st = 'usai'; this.stT = this.t; this.rw = w; this.lambat = .8; if (w >= 0) { this.players[w].menang++; this.players[1 - w].jatuh = this.t; } this.cb('ronde-usai', { w, habis: w >= 0 && this.players[1 - w].hp > 0 }); }

  play(dt) {
    if (this.lambat > 0) { this.lambat -= dt; dt *= .35; } const P = this.players; P.forEach((p) => { this.badan(p, dt); p.hpTampil += (p.hp - p.hpTampil) * (1 - Math.exp(-dt * 3)); if (this.t - p.tenT > .55) p.ten = Math.min(100, p.ten + dt * (p.satu ? 20 : 24)); });
    const u = this.t - this.stT; if (this.st === 'aba') { if (!this.disebut) { this.disebut = true; this.cb('ronde', this.ronde); } if (u > (this.demo ? .3 : 1.5)) { this.st = 'main'; this.stT = this.t; this.cb('mulai'); } }
    else if (this.st === 'main') { const a = Math.ceil(this.sisa); this.sisa -= dt; const b = Math.ceil(this.sisa); if (b !== a && b >= 0) this.cb('sec', b); this.antre.filter((s) => this.t >= s.at).forEach((s) => { const k = this.antre.indexOf(s); if (k < 0) return; this.selesaikan(s); const m = this.antre.indexOf(s); if (m >= 0) this.antre.splice(m, 1); }); if (this.st === 'main' && this.sisa <= 0) { const [a1, b1] = P; if (Math.abs(a1.hp - b1.hp) > .5) this.tutup(a1.hp > b1.hp ? 0 : 1); else if (this.sisa < -20) this.tutup(-1); } }
    else if (u > 2.9) { const w = P.findIndex((p) => p.menang >= DUEL.menang); if (w >= 0) return this.end(w); if (this.ronde >= 5) return this.end(P[0].menang === P[1].menang ? -1 : P[0].menang > P[1].menang ? 0 : 1); this.baru(); }
    this.pikir(dt);
  }

  // --- lawan komputer
  otak(p, st, l) { const o = p.o || (p.o = { h: [0, 1].map((j) => JAGA.tegak[j][0].slice()), d: [0, 1].map((j) => JAGA.tegak[j][1].slice()), sigap: -9 }); o.st = st; o.at = this.t; o.l = l; if (st === 'jaga') { const lv = Math.max(0, FOES.indexOf(p.ai)), L = lv === 0 ? ['turun', 'tegak', 'turun', 'palangKiri', 'palangKanan'] : lv === 1 ? ['turun', 'tegak', 'palangKiri', 'palangKanan', 'silang'] : ['tegak', 'palangKiri', 'palangKanan', 'silang', 'silang']; o.jaga = L[Math.floor(this.rnd() * L.length)]; } }
  siasat(p) { const lv = Math.max(0, FOES.indexOf(p.ai)); return { siap: [.98, .74, .54][lv], jeda: [[1, 1.9], [.5, 1.05], [.25, .8]][lv], celah: [.35, .6, .85][lv], pulih: [[.8, 1.1], [.55, .85], [.38, .6]][lv], tahan: [.15, .34, .5][lv], belajar: [.05, .12, .18][lv], beruntun: [0, .25, .45][lv] }; }
  // Tangkisan mendadak saat pemain menebas: hanya kalau tidak sedang menyerang atau goyah
  tanggap(p, s) { const o = p.o, S = this.siasat(p); if ((o.st !== 'jaga' && o.st !== 'pulih') || this.t - p.stun < p.stunL || this.rnd() > (S.tahan * (o.st === 'pulih' ? .6 : 1) + Math.min(3, o.sakit || 0) * S.belajar) * (p.ten > 25 ? 1 : .4)) return; o.sakit = 0; const d = [-s.d[0], s.d[1]]; o.sigap = this.t + .26; o.sj = d[0] > .2 ? 0 : d[0] < -.2 ? 1 : this.rnd() < .5 ? 0 : 1; o.sd = d; }
  pikir() {
    for (const p of this.players) {
      if (!p.ai || !p.o) continue; const o = p.o, u = this.t - o.at, S = this.siasat(p), L = this.players[1 - p.i] || p, beku = this.t - p.stun < p.stunL; if (this.phase !== 'play' || this.st !== 'main') { if (o.st !== 'jaga') this.otak(p, 'jaga', this.r(...S.jeda)); o.at = this.t; continue; }
      if (o.st === 'jaga' && u > o.l && !beku && p.ten > 22) { // pilih arah yang tidak terjaga
        const K = Object.keys(ARAH), buka = K.filter((k) => !this.tahan(L, [-ARAH[k][0], ARAH[k][1]])), k = buka.length && this.rnd() < S.celah ? buka[Math.floor(this.rnd() * buka.length)] : K[Math.floor(this.rnd() * K.length)]; o.arah = ARAH[k]; o.j = o.arah[0] < -.1 ? 1 : o.arah[0] > .1 ? 0 : this.rnd() < .6 ? 1 : 0; this.otak(p, 'angkat', S.siap * this.r(.9, 1.15)); this.cb('awas', { i: L.i, by: p.i, j: o.j, d: [-o.arah[0], o.arah[1]], l: o.l });
      } else if (o.st === 'angkat' && u > o.l) { this.otak(p, 'tebas', .34); this.tebas(p, o.j, o.arah, this.r(.3, .8)); } else if (o.st === 'tebas' && u > o.l) { if (this.rnd() < S.beruntun && p.ten > 40) { this.otak(p, 'jaga', .05); } else this.otak(p, 'pulih', this.r(...S.pulih)); } else if (o.st === 'pulih' && u > o.l) { this.otak(p, 'jaga', o.balas ? this.r(.05, .4) : this.r(...S.jeda)); o.balas = false; }
      else if (o.st === 'jaga' && !o.gantiT) o.gantiT = this.t + this.r(.8, 1.8); if (o.st === 'jaga' && this.t > o.gantiT) { const at = o.at, l = o.l; this.otak(p, 'jaga', l); o.at = at; o.gantiT = this.t + this.r(.8, 1.8); }
    }
  }
  badanAi(p, dt) {
    const o = p.o, t = this.t, u = t - o.at, beku = t - p.stun < p.stunL, kalah = p.jatuh && t - p.jatuh < 9, goal = [0, 1].map((j) => { const G = JAGA[beku || kalah || o.st === 'pulih' ? 'turun' : o.jaga || 'tegak'][j]; return [G[0].slice(), G[1].slice(), 9]; });
    goal.forEach((g, j) => { g[0][0] += Math.sin(t * 2.1 + j * 2 + p.i) * .035; g[0][1] += Math.sin(t * 2.9 + j + p.i) * .03; });
    if ((o.st === 'angkat' || o.st === 'tebas') && !beku) { const d = o.arah, j = o.j, e = j ? 1 : -1; if (o.st === 'angkat') { const w = clamp(u / Math.max(.2, o.l * .6), 0, 1), s = Math.sin(t * 40) * .012 * w; goal[j] = [[clamp(e * .3 - d[0] * .55, -1, 1) + s, clamp(1.6 - d[1] * .62, 1.2, 2.3), .15], mati([-d[0] * .75 + e * .15, -d[1] * .5 + .45, -.25]), 11]; } else { const w = clamp(u / .16, 0, 1); goal[j] = [[clamp(e * .25 + d[0] * .5 * w, -.9, .9), 1.55 + d[1] * .45 * w, .85], mati([d[0] * (.2 + w), d[1] * (.2 + w) + .1, .75]), 30]; } }
    if (t < o.sigap && o.sd) { const d = o.sd, j = o.sj; goal[j] = [[-d[0] * .45 + (Math.abs(d[1]) > .6 ? (j ? .45 : -.45) : 0), 1.5 - d[1] * .42 - (Math.abs(d[1]) > .6 ? 0 : .4), .65], Math.abs(d[1]) > .6 ? [j ? -.96 : .96, .1, .25] : [.05, .96, .25], 34]; }
    goal.forEach((g, j) => { const k = 1 - Math.exp(-dt * g[2]); o.h[j] = o.h[j].map((v, c) => v + (g[0][c] - v) * k); o.d[j] = mati(o.d[j].map((v, c) => v + (g[1][c] - v) * k)); p.H[j] = o.h[j]; p.D[j] = o.d[j]; }); p.off += ((Math.sin(t * .8 + p.i * 2) * .1) - p.off) * (1 - Math.exp(-dt * 3)); p.on[0] = p.on[1] = true; p.show = this.lengan(p); this.ujung(p);
  }
  // Dua ruas lengan dari letak tangan yang diinginkan
  lengan(p) {
    const { l1, l2, bahu } = DUEL, arms = [0, 1].map((j) => { const e = j ? 1 : -1, S = [e * bahu[0], bahu[1], 0], T = p.H[j], v = T.map((q, c) => q - S[c]), D = clamp(Math.hypot(...v), .2, (l1 + l2) * .985), n = mati(v), a = (l1 * l1 - l2 * l2 + D * D) / (2 * D), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)); let b = (p.tekuk && p.tekuk[j]) || [e * .7, -1, -.25]; const k = b[0] * n[0] + b[1] * n[1] + b[2] * n[2]; b = mati(b.map((q, c) => q - n[c] * k)); const E = n.map((q, c) => q * a + b[c] * h), F = n.map((q, c) => q * D - E[c]), z = (q) => { const w = mati(q); return [w[0], w[1], -w[2]]; }; p.E = p.E || []; p.E[j] = E.map((q, c) => q + S[c]); return { u: z(E), f: z(F) }; }); return { arms, lean: 0, yaw: 0, main: 1, legs: null };
  }
}

// Panggung: kamera di mata tiap pemain. Badan sendiri disembunyikan dari kameranya sendiri (lapisan 1 dan 2), kedua tangan dan pedangnya digambar terpisah.
class PedangStage extends Panggung {
  get jarak() { return DUEL.jarak; }
  paint(p, x, k, ky, X, Y) {
    x.fillStyle = p.court; x.fillRect(X(-7), Y(-17.5), 14 * k, 35 * ky); const O = (r, c) => { x.fillStyle = c; x.beginPath(); x.ellipse(X(0), Y(0), r * k, r * ky, 0, 0, 7); x.fill(); };
    O(4.3, '#fff4d6'); O(4.12, '#a3271d'); O(3.7, '#fff4d6'); O(3.58, '#c9964a'); x.save(); x.beginPath(); x.ellipse(X(0), Y(0), 3.58 * k, 3.58 * ky, 0, 0, 7); x.clip(); for (let i = -9; i < 9; i++) { x.fillStyle = ['#c08c40', '#cf9f56', '#b88338', '#c79348'][(i * 7 + 70) % 4]; x.fillRect(X(i * .42), Y(-3.7), .42 * k, 7.4 * ky); x.fillStyle = '#7c5420'; x.fillRect(X(i * .42), Y(-3.7), .025 * k, 7.4 * ky); for (let j = -3; j < 4; j++) x.fillRect(X(i * .42), Y(j * 1.3 + (i % 3) * .42), .42 * k, .025 * ky); } x.restore();
    for (const z of [-1, 1]) { x.fillStyle = '#fff4d6'; x.fillRect(X(-.6), Y(z * DUEL.jarak / 2 - .04), 1.2 * k, .08 * ky); } x.strokeStyle = '#fff4d6'; x.lineWidth = .07 * k; x.beginPath(); x.ellipse(X(0), Y(0), .55 * k, .55 * ky, 0, 0, 7); x.stroke();
  }
  raw(c, o = {}) { const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...o }); m.userData.raw = 1; return m; }
  // Golok panjang: gagang di titik nol, bilah ke +y
  pedang(i, big) {
    const W = this.W, g = new THREE.Group(), L = DUEL.pj[big ? 1 : 0], w = big ? 1.35 : 1, s = new THREE.Shape(); s.moveTo(-.028 * w, .1); s.lineTo(.03 * w, .1); s.quadraticCurveTo(.05 * w, L * .55, .062 * w, L * .8); s.quadraticCurveTo(.05 * w, L * .95, -.012 * w, L); s.quadraticCurveTo(-.052 * w, L * .8, -.03 * w, L * .45); s.lineTo(-.028 * w, .1);
    const geo = new THREE.ExtrudeGeometry(s, { depth: .008, bevelEnabled: true, bevelSize: .012 * w, bevelThickness: .012 * w, bevelSegments: 1, curveSegments: 10 }); geo.translate(0, 0, -.004); W.kid = 'pedang'; W.kind = 'bilah'; const mb = W.m('#c4d3dc', { roughness: .32, metalness: .08, flatShading: true, emissive: '#5d6b75', emissiveIntensity: .42 }), alur = W.m('#8fa3b0', { roughness: .4, metalness: .08 }); W.kind = 'emas'; const gold = W.m('#d99a14', { roughness: .3, metalness: .12 }); W.mesh(geo, mb, 0, 0, 0, g); W.mesh(new THREE.BoxGeometry(.012, L * .5, .034), alur, .004, .12 + L * .27, 0, g, false);
    W.mesh(new THREE.TorusGeometry(.062 * w, .02, 8, 20).rotateX(Math.PI / 2).scale(1.5, 1, .8), gold, 0, .09, 0, g); W.mesh(new THREE.SphereGeometry(.036 * w, 12, 10), gold, 0, big ? -.36 : -.15, 0, g); W.kind = 'kain'; const col = i ? '#d8322a' : '#0f9d94', gl = big ? .42 : .22; W.mesh(new THREE.CylinderGeometry(.026 * w, .03 * w, gl, 12), '#3a2018', 0, .09 - gl / 2, 0, g); for (let q = 0; q < (big ? 6 : 3); q++) W.mesh(new THREE.TorusGeometry(.03 * w, .008, 6, 14).rotateX(Math.PI / 2 + .35), col, 0, .05 - q * .065, 0, g, false); const t = W.mesh(new THREE.ConeGeometry(.03, .15, 8), col, 0, (big ? -.36 : -.15) - .1, 0, g); t.rotation.x = .15; W.kind = W.kid = ''; return g;
  }
  pita(c) { const g = new THREE.BufferGeometry(), N = 12; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 8), 4)); const I = []; for (let k = 0; k < N - 1; k++) I.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); g.setIndex(I); const o = new THREE.Mesh(g, this.raw('#ffffff', { vertexColors: true })); o.frustumCulled = false; o.renderOrder = 6; o.visible = false; return { o, g, N, c, h: [] }; }
  // on: sedang menebas. a, b: pangkal dan ujung bilah
  tarik(q, t, a, b, v) { const h = q.h; if (h.length && t < h[h.length - 1].t) h.length = 0; h.push({ t, a, b, v }); while (h.length && t - h[0].t > .16) h.shift(); const L = h.slice(-q.N), pos = q.g.attributes.position, col = q.g.attributes.color; q.o.visible = L.length > 2 && L.some((e) => e.v > 0); if (!q.o.visible) return; for (let k = 0; k < q.N; k++) { const e = L[Math.min(k, L.length - 1)], al = e.v * (k + 1) / q.N * clamp(1.1 - (t - e.t) / .16, 0, 1); pos.setXYZ(k * 2, ...e.a); pos.setXYZ(k * 2 + 1, ...e.b); col.setXYZW(k * 2, ...q.c, 0); col.setXYZW(k * 2 + 1, ...q.c, al * .75); } pos.needsUpdate = col.needsUpdate = true; }
  build(G) {
    const W = this.W, V = THREE.Vector3; this.lapis = (o, l) => o.traverse((q) => q.layers.set(l));
    // umbul-umbul di sekeliling gelanggang, gong, dan rak pedang
    const cols = ['#d8322a', '#f0a800', '#0f8f86', '#7a3fa0', '#2f8f3a', '#e0601a']; this.umbul = []; for (let i = 0; i < 10; i++) { const a = (i + .5) / 10 * 6.283, x = Math.sin(a) * 7, z = Math.cos(a) * 8.6; W.kind = 'kayu'; const c = new THREE.CatmullRomCurve3([[0, 0, 0], [0, 1.7, 0], [.06, 3.1, 0], [.5, 4.1, 0], [1.05, 4.2, 0]].map((q) => new V(...q))), g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = -a + (i % 2 ? .5 : -.5); G.add(g); W.mesh(new THREE.TubeGeometry(c, 16, .035, 6), '#b98a3a', 0, 0, 0, g); W.kind = 'kain'; W.kid = 'umbul'; const f = new THREE.PlaneGeometry(.62, 2.9, 3, 12); const at = f.attributes.position; for (let v = 0; v < at.count; v++) { const y = (1.45 - at.getY(v)) / 2.9; at.setX(v, at.getX(v) * (1 - y * .75) + .36); } f.translate(0, 2.15, 0); f.computeVertexNormals(); const m = W.mesh(f, W.m(cols[i % 6], { side: THREE.DoubleSide, roughness: .9 }), 0, 0, 0, g); m.userData.b = at.array.slice(); m.userData.k = i; this.umbul.push(m); W.kid = W.kind = ''; }
    for (const s of [-1, 1]) { const g = new THREE.Group(); g.position.set(s * 5.7, 0, -s * 1.6); g.rotation.y = -s * 1.2; G.add(g); W.kind = 'kayu'; for (const e of [-1, 1]) W.mesh(new THREE.BoxGeometry(.12, 1.9, .12), '#7c3a1c', e * .8, .95, 0, g); W.mesh(new THREE.BoxGeometry(2, .14, .16), '#8f4522', 0, 1.9, 0, g); W.mesh(new THREE.BoxGeometry(1.9, .1, .3), '#7c3a1c', 0, .08, 0, g); W.kind = 'emas'; if (s > 0) { const d = W.mesh(new THREE.CylinderGeometry(.6, .6, .1, 32).rotateX(Math.PI / 2), W.m('#c98a18', { roughness: .35, metalness: .12 }), 0, 1.1, 0, g); W.mesh(new THREE.SphereGeometry(.17, 18, 12), W.m('#e3a728', { roughness: .3, metalness: .12 }), 0, 0, .05, d); W.mesh(new THREE.TorusGeometry(.58, .04, 8, 32), '#9c6510', 0, 0, .05, d); this.gong = d; } else for (let q = 0; q < 4; q++) { const w = this.pedang(q % 2, q === 3); w.position.set(-.6 + q * .4, .5, .06); w.rotation.z = .12; g.add(w); } }
    // milik tiap pemain: pedang di dunia (untuk lawan) dan pemandangan orang pertama
    this.dunia = [0, 1].map((i) => [0, 1].map((j) => { const s = this.pedang(i, false), b = j ? null : this.pedang(i, true); G.add(s); if (b) G.add(b); return { s, b }; })); this.pandang = [0, 1].map((i) => {
      const g = new THREE.Group(); G.add(g); const hand = [0, 1].map((j) => { const s = this.pedang(i, false), b = j ? null : this.pedang(i, true); g.add(s); if (b) g.add(b); W.kid = 'tangan'; const mk = W.m('#ffffff', { roughness: .8 }), mc = W.m(i ? '#d8322a' : '#0f9d94', { roughness: .9 }); W.kid = ''; const arm = W.mesh(new THREE.CylinderGeometry(.05, .068, 1, 14).translate(0, .5, 0), mk, 0, 0, 0, g), palm = W.mesh(new THREE.SphereGeometry(.068, 16, 12).scale(1, 1.05, 1), mk, 0, 0, 0, g), cuff = W.mesh(new THREE.TorusGeometry(.058, .02, 8, 20).rotateX(Math.PI / 2), mc, 0, 0, 0, g), f = [0, 1, 2].map((q) => W.mesh(new THREE.SphereGeometry(.03, 10, 8).scale(1.5, .8, 1), mk, 0, 0, 0, g)); return { s, b, arm, palm, cuff, f, mk, kick: 0 }; });
      const merah = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.raw('#ff1a1a', { opacity: 0, depthTest: false })); merah.renderOrder = 9; g.add(merah); const a = new THREE.Shape(); a.moveTo(-.62, -.02); a.quadraticCurveTo(0, .1, .36, .05); a.lineTo(.34, .15); a.lineTo(.66, 0); a.lineTo(.34, -.15); a.lineTo(.36, -.05); a.quadraticCurveTo(0, .0, -.62, -.02); const panah = new THREE.Mesh(new THREE.ShapeGeometry(a, 10), this.raw('#ff3a1a', { opacity: 0, depthTest: false })); panah.renderOrder = 8; g.add(panah);
      const l = new THREE.Shape(); l.moveTo(-1, 0); l.quadraticCurveTo(0, .055, 1, 0); l.quadraticCurveTo(0, -.055, -1, 0); const luka = new THREE.Mesh(new THREE.ShapeGeometry(l, 14), this.raw('#fff1e0', { opacity: 0, depthTest: false })); luka.renderOrder = 10; g.add(luka); const pita = [0, 1].map(() => { const q = this.pita(i ? [1, .8, .7] : [.75, 1, .97]); g.add(q.o); return q; }); return { g, hand, merah, panah, luka, pita };
    });
    this.jejak = [0, 1].map((i) => [0, 1].map(() => { const q = this.pita(i ? [1, .45, .35] : [.45, 1, .92]); G.add(q.o); return q; }));
    const st = new THREE.Shape(); for (let i = 0; i < 18; i++) { const r = i % 2 ? .42 : 1 - (i % 4) * .1, a = i / 18 * 6.283; st[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } this.bintang = [0, 1].map(() => { const g = new THREE.Group(); for (const [c, s, z] of [['#ff7a1a', 1, 0], ['#ffe14a', .72, .01], ['#ffffff', .4, .02]]) { const m = new THREE.Mesh(new THREE.ShapeGeometry(st), this.raw(c, { depthTest: false })); m.scale.setScalar(s); m.position.z = z; m.renderOrder = 7 + z * 10; g.add(m); } g.visible = false; g.userData.t = 9; G.add(g); return g; });
    this.api = Array.from({ length: 44 }, (_, i) => { const o = new THREE.Mesh(new THREE.BoxGeometry(.01, .06, .01), this.raw(i % 3 ? '#ffe89a' : '#ffffff', { transparent: false, depthWrite: true })); o.visible = false; o.userData.l = 0; G.add(o); return o; }); this.ap = 0; this.fx = [0, 1].map(() => ({ merah: 0, luka: 9, goyang: 0, awas: null }));
  }
  clear() { if (!this.fx) return; this.fx.forEach((f) => { f.merah = 0; f.luka = 9; f.goyang = 0; f.awas = null; }); this.jejak.flat().concat(this.pandang.flatMap((q) => q.pita)).forEach((q) => { q.h.length = 0; q.o.visible = false; }); this.api.forEach((o) => { o.visible = false; o.userData.l = 0; }); this.bintang.forEach((o) => { o.visible = false; o.userData.t = 9; }); }
  show(on, n) { super.show(on, n); if (!on) this.W.players.forEach((P) => P && this.lapis(P.g, 0)); }
  percik(p, n, v = 3) { for (let i = 0; i < n; i++) { const o = this.api[this.ap++ % this.api.length], a = Math.random() * 6.283, b = Math.random() * 2 - 1, s = v * (.4 + Math.random()); o.userData = { l: .22 + Math.random() * .2, v: [Math.cos(a) * s, b * s + 1, Math.sin(a) * s] }; o.position.set(...p); o.visible = true; } }
  // Titik temu di dunia: di depan pemain i, pada letak x, y layarnya
  titik(i, x, y, z) { const s = i ? -1 : 1; return [s * x, y, s * (this.jarak / 2 - z)]; }
  kejadian(k, d) {
    const f = this.fx; if (k === 'awas') f[d.i].awas = { d: d.d, t: 0, l: d.l, by: d.by }; if (k === 'tebas') { const a = f[1 - d.i].awas; if (a) a.lepas = 0; }
    if (k === 'kena') { const F = f[d.i]; F.merah = 1; F.luka = 0; F.arah = d.d; F.goyang = 1; F.awas = null; const s = this.bintang[d.i]; s.position.set(...this.titik(d.i, -d.d[0] * .12, 1.55, .45)); s.userData = { t: 0, r: .3 + d.dmg * .016 }; s.rotation.z = Math.random() * 6; this.percik(this.titik(d.i, 0, 1.5, .5), 7, 2.4); }
    if (k === 'tangkis' || k === 'patah' || k === 'adu') { this.percik(this.titik(d.i, -d.d[0] * .3, 1.55 - d.d[1] * .4, k === 'adu' ? DUEL.jarak / 2 : .85), d.pas ? 20 : 13, d.pas ? 4.5 : 3.2); f[d.i].goyang = Math.max(f[d.i].goyang, .45); f[d.by].goyang = Math.max(f[d.by].goyang, .3); if (k !== 'adu') this.pandang[d.i].hand[d.j2 || 0].kick = 1; this.pandang[d.by].hand[d.j].kick = 1; f[d.i].awas = null; } if (k === 'luput') f[d.i].awas = null; if (k === 'ronde' && this.gong) this.gong.userData.t = 0;
  }
  // Letak tangan pemain -> letak di depan kamera orang pertama
  mata(h, fx) { return [h[0] * fx, (h[1] - DUEL.bahu[1]) * .56 - .15, -(.6 + .26 * h[2])]; }
  // Tangan yang terentang ditarik halus supaya gagang pedang tetap di dalam layar
  dalam(v, l) { const a = Math.abs(v) / l; return a < .5 ? v : Math.sign(v) * l * (.5 + .5 * (1 - Math.exp((.5 - a) / .5))); }
  tokoh(g, p, dt, t, attract) {
    const W = this.W, i = p.i, P = W.players[i], s = i ? -1 : 1, V = THREE.Vector3; if (!P) return; if (P.lapis !== (attract ? 0 : 2 - i)) { P.lapis = attract ? 0 : 2 - i; } if (P.lapisN !== P.lapis + '/' + W.look.i) { P.lapisN = P.lapis + '/' + W.look.i; this.lapis(P.g, P.lapis); }
    const e = t - p.kenaT, kena = e < .35 ? 1 - e / .35 : 0, beku = t - p.stun < p.stunL, w = t - p.stun, ko = p.jatuh && t - p.jatuh < 9 ? clamp((t - p.jatuh) / .55, 0, 1) : 0, menang = g.st === 'usai' && g.rw === i || g.phase === 'over' && g.rw === i; P.g.visible = true; P.g.position.set(s * p.off, 0, s * (DUEL.jarak / 2 + kena * .16 + ko * .35)); P.g.rotation.set(0, i ? Math.PI : 0, 0); if (ko) P.g.rotation.x = s * ko * ko * 1.35;
    let rig = p.ai ? p.show : p.rig; if (menang) { const a = Math.sin(t * 9) * .12; rig = { arms: [{ u: mati([-.5, .8 + a, 0]), f: mati([-.2, 1, 0]) }, { u: mati([.5, .8 + a, 0]), f: mati([.2, 1, 0]) }], lean: 0, yaw: 0, main: 1, legs: null }; }
    this.limbs(P, i, rig, dt, t, { sit: p.duck * .3, legs: [.24, .24], bow: -kena * .28 + (beku ? Math.sin(w * 11) * .12 : 0), nod: kena * -.3 + (ko ? -.3 : 0), turn: beku ? Math.sin(w * 13) * .45 : 0 }); P.g.updateMatrixWorld(true);
    [0, 1].forEach((j) => { const D = this.dunia[i][j], big = !!p.satu, o = big && D.b ? D.b : D.s, on = p.on[j] && !(big && j) && !ko; D.s.visible = on && !big; if (D.b) D.b.visible = on && !!big; for (const q of [D.s, D.b]) if (q && q.lapis !== P.lapis) { q.lapis = P.lapis; this.lapis(q, P.lapis); } const J = this.jejak[i][j]; if (J.o.layers.mask !== 1 << P.lapis) J.o.layers.set(P.lapis); if (!on) { J.o.visible = false; return; }
      const h = P.body.localToWorld(P.arms[j].hand.clone()); if (big) h.lerp(P.body.localToWorld(P.arms[1].hand.clone()), .5); let d = p.D[j] || [0, .95, .3]; if (menang) d = [j ? .15 : -.15, 1, .1]; const dw = new V(s * d[0], d[1], -s * d[2]).normalize(); o.position.copy(h).addScaledVector(dw, .02); this.arahkan(o, dw, s); const L = DUEL.pj[big ? 1 : 0], v = p.ai ? (p.o.st === 'tebas' && p.o.j === j ? 1 : 0) : clamp((p.V[j] - 3.5) / 4, 0, 1); this.tarik(J, t, h.clone().addScaledVector(dw, L * .35).toArray(), h.clone().addScaledVector(dw, L).toArray(), v); });
  }
  // Bilah ke arah d, sisi tajam menghadap ke luar
  arahkan(o, d, s) { const V = THREE.Vector3, z = new V(0, 0, s).addScaledVector(d, -d.z * s); if (z.lengthSq() < .01) z.set(1, 0, 0); z.normalize(); const x = new V().crossVectors(d, z); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, d, z)); }
  tangan(g, p, dt, t, cam, as) {
    const i = p.i, Q = this.pandang[i], F = this.fx[i], V = THREE.Vector3, fx = .62 * clamp(as / 1.25, .6, 1); if (Q.c !== this.W.players[i].c) { const W = this.W, c = (Q.c = W.players[i].c); W.kid = 'tangan'; const m = W.m(c.color, { roughness: .85 }), n = W.m(c.shirt, { roughness: .9 }); W.kid = ''; Q.hand.forEach((H) => { [H.arm, H.palm, ...H.f].forEach((o) => { o.material = m; }); H.cuff.material = n; }); } Q.g.position.copy(cam.position); Q.g.quaternion.copy(cam.quaternion); const ko = p.jatuh && t - p.jatuh < 9;
    Q.hand.forEach((H, j) => {
      const o = p.satu && H.b ? H.b : H.s, ada = p.on[j] && !(p.satu && j) && !ko, h = p.H[j]; H.s.visible = ada && !p.satu; if (H.b) H.b.visible = ada && !!p.satu; for (const q of [H.arm, H.palm, H.cuff, ...H.f]) q.visible = !!h && !ko; if (!h) { H.s.visible = false; if (H.b) H.b.visible = false; Q.pita[j].o.visible = false; return; } H.kick *= Math.exp(-dt * 11);
      const k = 1 - Math.exp(-dt * 38), a = this.mata(h, fx), e = this.mata((p.E && p.E[j]) || [h[0], h[1] - .5, 0], fx), tg = -a[2] * Math.tan(cam.fov * Math.PI / 360), ax = this.dalam(a[0], tg * as * .72), ay = this.dalam(a[1], tg * .74); e[0] += ax - a[0]; e[1] += ay - a[1]; a[0] = ax; a[1] = ay; e[2] += .22; e[1] -= .14; H.P = H.P ? H.P.map((v, q) => v + (a[q] - v) * k) : a; H.E = H.E ? H.E.map((v, q) => v + (e[q] - v) * k) : e; const d0 = p.D[j] || [0, 1, .3], d1 = mati([d0[0], d0[1], -(d0[2] * .7 + .16)]); H.d = H.d ? mati(H.d.map((v, q) => v + (d1[q] - v) * k)) : d1;
      const P = new V(...H.P), d = new V(...H.d); P.z += H.kick * .1; P.y -= H.kick * .035; d.z += H.kick * .5; d.normalize(); if (ada) { o.position.copy(P); o.scale.setScalar(.54); this.arahkan(o, d, 1); } H.palm.position.copy(P); const E = new V(...H.E), r = P.clone().sub(E), l = r.length(); r.normalize(); H.arm.position.copy(E); H.arm.scale.set(.82, l, .82); H.arm.quaternion.setFromUnitVectors(new V(0, 1, 0), r); H.cuff.position.copy(P).addScaledVector(r, -.085); H.cuff.quaternion.copy(H.arm.quaternion); H.f.forEach((q, n) => { q.position.copy(P).addScaledVector(d, .035 - n * .035); q.position.z += .045; q.quaternion.copy(o.quaternion); });
      const L = DUEL.pj[p.satu ? 1 : 0] * .54, v = clamp((p.V[j] - 3.5) / 4, 0, 1); if (ada) this.tarik(Q.pita[j], t, P.clone().addScaledVector(d, L * .35).toArray(), P.clone().addScaledVector(d, L).toArray(), v); else Q.pita[j].o.visible = false;
    });
    const tan = Math.tan(cam.fov * Math.PI / 360); F.merah *= Math.exp(-dt * 4.5); F.luka += dt; Q.merah.visible = F.merah > .02 || ko; Q.merah.position.z = -.4; Q.merah.scale.set(tan * as * .82, tan * .82, 1); Q.merah.material.opacity = ko ? .3 : F.merah * .42; Q.luka.visible = F.luka < .28; if (Q.luka.visible) { Q.luka.position.set(0, 0, -.42); Q.luka.rotation.z = Math.atan2(F.arah[1], F.arah[0]); Q.luka.scale.set(tan * .42 * Math.min(1, F.luka * 14), .42 * tan, 1); Q.luka.material.opacity = 1 - F.luka / .28; }
    const A = F.awas; Q.panah.visible = false; if (A) { A.t += dt; if (A.lepas !== undefined) A.lepas += dt; const lv = FOES.indexOf(g.players[A.by].ai), show = lv < 2 || A.t > A.l - .24; if (A.t > A.l + .3 || (A.lepas || 0) > .14 || g.st !== 'main') F.awas = null; else if (show) { const u = clamp(A.t / A.l, 0, 1), s = .55 + .45 * u; Q.panah.visible = true; Q.panah.position.set(-A.d[0] * .12 * (1 - u), -A.d[1] * .12 * (1 - u), -1.15); Q.panah.rotation.z = Math.atan2(A.d[1], A.d[0]); Q.panah.scale.set(s * Math.min(1, as), s * (1 + .15 * Math.sin(t * 22)), 1); Q.panah.material.color.set(u > .72 ? '#ff2a12' : '#ff9a1f'); Q.panah.material.opacity = .35 + .5 * u; } }
  }
  hias(T, dt) {
    for (const m of this.umbul) { const a = m.geometry.attributes.position, B = m.userData.b, k = m.userData.k; for (let i = 0; i < a.count; i++) { const y = (3.6 - B[i * 3 + 1]) / 2.9; a.array[i * 3 + 2] = Math.sin(T * 2.6 + k + y * 4) * .14 * y; } a.needsUpdate = true; } if (this.gong && this.gong.userData.t !== undefined) { const u = (this.gong.userData.t += dt); this.gong.rotation.x = Math.sin(u * 16) * .22 * Math.exp(-u * 1.6); }
  }
  // Kamera di mata pemain i; as = perbandingan layarnya
  bidik(g, c, i, as, t, T) {
    const p = g.players[i], L = g.players[1 - i], s = i ? -1 : 1, sh = this.fx[i].goyang * .05, ko = p.jatuh && t - p.jatuh < 9 ? clamp((t - p.jatuh) / .7, 0, 1) : 0;
    c.position.set(s * p.off, 2.02 - p.duck * .5 - ko * 1.2 + Math.sin(t * 1.7) * .006, s * (DUEL.jarak / 2 + .12 + ko * .5)); c.up.set(-s * (p.off * .06 + ko * .5 + sh * Math.sin(T * 60)), 1, 0); c.lookAt(s * (p.off * .55 - L.off * .25) + Math.sin(T * 71) * sh, 1.5 + ko * 1.6 + Math.cos(T * 83) * sh, -s * DUEL.jarak / 2);
  }
  draw(g, dt, o) {
    const W = this.W, t = (W.t = g.t), T = performance.now() / 1000, P = g.players, att = !!o.attract, split = !att && !P.some((p) => p.ai); P.forEach((p) => this.tokoh(g, p, dt, t, att)); this.pandang.forEach((q, i) => { q.g.visible = !att && (split || i === 0); if (q.lapis !== i) { q.lapis = i; this.lapis(q.g, i + 1); } });
    this.hias(T, dt);
    for (const q of this.api) if (q.visible) { const u = q.userData; u.l -= dt; if (u.l <= 0) { q.visible = false; continue; } u.v[1] -= 9 * dt; q.position.x += u.v[0] * dt; q.position.y += u.v[1] * dt; q.position.z += u.v[2] * dt; q.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(...u.v).normalize()); }
    if (att) { this.bintang.forEach((s) => { s.visible = false; }); const a = T * .16; return this.shoot(dt, { attract: true, pos: [Math.sin(a) * 5, 2.3, Math.cos(a) * 5], at: [0, 1.3, 0], need: 2.2, dist: 5 }); }
    W.air(T, dt, g.phase === 'over'); W.size(); const w = innerWidth, h = innerHeight, tall = h > w, n = split ? 2 : 1, R = W.R; R.setScissorTest(n > 1);
    for (let i = 0; i < n; i++) {
      const c = W.cams[i], p = P[i], vw = n > 1 && !tall ? w / 2 : w, vh = n > 1 && tall ? h / 2 : h, as = vw / vh; this.fx[i].goyang *= Math.exp(-dt * 7); c.aspect = as; c.fov = as < .7 ? 76 : as < 1.2 ? 64 : 56; this.bidik(g, c, i, as, t, T); c.clearViewOffset(); c.updateProjectionMatrix(); c.updateMatrixWorld();
      this.tangan(g, p, dt, t, c, as); const S = this.bintang[1 - i], u = S.userData; u.t += dt; S.visible = u.t < .2; S.traverse((q) => q.layers.set(i + 1)); if (S.visible) { S.quaternion.copy(c.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), u.r * 9)); S.scale.setScalar(u.r * (.5 + .5 * Math.min(1, u.t * 18)) * (1 - Math.max(0, u.t - .12) * 8)); }
    }
    for (let i = 0; i < n; i++) { const vw = n > 1 && !tall ? w / 2 : w, vh = n > 1 && tall ? h / 2 : h; W.look.render(W.cams[i], n > 1 && !tall ? i * w / 2 : 0, n > 1 && tall ? (1 - i) * h / 2 : 0, vw, vh, true); }
  }
}

const BOTOL = '<svg viewBox="0 0 40 64" aria-hidden="true"><path d="M15 3h10v9c0 5 7 6 7 15v30c0 3-2 5-5 5H13c-3 0-5-2-5-5V27c0-9 7-10 7-15z"/><path class="lbl" d="M8 34h24v13H8z"/></svg>';
MINI.pedang = {
  nama: 'Pedang Atap', lawan: true, belah: true, benda: true, ikon: '<g stroke-linecap="round"><path d="M10 39 40 7" stroke="#e8f1f5" stroke-width="6"/><path d="M38 39 8 7" stroke="#b9cbd6" stroke-width="6"/><path d="M7 32l10 10M41 32 31 42" stroke="#ffd23f" stroke-width="4"/></g><path d="M24 14l2 5 5-2-2 5 5 2-5 2 2 5-5-2-2 5-2-5-5 2 2-5-5-2 5-2-2-5 5 2z" fill="#ff8a1f"/>',
  ket: 'Duel pedang dari mata pemain. Pegang botol minum di kedua tangan: arah botol jadi arah pedangmu. Tebas ke badan lawan, tangkis dengan pedang yang melintang, atau geser dan menunduk. Berdua, layar dibagi dua.',
  aba: 'Kedua tangan siap', mundur: 'Pegang botol di kedua tangan, lalu mundur sampai keduanya masuk gambar.', Game: PedangGame, Stage: PedangStage, stage: (f) => (f ? f.stage : 'senja'),
  inp: (q) => q, panel: () => '<div class="darah"><i></i></div><div class="tenaga"><i></i></div>', board(e, p) { e.querySelector('strong').innerHTML = `<span class="ronde" aria-label="${p.menang} ronde">${[0, 1].map((k) => `<i${k < p.menang ? ' class="isi"' : ''}></i>`).join('')}</span>`; },
  frame(e, p, g, ui) { const [a, b] = e._bar || (e._bar = [...e.querySelectorAll('.darah i,.tenaga i')]); a.style.width = p.hpTampil + '%'; b.style.width = p.ten + '%'; b.parentNode.classList.toggle('kurang', p.ten < 25); if (p.i === 0) this.siap(g, ui); },
  // Kartu sebelum mulai: tangan mana yang bendanya sudah dikenali
  siap(g, ui) {
    const s = g.phase === 'siap', E = document.querySelector('#siap'); if (E.hidden === s) { E.hidden = !s; document.querySelector('#ly').classList.toggle('tunggu', s); } if (!s) return; const H = g.players.filter((p) => !p.ai), key = H.map((p) => { const q = p.inp && p.inp.pg; return q ? (q.satu && (q.t[0].ada || q.t[1].ada) ? '11' : q.t.map((c) => +c.ada).join('')) : 'x'; }).join() + '|' + ui.bendaMuat() + '|' + (g.tungguT > DUEL.lewat || ui.bendaGagal());
    if (key === this.sk) return; this.sk = key; E.querySelector('h2').textContent = ui.bendaMuat() ? 'Menyiapkan pengenal benda…' : 'Pegang sesuatu di kedua tangan'; E.querySelector('.orang').innerHTML = H.map((p, i) => { const k = key.split(',')[i]; return `<div>${H.length > 1 ? `<b>P${i + 1}</b>` : ''}${['Kiri', 'Kanan'].map((n, j) => `<span class="${k[j] === '1' ? 'ada' : ''}">${BOTOL}<small>${n}${k[j] === '1' ? ' siap' : ''}</small></span>`).join('')}</div>`; }).join(''); E.querySelector('button').hidden = !key.endsWith('true');
  },
  peraga(k, d, ui) { ui.world.act.kejadian(k, d); },
  on(k, d, ui, g) {
    ui.world.act.kejadian(k, d); const orang = (i) => !g.players[i].ai;
    if (k === 'siap') this.sk = null; if (k === 'pegang') { Sound.pass(3); } if (k === 'ronde') { ui.big('Ronde ' + d, d === 1 ? '' : g.players.map((p) => p.menang).join(' – ')); Sound.gong(); ui.board(); } if (k === 'mulai') { ui.big('Mulai!'); Sound.tick(1); } if (k === 'sec') { ui.laju(`Ronde ${g.ronde} · ${d}`); if (d <= 5 && d > 0) Sound.tick(.6); }
    if (k === 'awas') Sound.whoosh(.05); if (k === 'tebas') { Sound.whoosh(.5 + d.pw * .5); if (d.lemah && orang(d.i)) ui.tell(d.i, 'Tenaga habis, tarik napas'); }
    if (k === 'tangkis') { Sound.clang(d.pas ? 1 : .4); if (orang(d.i)) ui.tell(d.i, d.pas ? 'Tangkisan jitu! Balas!' : 'Tertahan' + (d.tembus ? ` −${d.tembus}` : ''), true); if (orang(d.by) && g.players[1 - d.by].ai) ui.tell(d.by, d.pas ? 'Dipatahkan!' : 'Ditangkis'); if (orang(d.i)) ui.buzz(d.i); } if (k === 'adu') { Sound.clang(.8); [0, 1].forEach((i) => orang(i) && ui.tell(i, 'Adu pedang!', true)); }
    if (k === 'patah') { Sound.clang(0); Sound.crash(); if (orang(d.i)) ui.tell(d.i, 'Pertahanan jebol!'); if (orang(d.by)) ui.tell(d.by, 'Pertahanannya jebol! Serang!', true); } if (k === 'luput') { if (orang(d.i)) ui.tell(d.i, 'Menghindar!', true); if (orang(d.by)) ui.tell(d.by, 'Luput'); }
    if (k === 'kena') { Sound.slash(2); Sound.kick(); if (orang(d.by)) ui.tell(d.by, `Kena! −${Math.round(d.dmg)}`, true); if (orang(d.i)) { ui.tell(d.i, `Aduh! −${Math.round(d.dmg)}`); ui.buzz(d.i); } } if (k === 'lepas') ui.tell(d.i, `Tangan ${d.j ? 'kanan' : 'kiri'} kosong!`); if (k === 'pungut') ui.tell(d.i, 'Pedang kembali', true);
    if (k === 'ronde-usai') { ui.board(); ui.big(d.w < 0 ? 'Seri!' : d.habis ? 'Waktu habis!' : 'Tumbang!', d.w < 0 ? '' : ui.who(d.w) + (ui.who(d.w) === 'Kamu' ? ' menang ronde ini' : ' memenangkan ronde ini')); Sound.gong(); Sound.cheer(false); ui.laju(''); }
  },
  hasil(g) { const [a, b] = g.players; return { teks: `Ronde ${a.menang} : ${b.menang} · tebasan kena ${a.kena} lawan ${b.kena} · tangkisan ${a.tangkis} lawan ${b.tangkis}` }; },
};
if (typeof module !== 'undefined') module.exports = { PedangGame, DUEL, ARAH, JAGA };
