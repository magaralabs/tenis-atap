// Gerak seluruh badan: lompat, jongkok, geser, dan tendang dari webcam; lompat dari sensor HP.

// Webcam. Semua ukuran dalam panjang batang badan (bahu ke pinggul), supaya tidak tergantung jauhnya dari kamera.
//   y: naik (+) / turun (-) dari posisi berdiri; x: geser ke kanan layar (+); duck: sedang jongkok
class BodyMove {
  constructor(emit) { this.emit = emit || (() => {}); this.reset(); }
  reset() { this.h = []; this.near = []; this.ups = []; this.young = 0; this.u = 0; this.base = null; this.bx = 0; this.calm = 0; this.lowAt = 0; this.armed = true; this.at = -9; this.low = 0; this.y = this.x = this.v = 0; this.duck = false; this.fh = [[], []]; this.kickAt = -9; this.kick = null; this.kickOk = true; }
  // Tempat berdiri sekarang menjadi tengah
  centre() { if (this.sx !== undefined) this.bx = this.sx; }
  push(t, p) {
    const ls = p[11], rs = p[12]; if (ls.v < .5 || rs.v < .5) return this.y; const hip = p[23].v > .5 && p[24].v > .5, sx = (ls.x + rs.x) / 2, sy = (ls.y + rs.y) / 2, w = Math.hypot(ls.x - rs.x, ls.y - rs.y);
    const u = hip ? Math.hypot((p[23].x + p[24].x) / 2 - sx, (p[23].y + p[24].y) / 2 - sy) : w * 1.4; if (!this.h.length || t - this.t > .5 || t <= this.t) { this.reset(); this.u = Math.max(.03, u); this.base = sy; this.bx = this.sx = sx; this.t = this.young = this.lowAt = t; this.h.push([t, 0]); return 0; }
    const dt = t - this.t; this.t = t; this.sx = sx; this.u += (Math.max(.03, u) - this.u) * (1 - Math.exp(-dt * 1.2));
    // Baru terlihat, mungkin sedang di udara: titik terendah pada 0,7 detik pertama adalah posisi berdirinya
    if (t - this.young < .7 && sy > this.base) this.base = sy;
    const y = (this.base - sy) / this.u, h = this.h, R = this.near; R.push([t, y]); while (t - R[0][0] > .45) R.shift(); const low = R.reduce((m, q) => Math.min(m, q[1]), 9); h.push([t, y]); while (h.length > 2 && t - h[0][0] > .11) h.shift(); const v = (y - h[0][1]) / Math.max(.02, t - h[0][0]); this.v = v; this.y = y; this.x = (sx - this.bx) / this.u;
    // Lompat: badan naik cepat dan sudah lebih tinggi dari posisi berdiri. Bangun dari jongkok tidak dihitung.
    if (this.armed && v > .85 && y > .055) { this.armed = false; this.at = t; this.low = y; if (Math.abs(low) < .3) this.base -= (low + .02) * this.u * .3; this.emit('hop', { power: Math.round(clamp01((v - .8) / 2.6) * 100) / 100 }); }
    else if (!this.armed && t - this.at > .16 && v < .2) { if (v < -.4) this.low = 9; if (y < .09 || (v > -.15 && this.low === 9) || t - this.at > .9) { this.armed = true; if (Math.abs(y) < .12) this.base -= y * this.u * .2; } }
    // Badan naik-turun berirama tetapi selalu di bawah posisi berdiri: posisi berdirinya yang salah
    if (v > .85 && y - low > .09 && y < .055) { const U = this.ups; if (!U.length || t - U[U.length - 1] > .25) { U.push(t); if (U.length > 2) U.shift(); if (U.length > 1 && t - U[0] < 1) { this.base -= (low + .02) * this.u; U.length = 0; } } }
    // Lebih tinggi dari posisi berdiri selama ini tidak mungkin melompat: tadi ia terlihat pertama kali saat membungkuk
    if (y < .12) this.lowAt = t; else if (t - this.lowAt > .75) { this.base -= low * this.u; this.lowAt = t; R.length = h.length = 0; h.push([t, 0]); }
    this.duck = this.duck ? y < -.2 : y < -.31;
    // Posisi berdiri disesuaikan pelan-pelan saat badan tenang
    this.calm = Math.abs(v) < .3 ? this.calm + dt : 0; if (this.calm > .25) { const near = Math.abs(y) < .16; if (near || this.calm > 3) this.base -= y * this.u * (1 - Math.exp(-dt * (near ? 1.6 : .8))); if (Math.abs(this.x) < .16) this.bx += this.x * this.u * (1 - Math.exp(-dt * .5)); }
    this.leg(t, p, hip); return y;
  }
  // Tendang: pergelangan kaki bergerak cepat terhadap pinggul
  leg(t, p, hip) {
    if (!hip) return; const hx = (p[23].x + p[24].x) / 2, hy = (p[23].y + p[24].y) / 2; let best = null;
    [27, 28].forEach((k, i) => { const q = p[k], h = this.fh[i]; if (q.v < .45) { h.length = 0; return; } h.push([t, (q.x - hx) / this.u, (q.y - hy) / this.u]); while (h.length > 3) h.shift(); if (h.length < 3) return; const [a, b, c] = h, d1 = Math.hypot(c[1] - b[1], c[2] - b[2]) / Math.max(.008, c[0] - b[0]), d2 = Math.hypot(b[1] - a[1], b[2] - a[2]) / Math.max(.008, b[0] - a[0]), s = Math.min(d1, d2); if (!best || s > best.s) best = { s, i, dx: c[1] - a[1], dy: a[2] - c[2] }; });
    if (!best) return; if (this.kick) { const k = this.kick; if (best.i === k.i) { k.s = Math.max(k.s, best.s); k.dx += best.dx / 2; k.dy += best.dy / 2; } if (t - this.kickAt > .12) { const l = Math.hypot(k.dx, k.dy) || 1; this.kick = null; this.emit('kick', { power: clamp01((k.s - 2.4) / 6), dir: Math.max(-1, Math.min(1, k.dx / l * 1.25)), loft: clamp01((k.s - 3) / 7) }); } }
    else if (this.kickOk && best.s > 3.3 && Math.abs(this.v) < 1.6) { this.kick = { ...best }; this.kickAt = t; this.kickOk = false; } else if (!this.kickOk && t - this.kickAt > .6 && best.s < 1.4) this.kickOk = true;
  }
}
const clamp01 = (v) => Math.min(1, Math.max(0, v));

// HP dipegang atau dikantongi: tolakan kaki, lalu sesaat melayang (percepatan mendekati nol). Tidak tergantung arah HP.
class HopDetector {
  constructor(emit) { this.emit = emit; this.n = Math.floor(Math.random() * 1e6); this.push0(); }
  push0() { this.imp = 0; this.impAt = -9; this.free = 0; this.ok = true; this.at = -9; this.t = 0; }
  push(t, g) {
    if (!g || !Number.isFinite(g.x)) return; const G = Math.hypot(g.x, g.y, g.z) / 9.81, dt = Math.min(.05, Math.max(0, t - this.t)); this.t = t;
    if (G > 1.25) { this.imp = (t - this.impAt > .3 ? 0 : this.imp) + (G - 1) * 9.81 * dt; this.impAt = t; if (t - this.at > .22) this.ok = true; }
    this.free = G < .55 ? this.free + dt : 0;
    if (this.ok && this.free > .09 && this.imp > .5 && t - this.impAt < .28 && t - this.at > .28) { this.ok = false; this.at = t; this.n++; this.emit(this.n, Math.round(clamp01((this.imp - .5) / 2) * 100) / 100); this.imp = 0; }
  }
}
