// Kiper Penalti: tepis bola dengan seluruh badan. Sendirian melawan penendang komputer; berdua bergantian menendang 5 kali.
const GAWANG = { w: 2.9, h: 2.7, z: 6.5, from: -4.6, shots: 5 };
class KiperGame extends Ajang {
  make() { this.k = 0; this.kiper = 0; this.st = 'siap'; this.stT = this.t; this.ball = { x: 0, y: .17, z: GAWANG.from }; this.shot = null; this.aim = null; for (const p of this.players) Object.assign(p, { life: 3, ok: 0, goal: [], run: 0, x: 0, y: 0, hist: [], bot: 0 }); }
  get duo() { return this.n > 1; }
  get penendang() { return this.duo ? 1 - this.kiper : -1; }
  static time(k) { return Math.max(.9, 1.95 * Math.pow(.955, k)); }
  input(i, kind, d) {
    if (this.phase !== 'play' || !this.duo || i !== this.penendang || this.st !== 'siap' || this.t - this.stT < .7) return; if (kind !== 'kick' && kind !== 'swing') return;
    const a = { power: d.power, dir: d.dir || 0, loft: kind === 'kick' ? d.loft : Math.max(0, d.loft || 0), seq: d.seq, kind }; if (!this.aim) { this.aim = a; this.aimT = this.t; this.cb('ancang'); } else if (kind === 'kick' && this.aim.kind !== 'kick') this.aim = a; else if (this.aim.seq === a.seq && kind === 'swing') this.aim = a;
  }
  shoot(x, y, T, bend = 0) { this.shot = { x, y, T, bend, t: this.t, u: 0, arc: .25 + T * .5, x0: 0 }; this.st = 'terbang'; this.stT = this.t; this.k++; for (const p of this.players) p.hist = []; this.cb('kick', { T, k: this.k }); }
  path(s, u) { return { x: lerp(s.x0, s.x, u) + s.bend * Math.sin(u * Math.PI), y: lerp(.17, s.y, u) + s.arc * 4 * u * (1 - u) * .5, z: lerp(GAWANG.from, GAWANG.z, u) }; }
  // Bagian badan yang kena bola di titik (x, y): 'tangan', 'badan', 'kaki', atau null
  touch(r, kx, ky, x, y) {
    const B = rigPoints(r, kx, ky); for (const a of B.arms) if (Math.hypot(x - a[2][0], y - a[2][1]) < .56 || segDist(x, y, a[1], a[2]) < .36 || segDist(x, y, a[0], a[1]) < .33) return 'tangan';
    if (segDist(x, y, B.belly, B.chest) < .62 || Math.hypot(x - B.head[0], y - B.head[1]) < .52) return 'badan'; for (const l of B.feet) if (segDist(x, y, l[0], l[1]) < .34) return 'kaki'; return null;
  }
  idle() { this.stT += .016; if (this.shot) this.shot.t += .016; }
  play(dt) {
    const t = this.t, P = this.players, K = P[this.kiper], q = 1 - Math.exp(-dt * 16);
    if (K.ai) { const s = this.shot, seen = this.st === 'terbang' && s && s.u > .3; if (seen && !K.pick) { K.pick = { x: s.x + this.r(-.35, .35), y: s.y + this.r(-.3, .3), bad: this.rnd() < .22 }; if (K.pick.bad) K.pick.x *= -.6; } if (!seen) K.pick = null; const a = K.pick; const tx = a ? clamp(a.x, -1.7, 1.7) * .75 : Math.sin(t * 1.7) * .25, ty = a ? a.y : 1.4; K.x += (tx - K.x) * (1 - Math.exp(-dt * 6)); const ang = (e) => { const dx = (a ? a.x : e * 1) - K.x - e * .44, dy = ty - 1.57, l = Math.hypot(dx, dy) || 1; return a && Math.sign(a.x - K.x) === e ? [dx / l, dy / l, 0] : [e * .8, -.45, 0]; }; const w = [-1, 1].map((e) => ang(e)); K.arm = K.arm || w; K.arm = K.arm.map((v, i) => rigUnit(v.map((c, j) => c + (w[i][j] - c) * (1 - Math.exp(-dt * 8))))); K.rig = { arms: K.arm.map((v) => ({ u: v, f: v })), yaw: 0, lean: clamp(K.x - tx, -.3, .3) * -.4, legs: [.12, .12] }; }
    else if (K.rig) { const g = this.duo ? 1.7 : 1.25; K.x += (clamp((K.mv ? K.mv.x : 0) * g, -1.9, 1.9) - K.x) * q; K.y += (Math.max(0, K.mv ? K.mv.y - .06 : 0) * .75 - K.y) * q; }
    K.hist.push([t, K.rig, K.x, K.y]); while (K.hist.length && t - K.hist[0][0] > .16) K.hist.shift();
    if (this.st === 'siap') {
      this.ball = { x: 0, y: .17, z: GAWANG.from }; const e = t - this.stT;
      if (!this.duo) { if (e > (this.k ? 1.15 : 1.5)) { const k = this.k, w = Math.min(2.45, 1.35 + k * .11), x = this.r(.7, w) * (this.rnd() < .5 ? -1 : 1), low = this.rnd() < .3; this.shoot(x, low ? this.r(.25, .7) : this.r(.9, Math.min(2.4, 1.7 + k * .06)), KiperGame.time(k), k > 5 && this.rnd() < .45 ? this.r(.5, .9) * -Math.sign(x || 1) : 0); } }
      else if (P[this.penendang].ai) { if (e > 1.6) this.shoot(this.r(-2.4, 2.4), this.r(.3, 2.2), this.r(1.1, 1.5)); }
      else if (this.aim) { if (t - this.aimT > .3) { const a = this.aim, w = a.power; this.aim = null; this.shoot(a.dir * (2.15 + .95 * w), .28 + clamp(a.loft, 0, 1) * 2.55, 1.6 - .62 * w); } }
      else if (e > 9) { this.cb('lambat', { i: this.penendang }); this.shoot(this.r(-.8, .8), .4, 1.7); }
    } else if (this.st === 'terbang') {
      const s = this.shot; s.u = (t - s.t) / s.T; this.ball = this.path(s, Math.min(1, s.u)); if (s.u < 1) return;
      const wide = Math.abs(s.x) > GAWANG.w - .1 || s.y > GAWANG.h - .1; let hit = null; if (!wide) for (const [, r, x, y] of K.hist) { const h = r && this.touch(r, x, y, s.x, s.y); if (h === 'tangan' || (h && !hit)) hit = h; if (hit === 'tangan') break; }
      this.res = wide ? 'luar' : hit ? 'tepis' : 'gol'; this.st = 'usai'; this.stT = t; this.bv = hit ? { x: s.x * .9 + this.r(-1.5, 1.5), y: this.r(2, 4), z: -this.r(4, 7) } : { x: (s.x - s.x0) / s.T * .25, y: wide ? 1 : -.6, z: wide ? 9 : 5.5 };
      if (this.duo) { P[this.penendang].goal.push(this.res === 'gol' ? 1 : 0); if (this.res === 'gol') P[this.penendang].ok++; } else if (hit) { K.ok++; K.run++; } else { K.life--; K.run = 0; } if (this.res === 'gol') K.hitT = t; else K.passT = t;
      this.cb('hasil', { i: this.kiper, res: this.res, hit, x: s.x, y: s.y, run: K.run });
    } else {
      const b = this.ball, v = this.bv; b.x += v.x * dt; b.y += v.y * dt; b.z += v.z * dt; v.y -= 9 * dt; if (b.y < .17) { b.y = .17; v.y = Math.abs(v.y) * .5; v.x *= .8; v.z *= .8; } if (this.res === 'gol' && b.z > GAWANG.z + 1.05) { b.z = GAWANG.z + 1.05; v.z = 0; v.x *= .3; }
      if (t - this.stT > 1.5) {
        this.shot = null; if (this.demo) { if (this.k > 6) this.k = 0; for (const p of P) { p.life = 3; p.goal = []; } } else if (!this.duo) { if (K.life <= 0) return this.end(0); }
        else if (this.k >= GAWANG.shots * 2) return this.end(P[0].ok === P[1].ok ? -1 : P[0].ok > P[1].ok ? 0 : 1); else if (this.k === GAWANG.shots && this.kiper === 0) { this.kiper = 1; this.cb('tukar'); this.stT = t + 2.2; this.st = 'siap'; return; }
        this.st = 'siap'; this.stT = t;
      }
    }
  }
}

