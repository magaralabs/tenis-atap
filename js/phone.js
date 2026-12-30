// HP sebagai raket.
// Bagian gerak yang mendatar (-1..1) -> arah bola. Di sekitar tengah dibuat tumpul supaya pukulan lurus mudah.
const sideAim = (r) => Math.round(Math.sign(r) * Math.min(1, Math.max(0, (Math.abs(r) - .12) / .83)) ** 1.25 * 100) / 100;
class SwingDetector {
  constructor(emit) { this.emit = emit; this.n = Math.floor(Math.random() * 1e6); this.sens = 1; this.buf = []; this.armed = true; this.at = -9; this.lp = null; this.cur = null; this.flip = 1; }
  // t detik; acc & grav m/s2 (grav = termasuk gravitasi), rot derajat/detik
  push(t, acc, grav, rot) {
    const has = (v) => v && Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
    if (!has(grav) && !has(acc)) return;
    if (has(grav)) { const k = .08; this.lp = this.lp ? { x: this.lp.x + (grav.x - this.lp.x) * k, y: this.lp.y + (grav.y - this.lp.y) * k, z: this.lp.z + (grav.z - this.lp.z) * k } : { ...grav }; }
    let up = null;
    if (has(acc) && has(grav)) up = { x: grav.x - acc.x, y: grav.y - acc.y, z: grav.z - acc.z };
    else if (!has(acc)) { up = this.lp; acc = { x: grav.x - up.x, y: grav.y - up.y, z: grav.z - up.z }; }
    this.up = up;
    const a = Math.hypot(acc.x, acc.y, acc.z), hasRot = rot && Number.isFinite(rot.alpha), w = hasRot ? Math.hypot(rot.alpha, rot.beta, rot.gamma) : 0;
    const s = (hasRot ? .5 * a / 20 + .5 * w / 700 : a / 22) * this.sens, L = up ? Math.hypot(up.x, up.y, up.z) || 1 : 1;
    const v = up ? (acc.x * up.x + acc.y * up.y + acc.z * up.z) / L : 0;
    // Sapuan mendatar = putaran terhadap sumbu tegak. Berlawanan jarum jam dari atas = tangan ke kiri.
    const yaw = hasRot && up ? (rot.alpha * up.x + rot.beta * up.y + rot.gamma * up.z) / L * this.flip : 0;
    this.buf.push({ t, v }); while (this.buf.length && t - this.buf[0].t > .28) this.buf.shift();
    if (this.cur) { this.cur.peak = Math.max(this.cur.peak, s); this.cur.yaw += yaw; this.cur.w += w; const e = t - this.at, end = e > .2 || s < this.cur.peak * .7; if (e > .075 && (end || e - this.cur.sent > .04)) { this.cur.sent = e; this.emit(this.n, this.power(this.cur.peak), this.loft(), true, this.dir(hasRot)); if (end) this.cur = null; } }
    else if (this.armed && s > .58) { this.armed = false; this.at = t; this.n++; this.cur = { peak: s, yaw, w, sent: 0 }; this.emit(this.n, this.power(s), this.loft(), false, this.dir(hasRot)); }
    else if (!this.armed && t - this.at > .36 && s < .36) this.armed = true;
  }
  dir(has) { return has ? sideAim(-this.cur.yaw / (this.cur.w || 1)) : undefined; }
  power(s) { return Math.round(Math.min(1, Math.max(.12, (s - .45) / 1.2)) * 100) / 100; }
  loft() { let u = 0; for (let i = 1; i < this.buf.length; i++) u += this.buf[i].v * Math.min(.05, this.buf[i].t - this.buf[i - 1].t); return Math.round(Math.min(1, Math.max(-1, u / 2.2)) * 100) / 100; }
}

