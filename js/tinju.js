// Tinju Atap: tinju orang pertama. Pukulan dibaca dari badan pemain (js/pukul.js), lawan berdiri tepat di depan mata.
// Hitungan memakai layar tiap pemain, sama seperti pedang.js: x kanan, y atas dari lantai, z ke arah lawan, dalam meter.
const RING = { jarak: 1.72, darah: 100, ronde: 3, detik: 45, ketuk: .95, sisi: 2.75 };
// Tiap pukulan: tenaga yang dipakai, sakitnya [dasar, tambahan], dan apa yang membuatnya luput
const PUKUL = {
  lurus: { nama: 'Lurus', ten: 6, sakit: [5, 4], geser: true, tunduk: true, saran: 'Geser!' },
  kait: { nama: 'Hook', ten: 9, sakit: [8, 5], geser: false, tunduk: true, saran: 'Tunduk!' },
  atas: { nama: 'Uppercut', ten: 10, sakit: [9, 6], geser: true, tunduk: false, saran: 'Geser!' },
};
// Sikap jaga lawan komputer. tembus: pukulan yang tidak tertahan, terlihat dari letak sarung tangannya
const SIKAP = {
  rapat: { h: [[-.2, 1.8, .7], [.2, 1.8, .7]], tembus: ['kait'] },
  lebar: { h: [[-.56, 1.98, .38], [.56, 1.98, .38]], tembus: ['lurus', 'atas'] },
  rendah: { h: [[-.2, 1.36, .62], [.2, 1.36, .62]], tembus: ['lurus', 'kait'] },
};
const campur = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), halus = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
// Letak kepalan saat memukul: w 0 = ancang-ancang, 1 = sampai di muka lawan. e = -1 tangan kiri, 1 kanan
const jalurPukul = (k, e, w) => {
  if (k === 'kait') { const a = [e * .82, 1.74, .35], b = [e * .8, 1.92, .95], c = [-e * .1, 1.96, 1.02]; return a.map((v, i) => (1 - w) * (1 - w) * v + 2 * w * (1 - w) * b[i] + w * w * c[i]); }
  if (k === 'atas') { const a = [e * .34, 1.12, .3], b = [e * .16, 1.2, .95], c = [e * .02, 2.02, .98]; return a.map((v, i) => (1 - w) * (1 - w) * v + 2 * w * (1 - w) * b[i] + w * w * c[i]); }
  return campur([e * .36, 1.74, .12], [e * .03, 1.98, 1.08], w);
};

class TinjuGame extends Ajang {
  make() { this.ronde = 0; this.antre = []; this.lambat = 0; this.cara = ''; this.tumbang = -1; this.players.forEach((p) => Object.assign(p, { poin: 0, hp: RING.darah, hpTampil: RING.darah, jatuhN: 0, kena: 0, lempar: 0, elakN: 0, H: [], E: [], off: 0, duck: 0, jaga: false, jagaT: -9, runtun: 0, runtunT: -9 })); this.baru(); }
  baru() { this.ronde++; this.sisa = RING.detik; this.st = 'aba'; this.stT = this.t; this.disebut = false; this.antre.length = 0; this.players.forEach((p) => { p.hp = this.ronde > 1 ? Math.min(RING.darah, p.hp + 30) : RING.darah; p.ten = 100; p.tenT = p.kenaT = p.stun = -9; p.stunL = 0; p.pukulT = [-9, -9]; p.jenis = ['lurus', 'lurus']; p.jatuh = p.bangkitT = 0; p.bangun = 0; if (p.ai) this.otak(p, 'jaga', this.r(1, 1.7)); }); }
  idle(dt) { this.players.forEach((p) => this.badan(p, dt)); }
  end(w) { this.rwAkhir = w; super.end(w); }
  batas(p) { return p.ai && !this.demo ? [2, 3, 3][this.lv(p)] : 3; } // jatuh sebanyak ini = tidak bangun lagi
  lv(p) { return Math.max(0, FOES.indexOf(p.ai)); }
  beku(p) { return this.t - p.stun < p.stunL; }
  // 0 = berdiri, 1 = telentang
  rebah(p) { if (!p.jatuh) return 0; const a = halus((this.t - p.jatuh) / .6); return p.bangkitT > p.jatuh ? Math.min(a, 1 - halus((this.t - p.bangkitT) / .55)) : a; }

  // Badan pemain: geser, tunduk, letak tangan, dan apakah sedang menjaga muka
  badan(p, dt) {
    if (p.ai) return this.badanAi(p, dt); const t = this.t, k = 1 - Math.exp(-dt * 15), m = p.mv, r = p.rig, s = m ? m.x + (r ? r.lean * .3 : 0) : 0;
    p.off += (clamp(Math.sign(s) * Math.max(0, Math.abs(s) - .05), -.75, .75) - p.off) * k; p.duck += ((m ? clamp((-m.y - .08) * 2.4, 0, 1) : 0) - p.duck) * k;
    if (r) {
      const R = rigPoints(r); r.arms.forEach((a, j) => { if (!a) return; const h = [R.arms[j][2][0], R.arms[j][2][1], clamp(-(a.u[2] * DUEL.l1 + a.f[2] * DUEL.l2), .2, 1)], o = p.H[j]; if (o) p.guncang = (p.guncang || 0) + Math.abs(h[1] - o[1]) + Math.abs(h[0] - o[0]) * .5; p.H[j] = h; });
      const pk = p.inp && p.inp.pk, dekat = pk ? pk.jaga : [0, 1].every((j) => p.H[j] && p.H[j][1] > 1.5 && Math.abs(p.H[j][0]) < .55); if (dekat !== p.jaga) { p.jaga = dekat; if (dekat) p.jagaT = t; }
    } else p.jaga = false;
    p.laju = (p.laju || 0) + ((p.guncang || 0) / Math.max(.001, dt) - (p.laju || 0)) * (1 - Math.exp(-dt * 6)); p.guncang = 0; if (p.H[0] && p.H[1]) { p.asli = p.asli || []; const b = p.H; p.H = b.map((h, j) => this.ayun(p, j, h)); p.show = this.lengan(p); p.H = b; }
  }
  // Pukulan yang sudah terbaca digambar penuh sampai ke lawan, lalu kembali ke tangan pemain
  ayun(p, j, h) { const u = this.t - p.pukulT[j]; if (u > .36) return h; const e = j ? 1 : -1, w = halus((u + .03) / .11), b = u < .15 ? 1 : 1 - halus((u - .15) / .2); return campur(h, jalurPukul(p.jenis[j], e, .25 + .75 * w), b); }
  lengan(p) { return PedangGame.prototype.lengan.call(this, p); }