class KiperStage extends Panggung {
  paint(p, x, k, ky, X, Y) {
    x.fillStyle = p.court; x.fillRect(X(-7), Y(-17.5), 14 * k, 35 * ky); x.fillStyle = 'rgba(255,255,255,.06)'; for (let i = 0; i < 9; i += 2) x.fillRect(X(-7), Y(-17.5 + i * 3.9), 14 * k, 3.9 * ky); x.strokeStyle = '#fff'; x.lineWidth = .14 * k; const Z = GAWANG.z, R = (w, z) => x.strokeRect(X(-w), Y(Z - z), 2 * w * k, z * ky);
    R(6.6, 9.4); R(4.2, 3.4); x.beginPath(); x.moveTo(X(-7), Y(Z)); x.lineTo(X(7), Y(Z)); x.stroke(); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(X(0), Y(GAWANG.from), .2 * k, .2 * ky, 0, 0, 7); x.fill();
  }
  build(G) {
    const W = this.W, { w, h, z } = GAWANG, post = (a, b, r = .075) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), o = W.mesh(new THREE.CylinderGeometry(r, r, d.length() + r, 14), '#ffffff', 0, 0, 0, G); o.position.copy(A).add(B).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); };
    W.kind = 'plastik'; W.kid = 'gawang'; post([-w, 0, z], [-w, h, z]); post([w, 0, z], [w, h, z]); post([-w, h, z], [w, h, z]); for (const s of [-1, 1]) { post([s * w, h, z], [s * w, h - .5, z + 1.15], .035); post([s * w, h - .5, z + 1.15], [s * w, 0, z + 1.4], .035); } post([-w, 0, z + 1.4], [w, 0, z + 1.4], .035); post([-w, h - .5, z + 1.15], [w, h - .5, z + 1.15], .035); W.kid = '';
    const n = document.createElement('canvas'); n.width = n.height = 64; const x = n.getContext('2d'); x.strokeStyle = '#fff'; x.lineWidth = 5; x.strokeRect(0, 0, 64, 64); const mat = (u, v) => { const t = new THREE.CanvasTexture(n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(u, v); return new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: .3, side: THREE.DoubleSide, depthWrite: false }); };
    const quad = (p, m) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p.flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); const o = new THREE.Mesh(g, m); o.renderOrder = 3; G.add(o); };
    quad([[-w, 0, z + 1.4], [w, 0, z + 1.4], [w, h - .5, z + 1.15], [-w, h - .5, z + 1.15]], mat(24, 9)); quad([[-w, h - .5, z + 1.15], [w, h - .5, z + 1.15], [w, h, z], [-w, h, z]], mat(24, 5)); for (const s of [-1, 1]) quad([[s * w, 0, z], [s * w, 0, z + 1.4], [s * w, h - .5, z + 1.15], [s * w, h, z]], mat(6, 11));
    // bola: segi lima hitam di atas bola putih
    this.ball = new THREE.Group(); G.add(this.ball); W.kid = 'bolakaki'; W.kind = 'sepatu'; W.mesh(new THREE.SphereGeometry(.17, 24, 18), '#ffffff', 0, 0, 0, this.ball); const f = (1 + Math.sqrt(5)) / 2; for (const a of [-1, 1]) for (const b of [-f, f]) for (const v of [[0, a, b], [a, b, 0], [b, 0, a]]) { const d = new THREE.Vector3(...v).normalize(), o = W.mesh(new THREE.CircleGeometry(.062, 5), '#20252b', 0, 0, 0, this.ball, false); o.position.copy(d).multiplyScalar(.1712); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d); } W.kid = W.kind = '';
    const ring = (a, b, c) => { const o = new THREE.Mesh(new THREE.RingGeometry(a, b, 40), new THREE.MeshBasicMaterial({ color: c, transparent: true, depthTest: false, depthWrite: false })); o.renderOrder = 5; G.add(o); return o; }; this.r0 = ring(.24, .3, '#ffffff'); this.r1 = ring(.93, 1, '#ffd23f');
  }
  gloves(P, on) { if (!P.glove) { this.W.kind = 'karet'; this.W.kid = 'sarung'; P.glove = P.arms.map((a) => this.W.mesh(new THREE.SphereGeometry(.135, 16, 12).scale(1.15, .8, 1.1), '#ffd23f', a.e * .37, 0, 0, a.f)); this.W.kind = this.W.kid = ''; } P.glove.forEach((o) => { o.visible = on; }); }
  draw(g, dt, o) {
    const W = this.W, t = (W.t = g.t), T = performance.now() / 1000, K = g.players[g.kiper], k = W.players[g.kiper], s = W.players[1 - g.kiper], b = g.ball, sh = g.shot, e = t - g.stT; if (!k || !s) return; k.g.visible = s.g.visible = true; this.gloves(k, true); this.gloves(s, false);
    // kiper: dari belakang, mengikuti badan pemain
    const sad = g.st === 'usai' && g.res === 'gol', glad = g.st === 'usai' && g.res !== 'gol' && e > .35; this.limbs(k, 0, sad && !K.rig ? null : K.rig, dt, t, { rest: [[-.8, -.5, -.2], [.8, -.5, -.2]], nod: sad ? .4 : 0 }); k.g.position.set(K.x, K.y + (glad && K.ai ? Math.abs(Math.sin(t * 9)) * .15 : 0), GAWANG.z + .1); k.g.rotation.set(0, 0, 0);
    // penendang: menghadap kamera, mundur lalu lari ke bola
    const q = g.duo ? g.players[g.penendang] : null, run = g.st === 'siap' ? (g.duo && !q.ai ? (g.aim ? clamp((t - g.aimT) / .3, 0, 1) : 0) : clamp((e - (g.duo ? 1.05 : g.k ? .6 : .95)) / .55, 0, 1)) : 1, kick = g.st === 'terbang' ? clamp(1 - (t - sh.t) / .35, 0, 1) : 0, gait = run > 0 && run < 1 ? Math.sin(run * 9) * .8 : 0, win = g.st === 'usai' && g.res === 'gol';
    this.limbs(s, 1, q && q.rig && !run ? rigMirror(q.rig) : null, dt, t, { step: [gait - kick * .2, -gait + (g.st === 'siap' && run > .85 ? .7 : 0) - kick * 1.35], bow: kick * .15, rest: win ? [[-.6, 1, 0], [.6, 1, 0]] : [[-.5, -.85, gait * .5], [.5, -.85, -gait * .5]], legs: run ? [.07, .07] : undefined }); s.g.position.set(lerp(-.5, -.16, run), win ? Math.abs(Math.sin(t * 8)) * .4 : 0, lerp(GAWANG.from - 2.6, GAWANG.from - .42, run)); s.g.rotation.set(0, Math.PI, 0);
    this.ball.position.set(b.x, b.y, b.z); if (g.st !== 'siap') { this.ball.rotation.x += dt * 11; this.ball.rotation.y += dt * 4; }
    const fly = g.st === 'terbang' && sh; this.r0.visible = this.r1.visible = !!fly; if (fly) { for (const r of [this.r0, this.r1]) { r.position.set(sh.x, sh.y, GAWANG.z + .02); r.scale.setScalar(1); } this.r1.scale.setScalar(clamp(.3 + (1 - sh.u) * 1.1, .3, 1.4)); }
    this.shoot(dt, { attract: o.attract, party: g.st === 'usai', need: 3.35, dist: 7.6, pos: [(o.attract ? Math.sin(T * .2) * 1.2 + 1 : 0) + K.x * .15, 4.7, GAWANG.z + 7.2], at: [0, 1.05, GAWANG.z - 2.5] });
  }
}

