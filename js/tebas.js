// Tebas Buah: tebas buah yang terlempar dari bakul, hindari petasan. Waktunya satu menit.
const TEBAS = { z: 5.9, char: 5.1, from: .5, g: 5.6, time: 60, blade: .85, need: 2.6, r: { semangka: .31, jeruk: .2, kelapa: .28, manggis: .19, pepaya: .25, mangga: .23, naga: .24, petasan: .2 } };
class TebasGame extends Ajang {
  make() { this.left = TEBAS.time; this.next = .3; this.fruits = []; this.id = 0; this.sec = 99; this.rush = false; for (const p of this.players) Object.assign(p, { score: 0, cut: 0, combo: 0, comboT: -9, best: 0, stun: -9, blades: [[], []], show: null, ptr: null, sweep: null, cur: null, goal: null }); }
  laneX(i) { return this.n > 1 ? (i ? LANE : -LANE) : 0; }
  input(i, kind, d) {
    const p = this.players[i]; if (!p || p.ai || this.phase !== 'play') return; if (kind === 'pointer') { p.ptr = d; return; }
    // HP tanpa sensor (usapan) atau papan ketik: pedang menyapu buah terdekat
    if ((kind === 'swing' && !p.rig) || kind === 'key') { const f = this.fruits.filter((q) => q.i === i && !q.cut && q.kind !== 'petasan').sort((a, b) => b.y - a.y)[0], x = f ? f.x : this.laneX(i), y = f ? f.y : 1.7, s = (d.dir || 0) < 0 ? -1 : 1; p.sweep = { t: this.t, a: [x - s * 1.1, y - .5], b: [x + s * 1.1, y + .5] }; p.ptr = null; }
  }
  // Letak pedang tiap tangan: [xTangan, yTangan, xUjung, yUjung]. Webcam: dua tangan; HP atau tetikus: satu pedang yang menunjuk.
  hands(p) {
    const x0 = this.laneX(p.i), S = FIG.size, sh = [x0 + .36 * S, S * (FIG.body + .43)], one = (x, y) => {
      const dx = x - sh[0], dy = y - sh[1], l = Math.hypot(dx, dy) || 1, L = S * (FIG.l1 + FIG.l2) + TEBAS.blade, z = -Math.sqrt(Math.max(.02, 1 - Math.min(1, l / L) ** 2)), u = rigUnit([dx / L, dy / L, z]), b = Math.min(TEBAS.blade, l * .8); p.show = { arms: [null, { u, f: u }], yaw: 0, lean: 0, legs: null, main: 1 }; return [null, [x - dx / l * b, y - dy / l * b, x, y]]; };
    if (p.ai) return one(...p.cur); if (p.sweep) { const u = (this.t - p.sweep.t) / .16, s = p.sweep; if (u < 1.6) { const k = clamp(u, 0, 1); return one(lerp(s.a[0], s.b[0], k), lerp(s.a[1], s.b[1], k)); } p.sweep = null; }
    const r = p.rig; if (r && r.q) { const d = qRot(r.q, [1, 0, 0]); return one(x0 + d[0] * 2, 1.65 + d[1] * 1.6); }
    if (r) { p.show = r; const B = rigPoints(r, x0); return [0, 1].map((j) => { const a = r.arms && r.arms[j], h = B.arms[j][2]; return a && [h[0], h[1], h[0] + a.f[0] * TEBAS.blade, h[1] + a.f[1] * TEBAS.blade]; }); }
    if (p.ptr) return one(...(this.aim ? this.aim(p.ptr.x, p.ptr.y) : [p.ptr.x * 2.6, 1.6 + p.ptr.y * 1.5])); p.show = null; return [null, null];
  }
  brain(p, dt) {
    const t = this.t, x0 = this.laneX(p.i), c = p.cur || (p.cur = [x0 + 1, 1]); let G = p.goal; if (!G || t > G.t) { const f = this.fruits.find((q) => q.i === p.i && !q.cut && q.kind !== 'petasan' && q.y > 1.55 && Math.abs(q.vy) < 2.2), s = c[0] > (f ? f.x : 0) ? -1 : 1; G = p.goal = f ? { t: t + .34, to: [f.x + s * .75, f.y + this.r(-.35, .45)], v: 8 } : { t: t + .1, to: [x0 + .95, 1.1 + Math.sin(t * 2) * .2], v: 1.6 }; }
    const dx = G.to[0] - c[0], dy = G.to[1] - c[1], l = Math.hypot(dx, dy), k = l ? Math.min(1, G.v * dt / l) : 0; c[0] += dx * k; c[1] += dy * k;
  }
  wave() {
    const e = 1 - this.left / TEBAS.time, w = this.n > 1 ? 1.2 : 1.75, K = ['semangka', 'jeruk', 'kelapa', 'manggis', 'pepaya', 'mangga'], n = this.rush ? 3 + Math.floor(this.r(0, 2)) : 1 + Math.floor(this.r(.35, 2.3 + e * 2.2)), L = []; for (let j = 0; j < n; j++) L.push(!this.rush && this.rnd() < .06 ? 'naga' : K[Math.floor(this.rnd() * K.length)]); if (!this.rush && e > .08 && this.rnd() < .2 + e * .3) L.push('petasan');
    // Kedua pemain mendapat buah yang sama, hanya dicerminkan
    L.forEach((kind, j) => { const off = this.r(-w, w), vx = -off * .22 + this.r(-.3, .3), vy = Math.sqrt(2 * TEBAS.g * this.r(1.45, 2.3)), spin = [this.r(-3, 3), this.r(-3, 3), this.r(-2, 2)]; for (let i = 0; i < this.n; i++) { const s = i ? -1 : 1; this.fruits.push({ id: ++this.id, i, kind, r: TEBAS.r[kind], x: this.laneX(i) + s * off, y: TEBAS.from, vx: s * vx, vy, wait: j * .13, spin, a: 0, cut: 0 }); } });
  }
  slice(p, f, dx, dy) {
    f.cut = this.t; f.ang = Math.atan2(dy, dx); if (f.kind === 'petasan') { p.score = Math.max(0, p.score - 5); p.stun = this.t; p.combo = 0; this.cb('petasan', { i: p.i, f }); return; }
    p.combo = this.t - p.comboT < .75 ? p.combo + 1 : 1; p.comboT = this.t; p.best = Math.max(p.best, p.combo); p.cut++; p.score += f.kind === 'naga' ? 5 : 1; this.cb('cut', { i: p.i, f, combo: p.combo });
  }
  play(dt) {
    const t = this.t, run = this.phase === 'play';
    if (run) {
      this.left = Math.max(0, this.left - dt); if (this.demo && this.left < 14) this.left = 40; const s = Math.ceil(this.left); if (s !== this.sec) { this.sec = s; this.cb('sec', s); } if (!this.rush && this.left < 12 && this.left > 0) { this.rush = true; this.cb('hujan'); }
      if (this.left > .8 && (this.next -= dt) <= 0) { this.wave(); this.next = this.rush ? .68 : lerp(1.35, .95, 1 - this.left / TEBAS.time); }
    }
    for (const f of this.fruits) { if ((f.wait -= dt) > 0) continue; if (!f.up) { f.up = true; this.cb('up', f); } if (f.cut) continue; f.x += f.vx * dt; f.y += f.vy * dt; f.vy -= TEBAS.g * dt; f.a += dt; if (f.vy < 0 && f.y < .35) f.gone = true; }
    this.fruits = this.fruits.filter((f) => !f.gone && (!f.cut || t - f.cut < 1.7));
    for (const p of this.players) {
      if (p.ai) this.brain(p, dt); const H = this.hands(p), stun = t - p.stun < 1.1;
      H.forEach((h, j) => {
        const B = p.blades[j]; while (B.length && t - B[0][0] > .2) B.shift(); if (!h) { B.length = 0; return; } const z = B[B.length - 1]; if (z && Math.hypot(z[3] - h[2], z[4] - h[3]) < .006) return; B.push([t, ...h]); if (!z || !run || stun) return;
        const o = B.find((q) => t - q[0] < .13) || z, v = Math.hypot(h[2] - o[3], h[3] - o[4]) / Math.max(.016, t - o[0]); if (v < TEBAS.need) return; const pad = p.rig && !p.rig.q ? .15 : .1;
        for (const f of this.fruits) if (f.i === p.i && !f.cut && f.up && f.y > .75) { let hit = false; for (let k = 0; k <= 5 && !hit; k++) { const u = k / 5, m = (a, b) => lerp(z[a], h[b], u); hit = segDist(f.x, f.y, [m(1, 0), m(2, 1)], [m(3, 2), m(4, 3)]) < f.r + pad; } if (hit) this.slice(p, f, h[2] - z[3], h[3] - z[4]); }
      });
      if (p.combo && t - p.comboT > .75) { if (p.combo > 2) { p.score += p.combo; this.cb('kombo', { i: p.i, n: p.combo }); } p.combo = 0; }
    }
    if (run && this.left <= 0 && !this.fruits.some((f) => !f.cut) && this.players.every((p) => !p.combo)) { const a = this.players.map((p) => p.score); this.end(this.n < 2 ? 0 : a[0] === a[1] ? -1 : a[0] > a[1] ? 0 : 1); }
  }
}

