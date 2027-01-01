// Gelände mit Detailstufen
import * as THREE from 'three';
import { EX, ZF, ZC } from './eigergeo.js';
import { YW } from './verzgeo.js'; import { HAU, rivS, terrainH, SIZE, W, forest, lakeNear, cityAt, TR, farm, airAt, snowAt, wet, built, TOWN, townLevel } from './world.js';
import { clamp, smooth } from './util.js';
import { groundTextures, waterNormal } from './textures.js';
const N = 40, SK = 1;
let idx;
function indices() { const M = N + 1 + SK * 2, a = []; for (let j = 0; j < M - 1; j++) for (let i = 0; i < M - 1; i++) { const p = j * M + i; a.push(p, p + M, p + 1, p + 1, p + M, p + M + 1); } return new THREE.BufferAttribute(new Uint16Array(a), 1); }
export function terrainMaterial(tex, hq) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, envMapIntensity: .8 });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tG: { value: tex.grass }, tR: { value: tex.rock }, tRN: { value: tex.rockN }, tGN: { value: tex.grassN }, uPo: { value: m.userData.po = Array.from({ length: 4 }, () => new THREE.Vector4(1e7, 1e7, 0, 0)) }, uHs: { value: HAU ? new THREE.Vector4(HAU.x, HAU.z, HAU.sn, HAU.cs) : new THREE.Vector4(1e7, 1e7, 1, 0) }, uPd: { value: m.userData.pd = Array.from({ length: 4 }, () => new THREE.Vector2(1, 0)) } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aB; attribute float aP; attribute vec2 aS; varying vec2 vS; varying float vP; varying vec4 vB; varying vec3 vW; varying vec3 vN2;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvB=aB; vP=aP; vS=aS; vW=position; vN2=normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec4 vB; varying vec2 vS; varying float vP; varying vec3 vW; varying vec3 vN2; uniform sampler2D tG,tR,tRN,tGN; uniform vec4 uPo[4]; uniform vec2 uPd[4]; uniform vec4 uHs; float gRock; float gSnow;
float hh(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float nn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}`)
      .replace('#include <map_fragment>', `
 ${TR ? '' : `if(vS.x>.0) discard; { /* hinter der Eigernordwand */ float eu=abs(vW.x-(${EX}.)); if(eu<105.&&vW.z>${ZF}.-.0016*eu*eu+4.&&vW.z<${ZC + 8}.&&vW.y>70.) discard; }` + '{ /* Untergeschoss des Hauses in Löhningen */ vec2 h=vW.xz-uHs.xy; { float a=dot(h,uHs.zw), w=dot(h,vec2(-uHs.w,uHs.z)); if(a>-7.2&&a<-2.&&w>-7.95&&w<-2.4) discard; } /* Garage */ if(abs(dot(h,uHs.zw))<8.1){ float w=dot(h,vec2(-uHs.w,uHs.z)); if(w>-2.25&&w<7.9) discard; } } for(int i=0;i<4;i++){ vec2 q=vW.xz-uPo[i].xy; float u=dot(q,uPd[i]), v=abs(q.x*uPd[i].y-q.y*uPd[i].x), e=vW.y-uPo[i].z; if(uPo[i].w>0.?u>-1.5&&u<12.&&v<uPo[i].w&&e>-.05&&e<uPo[i].w*1.6:u>-3.5&&u<24.&&v<6.6&&e>-.4&&e<8.8) discard; }'}
 vec3 n0=normalize(vN2); float dist=length(vViewPosition); float sl=n0.y;
 vec4 g1=texture2D(tG,vW.xz*.16), g2=texture2D(tG,vW.xz*.021+.37); float mac=nn(vW.xz*.013), mac2=nn(vW.xz*.05);
 vec3 grass=mix(g1.rgb,g2.rgb*1.08,.35+.4*smoothstep(20.,160.,dist)); grass*=mix(vec3(.80,.92,.72),vec3(1.22,1.10,.92),mac); grass=mix(grass,grass*vec3(1.16,1.02,.72),smoothstep(55.,130.,vW.y)*.7);
 // Felder im Mittelland
 float cs=cos(.5),sn=sin(.5); vec2 fp=mat2(cs,-sn,sn,cs)*vW.xz; vec2 fs=vec2(92.,58.); vec2 fi=floor(fp/fs); vec2 ff=fract(fp/fs); float fr=hh(fi+3.7); float fe=min(min(ff.x,1.-ff.x)*fs.x,min(ff.y,1.-ff.y)*fs.y);
 float rows=.5+.5*sin((fr>.5?fp.x:fp.y)*2.6); rows=mix(.5,rows,1.-smoothstep(30.,130.,dist));
 vec3 fc= fr<.36?grass*1.08 : fr<.52? vec3(.40,.31,.115)*(.82+.3*rows) : fr<.64? vec3(.50,.42,.03)*(.8+.3*g1.a) : fr<.76? vec3(.115,.072,.043)*(.65+.6*rows) : fr<.90? vec3(.085,.155,.03)*(.7+.5*rows) : grass*vec3(.8,1.05,.75);
 fc=mix(grass*.7,fc,smoothstep(.6,1.6,fe)); grass=mix(grass,fc*(.85+.3*g1.a),vB.y);
 vec3 wood=vec3(.040,.062,.022)*(.65+.8*g1.a)*(.8+.4*mac2); wood=mix(vec3(.10,.075,.04)*(.6+.9*g1.a),wood,smoothstep(60.,240.,dist)); grass=mix(grass,wood,vB.x*.92);
 vec3 w3=pow(abs(n0),vec3(4.)); w3/=w3.x+w3.y+w3.z; vec4 rk=texture2D(tR,vW.zy*vec2(.045,.045))*w3.x+texture2D(tR,vW.xz*.045)*w3.y+texture2D(tR,vW.xy*.045)*w3.z; vec4 rf=texture2D(tR,(w3.x>w3.z?vW.zy:vW.xy)*.007+.2); vec3 rock=rk.rgb*(.55+.8*rf.a)*mix(vec3(1.0,.97,.92),vec3(.86,.90,.97),mac);
 vec2 np=vW.xz*.7+vec2(vW.y*.9,-vW.y*.75); float mc=nn(np*.055), mf=nn(np*.17); float hN=vW.y+(mac-.5)*46.+(rk.a-.5)*20.; gRock=smoothstep(.80,.68,sl+(rk.a-.5)*.07+(mc-.5)*.16+(mf-.5)*.10-smoothstep(118.,165.,hN)*.22); gRock=max(gRock,smoothstep(140.,172.,hN)*.75);
 gSnow=smoothstep(158.,172.,vW.y+(mac-.5)*40.+(mc-.5)*34.+(mf-.5)*16.+(rk.a-.5)*7.)*smoothstep(.42,.55,mix(.5,sl,.4)+(rk.a-.5)*.06+(mf-.5)*.34+(mc-.5)*.42);
 vec3 col=mix(grass,rock,gRock);
 { float a=vS.y*(1.-gRock), c=nn(vW.xz*.9), j=smoothstep(60.,10.,dist); vec3 pv=mix(vec3(.235,.225,.205),vec3(.165,.17,.165),smoothstep(.3,.7,mac2))*(.78+.34*c*j+.35*g1.a); col=mix(col,pv,smoothstep(.25,.75,a+(mf-.5)*.35)*step(.02,a)); }
 float sh=vB.w; col=mix(col,vec3(.30,.27,.21)*(.6+.8*g1.a),sh*(1.-gRock)); col=mix(col,vec3(.86,.90,.96)*(.88+.14*rf.a),gSnow);
 // Winter im Skigebiet: vB.z bis .6 Schneedecke, darüber präparierte Piste, vP Querlage
 float win=smoothstep(.10,.42,vB.z+(mf-.5)*.12), gr=smoothstep(.66,.92,vB.z); win*=mix(smoothstep(.40,.60,sl+(rk.a-.5)*.12+(mf-.5)*.2),1.,gr); if(win>0.){ float lane=vP/4.4, le=abs(fract(lane)-.5)*8.8; float cd=.5+.5*sin(vP*52.); cd=mix(.5,cd,1.-smoothstep(8.,34.,dist)); vec3 sn=mix(vec3(.60,.69,.82),vec3(.80,.86,.93),mac2)*(.90+.12*rf.a+.05*(g1.a-.5)*(1.-smoothstep(10.,60.,dist))); vec3 pi=vec3(.85,.89,.945)*(.93+.12*cd+.075*(mod(floor(lane),2.)-.5)-.12*smoothstep(4.0,4.4,le)*(1.-smoothstep(30.,140.,dist))); col=mix(col,mix(sn,pi,gr),win); gSnow=max(gSnow,win); gRock*=1.-win; } diffuseColor.rgb*=col;`)
      .replace('#include <normal_fragment_maps>', hq ? `{ vec2 ga=texture2D(tGN,vW.xz*.16).xy*2.-1.; vec2 ra=(w3.y>.5?texture2D(tRN,vW.xz*.045):w3.x>w3.z?texture2D(tRN,vW.zy*.045):texture2D(tRN,vW.xy*.045)).xy*2.-1.; vec2 q=mix(ga*.55,ra*.75,gRock)*(1.-gSnow*.7)*(1.-smoothstep(150.,900.,dist)*.6); vec3 wn=normalize(n0+(w3.y>.5||gRock<.5?vec3(q.x,0.,q.y):w3.x>w3.z?vec3(0.,q.y,q.x):vec3(q.x,q.y,0.))); normal=normalize((viewMatrix*vec4(wn,0.)).xyz); }` : '')
      .replace(/vW\.y\b/g, TR ? '(vW.y*.001+6.)' : 'vW.y').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(.97,.6,gSnow);');
  };
  return m;
}
export class Terrain {
  constructor(scene, hq) {
    this.tex = groundTextures(); this.mat = terrainMaterial(this.tex, hq); this.group = new THREE.Group(); scene.add(this.group); idx ||= indices();
    this.roots = []; const S = 2560; for (let z = SIZE.z0 - 600; z < SIZE.z1 + 600; z += S) for (let x = SIZE.x0 - 600; x < SIZE.x1 + 600; x += S) this.roots.push({ x, z, s: S, d: 0 });
    this.queue = []; this.job = null; this.detail = 1.55; this.count = 0;
  }
  node(n) {
    if (n.kids) return; const h = n.s / 2; n.kids = [0, 1, 2, 3].map(i => ({ x: n.x + (i & 1) * h, z: n.z + (i >> 1) * h, s: h, d: n.d + 1 }));
  }
  *build(n) {
    const c = n.s / N, M = N + 1 + SK * 2, m2 = M + 0, H = new Float32Array((N + 3) * (N + 3)), K = N + 3;
    for (let j = 0; j < K; j++) { for (let i = 0; i < K; i++) H[j * K + i] = terrainH(n.x + (i - 1) * c, n.z + (j - 1) * c, c); yield; }
    const P = new Float32Array(M * M * 3), Q = new Float32Array(M * M * 3), B = new Uint8Array(M * M * 4), V = new Float32Array(M * M), Sx = new Float32Array(M * M * 2).fill(-9), tw = TOWN.length && TOWN.some(t => n.x < t.x + t.R && n.x + n.s > t.x - t.R && n.z < t.z + t.R && n.z + n.s > t.z - t.R); let y0 = 1e9, y1 = -1e9;
    for (let j = 0; j < M; j++) { for (let i = 0; i < M; i++) {
      const a = clamp(i - 1, 0, N), b = clamp(j - 1, 0, N), k = (b + 1) * K + a + 1, o = j * M + i, x = n.x + a * c, z = n.z + b * c; let y = H[k]; const dx = H[k - 1] - H[k + 1], dz = H[k - K] - H[k + K], l = Math.hypot(dx, dz, 2 * c);
      const sk = a !== i - 1 || b !== j - 1; y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      P[o * 3] = x; P[o * 3 + 1] = sk ? y - c * 2.2 - 1 : y; P[o * 3 + 2] = z; Q[o * 3] = dx / l; Q[o * 3 + 1] = 2 * c / l; Q[o * 3 + 2] = dz / l;
      const f = forest(x, z, y), C = cityAt(x, z), u = smooth(C.c.r * 1.12, C.c.r * .8, C.d), up = 2 * c / l, ly = lakeNear(x, z, 30); B[o * 4] = 255 * f * (1 - u) * smooth(.55, .75, up); B[o * 4 + 1] = 255 * (TR ? farm(x, z) : airAt(x, z, 12) ? 0 : smooth(48, 30, y)) * smooth(.955, .985, up) * (1 - f) * (1 - u); { const q = snowAt(x, z); B[o * 4 + 2] = 255 * (q.g > 0 ? Math.max(q.s * .6, .6 + .4 * q.g) : q.s * .6); V[o] = q.v; if (q.s > .5) B[o * 4 + 1] = 0; } { const rs = TR ? -99 : rivS(x, z); B[o * 4 + 3] = 255 * smooth(1.5, .5, y - ly) * (rs > -46 ? smooth(-5.5, -2, rs) : 1); } if (tw) { const s = wet(x, z); Sx[o * 2] = s; Sx[o * 2 + 1] = smooth(.06, .34, built(x, z)); if (s > -60) B[o * 4 + 3] = 0; } else Sx[o * 2 + 1] = 0;
    } if (j % 4 === 0) yield; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); g.setAttribute('aB', new THREE.BufferAttribute(B, 4, true)); g.setAttribute('aS', new THREE.BufferAttribute(Sx, 2)); g.setAttribute('aP', new THREE.BufferAttribute(V, 1)); g.setIndex(idx);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(n.x + n.s / 2, (y0 + y1) / 2, n.z + n.s / 2), Math.hypot(n.s * .71, (y1 - y0) / 2 + 5));
    const me = new THREE.Mesh(g, this.mat); me.receiveShadow = n.s <= 160 * 2; me.matrixAutoUpdate = false; me.visible = false; this.group.add(me); n.mesh = me; this.count++;
  }
  want(n) { if (!n.mesh && !n.q) { n.q = true; this.queue.push(n); } return !!n.mesh; }
  visit(n, p) {
    const dx = Math.max(n.x - p.x, 0, p.x - n.x - n.s), dz = Math.max(n.z - p.z, 0, p.z - n.z - n.s), d = Math.hypot(dx, dz, 0); n.dist = d; n.seen = this.frame;
    if (n.s > 160 && d < n.s * this.detail) { this.node(n); let ok = true; for (const k of n.kids) ok = this.ready(k, p) && ok; if (ok) { if (n.mesh) n.mesh.visible = false; for (const k of n.kids) this.visit(k, p); return; } }
    this.want(n); if (n.mesh) n.mesh.visible = true; if (n.kids) this.hide(n.kids);
  }
  ready(k, p) { const dx = Math.max(k.x - p.x, 0, p.x - k.x - k.s), dz = Math.max(k.z - p.z, 0, p.z - k.z - k.s); k.dist = Math.hypot(dx, dz); k.seen = this.frame; return this.want(k); }
  hide(a) { for (const n of a) { if (n.mesh) n.mesh.visible = false; if (n.kids) this.hide(n.kids); } }
  drop(n) { if (n.kids) { for (const k of n.kids) this.drop(k); if (n.kids.every(k => !k.mesh && !k.kids && !k.q) && this.frame - n.kids[0].seen > 600) n.kids = null; } if (n.d > 1 && n.mesh && !n.mesh.visible && this.frame - (n.seen || 0) > 600) { this.group.remove(n.mesh); n.mesh.geometry.dispose(); n.mesh = null; n.q = false; this.count--; } }
  update(p, ms) {
    this.frame = (this.frame || 0) + 1; const t0 = performance.now();
    if (this.frame % 6 === 1 || ms > 20) for (const r of this.roots) this.visit(r, p);
    if (this.frame % 240 === 0) for (const r of this.roots) this.drop(r);
    do {
      if (!this.job) { if (!this.queue.length) return true; let b = 0; for (let i = 1; i < this.queue.length; i++) { const a = this.queue[i], c = this.queue[b]; if (a.dist / a.s - a.s * .0004 < c.dist / c.s - c.s * .0004) b = i; } const n = this.queue.splice(b, 1)[0]; if (this.frame - n.seen > 300) { n.q = false; continue; } this.job = this.build(n); this.jn = n; }
      if (this.job.next().done) { this.job = null; this.jn.q = false; }
    } while (performance.now() - t0 < ms);
    return false;
  }
}
export function lakes(scene) {
  const p = [], ix = []; for (const [y, poly] of W.lakes) { const v = poly.map(q => new THREE.Vector2(q[0], q[1])); if (v[0].equals(v[v.length - 1])) v.pop(); const cx = v.reduce((s, q) => s + q.x, 0) / v.length, cy = v.reduce((s, q) => s + q.y, 0) / v.length; const k = p.length / 3;
    const out = y === YW ? v : v.map((q, i) => { const a = v[(i + v.length - 1) % v.length], b = v[(i + 1) % v.length], tx = b.x - a.x, ty = b.y - a.y, l = Math.hypot(tx, ty) || 1, s = THREE.ShapeUtils.area(v) > 0 ? 1 : -1; return new THREE.Vector2(q.x + ty / l * 14 * s, q.y - tx / l * 14 * s); });
    for (const q of out) p.push(q.x, y, q.y); for (const t of THREE.ShapeUtils.triangulateShape(out, [])) ix.push(k + t[0], k + t[1], k + t[2]); }
  for (const t of TOWN) for (const P of t.P) { const R = P.rings.map(r => r.map(q => new THREE.Vector2(...q))), k = p.length / 3; const all = R.flat(); for (const q of all) p.push(q.x, P.y ?? townLevel(t, q.x, q.y), q.y); for (const f of THREE.ShapeUtils.triangulateShape(R[0], R.slice(1))) ix.push(k + f[0], k + f[1], k + f[2]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(ix);
  const m = new THREE.MeshStandardMaterial({ color: '#0d4552', roughness: .07, metalness: .05, side: 2, envMapIntensity: 1.5, transparent: true, opacity: .93 }), u = { tW: { value: waterNormal() }, uT: { value: 0 } };
  m.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform sampler2D tW; uniform float uT;').replace('#include <normal_fragment_maps>', `{ float ds=length(vViewPosition); vec2 a=texture2D(tW,vW.xz*.045+uT*vec2(.010,.006)).xy+texture2D(tW,vW.xz*.017-uT*vec2(.005,.008)).xy+texture2D(tW,vW.zx*.13+uT*vec2(.02,.013)).xy-1.5; a*=.55*(1.-smoothstep(100.,1800.,ds)*.75); normal=normalize((viewMatrix*vec4(normalize(vec3(a.x,1.,a.y)),0.)).xyz); }`); };
  const me = new THREE.Mesh(g, m); me.frustumCulled = false; me.receiveShadow = true; scene.add(me); return u;
}
