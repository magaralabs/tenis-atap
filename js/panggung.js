// Dasar gambar 3D untuk permainan selain tenis: lapangan diganti, karakter meniru badan pemain, dan kamera.
const LANE = 2.05;
class Panggung {
  constructor(world) { this.W = world; this.on = false; this.n = 0; this.G = null; this.lane = LANE; }
  laneX(i, n) { return n > 1 ? (i ? this.lane : -this.lane) : 0; }
  // Singkirkan perlengkapan tenis dan cat ulang lantai; atau kembalikan
  show(on, n = 1) {
    const W = this.W; W.netG.forEach((o) => { o.visible = !on; }); if (on) [W.ball, W.blob, W.mark, ...W.rings, ...W.trail].forEach((o) => { o.visible = false; });
    if (on && !this.G) { this.G = new THREE.Group(); W.S.add(this.G); this.build(this.G); if (W.look.real) this.G.traverse((o) => { for (const m of [].concat(o.material || [])) W.look.prep(m); }); } if (this.G) this.G.visible = on;
    if (this.on !== on || this.n !== n) { this.on = on; this.n = n; W.track = on ? (...a) => this.paint(...a) : null; W.paintCourt(STAGES[W.sid]); } this.clear();
  }
  build() {}
  clear() {}
  paint() {}
  // Lintasan lurus dengan garis tepi putih
  strip(p, x, k, ky, X, Y, w, text, z = 9.6) { x.fillStyle = p.court; x.fillRect(X(-w), Y(-17.5), 2 * w * k, 35 * ky); x.fillStyle = '#fff'; for (const s of [-1, 1]) x.fillRect(X(s * w - .09), Y(-17.5), .18 * k, 35 * ky); if (text) { x.font = `${1.5 * k}px "Lilita One", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(255,244,214,.92)'; x.fillText(text, X(0), Y(z)); } }

  // Bentuk karakter di permainan ini: kepala lebih kecil, lengan dan kaki lebih panjang, tanpa raket
  suit(P) { if (P.mime) return P.mime; const F = FIG; P.head.scale.setScalar(F.head); P.arms.forEach((a) => a.a.scale.setScalar(F.arm)); P.legs.forEach((l) => l.scale.set(1.18, F.leg, 1.18)); P.racket.visible = false; P.g.rotation.set(0, 0, 0); return (P.mime = { lean: 0, l: [.07, .07], yaw: 0 }); }
  // Lengan, miring badan, dan kaki dari rig. o.rest: arah lengan saat tidak ada rig; o.sit: badan turun (meter); o.step: ayunan kaki ke depan-belakang
  limbs(P, i, rig, dt, t, o = {}) {
    const M = this.suit(P), F = FIG, B = P.body, k = 1 - Math.exp(-dt * 30), L = (o.legs || (rig && rig.legs)) || [.07, .07], V = THREE.Vector3; M.lean += ((o.lean !== undefined ? o.lean : rig ? rig.lean || 0 : 0) - M.lean) * k; M.yaw += ((o.yaw !== undefined ? o.yaw : rig ? rig.yaw * .4 : 0) - M.yaw) * k; M.l = M.l.map((v, j) => v + (clamp(L[j], -.25, .95) - v) * k);
    const drop = F.hip * (1 - Math.cos(Math.max(0, Math.min(...M.l)))) + (o.sit || 0); B.position.y = F.body - drop + Math.sin(t * 4 + i) * .006; B.rotation.set(o.bow || 0, M.yaw, 0); B.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new V(0, 0, 1), -M.lean));
    P.legs.forEach((l, j) => { l.position.y = F.hip - drop * (o.sit ? .8 : 1); l.scale.y = F.leg * (1 - (o.sit || 0) * .9); l.rotation.set(o.step ? o.step[j] : 0, 0, (j ? 1 : -1) * M.l[j]); });
    const R = o.rest || [[-.22, -1, -.05], [.22, -1, -.05]]; for (const [j, a] of P.arms.entries()) { const q = R[j]; a.su.lerp(new V(...(q.u || q)).normalize(), k).normalize(); a.sf.lerp(new V(...(q.f || q)).normalize(), k).normalize(); }
    this.W.bend(P, rig, B.quaternion.clone().invert(), dt); P.head.rotation.set(o.nod || 0, o.turn !== undefined ? o.turn : Math.sin(t * .9 + i * 2) * .06, M.lean * .35); if (P.tail) P.tail.rotation.y = Math.sin(t * 4 + i) * .22;
  }
  // Satu kamera. need: setengah lebar yang harus terlihat pada jarak itu; layar sempit membuat kamera mundur
  shoot(dt, o) {
    const W = this.W, T = performance.now() / 1000, wd = innerWidth, hg = innerHeight, as = wd / hg, c = W.cams[0], d = Math.hypot(o.pos[0] - o.at[0], o.pos[2] - o.at[2]), h = (o.need || 2.5) / (o.dist || d) / as, tight = Math.max(1, h / .64), sh = W.shake * .1;
    W.air(T, dt, !!o.party); W.size(); c.aspect = as; c.fov = clamp(2 * Math.atan(h) * 57.3, o.fov || 40, 65.2); c.position.set(o.at[0] + (o.pos[0] - o.at[0]) * tight, o.pos[1] * tight ** .7, o.at[2] + (o.pos[2] - o.at[2]) * tight); c.up.set(0, 1, 0); c.lookAt(o.at[0] + Math.sin(T * 71) * sh, o.at[1] + Math.cos(T * 83) * sh, o.at[2]);
    if (o.attract && as > 1.2) c.setViewOffset(wd, hg, -wd * .15, 0, wd, hg); else c.clearViewOffset(); c.updateProjectionMatrix(); W.R.setScissorTest(false); W.look.render(c, 0, 0, wd, hg, true);
  }
}