MINI.kiper = {
  nama: 'Kiper Penalti', kaki: true, ikon: '<path d="M4 42V10h40v32" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 12v28M20 12v28M28 12v28M36 12v28M6 18h36M6 26h36M6 34h36" stroke="#ffffff55" stroke-width="1.5"/><circle cx="29" cy="25" r="9" fill="#fff"/><path d="M29 20l5 3.6-1.9 5.9h-6.2L24 23.600z" fill="#20252b"/>',
  ket: 'Bola ditendang ke gawangmu. Geser badan dan ulurkan tangan ke lingkaran kuning untuk menepis. Sendirian: bola makin cepat dan nyawamu 3. Berdua: bergantian jadi kiper dan penendang, masing-masing 5 tendangan.', aba: (ui, g) => (g.duo ? 'Pemain 1 kiper, Pemain 2 penendang' : 'Tepis bolanya dengan badanmu'),
  rekor: (v) => v + ' tepisan', Game: KiperGame, Stage: KiperStage, stage: () => 'pagi', panel: (i, g) => (g.duo ? '<div class="titik"></div><span></span>' : hati(3) + '<span>Tepisan</span>'),
  board(e, p, g) { e.querySelector('strong').textContent = p.ok; if (g.duo) { e.querySelector('.titik').innerHTML = Array.from({ length: GAWANG.shots }, (_, k) => `<i class="${p.goal[k] === undefined ? '' : p.goal[k] ? 'gol' : 'gagal'}"></i>`).join(''); e.querySelector('span').textContent = g.kiper === p.i ? 'Kiper' : 'Penendang'; } else e.querySelector('.nyawa').outerHTML = hati(p.life); },
  on(k, d, ui, g) {
    if (k === 'go' && g.duo) ui.laju('Pemain 2: tendang, atau ayunkan tangan ke arah gawang'); if (k === 'kick') { Sound.kick(); ui.laju(g.duo ? '' : `Tendangan ${d.k} · kecepatan ${koma(KiperGame.time(0) / d.T)}×`); if (!g.duo && (d.k === 10 || d.k === 20)) ui.world.stage(d.k === 10 ? 'senja' : 'malam'); }
    if (k === 'lambat') ui.tell(d.i, 'Terlalu lama!'); if (k === 'tukar') { ui.big('Tukar!', 'Pemain 2 kiper, Pemain 1 penendang'); ui.laju('Pemain 1: tendang, atau ayunkan tangan ke arah gawang'); ui.world.stage('senja'); ui.board(); }
    if (k !== 'hasil') return; const n = d.i; if (d.res === 'tepis') { ui.tell(n, { tangan: d.run > 3 ? `Hebat! ${d.run} beruntun` : 'Ditepis!', badan: 'Kena badan!', kaki: 'Ditepis kaki!' }[d.hit], true); Sound.pass(d.run || 2); Sound.bounce(); ui.world.burst(d.x, d.y, GAWANG.z, 9, 4); } else if (d.res === 'luar') ui.big('Melenceng!'); else { ui.big('GOL!'); Sound.cheer(true); Sound.net(); ui.world.shake = .6; } if (g.duo && g.k < GAWANG.shots * 2 && g.k !== GAWANG.shots) ui.laju(`${ui.who(g.penendang)}: tendangan ke-${g.k % GAWANG.shots + 1}`); ui.board();
  },
  hasil(g, d, ui) { const P = g.players; return g.duo ? { teks: `Gol: ${ui.who(0)} ${P[0].ok}, ${ui.who(1)} ${P[1].ok}` } : { judul: `${P[0].ok} tepisan!`, teks: `Kecepatan terakhir ${koma(KiperGame.time(0) / KiperGame.time(g.k - 1))}×`, nilai: P[0].ok }; },
};
