// Membaca pukulan tinju dari titik badan di webcam. Pukulan lurus menuju kamera nyaris tidak menggeser kepalan di gambar,
// yang tampak justru sikunya: saat lengan terjulur ke depan, siku naik mendadak ke setinggi bahu.
// Hook: kepalan melebar lalu menyapu ke tengah. Uppercut: kepalan turun lalu melesat naik melewati dagu.
// Ciri-ciri gerak itu dinilai oleh jaringan kecil (js/jotos.js) yang dilatih dari orang 3D yang meninju di depan kamera tiruan.
// Semua ukuran dalam panjang batang badan (bahu ke pinggul), dihitung dari tengah kedua bahu. l = ke luar, y = ke atas.
const BACA = { lama: .32, ulang: .2, yakin: { lurus: .4, kait: .5, atas: .5 } };
const JENIS_PUKUL = ['lurus', 'kait', 'atas'];
class BacaPukul {
  constructor(emit) { this.emit = emit || (() => {}); this.reset(); }
  reset() { this.h = [[], []]; this.diam = [null, null]; this.at = [-9, -9]; this.siap = [true, true]; this.T = 0; this.t = -9; this.jaga = false; this.jg = 0; }
  push(t, p) {
    const a = p[11], b = p[12]; if (a.v < .5 || b.v < .5) return; if (t - this.t > .4 || t <= this.t) this.reset(); const dt = Math.min(.1, t - this.t); this.t = t;
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, hip = p[23].v > .5 && p[24].v > .5, T = Math.max(.05, hip ? Math.hypot((p[23].x + p[24].x) / 2 - mx, (p[23].y + p[24].y) / 2 - my) : Math.hypot(a.x - b.x, a.y - b.y) * 1.8); this.T = this.T ? this.T + (T - this.T) * (1 - Math.exp(-dt * 2)) : T;
    let dekat = 0; for (const j of [0, 1]) {
      const e = j ? 1 : -1, W = p[15 + j], S = p[13 + j], h = this.h[j]; if (W.v < .2 || S.v < .2) { h.length = 0; continue; }
      const q = [t, e * (W.x - mx) / this.T, (my - W.y) / this.T, e * (S.x - mx) / this.T, (my - S.y) / this.T], o = h[h.length - 1]; h.push(q); while (t - h[0][0] > BACA.lama) h.shift(); if (q[2] > -.32 && q[2] < .7 && q[1] < .5 && q[1] > -.3) dekat++;
      // Letak tangan saat tenang, sebagai pembanding
      const D = this.diam[j]; if (!D) this.diam[j] = q.slice(1); else if (o) { const v = Math.hypot(q[1] - o[1], q[2] - o[2]) / Math.max(.01, t - o[0]), k = 1 - Math.exp(-dt * (v < .5 ? 7 : v < 1.2 ? 1.5 : .3)); for (let c = 0; c < 4; c++) D[c] += (q[c + 1] - D[c]) * k; }
    }
    this.jg += ((dekat > 1 ? 1 : 0) - this.jg) * (1 - Math.exp(-dt * 16)); this.jaga = this.jaga ? this.jg > .3 : this.jg > .6;
    const K = [0, 1].map((j) => this.cari(j, t)); if (K[0] && K[1]) K[K[0].s >= K[1].s ? 1 : 0] = null;
    K.forEach((k, j) => { if (!k || t - this.at[1 - j] < .1) return; this.at[j] = t; this.siap[j] = false; this.emit({ j, k: k.k, pw: k.pw }); });
  }
  // Ciri gerak tangan j sekarang; null kalau belum cukup terlihat
  ciri(j) {
    const h = this.h[j], n = h.length, D = this.diam[j]; if (n < 3 || !D) return null; const q = h[n - 1], cari = (H, s) => { let i = H.length - 1; while (i > 0 && q[0] - H[i][0] < s) i--; return H[i]; }, r = cari(h, .055), dt = Math.max(.02, q[0] - r[0]), c = cari(h, .13);
    let out = h[0], low = h[0], lsy = 9, hi = -9; for (const v of h) { if (v[1] > out[1]) out = v; if (v[2] < low[2]) low = v; lsy = Math.min(lsy, v[4]); hi = Math.max(hi, v[2]); }
    const o = this.h[1 - j], m = o.length, O = m > 2 ? [o[m - 1][2] - Math.min(...o.map((v) => v[2])), Math.max(...o.map((v) => v[1])) - o[m - 1][1], o[m - 1][4] - Math.min(...o.map((v) => v[4])), (o[m - 1][2] - cari(o, .055)[2]) / dt * .1] : [0, 0, 0, 0];
    return [q[1], q[2], q[3], q[4], ...D, out[1], low[2], lsy, hi, out[2], out[4], low[1], ...[1, 2, 3, 4].map((i) => (q[i] - r[i]) / dt * .1), ...[1, 2, 3, 4].map((i) => q[i] - c[i]), Math.hypot(q[1] - q[3], q[2] - q[4]), ...O];
  }
  cari(j, t) {
    const h = this.h[j], n = h.length; if (n < 3) return null; const q = h[n - 1], r = h[Math.max(0, n - 3)], dt = Math.max(.02, q[0] - r[0]), v = Math.hypot(q[1] - r[1], q[2] - r[2]) / dt, vs = Math.hypot(q[3] - r[3], q[4] - r[4]) / dt;
    if (!this.siap[j]) { if (t - this.at[j] > BACA.ulang && (v + vs < 1.3 || t - this.at[j] > .5)) { this.siap[j] = true; h.splice(0, n - 1); } return null; }
    if (v + vs < 1) return null; const c = this.ciri(j); if (!c) return null; const s = jotosNilai(c), k = s[1] > s[2] ? (s[1] > s[3] ? 1 : 3) : s[2] > s[3] ? 2 : 3, ya = 1 - s[0]; if (ya < BACA.yakin[JENIS_PUKUL[k - 1]]) return null;
    return { k: JENIS_PUKUL[k - 1], s: ya, pw: Math.round(clamp01((Math.max(v, vs * 1.6) - 1.8) / 5.5) * 100) / 100 };
  }
}
if (typeof module !== 'undefined') module.exports = { BacaPukul, BACA, JENIS_PUKUL };