  input(i, kind, d) { const p = this.players[i]; if (kind === 'pukul' && p && !p.ai) this.pukul(p, d.j, d.k, d.pw); }
  pukul(p, j, k, pw) {
    const t = this.t; if (this.phase !== 'play' || this.st !== 'main' || this.beku(p) || t - p.pukulT[j] < .24 || t - p.pukulT[1 - j] < .1) return null; const c = PUKUL[k].ten, L = this.players[1 - p.i], s = { i: p.i, j, k, pw, lemah: p.ten < c * .7, at: t + (p.ai ? .12 : .08), t };
    p.ten = Math.max(0, p.ten - c); p.tenT = t; p.pukulT[j] = t; p.jenis[j] = k; p.lempar++; this.antre.push(s); this.cb('pukul', s); if (L && L.ai) this.tanggap(L, s); return s;
  }
  tahan(p, k) { return p.ai ? (p.o.st === 'jaga' || (p.o.st === 'angkat' && this.t - p.o.at < p.o.l * .4)) && !SIKAP[p.o.jaga].tembus.includes(k) : p.jaga && k !== 'atas'; }
  goyah(p, s) { p.stun = this.t; p.stunL = s; if (p.ai) this.otak(p, 'pulih', s); }
  selesaikan(s) {
    const A = this.players[s.i], B = this.players[1 - s.i], K = PUKUL[s.k], e = s.j ? 1 : -1, at = { i: B.i, by: A.i, j: s.j, k: s.k, pw: s.pw, d: s.k === 'kait' ? [e, 0] : s.k === 'atas' ? [0, 1] : [0, 0] }; if (this.st !== 'main') return; const beku = this.beku(B), geser = Math.abs(B.off) > .3, tunduk = B.duck > .5;
    if (!beku && ((geser && K.geser) || (tunduk && K.tunduk))) { B.elakN++; at.cara = geser && K.geser ? 'geser' : 'tunduk'; if (A.ai) this.goyah(A, 1.05); else if (B.ai) B.o.serang = this.t + this.r(.12, .35); return this.cb('luput', at); }
    let dmg = K.sakit[0] + K.sakit[1] * s.pw; if (s.lemah) dmg *= .5; if (A.ai && !this.demo) dmg *= [.95, 1.5, 1.4][this.lv(A)]; if (B.ai && !this.demo) dmg *= [.52, .4, .3][this.lv(B)];
    if (!beku && this.tahan(B, s.k)) {
      const c = 5 + 5 * s.pw + (s.k === 'kait' ? 2 : 0); B.tahanT = this.t; at.tembus = B.ai ? 0 : Math.max(1, Math.round(dmg * .14)); if (B.ten < c) { B.ten = 0; this.goyah(B, 1.15); return this.cb('jebol', at); }
      B.ten -= c; B.tenT = Math.max(B.tenT, this.t - .25); if (at.tembus) { B.hp = Math.max(1, B.hp - at.tembus); A.poin += at.tembus; } if (A.ai) this.otak(A, 'pulih', this.r(...this.siasat(A).pulih) * .75); else if (B.ai && this.rnd() < this.siasat(B).kontra * .5) B.o.serang = Math.min(B.o.serang || 1e9, this.t + this.r(.15, .4)); return this.cb('tahan', at);
    }
    at.kontra = B.ai ? B.o.st === 'angkat' && this.t - B.o.at > B.o.l * .4 : this.t - Math.max(...B.pukulT) < .22; at.telak = beku || (tunduk && s.k === 'atas'); if (at.kontra) dmg *= 1.3; if (at.telak) dmg *= 1.4; else if (!B.ai && B.jaga) { dmg *= .6; at.lewat = true; }
    B.hp = Math.max(0, B.hp - dmg); B.kenaT = this.t; B.kenaK = s.k; B.kenaE = e; A.kena++; A.poin += Math.round(dmg); at.dmg = dmg; A.runtun = this.t - A.runtunT < 1.3 ? A.runtun + 1 : 1; A.runtunT = this.t; at.runtun = A.runtun; B.runtun = 0;
    if (B.ai) { const o = B.o; o.ingat = s.k; o.sakit = this.t - (o.sakitT || -9) < 1.6 ? o.sakit + 1 : 1; o.sakitT = this.t; if (!beku && (o.st !== 'pukul' && !(o.st === 'angkat' && this.rnd() > [.55, .35, .2][this.lv(B)]))) { const S = this.siasat(B); at.putus = true; this.otak(B, 'pulih', this.r(.18, .36)); o.serang = this.rnd() < S.kontra ? this.t + this.r(.4, .7) : Math.max(o.serang || this.t + this.r(...S.jeda) * .6, this.t + .4); } if (o.sakit >= 4) { o.sakit = 0; this.otak(B, 'jaga', .5); o.jaga = this.pas(s.k); } }
    this.cb('kena', at); if (B.hp <= 0) this.jatuh(B);
  }
  jatuh(p) { const n = ++p.jatuhN, habis = n >= this.batas(p); p.jatuh = this.t; p.bangkitT = 0; p.bangun = 0; this.players[1 - p.i].poin += 15; this.tumbang = p.i; this.antre.length = 0; this.st = 'hitung'; this.stT = this.t; this.ketuk = 0; this.lambat = .8; p.naikT = habis ? 99 : this.demo ? 3.2 : this.r(3, 7) + n; p.habis = habis; this.cb('jatuh', { i: p.i, n, habis }); }
  bangkit(p) { p.bangkitT = this.t; p.hp = [60, 45, 35][p.jatuhN - 1] || 35; p.ten = 100; this.st = 'aba'; this.stT = this.t - (this.demo ? .3 : .2); this.disebut = true; this.players.forEach((q) => { if (q.ai) this.otak(q, 'jaga', this.r(1, 1.6)); }); this.cb('bangkit', { i: p.i }); }
  tutup(w, cara) { this.st = 'usai'; this.stT = this.t; this.rw = w; this.cara = cara; this.antre.length = 0; this.cb('bel', { w, cara, akhir: cara !== 'bel' || this.ronde >= RING.ronde }); }

  play(dt) {
    if (this.lambat > 0) { this.lambat -= dt; dt *= .4; } const P = this.players, t = this.t; P.forEach((p) => { this.badan(p, dt); p.hpTampil += (p.hp - p.hpTampil) * (1 - Math.exp(-dt * 4)); if (t - p.tenT > .32) p.ten = Math.min(100, p.ten + dt * (p.jaga ? 17 : 24)); });
    const u = t - this.stT;
    if (this.st === 'aba') { if (!this.disebut) { this.disebut = true; this.cb('ronde', this.ronde); } if (u > (this.demo ? .3 : 1.5)) { this.st = 'main'; this.stT = t; this.cb('mulai'); } }
    else if (this.st === 'main') { const a = Math.ceil(this.sisa); this.sisa -= dt; const b = Math.ceil(this.sisa); if (b !== a && b >= 0) this.cb('sec', b); for (const s of this.antre.filter((q) => t >= q.at)) { const k = this.antre.indexOf(s); if (k < 0) continue; this.antre.splice(k, 1); this.selesaikan(s); } if (this.st === 'main' && this.sisa <= 0 && !this.antre.length) this.tutup(-1, 'bel'); }
    else if (this.st === 'hitung') {
      const p = P[this.tumbang], n = Math.floor((u - 1.1) / RING.ketuk) + 1; if (n > this.ketuk && n <= 10) { this.ketuk = n; this.cb('hitung', { i: p.i, n }); } if (n > 10) return this.tutup(1 - p.i, p.jatuhN >= 3 ? 'TKO' : 'KO');
      if (p.habis) { if (n > 3) this.tutup(1 - p.i, p.jatuhN >= 3 ? 'TKO' : 'KO'); } else if (p.ai) { if (n > p.naikT) this.bangkit(p); } else { p.bangun = clamp(p.bangun + dt * clamp((p.laju - .7) / 2.2, 0, 1) / (1.3 + p.jatuhN * .9), 0, 1); if (p.bangun >= 1 && n >= 3) this.bangkit(p); }
    } else if (u > 3) { if (this.cara !== 'bel') return this.end(this.rw); if (this.ronde >= RING.ronde) return this.end(Math.abs(P[0].poin - P[1].poin) < 1 ? -1 : P[0].poin > P[1].poin ? 0 : 1); this.baru(); }
    this.pikir(dt);
  }