function phoneApp(startCode) {
  const $ = (q) => document.querySelector(q), root = $('#hp'); root.hidden = false; document.documentElement.classList.add('is-hp');
  let net = null, S = null, screenId = null, char = -1, cmdN = Math.floor(Math.random() * 1e6), motion = false, lastBz = null, lastMsg = null, linked = false;
  const show = (id) => { for (const s of root.querySelectorAll(':scope > section')) s.hidden = s.id !== id; };
  const cmd = (c, v = 0) => { Sound.unlock(); Sound.click(); if (net) net.set({ cm: [++cmdN, c, v] }); };
  const say = (t) => { $('#hp-status').textContent = t; };

  // --- gabung
  const code = $('#kode');
  const go = (c) => { c = (c || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (c.length !== 4) { $('#kode-err').textContent = 'Kode terdiri dari 4 huruf/angka.'; return; } connect(c); };
  $('#gabung').addEventListener('submit', (e) => { e.preventDefault(); go(code.value); });
  $('#gabung-kam').onclick = () => { const c = code.value.toLowerCase().replace(/[^a-z0-9]/g, ''); if (c.length !== 4) $('#kode-err').textContent = 'Kode terdiri dari 4 huruf/angka.'; else location.hash = '#kam-' + c; }; $('#gabung-kam').hidden = NET.inClaude();
  findScreens((list) => { const b = $('#layar-ada'); b.replaceChildren(...[...new Set(list)].filter((c) => /^[A-Z0-9]{4}$/.test(c)).slice(0, 4).map((c) => { const x = document.createElement('button'); x.type = 'button'; x.textContent = 'Gabung ke layar ' + c; x.onclick = () => go(c); return x; })); }).catch(() => {});
  if (startCode) connect(startCode.toUpperCase()); else show('hp-masuk');

  async function connect(c) {
    show('hp-aktif'); $('#hp-kode').textContent = c; say('Menghubungkan…');
    try {
      net = await openNet({ code: c, role: 'hp', onPeer(id, s) { if (s.r === 'ly') { screenId = id; S = s; if (!linked) { linked = true; } render(); } }, onLeave(id) { if (id === screenId) { S = null; screenId = null; say('Layar terputus. Menunggu…'); render(); } }, onLink(ok, why) { if (!ok) say(why === 'kode' ? 'Layar ' + c + ' tidak ditemukan. Cek kodenya.' : 'Koneksi terputus. Menyambung lagi…'); else if (!S) say('Mencari layar…'); } });
      say('Mencari layar…');
    } catch (e) { say('Tidak bisa tersambung. Muat ulang halaman ini lalu coba lagi.'); }
  }

  // --- sensor
  const det = new SwingDetector((n, p, l, final, d) => { send(n, p, l, d); if (!final) { flash(p); Sound.whoosh(p); } });
  const jump = (n, p) => { if (net) net.set({ jp: [n, p] }); flash(.5); }, hop = new HopDetector(jump);
  const send = (n, p, l, d) => { if (net) net.set({ sw: d === undefined ? [n, p, l] : [n, p, l, d] }); };
  const flash = (p) => { const r = $('#raket'); r.style.setProperty('--p', p); r.classList.remove('ayun'); void r.offsetWidth; r.classList.add('ayun'); };
  let oT = 0;
  // iPhone/iPad melaporkan arah gravitasi terbalik dari Android
  const flip = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) ? -1 : 1;
  det.flip = flip; const att = new PhoneAttitude(flip); let qT = 0;
  function onMotion(e) {
    const t = e.timeStamp ? e.timeStamp / 1000 : performance.now() / 1000; motion = true;
    det.push(t, e.acceleration, e.accelerationIncludingGravity, e.rotationRate);
    att.push(t, e.accelerationIncludingGravity, e.rotationRate); if (S && S.ph === 'play' && (MINI[S.gk] || {}).lompat) hop.push(t, e.accelerationIncludingGravity);
    if (net && S && (S.ph === 'play' || S.ph === 'over') && t - qT > (net.kind === 'room' ? .066 : .024)) { const q = att.q; if (q) { qT = t; net.set({ q: q.map((v) => Math.round(v * 1000) / 1000) }); } }
    const u = det.up; if (u && net && S && S.ph === 'lobby' && t - oT > .07) { oT = t; const x = u.x * flip, y = u.y * flip, z = u.z * flip; net.set({ o: [Math.round(Math.atan2(-x, y) * 57.3), Math.round(Math.atan2(z, Math.hypot(x, y)) * 57.3)] }); }
  }
  let perms = null, permState = '', permsReady = null;
  if (NET.inClaude()) permsReady = window.claude.use('permissions').then(async (p) => { perms = p; if (p) { permState = await p.state('motion'); if (permState === 'unavailable') noMotion(); } }).catch(() => {});
  function noMotion() { $('#hp-tanpa').hidden = false; $('#aktifkan').hidden = true; }
  async function enable() {
    Sound.unlock(); const b = $('#aktifkan'); b.disabled = true;
    try {
      if (!perms && permsReady) await Promise.race([permsReady, new Promise((r) => setTimeout(r, 2500))]);
      if (perms && permState !== 'granted') await perms.request(['motion']); // jika diizinkan, halaman memuat ulang sendiri
      if (typeof DeviceMotionEvent === 'undefined') throw 0;
      if (DeviceMotionEvent.requestPermission && await DeviceMotionEvent.requestPermission() !== 'granted') throw 0;
      addEventListener('devicemotion', onMotion); await new Promise((r) => setTimeout(r, 1200));
      if (!motion) throw 0;
      ready(true);
    } catch (e) { b.disabled = false; noMotion(); }
  }
  function ready(m) { att.centre(); $('#hp-lurus').hidden = !m; show('hp-raket'); $('#hp-raket').classList.toggle('usap', !m); $('#hp-mode').textContent = m ? 'Ayunkan HP seperti raket' : 'Usap layar untuk memukul'; if (net) net.set({ ok: 1 }); jagaLayar(); render(); }
  $('#aktifkan').onclick = enable; $('#usap-saja').onclick = () => { Sound.unlock(); ready(false); };

  // --- usapan: selalu bisa, juga saat sensor aktif
  let g = null; const pad = $('#raket');
  pad.addEventListener('pointerdown', (e) => { Sound.unlock(); g = { x: e.clientX, y: e.clientY, t: e.timeStamp }; pad.setPointerCapture(e.pointerId); });
  pad.addEventListener('pointermove', (e) => { if (!g) return; const dx = e.clientX - g.x, dy = e.clientY - g.y, d = Math.hypot(dx, dy), dt = Math.max(8, e.timeStamp - g.t); if (d > 46) { const p = Math.min(1, Math.max(.2, d / dt / 2.4)), l = -dy / d * .9; g = null; if (S && (MINI[S.gk] || {}).lompat) { jump(++hop.n, p); return; } det.n++; send(det.n, Math.round(p * 100) / 100, Math.round(l * 100) / 100, sideAim(dx / d)); flash(p); Sound.whoosh(p); } else if (dt > 260) g = { x: e.clientX, y: e.clientY, t: e.timeStamp }; });
  for (const k of ['pointerup', 'pointercancel']) pad.addEventListener(k, () => { g = null; });

  // --- tampilan
  $('#pilih').innerHTML = CHARS.map((c, i) => `<button type="button" id="c-${c.id}" aria-label="${c.name}, ${c.kind}">${face(i)}<span>${c.name}</span></button>`).join('');
  [...$('#pilih').children].forEach((b, i) => { b.onclick = () => { char = i; Sound.unlock(); Sound.click(); net && net.set({ c: i }); render(); }; });
  $('#hp-foe').onclick = () => cmd('foe'); $('#hp-len').onclick = () => cmd('len'); $('#hp-aksi').onclick = () => { att.centre(); cmd('act'); };
  $('#hp-lurus').onclick = () => { att.centre(); Sound.click(); if (navigator.vibrate) navigator.vibrate(30); };
  $('#hp-sens').onclick = (e) => { const o = [[1, 'Normal'], [1.35, 'Peka'], [.75, 'Kuat']], i = (o.findIndex((x) => x[0] === det.sens) + 1) % 3; det.sens = o[i][0]; e.currentTarget.querySelector('b').textContent = o[i][1]; };
  const buzz = (p) => { if (navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} };

  function render() {
    if (!S) { $('#hp-aksi').disabled = true; root.dataset.slot = ''; return; }
    const me = net && net.id(), slot = Array.isArray(S.sl) ? S.sl.indexOf(me) : -1; root.dataset.slot = slot < 0 ? '' : slot;
    if (S.pt !== undefined && S.pt !== render.pt) { render.pt = S.pt; net.set({ pg: S.pt }); }
    if (slot < 0) { say(S.sl && S.sl.every(Boolean) ? 'Dua raket sudah penuh.' : 'Tersambung. Menunggu giliran…'); return; }
    say('Tersambung sebagai Pemain ' + (slot + 1)); $('#hp-siapa').textContent = 'Pemain ' + (slot + 1);
    const ch = Array.isArray(S.ch) ? S.ch[slot] : 0, lobby = S.ph === 'lobby'; if (render.ch !== ch) { render.ch = ch; $('#raket-wajah').innerHTML = face(ch); }
    [...$('#pilih').children].forEach((b, i) => b.setAttribute('aria-pressed', i === ch)); $('#hp-lobi').hidden = !lobby;
    const f = FOES[S.foe] || FOES[0]; $('#hp-foe b').textContent = S.duel ? 'Pemain ' + (2 - slot) : f.name + ' · ' + f.level; $('#hp-foe').disabled = !!S.duel; $('#hp-len b').textContent = MINI[S.gk] && MINI[S.gk].poin ? MINI[S.gk].poin[S.len] + ' poin' : (LENGTHS[S.len] || 1) + ' game';
    const D = MINI[S.gk] || MINI.tenis, mini = !D.raket; $('#hp-mode').textContent = !motion ? 'Usap layar untuk ' + (D.usap || 'memukul') : D.hpMode || (D.hp ? 'Ayunkan HP seperti raket' : ''); $('#hp-len').hidden = mini; $('#hp-foe').hidden = mini && !D.lawan; $('#hp-skor').hidden = lobby || mini; if (!lobby && !mini && Array.isArray(S.sc)) { $('#hp-skor b').textContent = `${S.sc[slot]} – ${S.sc[1 - slot]}`; $('#hp-skor span').textContent = D.poin ? '' : `Game ${S.gm[slot]}–${S.gm[1 - slot]}`; }
    const act = Array.isArray(S.act) ? S.act[slot] : ''; $('#hp-aksi').disabled = !act; $('#hp-aksi').textContent = act || (mini ? (D.hp ? D.hpAksi || 'Lihat layar' : D.nama + ' dimainkan lewat webcam') : D.poin ? 'Siap menerima kok' : 'Siap menerima bola');
    if (Array.isArray(S.bz) && S.bz[0] !== lastBz) { if (lastBz !== null && S.bz[1] === slot) { const k = S.bz[2]; if (k === 'hit') { buzz(40); Sound.hit(S.bz[3] || .5); } else if (k === 'win') { buzz([60, 50, 60, 50, 160]); Sound.cheer(true); } else if (k === 'lose') buzz(260); } lastBz = S.bz[0]; }
    if (Array.isArray(S.msg) && S.msg[0] !== lastMsg) { if (lastMsg !== null && S.msg[1] === slot) { const e = $('#hp-pesan'); e.textContent = S.msg[2]; e.classList.toggle('bagus', !!S.msg[3]); e.classList.remove('muncul'); void e.offsetWidth; e.classList.add('muncul'); } lastMsg = S.msg[0]; }
  }
  addEventListener('contextmenu', (e) => e.preventDefault());
}
if (typeof module !== 'undefined') module.exports = { SwingDetector, sideAim };
