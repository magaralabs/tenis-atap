// Logika tenis tanpa gambar: bola, ayunan, lawan komputer, skor.
// Sumbu: x ke samping, y ke atas, z sepanjang lapangan. Sisi 0 di z>0 (dekat), sisi 1 di z<0 (jauh).
const G = 9.8, HALF_W = 4.115, HALF_L = 11.885, NET_H = 0.95, BASE_Z = 12.4;
const EARLY = 0.42, LATE = 0.24, SWEET = 0.05; // jendela waktu ayunan, detik
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
// Seberapa jauh (meter) bola melebar jika tangan menyapu penuh ke samping dengan tenaga p.
const sideways = (p) => 2 + 1.2 * p + 3.8 * p ** 5;
const BOX = 6.4; // garis servis
const sgn = (side) => (side ? -1 : 1);

class Sim {
  constructor(cb, rnd = Math.random) { this.cb = cb; this.rnd = rnd; this.t = 0; this.phase = 'idle'; this.players = []; this.ball = this.newBall(); }
  newBall() { return { x: 0, y: 1, z: 0, vx: 0, vy: 0, vz: 0, live: false, held: true, bounces: 0, by: 0, spin: 'flat' }; }
  r(a = 0, b = 1) { return a + this.rnd() * (b - a); }

  // who: [{human, char, ai}, ...]
  start(who, games) {
    this.players = who.map((w, side) => ({ side, human: !!w.human, char: w.char, ai: w.ai || null, x: 0, z: sgn(side) * BASE_Z, vx: 0, vz: 0, tx: 0, tz: sgn(side) * BASE_Z, plan: null, swing: null, pend: null, lastSwing: -9, wait: 0, mood: '' }));
    this.need = Math.ceil(games / 2); this.games = [0, 0]; this.pts = [0, 0];
    this.server = this.rnd() < .5 && who[1].human ? 1 : 0;
    this.rally = 0; this.best = 0; this.stats = [{ hit: 0, ace: 0, top: 0 }, { hit: 0, ace: 0, top: 0 }];
    this.ready();
  }

  ready(second) {
    this.serveNo = second ? 2 : 1;
    const s = this.server, r = 1 - s, ad = (this.pts[0] + this.pts[1]) % 2, d = ad ? -1 : 1;
    const S = this.players[s], R = this.players[r];
    S.tx = sgn(s) * .9 * d; S.tz = sgn(s) * 12.15; R.tx = sgn(r) * 3 * d; R.tz = sgn(r) * 12.7;
    for (const p of this.players) { p.plan = p.pend = p.swing = null; p.mood = ''; p.wait = 0; }
    this.court = d; this.phase = 'ready'; this.phT = this.t; this.rally = 0; this.ball = this.newBall(); this.ball.by = s;
    this.aiServeAt = this.t + this.r(1.5, 2.1);
    this.cb('ready', { side: s, second: !!second });
  }

  scoreText() {
    const [a, b] = this.pts, n = ['0', '15', '30', '40'];
    if (a >= 3 && b >= 3) return a === b ? ['40', '40'] : a > b ? ['Adv', '40'] : ['40', 'Adv'];
    return [n[Math.min(a, 3)], n[Math.min(b, 3)]];
  }
  finalText(w) { return `${this.games[w]}–${this.games[1 - w]}`; }
  callText() {
    const [a, b] = this.pts;
    if (a >= 3 && b >= 3) return a === b ? 'Deuce' : 'Advantage';
    const s = this.scoreText(); return s[this.server] + ' – ' + s[1 - this.server];
  }