  // --- lawan komputer
  otak(p, st, l) { const o = p.o || (p.o = { h: SIKAP.rapat.h.map((v) => v.slice()), jaga: 'rapat', elakT: -9, off: 0, duck: 0, sakit: 0 }); o.st = st; o.at = this.t; o.l = l; if (st === 'angkat') o.serang = 0; if (st === 'jaga') { if (!(o.serang > this.t)) o.serang = this.t + l; const K = Object.keys(SIKAP); o.jaga = o.ingat && this.rnd() < this.siasat(p).pintar ? this.pas(o.ingat) : K[Math.floor(this.rnd() * 3)]; o.gantiT = this.t + this.r(...this.siasat(p).ganti); } }
  pas(k) { const K = Object.keys(SIKAP).filter((q) => !SIKAP[q].tembus.includes(k)); return K[Math.floor(this.rnd() * K.length)]; } // sikap yang menahan pukulan itu
  siasat(p) { const v = this.lv(p); return { siap: [1, .78, .58][v], jeda: [[1.2, 2.2], [.8, 1.5], [.45, 1.05]][v], celah: [.3, .55, .8][v], pulih: [[.85, 1.15], [.55, .85], [.36, .6]][v], beruntun: [0, .28, .48][v], elak: [0, .08, .24][v], kontra: [.2, .45, .7][v], ganti: [[1.4, 2.6], [.9, 1.8], [.6, 1.3]][v], pintar: [.1, .35, .6][v] }; }
  // Menghindar saat pemain memukul, hanya kalau tidak sedang menyerang atau goyah
  tanggap(p, s) { const o = p.o, S = this.siasat(p); if (o.st !== 'jaga' || this.beku(p) || this.t - o.elakT < 1.2 || this.rnd() > S.elak) return; o.elakT = this.t; o.elak = PUKUL[s.k].geser && (s.k === 'atas' || this.rnd() < .6) ? (this.rnd() < .5 ? -1 : 1) : 0; }
  pikir() {
    for (const p of this.players) {
      if (!p.ai || !p.o) continue; const o = p.o, t = this.t, u = t - o.at, S = this.siasat(p), L = this.players[1 - p.i]; if (!L) continue; if (this.phase !== 'play' || this.st !== 'main') { if (o.st !== 'jaga') this.otak(p, 'jaga', this.r(...S.jeda)); o.serang = t + o.l; continue; } if (this.beku(p)) continue;
      if (o.st === 'jaga') {
        if (t > o.serang && p.ten > 24) { const K = Object.keys(PUKUL), jitu = this.rnd() < S.celah, buka = K.filter((k) => !this.tahan(L, k) && !(L.duck > .5 && PUKUL[k].tunduk)), W = jitu && buka.length ? buka : ['lurus', 'lurus', 'lurus', 'kait', 'kait', 'atas']; o.k = W[Math.floor(this.rnd() * W.length)]; o.j = this.rnd() < (o.k === 'lurus' ? .4 : .5) ? 1 : 0; this.angkat(p, 1); }
        else if (t > o.gantiT) this.otak(p, 'jaga', .2);
      } else if (o.st === 'angkat' && u > o.l) { this.otak(p, 'pukul', .3); this.pukul(p, o.j, o.k, this.r(.3, .8)); }
      else if (o.st === 'pukul' && u > o.l) { if (o.sisa > 0 && p.ten > 30) { o.sisa--; o.j = 1 - o.j; const K = Object.keys(PUKUL); o.k = K[Math.floor(this.rnd() * 3)]; this.angkat(p, .74); } else this.otak(p, 'pulih', this.r(...S.pulih)); }
      else if (o.st === 'pulih' && u > o.l) { this.otak(p, 'jaga', this.r(...S.jeda)); }
    }
  }
  angkat(p, f) { const o = p.o, S = this.siasat(p); if (f === 1) o.sisa = this.rnd() < S.beruntun ? (this.rnd() < .4 && this.lv(p) > 1 ? 2 : 1) : 0; this.otak(p, 'angkat', S.siap * f * (o.k === 'lurus' ? .95 : 1.06) * this.r(.92, 1.12)); this.cb('awas', { i: 1 - p.i, by: p.i, j: o.j, k: o.k, l: o.l }); }
  badanAi(p, dt) {
    const o = p.o, t = this.t, u = t - o.at, beku = this.beku(p), jatuh = this.rebah(p) > .1, L = this.players[1 - p.i], buka = [[-.5, 1.4, .42], [.5, 1.4, .42]]; let goal = SIKAP[o.jaga].h.map((h) => h.slice()), cepat = 11, yaw = 0;
    if (jatuh) goal = [[-.9, 1.5, .1], [.9, 1.5, .1]]; else if (beku) goal = [[-.62, 1.1 + Math.sin(t * 9) * .08, .3], [.62, 1.1 + Math.cos(t * 9) * .08, .3]]; else if (o.st === 'pulih') goal = buka; goal.forEach((g, j) => { g[0] += Math.sin(t * 2.3 + j * 2 + p.i) * .025; g[1] += Math.sin(t * 5.2 + j + p.i) * .025; });
    if (!beku && !jatuh && (o.st === 'angkat' || o.st === 'pukul')) { const e = o.j ? 1 : -1; if (o.st === 'angkat') { const w = halus(u / Math.max(.2, o.l * .55)), a = jalurPukul(o.k, e, 0); a[2] -= .12 * w; a[0] += Math.sin(t * 42) * .012 * w; goal[o.j] = campur(goal[o.j], a, w); yaw = -e * .5 * w; cepat = 13; } else { const w = halus((u + .02) / .13), b = 1 - halus((u - .2) / .12); goal[o.j] = campur(goal[o.j], jalurPukul(o.k, e, w), b); yaw = e * .55 * w * b; cepat = 45; } const s = 1 - o.j; goal[s] = campur(goal[s], [s ? .3 : -.3, 1.72, .55], .8); }
    const k = 1 - Math.exp(-dt * cepat); o.h = o.h.map((v, j) => campur(v, goal[j], j === o.j || cepat < 20 ? k : 1 - Math.exp(-dt * 11))); p.H = o.h; p.yaw = (p.yaw || 0) + (yaw - (p.yaw || 0)) * (1 - Math.exp(-dt * 16));
    const q = t - o.elakT, hin = q < .55 && !beku ? 1 : 0; const oy = hin && o.elak ? o.elak * .52 : Math.sin(t * 1.3 + p.i * 2) * .1 * (o.st === 'jaga' ? 1 : .4), dk = hin && !o.elak ? .85 : 0; p.off += (oy - p.off) * (1 - Math.exp(-dt * (hin ? 24 : 5))); p.duck += (dk - p.duck) * (1 - Math.exp(-dt * (hin ? 24 : 9)));
    p.tekuk = [0, 1].map((j) => { const e = j ? 1 : -1; return j === o.j && (o.st === 'angkat' || o.st === 'pukul') && o.k === 'kait' ? [e, .1, -.1] : [e * .6, -1, -.15]; }); p.show = this.lengan(p); if (L && L.off !== undefined) p.incar = L.off;
  }
}
// Panggung: memakai kamera orang pertama dan percikan dari PedangStage, dengan ring dan sarung tinju
class TinjuStage extends PedangStage {
  get jarak() { return RING.jarak; }
  paint(p, x, k, ky, X, Y) {
    const S = RING.sisi, R = (a, c) => { x.fillStyle = c; x.fillRect(X(-a), Y(-a), 2 * a * k, 2 * a * ky); }; x.fillStyle = p.court; x.fillRect(X(-7), Y(-17.5), 14 * k, 35 * ky); R(S + .62, '#7c2a14'); R(S + .5, '#c23a20'); R(S + .08, '#fff4d6'); R(S - .06, '#2b7f9e'); R(S - .5, '#3791b0');
    x.strokeStyle = '#fff4d6'; x.lineWidth = .07 * k; x.beginPath(); x.ellipse(X(0), Y(0), 1.05 * k, 1.05 * ky, 0, 0, 7); x.stroke(); x.fillStyle = '#ffc21a'; x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? .4 : .88, a = i / 10 * 6.283 - 1.571; x[i ? 'lineTo' : 'moveTo'](X(Math.cos(a) * r), Y(Math.sin(a) * r)); } x.fill();
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#fff4d6'; for (const z of [-1, 1]) { x.save(); x.translate(X(0), Y(z * (S - .82))); x.scale(1, ky / k); if (z < 0) x.rotate(Math.PI); x.font = `${.5 * k}px "Lilita One", sans-serif`; x.fillText('TINJU ATAP', 0, 0); x.restore(); }
  }
  // Sarung tinju: pergelangan di titik nol, kepalan ke +y, ibu jari di sisi dalam
  sarung(j, c) {
    const W = this.W, g = new THREE.Group(), e = j ? 1 : -1; W.kid = 'sarung'; W.kind = 'kulit'; const m = W.m(c, { roughness: .34 }), gelap = W.m(new THREE.Color(c).multiplyScalar(.62).getStyle(), { roughness: .5 }); W.kind = 'kain'; const putih = W.m('#fff4d6', { roughness: .8 });
    const b = new THREE.SphereGeometry(.17, 26, 20), a = b.attributes.position; for (let i = 0; i < a.count; i++) { const y = a.getY(i), z = a.getZ(i); a.setXYZ(i, a.getX(i) * (y < 0 ? 1 + y * 1.6 : 1), y * (y > 0 ? .86 : 1.02), z * (y < 0 ? 1 + y * 1.4 : .94) + (y > 0 ? -.012 : 0)); } b.computeVertexNormals(); W.mesh(b, m, 0, .17, 0, g);
    const t = W.mesh(new THREE.SphereGeometry(.062, 16, 12).scale(.95, 1.75, 1), m, e * .128, .13, -.075, g); t.rotation.z = -e * .22; W.mesh(new THREE.TorusGeometry(.118, .009, 6, 22, 2.5).rotateZ(.32), gelap, 0, .16, -.105, g, false);
    W.mesh(new THREE.CylinderGeometry(.106, .098, .13, 22), putih, 0, -.01, 0, g); W.mesh(new THREE.CylinderGeometry(.1085, .106, .04, 22), gelap, 0, -.01, 0, g, false); W.mesh(new THREE.TorusGeometry(.1, .016, 8, 22).rotateX(Math.PI / 2), m, 0, -.078, 0, g); W.kid = W.kind = ''; return g;
  }
  build(G) {
    const W = this.W, V = THREE.Vector3, S = RING.sisi; this.lapis = (o, l) => o.traverse((q) => q.layers.set(l)); this.umbul = []; this.jejak = [[], []];
    // tiang, bantalan sudut, dan tali
    const sudut = [[-1, 1, '#0f9d94'], [1, 1, '#fff4d6'], [1, -1, '#d8322a'], [-1, -1, '#fff4d6']]; for (const [a, b, c] of sudut) { const x = a * (S + .2), z = b * (S + .2); W.kind = 'logam'; W.mesh(new THREE.CylinderGeometry(.07, .08, 1.95, 14), '#33424f', x, .97, z, G); W.kind = 'emas'; W.mesh(new THREE.SphereGeometry(.1, 16, 12), '#e0a21c', x, 1.98, z, G); W.kind = 'kain'; const p = W.mesh(new THREE.BoxGeometry(.4, 1.28, .2), c, x - a * .13, 1.05, z - b * .13, G); p.rotation.y = a * b * Math.PI / 4; const q = W.mesh(new THREE.BoxGeometry(.42, .14, .215), '#ffc21a', x - a * .13, 1.05, z - b * .13, G, false); q.rotation.y = p.rotation.y; }
    W.kind = 'kain'; this.tali = []; [[.55, '#fff4d6'], [1, '#d8322a'], [1.45, '#fff4d6']].forEach(([y, c]) => { for (let i = 0; i < 4; i++) { const [a, b] = sudut[i], [d, e] = sudut[(i + 1) % 4], P = new V(a * (S + .16), y, b * (S + .16)), Q = new V(d * (S + .16), y, e * (S + .16)), M = P.clone().lerp(Q, .5); M.y -= .05; const o = W.mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(P, M, Q), 14, .034, 8), c, 0, 0, 0, G); this.tali.push(o); } });
    W.kind = 'kayu'; for (const e of [-1, 1]) { W.mesh(new THREE.BoxGeometry(2 * S + 1.36, .14, .12), '#7c2a14', 0, .07, e * (S + .64), G); W.mesh(new THREE.BoxGeometry(.12, .14, 2 * S + 1.36), '#7c2a14', e * (S + .64), .07, 0, G); }
    // bangku sudut dan ember
    for (const [a, c] of [[-1, '#0f9d94'], [1, '#d8322a']]) { const g = new THREE.Group(); g.position.set(a * (S - .42), 0, -a * -(S - .42)); G.add(g); W.kind = 'kayu'; W.mesh(new THREE.CylinderGeometry(.24, .24, .07, 22), c, 0, .5, 0, g); for (let q = 0; q < 3; q++) { const u = q / 3 * 6.283, l = W.mesh(new THREE.CylinderGeometry(.026, .032, .5, 8), '#8f4522', Math.cos(u) * .16, .25, Math.sin(u) * .16, g); l.rotation.set(Math.sin(u) * .16, 0, -Math.cos(u) * .16); } W.kind = 'plastik'; W.mesh(new THREE.CylinderGeometry(.17, .13, .27, 18), '#2f6fd0', a * .05, .14, a * 1.05, g); }
    // tiang tinggi dengan rangkaian bendera kecil dan lampu
    this.lampu = []; const bendera = ['#d8322a', '#fff4d6', '#0f9d94', '#ffc21a', '#7a3fa0']; W.kind = 'kayu'; for (const a of [-1, 1]) for (const b of [-1, 1]) W.mesh(new THREE.CylinderGeometry(.045, .06, 4.1, 10), '#8f4522', a * (S + 1.25), 2.05, b * (S + 1.25), G); this.kibar = [];
    for (let i = 0; i < 4; i++) { const [a, b] = sudut[i], [d, e] = sudut[(i + 1) % 4], P = new V(a * (S + 1.25), 4, b * (S + 1.25)), Q = new V(d * (S + 1.25), 4, e * (S + 1.25)), M = P.clone().lerp(Q, .5); M.y -= .75; const c = new THREE.QuadraticBezierCurve3(P, M, Q); W.kind = 'kain'; W.mesh(new THREE.TubeGeometry(c, 20, .012, 5), '#33424f', 0, 0, 0, G, false);
      for (let q = 0; q < 9; q++) { const p = c.getPoint((q + .5) / 9), s = new THREE.Shape(); if (q % 2) { const l = new THREE.Mesh(new THREE.SphereGeometry(.07, 12, 10), this.raw(['#ffe9a0', '#ffd23f'][q >> 1 & 1], { transparent: false, depthWrite: true })); l.position.copy(p); l.position.y -= .07; G.add(l); this.lampu.push(l); } else { s.moveTo(-.2, 0); s.lineTo(.2, 0); s.lineTo(0, -.42); W.kid = 'umbul'; const f = W.mesh(new THREE.ShapeGeometry(s), W.m(bendera[(q / 2 + i) % 5], { side: THREE.DoubleSide, roughness: .9 }), p.x, p.y, p.z, G); W.kid = ''; f.rotation.y = i % 2 ? Math.PI / 2 : 0; f.userData.k = q + i * 2; this.kibar.push(f); } } }
    // lonceng ronde
    { const g = new THREE.Group(); g.position.set(-S - .55, 0, -1.3); G.add(g); W.kind = 'kayu'; W.mesh(new THREE.BoxGeometry(.1, 1.7, .1), '#7c3a1c', 0, .85, 0, g); W.mesh(new THREE.BoxGeometry(.1, .1, .5), '#7c3a1c', 0, 1.66, .2, g); W.kind = 'emas'; const l = new THREE.Group(); l.position.set(0, 1.6, .34); g.add(l); W.mesh(new THREE.SphereGeometry(.17, 20, 12, 0, 6.3, 0, 1.6), W.m('#d99a14', { roughness: .3, metalness: .12, side: THREE.DoubleSide }), 0, -.2, 0, l); W.mesh(new THREE.TorusGeometry(.172, .022, 8, 24).rotateX(Math.PI / 2), '#b97e10', 0, -.2, 0, l); W.mesh(new THREE.SphereGeometry(.04, 10, 8), '#33424f', 0, -.22, 0, l); this.lonceng = l; }
    W.kind = '';
    // sarung tiap pemain: di badan (untuk lawan) dan di depan mata
    const warna = ['#0f8f98', '#d8261c']; this.dunia = [0, 1].map((i) => [0, 1].map((j) => { const s = this.sarung(j, warna[i]); s.scale.setScalar(1.3); G.add(s); return s; }));
    this.pandang = [0, 1].map((i) => {
      const g = new THREE.Group(); G.add(g); const hand = [0, 1].map((j) => { const s = this.sarung(j, warna[i]); g.add(s); W.kid = 'tangan'; const mk = W.m('#ffffff', { roughness: .8 }); W.kid = ''; const arm = W.mesh(new THREE.CylinderGeometry(.046, .066, 1, 14).translate(0, .5, 0), mk, 0, 0, 0, g); return { s, arm, kick: 0 }; });
      const merah = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.raw('#ff1a1a', { opacity: 0, depthTest: false })); merah.renderOrder = 9; g.add(merah);
      const tanda = {}, isi = (s) => { const q = new THREE.Group(); for (const [c, k, o] of [['#ffffff', 1.14, 7.8], ['#ff3a1a', 1, 8]]) { const m = new THREE.Mesh(s(k), this.raw(c, { opacity: 0, depthTest: false })); m.renderOrder = o; q.add(m); } q.visible = false; g.add(q); return q; };
      tanda.lurus = isi((k) => new THREE.RingGeometry(.4 - (k - 1) * .28, .52 + (k - 1) * .28, 40)); const mata = (k) => { const s = new THREE.Shape(), w = (k - 1) * .3; s.moveTo(-.2 - w, .1 - w); s.lineTo(-.2 - w, -.34 - w); s.lineTo(.2 + w, -.34 - w); s.lineTo(.2 + w, .1 - w); s.lineTo(.42 + w * 1.6, .1 - w); s.lineTo(0, .52 + w * 1.5); s.lineTo(-.42 - w * 1.6, .1 - w); return new THREE.ShapeGeometry(s); }; tanda.atas = isi(mata);
      const lengkung = (k) => { const s = new THREE.Shape(), w = (k - 1) * .3, r = .5; s.absarc(0, -.1, r + .1 + w, 2.75 + w * .3, 1.15 - w, true); s.lineTo(Math.cos(1.15) * (r + .3 + w), -.1 + Math.sin(1.15) * (r + .3 + w)); s.lineTo(.62 + w * 1.4, .1 - w * .8); s.lineTo(Math.cos(1.15) * (r - .32 - w), -.1 + Math.sin(1.15) * (r - .32 - w)); s.lineTo(Math.cos(1.15 - w) * (r - .1 - w), -.1 + Math.sin(1.15 - w) * (r - .1 - w)); s.absarc(0, -.1, r - .1 - w, 1.15 - w, 2.75 + w * .3, false); return new THREE.ShapeGeometry(s, 16); }; tanda.kait = isi(lengkung);
      return { g, hand, merah, tanda, pita: [] };
    });
    const st = (n, a, b) => { const s = new THREE.Shape(); for (let i = 0; i < n * 2; i++) { const r = i % 2 ? a : b - (i % 4) * .1, u = i / n * 3.1416; s[i ? 'lineTo' : 'moveTo'](Math.cos(u) * r, Math.sin(u) * r); } return s; }; this.bintang = [0, 1].map(() => { const g = new THREE.Group(); for (const [c, s, z] of [['#ff7a1a', 1, 0], ['#ffe14a', .74, .01], ['#ffffff', .42, .02]]) { const m = new THREE.Mesh(new THREE.ShapeGeometry(st(10, .5, 1)), this.raw(c, { depthTest: false })); m.scale.setScalar(s); m.position.z = z; m.renderOrder = 7 + z * 10; g.add(m); } g.visible = false; g.userData.t = 9; G.add(g); return g; });
    // bintang berputar di atas kepala yang goyah
    this.pusing = [0, 1].map(() => { const g = new THREE.Group(); for (let q = 0; q < 5; q++) { const m = new THREE.Mesh(new THREE.ShapeGeometry(st(5, .42, 1)), this.raw('#ffe14a', { transparent: false, depthWrite: true })); m.scale.setScalar(.085); g.add(m); } g.visible = false; G.add(g); return g; });
    this.api = Array.from({ length: 40 }, (_, i) => { const o = new THREE.Mesh(new THREE.SphereGeometry(.018, 8, 6), this.raw(i % 3 ? '#e8fbff' : '#ffffff', { transparent: false, depthWrite: true })); o.visible = false; o.userData.l = 0; G.add(o); return o; }); this.ap = 0; this.fx = [0, 1].map(() => ({ merah: 0, luka: 9, goyang: 0, awas: null, hd: 0 })); this.ramai = 0; this.nonton = [];
  }
  // Dua karakter yang tidak bertanding menonton dari luar tali
  penonton() {
    const W = this.W, pakai = W.players.map((P) => P && P.c), k = CHARS.filter((c) => !pakai.includes(c)).slice(0, 2), id = k.map((c) => c.id).join(); if (id === this.nid) return; this.nid = id; this.nonton.forEach((P) => { this.G.remove(P.g); P.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); });
    this.nonton = k.map((c, q) => { const P = W.animal(c); this.suit(P); this.G.add(P.g); W.look.adopt(P); (P.glint || []).forEach((o) => { o.visible = !W.look.real; }); return P; });
  }
  kejadian(k, d) {
    const f = this.fx; if (k === 'awas') f[d.i].awas = { k: d.k, j: d.j, t: 0, l: d.l, by: d.by }; if (k === 'pukul' && f[1 - d.i].awas) f[1 - d.i].awas.lepas = 0; if (k === 'pukul') f[d.i].hd = d.k === 'kait' ? (d.j ? -1 : 1) : 0;
    if (k === 'kena') { const F = f[d.i], A = f[d.by]; F.merah = d.lewat ? .6 : 1; F.goyang = .7 + d.dmg * .04; F.awas = null; if (d.putus) A.awas = null; A.goyang = Math.max(A.goyang, .18 + d.dmg * .012); const s = this.bintang[d.i], P = this.titik(d.i, 0, d.k === 'atas' ? 1.82 : 1.98, .5); s.position.set(...P); s.userData = { t: 0, r: .2 + d.dmg * .015 }; s.rotation.z = Math.random() * 6; this.percik(P, 6 + Math.round(d.dmg / 2), 2.6); this.ramai = Math.max(this.ramai, .5 + d.dmg * .04); }
    if (k === 'tahan' || k === 'jebol') { this.percik(this.titik(d.i, d.d[0] * .3, 1.85, .72), k === 'jebol' ? 14 : 4, 2); f[d.i].goyang = Math.max(f[d.i].goyang, k === 'jebol' ? .9 : .4); f[d.by].goyang = Math.max(f[d.by].goyang, .15); this.pandang[d.i].hand.forEach((h) => { h.kick = 1; }); f[d.i].awas = null; } if (k === 'luput') f[d.i].awas = null; if (k === 'jatuh' || k === 'bel') { this.ramai = 2.5; f.forEach((q) => { q.awas = null; }); } if (k === 'ronde' || k === 'bel') this.lonceng.userData.t = 0;
  }
  draw(g, dt, o) { const W = this.W; if (W.players[0] !== this.nP) { this.nP = W.players[0]; this.penonton(); } super.draw(g, dt, o); }
  hias(T, dt) {
    for (const f of this.kibar) f.rotation.x = Math.sin(T * 3 + f.userData.k) * .22; const L = this.lonceng; if (L.userData.t !== undefined) { const u = (L.userData.t += dt); L.rotation.x = Math.sin(u * 22) * .5 * Math.exp(-u * 1.8); }
    this.ramai *= Math.exp(-dt * .9); this.nonton.forEach((P, i) => { const a = this.sisi || 0, s = i ? 1 : -1, j = Math.abs(Math.sin(T * (6 + i) + i)) * Math.min(1, this.ramai) * .28, w = Math.min(1, this.ramai), g = Math.sin(T * 9 + i) * .2; P.g.position.set(s * (a ? 3.5 : 1.75), j, a ? s * .9 : -RING.sisi - 1.25); P.g.rotation.set(0, a ? s * Math.PI / 2 : Math.PI, 0); const u = [[-.35 - w * .2, -1 + w * 2, -.2], [.35 + w * .2, -1 + w * 2, -.2]].map((v) => mati(v)); this.limbs(P, i, { arms: u.map((v, q) => ({ u: mati([v[0], v[1] + (q ? g : -g) * w, v[2]]), f: v })), lean: g * .2 * w, yaw: 0, main: 1, legs: null }, dt, T, { legs: [.12, .12] }); });
  }
  tokoh(g, p, dt, t, attract) {
    const W = this.W, i = p.i, P = W.players[i], s = i ? -1 : 1, V = THREE.Vector3; if (!P) return; P.lapis = attract ? 0 : 2 - i; if (P.lapisN !== P.lapis + '/' + W.look.i) { P.lapisN = P.lapis + '/' + W.look.i; this.lapis(P.g, P.lapis); this.dunia[i].forEach((q) => this.lapis(q, P.lapis)); }
    const e = t - p.kenaT, kena = e < .42 ? Math.exp(-e * 9) : 0, beku = g.beku(p), w = t - p.stun, ko = g.rebah(p), menang = (g.st === 'usai' && g.cara !== 'bel' && g.rw === i) || (g.phase === 'over' && g.rwAkhir === i), h = kena && p.kenaK === 'kait' ? p.kenaE : 0, maju = Math.max(...p.pukulT.map((q) => { const u = t - q; return u < .3 ? Math.sin(clamp(u / .3, 0, 1) * 3.14) : 0; }));
    P.g.visible = true; P.g.position.set(s * p.off, Math.abs(Math.sin(t * 5.2 + i)) * .022 * (1 - ko), s * (this.jarak / 2 + kena * .16 - maju * .1 + ko * .55)); P.g.rotation.set(0, i ? Math.PI : 0, 0); if (ko) { P.g.rotation.x = s * ko * 1.42; P.g.position.y = ko * .16; }
    let rig = p.show || p.rig; if (menang) { const a = Math.sin(t * 9) * .12; rig = { arms: [{ u: mati([-.5, .8 + a, 0]), f: mati([-.2, 1, 0]) }, { u: mati([.5, .8 + a, 0]), f: mati([.2, 1, 0]) }], lean: 0, yaw: 0, main: 1, legs: null }; }
    this.limbs(P, i, rig, dt, t, { sit: p.duck * .42 + Math.abs(Math.sin(t * 5.2 + i)) * .02, legs: [.26, .26], lean: clamp(p.off * .42, -.3, .3) - h * kena * .3 + (beku ? Math.sin(w * 7) * .16 : 0), yaw: (p.ai ? p.yaw || 0 : p.rig ? p.rig.yaw * .5 : 0) + h * kena * .6, bow: (p.kenaK === 'kait' ? .06 : .3) * -kena * -1 * (p.kenaK === 'atas' ? -1 : -.8) - p.duck * .1, nod: p.kenaK === 'kait' ? 0 : (p.kenaK === 'atas' ? .75 : .45) * kena + (ko ? .15 : 0), turn: h * kena * 1.1 + (beku ? Math.sin(w * 11) * .4 : 0) }); P.g.updateMatrixWorld(true);
    P.arms.forEach((a, j) => { const G = this.dunia[i][j], q = rig && rig.arms[j], f = q ? new V(s * q.f[0], q.f[1], s * q.f[2]) : new V(0, -1, 0); if (ko) f.applyAxisAngle(new V(1, 0, 0), P.g.rotation.x); f.normalize(); G.visible = true; G.position.copy(P.body.localToWorld(a.hand.clone())).addScaledVector(f, -.04); this.arahkan(G, f, -s); });
    const D = this.pusing[i]; D.visible = (beku || (ko > .5 && !attract)) && !(g.phase === 'over'); if (D.visible) { const h = P.head.getWorldPosition(new V()); D.position.set(h.x, h.y + (ko > .5 ? .35 : .55), h.z); D.children.forEach((m, q) => { const a = q / 5 * 6.283 + t * 4.5; m.position.set(Math.cos(a) * .42, Math.sin(a * 2) * .04, Math.sin(a) * .42); m.rotation.y = i ? 0 : Math.PI; m.rotation.z = t * 3 + q; m.layers.set(P.lapis); m.material.side = THREE.DoubleSide; }); }
  }
  // Letak kepalan sendiri di depan kamera saat memukul
  jalurMata(k, e, w) { const q = (a, b, c) => a.map((v, i) => (1 - w) * (1 - w) * v + 2 * w * (1 - w) * b[i] + w * w * c[i]); return k === 'kait' ? q([e * .5, -.1, -.55], [e * .62, .1, -1.15], [-e * .06, .02, -1.16]) : k === 'atas' ? q([e * .2, -.5, -.55], [e * .14, -.42, -1.05], [e * .02, .07, -1.1]) : q([e * .22, -.24, -.55], [e * .14, -.1, -.9], [e * .02, .01, -1.2]); }
  tangan(g, p, dt, t, cam, as) {
    const i = p.i, Q = this.pandang[i], F = this.fx[i], V = THREE.Vector3, fx = .74 * clamp(as / 1.25, .6, 1), W = this.W, tan = Math.tan(cam.fov * Math.PI / 360), ko = g.rebah(p), beku = g.beku(p); if (Q.c !== W.players[i].c) { const c = (Q.c = W.players[i].c); W.kid = 'tangan'; const m = W.m(c.color, { roughness: .85 }); W.kid = ''; Q.hand.forEach((H) => { H.arm.material = m; }); } Q.g.position.copy(cam.position); Q.g.quaternion.copy(cam.quaternion);
    Q.hand.forEach((H, j) => {
      const e = j ? 1 : -1, h = p.H[j] || [e * .3, 1.5, .4], u = t - p.pukulT[j]; H.kick *= Math.exp(-dt * 9); H.s.visible = H.arm.visible = ko < .5 || !!p.rig; const z = -(.62 + .16 * h[2]), tg = -z * tan; let a = [this.dalam(h[0] * fx, tg * as * .74), this.dalam((h[1] - 1.72) * .6 - .215, tg * .8), z]; if (beku) a[1] -= .16 + Math.sin(t * 9 + j) * .03;
      if (u < .4) { const w = halus((u + .035) / .115), b = u < .16 ? 1 : 1 - halus((u - .16) / .22); a = campur(a, this.jalurMata(p.jenis[j], e, .15 + .85 * w), b); } const k = 1 - Math.exp(-dt * (u < .4 ? 75 : 30)); H.P = H.P ? campur(H.P, a, k) : a;
      const P = new V(...H.P); P.z += H.kick * .12; P.y -= H.kick * .03; const E = new V(e * (.3 + Math.abs(P.x) * .35), -.62 + (p.jenis[j] === 'kait' && u < .35 ? .3 : 0) + P.y * .25, -.18), r = P.clone().sub(E), l = r.length(); r.normalize(); const d = r.clone(); if (u > .3 || u < 0) { d.y += .75; d.z += .1; d.x -= e * .12; } d.normalize(); H.d = H.d ? H.d.lerp(d, k).normalize() : d; H.s.position.copy(P).addScaledVector(H.d, -.06); H.s.scale.setScalar(.6 + .2 * (u < .4 ? halus(u / .1) * (1 - halus((u - .16) / .22)) : 0)); this.arahkan(H.s, H.d, -1); H.arm.position.copy(E); H.arm.scale.set(1, Math.max(.05, l - .06), 1); H.arm.quaternion.setFromUnitVectors(new V(0, 1, 0), r);
    });
    F.merah *= Math.exp(-dt * 5); Q.merah.visible = F.merah > .02 || ko > .3; Q.merah.position.z = -.4; Q.merah.scale.set(tan * as * .82, tan * .82, 1); Q.merah.material.opacity = Math.max(ko * .22, F.merah * .4);
    const A = F.awas; for (const q of Object.values(Q.tanda)) q.visible = false; if (A) { A.t += dt; if (A.lepas !== undefined) A.lepas += dt; const lv = g.lv(g.players[A.by]); if (A.t > A.l + .3 || (A.lepas || 0) > .12 || g.st !== 'main') F.awas = null; else if (lv < 2 || A.t > A.l - .3) {
      const u = clamp(A.t / A.l, 0, 1), q = Q.tanda[A.k], e = A.j ? -1 : 1, s = Math.min(1, as) * .52; q.visible = true; q.position.set(0, .05, -1.3); q.rotation.set(0, 0, 0); if (A.k === 'lurus') { q.scale.setScalar(s * (1.75 - 1.05 * u)); q.position.y = .1; } else if (A.k === 'kait') { q.scale.set(-e * s, s, 1); q.position.x = e * .28 * (1 - u * .8); q.position.y = .1; } else { q.scale.setScalar(s * .9); q.position.y = -.3 + .3 * u; }
      q.children[1].material.color.set(u > .68 ? '#ff2412' : '#ff9a1f'); q.children[1].material.opacity = .5 + .45 * u; q.children[0].material.opacity = .35 + .45 * u; } }
  }
  bidik(g, c, i, as, t, T) {
    const p = g.players[i], L = g.players[1 - i], s = i ? -1 : 1, F = this.fx[i], sh = F.goyang * .045, ko = g.rebah(p), u = t - p.kenaT, kn = u < .5 ? Math.exp(-u * 8) : 0, h = p.kenaK === 'kait' ? p.kenaE || 0 : 0, dongak = p.kenaK === 'kait' ? 0 : (p.kenaK === 'atas' ? .5 : .2) * kn, lr = g.rebah(L), beku = g.beku(p) ? .05 : 0;
    c.position.set(s * (p.off * 1.05 + h * kn * -.1), 2.04 - p.duck * .52 - ko * 1.45 + Math.sin(t * 5.2) * .008, s * (this.jarak / 2 + .1 + kn * .1 + ko * .9)); c.up.set(-s * (p.off * .16 - h * kn * .25 + ko * .3 + Math.sin(t * 6) * beku + sh * Math.sin(T * 60)), 1, 0);
    c.lookAt(s * (p.off * .3 - L.off * .3 - h * kn * .5) + Math.sin(T * 71) * sh, 1.86 - p.duck * .1 + ko * 1.1 + dongak - lr * 1.25 + Math.cos(T * 83) * sh, -s * (this.jarak / 2 + lr * 1.1));
  }
}

