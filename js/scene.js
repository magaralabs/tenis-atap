// Gambar 3D: atap rumah, kampung di bawahnya, pemain, bola.
const STAGES = {
  pagi: { top: '#3f9fd8', mid: '#a9dcec', low: '#fff1cf', sun: '#fff2d6', sunI: 1.05, hemi: '#cfeaff', ground: '#c98f6a', hemiI: .6, fog: '#bfe3ea', sunPos: [-14, 24, 12], court: '#1f7f86', out: '#d0603a', win: 0, disc: '#fff7dc' },
  senja: { top: '#33407f', mid: '#e8705a', low: '#ffc76b', sun: '#ffb066', sunI: 1.5, hemi: '#ffb9a0', ground: '#7d4a5a', hemiI: .62, fog: '#eb9472', sunPos: [-20, 13, -14], court: '#2b6f8f', out: '#c4502f', win: .55, disc: '#ffe9a8' },
  malam: { top: '#0b1030', mid: '#27306b', low: '#7a4b86', sun: '#b9c8ff', sunI: .75, hemi: '#7f8fe0', ground: '#4a3350', hemiI: .62, fog: '#33305f', sunPos: [12, 26, 10], court: '#1c6a9a', out: '#a4412f', win: 1, disc: '#f4f1dd' },
};