  // Ayunan masuk. power 0..1 = kecepatan tangan; dir -1..1 = arah tangan (kiri..kanan pemain, kosong jika tak diketahui);
  // loft -1..1 = bawah..atas. lag = perkiraan keterlambatan jaringan (detik); seq menyatukan kiriman susulan.
  swing(side, sw) {
    const p = this.players[side]; if (!p) return;
    const pw = clamp(sw.power, .05, 1), loft = clamp(sw.loft || 0, -1, 1), dir = Number.isFinite(sw.dir) ? clamp(sw.dir, -1, 1) : undefined;
    if (p.pend && sw.seq === p.pend.seq) { p.pend.power = Math.max(p.pend.power, pw); p.pend.loft = loft; p.pend.dir = dir; return; }
    if (sw.seq !== undefined && sw.seq === p.seq) return;
    p.seq = sw.seq;
    if (this.phase === 'ready' && this.server === side) { if (this.t - this.phT > .5) { if (sw.lob) this.cb('timing', { side, text: sw.lob }); else this.toss(!sw.quick); } return; }
    const at = this.t - clamp(sw.lag || 0, 0, .18);
    if (this.phase === 'toss' && this.server === side) {
      const dt = this.tossHit - at;
      if (dt > .5) return;
      p.pend = { seq: sw.seq, power: pw, loft, dir, dt, at: Math.max(this.t + .12, Math.min(this.tossHit, this.t + .3)), serve: true };
      this.anim(p, 'serve', p.pend.at); return;
    }
    if (this.t - p.lastSwing < .24) return;
    p.lastSwing = this.t;
    if (this.phase === 'rally' && p.plan && !p.plan.done) {
      const dt = p.plan.at - at;
      if (dt < EARLY && dt > -LATE) {
        p.pend = { seq: sw.seq, power: pw, loft, dir, dt, at: Math.max(p.plan.at, this.t + .12) };
        p.plan.done = true;
        this.anim(p, p.plan.kind, p.pend.at); return;
      }
      if (dt >= EARLY && dt < 1.1) this.cb('timing', { side, text: 'Terlalu cepat' });
    }
    this.anim(p, 'fh', this.t + .08);
  }

  // Lemparan servis dengan tangan yang bebas (webcam)
  throwUp(side) { if (this.phase === 'ready' && this.server === side && this.t - this.phT > .35) this.toss(true); }

  anim(p, kind, hitAt) { p.swing = { kind, t0: this.t, hit: hitAt }; this.cb('swing', { side: p.side, kind }); }

  // high: lemparan lewat ayunan dibuat lebih tinggi, supaya sempat mengambil ancang-ancang lagi
  toss(high) {
    const b = this.ball, p = this.players[this.server];
    this.phase = 'toss'; this.phT = this.t; b.held = false; b.live = false;
    b.x = p.x + .25 * sgn(p.side); b.y = 1.35; b.z = p.z - .45 * sgn(p.side); b.vx = 0; b.vz = 0; b.vy = high ? 8 : 6;
    this.tossHit = this.t + (high ? 1.42 : .74); this.cb('toss', { side: p.side });
  }

  // Kecepatan awal agar bola mendarat di (tx,tz) setelah T detik; T diperpanjang sampai lolos net.
  aim(b, tx, tz, T, clear, g) {
    for (let i = 0; i < 60; i++) {
      const vy = (.1 - b.y + .5 * g * T * T) / T, tn = T * b.z / (b.z - tz), y = b.y + vy * tn - .5 * g * tn * tn;
      if (clear === null || b.z * tz > 0 || y > NET_H + clear) { b.vx = (tx - b.x) / T; b.vz = (tz - b.z) / T; b.vy = vy; return T; }
      T *= 1.04;
    }
    return T;
  }

  // g: gravitasi semu selama terbang. Topspin membuat bola kencang tetap menukik ke dalam lapangan.
  launch(side, tx, tz, T, clear, spin, serve, g = G) {
    const b = this.ball;
    T = this.aim(b, tx, tz, T, clear, g); b.g = g;
    Object.assign(b, { live: true, held: false, bounces: 0, by: side, spin, serve: !!serve, good: false, landX: tx, landZ: tz, landAt: this.t + T });
    const kmh = Math.hypot(b.vx, b.vy, b.vz) * 3.6;
    this.phase = 'rally'; this.rally++; this.best = Math.max(this.best, this.rally);
    const st = this.stats[side]; st.hit++; st.top = Math.max(st.top, kmh);
    const me = this.players[side];
    me.plan = null; me.pend = null; me.tx = clamp(-tx * .18, -1, 1); me.tz = sgn(side) * BASE_Z; me.wait = this.t + .22;
    this.plan(this.players[1 - side]);
    this.cb('hit', { side, kmh, spin, serve: !!serve, x: b.x, y: b.y, z: b.z });
    return kmh;
  }

  serveHit(side, power, q, dir) {
    const p = this.players[side], b = this.ball, s = sgn(side), d = this.court;
    b.x = p.x + .3 * s; b.z = p.z - .5 * s; b.y = clamp(b.y, 2.3, 2.95);
    let tx = -s * d * (dir === undefined ? this.r(.5, 3.7) : 2.05), far = this.r(4.9, 6), T = lerp(1.05, .56, clamp(q * .55 + power * .5, 0, 1));
    if (dir !== undefined) { tx += s * dir * (1.1 + .4 * power + 2.2 * power ** 5); T = (far + Math.abs(b.z)) / (lerp(58, 142, power * (.85 + .15 * q)) / 3.6); }
    return this.launch(side, tx, -s * far, T, .08, 'flat', true);
  }

