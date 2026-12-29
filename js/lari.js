// Lari Atap: karakter berlari sendiri dari atap ke atap. Pemain melompat, jongkok, dan miring. Bagian atas berkas ini aturan, bagian bawah gambar.
const LARI = { v0: 5.6, v1: 12.4, naik: 430, z: 3.2, dep: 96, jeda: [2.7, 1.2] }; // kecepatan awal dan akhir (m/dtk), letak karakter, jarak rintangan disiapkan, jeda antar rintangan (dtk)
const RINTANG = { jurang: 'Lompat!', pipa: 'Lompat!', jemuran: 'Jongkok!', antena: '' };
class LariGame extends Ajang {
  static v(d) { return LARI.v0 + (LARI.v1 - LARI.v0) * (1 - Math.exp(-d / LARI.naik)); }
  make() { this.d = 0; this.v = 0; this.slow = -9; this.obs = []; this.k = 0; this.last = []; this.roofs = [{ a: -24, b: null, c: 0 }]; this.next = 22; for (const p of this.players) Object.assign(p, { life: 3, ok: 0, x: 0, y: 0, hopT: -9, air: .6, duckT: -9, side: [-9, -9], low: 0, how: '', out: false }); this.fill(); }
  // Rintangan berikutnya. Empat yang pertama memperkenalkan semua gerakan
  fill() {
    while (this.next < this.d + LARI.dep) {
      const k = this.k++, v = LariGame.v(this.next), T = Math.max(LARI.jeda[1], LARI.jeda[0] * .968 ** k), R = this.roofs[this.roofs.length - 1], intro = ['pipa', 'jemuran', 'antena', 'jurang', 'antena']; let kind = intro[k];
      if (!kind) { for (let i = 0; i < 20; i++) { const u = this.rnd(); kind = u < .3 ? 'jurang' : u < .5 ? 'pipa' : u < .74 ? 'jemuran' : 'antena'; if (this.last[0] !== kind || (kind === 'antena' && this.rnd() < .5)) break; } if (!this.last.slice(0, 5).includes('jurang')) kind = 'jurang'; }
      let at = this.next, w = 0, e = 0; if (kind === 'jurang') { at = R.a + Math.round((at - R.a) / 2) * 2; w = Math.round(v * .36 * 2) / 2; R.b = at; this.roofs.push({ a: at + w, b: null, c: this.roofs.length + (this.roofs[this.roofs.length - 1].c || 0) }); } if (kind === 'antena') { const q = this.obs.filter((o) => o.kind === 'antena').pop(); e = q && this.rnd() < .7 ? -q.e : this.rnd() < .5 ? -1 : 1; }
      this.obs.push({ id: k, kind, at, w, e, done: false, res: [], tip: RINTANG[kind] || (e < 0 ? 'Miring kanan!' : 'Miring kiri!') }); this.last.unshift(kind); this.last.length = Math.min(this.last.length, 6); this.next = at + w + v * T * this.r(.94, 1.12);
    }
    this.obs = this.obs.filter((o) => o.at + o.w > this.d - 14); this.roofs = this.roofs.filter((r) => r.b === null || r.b > this.d - 16);
  }
  get ahead() { return this.obs.find((o) => !o.done) || null; }
  // Detik sampai rintangan
  eta(o) { return (o.at - this.d) / Math.max(1, this.v); }
  input(i, kind, d) { const p = this.players[i]; if (kind !== 'hop' || this.t < p.hopT + p.air * .7) return; p.hopT = this.t; const o = this.obs.find((q) => q.w + q.at > this.d && (q.kind === 'jurang' || q.kind === 'pipa')), e = o ? this.eta(o) : 9; p.air = e < .85 ? Math.max(.56, e + (o.w + .5) / Math.max(1, this.v) + .1) : .56; this.cb('hop', { i, pw: (d && d.power) || .5 }); }
  play(dt) {
    const run = this.phase === 'play', to = run ? LariGame.v(this.d) * (this.t - this.slow < .9 ? .5 : 1) : 0; this.v += (to - this.v) * (1 - Math.exp(-dt * (run ? 3.2 : 2.4))); this.d += this.v * dt; this.fill(); if (this.demo) this.bots();
    this.players.forEach((p, i) => {
      const m = p.mv || {}, u = (this.t - p.hopT) / p.air; p.y = u >= 0 && u < 1 ? (.7 + .55 * Math.max(0, p.air - .5)) * 4 * u * (1 - u) : 0; const s = this.demo ? p.want || 0 : clamp((m.x || 0) * 1.15 + ((p.rig && p.rig.lean) || 0) * 2.4, -1, 1), q = Math.abs(s) < .14 ? 0 : s; p.x += (q - p.x) * (1 - Math.exp(-dt * 11)); if (s > .3) p.side[1] = this.t; if (s < -.3) p.side[0] = this.t; const low = this.demo ? p.dn : m.duck; if (low) p.duckT = this.t; p.low += ((low && p.y === 0 ? 1 : 0) - p.low) * (1 - Math.exp(-dt * 13));
    });
    if (!run) return; const o = this.ahead; if (!o || this.d < o.at + this.v * .1) return; o.done = true;
    this.players.forEach((p, i) => { const t = this.t, ok = o.kind === 'jemuran' ? t - p.duckT < .32 : o.kind === 'antena' ? t - p.side[o.e < 0 ? 1 : 0] < .32 : t - p.hopT < .82; o.res[i] = ok; if (ok) { p.ok++; p.passT = t; } else { p.life--; p.hitT = t; p.how = o.kind; this.slow = t; } this.cb('lewat', { i, ok, o, p }); });
    if (this.demo) { for (const p of this.players) p.life = 3; return; } if (this.players.some((p) => p.life <= 0)) { const [a, b] = this.players; this.end(this.n < 2 ? 0 : a.life > 0 ? 0 : b.life > 0 ? 1 : a.ok === b.ok ? -1 : a.ok > b.ok ? 0 : 1); }
  }
  bots() { const o = this.ahead, e = o ? this.eta(o) : 9; this.players.forEach((p, i) => { const r = .3 + i * .06; p.dn = !!o && o.kind === 'jemuran' && e < r + .1; p.want = o && o.kind === 'antena' && e < r + .35 ? -o.e : 0; if (o && (o.kind === 'jurang' || o.kind === 'pipa') && e < r - .08) this.input(i, 'hop', { power: .5 }); }); }
}

