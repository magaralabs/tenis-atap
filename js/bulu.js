// Bulu Tangkis: memakai pemain, ayunan, dan skor dari Sim tenis, dengan lapangan sendiri dan kok yang melambat di udara.
const BULU = { w: 2.9, l: 7, net: 1.5, short: 1.7, base: 3.9, g: 7.6, vt: 5.7, end: 3.5 }; // vt: kecepatan jatuh terbesar kok
const KOK = BULU.g / (BULU.vt * BULU.vt);
class SimBulu extends Sim {
  start(who, to) { this.to = to; super.start(who, 1); this.need = 1; for (const p of this.players) p.z = p.tz = sgn(p.side) * BULU.base; }
  ready() {
    const s = this.server, r = 1 - s, d = this.pts[s] % 2 ? -1 : 1, S = this.players[s], R = this.players[r]; this.serveNo = 1; S.tx = sgn(s) * .8 * d; S.tz = sgn(s) * 2.7; R.tx = sgn(r) * 1.1 * d; R.tz = sgn(r) * BULU.base;
    for (const p of this.players) { p.plan = p.pend = p.swing = null; p.mood = ''; p.wait = 0; } this.court = d; this.phase = 'ready'; this.phT = this.t; this.rally = 0; this.ball = this.newBall(); this.ball.by = s; this.aiServeAt = this.t + this.r(1.5, 2.1); this.cb('ready', { side: s });
  }
  scoreText() { return this.pts.map(String); }
  callText() { return this.pts[this.server] + ' – ' + this.pts[1 - this.server]; }
  finalText(w) { return `${this.pts[w]}–${this.pts[1 - w]}`; }

  // Servis dari bawah: satu ayunan langsung memukul kok, tanpa lemparan
  swing(side, sw) {
    const p = this.players[side]; if (p && this.phase === 'ready' && this.server === side && !(p.pend && sw.seq === p.pend.seq)) { if (this.t - this.phT > .5) { p.seq = sw.seq; this.phase = 'toss'; this.phT = this.t; this.ball.held = false; this.tossHit = this.t + .2; p.pend = { seq: sw.seq, power: clamp(sw.power, .05, 1), loft: clamp(sw.loft || 0, -1, 1), dir: Number.isFinite(sw.dir) ? clamp(sw.dir, -1, 1) : 0, at: this.tossHit, serve: true }; this.anim(p, 'fh', this.tossHit); } return; }
    if (this.phase === 'toss' && !(p && p.pend && sw.seq === p.pend.seq)) return; super.swing(side, sw);
  }
  throwUp() {}

