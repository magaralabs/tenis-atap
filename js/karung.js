// Balap Karung: lompat di tempat untuk maju. Terlalu terburu-buru membuat goyah, lalu jatuh.
const KARUNG = { len: 29, from: 14, air: .4, fall: 1.6 };
class KarungGame extends Ajang {
  make() { this.first = 0; for (const p of this.players) Object.assign(p, { d: 0, a: 0, b: 0, hopT: -9, pw: .5, y: 0, goyah: 0, fallT: -9, hops: 0, done: 0, next: this.r(.15, .5) }); }
  input(i, kind, d) { const p = this.players[i]; if (!p || p.ai || this.phase !== 'play') return; if (kind === 'hop') this.hop(p, d.power); else if ((kind === 'key' && (d === 'Space' || d === 'ArrowUp')) || (kind === 'pointer' && d.down)) this.hop(p, .5); }
  hop(p, pw) {
    const t = this.t, gap = t - p.hopT; if (p.done || t - p.fallT < KARUNG.fall || gap < .22) return;
    if (gap < .43) p.goyah += (.43 - gap) * 3.2 + .02; if (p.goyah >= 1) { p.goyah = .2; p.fallT = t; p.a = p.b = p.d; this.cb('fall', { i: p.i }); return; }
    p.a = p.d; p.b = Math.max(p.b, p.d) + .62 + .42 * pw; p.hopT = t; p.pw = pw; p.hops++; this.cb('hop', { i: p.i, pw });
  }
  // Selang lompat komputer: makin galak makin cepat, dan makin jarang jatuh
  ai(p) { const f = p.ai, g = f.speed > 3 ? 2 : f.speed > 2 ? 1 : 0; if (this.t0 + p.next > this.t && this.t0) return; this.hop(p, [.35, .48, .6][g] + this.r(-.1, .1)); p.next = this.t - (this.t0 || 0) + [.66, .55, .47][g] + this.r(-.05, .07); if (this.rnd() < [.028, .016, .007][g]) p.goyah += .95; }
  play(dt) {
    const t = this.t; if (this.demo && !this.t0) this.t0 = .01; if (this.demo && this.first && t - this.first > 2.5) { this.t0 = t; this.make(); return; }
    for (const p of this.players) {
      if (p.ai && this.phase === 'play') this.ai(p); p.goyah = Math.max(0, p.goyah - dt * .24); const u = clamp((t - p.hopT) / KARUNG.air, 0, 1); p.d = lerp(p.a, p.b, u * (2 - u)); p.y = Math.sin(u * Math.PI) * (.26 + .34 * p.pw); if (u >= 1 && p.air) this.cb('land', { i: p.i }); p.air = u < 1;
      if (!p.done && p.d >= KARUNG.len) { p.done = t - (this.t0 || 0); p.place = this.first ? 2 : 1; if (!this.first) this.first = t; this.cb('finish', { i: p.i, p }); }
    }
    // Yang tertinggal masih boleh menyelesaikan lombanya, asal tidak terlalu lama
    if (this.first && !this.demo && this.phase === 'play') { const left = this.players.filter((p) => !p.done), w = this.players.findIndex((p) => p.place === 1); if (t - this.first > (left.length ? (left.some((p) => !p.ai) ? 9 : 2) : 1.6)) this.end(w); }
  }
}

