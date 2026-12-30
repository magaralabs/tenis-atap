// Kamera HP: HP membaca badan pemain dari kameranya, lalu mengirim titik-titik badannya (bukan video) ke TV atau laptop.
// Layar penerima memperlakukannya persis seperti webcam sendiri, jadi semua game webcam bisa dimainkan tanpa webcam di layar itu.
const PAKET = { kepala: 16, titik: 33 * 6, tangan: 10, a: 16384, b: 8192 };

// Satu gambar: waktu kamera (f64), rasio x10000, umur ms, jumlah orang, tanda; lalu x y v (skala a) dan x y z meter (skala b) tiap titik
function bungkusPose(list, world, ts, asp, umur, benda) {
  const n = Math.min(2, list.length), g = benda && benda.on ? benda.g : null, buf = new ArrayBuffer(PAKET.kepala + 2 * (n * PAKET.titik + (g ? 2 * (2 * PAKET.tangan + 1) : 0))), h = new DataView(buf), q = new Int16Array(buf, PAKET.kepala);
  h.setFloat64(0, ts, true); h.setUint16(8, Math.min(65535, Math.round(asp * 10000)), true); h.setUint16(10, Math.min(2000, Math.max(0, Math.round(umur * 1000))), true); h.setUint8(12, n); h.setUint8(13, (g ? 1 : 0) | (benda && benda.gagal ? 2 : 0) | (benda && benda.muat ? 4 : 0));
  let k = 0; const put = (v, s) => { q[k++] = Math.max(-32767, Math.min(32767, Math.round((v || 0) * s))); };
  for (let j = 0; j < n; j++) for (let i = 0; i < 33; i++) { const p = list[j][i], w = world && world[j] ? world[j][i] : { x: 0, y: 0, z: 0 }; put(p.x, PAKET.a); put(p.y, PAKET.a); put(p.visibility === undefined ? 1 : p.visibility, PAKET.a); put(w.x, PAKET.b); put(w.y, PAKET.b); put(w.z, PAKET.b); }
  if (g) g.forEach((T, i) => { for (const G of T) { const o = G.h[G.h.length - 1], d = G.arah; put(o ? 1 : 0, 1); put(G.ada ? 1 : 0, 1); put(G.e, PAKET.b); put(G.a === null ? Math.PI / 2 : G.a, PAKET.b); for (const v of d) put(v, PAKET.b); put(o ? o.g[0] : 0, PAKET.b); put(o ? o.g[1] : 0, PAKET.b); put(o ? o.u : 0, PAKET.b); } put(benda.dekat[i], PAKET.b); });
  return buf;
}
function bukaPose(buf) {
  if (!(buf instanceof ArrayBuffer) || buf.byteLength < PAKET.kepala) return null; const h = new DataView(buf), n = h.getUint8(12), f = h.getUint8(13), ts = h.getFloat64(0, true), asp = h.getUint16(8, true) / 10000;
  if (n > 2 || !Number.isFinite(ts) || asp < .2 || asp > 5 || buf.byteLength !== PAKET.kepala + 2 * (n * PAKET.titik + (f & 1 ? 2 * (2 * PAKET.tangan + 1) : 0))) return null;
  const q = new Int16Array(buf, PAKET.kepala), list = [], world = []; let k = 0; const get = (s) => q[k++] / s;
  for (let j = 0; j < n; j++) { const L = [], W = []; for (let i = 0; i < 33; i++) { L.push({ x: get(PAKET.a), y: get(PAKET.a), visibility: get(PAKET.a) }); W.push({ x: get(PAKET.b), y: get(PAKET.b), z: get(PAKET.b) }); } list.push(L); world.push(W); }
  let tangan = null; if (f & 1) tangan = [0, 1].map(() => { const T = [0, 1].map(() => { const o = get(1), ada = !!get(1), e = get(PAKET.b), a = get(PAKET.b), arah = [get(PAKET.b), get(PAKET.b), get(PAKET.b)], g = [get(PAKET.b), get(PAKET.b)], u = get(PAKET.b); return { ada, e, a, arah, h: o ? [{ g, u }] : [] }; }); return { T, dekat: get(PAKET.b) }; });
  return { ts, asp, umur: h.getUint16(10, true) / 1000, list, world, tangan, gagal: !!(f & 2), muat: !!(f & 4) };
}

