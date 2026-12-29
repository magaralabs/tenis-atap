// Layar permainan: lobi, papan skor, penghubung HP <-> simulasi.
const SHARE_URL = ''; // hanya diisi untuk salinan di claude.ai; di hosting biasa kode QR memakai alamat halaman ini
const QR_LIB = 'https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/qrcode.js', THREE_LIB = 'https://cdn.jsdelivr.net/npm/three@0.149.0/build/three.min.js';

async function screenApp() {
  const $ = (q) => document.querySelector(q), root = $('#ly'); root.hidden = false; document.documentElement.classList.add('is-ly');
  const abc = 'ACDEFHJKLMNPQRTUVWXY3479', code = Array.from(crypto.getRandomValues(new Uint8Array(4)), (v) => abc[v % abc.length]).join('');
  const slots = [null, null], info = new Map(); // id -> {char, sw, cm, rtt}
  let foe = 0, len = 0, phase = 'lobby', paused = false, net = null, attract = true, keyChar = 0, bz = [0, -1, ''], msg = [0, -1, '', 0], pt = 0, ptAt = 0, keySeq = 0;
  $('#kode-besar').textContent = code;

  const base = NET.inClaude() ? SHARE_URL : location.href.split('#')[0], link = base + '#hp-' + code.toLowerCase();
  if (base) loadScript(QR_LIB).then(() => { const q = qrcode(0, 'M'); q.addData(link); q.make(); for (const e of document.querySelectorAll('.qr')) e.innerHTML = q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }).catch(() => {});

  const sim = new Sim(event);
  let world;
  try { await loadScript(THREE_LIB); } catch (e) { $('#muat span').textContent = 'Gagal memuat grafis. Cek internet lalu muat ulang.'; return; }
  try { await Promise.race([document.fonts.load('40px "Lilita One"'), new Promise((r) => setTimeout(r, 1500))]); } catch (e) {}
  try { world = new World($('#lapangan')); } catch (e) { $('#muat span').textContent = 'Peramban ini tidak mendukung WebGL.'; return; }
  $('#muat').hidden = true;

  const duel = () => !!(slots[0] && slots[1]);
  const charOf = (s) => (slots[s] ? info.get(slots[s]).char : s === 0 ? keyChar : FOES[foe].char);
  const nameOf = (s) => (duel() ? 'Pemain ' + (s + 1) : s === 0 ? 'Kamu' : FOES[foe].name);

  function demo() { attract = true; const a = { speed: 4, react: .15, T: 1.45, spread: .7, err: .05, serve: .5 }; const c = [charOf(0), charOf(1)]; world.stage(duel() ? 'senja' : FOES[foe].stage); world.setPlayers(...c); demo.k = c.join() + foe + duel(); sim.start([{ char: c[0], ai: a }, { char: c[1], ai: a }], 5); }
  function begin() {
    if (phase === 'play') return; Sound.unlock(); attract = false; phase = 'play'; paused = false; const d = duel(), c = [charOf(0), charOf(1)];
    if (c[0] === c[1] && !d) c[1] = (c[1] + 1) % 4;
    world.stage(d ? 'senja' : FOES[foe].stage); world.setPlayers(...c); world.snapCam(d); begin.duel = d; begin.c = c;
    sim.start([{ human: true, char: c[0] }, d ? { human: true, char: c[1] } : { char: c[1], ai: FOES[foe] }], LENGTHS[len]);
    root.dataset.ph = 'play'; $('#hasil').hidden = true; $('#papan').innerHTML = [0, 1].map((i) => `<div id="skor${i}">${face(c[i])}<b>${nameOf(i)}</b><i></i><em></em><strong></strong></div>`).join(''); root.classList.toggle('dua', d); board(); push();
  }
  function lobby() { phase = 'lobby'; paused = false; root.dataset.ph = 'lobby'; $('#hasil').hidden = $('#jeda').hidden = true; $('#besar').className = ''; demo(); paint(); push(); }

  // --- kabar dari simulasi
  const big = (t, sub = '') => { const e = $('#besar'); e.querySelector('b').textContent = t; e.querySelector('span').textContent = sub; e.className = ''; void e.offsetWidth; e.className = 'muncul'; };
  function tell(side, text, good) { msg = [msg[0] + 1, side, text, good ? 1 : 0]; const e = $('#pesan' + side); e.textContent = text; e.className = ''; void e.offsetWidth; e.className = 'muncul' + (good ? ' bagus' : ''); }
  function event(k, d) {
    if (k === 'hit') { world.burst(d.x, d.y, d.z, d.kmh > 95 ? 9 : 4, d.kmh > 95 ? 5 : 3); if (attract) return; Sound.hit(clamp(d.kmh / 130, .2, 1)); if (d.kmh > 105) world.shake = 1; bz = [bz[0] + 1, d.side, 'hit', Math.round(clamp(d.kmh / 130, .2, 1) * 100) / 100]; if (d.serve || d.spin === 'smash') { const e = $('#kmh'); e.textContent = Math.round(d.kmh) + ' km/jam'; e.className = ''; void e.offsetWidth; e.className = 'muncul'; } push(); }
    if (attract) { if (k === 'over') demo(); return; }
    if (k === 'bounce') Sound.bounce(); if (k === 'net') Sound.net(); if (k === 'swing') Sound.whoosh(.5);
    if (k === 'timing') { tell(d.side, d.text, d.good); push(); }
    if (k === 'ready') { board(); big(sim.pts[0] + sim.pts[1] ? sim.callText() : 'Game ' + (sim.games[0] + sim.games[1] + 1), sim.players[d.side].human ? nameOf(d.side) + (nameOf(d.side) === 'Kamu' ? ' servis' : ' servis') : d.side ? nameOf(1) + ' servis' : ''); push(); }
    if (k === 'toss' || k === 'retoss') push();
    if (k === 'point') { const t = { ace: 'Ace!', net: 'Kena net!', out: 'Keluar!', win: 'Poin!' }[d.why]; big(d.match ? 'Pertandingan selesai' : d.game ? 'Game!' : t, (nameOf(d.w) === 'Kamu' ? 'Poin untuk kamu' : 'Poin untuk ' + nameOf(d.w)) + (d.rally > 5 ? ` · reli ${d.rally} pukulan` : '')); Sound.cheer(d.game || d.rally > 8); bz = [bz[0] + 1, d.w, d.game ? 'win' : 'pt', 0]; board(); push(); }
    if (k === 'over') { phase = 'over'; root.dataset.ph = 'over'; const w = d.w, st = sim.stats[w]; $('#hasil-wajah').innerHTML = face(begin.c[w]); $('#hasil h2').textContent = nameOf(w) === 'Kamu' ? 'Kamu menang!' : nameOf(w) + ' menang!'; $('#hasil p').textContent = `${sim.games[w]}–${sim.games[1 - w]} · reli terpanjang ${sim.best} pukulan · pukulan tercepat ${Math.round(st.top)} km/jam · ${st.ace} ace`; const nx = !begin.duel && w === 0 && foe < 2; $('#lagi').textContent = nx ? 'Lawan ' + FOES[foe + 1].name : 'Main lagi'; begin.next = nx; $('#hasil').hidden = false; $('#besar').className = ''; bz = [bz[0] + 1, w, 'win', 0]; push(); }
  }
  function board() { const s = sim.scoreText(); [0, 1].forEach((i) => { const e = $('#skor' + i); if (!e) return; e.classList.toggle('servis', sim.server === i); e.querySelector('em').textContent = sim.games[i]; e.querySelector('strong').textContent = s[i]; }); }

  // --- ke HP
  function acts() { if (paused) return ['Lanjutkan', 'Lanjutkan']; if (phase === 'lobby') return ['Mulai main', 'Mulai main']; if (phase === 'over') return [$('#lagi').textContent, $('#lagi').textContent]; return [0, 1].map((i) => (sim.phase === 'ready' && sim.server === i ? 'Lempar bola' : sim.phase === 'toss' && sim.server === i ? 'Pukul!' : '')); }
  function push() { if (net) net.set({ ph: phase, sl: [...slots], ch: [charOf(0), charOf(1)], foe, len, duel: duel(), sc: phase === 'lobby' ? ['0', '0'] : sim.scoreText(), gm: phase === 'lobby' ? [0, 0] : [...sim.games], act: acts(), bz, msg }); }

  function onPeer(id, s) {
    let p = info.get(id); const nu = !p;
    if (nu) { p = { char: 0, sw: s.sw && s.sw[0], pw: 0, cm: s.cm && s.cm[0], rtt: .12 }; info.set(id, p); }
    if (!slots.includes(id)) { const i = slots.indexOf(null); if (i >= 0 && (phase !== 'play' || i === 0 || begin.duel)) { slots[i] = id; p.char = CHARS[s.c] ? s.c : i && charOf(0) === 0 ? 1 : 0; if (paused && begin.need()) resume(); changed(); } }
    const side = slots.indexOf(id); if (side < 0) return;
    if (CHARS[s.c] && s.c !== p.char && phase !== 'play') { p.char = s.c; changed(); }
    if (s.pg === pt && p.pg !== pt) { p.pg = pt; p.rtt = lerp(p.rtt, Math.min(.5, (performance.now() - ptAt) / 1000), .3); }
    if (Array.isArray(s.sw) && s.sw.every(Number.isFinite) && (s.sw[0] !== p.sw || s.sw[1] !== p.pw)) { const first = p.sw !== s.sw[0]; p.sw = s.sw[0]; p.pw = s.sw[1]; if (phase === 'play' && !paused) sim.swing(side, { power: s.sw[1], loft: s.sw[2], seq: s.sw[0], lag: p.rtt / 2 }); else if (first && phase === 'lobby') wiggle(side); }
    if (Array.isArray(s.cm) && s.cm[0] !== p.cm) { p.cm = s.cm[0]; command(s.cm[1], side); }
    if (Array.isArray(s.o) && phase === 'lobby') { const e = $(`#p${side} .rk`); if (e) e.style.transform = `rotate(${+s.o[0] || 0}deg) rotateX(${clamp(+s.o[1] || 0, -80, 80)}deg)`; }
  }
  function onLeave(id) { info.delete(id); const i = slots.indexOf(id); if (i < 0) return; slots[i] = null; if (phase === 'play') { paused = true; $('#jeda').hidden = false; $('#jeda h2').textContent = 'HP Pemain ' + (i + 1) + ' terputus'; } else if (i === 0 && slots[1]) { slots[0] = slots[1]; slots[1] = null; } changed(); }
  begin.need = () => slots[0] && (!begin.duel || slots[1]);
  function resume() { paused = false; $('#jeda').hidden = true; push(); }
  function wiggle(side) { const e = $('#p' + side); if (e) { e.classList.remove('goyang'); void e.offsetWidth; e.classList.add('goyang'); } }
  function changed() { if (phase === 'lobby') { paint(); if (demo.k !== [charOf(0), charOf(1)].join() + foe + duel()) demo(); } push(); }
  function command(c, side) {
    if (c === 'foe' && phase === 'lobby') { foe = (foe + 1) % 3; changed(); }
    if (c === 'len' && phase === 'lobby') { len = (len + 1) % 3; changed(); }
    if (c === 'act') { if (paused) resume(); else if (phase === 'lobby') begin(); else if (phase === 'over') again(); else if (sim.phase === 'ready' && sim.server === side) sim.swing(side, { power: .3, seq: 'b' + ++keySeq }); }
  }
  function again() { if (begin.next) foe = Math.min(2, foe + 1); phase = 'lobby'; begin(); }

  // --- lobi
  function paint() {
    [0, 1].forEach((i) => { const on = !!slots[i], e = $('#p' + i); e.classList.toggle('ada', on); e.querySelector('.wj').innerHTML = on ? face(charOf(i)) : ''; e.querySelector('b').textContent = on ? CHARS[charOf(i)].name : i ? 'Raket kedua' : 'Raket pertama'; e.querySelector('small').textContent = on ? 'Tersambung. Coba ayunkan!' : i ? 'Opsional, untuk main berdua' : 'Menunggu HP…'; });
    $('#lawan').innerHTML = duel() ? `<p>Dua raket tersambung: Pemain 1 lawan Pemain 2, layar dibagi dua.</p>` : FOES.map((f, i) => `<button type="button" id="foe-${i}" aria-pressed="${i === foe}">${face(f.char)}<b>${f.name}</b><small>${f.level}</small></button>`).join('');
    if (!duel()) FOES.forEach((f, i) => { $('#foe-' + i).onclick = () => { foe = i; Sound.unlock(); Sound.click(); changed(); }; });
    $('#panjang').innerHTML = LENGTHS.map((n, i) => `<button type="button" id="len-${i}" aria-pressed="${i === len}">${n} game</button>`).join(''); LENGTHS.forEach((n, i) => { $('#len-' + i).onclick = () => { len = i; Sound.click(); changed(); }; });
    $('#mulai').textContent = slots[0] ? 'Mulai main' : 'Coba tanpa HP'; $('#papan-ketik').hidden = !!slots[0];
  }
  $('#mulai').onclick = begin; $('#lagi').onclick = again; $('#ke-lobi').onclick = lobby; $('#keluar').onclick = lobby; $('#jeda-lobi').onclick = lobby;
  $('#jeda-lanjut').onclick = resume;
  $('#suara').onclick = (e) => { Sound.unlock(); Sound.mute(Sound.on); e.currentTarget.setAttribute('aria-pressed', !Sound.on); e.currentTarget.textContent = Sound.on ? 'Suara: nyala' : 'Suara: mati'; };
  $('#penuh').onclick = () => { const d = document; if (d.fullscreenElement) d.exitFullscreen(); else if (d.documentElement.requestFullscreen) d.documentElement.requestFullscreen().catch(() => {}); };
  addEventListener('pointerdown', () => Sound.unlock());
  addEventListener('keydown', (e) => {
    if (e.repeat || phase !== 'play') return; const k = e.code; if (!['Space', 'ArrowUp', 'ArrowDown', 'Escape'].includes(k)) return; e.preventDefault(); Sound.unlock();
    if (k === 'Escape') return lobby(); if (!paused) sim.swing(0, { power: k === 'ArrowUp' ? .35 : .62, loft: k === 'ArrowUp' ? .8 : k === 'ArrowDown' ? -.7 : 0, seq: 'k' + ++keySeq });
  });
  $('#lapangan').addEventListener('pointerdown', () => { if (phase === 'play' && !slots[0] && !paused) sim.swing(0, { power: .62, seq: 'k' + ++keySeq }); });

  lobby(); Sound.music(1);
  openNet({ code, role: 'ly', onPeer, onLeave, onLink(ok) { $('#sambung').textContent = ok ? 'Siap menerima raket' : 'Menyambungkan…'; $('#sambung').classList.toggle('ok', ok); } })
    .then((n) => { net = n; push(); announceScreen(code); setInterval(() => { if (slots.some(Boolean)) { pt++; ptAt = performance.now(); net.set({ pt }); } }, 1500); })
    .catch(() => { $('#sambung').textContent = 'Sambungan HP tidak tersedia di sini. Kamu tetap bisa main dengan spasi.'; });
  if (navigator.wakeLock) navigator.wakeLock.request('screen').catch(() => {});

  let last = performance.now(), acc = 0;
  (function loop(now) {
    requestAnimationFrame(loop); const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
    if (!paused) { acc += dt; while (acc >= 1 / 120) { sim.step(1 / 120); acc -= 1 / 120; } }
    Sound.lvl = phase === 'play' ? .45 : 1; world.draw(sim, dt, { attract, split: !attract && begin.duel });
  })(last);
  window.__atap = { sim, world, slots, code, state: () => ({ phase, paused, foe, len }) };
}

{
  const h = /^#hp-([a-z0-9]{4})$/i.exec(location.hash), small = matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 600;
  if (h) phoneApp(h[1]); else if (small) { phoneApp(''); document.querySelector('#jadi-layar').onclick = () => { document.querySelector('#hp').hidden = true; document.documentElement.classList.remove('is-hp'); screenApp(); }; } else screenApp();
  addEventListener('hashchange', () => location.reload());
}
