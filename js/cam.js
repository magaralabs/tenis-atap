// Webcam sebagai raket: melacak lengan satu atau dua orang (MediaPipe Pose, berjalan di perangkat ini).
// Orang yang tampak di kiri layar (gambar dicerminkan) menjadi indeks 0, yang di kanan indeks 1.
if (typeof sideAim === 'undefined' && typeof require === 'function') globalThis.sideAim = require('./phone.js').sideAim;
if (typeof BodyRig === 'undefined' && typeof require === 'function') globalThis.BodyRig = require('./rig.js').BodyRig;
const camLen = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Satu pemain. Semua jarak dalam satuan lebar bahu, supaya tidak tergantung jauhnya dari kamera.
class ArmSwing {
  // main: tangan yang memegang raket (1 = kanan, 0 = kiri). Tangan satunya melempar bola saat servis.
  constructor(emit, toss) { this.emit = emit; this.toss = toss || (() => {}); this.main = 1; this.n = Math.floor(Math.random() * 1e6); this.sens = 1; this.reset(); }
  reset() { this.h = [[], []]; this.oh = []; this.tossOk = false; this.tossN = 0; this.unit = 0; this.armed = true; this.at = -9; this.cur = null; this.up = 0; this.seen = false; this.speed = 0; }
  // t detik; p: titik pose dengan x sudah dikali rasio gambar; kiri-kanan tidak penting di sini
  push(t, p) {
    const ls = p[11], rs = p[12], ok = ls.v > .5 && rs.v > .5; this.seen = ok; if (!ok) { this.h = [[], []]; this.up = 0; return; }
    const mid = { x: (ls.x + rs.x) / 2, y: (ls.y + rs.y) / 2 }, hip = p[23].v > .5 && p[24].v > .5 ? { x: (p[23].x + p[24].x) / 2, y: (p[23].y + p[24].y) / 2 } : null;
    // Saat badan berputar, bahu terlihat menyempit; panjang badan menahan satuannya.
    const u = Math.max(camLen(ls, rs), hip ? camLen(mid, hip) * .6 : 0, .02); this.unit = this.unit ? Math.max(u, this.unit * .985) : u;
    let best = null;
    this.lift(t, p[this.main ? 15 : 16], mid.y);
    [15, 16].forEach((k, i) => {
      if (i !== this.main) return;
      const w = p[k], h = this.h[i]; if (w.v < .25) { h.length = 0; return; }
      h.push({ t, x: (w.x - mid.x) / this.unit, y: (w.y - mid.y) / this.unit, z: w.z === undefined ? 0 : w.z }); while (h.length > 2 && t - h[0].t > .22) h.shift();
      const n = h.length; if (n < 2) return; const a = h[n - 1], b = h[n - 2], c = h[n - 3], d1 = Math.max(.008, a.t - b.t); let s = camLen(a, b) / d1, from = b;
      // Dua langkah searah: satu titik yang salah lacak tidak dihitung sebagai ayunan.
      if (c && a.t - c.t < .16) { const d2 = Math.max(.008, b.t - c.t), s2 = camLen(b, c) / d2, dot = (a.x - b.x) * (b.x - c.x) + (a.y - b.y) * (b.y - c.y); s = dot > 0 && s2 > Math.max(1.4, s * .12) && s > Math.max(1.4, s2 * .12) && s < 60 ? camLen(a, c) / (a.t - c.t) : 0; from = c; } else if (d1 < .055) s = 0;
      if (!best || s > best.s) best = { s: s && Math.hypot(s, .5 * (a.z - from.z) / (a.t - from.t)), i, dx: a.x - from.x, dy: a.y - from.y, dz: a.z - from.z, sx: a.x - b.x, sy: a.y - b.y, sz: a.z - b.z };
    });
    const s = (best ? best.s : 0) * this.sens; this.speed = s;
    if (this.cur) { const c = this.cur; c.s = Math.max(c.s, s); if (best && s && best.i === c.i) { c.dx += best.sx; c.dy += best.sy; c.dz += best.sz; } const e = t - this.at, end = e > .2 || s < c.s * .7; if (e > .06) { this.emit(this.n, this.power(c.s), this.loft(c), true, this.dir(c)); if (end) this.cur = null; } }
    else if (this.armed && s > 6.5) { this.armed = false; this.at = t; this.n++; this.cur = { ...best, s }; this.emit(this.n, this.power(s), this.loft(best), false, this.dir(best)); }
    else if (!this.armed && t - this.at > .38 && s < 3.4) this.armed = true;
    const top = p[0].y - this.unit * .15; this.up = p[15].v > .4 && p[16].v > .4 && p[15].y < top && p[16].y < top ? (this.up || t) : 0;
  }
  // Lemparan: tangan yang bebas naik cukup cepat dari sekitar perut sampai setinggi bahu.
  lift(t, w, sy) {
    const h = this.oh; if (w.v < .3) { h.length = 0; this.tossN = 0; return; } const y = (w.y - sy) / this.unit; h.push({ t, y }); while (t - h[0].t > .42) h.shift();
    if (y > .7) this.tossOk = true; const rise = Math.max(...h.map((q) => q.y)) - y; this.tossN = this.tossOk && y < .45 && rise > .8 ? this.tossN + 1 : 0;
    if (this.tossN >= 2) { this.tossOk = false; this.tossN = 0; this.toss(); }
  }
  // Tangan ke kiri = bola ke kiri; mendorong ke depan atau ke atas = lurus.
  dir(b) { return sideAim(b.dx / (Math.hypot(b.dx, b.dy, b.dz) || 1)); }
  power(s) { return Math.round(Math.min(1, Math.max(.08, (s - 5) / 15)) * 100) / 100; }
  loft(b) { const r = -b.dy / (Math.hypot(b.dx, b.dy, b.dz) || 1); return Math.round(Math.sign(r) * Math.min(1, Math.max(0, (Math.abs(r) - .4) / .45)) * 100) / 100; }
}

