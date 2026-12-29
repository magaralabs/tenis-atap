// Dasar semua permainan selain tenis. Berkas ini hanya aturan dan hitungan, tanpa gambar.
const MINI = {}; // daftar permainan; tiap permainan mendaftarkan diri di berkasnya sendiri

// Titik badan karakter dalam meter dari gerak pemain. x, y: letak kaki. Dipakai untuk menghitung kena atau tidak.
function rigPoints(r, x = 0, y = 0) {
  const F = FIG, S = F.size, t = -((r && r.lean) || 0), R = (a, b) => [x + S * (a * Math.cos(t) - b * Math.sin(t)), y + S * (F.body + a * Math.sin(t) + b * Math.cos(t))], L = (r && r.legs) || [.07, .07];
  const arms = [-1, 1].map((e, i) => { const q = (r && r.arms && r.arms[i]) || { u: [e * .2, -.98, 0], f: [e * .2, -.98, 0] }, s = R(e * .36, .43), el = [s[0] + q.u[0] * F.l1 * S, s[1] + q.u[1] * F.l1 * S]; return [s, el, [el[0] + q.f[0] * F.l2 * S, el[1] + q.f[1] * F.l2 * S]]; });
  return { arms, head: R(0, .84), chest: R(0, .3), belly: R(0, 0), feet: [-1, 1].map((e, i) => [[x + e * .17 * S, y + F.hip * S], [x + S * (e * .17 + e * Math.sin(L[i]) * .55), y + S * (F.hip - Math.cos(L[i]) * .55)]]) };
}
// Jarak titik ke ruas garis
function segDist(px, py, a, b) { const dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy, t = l ? Math.min(1, Math.max(0, ((px - a[0]) * dx + (py - a[1]) * dy) / l)) : 0; return Math.hypot(px - a[0] - dx * t, py - a[1] - dy * t); }
// Cermin: karakter yang menghadap pemain tetap bergerak ke sisi layar yang sama
const rigMirror = (r) => { const v = (a) => [-a[0], a[1], a[2]], m = (a) => a && { u: v(a.u), f: v(a.f) }; return r && { ...r, arms: [m(r.arms[1]), m(r.arms[0])], lean: -(r.lean || 0), yaw: -(r.yaw || 0), legs: r.legs && [r.legs[1], r.legs[0]], main: 1 - r.main, r: r.r && v(r.r) }; };

// Hitungan mundur, menunggu pemain yang keluar dari kamera, dan akhir permainan
class Ajang {
  constructor(cb) { this.cb = cb; this.rnd = Math.random; this.players = []; this.n = 1; this.phase = 'idle'; this.t = 0; }
  r(a = 0, b = 1) { return a + this.rnd() * (b - a); }
  // o: { demo, foe } ; foe = lawan komputer untuk pemain ke-2
  start(n, o = {}) { this.n = n; this.foe = o.foe || null; this.demo = !!o.demo; this.t = 0; this.phase = this.demo ? 'play' : 'count'; this.wait = 3.3; this.say = 4; this.lost = -1; this.held = 0; this.players = Array.from({ length: n }, (_, i) => ({ i, ai: this.demo ? (o.foe || FOES[1]) : i === 1 && this.foe ? this.foe : null, rig: null, mv: null, seenT: 0, hitT: -9, passT: -9 })); this.make(); }
  // inp[i]: { rig, mv } | null (tidak terlihat kamera)
  step(dt, inp) {
    this.t += dt; const P = this.players; P.forEach((p, i) => { const q = p.ai ? null : inp[i]; p.inp = q; p.rig = q ? q.rig || null : null; p.mv = q ? q.mv || null : null; if (p.ai || q) p.seenT = this.t; });
    if (this.phase === 'count') { this.wait -= dt; const c = Math.ceil(this.wait); if (c < this.say) { this.say = c; if (c > 0) this.cb('count', c); } if (this.wait <= 0) { this.phase = 'play'; this.t0 = this.t; this.cb('go'); } }
    else if (this.phase === 'play' && !this.demo) { const g = P.findIndex((p) => this.t - p.seenT > .7); if (g !== this.lost) { this.lost = g; this.cb('lost', g); } if (g >= 0 && this.held < 8) { this.held += dt; return this.idle(dt); } if (g < 0) this.held = 0; }
    this.play(dt);
  }
  idle() {}
  input() {}
  end(w) { if (this.phase !== 'play') return; this.phase = 'over'; this.cb('over', { w }); }
}