const ATAP = [['#c2553a', '#f0d9a8'], ['#2f8f86', '#e79b78'], ['#8a94a0', '#f1e2c4'], ['#d08a2e', '#9fcfc4'], ['#a8443c', '#cfd9dc'], ['#4f7f58', '#f3d27a']];
class LariStage extends Panggung {
  half() { return this.n > 1 ? 4.5 : 3.1; }
  show(on, n = 1) {
    super.show(on, n); const W = this.W; W.roofG.forEach((o) => { o.visible = !on; }); if (on) return this.lebar(); for (const [o, a] of this.town || []) { o.instanceMatrix.array.set(a); o.instanceMatrix.needsUpdate = true; } this.town = null;
  }
  // Kampung di kiri-kanan ikut bergulir; bangunan di jalur lari digeser ke samping
  scroll(d) {
    const W = this.W; if (!this.town) this.town = new Map(); for (const o of W.inst) {
      let b = this.town.get(o); const m = o.instanceMatrix.array; if (!b) { this.town.set(o, (b = m.slice())); o.frustumCulled = false; } const tree = !(o === W.inst[0] || o === W.inst[1]); for (let i = 0; i < o.count; i++) { const k = i * 16, z = b[k + 14], x = b[k + 12], s = x < 0 ? -1 : 1, near = Math.abs(x); let q = (z + d + 170) % 262; if (q < 0) q += 262; m[k + 14] = q - 170; m[k + 12] = near < 24 ? s * (12.5 + near * .48) : x; if (tree && near < 24) m[k + 12] += s * 2.4; } o.instanceMatrix.needsUpdate = true;
    }
  }
  build(G) {
    const W = this.W, cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t; }, inst = (g, m, n, warna) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.castShadow = o.receiveShadow = true; if (warna) o.setColorAt(0, new THREE.Color('#fff')); G.add(o); return o; };
    const lantai = cv(256, 128, (x) => { x.fillStyle = '#ffffff'; x.fillRect(0, 0, 256, 128); x.fillStyle = 'rgba(40,20,10,.13)'; for (let i = 0; i < 90; i++) x.fillRect((i * 97) % 256, (i * 53) % 128, 2 + i % 5, 2); x.strokeStyle = 'rgba(30,15,10,.32)'; x.lineWidth = 2; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, 128); x.stroke(); } x.beginPath(); x.moveTo(0, 1); x.lineTo(256, 1); x.stroke(); });
    this.slab = inst(new THREE.BoxGeometry(1, .3, 2), new THREE.MeshStandardMaterial({ map: lantai, roughness: .92 }), 70, 1); this.wall = inst(new THREE.BoxGeometry(.28, .5, 2), new THREE.MeshStandardMaterial({ roughness: .9 }), 140, 1); this.lip = inst(new THREE.BoxGeometry(1, .16, .34), new THREE.MeshStandardMaterial({ roughness: .7 }), 24, 1); this.body = inst(new THREE.BoxGeometry(1, 1, 1), W.wallM, 14, 1);
    // hiasan di tepi atap: toren, pendingin udara, tanaman
    W.kid = 'hias'; this.deco = [[new THREE.CylinderGeometry(.62, .62, 1.3, 20).translate(0, .95, 0), W.as('plastik', () => W.m('#e8761a'))], [new THREE.CylinderGeometry(.62, .62, 1.3, 20).translate(0, .95, 0), W.as('plastik', () => W.m('#1f66ad'))], [new THREE.BoxGeometry(1, .75, .7).translate(0, .52, 0), W.as('logam', () => W.m('#c9d0d6'))], [new THREE.IcosahedronGeometry(.42, 1).translate(0, .82, 0), W.as('jemur', () => W.m('#3f8f2f'))]].map(([g, m]) => inst(g, m, 26)); this.pot = inst(new THREE.CylinderGeometry(.28, .2, .45, 14).translate(0, .23, 0), W.m('#b04a26'), 26); W.kid = '';
    // rintangan
    const zebra = (a, b) => new THREE.MeshStandardMaterial({ roughness: .6, map: cv(256, 16, (x) => { for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? a : b; x.fillRect(i * 16, 0, 16, 16); } }) }); this.zebra = zebra('#ffc61a', '#1f252c'); this.pool = { pipa: [], jemuran: [], antena: [], tanda: [] };
    this.panah = {}; for (const [k, r] of [['naik', 0], ['turun', Math.PI], ['kiri', -Math.PI / 2], ['kanan', Math.PI / 2]]) { const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: cv(256, 256, (x) => { x.fillStyle = '#ffd23f'; x.beginPath(); x.arc(128, 128, 122, 0, 7); x.fill(); x.fillStyle = '#26323f'; x.translate(128, 128); x.rotate(r); x.beginPath(); for (const q of [[0, -86], [74, 0], [30, 0], [30, 80], [-30, 80], [-30, 0], [-74, 0]]) x.lineTo(...q); x.fill(); }) }); m.userData.raw = 1; this.panah[k] = m; } this.use = new Map(); this.M = new THREE.Object3D(); this.C = ATAP.map((q) => q.map((c) => new THREE.Color(c).convertSRGBToLinear()));
  }
  // Buat satu rintangan selebar atap ini
  make(kind, e) {
    const W = this.W, g = new THREE.Group(), H = this.half() - .25, cols = ['#d6332b', '#f0b41e', '#2a9389', '#f7f0df', '#2f55ab', '#e57a98', '#6aa648']; W.kid = 'rintang';
    if (kind === 'pipa') { W.mesh(new THREE.CylinderGeometry(.17, .17, 2 * H, 18).rotateZ(Math.PI / 2), this.zebra, 0, .42, 0, g); W.kind = 'logam'; for (let i = 0; i < 4; i++) W.mesh(new THREE.BoxGeometry(.16, .3, .3), '#39434d', -H + .4 + i * (2 * H - .8) / 3, .15, 0, g); }
    if (kind === 'jemuran') { W.kind = 'kayu'; for (const s of [-1, 1]) W.mesh(new THREE.CylinderGeometry(.07, .08, 3.5, 10), '#8a5a2e', s * H, 1.75, 0, g); W.mesh(new THREE.CylinderGeometry(.022, .022, 2 * H, 6).rotateZ(Math.PI / 2), '#f6ead0', 0, 3.36, 0, g); W.kind = 'jemur'; const n = Math.floor(2 * H / .92), dx = 2 * H / n; for (let i = 0; i < n; i++) { const h = 1.12 + (i * 17 % 4) * .06, w = dx * .86, c = W.m(cols[(i * 3 + (this.jk = (this.jk || 0) + 1)) % 7], { side: THREE.DoubleSide }), o = W.mesh(new THREE.PlaneGeometry(w, h, 1, 4).translate(0, -h / 2, 0), c, -H + dx * (i + .5), 3.36, 0, g); o.userData.k = i; } }
    if (kind === 'antena') { W.kind = 'logam'; for (let i = 0; i < this.n; i++) { const a = new THREE.Group(); a.position.x = this.laneX(i, this.n) + e * 1.12; g.add(a); W.mesh(new THREE.CylinderGeometry(.06, .07, 3.5, 10), '#c5352a', 0, 1.75, 0, a); W.mesh(new THREE.CylinderGeometry(.34, .38, .14, 18), '#39434d', 0, .07, 0, a); for (let j = 0; j < 6; j++) { const L = 1.72 - (j % 3) * .16, o = W.mesh(new THREE.CylinderGeometry(.034, .034, L, 8).rotateZ(Math.PI / 2), j % 2 ? '#f4efe2' : '#c5352a', 0, .75 + j * .5, .05, a); o.rotation.y = .12 * (j % 2 ? 1 : -1); } } }
    W.kind = W.kid = ''; this.G.add(g); return g;
  }
  lebar() { if (this.w !== this.n) { for (const [, u] of this.use) this.G.remove(u.g, u.s); this.use.clear(); for (const k of ['pipa', 'jemuran', 'antena']) { for (const g of this.pool[k]) { this.G.remove(g); g.traverse((o) => o.geometry && o.geometry.dispose()); } this.pool[k] = []; } this.w = this.n; } }
  clear() { if (!this.use) return; for (const [o, u] of this.use) this.back(o, u); }
  back(o, u) { u.g.visible = u.s.visible = false; this.pool[o.kind === 'antena' ? 'antena' : o.kind === 'jurang' ? 'x' : o.kind]?.push(u.g); this.pool.tanda.push(u.s); this.use.delete(o); }
  take(o) {
    const L = this.pool[o.kind] || [], j = L.findIndex((g) => g.userData.e === o.e), g = o.kind === 'jurang' ? new THREE.Group() : j >= 0 ? L.splice(j, 1)[0] : this.make(o.kind, o.e); g.userData.e = o.e; g.visible = true;
    const s = this.pool.tanda.pop() || (() => { const q = new THREE.Group(); for (let i = 0; i < 2; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7).rotateX(-Math.PI / 2), this.panah.naik); p.renderOrder = 1; q.add(p); } this.G.add(q); return q; })(), m = this.panah[o.kind === 'jemuran' ? 'turun' : o.kind === 'antena' ? (o.e < 0 ? 'kanan' : 'kiri') : 'naik']; s.children.forEach((p, i) => { p.material = m; p.visible = i < this.n; p.position.x = this.laneX(i, this.n); }); s.visible = true; const u = { g, s }; this.use.set(o, u); return u;
  }
  put(o, i, x, y, z, sx = 1, sy = 1, sz = 1, ry = 0, c) { const M = this.M; M.position.set(x, y, z); M.scale.set(sx, sy, sz); M.rotation.set(0, ry, 0); M.updateMatrix(); o.setMatrixAt(i, M.matrix); if (c) o.setColorAt(i, c); }
  // Atap: lempeng 2 meter, tembok pendek di tepi, badan rumah, dan hiasan
  roofs(g) {
    const H = this.half(), n = { s: 0, w: 0, l: 0, b: 0, p: 0, d: [0, 0, 0, 0] }, Z = (d) => LARI.z - (d - g.d), rr = (i) => { const v = Math.sin(i * 91.7) * 43758.5; return v - Math.floor(v); }; for (const r of g.roofs) {
      const b = r.b === null ? Math.max(r.a + 2, g.d + LARI.dep + 6) : r.b, [top, wal] = this.C[r.c % 6]; this.cat = this.cat || new THREE.Color('#fff3d3').convertSRGBToLinear(); if (b < g.d - 12 || n.b >= 14) continue; for (let d = Math.max(r.a, r.a + Math.floor((g.d - 12 - r.a) / 2) * 2); d < b - .1 && n.s < 70; d += 2) {
        this.put(this.slab, n.s++, 0, -.15, Z(d + 1), 2 * H, 1, 1, 0, top); for (const s of [-1, 1]) { this.put(this.wall, n.w++, s * (H + .1), .22, Z(d + 1), 1, 1, 1, 0, this.cat); const k = Math.round((d + 1) * 3 + s * 7 + r.c * 13), q = rr(k); if (q < .2 && d > r.a + 1 && d < b - 3) { const v = Math.floor(rr(k + .5) * 4); if (n.d[v] < 26) this.put(this.deco[v], n.d[v]++, s * (H + .95), -.2, Z(d + 1), 1, .9 + q, 1, q * 5); if (v === 3) this.put(this.pot, n.p++, s * (H + .95), -.2, Z(d + 1)); } }
      }
      const a = Math.max(r.a, g.d - 14), L = b - a; for (const e of [r.a, r.b]) if (e !== null && e > g.d - 12) this.put(this.lip, n.l++, 0, .02, Z(e + (e === r.a ? .17 : -.17)), 2 * H + .5, 1, 1, 0, this.cat); this.put(this.body, n.b++, 0, -4.8, Z(a + L / 2), 2 * H + 3.6, 9, L, 0, wal);
    }
    for (const [o, c] of [[this.slab, n.s], [this.wall, n.w], [this.lip, n.l], [this.body, n.b], [this.pot, n.p], ...this.deco.map((o, i) => [o, n.d[i]])]) { o.count = c; o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; }
  }
  draw(g, dt, o) {
    const W = this.W, t = (W.t = g.t), T = performance.now() / 1000, n = g.n, live = new Set(g.obs); this.scroll(g.d); this.roofs(g); for (const [q, u] of this.use) if (!live.has(q)) this.back(q, u);
    for (const q of g.obs) { const u = this.use.get(q) || this.take(q), z = LARI.z - (q.at - g.d), e = (q.at - g.d) / Math.max(2, g.v || LARI.v0); u.g.position.z = z; u.g.visible = z < LARI.z + (q.kind === 'pipa' ? 5 : 1.5); // yang sudah lewat tidak boleh menutupi kamera
      u.s.position.set(0, .02, z + Math.max(1.7, LariGame.v(q.at) * .52)); u.s.visible = e < 4 && z < LARI.z + 5; if (q.kind === 'jemuran') u.g.children.forEach((c) => { if (c.userData.k !== undefined) c.rotation.x = Math.sin(T * 2.6 + c.userData.k) * .13; }); }
    W.players.forEach((P, i) => { P.g.visible = i < n; }); g.players.forEach((p, i) => {
      const P = W.players[i]; if (!P) return; const e = t - p.hitT, bad = e < 1.05, pit = bad && p.how === 'jurang', X = this.laneX(i, n) + p.x * .92, air = p.y > 0, k = clamp(g.v / 5, 0, 1); P.run = (P.run || 0) + dt * (4.4 + g.v * .95) * (k > .1 ? 1 : 0); const sw = Math.sin(P.run) * .95 * k, bob = Math.abs(Math.cos(P.run)) * .1 * k;
      let y = p.y + (air ? 0 : bob * (1 - p.low)), rx = 0, z = LARI.z; if (pit) { const u = e / 1.05; y = u < .5 ? -7 * (u * 2) ** 2 : 3.4 * (1 - ((u - .5) * 2) ** 2); } else if (bad) { const u = clamp(e / .9, 0, 1); rx = -u * Math.PI * 2; y = Math.sin(u * Math.PI) * 1.1 + 1.1 * (1 - Math.cos(rx)); z += -1.1 * Math.sin(rx); }
      const beat = g.phase === 'over' && p.life > 0 ? Math.abs(Math.sin(t * 8)) * .3 : 0; P.g.position.set(X, y + beat, z); P.g.rotation.set(rx, 0, 0); const arm = (s, j) => { const a = Math.sin(P.run + (j ? 0 : Math.PI)) * k; return { u: [s * .4, -.85, -a * .8], f: [s * .1, -.15 + a * .3, -.95] }; };
      this.limbs(P, i, bad ? null : p.rig, dt, t, { step: air ? [-.7, .6] : [sw, -sw], legs: [.05, .05], lean: bad ? 0 : p.x * .24 + ((p.rig && p.rig.lean) || 0) * .5, yaw: 0, sit: p.low * .42, bow: -.1 * k - p.low * .5, nod: p.low * .3, rest: bad || air ? [[-.8, .55, -.2], [.8, .55, -.2]] : [arm(-1, 0), arm(1, 1)] });
    });
    this.shoot(dt, { attract: o.attract, need: n > 1 ? 3.9 : 2.6, dist: 7.4, pos: [o.attract ? 1.6 + Math.sin(T * .2) : 0, 5, LARI.z + 7.4], at: [0, 1.35, LARI.z - 5.2] });
  }
}

