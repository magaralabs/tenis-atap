// Layar permainan: lobi, papan skor, penghubung HP <-> simulasi.
const SHARE_URL = ''; // hanya diisi untuk salinan di claude.ai; di hosting biasa kode QR memakai alamat halaman ini
const QR_LIB = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js', THREE_LIB = 'https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.min.js';

// TV: perambannya lemah menggambar 3D dan jarang punya kamera. SENTUH: HP atau tablet yang dipakai sebagai layar permainan
const TV = /Tizen|SMART-?TV|Web0S|webOS|NetCast|VIDAA|Android TV|GoogleTV|Google TV|BRAVIA|AFT[A-Z]|CrKey|HbbTV/i.test(navigator.userAgent), SENTUH = !TV && navigator.maxTouchPoints > 0 && matchMedia('(pointer:coarse)').matches;
// Layar tidak padam selama halaman terbuka. Kuncinya dilepas peramban saat halaman tersembunyi, jadi diminta lagi
let kunciLayar = false;
function jagaLayar() { if (!navigator.wakeLock) return; const w = () => { if (!document.hidden) navigator.wakeLock.request('screen').catch(() => {}); }; w(); if (!kunciLayar) { kunciLayar = true; document.addEventListener('visibilitychange', w); } }
// Layar penuh; di HP sekaligus dikunci mendatar supaya gambarnya selebar TV saat dicerminkan. false: peramban tidak bisa (iPhone)
async function layarPenuh() {
  const d = document, e = d.documentElement, f = e.requestFullscreen || e.webkitRequestFullscreen; if (!f) return false;
  try { if (!d.fullscreenElement && !d.webkitFullscreenElement) await f.call(e, { navigationUI: 'hide' }); } catch (x) { return false; }
  if (SENTUH && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); return true;
}
const terpasang = () => !!navigator.standalone || matchMedia('(display-mode: fullscreen)').matches && !document.fullscreenElement || matchMedia('(display-mode: standalone)').matches;