  fly(b, dt) {
    if (b.bounces) return false; const z0 = b.z, y0 = b.y, v = Math.hypot(b.vx, b.vy, b.vz), k = 1 / (1 + KOK * v * dt); b.vx *= k; b.vz *= k; b.vy = b.vy * k - BULU.g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
    if (!b.net && z0 * b.z < 0) { const y = lerp(y0, b.y, Math.abs(z0) / Math.abs(z0 - b.z)); if (y < BULU.net && Math.abs(b.x) < 3.4) { b.net = true; b.z = Math.sign(z0) * .1; b.vz *= -.06; b.vx *= .15; b.vy = Math.min(0, b.vy) * .3; } }
    if (b.y < .07) { b.y = .07; b.bounces = 1; b.vx = b.vy = b.vz = 0; return true; } return false;
  }
  // Terbang dalam bidang tegak: jarak jatuh, lama terbang, dan tinggi di jarak dn
  range(v, a, y, dn) {
    let x = 0, h = y, vx = v * Math.cos(a), vy = v * Math.sin(a), t = 0, hn = null; const dt = 1 / 90;
    for (let i = 0; i < 700; i++) { const k = 1 / (1 + KOK * Math.hypot(vx, vy) * dt), x0 = x, h0 = h; vx *= k; vy = vy * k - BULU.g * dt; x += vx * dt; h += vy * dt; t += dt; if (hn === null && x >= dn) hn = lerp(h0, h, (dn - x0) / Math.max(1e-6, x - x0)); if (h < .07) break; } return { d: x, t, hn: hn === null ? -1 : hn };
  }
  // Pukul ke (tx, tz). a: sudut awal; v: kecepatan (kalau diisi, sudutnya yang dicari supaya lewat tipis di atas net)
  shoot(side, tx, tz, a, clear, spin, v = 0, serve = false) {
    const b = this.ball, dx = tx - b.x, dz = tz - b.z, D = Math.hypot(dx, dz), dn = D * Math.abs(b.z) / Math.max(.1, Math.abs(dz)); let r;
    if (v) { for (a = -.75; a < 1; a += .012) { r = this.range(v, a, b.y, dn); if (r.hn > BULU.net + clear) break; } }
    else for (let k = 0; k < 24; k++) { let lo = 1, hi = 95; for (let i = 0; i < 18; i++) { v = (lo + hi) / 2; r = this.range(v, a, b.y, dn); if (r.d < D) lo = v; else hi = v; } if (clear === null || r.hn > BULU.net + clear || a > 1.25) break; a += .05; }
    const ux = dx / D, uz = dz / D, h = v * Math.cos(a); Object.assign(b, { vx: ux * h, vz: uz * h, vy: v * Math.sin(a), live: true, held: false, bounces: 0, net: false, by: side, spin, serve, landX: b.x + ux * r.d, landZ: b.z + uz * r.d, landAt: this.t + r.t });
    const kmh = v * 3.6, st = this.stats[side], me = this.players[side]; this.phase = 'rally'; this.rally++; this.best = Math.max(this.best, this.rally); st.hit++; st.top = Math.max(st.top, kmh); me.plan = me.pend = null; me.tx = clamp(tx * .12, -.6, .6); me.tz = sgn(side) * BULU.base; me.wait = this.t + .2; this.plan(this.players[1 - side]); this.cb('hit', { side, kmh, spin, serve, x: b.x, y: b.y, z: b.z }); return kmh;
  }
  serveHit(side, pw, up, dir) {
    const p = this.players[side], b = this.ball, s = sgn(side), d = this.court; b.x = p.x + .2 * s; b.z = p.z - .45 * s; b.y = 1.05; const long = pw > .42, far = long ? lerp(4.8, 6.6, clamp((pw - .42) / .58, 0, 1)) : lerp(2.1, 3.1, pw / .42), tx = -s * d * 1.35 + s * dir * (.5 + .8 * pw);
    return this.shoot(side, tx, -s * far, long ? .85 : .42, .12, long ? 'lob' : 'flat', 0, true);
  }
  plan(p) {
    const s = sgn(p.side), pts = this.path(), sp = p.human ? 4.9 : p.ai.speed * .36 + 1.55, react = p.human ? .08 : p.ai.react * .7 + .16; let best = null, bc = 1e9;
    for (const q of pts) {
      if (q.n || q.z * s < .35 || q.y < .35 || q.y > 2.55) continue; const fh = (q.x - p.x) * s >= -.12 ? 1 : -1, over = q.y > 1.7, px = q.x - fh * s * (over ? .35 : .7), pz = q.z + .25 * s, dist = Math.hypot(px - p.x, pz - p.z), away = q.t - this.t, late = Math.max(0, dist / sp + react - away);
      const c = late * 14 + Math.abs(q.y - (over ? 2.2 : 1.2)) * .8 + (over ? 0 : .45) + Math.max(0, .8 - away) * (p.human ? 5 : 1); if (c < bc) { bc = c; best = { at: q.t, x: q.x, y: q.y, z: q.z, fh, px, pz, kind: over ? 'smash' : fh > 0 ? 'fh' : 'bh' }; }
    }
    p.plan = best; p.wait = this.t + react; if (best) { p.tx = best.px; p.tz = best.pz; if (!p.human) { const hot = this.ball.spin === 'smash' ? 3.2 : 1, run = clamp(Math.hypot(best.px - p.x, best.pz - p.z) / sp / Math.max(.2, best.at - this.t - react), 0, 1); best.err = this.rnd() < (p.ai.err * .85 + .025) * hot * Math.min(2.6, .7 + this.rally * .1) * (.6 + run); if (!this.inside(this.ball.landX, this.ball.landZ, this.ball.by, this.ball.serve) && this.rnd() < .8) { p.plan = null; p.tx = p.x; } } }
  }
  playerHit(p) {
    const h = p.pend, pl = p.plan, b = this.ball, s = sgn(p.side); p.pend = null; if (!b.live || b.bounces || !pl) return;
    if (Math.abs(pl.px - p.x) > .95 || Math.abs(pl.pz - p.z) > 1.1) { this.cb('timing', { side: p.side, text: 'Tidak sampai' }); p.plan = null; return; }
    b.x = pl.x; b.y = pl.y; b.z = pl.z; const off = h.dt - SWEET, a = clamp(off > 0 ? off / (EARLY - SWEET) : off / (LATE + SWEET), -1, 1), aa = Math.abs(a), off2 = clamp((aa - .5) / .5, 0, 1), pw = clamp(h.power * (1 - .2 * off2), .05, 1), dir = h.dir === undefined ? -pl.fh * a * .7 : h.dir, up = h.loft, over = pl.kind === 'smash';
    const base = clamp(b.x * .75, -2, 2), out = base * s * dir > 0 ? Math.abs(dir) : 0, tx = base * (1 - .7 * out) + s * dir * (1.35 + .8 * pw + 1.6 * pw ** 5) + this.r(-1, 1) * (.1 + off2 * .5); let v, name;
    if (over && pw > .5 && up < .4) { v = this.shoot(p.side, tx, -s * 5, 0, .06 + off2 * .25, 'smash', lerp(17, 44, (pw - .5) / .5)); name = 'Smes!'; }
    else if (pw < .4 && up < .55) { v = this.shoot(p.side, tx * .8, -s * lerp(.9, 2.6, pw / .4), over ? .12 : .5, .07, 'slice'); name = Math.abs(pl.z) < 2.6 ? 'Netting!' : 'Dropshot!'; }
    else if (up > .12 || !over) { const flat = !over && up < .12; v = this.shoot(p.side, tx, -s * (lerp(4.2, 6.5, clamp((pw - .3) / .6, 0, 1)) + Math.max(0, pw - .85) * 6), flat ? .3 : .82, .15, flat ? 'flat' : 'lob'); name = flat ? 'Drive!' : 'Lob tinggi'; }
    else { v = this.shoot(p.side, tx, -s * lerp(3.4, 6.2, pw), .1, .12, 'flat'); name = 'Mantap!'; }
    const w = this.missText(); this.cb('timing', { side: p.side, good: !w && aa < .4, text: w || (aa < .4 ? name : a > 0 ? 'Agak cepat' : 'Agak telat'), kmh: v, dir, up });
  }
  aiHit(p) {
    const pl = p.plan, b = this.ball, s = sgn(p.side), ai = p.ai; p.plan = null; if (Math.abs(pl.px - p.x) > .6 || Math.abs(pl.pz - p.z) > .8) return; b.x = pl.x; b.y = pl.y; b.z = pl.z; const foe = this.players[1 - p.side], hard = clamp((1.7 - ai.T) / .56, 0, 1), k = this.rnd(); let away = Math.abs(foe.x) < .4 ? (this.rnd() < .5 ? -1 : 1) : -Math.sign(foe.x); if (this.rnd() < .3) away = -away; let tx = away * this.r(.25, 1) * ai.spread * 2.4;
    if (pl.err) { if (this.rnd() < .5) return this.shoot(p.side, tx, -s * 4, .02, null, 'flat', 0); return this.shoot(p.side, this.rnd() < .5 ? away * (BULU.w + this.r(.2, .7)) : tx, -s * (BULU.l + this.r(.2, .9)), .8, .2, 'lob'); }
    if (pl.kind === 'smash') { if (k < .18 + .22 * hard) return this.shoot(p.side, tx * .6, -s * 5, 0, .08, 'smash', lerp(14, 27, hard) * this.r(.9, 1.1)); if (k < .72) return this.shoot(p.side, tx, -s * this.r(5, 6.4), .8, .2, 'lob'); return this.shoot(p.side, tx, -s * this.r(1.6, 2.9), .15, .1, 'slice'); }
    if (k < .55) return this.shoot(p.side, tx, -s * this.r(4.6, 6.4), .9, .2, 'lob'); if (k < .78) return this.shoot(p.side, tx, -s * this.r(1.2, 2.4), .55, .1, 'slice'); this.shoot(p.side, tx, -s * this.r(4, 5.6), .3, .14, 'flat');
  }
  inside(x, z, by, serve) { const az = Math.abs(z); if (!serve) return Math.abs(x) <= BULU.w + .05 && az <= BULU.l + .05; const k = -sgn(by) * this.court; return x * k >= -.05 && x * k <= BULU.w + .05 && az >= BULU.short - .05 && az <= BULU.l + .05; }
  missText() { const b = this.ball; if (this.inside(b.landX, b.landZ, b.by, b.serve)) return ''; return Math.abs(b.landZ) > BULU.l ? 'Terlalu panjang' : b.serve && Math.abs(b.landZ) < BULU.short ? 'Terlalu pendek' : 'Terlalu lebar'; }
  point(w, why) {
    if (this.phase !== 'rally') return; const l = 1 - w; if (why === 'win' && this.rally === 1) { why = 'ace'; this.stats[w].ace++; } this.pts[w]++; this.server = w; const match = (this.pts[w] >= this.to && this.pts[w] - this.pts[l] >= 2) || this.pts[w] >= this.to + 4;
    for (const p of this.players) { p.plan = p.pend = null; p.tx = p.x; p.tz = p.z; p.mood = p.side === w ? 'win' : 'lose'; } this.phase = 'after'; this.phT = this.t; this.hold = match ? 2.6 : 1.9; this.done = match; if (match) this.games[w] = 1; this.cb('point', { w, why, wide: Math.abs(this.ball.x) > BULU.w, game: false, match, rally: this.rally });
  }
  step(dt) {
    this.t += dt; const b = this.ball; for (const p of this.players) this.move(p, dt);
    if (this.phase === 'ready' || this.phase === 'toss') {
      const S = this.players[this.server], s = sgn(S.side); b.x = S.x - .3 * s; b.y = 1.12; b.z = S.z - .42 * s; if (this.phase === 'ready') { if (!S.human && this.t > this.aiServeAt) { this.phase = 'toss'; this.phT = this.t; S.pend = { at: this.t + .2, power: this.rnd() < .45 ? .3 : this.r(.6, .95), loft: 0, dir: this.r(-.8, .8) }; this.anim(S, 'fh', S.pend.at); } return; }
      if (S.pend && this.t >= S.pend.at) { const h = S.pend; S.pend = null; const v = this.serveHit(S.side, h.power, h.loft, h.dir || 0); if (S.human) { const w = this.missText(); this.cb('timing', { side: S.side, good: !w, text: w || (h.power > .42 ? 'Servis panjang' : 'Servis pendek'), kmh: v, dir: h.dir || 0, up: 0 }); } } return;
    }
    if (this.phase !== 'rally' && this.phase !== 'after') return;
    if (this.phase === 'rally') for (const p of this.players) { if (p.pend && this.t >= p.pend.at) { this.playerHit(p); break; } if (!p.human && p.plan) { if (!p.plan.sw && this.t > p.plan.at - .18) { p.plan.sw = true; this.anim(p, p.plan.kind, p.plan.at); } if (this.t >= p.plan.at) { this.aiHit(p); break; } } }
    if (b.live) { const had = b.net, hit = this.fly(b, dt); if (b.net && !had) { this.cb('net', {}); this.point(1 - b.by, 'net'); } if (hit) { this.cb('bounce', { x: b.x, z: b.z, n: 1 }); b.live = false; if (this.phase === 'rally') { if (b.z * sgn(b.by) < 0 && this.inside(b.x, b.z, b.by, b.serve)) this.point(b.by, 'win'); else this.point(1 - b.by, 'out'); } } }
    if (this.phase === 'after' && this.t - this.phT > this.hold) { if (this.done) { this.phase = 'over'; this.cb('over', { w: this.pts[0] > this.pts[1] ? 0 : 1 }); } else this.ready(); }
  }
}

