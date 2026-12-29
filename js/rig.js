// Gerak pemain asli -> sendi karakter.
// Kerangka karakter: x = kanan, y = atas, -z = depan (ke arah net). Quaternion [x, y, z, w].
// rig = { yaw, main, arms: [kiri, kanan], r: arah raket (webcam) | q: posisi raket (HP) }
//   lengan = { u: arah lengan atas, f: arah lengan bawah } atau null jika tidak terbaca. main: 1 = raket di tangan kanan, 0 = kiri.
const rigUnit = (v, d = [0, -1, 0]) => { const l = Math.hypot(v[0], v[1], v[2]); return l > 1e-6 ? [v[0] / l, v[1] / l, v[2] / l] : d; };
const qMul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qTurn = (x, y, z, ang) => { const s = Math.sin(ang / 2); return [x * s, y * s, z * s, Math.cos(ang / 2)]; };
const qInv = (q) => [-q[0], -q[1], -q[2], q[3]];
const qRot = (q, v) => { const r = qMul(qMul(q, [v[0], v[1], v[2], 0]), qInv(q)); return [r[0], r[1], r[2]]; };
const qNorm = (q) => { const l = Math.hypot(...q); return l > 1e-6 ? q.map((c) => c / l) : [0, 0, 0, 1]; };

// Penghalus yang mengikuti kecepatan: tenang saat diam, nyaris tanpa jeda saat mengayun (One Euro).
class Smooth {
  constructor(min, beta) { this.min = min; this.beta = beta; this.v = null; }
  push(t, v) {
    if (!this.v || t - this.t > .4 || t <= this.t) { this.v = v.slice(); this.d = v.map(() => 0); this.t = t; return this.v; }
    const dt = t - this.t, k = (fc) => 1 / (1 + 1 / (6.283 * fc * dt)), kd = k(3); this.t = t;
    this.d = this.d.map((d, i) => d + ((v[i] - this.v[i]) / dt - d) * kd); const a = k(this.min + this.beta * Math.hypot(...this.d));
    return (this.v = this.v.map((o, i) => o + (v[i] - o) * a));
  }
}

// Webcam. p: titik pose (x sudah dicerminkan dan dikali rasio, z dalam lebar bahu); w: titik yang sama dalam meter.
class BodyRig {
  constructor() { this.f = {}; }
  reset() { this.f = {}; }
  // Arah kiri-kanan dan atas-bawah dari gambar (paling teliti), kedalaman dari perkiraan 3D.
  vec(t, name, x, y, z) { const f = this.f[name] || (this.f[name] = [new Smooth(2.5, 5), new Smooth(1.3, 3)]), a = f[0].push(t, [x, y]), b = f[1].push(t, [z]); return [a[0], a[1], b[0]]; }
  push(t, p, w, main = 1) {
    const len = (a, i, j) => Math.hypot(a[i].x - a[j].x, a[i].y - a[j].y), torso = (a) => len(a, 11, 12) + len(a, 11, 23) + len(a, 12, 24);
    const k = w ? torso(w) / Math.max(.01, torso(p)) : .36 / Math.max(.01, len(p, 11, 12));
    const seg = (name, a, b) => this.vec(t, name, (b.x - a.x) * k, (a.y - b.y) * k, (b.z - a.z) * .36);
    const arm = (n, S, E, W) => (p[E].v > .3 && p[W].v > .25 ? { u: rigUnit(seg('u' + n, p[S], p[E])), f: rigUnit(seg('f' + n, p[E], p[W])) } : null);
    const arms = [arm(0, 11, 13, 15), arm(1, 12, 14, 16)], c = seg('s', p[11], p[12]), W = main ? 16 : 15, A = arms[main]; let r = null;
    if (A) { const a = p[W + 2], b = p[W + 4], h = rigUnit(seg('h' + main, p[W], { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 }), A.f); r = rigUnit(A.f.map((v, i) => v + h[i] * .8), A.f); }
    // Untuk mode tiru pose: badan miring (radian, + = ke kanan) dan kaki yang terbuka ke samping, null kalau kaki di luar gambar
    const on = (i) => p[i] && p[i].v > .5 && p[i].y < 1.02, one = (n, v) => { const f = this.f[n] || (this.f[n] = new Smooth(1.6, 2)); return f.push(t, [v])[0]; };
    const lean = on(23) && on(24) ? Math.atan2((p[11].x + p[12].x - p[23].x - p[24].x) / 2, Math.max(.02, (p[23].y + p[24].y - p[11].y - p[12].y) / 2)) : Math.atan2(-c[1], Math.max(.02, Math.abs(c[0])));
    const leg = (h, a, e) => one('l' + h, Math.atan2(e * (p[a].x - p[h].x), Math.max(.02, p[a].y - p[h].y))), legs = [23, 24, 25, 26, 27, 28].every(on) ? [leg(23, 27, -1), leg(24, 28, 1)] : null;
    return { arms, r, main, lean: one('m', lean), legs, yaw: Math.max(-1.1, Math.min(1.1, Math.atan2(-c[2], Math.max(.02, c[0])) * .85)) };
  }
}

