// Kartu permainan di lobi, dan tampilan mode Tiru Pose. Permainan lain mendaftar di berkasnya sendiri.
// Isi satu permainan: nama, ikon, ket (kalimat di lobi), hp (bisa dimainkan dengan HP), lawan (melawan komputer kalau sendirian),
// Game (aturan), Stage (gambar), panel, frame, on(kabar), hasil. ui datang dari app.js.
const HATI = '<path d="M12 21C4 15 1 11 1 7a6 6 0 0 1 11-3 6 6 0 0 1 11 3c0 4-3 8-11 14z"/>';
const hati = (n, max = 3) => `<div class="nyawa" role="img" aria-label="${n} nyawa">${Array.from({ length: max }, (_, k) => `<svg viewBox="0 0 24 22"${k < n ? '' : ' class="habis"'}>${HATI}</svg>`).join('')}</div>`;
const koma = (v, d = 1) => v.toFixed(d).replace('.', ',');

MINI.tenis = { nama: 'Tenis', hp: true, raket: true, lawan: true, ikon: '<g transform="rotate(38 24 24)"><ellipse cx="24" cy="17" rx="11" ry="13" fill="#ffffff30" stroke="#ffd23f" stroke-width="4"/><path d="M24 30v15" stroke="#ffd23f" stroke-width="5" stroke-linecap="round"/></g><circle cx="39" cy="35" r="6" fill="#e4ff3a"/>' };

MINI.pose = {
  nama: 'Tiru Pose', ikon: '<rect x="4" y="8" width="40" height="36" rx="4" fill="#e2402f"/><path d="M24 14a5 5 0 0 1 4 8l10-5 2 5-11 6v14h-4v-8h-2v8h-4V28L8 22l2-5 10 5a5 5 0 0 1 4-8z" fill="#0a3b43"/><rect x="2" y="5" width="44" height="7" rx="2" fill="#ffd23f"/>',
  ket: 'Tembok berlubang datang ke arahmu. Tiru bentuk lubangnya dengan badanmu sebelum tembok sampai. Makin lama makin cepat, dan kamu punya 3 nyawa. Kalau kakimu juga masuk gambar, bentuk kaki ikut dinilai: rapat, melebar, atau satu kaki diangkat.',
  aba: 'Tiru bentuk lubangnya', rekor: (v) => v + ' tembok', Game: PoseGame, Stage: PoseStage, stage: () => 'pagi', inp: (q) => q && q.rig,
  panel: () => hati(3) + '<div class="contoh"></div><span></span>',
  board(e, p) { e.querySelector('strong').textContent = p.ok; e.querySelector('.nyawa').outerHTML = hati(p.life); },
  // Contoh pose: bagian badan yang sudah pas menyala hijau
  frame(e, p, g) { const w = g.wall, f = p.fit, on = (k) => !!w && !!f && !!p.rig && (k[0] === 'a' ? f.arms[+k[1]] : k[0] === 'l' ? f.legs[+k[1]] : f.lean) <= 1; for (const l of e.querySelectorAll('.contoh line')) l.classList.toggle('pas', on(l.classList[0])); e.classList.toggle('siap', !!w && !!f && f.err <= 1); },
  peraga(k, d, ui, g) { if (k === 'wall' && d.ok) ui.world.burst(ui.world.act.laneX(d.i, g.n), 1.6, WALL_AT, 6, 3); },
  on(k, d, ui, g) {
    if (k === 'new') { if (d.id === 10 || d.id === 20) ui.world.stage(d.id === 10 ? 'senja' : 'malam'); g.players.forEach((_, i) => { const e = ui.el(i); e.querySelector('.contoh').innerHTML = poseIcon(d.pose); e.querySelector('span').textContent = d.pose.n; }); ui.laju(`Tembok ${d.id} · kecepatan ${koma(PoseGame.time(0) / d.T)}×`); Sound.whoosh(.2); }
    if (k === 'tick') Sound.tick(d);
    if (k !== 'wall') return; const x = ui.world.act.laneX(d.i, g.n);
    if (d.ok) { ui.tell(d.i, d.err < .45 ? 'Sempurna!' : d.err < .75 ? 'Lolos!' : 'Nyaris!', true); Sound.pass(d.p.run); ui.world.burst(x, 1.6, WALL_AT, d.err < .45 ? 12 : 6, 4); } else { ui.tell(d.i, 'Nabrak! ' + d.tip); ui.duar(x, 1.4, WALL_AT); } ui.board();
  },
  hasil(g, d, ui) { const P = g.players, s = `kecepatan terakhir ${koma(PoseGame.time(0) / PoseGame.time(g.k - 1))}×`; return g.n === 1 ? { judul: `${P[0].ok} tembok!`, teks: s[0].toUpperCase() + s.slice(1), nilai: P[0].ok } : { teks: `Tembok yang lolos: ${P[0].ok} lawan ${P[1].ok} · ${s}`, nilai: Math.max(P[0].ok, P[1].ok) }; },
};