const SARUNG = (c) => `<path d="M9 30c-3-9-2-19 6-22 7-3 15 0 17 7 1 5 0 10-3 15v8H11z" fill="${c}"/><path d="M29 19c5-1 7 3 5 7-1 3-4 5-6 5" fill="${c}"/><rect x="10" y="33" width="19" height="7" rx="2" fill="#fff4d6"/>`;
MINI.tinju = {
  nama: 'Tinju Atap', lawan: true, belah: true, pukul: true, ikon: `<g transform="translate(-3 4) rotate(-14 20 24)">${SARUNG('#1fb3a8')}</g><g transform="translate(51 4) scale(-1 1) rotate(-14 20 24)">${SARUNG('#ff4a36')}</g>`,
  ket: 'Tinju dari mata pemain, tanpa memegang apa-apa. Pukul lurus, hook dari samping, atau uppercut dari bawah. Rapatkan kedua tangan di depan muka untuk menahan, geser badan atau menunduk untuk menghindar, lalu balas. Lihat sarung lawan: pukul lewat celahnya. Berdua, layar dibagi dua.',
  aba: 'Angkat kedua tangan di depan muka', mundur: 'Mundur sampai kepala, kedua siku, dan pinggang masuk gambar.', Game: TinjuGame, Stage: TinjuStage, stage: (f) => (f ? f.stage : 'senja'),
  inp: (q) => q, panel: () => '<div class="darah"><i></i></div><div class="tenaga"><i></i></div>', board(e, p) { e.querySelector('strong').textContent = p.poin; },
  frame(e, p, g) { const [a, b] = e._bar || (e._bar = [...e.querySelectorAll('.darah i,.tenaga i')]), bangun = g.st === 'hitung' && g.tumbang === p.i && !p.ai && !p.habis; a.style.width = p.hpTampil + '%'; b.style.width = (bangun ? p.bangun * 100 : p.ten) + '%'; b.parentNode.classList.toggle('kurang', !bangun && p.ten < 25); b.parentNode.classList.toggle('bangun', bangun); if (e._poin !== p.poin) { e._poin = p.poin; this.board(e, p); } },
  peraga(k, d, ui) { ui.world.act.kejadian(k, d); },
  on(k, d, ui, g) {
    ui.world.act.kejadian(k, d); const orang = (i) => !g.players[i].ai, kamu = (i) => ui.who(i) === 'Kamu';
    if (k === 'ronde') { ui.big('Ronde ' + d, d === 1 ? '' : 'Angka ' + g.players.map((p) => p.poin).join(' – ')); Sound.lonceng(1); } if (k === 'mulai') { ui.big('Tinju!'); Sound.tick(1); } if (k === 'sec') { ui.laju(`Ronde ${g.ronde} dari ${RING.ronde} · ${d}`); if (d <= 5 && d > 0) Sound.tick(.6); }
    if (k === 'awas') { Sound.whoosh(.03); if (orang(d.i) && g.lv(g.players[d.by]) === 0) ui.tell(d.i, PUKUL[d.k].saran); } if (k === 'pukul') { Sound.whoosh(.4 + d.pw * .5); if (d.lemah && orang(d.i)) ui.tell(d.i, 'Capek! Tahan dulu'); }
    if (k === 'tahan') { Sound.sarung(); if (orang(d.i)) { ui.tell(d.i, 'Tertahan' + (d.tembus ? ` −${d.tembus}` : ''), true); ui.buzz(d.i); } if (orang(d.by)) ui.tell(d.by, 'Ditahan'); }
    if (k === 'jebol') { Sound.jotos(1); if (orang(d.i)) ui.tell(d.i, 'Pertahananmu jebol!'); if (orang(d.by)) ui.tell(d.by, 'Jebol! Serang!', true); }
    if (k === 'luput') { if (orang(d.i)) { ui.tell(d.i, 'Lolos! Balas!', true); Sound.pass(1); } if (orang(d.by)) ui.tell(d.by, d.cara === 'geser' ? 'Dia bergeser' : 'Dia menunduk'); }
    if (k === 'kena') { Sound.jotos(clamp(d.dmg / 16, .2, 1)); if (orang(d.by)) ui.tell(d.by, (d.telak ? 'Telak!' : d.kontra ? 'Kontra!' : d.runtun > 2 ? d.runtun + ' beruntun!' : PUKUL[d.k].nama + '!') + ` −${Math.round(d.dmg)}`, true); if (orang(d.i)) { ui.tell(d.i, (d.telak && d.k === 'atas' ? 'Uppercut telak!' : 'Kena!') + ` −${Math.round(d.dmg)}`); ui.buzz(d.i); } }
    if (k === 'jatuh') { Sound.crash(); Sound.cheer(false); ui.board(); ui.big(kamu(d.i) ? 'Kamu jatuh!' : ui.who(d.i) + ' jatuh!', d.habis ? '' : orang(d.i) ? 'Naik-turunkan kedua tangan cepat-cepat untuk bangkit!' : ''); ui.laju(''); }
    if (k === 'hitung') { Sound.tick(.2 + d.n * .08); ui.big(String(d.n), orang(d.i) && !g.players[d.i].habis ? 'Naik-turunkan kedua tangan cepat-cepat!' : ''); } if (k === 'bangkit') { Sound.pass(3); ui.big(kamu(d.i) ? 'Kamu bangkit!' : ui.who(d.i) + ' bangkit!'); }
    if (k === 'bel') { ui.board(); ui.laju(''); Sound.lonceng(3); Sound.cheer(d.akhir); if (d.cara === 'bel') ui.big('Bel!', 'Angka ' + g.players.map((p) => p.poin).join(' – ')); else ui.big(d.cara + '!', ui.who(d.w) + (kamu(d.w) ? ' menang!' : ' menang')); }
  },
  hasil(g) { const [a, b] = g.players, c = { KO: 'Menang KO', TKO: 'Menang TKO', bel: 'Menang angka' }[g.cara], s = Math.abs(a.poin - b.poin) < 1 && g.cara === 'bel'; return { teks: `${s ? 'Angka sama' : c} di ronde ${g.ronde} · angka ${a.poin} : ${b.poin} · pukulan masuk ${a.kena} lawan ${b.kena} · menghindar ${a.elakN} lawan ${b.elakN}` }; },
};
if (typeof module !== 'undefined') module.exports = { TinjuGame, TinjuStage, RING, PUKUL, SIKAP, jalurPukul };