// HP: posisi raket dari giroskop, dijaga tetap tegak oleh gravitasi.
class PhoneAttitude {
  constructor(flip = 1) { this.flip = flip; this.w = null; this.t = 0; this.yaw = null; }
  // t detik; g: percepatan termasuk gravitasi (m/s2); r: rotationRate derajat/detik (alpha = x, beta = y, gamma = z)
  push(t, g, r) {
    const ok = g && Number.isFinite(g.x) && Number.isFinite(g.y) && Number.isFinite(g.z), G = ok ? Math.hypot(g.x, g.y, g.z) : 0, up = ok && G > 1 ? [g.x, g.y, g.z].map((v) => v * this.flip / G) : null;
    if (!this.w) { if (!up) return; const c = [up[1], -up[0], 0], l = Math.hypot(...c); this.w = l > 1e-6 ? qTurn(c[0] / l, c[1] / l, 0, Math.acos(Math.max(-1, Math.min(1, up[2])))) : up[2] > 0 ? [0, 0, 0, 1] : [1, 0, 0, 0]; this.t = t; return; }
    const dt = Math.min(.1, Math.max(0, t - this.t)), has = r && Number.isFinite(r.alpha) && Number.isFinite(r.beta) && Number.isFinite(r.gamma); this.t = t;
    const o = has ? [r.alpha, r.beta, r.gamma].map((v) => v * Math.PI / 180) : [0, 0, 0];
    if (up) { const v = qRot(qInv(this.w), [0, 0, 1]), k = (has ? 1.6 : 9) * Math.exp(-(((G / 9.81 - 1) / (has ? .12 : .5)) ** 2)); o[0] += k * (up[1] * v[2] - up[2] * v[1]); o[1] += k * (up[2] * v[0] - up[0] * v[2]); o[2] += k * (up[0] * v[1] - up[1] * v[0]); }
    const s = Math.hypot(...o); if (s > 1e-6) this.w = qNorm(qMul(this.w, qTurn(o[0] / s, o[1] / s, o[2] / s, s * dt)));
  }
  // Pemain sedang menghadap layar sambil melihat HP: arah itu menjadi "depan".
  centre() { if (!this.w) return; const y = qRot(this.w, [0, 1, 0]), z = qRot(this.w, [0, 0, 1]), a = y[0] - z[0], b = y[1] - z[1]; if (Math.hypot(a, b) > .2) this.yaw = Math.atan2(b, a) - Math.PI / 2; }
  // Raket memanjang ke +x dengan muka menghadap z; di HP itu sisi atas dan layarnya.
  get q() { if (!this.w) return null; if (this.yaw === null) this.centre(); return qMul(qMul(qMul(qTurn(1, 0, 0, -Math.PI / 2), qTurn(0, 0, 1, -(this.yaw || 0))), this.w), qTurn(0, 0, 1, Math.PI / 2)); }
}
// Sensor HP hanya tahu kemiringan raket, jadi letak lengan diperkirakan dari arah raket itu.
function phoneRig(q) {
  q = qNorm(q); const d = qRot(q, [1, 0, 0]);
  return { q, main: 1, yaw: -d[0] * .4, arms: [null, { u: rigUnit([d[0] * .45 + .62, d[1] * .45 - .55, d[2] * .45 - .1]), f: rigUnit([d[0] * .75 + .08, d[1] * .75 - .08, d[2] * .75 - .4]) }] };
}
if (typeof module !== 'undefined') module.exports = { Smooth, BodyRig, PhoneAttitude, phoneRig, qMul, qTurn, qRot, qInv, qNorm, rigUnit };