// Kesalahan di permainan tetap dilaporkan, tetapi tidak boleh menghentikan pembaca badan
const camAman = (o) => Object.fromEntries(Object.entries(o).map(([k, f]) => [k, typeof f !== 'function' ? f : (...a) => { try { return f(...a); } catch (e) { setTimeout(() => { throw e; }); } }]));
class CamInput {
  constructor(o) { o = camAman(o); this.o = o; this.people = 1; this.tracks = [0, 1].map((i) => ({ x: null, at: -9, arm: new ArmSwing((n, p, l, f, d) => o.onSwing(i, n, p, l, f, d), () => o.onToss && o.onToss(i)), body: new BodyRig(), move: new BodyMove((k, d) => o.onMove && o.onMove(i, k, d)), pukul: new BacaPukul((d) => o.onMove && o.onMove(i, 'pukul', d)), rig: null, rigAt: 0, acted: false })); this.on = false; this.lag = .12; this.salah = 0; this.cost = []; this.canvas = null; this.tinju = false; }
  get dir() { return new URL('vendor/mediapipe/', document.baseURI).href; }
  hand(i, main) { const a = this.tracks[i].arm; a.main = main; a.h = [[], []]; a.oh = []; a.tossOk = false; }
  // Sendi pemain i yang terbaru, atau null jika sudah basi. Dari kamera HP lebih sabar, karena Wi-Fi bisa tersendat sebentar
  live(i) { const k = this.tracks[i]; return this.on && k.rig && performance.now() - k.rigAt < (this.jauh ? 700 : 400) ? k.rig : null; }
  // Permainan pedang juga mengamati benda di tangan. Pembacanya baru diunduh saat pertama dipakai.
  pegang(on) { if (!on) { if (this.benda && this.benda.on) this.benda.stop(); return; } if (!this.benda) this.benda = new Pengamat(this.tracks); if (!this.benda.on) this.benda.start().then(() => { this.benda.gagal = false; }).catch(() => { this.benda.gagal = true; }); }
  sens(v) { this.tracks.forEach((t) => { t.arm.sens = v; }); }