class BuluStage extends Panggung {
  show(on, n) { const was = this.W.sport; super.show(on, n); this.W.sport = on ? this : null; if (on && !was) this.W.snapCam(); }
  paint(p, x, k, ky, X, Y) {
    const { w, l, short } = BULU, W = w + .42, L = (x0, z0, x1, z1, t = .045) => x.fillRect(X(Math.min(x0, x1) - t), Y(Math.min(z0, z1) - t), (Math.abs(x1 - x0) + 2 * t) * k, (Math.abs(z1 - z0) + 2 * t) * ky); x.fillStyle = p.court; x.fillRect(X(-W - 1.1), Y(-l - 1.3), 2 * (W + 1.1) * k, 2 * (l + 1.3) * ky); x.fillStyle = 'rgba(0,0,0,.07)'; x.fillRect(X(-w), Y(-l), 2 * w * k, 2 * l * ky);
    x.fillStyle = '#fff'; for (const s of [-1, 1]) { L(-W, s * l, W, s * l); L(-W, s * (l - .8), W, s * (l - .8)); L(-W, s * short, W, s * short); L(s * W, -l, s * W, l); L(s * w, -l, s * w, l); L(0, s * short, 0, s * l); }
    x.font = `${1.25 * k}px "Lilita One", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(255,244,214,.92)'; x.fillText('BULU TANGKIS', X(0), Y(l + 2.35)); x.save(); x.translate(X(0), Y(-l - 2.35)); x.rotate(Math.PI); x.fillText('BULU TANGKIS', 0, 0); x.restore();
  }
  build(G) {
    const W = this.W, w = BULU.w + .5, n = document.createElement('canvas'); n.width = n.height = 32; const x = n.getContext('2d'); x.strokeStyle = 'rgba(40,24,18,.85)'; x.lineWidth = 3; x.strokeRect(0, 0, 32, 32); const t = new THREE.CanvasTexture(n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(62, 7);
    const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false }); W.mesh(new THREE.PlaneGeometry(2 * w, .74), m, 0, BULU.net - .4, 0, G, false); W.kind = 'jemur'; W.mesh(new THREE.BoxGeometry(2 * w, .075, .03), '#ffffff', 0, BULU.net - .03, 0, G); W.kind = 'logam'; for (const s of [-1, 1]) { W.mesh(new THREE.CylinderGeometry(.035, .045, BULU.net + .06, 12), '#c8321f', s * (w + .04), BULU.net / 2, 0, G); W.mesh(new THREE.CylinderGeometry(.26, .3, .1, 20), '#2a2f36', s * (w + .04), .05, 0, G); } W.kind = '';
    // kok: gabus dan enam belas helai bulu
    const c = document.createElement('canvas'); c.width = 512; c.height = 64; const q = c.getContext('2d'); for (let i = 0; i < 16; i++) { const a = i * 32; q.fillStyle = '#ffffff'; q.beginPath(); q.moveTo(a + 13, 64); q.lineTo(a + 1, 14); q.quadraticCurveTo(a + 16, -8, a + 31, 14); q.lineTo(a + 19, 64); q.fill(); q.fillStyle = '#cfd4da'; q.fillRect(a + 15, 4, 2, 60); } q.fillStyle = '#d8dde2'; q.fillRect(0, 40, 512, 3);
    const ft = new THREE.CanvasTexture(c); ft.encoding = THREE.sRGBEncoding; const fm = new THREE.MeshStandardMaterial({ map: ft, alphaTest: .4, side: THREE.DoubleSide, roughness: .8, emissive: '#c4c9ce', emissiveIntensity: .5 }); this.ball = new THREE.Group(); G.add(this.ball); this.kok = new THREE.Group(); this.kok.scale.setScalar(2.7); this.ball.add(this.kok);
    const cone = W.mesh(new THREE.CylinderGeometry(.075, .03, .15, 32, 1, true).rotateX(Math.PI / 2), fm, 0, 0, .1, this.kok); cone.rotation.y = 0; W.kid = 'kok'; W.kind = 'sepatu'; W.mesh(new THREE.SphereGeometry(.034, 16, 12).scale(1, 1, 1.15), '#fff3dc', 0, 0, 0, this.kok); W.mesh(new THREE.CylinderGeometry(.0345, .0345, .014, 20).rotateX(Math.PI / 2), '#d3261c', 0, 0, .018, this.kok); W.kid = W.kind = '';
  }
  // Kamera di belakang pemain, lebih dekat daripada di tenis
  get cam() { return { back: [13.4, 12.6], base: BULU.base + 1.6, y: 6.1, aim: .2, far: 15.5, look: .9, up: .3, mark: .62 }; }
  tick(sim, b) {
    const W = this.W; for (const P of W.players) P.racket.scale.set(1.12, .8, .8); const v = new THREE.Vector3(b.vx, b.vy, b.vz), k = this.kok; if (sim.phase === 'ready' || sim.phase === 'toss') { k.rotation.set(-Math.PI / 2, 0, 0); return; } if (b.live && v.lengthSq() > .2) { v.normalize(); k.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, -1), v), .35); }
  }
}

MINI.bulu = {
  nama: 'Bulu Tangkis', hp: true, raket: true, lawan: true, poin: [7, 11, 15], Sim: SimBulu, Stage: BuluStage, ikon: '<g transform="rotate(-35 24 24)"><path d="M17 26L11 5q13-7 26 0l-6 21z" fill="#fff"/><path d="M20 26L18 3M24 26V1M28 26l2-23" stroke="#b9c6cc" stroke-width="2"/><path d="M15.500 17h17" stroke="#b9c6cc" stroke-width="2"/><path d="M16 26h16v5a8 8 0 0 1-16 0z" fill="#ffd23f"/><path d="M16 26h16v4H16z" fill="#e2402f"/></g>',
  ket: 'Kok melambat di udara. Ayun kencang untuk smes, pelan untuk dropshot.', servis: ': satu ayunan langsung memukul',
};