// Benda di tangan (Pedang Atap) yang sudah dibaca di HP
class BendaJauh {
  constructor() { this.on = false; this.stop(); }
  stop() { this.on = false; this.gagal = false; this.muat = true; this.dekat = [0, 0]; this.g = [0, 1].map(() => [0, 1].map(() => ({ ada: false, e: 0, a: null, arah: [0, 1, 0], h: [] }))); }
  isi(d) { this.gagal = d.gagal; this.muat = d.muat || !d.tangan; if (d.tangan) d.tangan.forEach((q, i) => { this.g[i] = q.T; this.dekat[i] = q.dekat; }); }
  of(i) { return { t: this.g[i].map((g) => ({ ada: g.ada, e: g.e, d: g.arah })), satu: this.dekat[i] > .6 }; }
}

// Pengganti CamInput di layar: gambarnya datang dari HP
class CamJauh extends CamInput {
  constructor(o) { super(o); this.jauh = true; this.asp = 4 / 3; this.akhir = -1; this.rtt = .02; }
  async start(people) { this.people = people; this.akhir = -1; this.on = true; }
  async setPeople(n) { this.people = n; this.tracks.forEach((t) => { t.x = null; t.arm.reset(); }); }
  pegang(on) { if (!on) { if (this.benda && this.benda.on) this.benda.stop(); return; } if (!this.benda) this.benda = new BendaJauh(); this.benda.on = true; }
  terima(buf) {
    if (!this.on) return; const d = bukaPose(buf); if (!d) return;
    if (d.ts <= this.akhir && d.ts > this.akhir - 3) return; // datang terlambat: gambar yang lebih baru sudah dipakai
    this.akhir = d.ts; this.asp = d.asp; this.lag += (Math.min(.25, Math.max(.05, d.umur + this.rtt / 2 + .035)) - this.lag) * .1; this.cost.push(0); if (this.cost.length > 600) this.cost.splice(0, 300);
    if (this.benda && this.benda.on) this.benda.isi(d); this.read(d.list, d.world, d.ts, d.asp); this.paint();
  }
}