class KarungStage extends Panggung {
  paint(p, x, k, ky, X, Y) {
    this.strip(p, x, k, ky, X, Y, 4.5); x.fillStyle = '#fff'; x.fillRect(X(-.07), Y(-15), .14 * k, 29 * ky); for (let z = 11; z > -14; z -= 3) for (const s of [-1, 1]) { x.globalAlpha = .18; x.beginPath(); for (const [q, d] of [[-.9, 0], [0, -.7], [.9, 0], [.9, -.5], [0, -1.2], [-.9, -.5]]) x.lineTo(X(s * LANE + q), Y(z + d)); x.fill(); x.globalAlpha = 1; }
    x.fillStyle = '#ffd23f'; x.fillRect(X(-4.5), Y(KARUNG.from - .75), 9 * k, .22 * ky); for (let i = 0; i < 18; i++) for (let j = 0; j < 2; j++) { x.fillStyle = (i + j) % 2 ? '#20252b' : '#fff'; x.fillRect(X(-4.5 + i * .5), Y(KARUNG.from - KARUNG.len - .3 + j * .5), .5 * k + 1, .5 * ky + 1); }
    x.font = `${1.1 * k}px "Lilita One", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(255,244,214,.92)'; for (const s of [-1, 1]) x.fillText('MULAI', X(s * LANE), Y(KARUNG.from + 1.6));
  }
  build(G) {
    const W = this.W, zf = KARUNG.from - KARUNG.len, bar = document.createElement('canvas'); bar.width = 1024; bar.height = 128; const x = bar.getContext('2d'); x.fillStyle = '#e2402f'; x.fillRect(0, 0, 1024, 128); x.fillStyle = '#fff3d3'; x.fillRect(0, 100, 1024, 28); x.font = '92px "Lilita One", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('FINIS', 512, 54);
    const tx = new THREE.CanvasTexture(bar); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 8; const bm = new THREE.MeshStandardMaterial({ map: tx, roughness: .8, side: THREE.DoubleSide }); const b = W.mesh(new THREE.BoxGeometry(9.4, 1.05, .08), bm, 0, 3.9, zf - .3, G);
    W.kind = 'kayu'; for (const s of [-1, 1]) W.mesh(new THREE.CylinderGeometry(.1, .12, 4.5, 10), '#b98a4e', s * 4.75, 2.25, zf - .3, G);
    // umbul-umbul di kedua sisi lintasan
    W.kind = 'kain'; const col = ['#e2402f', '#fff3d3', '#ffd23f', '#2fa8a0'], tri = new THREE.ConeGeometry(.24, .5, 3, 1).rotateX(Math.PI).scale(1, 1, .12), geo = col.map(() => []); W.kid = 'umbul'; const M = col.map((c) => W.m(c)); W.kid = '';
    for (const s of [-1, 1]) for (let i = 0; i < 28; i++) { const o = new THREE.Mesh(tri, M[i % 4]), u = (i % 7) / 7; o.position.set(s * 5.3, 2.35 - Math.sin(u * Math.PI) * .45, 13 - i); o.rotation.y = Math.PI / 2; G.add(o); }
    W.kind = 'kayu'; for (const s of [-1, 1]) for (let i = 0; i < 5; i++) W.mesh(new THREE.CylinderGeometry(.05, .06, 2.7, 8), '#b98a4e', s * 5.3, 1.35, 13.4 - i * 7, G); W.kind = '';
  }
  // Karung goni dari kaki sampai pinggang
  sack(P) {
    if (P.sack) return P.sack; if (!this.goni) {
      const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#c7a263'; x.fillRect(0, 0, 512, 256); x.globalAlpha = .16; x.fillStyle = '#5d3f17'; for (let i = 0; i < 512; i += 6) x.fillRect(i, 0, 2, 256); for (let i = 0; i < 256; i += 6) x.fillRect(0, i, 512, 2); x.globalAlpha = .85; x.fillStyle = '#a3271d'; x.textAlign = 'center'; for (const a of [128, 384]) { x.font = '50px "Lilita One", sans-serif'; x.fillText('BERAS', a, 128); x.font = '24px "Lilita One", sans-serif'; x.fillText('CAP ATAP 25 KG', a, 160); }
      const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; this.goni = new THREE.MeshStandardMaterial({ map: t, roughness: .95, side: THREE.DoubleSide }); if (this.W.look.real) this.W.look.prep(this.goni);
      this.goniG = new THREE.LatheGeometry([[.05, 0], [.3, .01], [.37, .1], [.4, .3], [.385, .55], [.4, .75], [.45, .86], [.475, .93]].map((q) => new THREE.Vector2(...q)), 28, Math.PI / 2);
    }
    const s = (P.sack = new THREE.Mesh(this.goniG, this.goni)); s.castShadow = s.receiveShadow = true; P.g.add(s); return s;
  }
  draw(g, dt, o) {
    const W = this.W, t = (W.t = g.t); g.players.forEach((p, i) => {
      const P = W.players[i]; if (!P) return; const s = this.sack(P), f = t - p.fallT, fall = f < KARUNG.fall ? clamp(f / .28, 0, 1) - clamp((f - 1.1) / .45, 0, 1) : 0, land = clamp(1 - (t - p.hopT - KARUNG.air) / .16, 0, 1) * (t - p.hopT > KARUNG.air ? 1 : 0), z = KARUNG.from - p.d, win = p.done && p.place === 1, cheer = p.done ? Math.abs(Math.sin(t * 8)) * (win ? .35 : .08) : 0;
      P.g.visible = true; this.limbs(P, i, null, dt, t, { lean: p.rig ? (p.rig.lean || 0) * .6 : 0, yaw: 0, sit: land * .1, bow: -.1 - p.y * .25, turn: Math.sin(t * .8 + i) * .1, rest: win ? [[-.5, 1, -.1], [.5, 1, -.1]] : fall > .3 ? [[-1, .5, -.4], [1, .5, -.4]] : [{ u: [-.62, -.75, -.1], f: [.35, -.55, -.75] }, { u: [.62, -.75, -.1], f: [-.35, -.55, -.75] }] });
      P.g.position.set(this.laneX(i, 2), p.y + cheer, Math.max(-16.3, z)); P.g.rotation.set(-1.42 * fall, 0, Math.sin(t * 13) * .16 * p.goyah * (1 - fall)); s.scale.set(1 + land * .08, 1 - land * .12, 1 + land * .08);
    });
    const Z = g.players.map((p) => KARUNG.from - p.d), solo = g.foe && !g.demo, zf = Math.max(-11.5, solo ? Z[0] : Math.max(...Z)), T = performance.now() / 1000; if (this.zc === undefined || Math.abs(this.zc - zf) > 9) this.zc = zf; this.zc += (zf - this.zc) * (1 - Math.exp(-dt * 5));
    this.shoot(dt, { attract: o.attract, party: g.first, need: 3.5, dist: 7.2, pos: [o.attract ? 3 + Math.sin(T * .2) : 0, 4.3, this.zc + (o.attract ? 7.6 : 7.4)], at: [0, 1.35, this.zc - 2.5] });
  }
  clear() { this.zc = undefined; }
}

MINI.karung = {
  nama: 'Balap Karung', hp: true, lawan: true, lompat: true, kecil: true, ikon: '<path d="M14 20h20l3 18q-3 7-13 7t-13-7z" fill="#c7a263"/><path d="M12 19h24v5H12z" fill="#a3814a"/><circle cx="24" cy="11" r="8" fill="#ee7d22"/><path d="M4 40l5-3M3 33h5M44 40l-5-3M45 33h-5" stroke="#ffd23f" stroke-width="3" stroke-linecap="round"/>',
  ket: 'Lompat di tempat untuk maju sampai garis finis. Lompat dengan irama yang tetap: kalau terlalu buru-buru, karaktermu goyah lalu jatuh.', aba: (ui) => (ui.side(0) && !ui.side(0).startsWith('cam:') ? 'Pegang HP erat, lalu lompat' : 'Lompat di tempat untuk maju'), mundur: 'Mundur sampai badan atas terlihat dan masih ada ruang kosong di atas kepala.',
  tombol: 'Tanpa HP: tekan <kbd>Spasi</kbd> untuk melompat, dengan irama yang tetap.', hpMode: 'Pegang HP erat di dada, lalu lompat', hpAksi: 'Lompat!', usap: 'melompat', rekor: (v) => koma(v) + ' detik', Game: KarungGame, Stage: KarungStage, stage: (f) => (f ? f.stage : 'pagi'),
  panel: () => '<div class="bar maju"><i></i></div><small>Goyah</small><div class="bar goyah"><i></i></div><span></span>', board(e, p) { e.querySelector('strong').textContent = p.done ? p.place : ''; },
  frame(e, p) { e.querySelector('.maju i').style.width = clamp(p.d / KARUNG.len, 0, 1) * 100 + '%'; const g = e.querySelector('.goyah i'); g.style.width = p.goyah * 100 + '%'; g.style.background = p.goyah > .6 ? '#e2402f' : '#ffd23f'; const s = Math.max(0, Math.ceil(KARUNG.len - p.d)) + ' m lagi', q = e.querySelector('span'); if (!p.done && q.textContent !== s) q.textContent = s; },
  peraga(k, d, ui, g) { if (k === 'land') ui.world.burst(ui.world.act.laneX(d.i, 2), .1, KARUNG.from - g.players[d.i].d, 3, 1.4); },
  on(k, d, ui, g) {
    const p = d && g.players[d.i], x = d && ui.world.act.laneX(d.i, 2); if (k === 'hop') Sound.boing(d.pw, p.ai ? .4 : 1); if (k === 'land') { ui.world.burst(x, .1, KARUNG.from - p.d, 3, 1.4); if (!p.ai) ui.buzz(d.i); }
    if (k === 'fall') { ui.tell(d.i, 'Jatuh! Jangan buru-buru'); ui.duar(x, .5, KARUNG.from - p.d); } if (k === 'finish') { ui.tell(d.i, `Finis! ${koma(p.done)} detik`, true); if (p.place === 1) { Sound.cheer(true); ui.world.burst(x, 2.4, KARUNG.from - p.d, 18, 6); } ui.el(d.i).querySelector('span').textContent = koma(p.done) + ' detik'; ui.board(); }
  },
  hasil(g, d, ui) { const s = (p) => `${ui.who(p.i)} ${p.done ? koma(p.done) + ' detik' : 'belum sampai'}`, me = g.players.filter((p) => !p.ai && p.done).map((p) => p.done); return { teks: g.players.map(s).join(' · '), nilai: me.length ? Math.round(Math.min(...me) * 10) / 10 : undefined }; },
};
