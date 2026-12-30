// Tingkat grafis. Rendah dan Sedang memakai gaya kartun aslinya; Tinggi dan Realistis mengganti cahaya, langit, dan bahan.
const LOOKS = [
  { name: 'Rendah', note: 'Paling ringan, tanpa bayangan', pr: 1, min: .6, shadow: 0 },
  { name: 'Sedang', note: 'Gaya kartun, cocok untuk kebanyakan laptop', pr: 2, min: .6, shadow: 2048 },
  { name: 'Tinggi', note: 'Cahaya, langit, dan bahan yang nyata', pr: 2, min: .7, shadow: 4096, real: 1 },
  { name: 'Realistis', note: 'Ditambah bulu, pendar, dan fokus kamera. Butuh kartu grafis kuat', pr: 1.5, min: .7, shadow: 4096, real: 1, post: 1 },
];
// Warna langit dalam cahaya linear; dir = arah matahari (malam: lampu sorot lapangan)
const REAL = {
  pagi: { dir: [-17, 17, 11], sun: '#fff0d6', i: 2.7, zen: [.035, .15, .5], hor: [.4, .64, .95], glow: [1, .86, .62], cloud: .6, exp: .82, night: 0, gnd: [.2, .13, .09], tint: [1.02, 1, .97] },
  senja: { dir: [-15, 9.5, -25], sun: '#ffae68', i: 3, zen: [.085, .12, .3], hor: [.98, .46, .24], glow: [1.5, .62, .2], cloud: .56, exp: 1, night: .35, gnd: [.22, .1, .07], tint: [1.05, .99, .95] },
  malam: { dir: [12, 26, 10], sun: '#fff3e0', i: 2.1, zen: [.004, .007, .02], hor: [.045, .035, .06], glow: [0, 0, 0], cloud: .42, exp: 1, night: 1, gnd: [.03, .025, .03], tint: [.97, 1, 1.05] },
};
// Sifat bahan pada tingkat nyata: r kasar, m logam, cc lapisan mengilap, sh kilau kain/bulu
const KINDS = {
  bilah: { r: .2, m: .92 }, emas: { r: .26, m: .95 },
  papan: { r: .62 }, kulit: { r: .4, cc: .5, ccr: .3 },
  semen: { r: .93 }, genteng: { r: .85 }, gedung: { r: .9 }, daun: { r: .8 }, lantai: { r: .78 }, tanah: { r: 1 }, logam: { r: .5, m: .65 }, plastik: { r: .42 }, kayu: { r: .62 }, karet: { r: .85 }, sepatu: { r: .5, cc: .25, ccr: .4 },
  kain: { r: .92, sh: .5 }, jemur: { r: .95 }, raket: { r: .3, cc: 1, ccr: .06 }, mata: { r: .06, cc: 1, ccr: .03 }, paruh: { r: .38, cc: .4, ccr: .3 }, bola: { r: .95 }, burung: { r: .85 },
  bulu: { r: .9, sh: .55 }, belang: { r: .9, sh: .55 }, unggas: { r: .55, sh: .6 }, sisik: { r: .46, cc: .3, ccr: .42 },
};
const SKIN = { oren: 'belang', embek: 'bulu', jago: 'unggas', cicak: 'sisik' }, IRIS = { oren: '#d99a16', embek: '#c89a3a', jago: '#e06a10', cicak: '#c9b02a' };
const PELT = { belang: { len: .05, den: 46, n: 16 }, bulu: { len: .07, den: 34, n: 18 }, bola: { len: .02, den: 75, n: 6 } };

