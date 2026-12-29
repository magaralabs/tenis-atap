// Jaringan saraf kecil (MobileNetV2 0.35) yang melihat potongan gambar tangan: memegang sesuatu atau tidak, dan ke mana arah bendanya.
// Ditulis dalam JS biasa dan berjalan di proses terpisah, supaya gambar permainan tidak tersendat. Bobotnya di model/genggam.bin.
class Jaring {
  constructor(buf) {
    const n = new Uint32Array(buf, 0, 1)[0], H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))); let q = 4 + n; q += (4 - q % 4) % 4; const F = new Float32Array(buf, q, H.nf), I = new Int8Array(buf, q + H.nf * 4); let f = 0, i = 0;
    this.sz = H.sz; this.th = H.th; this.L = H.L.map((l) => { const W = new Float32Array(l.o * l.k); for (let o = 0; o < l.o; o++) { const s = F[f + o]; for (let k = 0; k < l.k; k++) W[o * l.k + k] = I[i++] * s; } const b = F.slice(f + l.o, f + 2 * l.o); f += 2 * l.o; return { ...l, W, b }; }); this.buf = {};
  }
  mem(k, n) { const b = this.buf[k]; return b && b.length === n ? b : (this.buf[k] = new Float32Array(n)); }
  // Titik demi titik: tiap keluaran = jumlah berbobot semua saluran masukan
  titik(x, l, k, hi) {
    const I = l.i, O = l.o, N = x.length / I, y = this.mem(k, N * O), W = l.W, b = l.b;
    for (let p = 0; p < N; p++) { const xi = p * I, yi = p * O; let o = 0;
      for (; o + 3 < O; o += 4) { let a = b[o], c = b[o + 1], d = b[o + 2], e = b[o + 3], w = o * I, w1 = w + I, w2 = w1 + I, w3 = w2 + I; for (let j = 0; j < I; j++) { const v = x[xi + j]; if (v !== 0) { a += v * W[w + j]; c += v * W[w1 + j]; d += v * W[w2 + j]; e += v * W[w3 + j]; } } y[yi + o] = a; y[yi + o + 1] = c; y[yi + o + 2] = d; y[yi + o + 3] = e; }
      for (; o < O; o++) { let a = b[o]; const w = o * I; for (let j = 0; j < I; j++) a += x[xi + j] * W[w + j]; y[yi + o] = a; } }
    if (hi) for (let j = 0; j < y.length; j++) { const v = y[j]; y[j] = v < 0 ? 0 : v > hi ? hi : v; } return y;
  }
  // Saringan 3x3 per saluran (dw) atau semua saluran (lapisan pertama)
  petak(x, l, k, n) {
    const s = l.s, O = l.o, I = l.i, m = s === 2 ? n >> 1 : n, pad = s === 2 ? 0 : 1, y = this.mem(k, m * m * O), W = l.W, b = l.b; for (let j = 0; j < y.length; j += O) y.set(b, j);
    for (let r = 0; r < m; r++) for (let c = 0; c < m; c++) { const yi = (r * m + c) * O; for (let u = 0; u < 3; u++) { const rr = r * s + u - pad; if (rr < 0 || rr >= n) continue; for (let v = 0; v < 3; v++) { const cc = c * s + v - pad; if (cc < 0 || cc >= n) continue; const xi = (rr * n + cc) * I, w = u * 3 + v; if (l.t === 'd') for (let o = 0, wi = w; o < O; o++, wi += 9) y[yi + o] += x[xi + o] * W[wi]; else for (let o = 0; o < O; o++) { let a = 0; const wo = o * 9 * I + w * I; for (let j = 0; j < I; j++) a += x[xi + j] * W[wo + j]; y[yi + o] += a; } } } }
    for (let j = 0; j < y.length; j++) { const v = y[j]; y[j] = v < 0 ? 0 : v > 6 ? 6 : v; } return y;
  }
  // d: RGBA; off: awal petak. Hasil: [nilai pegang, arah x, arah y, cos 2a, sin 2a]
  run(d, off) {
    let n = this.sz, x = this.mem('in', n * n * 3), res = null, A = null; for (let i = 0, j = off * 4; i < x.length; i += 3, j += 4) { x[i] = d[j] / 127.5 - 1; x[i + 1] = d[j + 1] / 127.5 - 1; x[i + 2] = d[j + 2] / 127.5 - 1; }
    const cat = []; this.L.forEach((l, k) => {
      if (l.h === 'qa') { cat.push([l, A]); return; } if (l.h === 'qb') { cat.push([l, x]); return; }
      if (l.h === 'f') { const P = cat.map(([q, z], c) => { const Y = this.titik(z, q, 'q' + c, 1e9), N = Y.length / q.o, R = this.mem('r' + c, Y.length); for (let p = 0; p < N; p++) for (let o = 0; o < q.o; o++) R[o * N + p] = Y[p * q.o + o]; return R; }); const J = this.mem('cat', P[0].length + P[1].length); J.set(P[0]); J.set(P[1], P[0].length); x = this.titik(J, l, 'f', 1e9); return; }
      if (l.h === 'o') { x = this.titik(x, l, 'o', 0); return; }
      if (l.a) res = x; if (l.t === 'p') x = this.titik(x, l, k, l.r ? 6 : 0); else { x = this.petak(x, l, k, n); if (l.s === 2) n >>= 1; }
      if (l.z) for (let j = 0; j < x.length; j++) x[j] += res[j]; if (l.A) A = x;
    });
    return Array.from(x);
  }
}