  // Cari titik pukul terbaik di lintasan bola untuk penerima.
  path() {
    const b = { ...this.ball }, out = [], dt = 1 / 120; let t = this.t;
    for (let i = 0; i < 700 && b.bounces < 2; i++) { this.fly(b, dt); t += dt; if (b.net) break; out.push({ t, x: b.x, y: b.y, z: b.z, n: b.bounces, vy: b.vy }); }
    return out;
  }
  plan(p) {
    const s = sgn(p.side), pts = this.path(), sp = p.human ? 6.6 : p.ai.speed, react = p.human ? .1 : p.ai.react;
    let best = null, bc = 1e9;
    for (const q of pts) {
      if (q.n !== 1 || q.z * s < 1 || Math.abs(q.z) > 16 || q.y < .45 || q.y > 2.35) continue;
      const fh = (q.x - p.x) * s >= -.15 ? 1 : -1, px = q.x - fh * s * .8, dist = Math.hypot(px - p.x, (q.z + .15 * s - p.z) * .8);
      const late = Math.max(0, dist / sp + react - (q.t - this.t)), high = q.y > 1.9 && q.vy < 0;
      const c = late * 14 + Math.abs(q.y - (high ? 2.1 : 1)) * 1.1 + Math.abs(Math.abs(q.z) - 12) * .16;
      if (c < bc) { bc = c; best = { at: q.t, x: q.x, y: q.y, z: q.z, fh, px, pz: q.z + .15 * s, kind: q.y > 1.8 ? 'smash' : fh > 0 ? 'fh' : 'bh' }; }
    }
    p.plan = best; p.wait = this.t + react;
    if (best) {
      p.tx = best.px; p.tz = best.pz;
      if (!p.human) best.err = this.rnd() < p.ai.err * (this.ball.serve ? 1.3 : 1) * Math.min(2.4, .6 + this.rally * .08);
    }
  }

  playerHit(p) {
    const h = p.pend, pl = p.plan, b = this.ball, s = sgn(p.side); p.pend = null;
    if (!b.live || b.bounces > 1 || !pl) return;
    if (Math.abs(pl.px - p.x) > 1.25 || Math.abs(pl.pz - p.z) > 1.7) { this.cb('timing', { side: p.side, text: 'Tidak sampai' }); p.plan = null; return; }
    b.x = pl.x; b.z = pl.z; b.y = clamp(pl.y, .5, 2.4);
    const off = h.dt - SWEET, a = clamp(off > 0 ? off / (EARLY - SWEET) : off / (LATE + SWEET), -1, 1), aa = Math.abs(a), smash = pl.kind === 'smash';
    // Arah dan kecepatan datang dari tangan. Waktu ayunan hanya menentukan bersih tidaknya kena bola.
    const off2 = clamp((aa - .5) / .5, 0, 1), pw = clamp(h.power * (1 - .2 * off2), .05, 1), dir = h.dir === undefined ? -pl.fh * a * .7 : h.dir, up = h.loft;
    // dir 0 = lurus dari tempat bola. Makin menyamping dan makin kencang, makin melebar, tanpa pembatas: bisa keluar.
    const base = clamp(b.x * .8, -3.2, 3.2), outward = base * s * dir > 0 ? Math.abs(dir) : 0;
    const tx = clamp(base * (1 - .7 * outward) + s * dir * sideways(pw) + this.r(-1, 1) * (.2 + off2 * .9), -9, 9);
    let far = lerp(6, 10.6, pw) + Math.max(0, up) * (.6 + 2.6 * pw * pw), kmh = lerp(42, 116, pw), g = G * (1 + .85 * pw), clear = .28, spin = up > .3 ? 'top' : 'flat', T = 0;
    if (smash) { kmh = lerp(70, 140, pw); far = lerp(6.5, 10.2, pw); clear = .1; g = G; spin = 'smash'; }
    else if (up > .45 && pw < .42) { T = 2.3; far = lerp(8.4, 11, pw / .42); clear = 2; g = G; spin = 'lob'; }
    else if (up < -.4) { kmh = lerp(36, 74, pw); far = lerp(4.6, 8.8, pw); g = G * .88; clear = .15; spin = 'slice'; if (up < -.75 && pw > .8 && b.y < 1.3 && this.rnd() < .55) { clear = null; far = 9; T = .62; b.y = Math.min(b.y, .8); g = G; } }
    const v = this.launch(p.side, tx, -s * far, T || (far + Math.abs(b.z)) / (kmh / 3.6), clear, spin, false, g);
    const w = this.missText(); this.cb('timing', { side: p.side, good: !w && aa < .35, text: w || (smash ? 'Smes!' : spin === 'lob' ? 'Lob' : aa < .35 ? 'Mantap!' : a > 0 ? 'Agak cepat' : 'Agak telat'), kmh: v, dir, up });
  }