// Isi buah dilukis dari tengah ke tepi. s: [x, y, z] bentuk; k: warna kulit; j: warna sari
const ISI = {
  semangka: { s: [1.12, .95, .95], k: '#17732f', j: '#e21f2b', d(x) { bulat(x, 64, '#17732f'); bulat(x, 59, '#e9f5cf'); bulat(x, 53, '#e21f2b'); bulat(x, 30, '#ea3a40'); biji(x, 11, 36, '#1b1310', 3.2); biji(x, 6, 20, '#1b1310', 3); } },
  jeruk: { s: [1, .96, 1], k: '#f07a00', j: '#ff9500', d(x) { bulat(x, 64, '#f07a00'); bulat(x, 58, '#fff0cc'); juring(x, 10, 54, '#ff9310'); } },
  kelapa: { s: [1, 1.06, 1], k: '#5b9a1d', j: '#eef6ee', d(x) { bulat(x, 64, '#5b9a1d'); bulat(x, 60, '#e2cf9a'); bulat(x, 47, '#6b4522'); bulat(x, 43, '#ffffff'); bulat(x, 27, '#cfe3dc'); } },
  manggis: { s: [1, .92, 1], k: '#4a1230', j: '#f6eef4', d(x) { bulat(x, 64, '#4a1230'); bulat(x, 58, '#a3264f'); juring(x, 6, 40, '#ffffff'); } },
  pepaya: { s: [1.5, .86, .86], k: '#e0a010', j: '#ff6a1c', d(x) { bulat(x, 64, '#e0a010'); bulat(x, 60, '#ff7a26'); bulat(x, 28, '#ffb45c'); biji(x, 14, 17, '#17120f', 4.4); biji(x, 7, 7, '#17120f', 4.4); } },
  mangga: { s: [1.26, .92, .84], k: '#f0a800', j: '#ffb800', d(x) { bulat(x, 64, '#e8a000'); bulat(x, 60, '#ffbe1e'); bulat(x, 30, '#f7e3a4'); bulat(x, 22, '#e7cd84'); } },
  naga: { s: [1.22, .95, .95], k: '#d0116a', j: '#ffffff', d(x) { bulat(x, 64, '#d0116a'); bulat(x, 56, '#fbf8f8'); for (let i = 0; i < 150; i++) { const a = i * 2.4, r = Math.sqrt(i / 150) * 52; x.fillStyle = '#161214'; x.beginPath(); x.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 1.3, 0, 7); x.fill(); } } },
};
function bulat(x, r, c) { x.fillStyle = c; x.beginPath(); x.arc(64, 64, r, 0, 7); x.fill(); }
function biji(x, n, r, c, s) { x.fillStyle = c; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r; x.save(); x.translate(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); x.rotate(a); x.beginPath(); x.ellipse(0, 0, s, s * .6, 0, 0, 7); x.fill(); x.restore(); } }
function juring(x, n, r, c) { x.fillStyle = c; for (let i = 0; i < n; i++) { const a = i / n * 6.283, w = 3.1416 / n - .07; x.beginPath(); x.moveTo(64 + Math.cos(a) * 7, 64 + Math.sin(a) * 7); x.arc(64, 64, r, a - w, a + w); x.closePath(); x.fill(); } }