// Corak tiap bahan. vOP = titik (meter), vON = arah muka; hasil: diffuseColor, dR (kasar), dM (logam), dH (tinggi permukaan), dE (cahaya sendiri).
const GRAIN = {
  papan: `vec4 g=tri(vOP*.23,vON),f=tri(vOP*1.3,vON);float gr=texture2D(uGrain,vec2(vOP.x*1.6,vOP.y*.12)).r,sx=abs(fract(vOP.x/1.22+.5)-.5)*1.22,se=1.-smoothstep(.006,.02,sx);
    diffuseColor.rgb*=mix(.86,1.08,g.g)*mix(.93,1.05,gr);float sc=smoothstep(.62,.72,f.r*.6+g.b*.4);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.55+vec3(.05,.045,.035),sc*.45);
    diffuseColor.rgb*=mix(1.,.62,(1.-smoothstep(.1,.9,vOP.y+f.g*.5))*.7);diffuseColor.rgb*=1.-se*.6;dH=gr*.0015-se*.006;dR=sc*.2+gr*.08;`,
  semen: `vec4 g=tri(vOP*.31,vON),f=tri(vOP*1.9,vON);float dr=texture2D(uGrain,vec2((vOP.x+vOP.z)*.55,vOP.y*.09)).g;
    diffuseColor.rgb*=mix(.7,1.12,g.g)*mix(.86,1.08,f.r);diffuseColor.rgb*=mix(vec3(1.),vec3(.5,.46,.4),smoothstep(.5,.74,dr)*.6);
    float ch=smoothstep(.6,.64,g.r*.55+f.g*.45);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.3,.28,.25)*mix(.7,1.1,f.b),ch);dH=f.r*.02+f.b*.006-ch*.012;dR=ch*.05-.1*g.r;`,
  lantai: `vec4 g=tri(vOP*.07,vON),f=tri(vOP*.42,vON),h=tri(vOP*3.1,vON);float az=abs(vOP.z),ax=abs(vOP.x);
    diffuseColor.rgb*=mix(.76,1.1,g.g)*mix(.88,1.07,f.r)*mix(.9,1.06,h.b);
    float wear=exp(-pow((az-12.1)/1.5,2.))*exp(-pow(ax/3.6,2.)),sc=texture2D(uGrain,vec2(vOP.x*.34,vOP.z*1.9)).r;
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.45,smoothstep(.56,.7,sc)*wear*.8);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.36,.3),smoothstep(.45,.8,f.g)*wear*.28);
    float cr=(1.-smoothstep(.0,.022,texture2D(uGrain,vOP.xz*.034+f.gr*.004).a))*smoothstep(.5,.62,g.g);diffuseColor.rgb*=1.-cr*.5;
    float dust=smoothstep(7.6,10.,ax)+smoothstep(15.6,17.4,az);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.29,.22),clamp(dust,0.,1.)*mix(.12,.62,f.g));
    dH=h.b*.0035+f.r*.004-cr*.01;dR=-.22*smoothstep(.4,.7,g.g)+.12*f.r;`,
  logam: `vec4 g=tri(vOP*.8,vON),f=tri(vOP*4.,vON);float ru=smoothstep(.53,.68,g.g*.7+f.r*.3);diffuseColor.rgb=mix(diffuseColor.rgb*mix(.8,1.1,f.g),vec3(.2,.075,.03)*mix(.6,1.4,f.r),ru*.85);dR=ru*.4+f.r*.1;dM=-ru*.65;dH=ru*f.r*.01;`,
  plastik: `vec4 g=tri(vOP*.5,vON);float dr=texture2D(uGrain,vec2(atan(vON.x,vON.z)*.9,vOP.y*.07)).g;diffuseColor.rgb*=mix(.8,1.08,g.g);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.35+vec3(.05,.045,.035),smoothstep(.48,.75,dr)*.6);dR=.35*smoothstep(.4,.7,dr);dH=g.r*.006;`,
  kayu: `float seg=fract(vOP.y/.44),ri=smoothstep(.07,.0,seg)+smoothstep(.95,1.,seg);float gr=texture2D(uGrain,vec2((vOP.x+vOP.z)*5.,vOP.y*.25)).r;diffuseColor.rgb*=mix(.6,1.3,gr);diffuseColor.rgb*=1.-ri*.5;dH=ri*.008+gr*.003;dR=gr*.2;`,
  kain: `vec4 g=tri(vOP*1.25,vON),f=tri(vOP*9.,vON);float kn=1.-smoothstep(.0015,.006,length(fwidth(vOP)));vec2 q=vec2(atan(vOP.x,vOP.z)*70.,vOP.y*230.);q.y+=abs(fract(q.x)-.5)*1.6;float w=sin(q.y*6.283)*.5+.5;diffuseColor.rgb*=mix(.9,1.06,g.g)*mix(1.,mix(.72,1.12,w),kn);dN=vec3((g.g-.5)*.5,(w-.5)*.35*kn,(g.r-.5)*.12);`,
  jemur: `vec4 g=texture2D(uGrain,vec2(vOP.z*.55,vOP.y*.11)),f=texture2D(uGrain,vOP.zy*4.);diffuseColor.rgb*=mix(.66,1.14,g.g)*mix(.88,1.06,f.b);dH=g.g*.12;`,
  karet: `vec4 g=tri(vOP*8.,vON);float w=sin(vOP.x*95.+vOP.y*30.);diffuseColor.rgb*=mix(.7,1.3,g.r)*(.85+.15*w);dH=w*.004;`,
  kulit: `vec4 g=tri(vOP*1.7,vON),f=tri(vOP*11.,vON);diffuseColor.rgb*=mix(.74,1.1,g.g)*mix(.88,1.06,f.b);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.42,smoothstep(.56,.76,g.r)*.4);dN=(f.rgb-.5)*.2;dR=g.r*.12;`,
  sepatu: `vec4 g=tri(vOP*3.,vON);diffuseColor.rgb*=mix(.78,1.05,g.g);dN=(g.rgr-.5)*.12;`,
  raket: `dR=.1*tri(vOP*3.,vON).r;`, paruh: `vec4 g=tri(vOP*2.5,vON);diffuseColor.rgb*=mix(.65,1.15,g.g);dH=g.r*.01;`,
  mata: `float z=-vON.z,d=length(vON.xy*uPup.xy),q=atan(vON.y,vON.x);float ir=1.-smoothstep(.62,.72,length(vON.xy));float st=texture2D(uGrain,vec2(q*.5,length(vON.xy)*.12)).r;
    vec3 ic=uDark*mix(.45,1.7,st);ic=mix(ic*1.35,ic*.4,smoothstep(.35,.7,length(vON.xy)));diffuseColor.rgb=z>0.?mix(vec3(.02,.014,.01),mix(ic,vec3(.004),1.-smoothstep(uPup.z*.85,uPup.z,d)),ir):vec3(.03);`,
  bola: `float sm=abs(vON.z-1.05*(vON.x*vON.x-vON.y*vON.y));vec4 g=tri(vOP*4.,vON);float se=1.-smoothstep(.07,.11,sm);diffuseColor.rgb=mix(diffuseColor.rgb*mix(.72,1.2,g.b),vec3(.82,.84,.76),se);dH=-se*.02+g.b*.012;`,
  burung: `vec4 g=tri(vOP*2.4,vON);diffuseColor.rgb*=mix(.6,1.25,g.g)*mix(.8,1.1,g.b);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.09,.2,.17),smoothstep(.5,.7,g.r)*.3);dH=g.r*.02;`,
  bulu: `vec4 g=tri(vOP*1.4,vON),f=tri(vOP*7.,vON);diffuseColor.rgb*=mix(.72,1.1,g.g)*mix(.75,1.15,f.b);diffuseColor.rgb=mix(diffuseColor.rgb,uDark,smoothstep(.5,.78,g.r)*.35);dN=vec3(f.r,f.b,g.r)*.9-.45;`,
  belang: `vec4 g=tri(vOP*1.3,vON),f=tri(vOP*7.,vON);float st=sin(vOP.y*25.+g.g*8.+abs(vOP.x)*9.);diffuseColor.rgb=mix(diffuseColor.rgb*1.08,uDark*.8,smoothstep(.25,.85,st)*.75);diffuseColor.rgb*=mix(.72,1.25,f.b);dN=vec3(f.r,f.b,g.r)*.8-.4;`,
  unggas: `vec2 q=vec2(atan(vOP.x,-vOP.z)*3.2,vOP.y*13.);q.x+=mod(floor(q.y),2.)*.5;vec2 k=fract(q)-vec2(.5,1.);float fe=length(k*vec2(1.5,.95)),ed=smoothstep(.62,.8,fe);vec4 f=tri(vOP*6.,vON);
    float hu=hash3(vec3(floor(q),1.));diffuseColor.rgb*=mix(.65,1.35,hu)*mix(.8,1.15,f.b);diffuseColor.rgb=mix(diffuseColor.rgb,uDark*.45,ed*.8);diffuseColor.rgb*=1.-.35*(1.-smoothstep(.0,.1,abs(k.x)))*(1.-ed);float vn=1.-smoothstep(.002,.008,length(fwidth(vOP)));diffuseColor.rgb*=1.+.22*sin(k.y*70.+abs(k.x)*60.)*vn;dN=vec3(k.x*.5,-k.y*.35,0.);dR=-.15*hu;`,
  sisik: `vec4 g=tri(vOP*1.6,vON),f=tri(vOP*4.4,vON);float sc=smoothstep(.02,.2,f.a);diffuseColor.rgb*=mix(.42,1.12,sc)*mix(.8,1.12,g.g);diffuseColor.rgb=mix(diffuseColor.rgb,uDark*.7,smoothstep(.52,.62,g.r)*.75);dR=.12*(1.-sc);`,
  tanah: `vec4 g=tri(vOP*.006,vON),f=tri(vOP*.05,vON);diffuseColor.rgb=mix(vec3(.045,.075,.025),vec3(.13,.12,.1),smoothstep(.42,.58,g.g))*mix(.6,1.3,f.g);`,
  daun: `vec4 g=tri(vOP*.3,vON),q=tri(vOP.yzx*.3+.37,vON.yzx),f=tri(vOP*1.1,vON);float cl=g.r*.6+f.r*.4;diffuseColor.rgb*=mix(.18,1.75,smoothstep(.22,.78,cl))*mix(.7,1.25,g.g);dN=vec3(g.r,f.r,q.r)*3.-1.5;`,
  genteng: `vec3 fn=normalize(cross(dFdx(vOP),dFdy(vOP)));bool ax=abs(fn.x)>abs(fn.z);float u=ax?vOP.z:vOP.x,v=vOP.y*2.4,fl=step(vSz.y,.6);vec2 q=vec2(u*2.2,v*2.2),w=fwidth(q);float k=1.-smoothstep(.25,.9,max(w.x,w.y));vec2 c=fract(q);
    float hu=hash3(vec3(floor(q),vSd.x));vec4 g=tri(vOP*.12+vSd.x,vON);diffuseColor.rgb*=mix(1.,mix(.7,1.25,hu),k)*mix(.55,1.2,g.g);diffuseColor.rgb*=1.-k*.5*(1.-smoothstep(.0,.22,c.y));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.07,.085,.05),smoothstep(.52,.75,g.r)*.5);
    dH=k*(sin(c.x*6.283)*.05+c.y*.05);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.3,.29,.27)*mix(.5,1.15,g.g),fl);dH*=1.-fl;`,
  gedung: `bool ax=abs(vON.x)>.5;float up=step(.5,abs(vON.y)),W=ax?vSz.z:vSz.x,u=(ax?vOP.z:vOP.x)+W*.5,v=vOP.y+vSz.y*.5,nw=max(1.,floor(W/2.3)),cw=W/nw;vec2 q=vec2(u/cw,v/3.1),id=floor(q),c=fract(q),w=max(fwidth(q),vec2(1e-4));
    float face=ax?sign(vON.x)*2.:sign(vON.z),h1=hash3(vec3(id,vSd.x*40.+face)),h2=hash3(vec3(id.yx,vSd.y*31.+face)),h3=hash3(vec3(vSd,2.));vec2 lo=vec2(mix(.14,.26,h3),.3),hi=vec2(1.-lo.x,.82);
    vec2 a=smoothstep(lo-w,lo+w,c)*(1.-smoothstep(hi-w,hi+w,c)),fr=smoothstep(lo-.05-w,lo-.05+w,c)*(1.-smoothstep(hi+.05-w,hi+.05+w,c));float win=a.x*a.y*(1.-up),frm=fr.x*fr.y*(1.-up)-win;
    vec4 g=tri(vOP*.05+vSd.x,vON),f=tri(vOP*.4+vSd.y,vON);float dr=texture2D(uGrain,vec2(u*.16+vSd.x,v*.022)).g;
    diffuseColor.rgb*=mix(.62,1.1,g.g)*mix(.85,1.08,f.r);diffuseColor.rgb*=mix(vec3(1.),vec3(.42,.39,.35),smoothstep(.47,.72,dr)*.75);diffuseColor.rgb*=mix(.55,1.,smoothstep(0.,3.,v));
    float sl=(1.-smoothstep(.0,.05+w.y,abs(c.y-.02)))*(1.-up);diffuseColor.rgb*=1.-sl*.4;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.6,.55),frm*.8);
    float mid=(1.-smoothstep(.0,.02+w.x,abs(c.x-.5)))*win;vec3 cur=mix(vec3(.5,.46,.38),vec3(.3,.12,.1),step(.8,h2))*step(.62,h1)*smoothstep(.42,.4,abs(c.x-.5)*step(.5,h2)+c.y*0.);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.02,.028,.035)+cur*.35,win);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.5),mid*.8);
    vec2 ac=abs(c-vec2(.5,.17))-vec2(.17,.075);float acu=(1.-smoothstep(-w.x,w.x,max(ac.x,ac.y)))*step(.74,h2)*(1.-up);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.6,.6,.57)*(length((c-vec2(.56,.17))*vec2(cw,3.1))<.18?.35:1.),acu);
    dR=-win*.82;dM=win*.25;dE=vec3(1.,.62,.27)*win*(1.-mid)*step(.55,h1)*mix(.5,1.6,h2);dH=(frm*.06-win*.05+acu*.12+f.r*.03)*(1.-smoothstep(.1,.5,w.x));`,
};
const NOISE = `uniform sampler2D uGrain;varying vec3 vOP;varying vec3 vON;varying vec3 vSz;flat varying vec2 vSd;uniform vec3 uDark;uniform vec3 uPup;uniform float uNight;
  vec4 tri(vec3 p,vec3 n){vec3 w=pow(abs(n)+1e-3,vec3(4.));w/=w.x+w.y+w.z;return texture2D(uGrain,p.zy)*w.x+texture2D(uGrain,p.xz)*w.y+texture2D(uGrain,p.xy)*w.z;}
  float hash3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973)+.11);p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
  vec3 dent(vec3 P,vec3 n,float h,float fd){vec3 sx=dFdx(P),sy=dFdy(P),r1=cross(sy,n),r2=cross(n,sx);float d=dot(sx,r1)*fd;vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*n-g);}`;