  aiHit(p) {
    const pl = p.plan, b = this.ball, s = sgn(p.side), ai = p.ai; p.plan = null;
    if (Math.abs(pl.px - p.x) > .75 || Math.abs(pl.pz - p.z) > 1.5) return;
    b.x = pl.x; b.z = pl.z; b.y = pl.y;
    const foe = this.players[1 - p.side]; let away = Math.abs(foe.x) < .8 ? (this.rnd() < .5 ? -1 : 1) : -Math.sign(foe.x);
    if (this.rnd() < .3) away = -away;
    let tx = away * this.r(.3, 1) * ai.spread * 3.5, tz = -s * this.r(7.6, 10.6), T = ai.T * this.r(.92, 1.1), clear = .3, spin = 'flat';
    const k = this.rnd();
    if (pl.kind === 'smash') { T *= .72; spin = 'smash'; clear = .1; }
    else if (k < .1) { T = 2.3; clear = 1.8; spin = 'lob'; tz = -s * this.r(9, 10.6); }
    else if (k < .22) { T += .25; spin = 'slice'; tz = -s * this.r(5.4, 8); }
    if (pl.err) { if (this.rnd() < .5) { clear = null; T = .62; tz = -s * 9; b.y = Math.min(b.y, .8); } else if (this.rnd() < .5) tz = -s * (HALF_L + this.r(.3, 1.4)); else tx = away * (HALF_W + this.r(.3, .9)); }
    this.launch(p.side, tx, tz, T, clear, spin);
  }

  fly(b, dt) {
    const z0 = b.z, y0 = b.y;
    b.vy -= (b.g || G) * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (z0 * b.z < 0 || (z0 !== 0 && b.z === 0)) {
      const y = lerp(y0, b.y, Math.abs(z0) / Math.abs(z0 - b.z));
      if (y < NET_H && Math.abs(b.x) < 5.1) { b.net = true; b.z = Math.sign(z0) * .12; b.vz *= -.08; b.vx *= .2; b.vy = Math.min(b.vy, 0) * .3; }
    }
    if (b.y < .1 && b.vy < 0) {
      const sp = b.spin; b.y = .1; b.bounces++; b.g = G;
      b.vy *= sp === 'slice' ? -.56 : sp === 'top' ? -.8 : -.74;
      const f = sp === 'slice' ? .5 : sp === 'top' ? .68 : sp === 'smash' ? .72 : sp === 'lob' ? .8 : b.serve ? .56 : .62;
      b.vx *= f; b.vz *= f; return true;
    }
    return false;
  }

  // Servis pertama gagal: ulangi sekali. Gagal lagi: poin lawan.
  fault(why) {
    if (this.serveNo === 2) return this.point(1 - this.ball.by, 'double');
    for (const p of this.players) { p.plan = p.pend = null; p.tx = p.x; p.tz = p.z; }
    this.phase = 'fault'; this.phT = this.t; this.cb('fault', { side: this.ball.by, why });
  }
  inside(x, z, by, serve) {
    if (!serve) return Math.abs(x) <= HALF_W + .08 && Math.abs(z) <= HALF_L + .08;
    const k = -sgn(by) * this.court; return x * k >= -.08 && x * k <= HALF_W + .08 && Math.abs(z) <= BOX + .08;
  }

  // Bola yang baru dipukul akan jatuh di luar? Sebutkan sebabnya.
  missText() {
    const b = this.ball; if (this.inside(b.landX, b.landZ, b.by, b.serve)) return '';
    return this.inside(b.landX, sgn(1 - b.by) * 3, b.by, b.serve) ? 'Terlalu panjang' : 'Terlalu lebar';
  }

