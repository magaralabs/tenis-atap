// Gambar mode Tiru Pose: tembok berlubang, karakter yang meniru pemain, dan kameranya. Aturannya ada di pose.js.
const WALL_FROM = -16, WALL_AT = 6.5, WALL_H = 3.5, WALL_COL = ['#c9281d', '#1f62ad', '#d07a08', '#5a2f9c', '#0d7a55', '#c22a6b'];
class PoseStage extends Panggung {
  constructor(world) { super(world); this.walls = new Map(); this.pool = { bar: [], edge: [] }; }
  // Lintasan tembok dengan panah ke arah pemain
  paint(p, x, k, ky, X, Y) {
    const n = this.n; this.strip(p, x, k, ky, X, Y, n > 1 ? 5.1 : 3.3, 'TIRU POSE');
    for (let i = 0; i < n; i++) { const a = this.laneX(i, n); x.fillStyle = '#fff'; for (let z = -14.5, j = 0; z < 4; z += 2.1, j++) { x.globalAlpha = .16 + j * .05; x.beginPath(); for (const [q, d] of [[-1, 0], [0, .8], [1, 0], [1, .55], [0, 1.35], [-1, .55]]) x.lineTo(X(a + q), Y(z + d)); x.fill(); } x.globalAlpha = 1; x.lineWidth = .13 * k; x.strokeStyle = '#ffd23f'; x.beginPath(); x.ellipse(X(a), Y(WALL_AT), 1.05 * k, .8 * ky, 0, 0, 7); x.stroke(); }
  }
  clear() { for (const w of this.walls.values()) this.drop(w); this.walls.clear(); }
  drop(w) { this.W.S.remove(w.g); w.g.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); for (const [k, o] of w.own) this.pool[k].push(o); }
  // Bahan tembok lama dipakai lagi, supaya kartu grafis tidak menyusun ulang bahan setiap tembok baru muncul
  take(k, make) { const i = this.W.look.i; if (this.pool.i !== i) { for (const q of ['bar', 'edge']) { this.pool[q].forEach((o) => { (o.mat || o).dispose(); if (o.tex) o.tex.dispose(); }); this.pool[q] = []; } this.pool.i = i; } const o = this.pool[k].pop() || make(), m = o.mat || o; if (this.W.look.real) this.W.look.prep(m); return o; }

  wall(d, n) {
    const W = this.W, S = FIG.size, wide = n > 1 ? 4.75 : 2.9, g = new THREE.Group(), col = WALL_COL[(d.id - 1) % WALL_COL.length], own = [], dep = .34;
    const sh = new THREE.Shape([[-wide, -.6], [wide, -.6], [wide, WALL_H], [-wide, WALL_H]].map((p) => new THREE.Vector2(...p))), loop = poseHole(d.pose, .1).map((p) => [p[0] * S, p[1] * S]), edge = [];
    W.kid = 'tembok'; const face = W.as('papan', () => W.m(col)), side = W.as('papan', () => W.m('#f3e3c0')), steel = W.as('logam', () => W.m('#3a4650')), tyre = W.as('karet', () => W.m('#22272c')); W.kid = '';
    for (let i = 0; i < n; i++) { const x = this.laneX(i, n); sh.holes.push(new THREE.Path(loop.map((p) => new THREE.Vector2(p[0] + x, p[1])))); }
    const add = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
    add(new THREE.ExtrudeGeometry(sh, { depth: dep, bevelEnabled: false, curveSegments: 1 }), [face, side], 0, 0, -dep / 2);
    // garis terang di tepi lubang; warnanya berubah saat pose pemain sudah pas
    for (let i = 0; i < n; i++) {
      const v = [], ix = [], m = loop.length, r = .055; loop.forEach((p, k) => { const a = loop[(k + m - 1) % m], b = loop[(k + 1) % m], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l * r, ny = -(b[0] - a[0]) / l * r; v.push(p[0] - nx, p[1] - ny, 0, p[0] + nx, p[1] + ny, 0); const q = (k + 1) % m; ix.push(k * 2, k * 2 + 1, q * 2, q * 2, k * 2 + 1, q * 2 + 1); });
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); geo.setIndex(ix); const mat = this.take('edge', () => new THREE.MeshBasicMaterial({ color: '#fff3d3', side: THREE.DoubleSide })); own.push(['edge', mat]); W.look.tint(mat, '#fff3d3');
      const o = new THREE.Mesh(geo, mat); o.position.set(this.laneX(i, n), 0, dep / 2 + .012); g.add(o); edge.push(o);
    }
    // palang atas bertuliskan nomor tembok, tiang, dan roda
    const bar = this.take('bar', () => { const c = document.createElement('canvas'); c.width = 1024; c.height = 64; const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = 8; return { c, tex, mat: new THREE.MeshStandardMaterial({ map: tex, roughness: .7 }) }; }), bm = bar.mat, x = bar.c.getContext('2d'); own.push(['bar', bar]); x.fillStyle = '#ffd23f'; x.fillRect(0, 0, 1024, 64); x.fillStyle = '#26323f'; for (let i = -1; i < 20; i++) { x.beginPath(); x.moveTo(i * 64, 64); x.lineTo(i * 64 + 32, 64); x.lineTo(i * 64 + 64, 0); x.lineTo(i * 64 + 32, 0); x.fill(); }
    if (d.id) { const t = d.label || 'TEMBOK ' + d.id; x.font = '46px "Lilita One", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; const w = x.measureText(t).width + 50; x.fillStyle = '#26323f'; x.fillRect(512 - w / 2, 0, w, 64); x.fillStyle = '#fff3d3'; x.fillText(t, 512, 35); }
    bar.tex.needsUpdate = true;
    add(new THREE.BoxGeometry(wide * 2 + .5, .52, .5), [steel, steel, steel, steel, bm, steel], 0, WALL_H + .2, 0);
    for (const s of [-1, 1]) { add(new THREE.BoxGeometry(.22, WALL_H, .44), steel, s * (wide + .11), WALL_H / 2, 0); for (const z of [-.42, .42]) add(new THREE.CylinderGeometry(.24, .24, .16, 18).rotateZ(Math.PI / 2), tyre, s * (wide + .12), .24, z); add(new THREE.BoxGeometry(.16, .14, 1.1), steel, s * (wide + .12), .3, 0); }
    g.position.y = -5; W.S.add(g); return { g, own, edge, hue: [] };
  }

  // Tepat saat melewati lubang, pose yang sudah pas dirapikan ke bentuk lubangnya supaya badan tidak menembus tembok
  snug(p, i, game) {
    const r = p.rig, w = game.walls.find((q) => q.u > .88 && q.u < 1.12 && (q.judged ? q.res[i] : p.fit && p.fit.err <= 1)); if (!w || !r) return r;
    const s = clamp((w.u - .88) / .09, 0, 1) * clamp((1.12 - w.u) / .06, 0, 1), g = poseRig(w.pose), mix = (a, b) => rigUnit(a.map((v, k) => lerp(v, b[k], s)));
    return { ...r, arms: r.arms.map((a, k) => (a ? { u: mix(a.u, g.arms[k].u), f: mix(a.f, g.arms[k].f) } : g.arms[k])), yaw: r.yaw * (1 - s), lean: lerp(r.lean, g.lean, s), legs: (r.legs || g.legs).map((v, k) => lerp(v, g.legs[k], s)) };
  }

  // Karakter pemain i menirukan rig: lengan, miring badan, dan kaki
  mime(P, p, i, n, dt, game) {
    const t = game.t, h = t - p.hitT, w = t - p.passT, g = P.g; let r = this.snug(p, i, game); this.suit(P);
    // kena tembok: terpental ke belakang sambil berjungkir, lalu berdiri lagi
    g.position.set(this.laneX(i, n), w < .45 ? Math.sin(w / .45 * Math.PI) * .16 : 0, WALL_AT); g.rotation.set(0, 0, 0);
    if (h < 1) { const a = Math.min(1, h / .5), b = clamp((h - .5) / .45, 0, 1), f = clamp(h / .82, 0, 1) * Math.PI * 2, c = 1.25; g.position.z += (1 - (1 - a) ** 2) * (1 - b * b * (3 - 2 * b)) * 2.2 - c * Math.sin(f); g.position.y = Math.sin(Math.min(1, h / .82) * Math.PI) * 1.5 + c * (1 - Math.cos(f)); g.rotation.x = f; if (h < .75) r = null; }
    const up = h < .75; this.limbs(P, i, r, dt, t, { nod: h < 1 ? .3 : 0, rest: up ? [-1, 1].map((e, j) => [e * .8, .7 + Math.sin(t * 40 + j * 2) * .5, -.05]) : undefined });
  }

  draw(game, dt, o) {
    const W = this.W, n = game.n, T = performance.now() / 1000; W.t = game.t;
    game.players.forEach((p, i) => W.players[i] && this.mime(W.players[i], p, i, n, dt, game)); W.players.forEach((P, i) => { P.g.visible = i < n; });
    const live = new Set(); for (const d of game.walls) {
      live.add(d); let w = this.walls.get(d); if (!w) this.walls.set(d, w = this.wall(d, n)); const z = lerp(WALL_FROM, WALL_AT, d.u), up = clamp(d.age / .55, 0, 1), dn = clamp((z - WALL_AT - .5) / 2.4, 0, 1); w.g.position.set(0, -4.4 * (1 - up) ** 3 - 4.6 * dn ** 1.6, z);
      w.edge.forEach((e, i) => { const f = game.players[i].fit, c = d.judged ? (d.res[i] ? '#6dff5c' : '#ff3626') : f && f.err <= 1 ? '#6dff5c' : '#fff3d3'; if (w.hue[i] !== c) { w.hue[i] = c; W.look.tint(e.material, c); } });
    }
    for (const [d, w] of this.walls) if (!live.has(d)) { this.drop(w); this.walls.delete(d); }
    const sway = o.attract ? Math.sin(T * .2) * 1.3 + 1.4 : 0; this.shoot(dt, { attract: o.attract, need: n > 1 ? 3.9 : 2.3, dist: 7.6, pos: [sway, 5.1, WALL_AT + (o.attract ? 8.6 : 7.9)], at: [0, 1.5, WALL_AT - 5] });
  }
}