const FULL = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';

class Look {
  constructor(world) { this.W = world; this.R = world.R; this.i = 1; this.env = {}; this.pelts = []; this.U = { uGrain: { value: null }, uNight: { value: 0 }, time: { value: 0 } }; }
  get real() { return !!LOOKS[this.i].real; }

  // Derau berulang: R halus, G bercak, B butir, A retak/sisik
  grain() {
    if (this.U.uGrain.value) return; const N = 256, d = new Uint8Array(N * N * 4); let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const val = (f0, oct) => { const o = new Float32Array(N * N); let amp = 1, sum = 0, f = f0; for (let k = 0; k < oct; k++, f *= 2, amp *= .5) { if (f > N) break; const G = Float32Array.from({ length: f * f }, rnd); sum += amp; for (let y = 0; y < N; y++) { const v = y * f / N, j = v | 0, b = v - j, sb = b * b * (3 - 2 * b), j1 = (j + 1) % f; for (let x = 0; x < N; x++) { const u = x * f / N, i = u | 0, a = u - i, sa = a * a * (3 - 2 * a), i1 = (i + 1) % f; o[y * N + x] += amp * ((G[j * f + i] * (1 - sa) + G[j * f + i1] * sa) * (1 - sb) + (G[j1 * f + i] * (1 - sa) + G[j1 * f + i1] * sa) * sb); } } } let lo = 9, hi = -9; for (const v of o) { if (v < lo) lo = v; if (v > hi) hi = v; } return o.map((v) => (v - lo) / (hi - lo)); };
    const C = 14, P = Array.from({ length: C * C }, () => [rnd(), rnd()]), cr = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * C, v = y / N * C, i = u | 0, j = v | 0; let a = 9, b = 9; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const c = P[((j + q + C) % C) * C + (i + p + C) % C], e = Math.hypot(i + p + c[0] - u, j + q + c[1] - v); if (e < a) { b = a; a = e; } else if (e < b) b = e; } cr[y * N + x] = Math.min(1, b - a); }
    [val(12, 4), val(4, 6), val(64, 2), cr].forEach((c, k) => { for (let i = 0; i < N * N; i++) d[i * 4 + k] = c[i] * 255; });
    const t = this.U.uGrain.value = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  }

  // Pasang corak pada bahan bawaan three.js. shell: lapisan bulu
  patch(m, sh, shell) {
    const kind = m.userData.kind; if (!this.real || !GRAIN[kind]) return; const u = m.userData, body = GRAIN[kind];
    Object.assign(sh.uniforms, { uGrain: this.U.uGrain, uNight: this.U.uNight, uDark: { value: u.dark || new THREE.Color(0, 0, 0) }, uPup: { value: u.pup || new THREE.Vector3(1.9, .8, .42) } });
    if (shell) Object.assign(sh.uniforms, { uLen: { value: shell.len }, uDen: { value: shell.den }, uN: { value: shell.n } });
    const inst = kind === 'gedung' || kind === 'genteng' || kind === 'daun', local = !!u.local;
    sh.vertexShader = 'varying vec3 vOP;varying vec3 vON;varying vec3 vSz;flat varying vec2 vSd;' + (shell ? 'varying float vSh;uniform float uLen,uN;' : '') + '\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vSz=vec3(1.);vSd=vec2(0.);vOP=position;vON=normal;
      ${inst ? `#ifdef USE_INSTANCING
        vSz=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));vOP=position*vSz;vSd=fract(instanceMatrix[3].xz*.1373);
      #endif` : local ? '' : 'vOP=(modelMatrix*vec4(position,1.)).xyz;vON=normalize(mat3(modelMatrix)*normal);'}
      ${shell ? 'vSh=(float(gl_InstanceID)+1.)/uN;vec3 dn=normalize((vec4(0.,-1.,0.,0.)*modelMatrix).xyz);transformed+=normal*uLen*vSh+dn*uLen*.5*vSh*vSh;' : ''}`);
    sh.fragmentShader = NOISE + (shell ? 'varying float vSh;uniform float uDen;' : '') + '\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat dR=0.,dM=0.,dH=0.;vec3 dE=vec3(0.),dN=vec3(0.);{${body}}${inst || kind === 'tanah' ? 'diffuseColor.rgb*=mix(vec3(1.),vec3(.07,.1,.17),smoothstep(.5,1.,uNight));' : 'dH*=1.-smoothstep(.008,.03,length(fwidth(vOP)));'}
        ${shell ? `{const mat3 Q=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6);vec4 k=tri(vOP*2.1,vON);vec3 nq=Q*vON,c=Q*vOP*uDen+(k.rgb-.5)*(1.6+2.2*vSh),id=floor(c);float r=hash3(id+17.),tip=.3+.7*r;vec3 f=fract(c)-.5+(vec3(r,hash3(id+5.),hash3(id+31.))-.5)*.5;f-=nq*dot(f,nq);float a=1.-smoothstep(.28,.52,length(f)+vSh*.3);a*=1.-smoothstep(tip-.1,tip,vSh);if(a<.06)discard;diffuseColor.a*=a;diffuseColor.rgb*=mix(.4,1.22,vSh)*mix(.78,1.2,r);dH=0.;}` : ''}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+dR,.04,1.);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=clamp(metalnessFactor+dM,0.,1.);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal=normalize(dent(-vViewPosition,normal,dH,faceDirection)+(viewMatrix*vec4(dN,0.)).xyz);')
      .replace('#include <emissivemap_fragment>', kind === 'gedung' ? 'totalEmissiveRadiance=dE*uNight*2.2;' : '#include <emissivemap_fragment>');
  }
  // Catat sifat asli bahan sekali, lalu atur sesuai tingkat
  prep(m) {
    const u = m.userData; if (u.raw || !m.color) return; if (!u.siap) { u.siap = 1; if (!u.c0) u.c0 = m.color.clone(); u.r0 = m.roughness; u.m0 = m.metalness; u.e0 = m.emissive && m.emissive.clone(); m.onBeforeCompile = (s) => this.patch(m, s, u.shell); m.customProgramCacheKey = () => (this.real ? 'n' + u.kind + (u.local ? 'l' : '') + (u.shell ? 's' : '') : '0'); }
    const k = this.real && KINDS[u.kind]; m.color.copy(u.c0); if (u.e0) m.emissive.copy(u.e0); if (this.real) { m.color.convertSRGBToLinear(); if (u.e0) m.emissive.convertSRGBToLinear(); }
    if (m.isMeshStandardMaterial) { m.roughness = k ? k.r : u.r0; m.metalness = k ? k.m || 0 : u.m0; }
    if (m.isMeshPhysicalMaterial) { m.clearcoat = k ? k.cc || 0 : 0; m.clearcoatRoughness = k ? k.ccr || 0 : 0; m.sheen = k ? k.sh || 0 : 0; m.sheenRoughness = .55; if (k && k.sh) m.sheenColor.copy(m.color).lerp(new THREE.Color(1, 1, 1), .25); }
    m.needsUpdate = true;
  }
  tint(m, c) { m.userData.c0 = new THREE.Color(c); m.color.copy(m.userData.c0); if (this.real) m.color.convertSRGBToLinear(); }
  each(root, f) { root.traverse((o) => { if (o.material) for (const m of [].concat(o.material)) f(m, o); }); }

  set(i) {
    const W = this.W, R = this.R, was = LOOKS[this.i], L = LOOKS[i]; this.i = i; const real = this.real; W.maxPr = L.pr; W.fn = 0; W.fa = .016;
    if (real) { this.grain(); this.build(); }
    R.shadowMap.type = real ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; const sh = W.sun.shadow; W.sun.castShadow = !!L.shadow; sh.radius = real ? 2.4 : 1; if (L.shadow && sh.mapSize.x !== L.shadow) { sh.mapSize.set(L.shadow, L.shadow); if (sh.map) { sh.map.dispose(); sh.map = null; } }
    R.toneMapping = real && !L.post ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
    const done = new Set(), go = (m) => { if (!done.has(m)) { done.add(m); this.prep(m); } }; this.each(W.S, go); Object.values(W.mats).forEach(go);
    for (const o of W.inst) { const c = o.instanceColor; if (!o.userData.c0) o.userData.c0 = c.array.slice(); c.array.set(o.userData.c0); if (real) for (let k = 0; k < c.array.length; k++) c.array[k] = c.array[k] <= .04045 ? c.array[k] / 12.92 : ((c.array[k] + .055) / 1.055) ** 2.4; c.needsUpdate = true; }
    W.disc.visible = !real; W.skyMesh.visible = !real; W.clouds.forEach((c) => { c.visible = !real; }); if (this.more) this.more.visible = real;
    W.ball.material.emissiveIntensity = real ? .16 : .55; if (!L.post && this.rt) this.free(); this.fur(); const id = W.sid; W.sid = null; W.stage(id); return was;
  }

  // Pepohonan dan toren di kejauhan, hanya untuk tingkat nyata
  build() {
    if (this.more) return; const W = this.W, g = this.more = new THREE.Group(), M = new THREE.Object3D(), c = new THREE.Color(), r = (i) => { const v = Math.sin(i * 91.7) * 43758.5; return v - Math.floor(v); };
    const ico = new THREE.IcosahedronGeometry(1, 4), p = ico.attributes.position, at = {}; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .16 * Math.sin(x * 5 + y * 3) * Math.cos(z * 6 - y * 4) + .09 * Math.sin(x * 13 + z * 11 + y * 9); p.setXYZ(i, x * k, y * k * .86, z * k); (at[[x, y, z].map((v) => Math.round(v * 1e3)).join()] ||= []).push(i); }
    ico.computeVertexNormals(); const nn = ico.attributes.normal, nv = new THREE.Vector3(); for (const l of Object.values(at)) { nv.set(0, 0, 0); for (const i of l) nv.add(new THREE.Vector3(nn.getX(i), nn.getY(i), nn.getZ(i))); nv.normalize(); for (const i of l) nn.setXYZ(i, nv.x, nv.y, nv.z); }
    const N = 560, leaf = new THREE.MeshStandardMaterial({ roughness: .8 }); leaf.userData.kind = 'daun'; const T = new THREE.InstancedMesh(ico, leaf, N); let n = 0;
    for (let i = 0; n < N && i < 900; i++) { const x = (r(i) - .5) * 230, z = (r(i + .4) - .62) * 210; if (Math.abs(x) < 16 && Math.abs(z) < 23) continue; const h = -9 + 5 + r(i + .2) * 5; for (let k = 0; k < 3 && n < N; k++) { const s = 1.7 + r(i + k * .13) * 1.8; M.position.set(x + (r(i + k) - .5) * 3.4, h + (r(i + k * 2.1) - .3) * 2, z + (r(i + k * 1.7) - .5) * 3.4); M.rotation.set(r(i + k) * 6, r(k + i * 2) * 6, 0); M.scale.setScalar(s); M.updateMatrix(); T.setMatrixAt(n, M.matrix); T.setColorAt(n, c.setHSL(.22 + r(i) * .09, .5, .2 + r(i + .6) * .13)); n++; } }
    T.count = n; const tank = new THREE.MeshStandardMaterial({ roughness: .5 }); const K = new THREE.InstancedMesh(new THREE.CylinderGeometry(.8, .8, 1.9, 14), tank, W.flats.length); W.flats.forEach((f, i) => { M.position.set(f.x + (r(i) - .5) * f.w * .6, f.y + 1.1, f.z + (r(i + .3) - .5) * f.d * .6); M.rotation.set(0, 0, 0); M.scale.setScalar(.8 + r(i + .5) * .5); M.updateMatrix(); K.setMatrixAt(i, M.matrix); K.setColorAt(i, c.set(['#f08a24', '#2c7fc0', '#d8d4c8', '#3a3f44'][i % 4])); });
    g.add(T, K); W.S.add(g); W.inst.push(T, K);
    this.lamps = [-1, 1].map((s) => { const l = new THREE.PointLight('#ffb45e', 0, 16, 1.6); l.position.set(s * 9, 3.2, 6); g.add(l); return l; });
    // langit: gradasi, cahaya matahari, awan, bintang
    this.skyU = { uGrain: this.U.uGrain, time: this.U.time, sd: { value: new THREE.Vector3() }, zen: { value: new THREE.Vector3() }, hor: { value: new THREE.Vector3() }, glow: { value: new THREE.Vector3() }, gnd: { value: new THREE.Vector3() }, cov: { value: .5 }, night: { value: 0 }, env: { value: 0 } };
    const mat = this.skyR = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU, vertexShader: 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 p;uniform sampler2D uGrain;uniform float time,cov,night,env;uniform vec3 sd,zen,hor,glow,gnd;
        float cl(vec2 q){return texture2D(uGrain,q).g*.62+texture2D(uGrain,q*2.7+.3).g*.26+texture2D(uGrain,q*7.1).r*.12;}
        float h(vec2 q){return fract(sin(dot(q,vec2(41.3,289.1)))*45758.5);}
        void main(){vec3 d=normalize(p);float y=max(d.y,0.),m=max(dot(d,sd),0.);vec3 k=mix(hor,zen,1.-exp(-y*5.));k+=glow*(pow(m,6.)*.22+pow(m,40.)*.55)*(1.-night);
          vec2 q=d.xz/(y+.13)*.075+time*.0011;float c=cl(q),a=smoothstep(1.-cov,1.-cov+.2,c)*smoothstep(.0,.07,y);float sh=smoothstep(.0,.26,cl(q+sd.xz*.018)-(1.-cov));
          vec3 lit=mix(vec3(1.05,1.03,1.)*(hor*.5+.42)+glow*.35*pow(m,3.),zen*.8+hor*.42,sh*.8);lit=mix(lit,hor*.9+vec3(.006),step(.9,night));k=mix(k,lit,a*.9);
          if(night>.5&&env<.5){vec2 g=vec2(atan(d.x,d.z)*70.,d.y*100.),f=fract(g)-.5;k+=step(.972,h(floor(g)))*smoothstep(.13,.02,length(f))*(1.-a)*.8*smoothstep(.05,.3,y);}
          k+=vec3(1.,.8,.5)*smoothstep(.9996,.9999,m)*40.*(1.-night)*(1.-a)*(1.-env);
          k=mix(k,gnd,smoothstep(.0,-.06,d.y)*env);gl_FragColor=vec4(k,1.);
          #include <tonemapping_fragment>
          #include <encodings_fragment>
        }` });
    const s = new THREE.Mesh(new THREE.SphereGeometry(400, 48, 24), mat); s.renderOrder = -2; g.add(s); this.envS = new THREE.Scene(); this.envS.add(new THREE.Mesh(new THREE.SphereGeometry(50, 48, 24), mat));
  }

  // Dipanggil World.stage setelah suasana kartun dipasang
  stage(id) {
    const W = this.W, S = W.S, L = LOOKS[this.i]; S.environment = null; if (!this.real) { S.fog.near = 60; S.fog.far = 300; return; } const p = REAL[id], U = this.skyU, sd = new THREE.Vector3(...p.dir);
    W.sun.position.copy(sd); W.sun.color.set(p.sun).convertSRGBToLinear(); W.sun.intensity = p.i; W.hemi.intensity = 0; U.sd.value.copy(sd).normalize(); for (const k of ['zen', 'hor', 'glow', 'gnd']) U[k].value.set(...p[k]); U.cov.value = p.cloud; U.night.value = p.night; this.U.uNight.value = p.night;
    S.fog.color.setRGB(...p.hor); S.fog.near = 26; S.fog.far = id === 'malam' ? 330 : 380; this.R.toneMappingExposure = p.exp; this.p = p; W.bulbM.emissiveIntensity = p.night > .9 ? 7 : p.night ? 4 : 0; this.lamps.forEach((l) => { l.intensity = p.night > .9 ? 1.1 : p.night; });
    if (!this.env[id]) { U.env.value = 1; const g = this.pm || (this.pm = new THREE.PMREMGenerator(this.R)); this.env[id] = g.fromScene(this.envS, .02, .1, 100).texture; U.env.value = 0; } S.environment = this.env[id]; if (L.post) this.R.toneMappingExposure = 1;
  }

  // Bulu: lapisan tipis bertumpuk dengan helai yang makin runcing
  fur() {
    for (const o of this.pelts) if (o.parent) o.parent.remove(o); this.pelts = []; if (!LOOKS[this.i].post) return; const W = this.W, mats = this.furM || (this.furM = new Map());
    const add = (o) => { const base = o.material, P = PELT[base.userData.kind]; if (!P || o.userData.bald) return; const f = o.userData.fur || 1, key = base.uuid + f; let m = mats.get(key);
      if (!m) { m = new THREE.MeshPhysicalMaterial({ transparent: true }); m.userData = { ...base.userData, siap: 0, c0: undefined, shell: { ...P, len: P.len * f } }; m.color.copy(base.userData.c0); if (base.userData.kind === 'bola') { m.emissive.copy(base.userData.e0); m.emissiveIntensity = .16; } this.prep(m); mats.set(key, m); }
      const s = o.geometry; let g = s.userData.bulu; if (!g) { g = s.userData.bulu = new THREE.InstancedBufferGeometry(); g.index = s.index; g.attributes = s.attributes; g.boundingSphere = s.boundingSphere || (s.computeBoundingSphere(), s.boundingSphere); } g.instanceCount = P.n; const q = new THREE.Mesh(g, m), v = new THREE.Vector3(); q.receiveShadow = true;
      q.onBeforeRender = (r, sc, cam) => { const d = v.setFromMatrixPosition(q.matrixWorld).distanceTo(cam.position); g.instanceCount = d > 17 ? 0 : P.n; }; o.add(q); this.pelts.push(q); };
    const all = []; for (const p of W.players) p.g.traverse((o) => { if (o.isMesh && !this.pelts.includes(o)) all.push(o); }); all.push(W.ball); all.forEach(add);
  }
  adopt(P) { this.each(P.g, (m) => { if (!m.userData.siap) this.prep(m); }); }

  // ---- gambar satu kamera
  free() { for (const t of [this.rt, this.ao, this.half, ...this.mip]) t.dispose(); this.rt.depthTexture.dispose(); this.rt = null; }
  size(w, h) {
    if (this.rt && this.rt.width === w && this.rt.height === h) return; if (this.rt) this.free(); const H = (a, b) => new THREE.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), { type: THREE.HalfFloatType, depthBuffer: false });
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 }); this.rt.depthTexture = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); this.ao = H(w / 2, h / 2); this.half = H(w / 2, h / 2); this.mip = [4, 8, 16, 32].map((k) => H(w / k, h / k));
  }
  passes() {
    if (this.quad) return; this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.qs = new THREE.Scene(); this.qs.add(this.quad); this.qc = new THREE.Camera();
    const mk = (f, u, o = {}) => new THREE.ShaderMaterial({ vertexShader: FULL, fragmentShader: 'varying vec2 u;' + f, uniforms: u, depthTest: false, depthWrite: false, toneMapped: false, ...o }), T = () => ({ value: null }), V = () => ({ value: new THREE.Vector2() });
    const D = 'uniform sampler2D tD;uniform mat4 iP;vec3 V(vec2 q){vec4 c=iP*vec4(vec3(q,textureLod(tD,q,0.).x)*2.-1.,1.);return c.xyz/c.w;}';
    this.mAO = mk(D + `uniform vec2 px;uniform float pj;void main(){vec3 p=V(u);if(-p.z>95.){gl_FragColor=vec4(1.,-p.z,0.,1.);return;}
      vec3 r=V(u+vec2(px.x,0.))-p,l=p-V(u-vec2(px.x,0.)),t=V(u+vec2(0.,px.y))-p,b=p-V(u-vec2(0.,px.y));vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
      float R=.75,ph=fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))))*6.283,s=0.;
      for(int i=0;i<12;i++){float k=(float(i)+.5)/12.,a=ph+float(i)*2.4;vec3 v=V(u+vec2(cos(a),sin(a))*k*R*pj/-p.z*vec2(px.x/px.y,1.))-p;float d=dot(v,v);s+=max(0.,dot(v,n)-.012-.0012*-p.z)/(d+.02)*max(0.,1.-d/(R*R));}
      gl_FragColor=vec4(pow(max(0.,1.-s*.2),1.5),-p.z,0.,1.);}`, { tD: T(), iP: { value: new THREE.Matrix4() }, px: V(), pj: { value: 1 } });
    this.mDown = mk('uniform sampler2D t;uniform vec2 px;uniform float th;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);vec3 s=min(textureLod(t,u+o*px,0.).rgb,vec3(30.));if(th>0.){float l=max(s.r,max(s.g,s.b));s*=max(0.,l-th)/(l+1e-4)/(1.+l*.08);}c+=s;}gl_FragColor=vec4(c*.25,1.);}', { t: T(), px: V(), th: { value: 0 } });
    this.mUp = mk('uniform sampler2D t;uniform vec2 px;void main(){vec3 c=textureLod(t,u,0.).rgb*4.;for(int i=0;i<4;i++){float a=float(i)*1.5708;vec2 o=vec2(cos(a),sin(a));c+=textureLod(t,u+o*px*1.4,0.).rgb*2.+textureLod(t,u+(o+vec2(-o.y,o.x))*px,0.).rgb;}gl_FragColor=vec4(c/16.,1.);}', { t: T(), px: V() }, { blending: THREE.AdditiveBlending, transparent: true });
    this.mOut = mk(`uniform sampler2D tC,tA,tH,tB;uniform vec2 px,ap;uniform float ex,tm,ng;uniform vec3 gr;
      vec3 aces(vec3 c){const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=A*(c/.6);c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.432951)+.238081);return clamp(B*c,0.,1.);}
      void main(){vec3 c=textureLod(tC,u,0.).rgb;float z=textureLod(tA,u,0.).y,a=.02,w=.02;
        for(int i=0;i<4;i++)for(int j=0;j<4;j++){vec2 s=textureLod(tA,u+(vec2(float(i),float(j))-1.5)*ap,0.).xy;float k=exp(-abs(s.y-z)/(.06+z*.02));a+=s.x*k;w+=k;}a/=w;
        float co=smoothstep(34.,150.,z);if(co>.01){vec3 b=vec3(0.);float bw=0.;for(int i=0;i<12;i++){float r=sqrt((float(i)+.5)/12.)*co*2.2,t=float(i)*2.4;vec2 q=u+vec2(cos(t),sin(t))*r*px*2.;float k=step(26.,textureLod(tA,q,0.).y)+1e-4;b+=min(textureLod(tH,q,0.).rgb,vec3(8.))*k;bw+=k;}c=mix(c,b/bw,smoothstep(0.,.3,co));}
        c*=mix(1.,a,.92);c+=textureLod(tB,u,0.).rgb*.055;c=aces(c*ex*gr);
        float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,1.06);c=mix(c,c*c*(3.-2.*c),.16);vec2 q=u-.5;c*=1.-dot(q,q)*.42;
        c=mix(c*12.92,1.055*pow(max(c,vec3(0.)),vec3(1./2.4))-.055,step(.0031308,c));c+=(fract(sin(dot(gl_FragCoord.xy+tm,vec2(12.9898,78.233)))*43758.5)-.5)*.016;gl_FragColor=vec4(c,1.);}`,
    { tC: T(), tA: T(), tH: T(), tB: T(), px: V(), ap: V(), ex: { value: 1 }, tm: { value: 0 }, ng: { value: 0 }, gr: { value: new THREE.Vector3(1, 1, 1) } });
  }
  pass(m, to, set) { for (const k in set) { const v = m.uniforms[k]; if (Array.isArray(set[k])) v.value.set(...set[k]); else v.value = set[k]; } this.quad.material = m; this.R.setRenderTarget(to); this.R.render(this.qs, this.qc); }
  render(cam, x, y, w, h, first) {
    const R = this.R, S = this.W.S, pr = R.getPixelRatio(); R.shadowMap.autoUpdate = first; this.U.time.value = performance.now() / 1000;
    if (!LOOKS[this.i].post) { R.setViewport(x, y, w, h); R.setScissor(x, y, w, h); return R.render(S, cam); }
    this.passes(); this.size(Math.max(2, Math.floor(w * pr)), Math.max(2, Math.floor(h * pr))); const t = this.rt, W = t.width, H = t.height;
    R.setRenderTarget(t); R.render(S, cam); const ac = R.autoClear;
    this.pass(this.mAO, this.ao, { tD: t.depthTexture, iP: cam.projectionMatrixInverse, px: [2 / W, 2 / H], pj: cam.projectionMatrix.elements[5] * .5 });
    this.pass(this.mDown, this.half, { t: t.texture, px: [.5 / W, .5 / H], th: 0 }); this.mip.forEach((m, i) => { const s = i ? this.mip[i - 1] : this.half; this.pass(this.mDown, m, { t: s.texture, px: [1 / s.width, 1 / s.height], th: i ? 0 : 1.05 }); });
    R.autoClear = false; for (let i = this.mip.length - 1; i > 0; i--) { const s = this.mip[i]; this.pass(this.mUp, this.mip[i - 1], { t: s.texture, px: [1 / s.width, 1 / s.height] }); } R.autoClear = ac;
    R.setRenderTarget(null); R.setViewport(x, y, w, h); R.setScissor(x, y, w, h);
    this.pass(this.mOut, null, { tC: t.texture, tA: this.ao.texture, tH: this.half.texture, tB: this.mip[0].texture, px: [1 / W, 1 / H], ap: [2 / W, 2 / H], ex: this.p.exp, tm: performance.now() % 1000, gr: this.p.tint });
  }
}