class TebasStage extends Panggung {
  paint(p, x, k, ky, X, Y) {
    x.fillStyle = p.court; x.fillRect(X(-7), Y(-17.5), 14 * k, 35 * ky);
    // tikar anyaman di bawah tiap pemain
    for (let i = 0; i < this.n; i++) { const a = this.laneX(i, this.n), w = this.n > 1 ? 1.8 : 2.7; x.fillStyle = '#d9b469'; x.fillRect(X(a - w), Y(3.4), 2 * w * k, 4.1 * ky); x.save(); x.beginPath(); x.rect(X(a - w), Y(3.4), 2 * w * k, 4.1 * ky); x.clip(); for (let u = 0; u < w * 8; u++) for (let v = 0; v < 16; v++) if ((u + v) % 2) { x.fillStyle = (u + v) % 4 === 1 ? '#c2994c' : '#b5402f55'; x.fillRect(X(a - w + u * .25), Y(3.4 + v * .256), .25 * k, .256 * ky); } x.restore(); x.strokeStyle = '#a3271d'; x.lineWidth = .1 * k; x.strokeRect(X(a - w), Y(3.4), 2 * w * k, 4.1 * ky); }
  }
  fruit(kind) {
    const W = this.W, g = new THREE.Group(), T = (this.tex = this.tex || {}); W.kid = 'buah'; if (kind === 'petasan') {
      W.kind = 'papan'; for (const [a, b, c] of [[-.11, 0, -.06], [.11, 0, -.06], [0, 0, .11]]) { W.mesh(new THREE.CylinderGeometry(.1, .1, .42, 16), '#d3150f', a, b, c, g); for (const y of [-.15, .15]) W.mesh(new THREE.CylinderGeometry(.104, .104, .05, 16), '#ffc21a', a, y, c, g); } W.kind = ''; W.mesh(new THREE.CylinderGeometry(.013, .013, .2, 6), '#3a2f28', 0, .3, 0, g); const s = new THREE.Mesh(new THREE.IcosahedronGeometry(.07, 0), new THREE.MeshBasicMaterial({ color: '#fff27a' })); s.material.userData.raw = 1; s.position.y = .42; g.add(s); W.kid = ''; g.visible = false; this.G.add(g); return { g, spark: s };
    }
    const I = ISI[kind], r = TEBAS.r[kind], q = I.s, half = new THREE.SphereGeometry(r, 26, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(...q), disc = new THREE.CircleGeometry(r, 30).rotateX(Math.PI / 2).scale(q[0], 1, q[2]);
    const cv = (f, w = 128) => { const c = document.createElement('canvas'); c.width = w; c.height = 128; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 4; return new THREE.MeshStandardMaterial({ map: t, roughness: .45 }); }, M = T[kind] || (T[kind] = { isi: cv((x) => { x.fillStyle = I.k; x.fillRect(0, 0, 128, 128); I.d(x); }), kulit: kind === 'semangka' ? cv((x) => { x.fillStyle = '#2f9a45'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#0c4a20'; for (let i = 0; i < 9; i++) { x.beginPath(); for (let y = 0; y <= 128; y += 8) x.lineTo(i * 28.4 + 6 + Math.sin(y * .22 + i) * 5, y); for (let y = 128; y >= 0; y -= 8) x.lineTo(i * 28.4 + 17 + Math.sin(y * .25 + i * 2) * 5, y); x.fill(); } }, 256) : null });
    W.kind = kind === 'semangka' ? '' : 'sepatu'; const side = (e) => { const h = new THREE.Group(); if (e) h.rotation.x = Math.PI; const o = new THREE.Group(); o.add(h); g.add(o); W.mesh(half, M.kulit || W.m(I.k, { roughness: .5 }), 0, 0, 0, h); W.mesh(disc, M.isi, 0, .001, 0, h, false); return { o, h }; }, a = side(0), b = side(1); W.kind = 'daun';
    if (kind === 'naga') for (const [n, e] of [[a, 1], [b, 1]]) for (let i = 0; i < 9; i++) { const u = i * 2.4, v = .25 + (i % 3) * .3, d = new THREE.Vector3(Math.cos(u) * Math.cos(v) * q[0], Math.sin(v) * q[1], Math.sin(u) * Math.cos(v) * q[2]).multiplyScalar(r * e); const c = W.mesh(new THREE.ConeGeometry(.032, .12, 5), i % 2 ? '#8fc21a' : '#e0357f', 0, 0, 0, n.h, false); c.position.copy(d); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); }
    if (kind === 'manggis') { for (let i = 0; i < 4; i++) { const c = W.mesh(new THREE.SphereGeometry(.075, 10, 8).scale(1, .22, .8), '#4f8f1c', Math.cos(i * 1.57) * .075, r * .9, Math.sin(i * 1.57) * .075, a.h, false); c.rotation.y = -i * 1.57; } } if (kind !== 'naga' && kind !== 'semangka') W.mesh(new THREE.CylinderGeometry(.012, .017, .08, 6), '#6b4a1e', 0, r * q[1] + .03, 0, a.h, false); if (kind === 'jeruk' || kind === 'mangga') W.mesh(new THREE.SphereGeometry(.075, 10, 6).scale(1, .12, .5), '#3f9a1f', .06, r * q[1] + .05, 0, a.h, false);
    W.kind = W.kid = ''; g.visible = false; this.G.add(g); return { g, a: a.o, b: b.o };
  }
  build(G) {
    this.G = G; this.pool = {}; this.use = new Map(); const W = this.W, V = THREE.Vector3;
    // warung buah di belakang: meja, tenda belang, peti berisi buah
    W.kind = 'kayu'; for (const s of [-1, 1]) for (const z of [-1.4, .6]) W.mesh(new THREE.CylinderGeometry(.08, .09, z < 0 ? 3.5 : 2.9, 10), '#a9793c', s * 4.4, z < 0 ? 1.75 : 1.45, z, G); W.mesh(new THREE.BoxGeometry(8.4, .12, 1.5), '#b98545', 0, .95, -.4, G); for (const x of [-3.8, 0, 3.8]) W.mesh(new THREE.BoxGeometry(.14, .9, 1.3), '#8d6330', x, .45, -.4, G);
    const c = document.createElement('canvas'); c.width = 512; c.height = 64; const x = c.getContext('2d'); for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#fff3d3' : '#e2402f'; x.fillRect(i * 32, 0, 32, 64); } const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; const tm = new THREE.MeshStandardMaterial({ map: t, roughness: .9, side: THREE.DoubleSide }), roof = W.mesh(new THREE.BoxGeometry(9.8, .06, 3), tm, 0, 3.16, -.3, G); roof.rotation.x = .3; for (let i = 0; i < 16; i++) { const o = W.mesh(new THREE.CircleGeometry(.306, 16, Math.PI, Math.PI), i % 2 ? '#fff3d3' : '#e2402f', -4.59 + i * .6125, 2.72, 1.15, G); o.material = W.m(i % 2 ? '#fff3d3' : '#e2402f', { side: THREE.DoubleSide }); }
    const K = Object.keys(ISI); for (let i = 0; i < 6; i++) { const px = -3.4 + i * 1.36; W.kind = 'kayu'; for (const [w, h, d, a, b, e] of [[1.2, .06, 1, 0, 1.03, 0], [1.2, .26, .05, 0, 1.16, .5], [1.2, .32, .05, 0, 1.19, -.5], [.05, .26, 1, -.6, 1.16, 0], [.05, .26, 1, .6, 1.16, 0]]) W.mesh(new THREE.BoxGeometry(w, h, d), '#c89a56', px + a, b, -.4 + e, G); W.kind = ''; const r = TEBAS.r[K[i]], nx = Math.floor(1.05 / (r * 2.1)); for (let u = 0; u < nx; u++) for (let v = 0; v < 2; v++) { const f = this.fruit(K[i]).g; f.visible = true; f.position.set(px + (u - (nx - 1) / 2) * r * 2.1, 1.1 + r * .8 + v * .12, -.12 - v * .4); f.rotation.set(u * 2 + v, u + i, v * 3); } }
    // bakul anyaman tempat buah terlempar
    const bk = document.createElement('canvas'); bk.width = 256; bk.height = 64; const y = bk.getContext('2d'); for (let u = 0; u < 32; u++) for (let v = 0; v < 8; v++) { y.fillStyle = (u + v) % 2 ? '#c9984a' : '#97682a'; y.fillRect(u * 8, v * 8, 7.4, 7.4); } const bt = new THREE.CanvasTexture(bk); bt.encoding = THREE.sRGBEncoding; const bm = new THREE.MeshStandardMaterial({ map: bt, roughness: .85, side: THREE.DoubleSide }), bg = new THREE.LatheGeometry([[.3, 0], [.42, .16], [.5, .38], [.53, .44], [.5, .44], [.34, .1]].map((q) => new THREE.Vector2(...q)), 26); this.baskets = [0, 1, 2, 3, 4, 5].map(() => W.mesh(bg, bm, 0, 0, TEBAS.z, G));
    // jejak pedang: pita yang memudar, dua per pemain
    this.trails = [0, 1, 2, 3].map((i) => { const g = new THREE.BufferGeometry(), N = 14; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 6), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 8), 4)); const I = []; for (let k = 0; k < N - 1; k++) I.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2); g.setIndex(I); const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, depthTest: false }); m.userData.raw = 1; const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 6; o.visible = false; G.add(o); return { o, g, N, c: i > 1 ? [1, .62, .5] : [.7, 1, .95] }; });
    this.splat = Array.from({ length: 8 }, () => { const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }); m.userData.raw = 1; const o = new THREE.Mesh(new THREE.CircleGeometry(1, 24), m); o.visible = false; o.userData.t = 9; G.add(o); return o; }); this.sp = 0; this.ray = new THREE.Raycaster(); this.pl = new THREE.Plane(new V(0, 0, 1), -TEBAS.z);
  }
  show(on, n = 1) { super.show(on, n); if (on) { const w = n > 1 ? [-1.15, 0, 1.15] : [-1.75, -.6, .6, 1.75], L = n > 1 ? [...w.map((v) => v - LANE), ...w.map((v) => v + LANE)] : w; this.baskets.forEach((b, i) => { b.visible = i < L.length; if (b.visible) b.position.x = L[i]; }); } }
  clear() { if (!this.use) return; for (const [f, o] of this.use) this.back(f, o); this.trails.forEach((q) => { q.o.visible = false; }); this.splat.forEach((o) => { o.visible = false; o.userData.t = 9; }); }
  take(k) { return (this.pool[k] || (this.pool[k] = [])).pop() || this.fruit(k); }
  back(f, o) { o.g.visible = false; this.pool[f.kind].push(o); this.use.delete(f); }
  // Percikan sari buah
  juice(f) { const W = this.W, c = f.kind === 'petasan' ? '#ff9a1a' : ISI[f.kind].j, m = W.m(c, { roughness: .35 }), s = this.splat[this.sp++ % 8]; s.material.color.set(c); s.position.set(f.x, f.y, TEBAS.z - .35); s.userData = { t: 0, r: f.r * 2.1 }; for (let i = 0; i < 9; i++) { const o = new THREE.Mesh(W.pg, m), a = f.ang + (i % 2 ? Math.PI : 0) + (Math.random() - .5) * 1.6, v = 1.5 + Math.random() * 3; o.position.set(f.x, f.y, TEBAS.z + .1); o.userData = { vx: Math.cos(a) * v, vy: Math.sin(a) * v + 1.4, vz: Math.random() * 1.6, l: .4 + Math.random() * .2 }; W.S.add(o); W.parts.push(o); } }
  // Pedang kayu di ujung lengan
  sword(P, j, on) {
    if (!P.sword) { const W = this.W; W.kid = 'pedang'; P.sword = P.arms.map((a) => { const g = new THREE.Group(); g.position.x = a.e * .34; a.f.add(g); W.kind = 'kayu'; W.mesh(new THREE.CylinderGeometry(.014, .03, .5, 10).scale(1, 1, .42).rotateZ(-a.e * Math.PI / 2), '#d9a253', a.e * .29, 0, 0, g); W.mesh(new THREE.CylinderGeometry(.021, .021, .16, 8).rotateZ(Math.PI / 2), '#7a4a1c', 0, 0, 0, g); W.kind = 'karet'; W.mesh(new THREE.CylinderGeometry(.062, .062, .02, 14).rotateZ(Math.PI / 2), '#c8321f', a.e * .075, 0, 0, g); W.kind = ''; return g; }); W.kid = ''; } P.sword[j].visible = on;
  }
  draw(g, dt, o) {
    const W = this.W, t = (W.t = g.t), T = performance.now() / 1000, n = g.n, live = new Set(g.fruits); g.aim = (x, y) => { this.ray.setFromCamera({ x, y }, W.cams[0]); const v = this.ray.ray.intersectPlane(this.pl, new THREE.Vector3()); return v ? [v.x, v.y] : [0, 1]; };
    W.players.forEach((P, i) => { P.g.visible = i < n; }); for (const [f, q] of this.use) if (!live.has(f)) this.back(f, q);
    for (const f of g.fruits) {
      if (!f.up) continue; let q = this.use.get(f); if (!q) { q = this.take(f.kind); this.use.set(f, q); q.g.visible = true; if (q.a) for (const h of [q.a, q.b]) { h.position.set(0, 0, 0); h.rotation.set(0, 0, 0); } }
      if (!f.cut) { q.g.position.set(f.x, f.y, TEBAS.z); q.g.rotation.set(f.spin[0] * f.a, f.spin[1] * f.a, f.spin[2] * f.a); if (q.spark) q.spark.scale.setScalar(.6 + Math.random() * .9); continue; }
      if (f.kind === 'petasan') { q.g.visible = false; continue; }
      // terbelah: kedua sisi terpisah tegak lurus tebasan sambil membuka ke arah kamera
      const u = t - f.cut, op = 1.35 * (1 - Math.exp(-u * 5)); q.g.position.set(f.x + f.vx * u * .5, f.y, TEBAS.z); q.g.rotation.set(0, 0, f.ang); [q.a, q.b].forEach((h, i) => { const s = i ? -1 : 1, d = .05 + 1.25 * u, fall = 1.1 * u - 4.2 * u * u; h.position.set(Math.sin(f.ang) * fall, s * d + Math.cos(f.ang) * fall, .1); h.rotation.set(-s * op, 0, s * u * 1.3); });
    }
    g.players.forEach((p, i) => {
      const P = W.players[i]; if (!P) return; const e = t - p.stun, stun = e < 1.1, r = stun ? null : p.show; P.g.position.set(this.laneX(i, n), stun ? Math.abs(Math.sin(e * 9)) * .12 * (1 - e) : 0, TEBAS.char); P.g.rotation.set(0, Math.PI, 0);
      this.limbs(P, i, r && rigMirror(r), dt, t, { nod: stun ? .25 : 0, turn: stun ? Math.sin(e * 16) * .5 : undefined, rest: stun ? [[-.7, .4, -.5], [.7, .4, -.5]] : [{ u: [-.5, -.85, -.1], f: [-.3, .2, -.9] }, { u: [.5, -.85, -.1], f: [.3, .2, -.9] }] }); [0, 1].forEach((j) => this.sword(P, j, !r || !!r.arms[1 - j]));
      p.blades.forEach((B, j) => { const q = this.trails[i * 2 + j], L = B.slice(-q.N), pos = q.g.attributes.position, col = q.g.attributes.color; q.o.visible = L.length > 1 && !stun; if (!q.o.visible) return; for (let k = 0; k < q.N; k++) { const b = L[Math.min(k, L.length - 1)], a = clamp(1.15 - (t - b[0]) / .2, 0, 1) * (k + 1) / q.N, m = .45; pos.setXYZ(k * 2, lerp(b[1], b[3], m), lerp(b[2], b[4], m), TEBAS.z + .1); pos.setXYZ(k * 2 + 1, b[3], b[4], TEBAS.z + .1); col.setXYZW(k * 2, ...q.c, a * .22); col.setXYZW(k * 2 + 1, 1, 1, 1, a * .95); } pos.needsUpdate = col.needsUpdate = true; });
    });
    for (const s of this.splat) { const u = s.userData; u.t += dt; s.visible = u.t < .4; if (s.visible) { s.scale.setScalar(u.r * (.5 + .5 * (1 - Math.exp(-u.t * 14)))); s.material.opacity = .5 * (1 - u.t / .4); } }
    this.shoot(dt, { attract: o.attract, party: g.rush, need: n > 1 ? 3.75 : 2.75, dist: 7.5, pos: [o.attract ? Math.sin(T * .2) * .9 + .6 : 0, 2.7, TEBAS.z + 7.5], at: [0, 1.84, TEBAS.z] });
  }
}