const PANAH = (r) => `<svg viewBox="-50 -50 100 100" aria-hidden="true"><path transform="rotate(${r})" d="M0-40 36 0H15v40h-30V0h-21z"/></svg>`;
MINI.lari = {
  nama: 'Lari Atap', ikon: '<path d="M2 34h17v12H2zM31 34h15v12H31z" fill="#e2602f"/><path d="M2 31h17v4H2zM31 31h15v4H31z" fill="#fff3d3"/><circle cx="29" cy="7" r="5" fill="#ffd23f"/><path d="M26 12l-9 3-4 8 3 2 4-6 4-1-3 8-9 2 1 4 11-2 3-5 6 4 5 8 3-2-5-10-6-5 2-5 5 3 6-4-2-3-4 3z" fill="#ffd23f"/>',
  ket: 'Karaktermu berlari sendiri dari atap ke atap. Lompati celah dan pipa, jongkok di bawah jemuran, dan miring atau bergeser menghindari antena. Makin jauh makin cepat, dan kamu punya 3 nyawa.', aba: 'Lompat, jongkok, atau miring sesuai panah', mundur: 'Mundur sampai badan atas dan pinggul terlihat, dan masih ada ruang kosong di atas kepala.',
  rekor: (v) => v + ' m', Game: LariGame, Stage: LariStage, stage: () => 'pagi', panel: () => hati(3) + '<div class="aba"></div><span></span>',
  board(e, p) { e.querySelector('.nyawa').outerHTML = hati(p.life); },
  frame(e, p, g) {
    const o = g.ahead, m = Math.floor(g.d) + ' m', s = e.querySelector('strong'); if (s.textContent !== m) s.textContent = m; const near = o && g.phase === 'play' && g.eta(o) < 2 ? o : null; if (e.o !== near) { e.o = near; const a = e.querySelector('.aba'); a.innerHTML = near ? PANAH(near.kind === 'jemuran' ? 180 : near.kind === 'antena' ? (near.e < 0 ? 90 : -90) : 0) : ''; e.querySelector('span').textContent = near ? near.tip : ''; }
    const ok = near && (near.kind === 'jemuran' ? g.t - p.duckT < .1 : near.kind === 'antena' ? g.t - p.side[near.e < 0 ? 1 : 0] < .1 : p.y > 0); e.classList.toggle('siap', !!ok);
  },
  peraga() {},
  on(k, d, ui, g) {
    if (k === 'hop') return Sound.boing(d.pw, .8); if (k !== 'lewat') return; const x = ui.world.act.laneX(d.i, g.n) + d.p.x * .9, no = d.o.id + 1; if (no === 12 || no === 28) ui.world.stage(no === 12 ? 'senja' : 'malam');
    if (d.ok) { Sound.pass(Math.min(6, d.p.ok / 4 | 0)); if (d.p.ok % 5 === 0) ui.tell(d.i, d.p.ok + ' rintangan!', true); } else { ui.tell(d.i, { jurang: 'Jatuh! Lompat lebih awal', pipa: 'Tersandung! Lompat lebih awal', jemuran: 'Kena jemuran! Jongkok lebih rendah', antena: d.o.e < 0 ? 'Kena antena! Miring ke kanan' : 'Kena antena! Miring ke kiri' }[d.o.kind]); ui.duar(x, d.o.kind === 'jemuran' ? 2.4 : 1, LARI.z); } if (d.i === 0) ui.laju(`Kecepatan ${koma(g.v * 3.6, 0)} km/jam`); ui.board();
  },
  hasil(g) { const P = g.players, m = Math.floor(g.d); return g.n === 1 ? { judul: m + ' meter!', teks: `${P[0].ok} rintangan terlewati · kecepatan terakhir ${koma(LariGame.v(g.d) * 3.6, 0)} km/jam`, nilai: m } : { teks: `Rintangan terlewati: ${P[0].ok} lawan ${P[1].ok} · ${m} meter`, nilai: m }; },
};