// Pengenal benda umum (EfficientDet-Lite0): apakah ada benda yang bisa dipegang di tengah potongan 320x320
class Mata {
  static BUKAN = new Set('person,tie,chair,bench,backpack,couch,bed,dog,cat,car,bird,horse,teddy bear,dining table,handbag,suitcase,boat,airplane,train,truck,bus,motorcycle,bicycle,sheep,cow,elephant,bear,zebra,giraffe,potted plant,tv,laptop,keyboard,toilet,sink,oven,refrigerator,clock,stop sign,traffic light,fire hydrant,parking meter,surfboard,snowboard,skis,skateboard,kite,microwave,toaster'.split(','));
  static async buat(dir) {
    const [L, r] = await Promise.all([import(dir + 'vision_bundle.mjs'), fetch(dir + 'efficientdet_lite0.tflite')]); if (!r.ok) throw new Error('unduh'); const m = new Mata();
    m.d = await L.ObjectDetector.createFromOptions({ wasmLoaderPath: dir + 'vision_wasm_internal.js', wasmBinaryPath: dir + 'vision_wasm_internal.wasm' }, { baseOptions: { modelAssetBuffer: new Uint8Array(await r.arrayBuffer()), delegate: 'CPU' }, runningMode: 'IMAGE', scoreThreshold: .06, maxResults: 20 }); return m;
  }
  // Hasil: [nilai, x, y tengah kotak, lebar, tinggi] dalam pecahan potongan, atau null
  lihat(img) {
    let best = null; for (const v of this.d.detect(img).detections) {
      const c = v.categories[0], b = v.boundingBox, x = b.originX / 320, y = b.originY / 320, w = b.width / 320, h = b.height / 320; if (Mata.BUKAN.has(c.categoryName) || Math.max(w, h) < .14 || Math.max(w, h) > .85) continue;
      if (Math.hypot(Math.max(x - .5, 0, .5 - x - w), Math.max(y - .5, 0, .5 - y - h)) > .1) continue; if (!best || c.score > best[0]) best = [c.score, x + w / 2, y + h / 2, w, h, c.categoryName];
    } return best;
  }
}
if (typeof module !== 'undefined') module.exports = { Jaring, Mata };
else if (typeof document === 'undefined') {
  let J = null, x = null, M = null;
  onmessage = ({ data: d }) => {
    if (d.mata) return void Mata.buat(d.mata).then((m) => { m.lihat(new OffscreenCanvas(320, 320)); M = m; postMessage({ siap: 1 }); }).catch((e) => postMessage({ gagal: String((e && e.message) || e) }));
    if (d.lihat) { const t = performance.now(); let r = null; try { r = M.lihat(d.lihat); } catch { /* dianggap tidak terlihat */ } d.lihat.close(); return postMessage({ id: d.id, r, ms: performance.now() - t }); }
    try {
      if (d.model) { J = new Jaring(d.model); const c = new OffscreenCanvas(J.sz, J.sz * 4); x = c.getContext('2d', { willReadFrequently: true }); if (!x) throw new Error('kanvas'); J.run(new Uint8ClampedArray(J.sz * J.sz * 4), 0); return postMessage({ siap: 1, th: J.th }); }
      const t = performance.now(), s = J.sz; x.drawImage(d.b, 0, 0); d.b.close(); const px = x.getImageData(0, 0, s, s * d.n).data, L = []; for (let i = 0; i < d.n; i++) L.push(J.run(px, i * s * s)); postMessage({ id: d.id, L, ms: performance.now() - t });
    } catch (e) { postMessage(d.model ? { gagal: String((e && e.message) || e) } : { id: d.id, L: [] }); }
  };
}