  point(w, why) {
    if (this.phase !== 'rally') return;
    const l = 1 - w, ace = why === 'win' && this.rally === 1 && this.ball.serve;
    if (ace) { why = 'ace'; this.stats[w].ace++; }
    this.pts[w]++; let game = false, match = false;
    if (this.pts[w] >= 4 && this.pts[w] - this.pts[l] >= 2) { game = true; this.games[w]++; this.pts = [0, 0]; this.server = 1 - this.server; match = this.games[w] >= this.need; }
    for (const p of this.players) { p.plan = p.pend = null; p.tx = p.x; p.tz = p.z; p.mood = p.side === w ? 'win' : 'lose'; }
    this.phase = 'after'; this.phT = this.t; this.hold = match ? 2.6 : game ? 3 : 2.1; this.done = match;
    this.cb('point', { w, why, wide: Math.abs(this.ball.x) > HALF_W, game, match, rally: this.rally });
  }

  step(dt) {
    this.t += dt; const b = this.ball;
    for (const p of this.players) this.move(p, dt);
    if (this.phase === 'ready') {
      const S = this.players[this.server], s = sgn(S.side);
      b.x = S.x - .42 * s; b.y = 1.12; b.z = S.z - .45 * s;
      if (!S.human && this.t > this.aiServeAt) { this.toss(); this.aiQ = this.r(.35, 1) * S.ai.serve; }
    } else if (this.phase === 'toss') {
      const S = this.players[this.server]; b.vy -= G * dt; b.y += b.vy * dt;
      if (!S.human && !S.pend && this.t > this.tossHit - .2) { S.pend = { at: this.tossHit, ai: true }; this.anim(S, 'serve', this.tossHit); }
      if (S.pend && this.t >= S.pend.at) {
        const h = S.pend; S.pend = null;
        if (h.ai) this.serveHit(S.side, this.aiQ, this.aiQ);
        else { const q = 1 - clamp(Math.abs(h.dt) / .4, 0, 1); const v = this.serveHit(S.side, h.power, q, h.dir || 0), w = this.missText(); this.cb('timing', { side: S.side, good: !w && q > .7, text: w || (q > .7 ? 'Servis mantap!' : h.dt > 0 ? 'Agak cepat' : 'Agak telat'), kmh: v, dir: h.dir || 0, up: 0 }); }
      } else if (b.y < 1.1 && b.vy < 0) { this.phase = 'ready'; this.phT = this.t; b.held = true; this.aiServeAt = this.t + 1; this.cb('retoss', { side: S.side }); }
    } else if (this.phase === 'rally' || this.phase === 'after' || this.phase === 'fault') {
      if (this.phase === 'rally') for (const p of this.players) {
        if (p.pend && this.t >= p.pend.at) { this.playerHit(p); break; }
        if (!p.human && p.plan) {
          if (!p.plan.sw && this.t > p.plan.at - .18) { p.plan.sw = true; this.anim(p, p.plan.kind, p.plan.at); }
          if (this.t >= p.plan.at) { this.aiHit(p); break; }
        }
      }
      if (b.live) {
        const hadNet = b.net, hit = this.fly(b, dt);
        if (b.net && !hadNet) { this.cb('net', {}); if (b.serve && this.phase === 'rally') this.fault('net'); else this.point(1 - b.by, 'net'); }
        if (hit) {
          this.cb('bounce', { x: b.x, z: b.z, n: b.bounces });
          if (this.phase === 'rally') {
            const over = b.z * sgn(b.by) < 0;
            if (b.bounces === 1) { if (over && this.inside(b.x, b.z, b.by, b.serve)) b.good = true; else if (b.serve) this.fault('out'); else this.point(1 - b.by, 'out'); }
            else this.point(b.by, 'win');
          }
          if (b.bounces > 6) { b.live = false; }
        }
      }
      if (this.phase === 'fault' && this.t - this.phT > 1.5) this.ready(true);
      if (this.phase === 'after' && this.t - this.phT > this.hold) { if (this.done) { this.phase = 'over'; this.cb('over', { w: this.games[0] > this.games[1] ? 0 : 1 }); } else this.ready(); }
    }
  }

  move(p, dt) {
    const sp = p.human ? 6.6 : p.ai ? p.ai.speed : 6, dx = p.tx - p.x, dz = p.tz - p.z, d = Math.hypot(dx, dz);
    const free = this.phase !== 'rally' || this.t > p.wait, want = free && d > .03 ? Math.min(sp, d * 9) : 0;
    const k = Math.min(1, dt * 14), wx = d ? dx / d * want : 0, wz = d ? dz / d * want : 0;
    p.vx += (wx - p.vx) * k; p.vz += (wz - p.vz) * k; p.x += p.vx * dt; p.z += p.vz * dt;
  }
}
if (typeof module !== 'undefined') module.exports = { Sim, EARLY, LATE, SWEET, HALF_W, HALF_L };