  // muka: 'user' kamera depan, 'environment' kamera belakang (di HP)
  async start(people, muka = 'user') {
    this.people = people;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('tidak-ada');
    if (!this.video) { const v = this.video = document.createElement('video'); v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.style.cssText = 'position:fixed;left:0;top:0;width:2px;height:2px;opacity:.01;pointer-events:none'; document.body.append(v); } // Safari di iPhone hanya memutar video yang ada di halaman
    await this.ganti(muka); try { await this.load(); } catch (e) { this.stop(); throw e; }
    this.on = true; this.tick(this.sesi = (this.sesi || 0) + 1);
  }
  // Membuka kamera, atau berpindah kamera saat sedang dipakai
  async ganti(muka) {
    if (this.stream) this.stream.getTracks().forEach((t) => t.stop()); this.tracks.forEach((t) => { t.x = null; t.arm.reset(); });
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 60, min: 15 }, facingMode: muka } });
    const v = this.video, s = this.stream; v.srcObject = s; await v.play(); s.getVideoTracks()[0].addEventListener('ended', () => this.on && this.stream === s && this.o.onEnd());
  }
  // Unduh lebih dulu agar kemajuan terlihat; pustaka lalu memakainya dari cache.
  async load() {
    if (this.pose) return this.pose.setOptions({ numPoses: this.people });
    const files = ['vision_wasm_internal.wasm', 'pose_landmarker_lite.task'], total = 19.6e6; let got = 0, model;
    for (const f of files) { const r = await fetch(this.dir + f); if (!r.ok) throw new Error('unduh'); const rd = r.body.getReader(), parts = []; for (;;) { const { done, value } = await rd.read(); if (done) break; got += value.length; if (f.endsWith('.task')) parts.push(value); this.o.onLoad(Math.min(99, Math.round(got / total * 100))); } if (parts.length) model = new Uint8Array(await new Blob(parts).arrayBuffer()); }
    this.lib = await import(this.dir + 'vision_bundle.mjs'); this.model = model;
    try { await this.make('GPU'); } catch (e) { await this.make('CPU'); }
  }
  async make(delegate) {
    const old = this.pose; this.delegate = delegate; this.cost = []; this.pose = null;
    this.pose = await this.lib.PoseLandmarker.createFromOptions({ wasmLoaderPath: this.dir + 'vision_wasm_internal.js', wasmBinaryPath: this.dir + 'vision_wasm_internal.wasm' }, { baseOptions: { modelAssetBuffer: this.model.slice(), delegate }, runningMode: 'VIDEO', numPoses: this.people, minPoseDetectionConfidence: .5, minTrackingConfidence: .4, minPosePresenceConfidence: .4 });
    if (old) old.close();
  }
  async setPeople(n) { this.people = n; this.tracks.forEach((t) => { t.x = null; t.arm.reset(); }); if (this.pose) await this.pose.setOptions({ numPoses: n }); }
  stop() { this.on = false; if (this.stream) this.stream.getTracks().forEach((t) => t.stop()); this.stream = null; if (this.video) this.video.srcObject = null; this.tracks.forEach((t) => { t.x = null; t.arm.reset(); }); }

  tick(sesi) {
    if (!this.on || sesi !== this.sesi) return; const v = this.video, next = (f) => (v.requestVideoFrameCallback ? v.requestVideoFrameCallback(f) : requestAnimationFrame(() => f(performance.now(), {})));
    next((now, meta) => {
      if (!this.on || sesi !== this.sesi) return;
      if (this.pose && v.videoWidth) {
        const t0 = performance.now(), t = t0 <= this.last ? this.last + 1 : t0; this.last = t; let r = null;
        try { r = this.pose.detectForVideo(v, t); this.salah = 0; } catch (e) { r = null; if (++this.salah === 8 && this.delegate === 'GPU') this.make('CPU').catch(() => {}); }
        const end = performance.now(), age = meta && meta.captureTime ? (end - meta.captureTime) / 1000 : .06 + (end - t0) / 1000; this.lag += (Math.min(.17, Math.max(.05, age + .035)) - this.lag) * .1;
        const ts = (meta && meta.mediaTime) || t0 / 1000; if (r) { this.read(r.landmarks, r.worldLandmarks, ts, v.videoWidth / v.videoHeight); if (this.benda && this.benda.on) this.benda.frame(v, ts, this.people); if (this.o.onRaw) this.o.onRaw(r, ts, v.videoWidth / v.videoHeight, age); }
        this.cost.push(end - t0); if (this.delegate === 'GPU' && this.cost.length === 24) { const m = this.cost.slice(8).sort((a, b) => a - b)[8]; if (m > 45) this.make('CPU').catch(() => {}); }
        this.paint();
      }
      this.tick(sesi);
    });
  }

  // Kedalaman (z) diambil dari koordinat meter, dibagi lebar bahu rata-rata, relatif ke bahu.
  read(list, world, t, asp) {
    const ps = list.map((l, j) => l.map((q, n) => ({ x: (1 - q.x) * asp, y: q.y, z: world && world[j] ? (world[j][n].z - (world[j][11].z + world[j][12].z) / 2) / .36 : 0, v: q.visibility === undefined ? 1 : q.visibility }))).map((p, j) => ({ p, world: world && world[j], x: (p[11].x + p[12].x) / 2, w: camLen(p[11], p[12]) }));
    const T = this.tracks.slice(0, this.people), hit = [null, null]; for (const k of T) if (t - k.at > 1 || t < k.at) k.x = null;
    if (this.people === 1) { ps.sort((a, b) => (T[0].x === null ? b.w - a.w : Math.abs(a.x - T[0].x) - Math.abs(b.x - T[0].x))); hit[0] = ps[0] || null; }
    else { ps.sort((a, b) => a.x - b.x); const [A, B] = T;
      if (ps.length > 1) { hit[0] = ps[0]; hit[1] = ps[1]; }
      else if (ps.length) { const q = ps[0], da = A.x === null ? 1e9 : Math.abs(q.x - A.x), db = B.x === null ? 1e9 : Math.abs(q.x - B.x); hit[da === db ? (q.x < asp / 2 ? 0 : 1) : da < db ? 0 : 1] = q; } }
    T.forEach((k, i) => {
      const q = hit[i]; if (!q) { if (t - k.at > .3) { k.arm.seen = false; k.arm.up = 0; k.arm.h = [[], []]; } k.p = null; return; }
      k.x = q.x; k.at = t; k.p = q.p; k.asp = asp; k.arm.push(t, q.p); if (k.arm.seen) { k.move.push(t, q.p); if (this.tinju) k.pukul.push(t, q.p); k.rig = k.body.push(t, q.p, q.world, k.arm.main); k.rigAt = performance.now(); } k.hold = k.arm.up ? Math.min(1, (t - k.arm.up) / .9) : 0;
      if (k.hold >= 1 && !k.acted) { k.acted = true; this.o.onAct(i); } else if (!k.hold) k.acted = false;
    });
    this.o.onSeen(T.map((k) => k.arm.seen));
  }

  paint() {
    // Gambar tegak (HP berdiri) diberi tepi supaya kotaknya tetap mendatar. Dari kamera HP tidak ada gambar, hanya kerangka badan
    const c = this.canvas; if (!c) return; const v = this.jauh ? null : this.video, asp = v ? v.videoWidth / v.videoHeight : this.asp, x = c.getContext('2d'), H = Math.round(c.width / Math.max(asp, 4 / 3)), W = Math.min(c.width, H * asp), ox = (c.width - W) / 2; if (c.height !== H) c.height = H;
    x.setTransform(1, 0, 0, 1, 0, 0); if (ox || !v) { x.fillStyle = '#0a3b43'; x.fillRect(0, 0, c.width, H); } x.translate(ox, 0); if (v) { x.save(); x.translate(W, 0); x.scale(-1, 1); x.drawImage(v, 0, 0, W, H); x.restore(); } else { x.fillStyle = '#14626a'; x.fillRect(0, 0, W, H); } if (this.people === 2) { x.fillStyle = '#ffffffb0'; x.fillRect(W / 2 - 1, 0, 2, H); }
    this.tracks.slice(0, this.people).forEach((k, i) => {
      if (!k.p) return; const P = (n) => [k.p[n].x / k.asp * W, k.p[n].y * H], col = ['#2fd6cb', '#ff6a5c'][i]; x.lineCap = x.lineJoin = 'round';
      if (!v) { const r = Math.max(8, Math.hypot(P(7)[0] - P(8)[0], P(7)[1] - P(8)[1]) * .8), at = P(0); x.lineWidth = 5; x.strokeStyle = '#fff3d3'; x.beginPath(); x.arc(at[0], at[1], r, 0, 7); for (const L of [[11, 23, 25, 27], [12, 24, 26, 28], [23, 24]]) { let up = false; for (const n of L) { if (k.p[n].v < .4) { up = false; continue; } if (up) x.lineTo(...P(n)); else x.moveTo(...P(n)); up = true; } } x.stroke(); }
      for (const [w, s] of [[9, '#0a3b43'], [5, col]]) { x.lineWidth = w; x.strokeStyle = s; x.beginPath(); [[15, 13, 11, 12, 14, 16]].forEach((a) => a.forEach((n, j) => (j ? x.lineTo(...P(n)) : x.moveTo(...P(n))))); x.stroke(); }
      for (const n of [15, 16]) { const [a, b] = P(n); x.beginPath(); x.arc(a, b, k.arm.speed > 6.5 ? 14 : 8, 0, 7); x.fillStyle = k.arm.speed > 6.5 ? '#ffd23f' : col; x.fill(); }
      if (this.benda && this.benda.on) this.benda.g[i].forEach((g) => { const h = g.h[g.h.length - 1]; if (!h || g.a === null) return; const X = h.g[0] / k.asp * W, Y = h.g[1] * H, l = h.u * H * .95, z = W / 320; x.setLineDash(g.ada ? [] : [5 * z, 7 * z]); for (const [w, s] of [[9 * z, '#0a3b43'], [5 * z, g.ada ? '#ffd23f' : '#ffffffb0']]) { x.lineWidth = w; x.strokeStyle = s; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + Math.cos(g.a) * l, Y - Math.sin(g.a) * l); x.stroke(); } x.setLineDash([]); });
      const [hx, hy] = P(0); x.font = '700 17px Figtree, sans-serif'; x.textAlign = 'center'; const s = 'P' + (i + 1), y = Math.max(20, hy - 34); x.fillStyle = '#0a3b43'; x.fillRect(hx - 17, y - 16, 34, 22); x.fillStyle = col; x.fillText(s, hx, y + 1);
      if (k.hold) { x.fillStyle = '#ffd23f'; x.fillRect(0, i ? H - 7 : H - 7, W * k.hold, 7); }
    });
  }
}
if (typeof module !== 'undefined') module.exports = { ArmSwing, CamInput };