const ARM1 = .31, ARM2 = .33; // panjang lengan atas dan bawah
class World {
  constructor(canvas) {
    const R = this.R = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    R.outputEncoding = THREE.sRGBEncoding; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    this.S = new THREE.Scene(); this.S.fog = new THREE.Fog('#fff', 60, 300);
    this.cams = [0, 1].map(() => new THREE.PerspectiveCamera(46, 1, .1, 600));
    this.cams.forEach((c) => { c.look = new THREE.Vector3(); });
    this.hemi = new THREE.HemisphereLight('#fff', '#888', .7); this.S.add(this.hemi);
    const sun = this.sun = new THREE.DirectionalLight('#fff', 1.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 21, bottom: -21, near: 1, far: 80 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
    this.S.add(sun, sun.target);
    this.mats = {}; this.maxPr = 2; this.shake = 0; this.birds = []; this.cloth = []; this.kites = []; this.parts = []; this.players = []; this.live = [null, null]; this.inst = []; this.flats = []; this.kind = ''; this.look = new Look(this); this.track = 0; this.act = new PoseStage(this);
    this.sky(); this.court(); this.town(); this.props(); this.ballKit();
    this.stage('pagi'); this.t = 0;
  }
  // kind: jenis bahan (lihat KINDS di look.js); hanya berpengaruh pada tingkat grafis yang nyata
  m(c, o = {}) {
    const kd = this.kind, k = c + kd + (this.kid || '') + JSON.stringify(o); if (this.mats[k]) return this.mats[k]; const K = KINDS[kd], m = this.mats[k] = new (K && (K.cc || K.sh) ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial)({ color: c, roughness: .82, metalness: 0, ...o });
    Object.assign(m.userData, { kind: kd, local: !!this.kid, dark: this.kdark, pup: this.kpup }); if (this.look.real) this.look.prep(m); return m;
  }
  as(kind, f) { const o = this.kind; this.kind = kind; const v = f(); this.kind = o; return v; }
  mesh(g, mat, x = 0, y = 0, z = 0, par = this.S, cast = true) { const o = new THREE.Mesh(g, typeof mat === 'string' ? this.m(mat) : mat); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; par.add(o); return o; }

  sky() {
    this.skyM = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color() }, b: { value: new THREE.Color() }, c: { value: new THREE.Color() }, n: { value: 0 } },
      vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 p;uniform vec3 a,b,c;uniform float n;float h(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*45758.5);}
        void main(){float y=p.y;vec3 k=mix(c,b,smoothstep(-.02,.17,y));k=mix(k,a,smoothstep(.12,.62,y));
        vec2 g=vec2(atan(p.x,p.z)*60.,y*90.);vec2 f=fract(g)-.5;float s=step(.965,h(floor(g)))*smoothstep(.16,.02,length(f))*smoothstep(.12,.4,y);
        gl_FragColor=vec4(k+s*n,1.);
        #include <encodings_fragment>
        }` });
    const s = new THREE.Mesh(new THREE.SphereGeometry(400, 32, 20), this.skyM); s.renderOrder = -2; this.S.add(s); this.skyMesh = s;
    this.disc = new THREE.Mesh(new THREE.CircleGeometry(17, 48), new THREE.MeshBasicMaterial({ fog: false })); this.disc.position.set(-90, 62, -330); this.disc.lookAt(0, 4, 0); this.S.add(this.disc);
    const cm = this.cloudM = new THREE.MeshBasicMaterial({ color: '#fff', transparent: true, opacity: .8, fog: false }); this.clouds = [];
    for (let i = 0; i < 9; i++) { const g = new THREE.Group(); for (let j = 0; j < 5; j++) { const b = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), cm); const w = 9 - Math.abs(j - 2) * 2.4; b.scale.set(w * 1.5, w * .62, 2); b.position.set((j - 2) * 8.5, (j % 2) * 2, 0); g.add(b); } g.position.set(-240 + i * 62, 62 + (i * 37 % 50), -290 - (i % 3) * 20); this.S.add(g); this.clouds.push(g); }
  }

  court() {
    const c = this.cc = document.createElement('canvas'); c.width = 1024; c.height = 1792; this.ctex = new THREE.CanvasTexture(c); this.ctex.encoding = THREE.sRGBEncoding; this.ctex.anisotropy = 8;
    const f = new THREE.Mesh(new THREE.PlaneGeometry(20, 35), new THREE.MeshStandardMaterial({ map: this.ctex, roughness: .92 })); f.rotation.x = -Math.PI / 2; f.receiveShadow = true; this.S.add(f); f.material.userData.kind = 'lantai'; this.kind = 'semen';
    this.mesh(new THREE.BoxGeometry(21, 9, 36), '#d9b38c', 0, -4.52, 0, this.S, false);
    this.kind = 'jemur'; const net0 = this.S.children.length;
    // net
    const n = document.createElement('canvas'); n.width = n.height = 32; const x = n.getContext('2d'); x.strokeStyle = 'rgba(20,28,40,.85)'; x.lineWidth = 3; x.strokeRect(0, 0, 32, 32);
    const nt = new THREE.CanvasTexture(n); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.repeat.set(66, 6);
    this.net = this.mesh(new THREE.PlaneGeometry(10.2, .9, 24, 1), new THREE.MeshBasicMaterial({ map: nt, transparent: true, side: THREE.DoubleSide, depthWrite: false }), 0, .47, 0, this.S, false);
    this.mesh(new THREE.BoxGeometry(10.2, .09, .04), '#ffffff', 0, .93, 0);
    this.kind = 'logam'; for (const s of [-1, 1]) this.mesh(new THREE.CylinderGeometry(.06, .07, 1.08, 12), '#26323f', s * 5.12, .54, 0);
    this.netG = this.S.children.slice(net0);
  }
  paintCourt(p) {
    const real = this.look.real, wd = real ? 2048 : 1024; if (this.cc.width !== wd) { this.cc.width = wd; this.cc.height = wd * 1.75; this.ctex.dispose(); }
    const c = this.cc, x = c.getContext('2d'), k = c.width / 20, X = (v) => (v + 10) * k, Y = (v) => (v + 17.5) * c.height / 35, ky = c.height / 35;
    x.fillStyle = p.out; x.fillRect(0, 0, c.width, c.height); if (this.track) return this.paintTrack(p, x, k, ky, X, Y);
    x.fillStyle = 'rgba(255,255,255,.045)'; if (!real) for (let i = 0; i < 900; i++) x.fillRect((i * 797) % 1024, (i * 1193) % 1792, 3 + i % 9, 2);
    x.fillStyle = p.court; x.fillRect(X(-5.5), Y(-12.9), 11 * k, 25.8 * ky);
    x.fillStyle = 'rgba(0,0,0,.05)'; if (!real) for (let i = 0; i < 9; i++) x.fillRect(X(-5.5), Y(-12.9 + i * 2.87), 11 * k, 1.43 * ky);
    x.fillStyle = '#fff'; const L = (x0, z0, x1, z1, w = .07) => x.fillRect(X(Math.min(x0, x1)) - w * k, Y(Math.min(z0, z1)) - w * ky, Math.abs(x1 - x0) * k + 2 * w * k, Math.abs(z1 - z0) * ky + 2 * w * ky);
    const W = HALF_W, H = HALF_L; for (const s of [-1, 1]) { L(-W, s * H, W, s * H, .08); L(s * W, -H, s * W, H); L(-W, s * 6.4, W, s * 6.4); L(0, s * H, 0, s * (H - .3)); } L(0, -6.4, 0, 6.4);
    x.font = `${1.7 * k}px "Lilita One", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(255,244,214,.92)';
    x.fillText('TENIS ATAP', X(0), Y(15.1)); x.save(); x.translate(X(0), Y(-15.1)); x.rotate(Math.PI); x.fillText('TENIS ATAP', 0, 0); x.restore();
    this.ctex.needsUpdate = true;
  }

  // Lapangan untuk mode Tiru Pose: lintasan tembok dengan panah ke arah pemain
  paintTrack(p, x, k, ky, X, Y) {
    const n = this.track, w = n > 1 ? 5.1 : 3.3; x.fillStyle = p.court; x.fillRect(X(-w), Y(-17.5), 2 * w * k, 35 * ky); x.fillStyle = '#fff'; for (const s of [-1, 1]) x.fillRect(X(s * w - .09), Y(-17.5), .18 * k, 35 * ky);
    for (let i = 0; i < n; i++) { const a = n > 1 ? (i ? LANE : -LANE) : 0; for (let z = -14.5, j = 0; z < 4; z += 2.1, j++) { x.globalAlpha = .16 + j * .05; x.beginPath(); for (const [q, d] of [[-1, 0], [0, .8], [1, 0], [1, .55], [0, 1.35], [-1, .55]]) x.lineTo(X(a + q), Y(z + d)); x.fill(); } x.globalAlpha = 1; x.lineWidth = .13 * k; x.strokeStyle = '#ffd23f'; x.beginPath(); x.ellipse(X(a), Y(WALL_AT), 1.05 * k, .8 * ky, 0, 0, 7); x.stroke(); }
    x.font = `${1.5 * k}px "Lilita One", sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = 'rgba(255,244,214,.92)'; x.fillText('TIRU POSE', X(0), Y(9.6)); this.ctex.needsUpdate = true;
  }

  town() {
    const N = 330, M = new THREE.Object3D(), col = new THREE.Color(), wall = ['#f1e2c4', '#e8b99a', '#9fcfc4', '#f3d27a', '#d98f7c', '#cfd9dc', '#b7c98a', '#e9a0a0'], tile = ['#b5482d', '#a13d2b', '#c65f36', '#8d3b34', '#7f5b4a'];
    const win = document.createElement('canvas'); win.width = win.height = 128; const wx = win.getContext('2d'); wx.fillStyle = '#000'; wx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { wx.fillStyle = (i * 7 + j * 5) % 3 ? '#ffcf7a' : '#33261c'; wx.fillRect(9 + i * 31, 10 + j * 31, 15, 18); }
    const wt = new THREE.CanvasTexture(win); wt.encoding = THREE.sRGBEncoding;
    this.wallM = new THREE.MeshStandardMaterial({ roughness: .9, emissive: '#ffd590', emissiveMap: wt, emissiveIntensity: 0 });
    this.wallM.userData.kind = 'gedung'; const box = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), this.wallM, N), roof = new THREE.InstancedMesh(new THREE.ConeGeometry(.78, 1, 4, 1).rotateY(Math.PI / 4), new THREE.MeshStandardMaterial({ roughness: .9, flatShading: true }), N);
    let n = 0; const rr = (i) => { const v = Math.sin(i * 127.1) * 43758.5; return v - Math.floor(v); };
    for (let i = 0; n < N && i < 3000; i++) {
      const x = (rr(i) - .5) * 260, z = (rr(i + .37) - .62) * 250; if (Math.abs(x) < 17 && Math.abs(z) < 25) continue;
      const far = Math.max(0, (-z - 50) / 110, (z - 48) / 55), w = 6 + rr(i + .1) * 5, d = 6 + rr(i + .2) * 5, h = 4 + rr(i + .3) * 4 + (far > .25 && rr(i + .8) > .72 ? 12 + rr(i + .9) * 26 : 0), y = -9 + h / 2;
      M.rotation.set(0, (rr(i + .5) - .5) * .4, 0); M.position.set(x, y, z); M.scale.set(w, h, d); M.updateMatrix(); box.setMatrixAt(n, M.matrix); box.setColorAt(n, col.set(wall[i % wall.length]));
      const flat = h > 12; if (flat) this.flats.push({ x, z, y: -9 + h + .3, w, d }); M.position.y = -9 + h + (flat ? .2 : 1.1); M.scale.set(w * 1.12, flat ? .4 : 2.3, d * 1.12); M.updateMatrix(); roof.setMatrixAt(n, M.matrix); roof.setColorAt(n, col.set(tile[i % tile.length])); n++;
    }
    box.count = roof.count = n; this.S.add(box, roof); roof.material.userData.kind = 'genteng'; this.inst.push(box, roof); this.kind = 'tanah';
    const g = this.mesh(new THREE.PlaneGeometry(700, 700), '#7c8f5a', 0, -9, 0, this.S, false); g.rotation.x = -Math.PI / 2; this.groundM = g.material;
  }

  props() {
    this.kind = 'semen';
    // tembok atap dengan cat dua warna
    const wall = (w, d, x, z) => { this.mesh(new THREE.BoxGeometry(w, .62, d), '#f4e6c8', x, .31, z); this.mesh(new THREE.BoxGeometry(w + .06, .3, d + .06), '#2f8f86', x, .16, z); this.mesh(new THREE.BoxGeometry(w + .16, .1, d + .16), '#fff7e2', x, .66, z); };
    wall(20.6, .3, 0, -17.7); wall(20.6, .3, 0, 17.7); wall(.3, 35.4, -10.2, 0); wall(.3, 35.4, 10.2, 0);
    // jaring belakang
    this.kind = 'logam';
    const mark0 = this.S.children.length;
    const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.strokeStyle = 'rgba(235,245,240,.8)'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, 16); x.lineTo(16, 0); x.lineTo(32, 16); x.lineTo(16, 32); x.closePath(); x.stroke();
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(52, 8);
    this.mesh(new THREE.PlaneGeometry(20.4, 3), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: .55 }), 0, 2.1, -17.7, this.S, false);
    for (let i = 0; i < 6; i++) this.mesh(new THREE.CylinderGeometry(.06, .06, 3.1, 8), '#2f6f6a', -10.2 + i * 4.08, 2.1, -17.7);
    this.mesh(new THREE.CylinderGeometry(.05, .05, 20.4, 8).rotateZ(Math.PI / 2), '#2f6f6a', 0, 3.62, -17.7);
    this.fence = this.S.children.slice(mark0); this.fence.forEach((o) => o.layers.set(1)); // pagar belakang hanya terlihat dari kamera Pemain 1
    // toren air
    this.kind = 'logam';
    const tank = (px, pz, col, h = 1.7) => { const g = new THREE.Group(); g.position.set(px, 0, pz); this.S.add(g); for (const a of [-1, 1]) for (const b of [-1, 1]) this.mesh(new THREE.BoxGeometry(.14, h, .14), '#5b6670', a * .85, h / 2, b * .85, g); this.mesh(new THREE.BoxGeometry(2.1, .14, 2.1), '#5b6670', 0, h, 0, g);
      this.kind = 'plastik'; this.mesh(new THREE.CylinderGeometry(1.05, 1.05, 2, 28), col, 0, h + 1.07, 0, g); for (let i = 0; i < 4; i++) this.mesh(new THREE.TorusGeometry(1.06, .05, 8, 32).rotateX(Math.PI / 2), col, 0, h + .3 + i * .5, 0, g); this.mesh(new THREE.SphereGeometry(1.06, 28, 10, 0, 7, 0, 1.2).scale(1, .5, 1), col, 0, h + 1.88, 0, g); this.mesh(new THREE.CylinderGeometry(.3, .34, .22, 16), '#2a2f36', 0, h + 2.46, 0, g); this.kind = 'logam'; };
    tank(-8.1, -15.4, '#f08a24'); tank(8.3, -15.6, '#2c7fc0', 1.1);
    // jemuran
    const cols = ['#e2463f', '#f6c445', '#3aa39a', '#f7f0df', '#3b63b8', '#ef8fa8', '#7fb35a'];
    this.kind = 'kayu';
    for (const s of [-1, 1]) {
      for (const z of [-11, -1, 9]) this.mesh(new THREE.CylinderGeometry(.05, .06, 2.7, 8), '#8a5a3a', s * 9.3, 1.35, z);
      this.mesh(new THREE.CylinderGeometry(.012, .012, 20, 5).rotateX(Math.PI / 2), '#eee3c8', s * 9.3, 2.6, -1, this.S, false);
      for (let i = 0; i < 9; i++) { if (i === 4) continue; const w = .95 + (i * 31 % 5) * .13, h = 1 + (i * 17 % 4) * .16, g = new THREE.PlaneGeometry(w, h, 5, 5); g.translate(0, -h / 2, 0); g.rotateY(Math.PI / 2); const o = this.mesh(g, new THREE.MeshStandardMaterial({ color: cols[(i + (s > 0 ? 3 : 0)) % 7], side: THREE.DoubleSide, roughness: .95 }), s * 9.3, 2.6, -10.1 + i * 2.25); o.userData = { b: g.attributes.position.array.slice(), n: g.attributes.normal.array.slice(), k: i * 1.3 + s }; o.material.userData.kind = 'jemur'; this.cloth.push(o); }
    }
    // lampu gantung
    this.bulbM = new THREE.MeshStandardMaterial({ color: '#ffe6a6', emissive: '#ffc75a', emissiveIntensity: 0 });
    for (const s of [-1, 1]) for (let i = 0; i <= 18; i++) { const u = i / 18, y = 3.55 - Math.sin((u * 3 % 1) * Math.PI) * .5; this.mesh(new THREE.SphereGeometry(.1, 10, 8), this.bulbM, s * 9.9, y, -17 + u * 30, this.S, false); }
    for (let i = 1; i < 18; i++) this.mesh(new THREE.SphereGeometry(.09, 10, 8), this.bulbM, -10 + i * 1.11, 3.5 - Math.sin((i / 18 * 4 % 1) * Math.PI) * .35, -17.5, this.S, false).layers.set(1);
    // antena
    this.kind = 'logam';
    for (const [px, pz] of [[-4.6, -18.6], [5.2, -18.6]]) { this.mesh(new THREE.CylinderGeometry(.04, .04, 6, 6), '#6d757c', px, 3, pz); for (let i = 0; i < 5; i++) this.mesh(new THREE.CylinderGeometry(.022, .022, 1.7 - i * .24, 5).rotateZ(Math.PI / 2), '#6d757c', px, 5.9 - i * .3, pz); }
    // penonton: merpati di tembok
    this.kind = 'burung'; this.kid = 'b';
    const pc = ['#8f9bb3', '#f5efe4', '#b08968', '#6f7f99'];
    for (let i = 0; i < 16; i++) { const g = new THREE.Group(), k = pc[i % 4], back = i < 8; this.mesh(new THREE.SphereGeometry(.2, 14, 10).scale(1, .95, 1.35), k, 0, .2, 0, g); this.mesh(new THREE.SphereGeometry(.13, 12, 10), k, 0, .46, .17, g); this.mesh(new THREE.ConeGeometry(.045, .13, 8).rotateX(Math.PI / 2), '#f0a030', 0, .45, .34, g); this.mesh(new THREE.BoxGeometry(.18, .04, .3), k, 0, .2, -.32, g); for (const e of [-1, 1]) this.mesh(new THREE.SphereGeometry(.025, 6, 6), '#1c1410', e * .085, .5, .26, g, false);
      if (back) g.position.set(-7 + i * 2, .7, -17.7); else { const s = i % 2 ? 1 : -1; g.position.set(s * 10.2, .7, -14 + (i - 8) * 1.6); g.rotation.y = -s * Math.PI / 2; } g.userData = { y: .7, k: i * .9 }; this.S.add(g); this.birds.push(g); }
    this.kid = ''; this.kind = '';
    // layangan
    for (let i = 0; i < 4; i++) { const sh = new THREE.Shape(); sh.moveTo(0, 1.5); sh.lineTo(1.1, .3); sh.lineTo(0, -1.5); sh.lineTo(-1.1, .3); const g = new THREE.Group(); g.add(new THREE.Mesh(new THREE.ShapeGeometry(sh), new THREE.MeshBasicMaterial({ color: ['#e8372c', '#ffd23f', '#ffffff', '#23b5a8'][i], side: THREE.DoubleSide, fog: false }))); const line = new THREE.Mesh(new THREE.PlaneGeometry(.16, 4), new THREE.MeshBasicMaterial({ color: '#fff3d0', side: THREE.DoubleSide, fog: false })); line.position.y = -3.3; g.add(line); g.scale.setScalar(1.5); g.userData = { x: -44 + i * 29, y: 23 + (i * 13 % 11), z: -75 - i * 7, k: i * 2 }; this.S.add(g); this.kites.push(g); }
  }

  ballKit() {
    this.ball = this.mesh(new THREE.SphereGeometry(.135, 20, 16), new THREE.MeshStandardMaterial({ color: '#e4ff3a', roughness: .7, emissive: '#b5d400', emissiveIntensity: .55 }));
    const flat = (g, c, o) => { const q = new THREE.Mesh(g.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false })); q.position.y = .02; this.S.add(q); return q; };
    this.blob = flat(new THREE.CircleGeometry(.2, 20), '#0a1420', .45); this.mark = flat(new THREE.RingGeometry(.26, .36, 32), '#ffffff', .8);
    this.rings = [0, 1].map((i) => { const g = new THREE.Group(), mk = (r, w, c) => { const q = new THREE.Mesh(new THREE.RingGeometry(r - w, r, 48), new THREE.MeshBasicMaterial({ color: c, transparent: true, depthTest: false, depthWrite: false })); q.renderOrder = 5; q.layers.set(i + 1); g.add(q); return q; }; g.a = mk(.42, .06, '#ffffff'); g.b = mk(1, .07, '#ffe14a'); this.S.add(g); this.cams[i].layers.enable(i + 1); return g; });
    this.trail = []; for (let i = 0; i < 14; i++) { const q = new THREE.Mesh(this.ball.geometry, new THREE.MeshBasicMaterial({ color: '#f4ff9a', transparent: true, opacity: .34 * (1 - i / 14), depthWrite: false })); q.scale.setScalar(1 - i / 16); q.visible = false; this.S.add(q); this.trail.push(q); } this.hist = [];
    this.pm = ['#fff3c4', '#ffffff', '#ffcf40'].map((c) => new THREE.MeshBasicMaterial({ color: c })); this.pg = new THREE.TetrahedronGeometry(.09);
  }
  burst(x, y, z, n, v = 4) { for (let i = 0; i < n; i++) { const o = new THREE.Mesh(this.pg, this.pm[i % 3]); o.position.set(x, y, z); const a = i / n * 6.28; o.userData = { vx: Math.cos(a) * v * (.5 + Math.random() * .6), vy: 1 + Math.random() * v * .7, vz: Math.sin(a) * v * .6, l: .5 }; this.S.add(o); this.parts.push(o); } }

  stage(id) {
    if (this.sid === id) return; this.sid = id; const p = STAGES[id], u = this.skyM.uniforms;
    u.a.value.set(p.top); u.b.value.set(p.mid); u.c.value.set(p.low); u.n.value = id === 'malam' ? .9 : 0;
    this.S.fog.color.set(p.fog); this.hemi.color.set(p.hemi); this.hemi.groundColor.set(p.ground); this.hemi.intensity = p.hemiI; this.sun.color.set(p.sun); this.sun.intensity = p.sunI; this.sun.position.set(...p.sunPos);
    this.wallM.emissiveIntensity = p.win * .8; this.bulbM.emissiveIntensity = p.win * 2.2; this.look.tint(this.disc.material, p.disc); this.disc.position.y = id === 'senja' ? 30 : 74; this.look.tint(this.cloudM, id === 'malam' ? '#4a4a86' : id === 'senja' ? '#ffb38a' : '#ffffff'); this.cloudM.opacity = id === 'malam' ? .45 : .78; this.look.tint(this.groundM, id === 'malam' ? '#39405a' : id === 'senja' ? '#8a6a55' : '#7c8f5a');
    this.look.stage(id); this.paintCourt(p);
  }

  setPlayers(a, b) { for (const p of this.players) this.S.remove(p.g); this.players = [a, b].map((i, s) => { const p = this.animal(CHARS[i]); p.g.rotation.y = s ? Math.PI : 0; p.side = s; this.S.add(p.g); this.look.adopt(p); (p.glint || []).forEach((o) => { o.visible = !this.look.real; }); return p; }); this.look.fur(); }

  // Hewan menghadap -z. Tangan kanan (+x) memegang raket.
  animal(c) {
    const g = new THREE.Group(), body = new THREE.Group(), P = { g, body, run: 0, c }; g.add(body); body.position.y = .62; const id = c.id, skin = SKIN[id];
    this.kid = id; this.kdark = new THREE.Color(c.dark).convertSRGBToLinear(); this.kind = skin; const K = (k, f) => this.as(k, f);
    const S = (r, sx, sy, sz, col, x, y, z, par) => this.mesh(new THREE.SphereGeometry(r, 26, 20).scale(sx, sy, sz), col, x, y, z, par);
    // badan + kaus
    S(.36, 1, 1.16, .88, c.color, 0, .2, 0, body).userData.fur = .26; K('kain', () => { this.mesh(new THREE.SphereGeometry(.385, 26, 14, 0, 7, .95, 1.15).scale(1, 1.16, .9), c.shirt, 0, .2, 0, body); this.mesh(new THREE.TorusGeometry(.345, .035, 8, 30).rotateX(Math.PI / 2).scale(1.04, 1, .94), '#ffffff', 0, .06, 0, body, false); });
    const H = P.head = new THREE.Group(); H.position.y = .82; body.add(H);
    const eye = (r, a, b, d, x, y, z) => { const o = this.kdark; this.kdark = new THREE.Color(IRIS[id]).convertSRGBToLinear(); this.kpup = new THREE.Vector3(...(id === 'embek' ? [.8, 2.3, .4] : id === 'jago' ? [1, 1, .34] : [2, .75, .42])); K('mata', () => S(r, a, b, d, '#23150f', x, y, z, H)); this.kdark = o; this.kpup = undefined; };
    const eyes = (x, y, z, r = .062) => { for (const e of [-1, 1]) { eye(r, 1, 1.35, .6, e * x, y, z); K('kilau', () => S(r * .36, 1, 1, .6, '#ffffff', e * x + .02, y + r * .5, z - r * .5, H)); } };
    if (id === 'oren') {
      S(.4, 1.1, .95, .95, c.color, 0, 0, 0, H).userData.fur = .7; for (const e of [-1, 1]) { const q = this.mesh(new THREE.ConeGeometry(.15, .28, 4), c.color, e * .26, .36, .02, H); q.rotation.z = -e * .3; const q2 = this.mesh(new THREE.ConeGeometry(.09, .19, 4), '#ffb5a0', e * .255, .345, -.05, H); q2.rotation.z = -e * .3; }
      K('bulu', () => { S(.2, 1.15, .75, .7, c.light, 0, -.11, -.27, H).userData.fur = .35; }); K('paruh', () => S(.045, 1.2, .8, 1, '#c2453a', 0, -.04, -.42, H)); eyes(.17, .07, -.33);
      for (let i = 0; i < 3; i++) this.mesh(new THREE.TorusGeometry(i === 1 ? .375 : .355, .03, 6, 20, 1.3).rotateY(Math.PI / 2).rotateX(.62), c.dark, (i - 1) * .13, 0, 0, H);
      P.tail = this.tail(body, c.color, c.dark, 1);
    } else if (id === 'embek') {
      S(.34, 1, 1.04, .95, c.color, 0, 0, 0, H).userData.fur = .55; S(.2, .95, .8, 1.1, '#e9bfa9', 0, -.12, -.3, H).userData.fur = .18; S(.2, 1.1, .6, .9, '#ffffff', 0, .3, -.05, H); this.mesh(new THREE.ConeGeometry(.07, .24, 8).rotateX(Math.PI), c.dark, 0, -.36, -.3, H);
      for (const e of [-1, 1]) { const h = K('paruh', () => this.mesh(new THREE.TorusGeometry(.2, .05, 8, 14, 2.1), '#8a7458', e * .17, .3, .14, H)); h.rotation.y = Math.PI / 2; const q = S(.13, 1.7, .5, .8, c.dark, e * .42, .02, 0, H); q.rotation.z = -e * .35; q.userData.fur = .3; K('karet', () => S(.018, 1, 1, 1, '#6d3d31', e * .05, -.08, -.515, H)); }
      eyes(.17, .08, -.28, .055); P.tail = S(.11, .8, 1, 1.2, '#ffffff', 0, .1, .34, body);
    } else if (id === 'jago') {
      S(.33, .98, 1.08, .95, c.color, 0, .02, 0, H); S(.35, 1.02, .5, 1, c.light, 0, -.27, 0, H); for (let i = 0; i < 4; i++) K('paruh', () => S(.1, .55, 1.25, .95, '#e0262b', 0, .36 + (i % 2) * .04, -.2 + i * .13, H));
      K('paruh', () => { this.mesh(new THREE.ConeGeometry(.12, .28, 4).rotateX(-Math.PI / 2), '#ffb81c', 0, -.02, -.42, H); S(.07, .8, 1.5, .7, '#e0262b', 0, -.22, -.33, H); for (const e of [-1, 1]) S(.09, 1, 1.05, .6, '#ffffff', e * .16, .1, -.25, H); }); eyes(.16, .1, -.3, .045);
      P.tail = new THREE.Group(); P.tail.position.set(0, .15, .3); body.add(P.tail); ['#1f5a4c', '#24457c', '#1f5a4c', '#f4c04a', '#6b1f12'].forEach((k, i) => { const q = this.mesh(new THREE.TorusGeometry(.32 + (i % 2) * .07, .06, 8, 14, 2), k, (i - 2) * .09, 0, .3, P.tail); q.rotation.y = -Math.PI / 2 + (i - 2) * .12; });
    } else {
      S(.38, 1.22, .72, 1.02, c.color, 0, -.02, -.04, H); S(.35, 1.2, .42, 1.02, c.light, 0, -.14, -.07, H); for (const e of [-1, 1]) { S(.15, 1, 1, 1, c.color, e * .25, .2, -.08, H); K('sepatu', () => S(.115, 1, 1, .7, '#fff6c9', e * .26, .22, -.17, H)); eye(.045, .75, 1.7, .6, e * .26, .22, -.245); }
      for (const [x, z] of [[0, .1], [-.16, .2], [.17, .18]]) S(.05, 1, .5, 1, c.dark, x, .235 - Math.abs(x) * .3, z, H); P.tail = this.tail(body, c.color, c.dark, 0);
    }
    if (id !== 'cicak') { const b = K('kain', () => this.mesh(new THREE.TorusGeometry(id === 'oren' ? .395 : .335, .042, 8, 32).rotateX(Math.PI / 2 - .12), '#ffffff', 0, .2, 0, H)); if (id === 'oren') b.scale.set(1.02, 1, .9); }
    // kaki
    P.legs = [-1, 1].map((e) => { const l = new THREE.Group(); l.position.set(e * .17, .42, 0); g.add(l); this.mesh(new THREE.CylinderGeometry(.075, .07, .34, 12), id === 'jago' ? '#ffb81c' : c.color, 0, -.17, 0, l); K('sepatu', () => { S(.12, .95, .62, 1.45, '#ffffff', 0, -.35, -.05, l); this.mesh(new THREE.BoxGeometry(.2, .05, .32), c.shirt, 0, -.4, -.05, l); }); return l; });
    // lengan
    const arm = (e) => {
      const a = new THREE.Group(), f = new THREE.Group(); a.position.set(e * .36, .43, 0); body.add(a); f.position.x = e * ARM1; a.add(f);
      if (id === 'jago') { S(.2, 1, .48, .9, c.dark, e * .13, 0, 0, a); S(.2, 1.05, .42, .85, c.dark, e * .15, 0, 0, f); }
      else { this.mesh(new THREE.CylinderGeometry(.066, .066, ARM1, 12).rotateZ(Math.PI / 2), c.color, e * ARM1 / 2, 0, 0, a); S(.066, 1, 1, 1, c.color, 0, 0, 0, a); S(.067, 1, 1, 1, c.color, 0, 0, 0, f); this.mesh(new THREE.CylinderGeometry(.064, .064, ARM2, 12).rotateZ(Math.PI / 2), c.color, e * ARM2 / 2, 0, 0, f); }
      S(.09, 1, 1, 1, id === 'jago' ? c.light : c.color, e * ARM2, 0, 0, f); const V = () => new THREE.Vector3(e, 0, 0); return { a, f, e, w: 0, su: V(), sf: V(), lu: V(), lf: V(), hand: new THREE.Vector3() };
    };
    P.arms = [arm(-1), arm(1)]; P.ang = { ay: .35, az: -.35, ax: 0, bx: 0, ly: .4, lz: -.5 }; P.wb = 0; P.main = 1; P.lq = new THREE.Quaternion(); P.n = new THREE.Vector3(0, 0, -1); P.off = new THREE.Vector3(); P.from = new THREE.Vector3(); P.tip = new THREE.Vector3();
    const rk = P.racket = new THREE.Group(); body.add(rk); this.kind = 'karet'; this.mesh(new THREE.CylinderGeometry(.034, .04, .36, 10).rotateZ(Math.PI / 2), '#26323f', .13, 0, 0, rk); this.kind = 'raket'; const fr = this.mesh(new THREE.TorusGeometry(.235, .032, 10, 36).scale(1.25, 1, 1), c.shirt === '#c8323c' ? '#ffd23f' : '#e8372c', .58, 0, 0, rk); fr.castShadow = true;
    if (!this.strM) { const q = document.createElement('canvas'); q.width = q.height = 64; const x = q.getContext('2d'); x.strokeStyle = '#fff'; x.lineWidth = 2; for (let i = 4; i < 64; i += 8) { x.moveTo(i, 0); x.lineTo(i, 64); x.moveTo(0, i); x.lineTo(64, i); } x.stroke(); this.strM = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(q), transparent: true, side: THREE.DoubleSide, opacity: .85 }); }
    const st = new THREE.Mesh(new THREE.CircleGeometry(.23, 28).scale(1.25, 1, 1), this.strM); st.position.x = .58; rk.add(st);
    this.kind = this.kid = ''; this.kdark = undefined; g.scale.setScalar(1.22);
    g.traverse((o) => { if (o.isMesh && o.material.userData.kind === 'kilau') P.glint = (P.glint || []).concat(o); }); return P;
  }
  tail(par, col, dark, up) { const t = new THREE.Group(); t.position.set(0, .02, .3); par.add(t); const pts = up ? [[0, 0, 0], [0, .02, .28], [0, .3, .5], [.04, .64, .42]] : [[0, 0, 0], [0, -.2, .3], [0, -.3, .65], [.12, -.24, 1]]; const cv = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))); this.mesh(new THREE.TubeGeometry(cv, 18, up ? .065 : .07, 10), col, 0, 0, 0, t); const e = pts[3]; this.mesh(new THREE.SphereGeometry(up ? .085 : .06, 12, 10), dark, ...e, t); return t; }

  pose(P, p, sim, dt) {
    const s = sgn(P.side), sp = Math.hypot(p.vx, p.vz), t = this.t; P.g.position.set(p.x, 0, p.z); P.run += sp * dt * 3.4;
    const k = Math.min(1, sp / 2.2), sw = Math.sin(P.run) * .95 * k; P.legs[0].rotation.x = sw; P.legs[1].rotation.x = -sw; P.legs[0].position.y = .42 + Math.max(0, -Math.cos(P.run)) * .1 * k; P.legs[1].position.y = .42 + Math.max(0, Math.cos(P.run)) * .1 * k;
    const idle = Math.sin(t * 5 + P.side) * .018 * (1 - k); let bodyY = .62 + idle + Math.abs(Math.sin(P.run)) * .07 * k, tw = 0, ay = .35, az = -.35, ax = 0, lean = 0;
    // Arah lengan: ay memutar mendatar (positif = ke depan), az mengangkat.
    const w = p.swing, plan = p.plan;
    if (w && t < w.hit + .42) {
      const u = t - w.hit, pre = clamp((t - w.t0) / Math.max(.05, w.hit - w.t0), 0, 1), f = clamp(u / .3 + .28, 0, 1), e = 1 - (1 - f) * (1 - f);
      if (w.kind === 'serve' || w.kind === 'smash') { az = u < -.08 ? lerp(.4, 1.5, pre) : 1.45 - Math.max(0, u) * 4; ax = u < -.08 ? lerp(0, .9, pre) : lerp(.9, -1.5, clamp((u + .08) / .24, 0, 1)); ay = .2; bodyY += Math.max(0, .2 - Math.abs(u) * 1.2); lean = u > -.05 ? -.22 : .14; }
      else if (w.kind === 'fh') { ay = u < -.09 ? lerp(-.1, -1.35, pre) : lerp(-1.35, 2.35, e); az = u < 0 ? -.12 : .35 * e; tw = u < -.09 ? -.55 * pre : lerp(-.55, .75, e); }
      else { ay = u < -.09 ? lerp(1.4, 2.75, pre) : lerp(2.75, -.45, e); az = u < 0 ? -.1 : .3 * e; tw = u < -.09 ? .7 * pre : lerp(.7, -.6, e); }
    } else if (plan && sim.phase === 'rally' && !plan.done) { const q = clamp(1 - (plan.at - t) / .9, 0, 1); if (plan.kind === 'smash') { az = lerp(-.35, 1.2, q); ax = .7 * q; } else if (plan.fh > 0) { ay = lerp(.35, -1.1, q); az = -.15; tw = -.45 * q; } else { ay = lerp(.35, 2.5, q); az = -.12; tw = .6 * q; } }
    let ly = .4, lz = -.5;
    if (sim.phase === 'after' || sim.phase === 'over') { if (p.mood === 'win') { const j = Math.abs(Math.sin(t * 7)); bodyY += j * .28; az = 1.2 + Math.sin(t * 14) * .2; ay = .2; ax = 0; lz = -1.4; P.legs.forEach((l) => l.position.y += j * .24); } else if (p.mood === 'lose') { lean = -.32; az = -1.1; lz = 1.1; } }
    const rig = this.live[P.side], q = 1 - Math.exp(-dt * 34), B = P.body, E = P.ang; for (const [k, v] of [['ay', ay], ['az', az], ['ax', ax], ['bx', ax * .9], ['ly', ly], ['lz', lz]]) E[k] += (v - E[k]) * q;
    P.wb += ((rig ? 1 : 0) - P.wb) * (1 - Math.exp(-dt * 9)); if (rig) { tw = lerp(tw, rig.yaw, P.wb); lean *= 1 - P.wb; }
    B.rotation.y += (tw - B.rotation.y) * q; B.rotation.x += (lean - B.rotation.x) * q * .5; B.rotation.z = -p.vx * s * .035; B.position.y += (bodyY - B.position.y) * Math.min(1, dt * 25);
    this.arms(P, p, sim, dt, rig);
    const b = sim.ball, dx = (b.x - p.x) * s, dz = Math.max(.6, (p.z - b.z) * s); P.head.rotation.y += (clamp(-Math.atan2(dx, dz), -1, 1) - tw * .8 - P.head.rotation.y) * Math.min(1, dt * 10); P.head.rotation.x = p.mood === 'lose' ? .35 : clamp((b.y - 1.4) * .05, -.2, .4); if (P.tail) P.tail.rotation.y = Math.sin(t * 4 + P.side) * .22;
  }

  // Titik di badan karakter -> titik di lapangan
  out(P, v) { return v.applyQuaternion(P.body.quaternion).add(P.body.position).multiplyScalar(P.g.scale.x).applyQuaternion(P.g.quaternion).add(P.g.position); }

  // Tekuk kedua lengan: gerak pemain asli (rig) bercampur halus dengan arah animasi (su, sf)
  bend(P, rig, inv, dt) {
    const V3 = THREE.Vector3, Q4 = THREE.Quaternion, k = 1 - Math.exp(-dt * 40), u = new V3();
    P.arms.forEach((a, i) => {
      const r = rig && rig.arms[i]; a.w += ((r ? 1 : 0) - a.w) * (1 - Math.exp(-dt * 12)); if (r) { if (a.w < .2) { a.lu.set(...r.u); a.lf.set(...r.f); } else { a.lu.lerp(u.set(...r.u), k).normalize(); a.lf.lerp(u.set(...r.f), k).normalize(); } }
      const d1 = a.lu.clone().applyQuaternion(inv).lerp(a.su, 1 - a.w).normalize(), d2 = a.lf.clone().applyQuaternion(inv).lerp(a.sf, 1 - a.w).normalize(), ex = new V3(a.e, 0, 0);
      a.a.quaternion.setFromUnitVectors(ex, d1); a.f.quaternion.copy(a.a.quaternion).invert().multiply(new Q4().setFromUnitVectors(ex, d2));
      a.hand.copy(a.a.position).addScaledVector(d1, ARM1 * a.a.scale.x).addScaledVector(d2, ARM2 * a.a.scale.x);
    });
  }

  // Lengan karakter. Kalau gerak pemain asli terbaca (rig), lengan mengikutinya persis; kalau tidak, memakai animasi.
  arms(P, p, sim, dt, rig) {
    const V3 = THREE.Vector3, Q4 = THREE.Quaternion, E = P.ang, inv = P.body.quaternion.clone().invert(), q = 1 - Math.exp(-dt * 34), k = 1 - Math.exp(-dt * 40), eul = (x, y, z) => new Q4().setFromEuler(new THREE.Euler(x, y, z)), t = sim.t;
    if (rig) P.main = rig.main; const main = P.main, A = P.arms[main], O = P.arms[1 - main], flip = main ? 1 : -1;
    // animasi: lengan raket
    const qs = eul(E.bx, E.ay, 0).multiply(eul(E.ax, 0, E.az)); A.su.set(1, 0, 0).applyQuaternion(qs); A.su.x *= flip; A.sf.copy(A.su); if (!main) { qs.set(qs.x, -qs.y, -qs.z, qs.w).multiply(eul(0, Math.PI, 0)); }
    // animasi: tangan satunya. Saat servis memegang bola di depan perut, lalu mengayun ke atas seperti melempar.
    const u = new V3(), f = new V3(), serving = sim.server === P.side;
    if (serving && sim.phase === 'ready') { u.set(-.6, -.75, -.3); f.set(-.45, .1, -.9); }
    else if (serving && sim.phase === 'toss' && t < sim.tossHit - .12) { const g = clamp((t - sim.phT) / .24, 0, 1), a = lerp(-.75, 1.36, 1 - (1 - g) ** 2); u.set(-.55, Math.sin(a), -Math.cos(a)); f.set(-.18, Math.sin(a + .15), -Math.cos(a + .15)); }
    else { u.set(-1, 0, 0).applyQuaternion(eul(0, -E.ly, 0).multiply(eul(0, 0, E.lz))); f.copy(u); }
    u.x *= flip; f.x *= flip; O.su.lerp(u.normalize(), q).normalize(); O.sf.lerp(f.normalize(), q).normalize();
    this.bend(P, rig, inv, dt); // campur dengan gerak asli
    // raket: HP memberi posisi utuh; webcam memberi arahnya, mukanya dijaga menghadap net
    if (rig && rig.q) P.lq.slerp(new Q4(...rig.q), A.w < .2 ? 1 : k);
    else if (rig && rig.r) { const d = u.set(...rig.r), n = P.n, ref = new V3(0, 0, -1).addScaledVector(d, d.z); n.addScaledVector(d, -n.dot(d)); if (n.lengthSq() < 1e-4) n.set(d.y, -d.x, 0); n.normalize(); n.addScaledVector(ref, (n.dot(ref) < 0 ? -1 : 1) * Math.min(1, dt * 7)).normalize(); P.lq.slerp(new Q4().setFromRotationMatrix(new THREE.Matrix4().makeBasis(d, new V3().crossVectors(n, d), n)), A.w < .2 ? 1 : k); }
    const rq = qs.premultiply(P.body.quaternion).slerp(P.lq, A.w), d = new V3(1, 0, 0).applyQuaternion(rq), hy = A.hand.clone().applyQuaternion(P.body.quaternion).y + P.body.position.y, low = (.05 - hy) / .9;
    if (d.y < low) { const m = clamp(low, -.98, .3), h = new V3(d.x, 0, d.z - .12), g = h.setLength(Math.sqrt(1 - m * m)); g.y = m; rq.premultiply(new Q4().setFromUnitVectors(d, g)); d.copy(g); } // raket tidak menembus lantai
    P.racket.quaternion.copy(inv).multiply(rq); P.racket.position.copy(A.hand); P.tip.set(.58, 0, 0).applyQuaternion(P.racket.quaternion).add(A.hand);
    // Badan melangkah ke arah bola supaya raket mengenainya, tanpa mengubah gerak tangan.
    P.g.position.z += sgn(P.side) * .85 * P.wb; // orang memukul bola di depan badannya
    const tip = this.out(P, P.tip), want = new V3(), h = p.pend, c = p.plan || sim.ball; if (rig && h) {
      if (P.hitAt !== h.at) { P.hitAt = h.at; P.from.copy(P.off); P.hitT = t; }
      const e = clamp((t + dt / 2 - P.hitT) / Math.max(.05, Math.min(.16, h.at - P.hitT)), 0, 1); want.set(c.x, c.y, c.z).sub(tip); want.y = clamp(want.y, 0, .55); want.clampLength(0, 1.5); P.off.copy(P.from).lerp(want, e * e * (3 - 2 * e));
    } else P.off.multiplyScalar(Math.exp(-dt * 7));
    P.g.position.add(P.off); tip.add(P.off);
    P.arms.forEach((a) => this.out(P, a.hand));
  }

  // Jemuran, layangan, merpati, awan, serpihan
  air(T, dt, party) {
    for (const c of this.cloth) { const a = c.geometry.attributes.position, B = c.userData.b; for (let i = 0; i < a.count; i++) { const y = B[i * 3 + 1]; a.array[i * 3] = B[i * 3] + Math.sin(T * 2.3 + c.userData.k + y * 2.2 + B[i * 3 + 2] * 2) * .16 * -y; } a.needsUpdate = true; if (this.look.real) c.geometry.computeVertexNormals(); }
    for (const g of this.kites) { const u = g.userData; g.position.set(u.x + Math.sin(T * .5 + u.k) * 5, u.y + Math.sin(T * .8 + u.k) * 2, u.z); g.rotation.z = Math.sin(T * 1.1 + u.k) * .35; }
    for (const g of this.birds) { const u = g.userData; g.position.y = u.y + (party ? Math.abs(Math.sin(T * 9 + u.k)) * .4 : 0); g.children[1].rotation.y = Math.sin(T * 1.3 + u.k) * .5; }
    this.clouds.forEach((c, i) => { c.position.x += dt * (.7 + i % 3 * .3); if (c.position.x > 300) c.position.x = -300; });
    this.parts = this.parts.filter((q) => { const u = q.userData; u.l -= dt; u.vy -= 9 * dt; q.position.x += u.vx * dt; q.position.y += u.vy * dt; q.position.z += u.vz * dt; q.rotation.x += dt * 9; q.scale.setScalar(Math.max(.01, u.l * 2)); if (u.l <= 0) { this.S.remove(q); return false; } return true; });
    this.shake *= Math.exp(-dt * 9); this.tune(dt);
  }
  size() {
    const W = innerWidth, H = innerHeight, pr = Math.min(devicePixelRatio, this.maxPr); if (this.w !== W || this.h !== H || this.pr !== pr) { this.w = W; this.h = H; this.pr = pr; this.R.setPixelRatio(pr); this.R.setSize(W, H, false); }
  }

  draw(sim, dt, o) {
    if (this.act.on) { this.act.show(false); this.players.forEach((P) => { P.g.visible = true; }); }
    this.t = sim.t; const T = performance.now() / 1000, b = sim.ball;
    sim.players.forEach((p, i) => this.players[i] && this.pose(this.players[i], p, sim, dt));
    const show = sim.phase !== 'idle' && sim.phase !== 'over'; this.ball.visible = show; const bp = this.ball.position.set(b.x, b.y, b.z);
    // Sebelum servis bola ada di tangan yang melempar, lalu lepas mengikuti ayunannya.
    if (sim.phase === 'ready' || sim.phase === 'toss') { const S = this.players[sim.server], u = sim.phase === 'ready' ? 0 : clamp((sim.t - sim.phT - .1) / .24, 0, 1), H = S && S.arms[1 - S.main].hand; if (H && u < 1) bp.lerp(H.clone().setY(H.y + .15), 1 - u * u * (3 - 2 * u)); }
    const fly = b.live || sim.phase === 'toss'; this.blob.visible = show && fly; this.blob.position.set(bp.x, .02, bp.z); this.blob.scale.setScalar(1 + bp.y * .16); this.blob.material.opacity = clamp(.55 - bp.y * .06, .16, .55);
    this.mark.visible = sim.phase === 'rally' && b.live && b.bounces === 0; if (this.mark.visible) { this.mark.material.color.set(sim.inside(b.landX, b.landZ, b.by, b.serve) ? '#ffffff' : '#3b0a1e'); this.mark.position.set(b.landX, .025, b.landZ); this.mark.scale.setScalar(1 + clamp((b.landAt - sim.t) * 1.2, 0, 2)); }
    if (fly) { this.hist.unshift([bp.x, bp.y, bp.z]); this.hist.length = Math.min(this.hist.length, 28); } else this.hist.length = 0; this.trail.forEach((q, i) => { const h = this.hist[i * 2 + 1]; q.visible = !!h && b.live && show; if (h) q.position.set(...h); });
    // cincin waktu: ayun saat cincin kuning menyentuh cincin putih
    this.rings.forEach((g, i) => { const p = sim.players[i]; let at = null, pos; if (p && p.human && !o.attract) { if (sim.phase === 'rally' && p.plan && !p.plan.done) { at = p.plan.at; pos = p.plan; } else if (sim.phase === 'toss' && sim.server === i && !p.pend) { at = sim.tossHit; pos = { x: b.x, y: 2.75, z: b.z }; } } g.visible = at !== null && at - sim.t < .95 && at - sim.t > -.25; if (g.visible) { const r = at - SWEET - sim.t; g.position.set(pos.x, pos.y, pos.z); g.quaternion.copy(this.cams[i].quaternion); g.b.scale.setScalar(clamp(.42 + r * 2.1, .16, 3)); const now = Math.abs(r) < .11; g.a.material.color.set(now ? '#7dff6a' : '#ffffff'); g.b.material.opacity = clamp((.95 - r) * 2, 0, .95); g.a.material.opacity = g.b.material.opacity; } });
    this.air(T, dt, sim.phase === 'after' || sim.phase === 'over'); this.size(); const W = innerWidth, H = innerHeight;
    const n = o.split ? 2 : 1, tall = H > W, R = this.R; R.setScissorTest(n > 1);
    for (let i = 0; i < n; i++) {
      const c = this.cams[i], s = sgn(i), me = sim.players[i], vw = n > 1 && !tall ? W / 2 : W, vh = n > 1 && tall ? H / 2 : H, as = vw / vh; c.aspect = as; c.fov = as < .7 ? 64 : as < 1.15 ? 56 : 42;
      if (o.attract) { const a = Math.sin(T * .09) * .16 - .4; c.position.set(Math.sin(a) * 21, 6.4, Math.cos(a) * 21); c.look.set(o.shift || 0, .6, -1); }
      else { const px = me ? me.x : 0, k = Math.min(1, dt * 4), back = (as < 1.15 ? 21.5 : 20.4) + (me ? Math.max(0, me.z * s - 12.4) : 0); c.position.x += (px * .42 - c.position.x) * k; c.position.y += (5.3 - c.position.y) * k; c.position.z += (s * back - c.position.z) * k; const l = c.look; l.x += (px * .24 + b.x * .1 - l.x) * k; l.y += (1.1 - l.y) * k; l.z += (-s * 1.5 - l.z) * k; }
      const sh = this.shake * .12; c.up.set(0, 1, 0); c.lookAt(c.look.x + Math.sin(T * 71) * sh, c.look.y + Math.cos(T * 83) * sh, c.look.z);
      if (o.attract && as > 1.2) c.setViewOffset(vw, vh, -vw * .1, 0, vw, vh); else c.clearViewOffset(); c.updateProjectionMatrix();
      const x0 = n > 1 && !tall ? i * W / 2 : 0, y0 = n > 1 && tall ? (1 - i) * H / 2 : 0; this.look.render(c, x0, y0, vw, vh, i === 0);
    }
  }
  // Perangkat pelan: turunkan resolusi supaya ayunan tetap terasa cepat; kalau masih berat, beri tahu lewat onSlow.
  tune(dt) {
    if (document.hidden || dt <= 0) return; this.fa = (this.fa || .016) * .97 + dt * .03; this.fn = (this.fn || 0) + 1;
    if (this.fn < 120 || this.fa < 1 / 42) return; this.fn = 0; this.fa = .016; const lo = LOOKS[this.look.i].min;
    if (this.maxPr > lo) this.maxPr = Math.max(lo, this.maxPr - (this.maxPr > 1 ? .5 : .2)); else if (this.onSlow) this.onSlow();
  }
  setLook(i) { this.look.set(i); if (!this.look.real) for (const c of this.cloth) { const a = c.geometry.attributes.normal; a.array.set(c.userData.n); a.needsUpdate = true; } for (const p of this.players) (p.glint || []).forEach((o) => { o.visible = !this.look.real; }); this.fence.forEach((o) => { o.layers.set(1); }); }
  snapCam(split) { [0, 1].forEach((i) => { const s = sgn(i); this.cams[i].position.set(0, 7.5, s * 25); this.cams[i].look.set(0, 1.1, -s * 1.5); }); }
}