// Halaman HP yang menjadi kamera, sekaligus kendali jarak jauh untuk memilih game
async function kamApp(kode) {
  const $ = (q) => document.querySelector(q), root = $('#hp'); root.hidden = false; document.documentElement.classList.add('is-hp'); for (const s of root.querySelectorAll(':scope > section')) s.hidden = s.id !== 'hp-kam';
  let net = null, S = null, layar = null, cam = null, sibuk = false, muka = 'user', cmdN = Math.floor(Math.random() * 1e6), henti, terlihat = 0;
  const say = (t) => { $('#hp-status').textContent = t; }, teks = (t) => { $('#kam-teks').textContent = t; }, on = () => !!(cam && cam.on), cmd = (c, v = 0) => { Sound.unlock(); Sound.click(); if (net) net.set({ cm: [++cmdN, c, v] }); };
  const lain = () => !!(S && S.kid && net && S.kid !== net.id());
  $('#kam-game').innerHTML = Object.entries(MINI).map(([id, m]) => `<option value="${id}">${m.nama}</option>`).join('');

  const petunjuk = () => {
    if (lain()) return teks('Layar ini sudah memakai kamera HP lain. Matikan yang itu dulu.');
    if (!on()) return teks('Kamera HP ini akan membaca gerak badanmu. Videonya tidak dikirim, hanya titik-titik badannya.');
    const n = S ? S.org : 1; teks(terlihat >= n ? (S && S.ph === 'play' ? 'Sedang main.' : 'Terlihat! Taruh HP, lalu angkat kedua tangan untuk mulai.') : n > 1 ? (terlihat ? 'Baru satu orang terlihat. Berdiri berdampingan, HP mendatar.' : 'Sandarkan HP mendatar di dekat layar, lalu berdiri berdampingan 2–3 meter di depannya.') : 'Sandarkan HP di dekat layar, lalu mundur 2–3 meter sampai badanmu masuk gambar.');
  };
  function atur() {
    if (S && henti !== undefined && S.henti !== henti && on()) mati(); if (S) henti = S.henti;
    if (S && cam) { if (cam.pose && cam.people !== S.org) cam.setPeople(S.org).catch(() => {}); cam.pegang(!!S.bd && on()); }
    say(!S ? 'Mencari layar ' + kode + '…' : 'Tersambung ke layar ' + kode); $('#kam-nyala').hidden = on(); $('#kam-nyala').disabled = !S || sibuk || lain(); $('#kam-cermin').hidden = !on(); $('#kam-siluet').style.display = on() ? 'none' : ''; $('#kam-kendali').hidden = !S || lain(); $('#kam-balik').hidden = !on(); $('#kam-balik b').textContent = muka === 'user' ? 'Depan' : 'Belakang';
    if (S) { const D = MINI[S.gk] || MINI.tenis, main = S.ph === 'play'; if (document.activeElement !== $('#kam-game')) $('#kam-game').value = S.gk; $('#kam-orang b').textContent = (S.org || 1) + ' orang'; $('#kam-orang').disabled = main; $('#kam-foe').hidden = S.org > 1 || !(D.lawan || D.raket); $('#kam-foe').disabled = main; const f = FOES[S.foe] || FOES[0]; $('#kam-foe b').textContent = f.name + ' · ' + f.level; const b = $('#kam-aksi'); b.textContent = main ? 'Kembali ke lobi' : (Array.isArray(S.act) && S.act[0]) || 'Mulai main'; b.disabled = !main && !on(); }
    petunjuk();
  }
  function mati() { if (cam) { cam.pegang(false); cam.stop(); } if (net) net.set({ kam: 1 }); }
  async function nyala() {
    if (sibuk || on()) return; Sound.unlock(); sibuk = true; $('#kam-nyala').disabled = true; teks('Meminta izin kamera…');
    if (!cam) { cam = new CamInput({ onSwing() {}, onAct() {}, onSeen(s) { const n = s.filter(Boolean).length; if (n !== terlihat) { terlihat = n; petunjuk(); } }, onLoad: (p) => teks('Memuat pelacak gerak… ' + p + '%'), onEnd() { mati(); atur(); }, onRaw(r, ts, asp, umur) { if (net && net.kirim) net.kirim(bungkusPose(r.landmarks, r.worldLandmarks, ts, asp, umur, cam.benda)); } }); cam.canvas = $('#kam-cermin'); }
    let salah = ''; try { await cam.start(S ? S.org : 1, muka); net.set({ kam: 2 }); jagaLayar(); } catch (e) { salah = { NotAllowedError: 'Kamera belum diizinkan. Izinkan kamera untuk halaman ini, lalu coba lagi.', NotFoundError: 'Kamera tidak ditemukan di HP ini.', NotReadableError: 'Kamera sedang dipakai aplikasi lain. Tutup aplikasinya, lalu coba lagi.' }[e.name] || 'Kamera tidak bisa dipakai di sini. Buka tautan ini lewat Chrome atau Safari.'; }
    sibuk = false; terlihat = 0; atur(); if (salah) teks(salah);
  }
  $('#kam-nyala').onclick = nyala; $('#kam-aksi').onclick = () => cmd(S && S.ph === 'play' ? 'lobi' : 'act'); $('#kam-orang').onclick = () => cmd('org', S && S.org > 1 ? 1 : 2); $('#kam-foe').onclick = () => cmd('foe'); $('#kam-game').onchange = (e) => { cmd('game', e.target.value); e.target.blur(); };
  $('#kam-balik').onclick = async () => { if (sibuk || !on()) return; sibuk = true; Sound.click(); const b = muka === 'user' ? 'environment' : 'user'; try { await cam.ganti(b); muka = b; } catch (e) { teks('Kamera itu tidak bisa dibuka.'); try { await cam.ganti(muka); } catch (x) { mati(); } } sibuk = false; atur(); };
  document.addEventListener('visibilitychange', () => { if (!document.hidden && on() && cam.video) cam.video.play().catch(() => {}); });
  addEventListener('contextmenu', (e) => e.preventDefault());

  atur();
  if (NET.inClaude()) { say('Kamera HP hanya bisa dipakai di alamat aslinya.'); $('#kam-nyala').disabled = true; return; }
  try { net = await openNet({ code: kode, role: 'hp', awal: { kam: 1 }, cepat: true, onPeer(id, s) { if (s.r !== 'ly') return; layar = id; S = s; if (s.pt !== undefined && s.pt !== atur.pt) { atur.pt = s.pt; net.set({ pg: s.pt }); } atur(); }, onLeave(id) { if (id === layar) { S = null; layar = null; henti = undefined; atur(); } }, onLink(ok, why) { if (!ok) say(why === 'kode' ? 'Layar ' + kode + ' tidak ditemukan. Cek kodenya di TV.' : 'Koneksi terputus. Menyambung lagi…'); } }); }
  catch (e) { say('Tidak bisa tersambung. Cek internet, lalu muat ulang halaman ini.'); }
}
if (typeof module !== 'undefined') module.exports = { bungkusPose, bukaPose };