MINI.tebas = {
  nama: 'Tebas Buah', hp: true, ikon: '<path d="M7 25a16 16 0 0 0 32 0z" fill="#17732f"/><path d="M10 25a13 13 0 0 0 26 0z" fill="#e21f2b"/><g fill="#1b1310"><circle cx="17" cy="29" r="1.600"/><circle cx="23" cy="32" r="1.600"/><circle cx="29" cy="29" r="1.600"/></g><path d="M9 20a16 16 0 0 1 30-6z" fill="#2f9a45"/><path d="M4 26L44 9" stroke="#fff" stroke-width="3.500" stroke-linecap="round"/>',
  ket: 'Buah terlempar dari bakul. Ayunkan tangan cepat-cepat seperti pedang untuk membelahnya, dan jangan sampai kena petasan. Waktunya satu menit; tiga buah atau lebih berurutan jadi kombo.', aba: 'Tebas buahnya, hindari petasan', mundur: 'Mundur sampai kedua tangan yang direntangkan masuk gambar.',
  tombol: 'Tanpa HP: gerakkan tetikus cepat-cepat melewati buah.', hpMode: 'Pegang HP seperti pedang, lalu tebas ke arah buahnya', hpAksi: 'Tebas!', usap: 'menebas', rekor: (v) => v + ' poin', Game: TebasGame, Stage: TebasStage, stage: () => 'pagi',
  panel: () => '<span>Poin</span>', board(e, p) { e.querySelector('strong').textContent = p.score; }, frame(e, p) { const s = p.combo > 1 ? p.combo + ' beruntun' : 'Poin', q = e.querySelector('span'); if (q.textContent !== s) q.textContent = s; },
  peraga(k, d, ui) { if (k === 'cut') ui.world.act.juice(d.f); },
  on(k, d, ui) {
    if (k === 'sec') { ui.laju(d > 0 ? d + ' detik lagi' : 'Waktu habis'); if (d <= 5 && d > 0) Sound.tick(.7); } if (k === 'hujan') { ui.big('Hujan buah!', 'Tidak ada petasan lagi'); ui.world.stage('senja'); Sound.pass(3); } if (k === 'up') { if (d.i === 0) Sound.whoosh(.12); if (d.kind === 'petasan') Sound.sumbu(); }
    if (k === 'cut') { Sound.slash(d.combo - 1); ui.world.act.juice(d.f); ui.buzz(d.i); if (d.f.kind === 'naga') ui.tell(d.i, 'Buah naga! +5', true); ui.board(); } if (k === 'kombo') { ui.tell(d.i, `Kombo ${d.n}! +${d.n}`, true); Sound.pass(Math.min(6, d.n)); ui.board(); }
    if (k === 'petasan') { ui.duar(d.f.x, d.f.y, TEBAS.z); ui.world.act.juice(d.f); ui.tell(d.i, 'Kena petasan! −5'); ui.board(); }
  },
  hasil(g, d, ui) { const P = g.players; return g.n < 2 ? { judul: P[0].score + ' poin!', teks: `${P[0].cut} buah terbelah, beruntun terbanyak ${P[0].best}`, nilai: P[0].score } : { teks: P.map((p) => `${ui.who(p.i)} ${p.score} poin`).join(' · '), nilai: Math.max(P[0].score, P[1].score) }; },
};
