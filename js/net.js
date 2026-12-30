// Koneksi HP <-> layar. Dua jalur dengan antarmuka yang sama:
//  - di dalam claude.ai  : kapabilitas `room`
//  - di hosting biasa    : WebRTC lewat PeerJS (HP langsung ke layar)
// Tiap sisi menyimpan satu objek state utuh; yang dikirim selalu state absolut.
//
// const net = await openNet({code, role, onPeer(id,state), onLeave(id), onLink(bool)})
// net.set(patch) · net.id() · net.kind · net.kirim(buf)
// awal: isi state pertama. cepat: buka juga jalur cepat tanpa urutan untuk titik badan dari kamera HP (onFrame(id, buf) di layar)
const NET = {
  PEERJS: 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js',
  PREFIX: 'tenis-atap-',
  inClaude: () => !!(window.claude && window.claude.use),
};

function loadScript(src) {
  return new Promise((ok, no) => {
    const s = document.createElement('script');
    s.src = src; s.onload = ok; s.onerror = () => no(new Error('gagal memuat ' + src));
    document.head.append(s);
  });
}

async function openNet(o) {
  if (NET.inClaude()) {
    const room = await window.claude.use('room');
    if (!room) throw new Error('room');
    return roomNet(room, o);
  }
  return peerNet(o);
}

async function roomNet(lobby, o) {
  let r = lobby;
  try { r = await lobby.join('meja-' + o.code); } catch (e) { /* pakai ruang bersama, disaring dengan kode */ }
  const fresh = (p) => !p.sameTab && p.presence && p.presence.r && p.presence.k === o.code && p.presence.r !== o.role;
  const known = new Set();
  r.onPeers(({ peers }) => {
    const now = new Set();
    for (const p of peers) if (fresh(p)) { now.add(p.peer); known.add(p.peer); o.onPeer(p.peer, p.presence); }
    for (const id of [...known]) if (!now.has(id)) { known.delete(id); o.onLeave(id); }
  }, () => o.onLink(false));
  r.onConnection((c) => o.onLink(c), () => {});
  r.presence({ r: o.role, k: o.code }).catch(() => {});
  return {
    kind: 'room',
    id: () => (r.peers().find((p) => p.sameTab) || {}).peer,
    set: (patch) => { r.presence(patch).catch(() => {}); },
  };
}

// HP tanpa kode: cari layar yang sedang terbuka di halaman yang sama (hanya di claude.ai)
async function findScreens(cb) {
  if (!NET.inClaude()) return;
  const room = await window.claude.use('room');
  if (room) room.onPeers(({ peers }) => cb(peers.filter((p) => !p.sameTab && typeof (p.presence || {}).ly === 'string').map((p) => p.presence.ly)), () => {});
}
async function announceScreen(code) {
  if (!NET.inClaude()) return;
  const room = await window.claude.use('room');
  if (room) room.presence({ ly: code }).catch(() => {});
}

async function peerNet(o) {
  await loadScript(NET.PEERJS);
  const mine = { r: o.role, k: o.code, ...o.awal };
  const conns = new Map(), states = new Map(), seen = new Map(), fast = new Map();
  let peer, myId, dead = false;
  const send = (c, m) => { if (c.open) c.send(m); };
  const drop = (id) => { if (conns.delete(id)) { states.delete(id); seen.delete(id); fast.delete(id); o.onLeave(id); if (o.role === 'hp') { o.onLink(false); setTimeout(dial, 1200); } } };
  // Kedua sisi membuka saluran bernomor sama di sambungan yang sudah jadi. Paket yang hilang tidak dikirim ulang: gambar berikutnya lebih berguna
  const kilat = (c) => { if (!o.cepat || !c.peerConnection) return; try { const q = c.peerConnection.createDataChannel('kam', { negotiated: true, id: 77, ordered: false, maxRetransmits: 0 }); q.binaryType = 'arraybuffer'; if (o.onFrame) q.onmessage = (e) => o.onFrame(c.peer, e.data); fast.set(c.peer, q); } catch (e) { /* tanpa jalur cepat */ } };
  const wire = (c) => {
    c.on('open', () => { conns.set(c.peer, c); seen.set(c.peer, Date.now()); kilat(c); send(c, mine); o.onLink(true); });
    c.on('data', (d) => {
      if (!d || typeof d !== 'object') return;
      seen.set(c.peer, Date.now());
      if (d.hb) return;
      if (d.bye) { c.close(); drop(c.peer); return; }
      const s = Object.assign({}, states.get(c.peer), d);
      states.set(c.peer, s);
      if (s.r && s.r !== o.role) o.onPeer(c.peer, s);
    });
    c.on('close', () => drop(c.peer));
    c.on('error', () => drop(c.peer));
  };
  const dial = () => {
    if (dead || o.role !== 'hp' || conns.size) return;
    if (peer.disconnected && !peer.destroyed) peer.reconnect();
    else if (!peer.destroyed) wire(peer.connect(NET.PREFIX + o.code.toLowerCase(), { reliable: true, serialization: 'json' }));
  };
  await new Promise((ok, no) => {
    peer = o.role === 'ly' ? new Peer(NET.PREFIX + o.code.toLowerCase()) : new Peer();
    peer.on('open', (id) => { myId = id; if (o.role === 'ly') o.onLink(true); dial(); ok(); });
    peer.on('connection', wire);
    peer.on('disconnected', () => { if (!peer.destroyed) setTimeout(() => peer.disconnected && !peer.destroyed && peer.reconnect(), 1500); });
    peer.on('error', (e) => {
      if (e.type === 'peer-unavailable') { o.onLink(false, 'kode'); setTimeout(dial, 2000); }
      else if (!myId) no(e);
    });
  });
  setInterval(() => {
    for (const [id, c] of conns) { send(c, { hb: 1 }); if (Date.now() - seen.get(id) > 4500) { c.close(); drop(id); } }
  }, 1000);
  addEventListener('pagehide', () => { for (const c of conns.values()) send(c, { bye: 1 }); dead = true; peer.destroy(); });
  return {
    kind: 'webrtc',
    id: () => myId,
    set: (patch) => { Object.assign(mine, patch); for (const c of conns.values()) send(c, patch); },
    kirim: (buf) => { for (const q of fast.values()) if (q.readyState === 'open' && q.bufferedAmount < 3000) q.send(buf); },
  };
}