async function screenApp() {
  const $ = (q) => document.querySelector(q), root = $('#ly'); root.hidden = false; document.documentElement.classList.add('is-ly');
  const abc = 'ACDEFHJKLMNPQRTUVWXY3479', code = Array.from(crypto.getRandomValues(new Uint8Array(4)), (v) => abc[v % abc.length]).join('');
  // Pemain berdiri 2–3 meter dari layar: tampilannya dirancang untuk 1280x720, lalu dibesarkan sampai seukuran layar (TV, monitor besar)
  const besarkan = () => document.documentElement.style.setProperty('--z', Math.max(TV ? .7 : 1, Math.round(Math.min(innerWidth / 1280, innerHeight / 720) * 100) / 100)); besarkan(); addEventListener('resize', besarkan);
  const slots = [null, null], info = new Map(); // id -> {char, sw, cm, rtt}
  let foe = 0, len = 0, phase = 'lobby', paused = false, net = null, attract = true, keyChar = 0, bz = [0, -1, ''], msg = [0, -1, '', 0], pt = 0, ptAt = 0, keySeq = 0;
  $('#kode-besar').textContent = code;

  const base = NET.inClaude() ? SHARE_URL : location.href.split('#')[0], link = base + '#hp-' + code.toLowerCase(), tautKam = base + '#kam-' + code.toLowerCase();
  if (base) loadScript(QR_LIB).then(() => { for (const [sel, t] of [['.qr', link], ['#qr-kam', tautKam]]) { const q = qrcode(0, 'M'); q.addData(t); q.make(); for (const e of document.querySelectorAll(sel)) e.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); } }).catch(() => {});

  let sim = new Sim(event); const tenis = sim, first = location.hash.slice(1); let game = 'tenis', mg = null; // mg: aturan permainan yang sedang dipilih, null untuk tenis
  let world;
  try { await loadScript(THREE_LIB); } catch (e) { $('#muat span').textContent = 'Gagal memuat grafis. Cek internet lalu muat ulang.'; return; }
  try { await Promise.race([document.fonts.load('40px "Lilita One"'), new Promise((r) => setTimeout(r, 1500))]); } catch (e) {}
  try { world = new World($('#lapangan')); } catch (e) { $('#muat span').textContent = 'Peramban ini tidak mendukung WebGL.'; return; }
  $('#muat').hidden = true;

  const duel = () => !!(slots[0] && slots[1]);
  const isCam = (s) => !!slots[s] && slots[s].startsWith('cam:'), camIn = () => isCam(0) || isCam(1);
  const charOf = (s) => (slots[s] ? info.get(slots[s]).char : s === 0 ? keyChar : FOES[foe].char);
  const panjang = () => D().poin || LENGTHS;
  const nameOf = (s) => (duel() ? 'Pemain ' + (s + 1) : s === 0 ? 'Kamu' : FOES[foe].name);

  function demo() { attract = true; if (isMini()) return miniStart({ demo: true }); const a = { speed: 4, react: .15, T: 1.45, spread: .7, err: .05, serve: .5 }; const c = [charOf(0), charOf(1)]; world.stage(duel() ? 'senja' : FOES[foe].stage); world.setPlayers(...c); demo.k = c.join() + foe + duel(); sim.start([{ char: c[0], ai: a }, { char: c[1], ai: a }], panjang()[2]); }
  function begin() {
    if (phase === 'play') return; Sound.unlock(); if (isMini()) return miniBegin(); attract = false; phase = 'play'; paused = false; const d = duel(), c = [charOf(0), charOf(1)];
    if (c[0] === c[1] && !d) c[1] = (c[1] + 1) % 4;
    world.stage(d ? 'senja' : FOES[foe].stage); world.setPlayers(...c); world.snapCam(d); begin.duel = d; begin.c = c; camView();
    sim.start([{ human: true, char: c[0] }, d ? { human: true, char: c[1] } : { char: c[1], ai: FOES[foe] }], panjang()[len]);
    root.dataset.ph = 'play'; $('#hasil').hidden = true; $('#papan').innerHTML = [0, 1].map((i) => `<div id="skor${i}">${face(c[i])}<b>${nameOf(i)}</b><i></i><em></em><strong></strong></div>`).join(''); root.classList.toggle('dua', d); board(); push();
  }
  function lobby() { phase = 'lobby'; paused = false; root.dataset.ph = 'lobby'; $('#hasil').hidden = $('#jeda').hidden = true; $('#besar').className = ''; demo(); paint(); camView(); push(); }

  // --- kabar dari simulasi
  const big = (t, sub = '') => { const e = $('#besar'); e.querySelector('b').textContent = t; e.querySelector('span').textContent = sub; e.className = ''; void e.offsetWidth; e.className = 'muncul'; };
  function tell(side, text, good) { msg = [msg[0] + 1, side, text, good ? 1 : 0]; const e = $('#pesan' + side); e.textContent = text; e.className = ''; void e.offsetWidth; e.className = 'muncul' + (good ? ' bagus' : ''); }
  const arrow = (dir, up) => { const x = Math.abs(dir) < .22 ? 0 : Math.sign(dir), flat = Math.abs(dir) > .75 && Math.abs(up) < .3; return x === 0 ? '↑' : x < 0 ? (flat ? '←' : '↖') : flat ? '→' : '↗'; };
  function event(k, d) {
    if (k === 'hit') { world.burst(d.x, d.y, d.z, d.kmh > 95 ? 9 : 4, d.kmh > 95 ? 5 : 3); if (attract) return; Sound.hit(clamp(d.kmh / 130, .2, 1)); if (d.kmh > 105) world.shake = 1; bz = [bz[0] + 1, d.side, 'hit', Math.round(clamp(d.kmh / 130, .2, 1) * 100) / 100]; if (d.serve || d.spin === 'smash') { const e = $('#kmh'); e.textContent = Math.round(d.kmh) + ' km/jam'; e.className = ''; void e.offsetWidth; e.className = 'muncul'; } push(); }
    if (attract) { if (k === 'over') demo(); return; }
    if (k === 'bounce') Sound.bounce(); if (k === 'net') Sound.net(); if (k === 'swing') Sound.whoosh(.5);
    if (k === 'timing') { tell(d.side, d.kmh ? `${d.text} ${arrow(d.dir, d.up)} ${Math.round(d.kmh)} km/jam` : d.text, d.good); push(); }
    if (k === 'ready') { board(); big(d.second ? 'Servis kedua' : sim.pts[0] + sim.pts[1] ? sim.callText() : D().poin ? 'Sampai ' + panjang()[len] + ' poin' : 'Game ' + (sim.games[0] + sim.games[1] + 1), nameOf(d.side) + ' servis' + (D().servis ? (nameOf(d.side) === FOES[foe].name ? '' : D().servis) : isCam(d.side) ? ': ayun tangan ' + (hands[+slots[d.side][4]] ? 'kiri' : 'kanan') + ' ke atas untuk melempar, lalu pukul' : '')); push(); }
    if (k === 'toss' || k === 'retoss') push();
    if (k === 'fault') { big(d.why === 'net' ? 'Kena net!' : 'Keluar!', 'Servis ' + nameOf(d.side) + ' gagal, coba sekali lagi'); push(); }
    if (k === 'point') { const t = { ace: 'Ace!', net: 'Kena net!', out: d.wide ? 'Keluar! Melebar' : 'Keluar! Kepanjangan', win: 'Poin!', double: 'Servis gagal dua kali' }[d.why]; big(d.match ? 'Pertandingan selesai' : d.game ? 'Game!' : t, (nameOf(d.w) === 'Kamu' ? 'Poin untuk kamu' : 'Poin untuk ' + nameOf(d.w)) + (d.rally > 5 ? ` · reli ${d.rally} pukulan` : '')); Sound.cheer(d.game || d.rally > 8); bz = [bz[0] + 1, d.w, d.game ? 'win' : 'pt', 0]; board(); push(); }
    if (k === 'over') { phase = 'over'; root.dataset.ph = 'over'; const w = d.w, st = sim.stats[w]; $('#hasil-wajah').innerHTML = face(begin.c[w]); $('#hasil h2').textContent = nameOf(w) === 'Kamu' ? 'Kamu menang!' : nameOf(w) + ' menang!'; $('#hasil p').textContent = `${sim.finalText(w)} · reli terpanjang ${sim.best} pukulan · pukulan tercepat ${Math.round(st.top)} km/jam · ${st.ace} ace`; const nx = !begin.duel && w === 0 && foe < 2; $('#lagi').textContent = nx ? 'Lawan ' + FOES[foe + 1].name : 'Main lagi'; begin.next = nx; $('#hasil').hidden = false; $('#hasil-cam').hidden = !camIn(); begin.overAt = performance.now(); $('#besar').className = ''; bz = [bz[0] + 1, w, 'win', 0]; push(); }
  }
  function board() { const s = sim.scoreText(); [0, 1].forEach((i) => { const e = $('#skor' + i); if (!e) return; e.classList.toggle('servis', sim.server === i); e.querySelector('em').textContent = D().poin ? '' : sim.games[i]; e.querySelector('strong').textContent = s[i]; }); }

  // --- ke HP
  function acts() { if (isMini() && phase === 'play' && !paused) return ['', '']; if (paused) return ['Lanjutkan', 'Lanjutkan']; if (phase === 'lobby') return ['Mulai main', 'Mulai main']; if (phase === 'over') return [$('#lagi').textContent, $('#lagi').textContent]; return [0, 1].map((i) => (sim.phase === 'ready' && sim.server === i ? (D().poin ? 'Servis' : 'Lempar bola') : sim.phase === 'toss' && sim.server === i ? 'Pukul!' : '')); }
  function push() { if (net) net.set({ gk: game, ph: phase, sl: [...slots], ch: [charOf(0), charOf(1)], foe, len, duel: duel(), org: people, bd: !!D().benda, kid: kamId, henti: kamHenti, sc: phase === 'lobby' ? ['0', '0'] : sim.scoreText(), gm: phase === 'lobby' ? [0, 0] : [...sim.games], act: acts(), bz, msg }); }

  function onPeer(id, s) {
    if (s.kam) return kamPeer(id, s);
    let p = info.get(id); const nu = !p;
    if (nu) { p = { char: 0, sw: s.sw && s.sw[0], cm: s.cm && s.cm[0], rtt: .12 }; info.set(id, p); }
    if (!slots.includes(id)) { const i = slots.indexOf(null); if (i >= 0 && (phase !== 'play' || i === 0 || begin.duel)) { slots[i] = id; p.char = CHARS[s.c] ? s.c : i && charOf(0) === 0 ? 1 : 0; if (paused && D().hp && begin.need()) resume(); changed(); } }
    const side = slots.indexOf(id); if (side < 0) return;
    if (CHARS[s.c] && s.c !== p.char && phase !== 'play') { p.char = s.c; changed(); }
    if (s.pg === pt && p.pg !== pt) { p.pg = pt; p.rtt = lerp(p.rtt, Math.min(.5, (performance.now() - ptAt) / 1000), .3); }
    if (Array.isArray(s.sw) && s.sw.every(Number.isFinite) && s.sw.join() !== p.key && !(p.key === undefined && s.sw[0] === p.sw)) { const first = p.sw !== s.sw[0]; p.sw = s.sw[0]; p.key = s.sw.join(); if (phase === 'play' && !paused && !isMini()) sim.swing(side, { power: s.sw[1], loft: s.sw[2], dir: s.sw[3], seq: s.sw[0], lag: p.rtt / 2, lob: id.startsWith('cam:') ? 'Ayun tangan ' + (hands[+id[4]] ? 'kiri' : 'kanan') + ' ke atas untuk melempar bola' : '' }); else if (isMini() && phase === 'play') miniMove(id, 'swing', { power: s.sw[1], loft: s.sw[2], dir: s.sw[3], seq: s.sw[0], first, lag: p.rtt / 2 }); else if (first && phase === 'lobby') wiggle(side); }
    if (Array.isArray(s.jp) && s.jp[0] !== p.jp) { const old = p.jp; p.jp = s.jp[0]; if (old !== undefined || !nu) miniMove(id, 'hop', { power: clamp(+s.jp[1] || 0, 0, 1) }); }
    if (Array.isArray(s.q) && s.q !== p.q && s.q.length === 4 && s.q.every(Number.isFinite)) { p.q = s.q; p.qAt = performance.now(); }
    if (Array.isArray(s.cm) && s.cm[0] !== p.cm) { p.cm = s.cm[0]; command(s.cm[1], side); }
    if (Array.isArray(s.o) && phase === 'lobby') { const e = $(`#p${side} .rk`); if (e) e.style.transform = `rotate(${+s.o[0] || 0}deg) rotateX(${clamp(+s.o[1] || 0, -80, 80)}deg)`; }
  }
  function onLeave(id) { if (id === kamId) return kamLepas(); info.delete(id); const i = slots.indexOf(id); if (i < 0) return; slots[i] = null; if (phase === 'play' && D().hp && (i === 0 || begin.duel)) { paused = true; $('#jeda').hidden = false; const c = id.startsWith('cam:'); $('#jeda h2').textContent = c ? kamera() + ' mati' : 'HP Pemain ' + (i + 1) + ' terputus'; const jauh = c && cam && cam.jauh; $('#jeda .qr').hidden = !!jauh; $('#jeda-teks').textContent = jauh ? 'Nyalakan lagi kameranya di HP untuk melanjutkan, atau kembali ke lobi.' : c ? 'Kembali ke lobi untuk menyalakannya lagi, atau pindai kode ini untuk lanjut dengan HP.' : 'Pindai lagi untuk melanjutkan, atau lanjut dengan tombol spasi.'; } else if (i === 0 && slots[1]) { slots[0] = slots[1]; slots[1] = null; } changed(); }
  // Gerak tangan pemain asli untuk karakternya, dari webcam atau HP
  function live(side) { const id = slots[side]; if (attract || !id) return null; if (id.startsWith('cam:')) return cam ? cam.live(+id[4]) : null; const p = info.get(id); return p.q && performance.now() - p.qAt < 1200 ? phoneRig(p.q) : null; }
  begin.need = () => slots[0] && (!begin.duel || slots[1]);
  function resume() { paused = false; $('#jeda').hidden = true; push(); }
  function wiggle(side) { const e = $('#p' + side); if (e) { e.classList.remove('goyang'); void e.offsetWidth; e.classList.add('goyang'); } }
  function changed() { if (phase === 'lobby') { paint(); if (demo.k !== [charOf(0), charOf(1)].join() + foe + duel()) demo(); } push(); }
  function command(c, side) {
    if (c === 'foe' && phase === 'lobby') { foe = (foe + 1) % 3; changed(); }
    if (c === 'len' && phase === 'lobby') { len = (len + 1) % 3; changed(); }
    if (c === 'act') { if (paused) resume(); else if (phase === 'lobby') begin(); else if (phase === 'over') again(); else if (!isMini() && sim.phase === 'ready' && sim.server === side) sim.swing(side, { power: .3, seq: 'b' + ++keySeq, quick: true }); }
  }
  function again() { if (begin.next) foe = Math.min(2, foe + 1); phase = 'lobby'; begin(); }

  // --- permainan selain tenis: aturan dan gambarnya di berkas masing-masing, terdaftar di MINI (lihat mini.js)
  const D = () => MINI[game], isMini = () => !D().raket, camOnly = () => !D().hp, miniN = () => (camOnly() ? people : duel() ? 2 : 1), miniId = (i) => (camOnly() ? 'cam:' + i : slots[i]), REK = (id) => 'tenis-atap-rekor-' + id;
  const rek = (id, v) => { try { if (v !== undefined) localStorage.setItem(REK(id), v); return +localStorage.getItem(REK(id)) || 0; } catch (e) { return v || 0; } };
  const vs = () => !!D().lawan && miniN() === 1; // melawan komputer
  const ui = { tell, big, world, el: (i) => $('#tp' + i), who: (i) => (miniN() > 1 ? 'Pemain ' + (i + 1) : i ? FOES[foe].name : 'Kamu'), foe: () => FOES[foe], board: miniBoard, push, duar(x, y, z) { Sound.crash(); world.shake = 1; world.burst(x, y, z, 10, 5); }, buzz(i, kind) { bz = [bz[0] + 1, i, kind || 'hit', .6]; push(); }, laju(t) { const e = $('#laju'); ui.lajuT = t; if (!e.classList.contains('awas')) e.textContent = t; }, side: (i) => miniId(i), bendaGagal: () => !!(cam && cam.benda && cam.benda.gagal), bendaMuat: () => !!(cam && cam.benda && cam.benda.muat && !cam.benda.gagal) };
  function miniChars() {
    if (!camOnly()) { const c = [charOf(0), charOf(1)]; if (c[0] === c[1]) c[1] = (c[1] + 1) % 4; return c; }
    const c = [0, 1].map((i) => (info.has('cam:' + i) ? info.get('cam:' + i).char : (keyChar + i) % 4)); if (vs()) c[1] = FOES[foe].char === c[0] ? (c[0] + 1) % 4 : FOES[foe].char; else if (c[0] === c[1]) c[1] = (c[1] + 1) % 4; return c;
  }
  function miniSwap(i) { const c = miniChars(), id = 'cam:' + i; do c[i] = (c[i] + 1) % 4; while (people > 1 && c[i] === c[1 - i]); if (info.has(id)) info.get(id).char = c[i]; else if (i === 0) keyChar = c[0]; demo(); paint(); push(); }
  const miniCount = () => (vs() ? 2 : miniN());
  function miniStart(o) { const n = miniCount(), c = miniChars(); world.stage(D().stage(vs() ? FOES[foe] : null)); world.setPlayers(...c); world.act.show(true, n); mg.start(n, { ...o, foe: vs() ? FOES[foe] : null }); root.classList.remove('dua'); return c; }
  function miniPaint() {
    const c = miniChars(), on = camOn(); [0, 1].forEach((i) => { const e = $('#p' + i), use = i < people; e.classList.toggle('ada', use); e.querySelector('.rk').className = 'rk polos'; e.querySelector('.wj').innerHTML = use ? face(c[i]) : ''; e.querySelector('b').textContent = use ? CHARS[c[i]].name : 'Pemain kedua'; e.querySelector('small').textContent = use ? (i ? 'Yang di kanan. ' : people > 1 ? 'Yang di kiri. ' : '') + 'Klik untuk ganti karakter' : 'Pilih “2 orang” untuk main bersebelahan'; $('#ganti-' + i).hidden = !use; });
    if (D().lawan) foePaint(people > 1); $('#mulai').textContent = on ? 'Mulai main' : sumber === 'hp' ? 'Menunggu kamera HP…' : 'Nyalakan ' + KAM; $('#mulai').disabled = !on && sumber === 'hp'; $('#papan-ketik').hidden = true;
  }
  function miniBegin() {
    if (camOnly() && !camOn()) return camToggle(); attract = false; phase = 'play'; paused = false; if (cam) cam.tracks.forEach((t) => t.move.centre()); const c = begin.c = miniStart(); begin.duel = miniN() > 1; begin.next = false; camView();
    root.dataset.ph = 'play'; $('#hasil').hidden = true; root.classList.toggle('sebelah', c.length > 1 && mg.n > 1 && !D().belah); root.classList.toggle('dua', !!D().belah && miniN() > 1); const l = $('#laju'); l.className = ''; l.textContent = ui.lajuT = '';
    $('#tiru').innerHTML = mg.players.map((_, i) => `<div class="tp" id="tp${i}"><div class="tp-atas">${face(c[i])}<b>${miniN() > 1 ? 'P' + (i + 1) : ui.who(i)}</b><strong>0</strong></div>${D().panel(i, mg, ui)}</div>`).join(''); miniBoard(); push();
  }
  function miniBoard() { mg.players.forEach((p, i) => { const e = ui.el(i); if (e) D().board(e, p, mg, ui); }); }
  // Gerak pemain untuk permainan: rig (lengan, kaki), mv (naik, geser, jongkok). null = tidak terlihat kamera
  function miniInp(i) {
    const id = miniId(i); if (!id) return { rig: null, mv: null }; if (id.startsWith('cam:')) { const r = cam && cam.live(+id[4]); return r ? { rig: r, mv: cam.tracks[+id[4]].move, cam: true, pg: D().benda && cam.benda ? cam.benda.of(+id[4]) : null, pk: D().pukul ? cam.tracks[+id[4]].pukul : null } : null; }
    const p = info.get(id); return { rig: p && p.q && performance.now() - p.qAt < 1200 ? phoneRig(p.q) : null, mv: null, hp: true };
  }
  function miniMove(id, kind, d) { if (!isMini() || phase !== 'play' || paused) return; const i = [0, 1].findIndex((k) => miniId(k) === id); if (i >= 0 && i < miniN()) mg.input(i, kind, d); }
  function miniEvent(k, d) {
    if (attract) { if (D().peraga) D().peraga(k, d, ui, mg); if (k === 'over') demo(); return; }
    if (k === 'count') { big(String(d), d === 3 ? (typeof D().aba === 'function' ? D().aba(ui, mg) : D().aba) : ''); Sound.tick(.4); }
    else if (k === 'go') { big('Mulai!'); Sound.pass(2); if (D().on) D().on(k, d, ui, mg); }
    else if (k === 'lost') { const e = $('#laju'), id = d >= 0 && miniId(d); e.classList.toggle('awas', d >= 0); e.textContent = d >= 0 ? (miniN() > 1 ? ui.who(d) : 'Badanmu') + ' tidak terlihat kamera' : ui.lajuT || ''; }
    else if (k === 'over') {
      const h = D().hasil(mg, d, ui), w = d.w, id = D().rekorId ? D().rekorId(ui) : game, old = D().rekor ? rek(id) : 0, less = !!D().kecil, rec = h.nilai !== undefined && D().rekor && (!old || (less ? h.nilai < old : h.nilai > old)) && h.nilai > 0; if (rec) rek(id, h.nilai);
      phase = 'over'; root.dataset.ph = 'over'; $('#hasil-wajah').innerHTML = face(begin.c[Math.max(0, w)]); $('#hasil h2').textContent = h.judul || (w < 0 ? 'Seri!' : ui.who(w) === 'Kamu' ? 'Kamu menang!' : ui.who(w) + ' menang!');
      $('#hasil p').textContent = h.teks + (rec ? ' · rekor baru!' : old && h.nilai !== undefined ? ' · rekor ' + D().rekor(old) : ''); const nx = vs() && w === 0 && foe < 2; begin.next = nx; $('#lagi').textContent = nx ? 'Lawan ' + FOES[foe + 1].name : 'Main lagi';
      $('#hasil').hidden = false; $('#hasil-cam').hidden = !camOn(); begin.overAt = performance.now(); $('#besar').className = ''; Sound.cheer(true); bz = [bz[0] + 1, Math.max(0, w), 'win', 0]; push();
    } else D().on(k, d, ui, mg);
  }
  const stages = {}, games = {};
  // Ganti permainan; panggung lama disembunyikan, bukan dibuang
  function setGame(id, open = true) {
    if (id !== game || !setGame.ok) { if (world.act && world.act.on) world.act.show(false); setGame.ok = true; const was = game; game = id; root.dataset.gm = isMini() ? id : 'tenis'; try { history.replaceState(null, '', '#' + id); } catch (e) {}
      if (D().Sim) { sim = games[id] || (games[id] = new (D().Sim)(event)); world.act = stages[id] || (stages[id] = new (D().Stage)(world)); world.act.show(true, 1); } else if (!isMini()) { sim = tenis; world.act = null; }
      if (isMini()) { world.act = stages[id] || (stages[id] = new (D().Stage)(world)); mg = games[id] || (games[id] = new (D().Game)(miniEvent)); if (camOnly()) { if (MINI[was].hp) setGame.was = mode; pick('cam'); } } if (!camOnly() && !MINI[was].hp) pick(setGame.was || 'hp');
      root.classList.toggle('cam-saja', camOnly()); $('#lobi h1').textContent = D().nama; $('#ket').textContent = D().ket || ''; $('#cara-hp').textContent = isMini() ? 'HP' : 'Raket HP'; if (!setGame.c3) setGame.c3 = $('#cara-3').textContent; $('#cara-3').textContent = isMini() && D().hp ? D().hpMode + '.' : setGame.c3; root.classList.toggle('tanpa-ket', !D().ket); root.classList.toggle('tanpa-lawan', isMini() && !D().lawan); camSeen.k = ''; if (!camOn()) camIdle(); if (phase === 'lobby') { demo(); paint(); camView(); push(); } }
    root.dataset.lb = open ? 'atur' : 'pilih';
  }
  $('#daftar').innerHTML = Object.entries(MINI).map(([id, m]) => `<button type="button" id="main-${id}"><svg viewBox="0 0 48 48" aria-hidden="true">${m.ikon}</svg><b>${m.nama}</b><small>${m.hp ? 'HP atau webcam' : 'Webcam'}</small></button>`).join('');
  for (const id of Object.keys(MINI)) $('#main-' + id).onclick = () => { Sound.unlock(); Sound.click(); setGame(id); $('#lobi').scrollTop = 0; };
  $('#semua').onclick = () => { Sound.click(); root.dataset.lb = 'pilih'; $('#lobi').scrollTop = 0; };

  // --- lobi
  // Pilihan lawan komputer, atau keterangan kalau sudah berdua
  function foePaint(two) {
    $('#lawan').innerHTML = two ? `<p>Dua pemain siap: Pemain 1 lawan Pemain 2${isMini() && !D().belah ? '' : ', layar dibagi dua'}.</p>` : FOES.map((f, i) => `<button type="button" id="foe-${i}" aria-pressed="${i === foe}">${face(f.char)}<b>${f.name}</b><small>${f.level}</small></button>`).join('');
    if (!two) FOES.forEach((f, i) => { $('#foe-' + i).onclick = () => { foe = i; Sound.unlock(); Sound.click(); if (camOnly()) { demo(); paint(); push(); } else changed(); }; });
  }
  function paint() {
    let R = D().rekor ? rek(D().rekorId ? D().rekorId(ui) : game) : 0; $('#rekor').textContent = R ? 'Rekormu: ' + D().rekor(R) + '.' : ''; if (camOnly()) return miniPaint(); $('#mulai').disabled = false;
    [0, 1].forEach((i) => { const on = !!slots[i], e = $('#p' + i); e.classList.toggle('ada', on); e.querySelector('.wj').innerHTML = on ? face(charOf(i)) : ''; e.querySelector('b').textContent = on ? CHARS[charOf(i)].name : isMini() ? (i ? 'Pemain kedua' : 'Pemain pertama') : i ? 'Raket kedua' : 'Raket pertama'; const cam = isCam(i); $('#ganti-' + i).hidden = !cam && !(i === 0 && !on); e.querySelector('.rk').className = 'rk'; e.querySelector('small').textContent = cam ? 'Webcam. Klik untuk ganti karakter' : on ? 'Tersambung. Coba ayunkan!' : i ? 'Opsional, untuk main berdua' : 'Menunggu HP…'; });
    foePaint(duel());
    $('#panjang').innerHTML = panjang().map((n, i) => `<button type="button" id="len-${i}" aria-pressed="${i === len}">${n} ${D().poin ? 'poin' : 'game'}</button>`).join(''); LENGTHS.forEach((n, i) => { $('#len-' + i).onclick = () => { len = i; Sound.click(); changed(); }; });
    $('#mulai').textContent = slots[0] ? 'Mulai main' : 'Coba tanpa HP'; $('#papan-ketik').hidden = !!slots[0]; $('#papan-ketik').innerHTML = D().tombol || begin.keys;
  }
  [0, 1].forEach((i) => { $('#ganti-' + i).onclick = () => { Sound.unlock(); Sound.click(); if (camOnly()) return miniSwap(i); if (slots[i]) { const p = info.get(slots[i]), other = slots[1 - i] ? charOf(1 - i) : -1; do p.char = (p.char + 1) % 4; while (p.char === other); } else keyChar = (keyChar + 1) % 4; changed(); }; });

  // --- webcam: tiap orang di depan kamera diperlakukan seperti satu raket HP
  let cam = null, people = 1, camBusy = false, mode = 'hp', sumber = 'web', adaKamera = true, muka = 'user', kamId = null, kamHenti = 0, kamCm, kamPg, camWeb = null, camHp = null, hands = [1, 1]; // hands: tangan pemegang raket tiap orang di webcam, 1 = kanan
  const camSay = (t) => { $('#cam-status').textContent = t; }, camOn = () => !!(cam && cam.on);
  const KAM = SENTUH ? 'kamera' : 'webcam', kamera = () => (cam && cam.jauh ? 'Kamera HP' : SENTUH ? 'Kamera' : 'Webcam'); if (SENTUH) $('#cara-cam').textContent = 'Kamera';
  const camIdle = () => camSay(sumber === 'hp' ? (kamId ? 'HP tersambung. Tekan “Nyalakan kamera” di HP.' : 'Pindai kode ini dengan HP yang akan jadi kamera, atau buka halaman ini di HP dan ketik kode ' + code + '.') : (isMini() ? 'Mundur 2–3 meter sampai ' + (D().kaki ? 'seluruh badan' : 'rentangan tangan') + ' masuk gambar.' : 'Berdiri 2–3 meter dari kamera.') + ' Video diproses di perangkat ini dan tidak dikirim.');
  function camJoin() {
    for (let i = 0; i < 2; i++) { const id = 'cam:' + i, want = camOn() && i < people, has = info.has(id); if (want && !has) { onPeer(id, {}); if (slots.includes(id)) info.get(id).rtt = .24; } else if (!want && has) onLeave(id); }
    const full = [...Array(people)].some((_, i) => !slots.includes('cam:' + i)); if (camOn() && full && !camOnly()) camSay('Tempat pemain penuh. Putuskan raket HP dulu untuk ' + people + ' orang di webcam.');
  }
  function camView() { if (cam) { cam.pegang(!!D().benda && camOn()); cam.tinju = !!D().pukul; } $('#siap').hidden = !(phase === 'play' && mg && mg.phase === 'siap' && D().benda); root.classList.toggle('tunggu', !$('#siap').hidden); if (camOnly()) { if (phase === 'lobby') paint(); else if (phase === 'play' && !camOn() && !paused) { paused = true; $('#jeda').hidden = false; $('#jeda h2').textContent = kamera() + ' mati'; $('#jeda-teks').textContent = cam && cam.jauh ? 'Nyalakan lagi kameranya di HP untuk melanjutkan, atau kembali ke lobi.' : 'Kembali ke lobi untuk menyalakannya lagi.'; } } if (cam) cam.canvas = phase === 'lobby' ? $('#cam-lobi') : $('#cam-hud'); $('#cam-hud').hidden = !camOn() || phase === 'lobby'; $('#cam-lobi').hidden = !camOn(); $('#cam-kosong').style.display = camOn() || sumber === 'hp' && !kamId ? 'none' : ''; $('#qr-kam').hidden = camOn() || sumber !== 'hp' || !!kamId; $('#cam-nyala').textContent = camOn() ? (cam.jauh ? 'Lepas kamera HP' : 'Matikan ' + KAM) : 'Nyalakan ' + KAM; $('#cam-nyala').hidden = !camOn() && (camOnly() || sumber === 'hp'); $('#cam-hp').hidden = camOn() || NET.inClaude() || sumber === 'hp' && !adaKamera; $('#cam-hp').textContent = sumber === 'hp' ? 'Pakai ' + KAM + ' di sini' : 'Pakai kamera HP'; $('#cam-balik').hidden = !SENTUH || sumber === 'hp'; $('#cam-balik').textContent = muka === 'user' ? 'Kamera depan' : 'Kamera belakang'; }
  function camSeen(s) {
    if (phase !== 'lobby' || camSeen.k === s.join()) return; camSeen.k = s.join(); const n = s.filter(Boolean).length;
    camSay(n < people ? (isMini() && people === 1 ? D().mundur || 'Mundur sampai kedua tangan yang direntangkan masuk gambar.' : people === 2 ? (n ? 'Baru satu orang terlihat. Berdiri berdampingan.' : 'Berdiri berdampingan, badan atas terlihat.') : 'Mundur sampai badan atas terlihat.') : isMini() ? 'Terlihat! Angkat kedua tangan untuk mulai.' : 'Terlihat! Coba ayun, lalu angkat kedua tangan untuk mulai.');
  }
  const camBuat = (K) => { const c = new K({
      onSwing(i, n, p, l, f, d) { const id = 'cam:' + i; if (camOnly()) return miniMove(id, 'swing', { power: p, loft: l, dir: d, seq: n, final: f }); if (!info.has(id)) return; info.get(id).rtt = cam.lag * 2; onPeer(id, { sw: [n, p, l, d] }); },
      onToss(i) { const s = slots.indexOf('cam:' + i); if (s >= 0 && phase === 'play' && !paused && !isMini()) sim.throwUp(s); },
      onAct(i) { if (phase === 'over' && performance.now() - begin.overAt < 2200) return; if (phase !== 'play' || paused) command('act', Math.max(0, slots.indexOf('cam:' + i))); },
      onMove(i, k, d) { miniMove('cam:' + i, k, d); }, onSeen: camSeen, onLoad: (p) => camSay('Memuat pelacak gerak… ' + p + '%'), onEnd() { cam.stop(); camJoin(); camIdle(); camView(); } }); c.sens(camToggle.sens || 1); hands.forEach((h, i) => c.hand(i, h)); return c; };
  function camMati() { if (camOn()) { cam.stop(); camJoin(); } camIdle(); camView(); }
  async function camToggle() {
    if (camBusy) return; Sound.unlock(); if (camOn()) { if (cam.jauh) { kamHenti++; push(); } camMati(); return; } if (sumber === 'hp') return;
    camBusy = true; $('#cam-nyala').disabled = true; camSay('Meminta izin kamera…'); cam = camWeb || (camWeb = camBuat(CamInput));
    try { await cam.start(people, muka); camSeen.k = ''; camSay('Berdiri di depan kamera.'); camJoin(); }
    catch (e) { if (e.name === 'NotFoundError' || e.message === 'tidak-ada') adaKamera = false; if (!adaKamera && !SENTUH && !NET.inClaude()) { camBusy = false; $('#cam-nyala').disabled = false; return camSumber('hp'); } camSay({ NotAllowedError: 'Kamera belum diizinkan. Izinkan kamera untuk halaman ini, lalu coba lagi.', NotFoundError: 'Tidak ada webcam di perangkat ini.', NotReadableError: 'Webcam sedang dipakai aplikasi lain.' }[e.name] || 'Webcam tidak bisa dipakai di sini. Coba lewat Chrome atau Edge.'); }
    camBusy = false; $('#cam-nyala').disabled = false; camView();
  }

  // --- kamera HP: HP lain menjadi mata untuk layar ini, sekaligus kendali jarak jauhnya (lihat jauh.js)
  function camSumber(s) { if (camBusy || sumber === s) return; sumber = s; if (camOn()) { cam.stop(); camJoin(); } camIdle(); camView(); if (camOnly() && phase === 'lobby') paint(); push(); }
  function kamPeer(id, s) {
    if (kamId && kamId !== id) return; const baru = !kamId; if (baru) { kamId = id; kamCm = s.cm && s.cm[0]; camSumber('hp'); if (!camOnly()) pick('cam'); camIdle(); camView(); if (phase === 'lobby') { $('#lobi').scrollTop = 0; paint(); } push(); }
    if (s.pg === pt && kamPg !== pt) { kamPg = pt; if (camHp) camHp.rtt = lerp(camHp.rtt, Math.min(.4, (performance.now() - ptAt) / 1000), .3); }
    const on = camOn() && cam.jauh; if (s.kam === 2 && !on) kamNyala(); else if (s.kam !== 2 && on) camMati();
    if (Array.isArray(s.cm) && s.cm[0] !== kamCm) { kamCm = s.cm[0]; kamPerintah(s.cm[1], s.cm[2]); }
  }
  function kamNyala() {
    if (camOn()) cam.stop(); sumber = 'hp'; cam = camHp || (camHp = camBuat(CamJauh)); cam.start(people); camSeen.k = ''; camSay('Berdiri di depan kamera HP.'); camJoin(); camView(); if (phase === 'lobby') paint(); push();
    if (paused && phase === 'play' && camOn() && (camOnly() || begin.need())) resume();
  }
  function kamLepas() { kamId = null; const main = camOn() && cam.jauh; if (main) camMati(); else { camIdle(); camView(); } if (phase === 'lobby') paint(); push(); }
  function kamPerintah(c, v) {
    if (c === 'act' || c === 'foe') { if (c === 'act' && phase === 'lobby' && camOnly() && !camOn()) return; command(c, 0); if (camOnly() && phase === 'lobby') { demo(); paint(); } }
    else if (c === 'lobi' && phase !== 'lobby') lobby(); else if (c === 'org' && phase === 'lobby') many(v === 2 ? 2 : 1);
    else if (c === 'game' && MINI[v]) { if (phase !== 'lobby') lobby(); setGame(v); if (!camOnly()) pick('cam'); }
  }
  $('#cam-hp').onclick = () => { Sound.unlock(); Sound.click(); camSumber(sumber === 'hp' ? 'web' : 'hp'); };
  $('#cam-balik').onclick = async () => { if (camBusy) return; Sound.click(); const b = muka === 'user' ? 'environment' : 'user'; if (!camOn()) { muka = b; return camView(); } camBusy = true; try { await cam.ganti(b); muka = b; } catch (e) { camSay('Kamera itu tidak bisa dibuka.'); try { await cam.ganti(muka); } catch (x) { camMati(); } } camBusy = false; camView(); };
  const pick = (m) => { mode = m; $('#cara-hp').setAttribute('aria-pressed', m === 'hp'); $('#cara-cam').setAttribute('aria-pressed', m === 'cam'); $('#pasang').hidden = m !== 'hp'; $('#kamera').hidden = m !== 'cam'; };
  $('#cara-hp').onclick = () => { Sound.click(); pick('hp'); }; $('#cara-cam').onclick = () => { Sound.click(); pick('cam'); };
  const handUi = () => hands.forEach((h, i) => { const e = $('#cam-t' + i); e.hidden = i >= people; e.textContent = people > 1 ? 'P' + (i + 1) + ' raket ' + (h ? 'kanan' : 'kiri') : 'Raket di tangan ' + (h ? 'kanan' : 'kiri'); });
  [0, 1].forEach((i) => { $('#cam-t' + i).onclick = () => { hands[i] = 1 - hands[i]; for (const c of [camWeb, camHp]) if (c) c.hand(i, hands[i]); Sound.click(); handUi(); }; }); handUi();
  const many = async (n) => { people = n; handUi(); $('#cam-1').setAttribute('aria-pressed', n === 1); $('#cam-2').setAttribute('aria-pressed', n === 2); if (camOn()) { camSeen.k = ''; camSay('Berdiri di depan kamera.'); await cam.setPeople(n); camJoin(); } if (isMini() && phase === 'lobby') { demo(); paint(); } push(); };
  $('#cam-1').onclick = () => many(1); $('#cam-2').onclick = () => many(2); $('#cam-nyala').onclick = camToggle; if (SENTUH) pick('cam'); camIdle(); camView();
  if (!SENTUH && !NET.inClaude()) {   // perangkat tanpa kamera (TV) langsung menawarkan kamera HP; webcam yang dicolok belakangan memunculkan lagi pilihannya
    const M = navigator.mediaDevices, ada = (v) => { if (v === adaKamera) return; adaKamera = v; if (!v && !camOn()) camSumber('hp'); camView(); };
    const cek = () => M.enumerateDevices().then((l) => ada(l.some((d) => d.kind === 'videoinput'))).catch(() => {});
    if (M && M.enumerateDevices) { cek(); if (M.addEventListener) M.addEventListener('devicechange', cek); } else ada(false);
  }

  $('#siap button').onclick = () => { Sound.click(); if (mg && mg.tanpaBenda) mg.tanpaBenda(); };
  $('#mulai').onclick = begin; $('#lagi').onclick = again; $('#ke-lobi').onclick = lobby; $('#keluar').onclick = lobby; $('#jeda-lobi').onclick = lobby;
  $('#jeda-lanjut').onclick = resume;
  $('#suara').onclick = (e) => { Sound.unlock(); Sound.mute(Sound.on); e.currentTarget.setAttribute('aria-pressed', !Sound.on); e.currentTarget.textContent = Sound.on ? 'Suara: nyala' : 'Suara: mati'; };
  // Tingkat grafis: disimpan di peramban, bisa diganti kapan saja
  const GKEY = 'tenis-atap-grafis', gm = $('#menu-grafis'), gb = $('#grafis'), gl = world.R.getContext(), able = (i) => i < 2 || (world.R.capabilities.isWebGL2 && (i < 3 || !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'))));
  let gfx = 1; const gSay = (t = '', tag = '') => { $('#menu-grafis p').textContent = t; gb.textContent = 'Grafis: ' + LOOKS[gfx].name + tag; };
  gm.innerHTML = LOOKS.map((l, i) => `<button type="button" role="radio" data-g="${i}"${able(i) ? '' : ' disabled'}>${l.name}<small>${able(i) ? l.note : 'Tidak didukung kartu grafis ini'}</small></button>`).join('') + '<p role="status"></p>';
  const gOpen = (o) => { gm.hidden = !o; gb.setAttribute('aria-expanded', o); };
  // Label baru ditulis setelah gambar pertama selesai: menyusun bahan bisa makan beberapa detik di kartu grafis tertentu
  const gMark = () => { for (const b of gm.querySelectorAll('button')) b.setAttribute('aria-checked', +b.dataset.g === gfx); }, later = (f) => requestAnimationFrame(() => setTimeout(f));
  const gFail = (i, e) => { console.error(e); gfx = 1; gMark(); try { world.setLook(1); } catch (x) {} gSay(`Tingkat ${LOOKS[i].name} gagal dipasang di kartu grafis ini, jadi kembali ke Sedang.`); gOpen(true); };
  const gSet = (i, save) => {
    gfx = i; gMark(); if (save) try { localStorage.setItem(GKEY, i); } catch (e) {} gb.textContent = 'Memasang…'; $('#menu-grafis p').textContent = 'Memasang. Bisa beberapa detik.';
    later(() => { if (gfx !== i) return; try { world.setLook(i); } catch (e) { return gFail(i, e); } later(() => { if (gfx !== i) return; if (i > 1 && world.R.info.programs.some((q) => q.diagnostics && !q.diagnostics.runnable)) return gFail(i, 'shader'); gSay(); }); });
  };
  world.onSlow = () => { if (gfx > 0) gSay(camIn() ? 'Komputer ini kewalahan, jadi gerakan di webcam ikut terlambat. Pilih tingkat yang lebih ringan.' : 'Komputer ini kewalahan. Pilih tingkat yang lebih ringan supaya ayunan terasa cepat.', ' (berat)'); };
  gb.onclick = () => { Sound.click(); gOpen(gm.hidden); }; gm.onclick = (e) => { const b = e.target.closest('button'); if (!b) return; Sound.click(); gSet(+b.dataset.g, true); };
  addEventListener('pointerdown', (e) => { if (!gm.hidden && !e.target.closest('#alat')) gOpen(false); });
  { let g = TV ? 0 : 1; try { g = +(localStorage.getItem(GKEY) || g); } catch (e) {} if (!LOOKS[g] || !able(g)) g = 1; if (g !== 1) gSet(g); else { gMark(); gSay(); } }
  const pi = $('#info-penuh'); $('#penuh').hidden = terpasang();
  $('#penuh').onclick = async () => { const d = document; if (d.fullscreenElement) return d.exitFullscreen(); if (!pi.hidden) { pi.hidden = true; return; } if (!(await layarPenuh())) pi.hidden = false; };
  pi.onclick = () => { pi.hidden = true; };
  if (TV) addEventListener('click', () => layarPenuh(), { once: true }); // TV dipakai hanya untuk bermain: tekan OK pertama langsung layar penuh
  addEventListener('keydown', () => Sound.unlock());
  // Saat main, tombol-tombol di bawah menghilang sendiri supaya gambarnya bersih; sentuhan, tetikus, atau remote memunculkannya lagi
  let diamT = 0; const sibukLayar = () => { root.classList.remove('bersih'); clearTimeout(diamT); diamT = setTimeout(() => { if (!gm.hidden || !pi.hidden) return; root.classList.add('bersih'); const f = document.activeElement; if (phase === 'play' && f && $('#alat').contains(f)) f.blur(); }, 4000); };
  for (const e of ['pointerdown', 'pointermove', 'keydown']) addEventListener(e, sibukLayar, { passive: true }); sibukLayar();
  addEventListener('pointerdown', () => Sound.unlock());
  addEventListener('keydown', (e) => {
    if (e.repeat || phase !== 'play') return; const k = e.code; if (!['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Escape'].includes(k)) return; e.preventDefault(); Sound.unlock();
    if (k === 'Escape' && !gm.hidden) return gOpen(false); if (k === 'Escape') return lobby(); if (!paused && isMini()) mg.input(0, 'key', k); else if (!paused) sim.swing(0, { power: k === 'ArrowUp' ? .35 : .62, loft: k === 'ArrowUp' ? .8 : k === 'ArrowDown' ? -.7 : 0, dir: k === 'ArrowLeft' ? -.55 : k === 'ArrowRight' ? .55 : 0, seq: 'k' + ++keySeq, quick: true });
  });
  for (const ev of ['pointerdown', 'pointermove']) $('#lapangan').addEventListener(ev, (e) => { if (isMini() && phase === 'play' && !slots[0] && !paused) mg.input(0, 'pointer', { x: (e.clientX / innerWidth) * 2 - 1, y: 1 - (e.clientY / innerHeight) * 2, down: ev === 'pointerdown' }); });
  $('#lapangan').addEventListener('pointerdown', (e) => { if (phase === 'play' && !slots[0] && !paused && !isMini()) sim.swing(0, { power: .62, dir: clamp((e.clientX / innerWidth - .5) * 2, -1, 1) * .7, seq: 'k' + ++keySeq, quick: true }); });

  begin.keys = $('#papan-ketik').innerHTML; lobby(); setGame(MINI[first] ? first : 'tenis', !!MINI[first]); Sound.music(1);
  openNet({ code, role: 'ly', cepat: true, onFrame(id, b) { if (id === kamId && cam && cam.jauh) cam.terima(b); }, onPeer, onLeave, onLink(ok) { $('#sambung').textContent = ok ? 'Siap menerima raket' : 'Menyambungkan…'; $('#sambung').classList.toggle('ok', ok); } })
    .then((n) => { net = n; push(); announceScreen(code); setInterval(() => { if (slots.some(Boolean)) { pt++; ptAt = performance.now(); net.set({ pt }); } }, 1500); })
    .catch(() => { $('#sambung').textContent = 'Sambungan HP tidak tersedia di sini. Kamu tetap bisa main dengan spasi.'; });
  jagaLayar();

  let last = performance.now(), acc = 0;
  (function loop(now) {
    requestAnimationFrame(loop); const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
    if (isMini()) { Sound.lvl = D().senyap && !attract ? 0 : phase === 'play' ? .6 : 1; if (!paused) mg.step(dt, attract ? [] : mg.players.map((_, i) => { const q = vs() && i ? {} : miniInp(i); return D().inp ? D().inp(q) : q; })); if (!attract && phase === 'play' && D().frame) mg.players.forEach((p, i) => { const e = ui.el(i); if (e) D().frame(e, p, mg, ui); }); world.act.draw(mg, dt, { attract }); return; }
    if (!paused) { acc += dt; while (acc >= 1 / 120) { sim.step(1 / 120); acc -= 1 / 120; } }
    Sound.lvl = phase === 'play' ? .45 : 1; world.live = [live(0), live(1)]; world.draw(sim, dt, { attract, split: !attract && begin.duel });
  })(last);
  window.__atap = { get sim() { return sim; }, get pg() { return mg; }, world, input: miniMove, slots, code, cam: () => cam, state: () => ({ game, phase, paused, foe, len }) };
}

{
  const h = /^#(hp|kam)-([a-z0-9]{4})$/i.exec(location.hash), small = SENTUH && Math.min(screen.width, screen.height) < 600;
  if (h && h[1].toLowerCase() === 'kam') kamApp(h[2].toUpperCase()); else if (h) phoneApp(h[2]); else if (small) { phoneApp(''); document.querySelector('#jadi-layar').onclick = () => { layarPenuh(); document.querySelector('#hp').hidden = true; document.documentElement.classList.remove('is-hp'); screenApp(); }; } else screenApp();
  addEventListener('hashchange', () => location.reload());
}
