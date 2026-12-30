// Prozedurale Texturen
import * as THREE from 'three';
import { hash, rng, clamp } from './util.js';
const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
// kachelbares Rauschen
function tnoise(n, per, seed) { const a = new Float32Array(n * n), g = new Float32Array(per * per); for (let i = 0; i < per * per; i++) g[i] = hash(i % per, i / per | 0, seed); const f = per / n;
  for (let y = 0; y < n; y++) { const v = y * f, Y = v | 0, fy = v - Y, sy = fy * fy * (3 - 2 * fy), y0 = Y % per * per, y1 = (Y + 1) % per * per; for (let x = 0; x < n; x++) { const u = x * f, X = u | 0, fx = u - X, sx = fx * fx * (3 - 2 * fx), x0 = X % per, x1 = (X + 1) % per; const p = g[y0 + x0], q = g[y0 + x1], r = g[y1 + x0], s = g[y1 + x1]; a[y * n + x] = p + (q - p) * sx + (r - p) * sy + (p - q - r + s) * sx * sy; } } return a; }
function fbm(n, per, oct, seed, ridge) { const o = new Float32Array(n * n); let amp = 1, sum = 0; for (let k = 0; k < oct && per < n; k++, per *= 2, amp *= .55) { const t = tnoise(n, per, seed + k); for (let i = 0; i < o.length; i++) o[i] += amp * (ridge ? 1 - Math.abs(t[i] * 2 - 1) : t[i]); sum += amp; } for (let i = 0; i < o.length; i++) o[i] /= sum; return o; }
function tex(data, n, srgb, aniso = 4) { const t = new THREE.DataTexture(data, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; }
export function normalFrom(h, n, k, rough) { const d = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n], b = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x], l = Math.hypot(a * k, b * k, 1), i = (y * n + x) * 4; d[i] = 127.5 - a * k / l * 127.5; d[i + 1] = 127.5 - b * k / l * 127.5; d[i + 2] = 127.5 + 127.5 / l; d[i + 3] = rough ? rough[y * n + x] * 255 : 255; } return d; }

// RGB = Farbdetail Gras / Alpha = Höhe
export function groundTextures(n = 512) {
  const g1 = fbm(n, 8, 5, 1), g2 = tnoise(n, 128, 7), g3 = tnoise(n, 256, 8), rk = fbm(n, 5, 6, 40, true), rk2 = fbm(n, 24, 4, 50);
  const G = new Uint8Array(n * n * 4), R = new Uint8Array(n * n * 4);
  for (let i = 0; i < n * n; i++) {
    const b = g1[i] * .5 + g2[i] * .22 + g3[i] * .28, v = .35 + b * 1.05, y = clamp((g1[i] - .5) * 1.6, -.4, .4);
    G[i * 4] = clamp(92 * v * (1 + y * .55), 0, 255); G[i * 4 + 1] = clamp(118 * v * (1 + y * .08), 0, 255); G[i * 4 + 2] = clamp(48 * v * (1 - y * .3), 0, 255); G[i * 4 + 3] = b * 255;
    const x = i % n, yy = i / n | 0, st = Math.sin((yy / n * 14 + rk2[i] * 3) * Math.PI * 2) * .5 + .5, q = Math.pow(rk[i], 1.6) * .62 + rk2[i] * .28 + st * .1, w = .45 + q * .85;
    R[i * 4] = clamp(142 * w, 0, 255); R[i * 4 + 1] = clamp(136 * w, 0, 255); R[i * 4 + 2] = clamp(128 * w, 0, 255); R[i * 4 + 3] = clamp(q * 255, 0, 255);
  }
  const hr = new Float32Array(n * n), hg = new Float32Array(n * n); for (let i = 0; i < n * n; i++) { hr[i] = R[i * 4 + 3] / 255; hg[i] = G[i * 4 + 3] / 255; }
  return { grass: tex(G, n, true, 8), rock: tex(R, n, true, 4), rockN: tex(normalFrom(hr, n, 7), n), grassN: tex(normalFrom(hg, n, 3), n) };
}
export function waterNormal(n = 256) { const a = fbm(n, 6, 4, 90), b = fbm(n, 9, 3, 95, true); for (let i = 0; i < a.length; i++) a[i] = a[i] * .6 + b[i] * .4; return tex(normalFrom(a, n, 5), n); }

// Fahrbahn: u quer (0..1 = ganze Breite), v längs 12 m
export function roadTextures(aniso, race) {
  const W = 512, H = 1024, base = fbm(512, 32, 4, 60), fine = tnoise(512, 256, 61), out = {};
  const draw = (kind) => { const [c, g] = cv(W, H), im = g.createImageData(W, H), d = im.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = (y % 512) * 512 + x, u = x / W; let v = (kind === 'race' ? 64 : 74) + (base[k] - .5) * 26 + (fine[k] - .5) * 24; const tr = Math.min(Math.abs(u - .15), Math.abs(u - .35), Math.abs(u - .65), Math.abs(u - .85)); if (kind !== 'race' && kind !== 'plain') v -= 9 * Math.exp(-tr * tr * 900); const i = (y * W + x) * 4; d[i] = v; d[i + 1] = v + 1; d[i + 2] = v + 3; d[i + 3] = 255; }
    g.putImageData(im, 0, 0);
    // Risse, Flicken
    const r = rng(5); g.strokeStyle = 'rgba(18,18,20,.55)'; g.lineWidth = 1.6; for (let i = 0; i < (kind === 'race' ? 1 : kind === 'plain' ? 0 : 5); i++) { g.beginPath(); let x = r() * W, y = r() * H; g.moveTo(x, y); for (let j = 0; j < 14; j++) { x += (r() - .5) * 26; y += r() * 24; g.lineTo(x, y); } g.stroke(); }
    if (kind === 'street') { g.fillStyle = 'rgba(30,30,33,.35)'; g.fillRect(60, 300, 90, 210); }
    g.fillStyle = 'rgba(228,228,222,.93)';
    if (kind === 'main') { g.fillRect(W / 2 - 4.5, 0, 9, H / 2); g.fillRect(14, 0, 8, H); g.fillRect(W - 22, 0, 8, H); }
    if (kind === 'race') { g.fillRect(5, 0, 8, H); g.fillRect(W - 13, 0, 8, H); }
    g.globalCompositeOperation = 'destination-out'; g.globalCompositeOperation = 'source-over';
    if (kind === 'main') { const q = rng(9); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(64,65,68,${.3 + q() * .5})`; const t = q(), x = t < .33 ? W / 2 - 5 + q() * 10 : t < .66 ? 13 + q() * 10 : W - 23 + q() * 10; g.fillRect(x, q() * H, 1 + q() * 2.4, 1 + q() * 3); } }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.ClampToEdgeWrapping; t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t; };
  if (race) { out.race = draw('race'); out.plain = draw('plain'); out.plain.wrapS = THREE.RepeatWrapping; } else { out.main = draw('main'); out.street = draw('street'); }
  for (let i = 0; i < fine.length; i++) fine[i] = fine[i] * .7 + base[i] * .3; out.n = tex(normalFrom(fine, 512, .9), 512); 
  // Trottoir
  const [c, g] = cv(256); g.fillStyle = '#8f8e8a'; g.fillRect(0, 0, 256, 256); const im = g.getImageData(0, 0, 256, 256); for (let i = 0; i < 65536; i++) { const q = (fine[(i / 256 | 0) * 512 + i % 256] - .5) * 44; for (let k = 0; k < 3; k++) im.data[i * 4 + k] += q; } g.putImageData(im, 0, 0); g.strokeStyle = 'rgba(50,50,50,.55)'; g.lineWidth = 3; for (const p of [0, 128, 256]) { g.beginPath(); g.moveTo(40, p); g.lineTo(256, p); g.stroke(); } g.beginPath(); g.moveTo(148, 0); g.lineTo(148, 128); g.moveTo(94, 128); g.lineTo(94, 256); g.stroke(); g.fillStyle = '#b5b3ad'; g.fillRect(0, 0, 36, 256); g.fillStyle = '#6d6c69'; g.fillRect(36, 0, 4, 256); g.fillRect(0, 126, 36, 3);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; out.walk = t; return out;
}

/* ---------- Fassaden-Atlas: 8×8 Zellen ---------- */
export const CELL = { plaster: 0, winGreen: 1, winBrown: 2, winPlain: 3, winStone: 4, shopA: 5, shopB: 6, door: 7, arcade: 8, ashlar: 9, winAshlar: 10, wood: 11, winWood: 12, railWood: 13, tileRed: 14, tileBrown: 15, slate: 16, glass: 17, concrete: 18, metal: 19, fachwerk: 20, leaf: 21, flowers: 22, copper: 23, white: 24, gold: 25, clock: 26, winRibbon: 27, railIron: 28, stone: 29, winOchre: 30, dark: 31, sandGreen: 32, redstone: 33, winGothic: 34, balcony: 35, stucco: 36, base: 37, flagCH: 38, yellow: 39, red: 40, winOld: 41, winBlue: 42, cobble: 43 };
export function cellUV(id, u0 = 0, v0 = 0, u1 = 1, v1 = 1) { const s = 1 / 8, e = 3 / 2048, x = (id % 8) * s, y = 1 - s - (id / 8 | 0) * s; const f = (a, o) => o + e + a * (s - 2 * e); return [f(u0, x), f(v0, y), f(u1, x), f(v1, y)]; }
export function facadeAtlas(aniso) {
  const N = 2048, S = 256, [cc, g] = cv(N), [ch, h] = cv(N), [cm, m] = cv(N), [ce, e] = cv(N); // Farbe, Höhe, Rauheit(G)/Tönung(R)/Metall(B), Leuchten
  h.fillStyle = '#808080'; h.fillRect(0, 0, N, N); m.fillStyle = 'rgb(0,225,0)'; m.fillRect(0, 0, N, N); e.fillStyle = '#000'; e.fillRect(0, 0, N, N);
  const r = rng(77);
  let X = 0, Y = 0;
  const R = (x, y, w, q, c, hh, mm, ee) => { x += X; y += Y; if (c) { g.fillStyle = c; g.fillRect(x, y, w, q); } if (hh != null) { h.fillStyle = `rgb(${hh},${hh},${hh})`; h.fillRect(x, y, w, q); } if (mm) { m.fillStyle = mm; m.fillRect(x, y, w, q); } if (ee) { e.fillStyle = ee; e.fillRect(x, y, w, q); } };
  const TINT = 'rgb(255,225,0)', NOT = 'rgb(0,200,0)';
  const speck = (n, a, sz = 3) => { for (let i = 0; i < n; i++) { const q = r() < .5 ? 0 : 255; g.fillStyle = `rgba(${q},${q},${q},${a * r()})`; g.fillRect(X + r() * (S - sz), Y + r() * (S - sz), 1 + r() * sz, 1 + r() * sz); } };
  const cell = (name, fn) => { const id = CELL[name]; X = id % 8 * S; Y = (id / 8 | 0) * S; g.save(); g.beginPath(); g.rect(X, Y, S, S); g.clip(); fn(); g.restore(); };
  const plaster = (c = '#f2f0ea') => { R(0, 0, S, S, c, 128, TINT); speck(900, .05); const q = g.createLinearGradient(0, Y, 0, Y + S); q.addColorStop(0, 'rgba(0,0,0,.10)'); q.addColorStop(.12, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(X, Y, S, S); };
  const pane = (x, y, w, q, cur = 1) => { const a = g.createLinearGradient(X + x, Y + y, X + x + w * .6, Y + y + q); a.addColorStop(0, '#5d7182'); a.addColorStop(.45, '#2a343d'); a.addColorStop(1, '#14191e'); R(x, y, w, q, '#222', 70, 'rgb(0,18,40)', '#ffc97a'); g.fillStyle = a; g.fillRect(X + x, Y + y, w, q); if (cur) { g.fillStyle = 'rgba(235,232,225,.5)'; g.fillRect(X + x, Y + y, w * .2, q); g.fillRect(X + x + w * .8, Y + y, w * .2, q); e.fillStyle = 'rgba(90,50,20,.45)'; e.fillRect(X + x, Y + y, w * .2, q); e.fillRect(X + x + w * .8, Y + y, w * .2, q); } };
  const win = (x, y, w, q, { fr = '#f4f3ef', cols = 2, rows = 2, sur, sill = '#c9c5bb', sh } = {}) => {
    if (sur) R(x - 14, y - 16, w + 28, q + 26, sur, 165, NOT);
    g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(X + x - 3, Y + y - 4, w + 6, 10);
    R(x, y, w, q, fr, 95, NOT); const b = 6, pw = (w - b * (cols + 1)) / cols, ph = (q - b * (rows + 1)) / rows;
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) pane(x + b + i * (pw + b), y + b + j * (ph + b), pw, ph, 0);
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(X + x, Y + y, w, 9); g.fillRect(X + x, Y + y, 5, q);
    R(x - 10, y + q, w + 20, 10, sill, 200, NOT); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(X + x - 8, Y + y + q + 10, w + 16, 6);
    if (sh) for (const k of [0, 1]) { const sx = k ? x + w + 3 : x - w * .5 - 3, sw = w * .5; g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(X + sx + 4, Y + y + 4, sw, q); R(sx, y, sw, q, sh, 178, NOT); for (let j = 8; j < q - 8; j += 7) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(X + sx + 5, Y + y + j, sw - 10, 2.5); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(X + sx + 5, Y + y + j + 3, sw - 10, 1.5); h.fillStyle = '#909090'; h.fillRect(X + sx + 5, Y + y + j, sw - 10, 3); } }
  };
  cell('plaster', plaster);
  for (const [n, c] of [['winGreen', '#2f5a3c'], ['winBrown', '#6b3324'], ['winBlue', '#3c5a74'], ['winOchre', '#3f6b4c']]) cell(n, () => { plaster(); win(86, 58, 84, 140, { sh: c, cols: 2, rows: 3, sur: '#d9d5c9' }); });
  cell('winPlain', () => { plaster(); win(66, 70, 124, 118, { cols: 2, rows: 1, fr: '#e9e9e6' }); });
  cell('winStone', () => { plaster(); win(82, 52, 92, 156, { sur: '#cfc8b6', cols: 2, rows: 3 }); R(60, 24, 136, 14, '#d8d2c2', 215, NOT); });
  cell('winOld', () => { plaster(); win(44, 74, 66, 108, { sur: '#b9ae97', rows: 3 }); win(146, 74, 66, 108, { sur: '#b9ae97', rows: 3 }); });
  for (const [n, c, s] of [['shopA', '#26352e', '#e9dfc4'], ['shopB', '#5a1f1f', '#f4efe2']]) cell(n, () => { plaster(); R(10, 34, 236, 222, c, 140, 'rgb(0,120,0)'); R(16, 40, 224, 30, c, 160); g.fillStyle = s; g.fillRect(X + 60, Y + 50, 136, 9); R(22, 80, 212, 160, '#111', 80, 'rgb(0,18,40)', '#ffdc9c'); pane(22, 80, 212, 160, 0); for (let i = 0; i < 26; i++) { g.fillStyle = `hsla(${20 + r() * 40},${10 + r() * 25}%,${30 + r() * 45}%,.7)`; const w = 10 + r() * 20, q = 16 + r() * 50; g.fillRect(X + 28 + r() * 180, Y + 236 - q, w, q); } R(126, 80, 5, 160, c, 150, NOT); g.fillStyle = 'rgba(255,255,255,.10)'; g.beginPath(); g.moveTo(X + 40, Y + 240); g.lineTo(X + 110, Y + 80); g.lineTo(X + 160, Y + 80); g.lineTo(X + 90, Y + 240); g.fill(); });
  cell('door', () => { plaster(); R(74, 60, 108, 196, '#b9b2a2', 170, NOT); R(86, 72, 84, 184, '#4a3020', 105, 'rgb(0,130,0)'); for (const [x, y] of [[94, 116], [132, 116], [94, 186], [132, 186]]) { R(x, y, 30, 58, '#5c3d29', 125); } pane(92, 78, 72, 28, 0); R(162, 170, 4, 14, '#c9a94c', 150); });
  const ash = (c = '#b9b19b', t) => { R(0, 0, S, S, '#8d8674', 110, t ? TINT : NOT); for (let j = 0; j < 6; j++) for (let i = -1; i < 4; i++) { const v = (r() - .5) * 16, x = i * 85.4 + (j % 2) * 42 + 1.5, y = j * 42.7 + 1.5; const q = new THREE.Color(c); q.offsetHSL(0, 0, v / 255); R(Math.max(0, x), y, Math.min(82, S - x), 39.7, '#' + q.getHexString(), 140 + v); } speck(1200, .06); };
  cell('ashlar', () => ash()); cell('stone', () => ash('#94938e')); cell('redstone', () => ash('#a4543f')); cell('sandGreen', () => ash('#a3a48c'));
  cell('winAshlar', () => { ash('#a9a78e'); win(84, 52, 88, 150, { sur: '#b9b69d', cols: 2, rows: 3, sill: '#a8a58c' }); R(58, 22, 140, 16, '#b9b69d', 220, NOT); });
  cell('winGothic', () => { ash('#aaa28c'); g.fillStyle = '#6f6857'; const p = c => { c.beginPath(); c.moveTo(X + 84, Y + 230); c.lineTo(X + 84, Y + 100); c.quadraticCurveTo(X + 88, Y + 50, X + 128, Y + 22); c.quadraticCurveTo(X + 168, Y + 50, X + 172, Y + 100); c.lineTo(X + 172, Y + 230); c.fill(); }; p(g); g.save(); g.translate(X + 128, Y + 130); g.scale(.82, .9); g.translate(-X - 128, -Y - 130); g.fillStyle = '#1c2430'; p(g); g.restore(); e.fillStyle = '#d99a4a'; p(e); h.fillStyle = '#505050'; p(h); m.fillStyle = 'rgb(0,60,0)'; p(m); R(125, 40, 6, 190, '#8f8874', 130, NOT); });
  cell('arcade', () => { ash('#a3a48c'); const p = c => { c.beginPath(); c.moveTo(X + 34, Y + 256); c.lineTo(X + 34, Y + 120); c.quadraticCurveTo(X + 40, Y + 48, X + 128, Y + 44); c.quadraticCurveTo(X + 216, Y + 48, X + 222, Y + 120); c.lineTo(X + 222, Y + 256); c.fill(); }; const q = g.createLinearGradient(0, Y + 50, 0, Y + 256); q.addColorStop(0, '#0d0c0b'); q.addColorStop(1, '#3a342b'); g.fillStyle = q; p(g); h.fillStyle = '#303030'; p(h); e.fillStyle = '#7a5526'; p(e); g.save(); p; g.globalAlpha = .8; R(70, 130, 116, 126, '#211c18'); pane(78, 138, 100, 100, 0); g.restore(); });
  const wood = (c = '#7a4b2a') => { const q = new THREE.Color(c); for (let i = 0; i < 12; i++) { const k = q.clone().offsetHSL(0, 0, (r() - .5) * .07); R(0, i * 21.4, S, 20, '#' + k.getHexString(), 145, TINT); R(0, i * 21.4 + 19, S, 2.4, '#2a180d', 90); } for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${r() < .6 ? '30,15,5' : '220,170,120'},${r() * .14})`; g.fillRect(X + r() * 200, Y + r() * S, 20 + r() * 80, 1.2); } };
  cell('wood', () => wood());
  const flowers = (x, y, w, q, n = 160) => { for (let i = 0; i < n; i++) { g.fillStyle = r() < .55 ? `hsl(${100 + r() * 25},45%,${16 + r() * 18}%)` : `hsl(${350 + r() * 14},85%,${40 + r() * 18}%)`; g.beginPath(); g.arc(X + x + r() * w, Y + y + r() * q, 3 + r() * 4, 0, 7); g.fill(); } };
  cell('winWood', () => { wood(); win(84, 62, 88, 108, { sur: '#8a5a36', sh: '#8c2a1e', cols: 2, rows: 2, sill: '#6b4226' }); R(66, 176, 124, 20, '#5a3418', 215, NOT); flowers(64, 160, 128, 24, 190); });
  cell('railWood', () => { wood('#5e371d'); for (let i = 0; i < 12; i++) { R(i * 21.4 + 1, 34, 18, 200, i % 2 ? '#8a5630' : '#7c4c29', 170, TINT); g.fillStyle = '#2b180c'; g.beginPath(); g.arc(X + i * 21.4 + 10, Y + 120, 5, 0, 7); g.fill(); } R(0, 20, S, 18, '#8f5b35', 215); R(0, 226, S, 16, '#8f5b35', 205); flowers(0, 0, 256, 30, 240); });
  const tiles = (c, v = .1, tint = NOT) => { const q = new THREE.Color(c); R(0, 0, S, S, '#1d1310', 60, tint); for (let j = 0; j < 12; j++) for (let i = -1; i < 12; i++) { const k = q.clone().offsetHSL((r() - .5) * .02, 0, (r() - .5) * v), x = i * 21.3 + (j % 2) * 10.6, y = j * 21.3; R(Math.max(0, x + 1), y, Math.min(19.6, S - x - 1), 20, '#' + k.getHexString(), 110 + (j % 3) * 4); h.fillStyle = '#b8b8b8'; h.fillRect(X + Math.max(0, x + 1), Y + y + 12, 19, 8); g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(X + Math.max(0, x), Y + y + 18.5, 21, 2.8); } speck(500, .08); };
  cell('tileRed', () => tiles('#94462c')); cell('tileBrown', () => tiles('#5f3e30')); cell('slate', () => tiles('#50545a', .06));
  cell('glass', () => { R(0, 0, S, S, '#2b3a45', 100, 'rgb(0,10,120)'); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const a = g.createLinearGradient(X, Y + j * 128, X + 128, Y + j * 128 + 128); a.addColorStop(0, '#6f8a9c'); a.addColorStop(1, '#2d404d'); g.fillStyle = a; g.fillRect(X + i * 128, Y + j * 128, 128, 128); e.fillStyle = r() < .6 ? '#e8d9b8' : '#1a1a18'; e.fillRect(X + i * 128 + 4, Y + j * 128 + 4, 120, 120); } for (const p of [0, 126, 252]) { R(p, 0, 5, S, '#aeb4b8', 180, 'rgb(0,90,200)', '#000'); R(0, p, S, 5, '#aeb4b8', 180, 'rgb(0,90,200)', '#000'); } });
  cell('winRibbon', () => { plaster('#eceae6'); R(0, 64, S, 118, '#33393d', 90, 'rgb(0,18,40)'); pane(4, 68, 78, 110, 1); pane(89, 68, 78, 110, 0); pane(174, 68, 78, 110, 1); });
  cell('balcony', () => { plaster('#eceae6'); R(18, 24, 220, 232, '#3a3f43', 80, NOT); pane(24, 30, 102, 222, 1); pane(132, 30, 100, 222, 0); });
  cell('concrete', () => { R(0, 0, S, S, '#a3a19b', 128, TINT); speck(1400, .07); R(0, 0, S, 2, '#7d7b76'); R(0, 0, 2, S, '#7d7b76'); });
  cell('metal', () => { R(0, 0, S, S, '#3b3e42', 128, 'rgb(0,100,190)'); }); cell('dark', () => R(0, 0, S, S, '#1b1a19', 128)); cell('white', () => { R(0, 0, S, S, '#eceae4', 128, NOT); speck(400, .03); });
  cell('stucco', () => { plaster('#e9e4d6'); }); cell('base', () => { ash('#8b8983'); });
  cell('gold', () => R(0, 0, S, S, '#d9a936', 128, 'rgb(0,60,230)')); cell('copper', () => { R(0, 0, S, S, '#6fa08c', 128, 'rgb(0,150,20)'); for (let i = 0; i < 8; i++) R(i * 32, 0, 3, S, '#56816f', 190); speck(700, .08, 6); });
  cell('yellow', () => R(0, 0, S, S, '#f0b800', 128, NOT)); cell('red', () => R(0, 0, S, S, '#c4181c', 128, NOT));
  cell('flagCH', () => { R(0, 0, S, S, '#d8141c', 128, NOT); R(104, 48, 48, 160, '#fff'); R(48, 104, 160, 48, '#fff'); });
  cell('leaf', () => { R(0, 0, S, S, '#2f4a22', 110, NOT); for (let i = 0; i < 700; i++) { g.fillStyle = `hsl(${88 + r() * 30},${35 + r() * 20}%,${14 + r() * 22}%)`; g.beginPath(); g.ellipse(X + r() * S, Y + r() * S, 8, 4, r() * 6, 0, 7); g.fill(); } });
  cell('flowers', () => { R(0, 0, S, S, '#2c4a20', 128, NOT); flowers(0, 0, S, S, 900); });
  cell('cobble', () => { R(0, 0, S, S, '#4d4b47', 80, NOT); for (let j = 0; j < 12; j++) for (let i = -1; i < 12; i++) { const v = 105 + r() * 45 | 0; R(Math.max(0, i * 21.3 + (j % 2) * 10), j * 21.3, 18.5, 18.5, `rgb(${v},${v - 3},${v - 8})`, 150 + r() * 30); } });
  cell('fachwerk', () => { plaster('#efe9da'); m.fillStyle = NOT; const B = '#5b2f1f'; for (const p of [0, 238]) { R(p, 0, 18, S, B, 170, NOT); R(0, p, S, 18, B, 170, NOT); } R(0, 176, S, 14, B, 170, NOT); g.save(); g.strokeStyle = B; g.lineWidth = 15; g.beginPath(); g.moveTo(X + 10, Y + 180); g.lineTo(X + 56, Y + 16); g.moveTo(X + 246, Y + 180); g.lineTo(X + 200, Y + 16); g.stroke(); g.restore(); win(90, 48, 76, 112, { cols: 2, rows: 3, sill: B }); });
  cell('railIron', () => { plaster(); });
  cell('clock', () => { ash('#a3a48c'); const c = X + 128, d = Y + 128; g.fillStyle = '#c9a23a'; g.beginPath(); g.arc(c, d, 118, 0, 7); g.fill(); g.fillStyle = '#1d2a44'; g.beginPath(); g.arc(c, d, 108, 0, 7); g.fill(); e.fillStyle = '#4a4430'; e.beginPath(); e.arc(c, d, 108, 0, 7); e.fill(); g.fillStyle = '#e8c65a'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.save(); g.translate(c + Math.sin(a) * 90, d - Math.cos(a) * 90); g.rotate(a); g.fillRect(-5, -12, 10, 24); g.restore(); } g.strokeStyle = '#e8c65a'; g.lineCap = 'round'; g.lineWidth = 9; g.beginPath(); g.moveTo(c, d); g.lineTo(c + 38, d - 38); g.moveTo(c, d); g.lineTo(c - 26, d - 72); g.stroke(); });
  // Alpha der Farbtextur = Tönungsmaske
  const im = g.getImageData(0, 0, N, N), mm = m.getImageData(0, 0, N, N).data, d = im.data; const flip = new Uint8Array(N * N * 4), F32 = new Uint32Array(flip.buffer); for (let i = 3; i < d.length; i += 4) d[i] = mm[i - 3]; const D32 = new Uint32Array(d.buffer); for (let y = 0; y < N; y++) F32.set(D32.subarray(y * N, y * N + N), (N - 1 - y) * N);
  const map = tex(flip, N, true, aniso); map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping;
  const half = (src) => { const [c, q] = cv(N / 2); q.drawImage(src, 0, 0, N / 2, N / 2); return [c, q]; };
  const [, q] = half(ch), hd = q.getImageData(0, 0, N / 2, N / 2).data, n2 = N / 2, hf = new Float32Array(n2 * n2); for (let y = 0; y < n2; y++) for (let x = 0; x < n2; x++) hf[(n2 - 1 - y) * n2 + x] = hd[(y * n2 + x) * 4] / 255;
  const T = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  return { map, normalMap: tex(normalFrom(hf, n2, 4), n2), rm: T(half(cm)[0]), em: T(half(ce)[0], true) };
}

/* ---------- Laub ---------- */
export function branchTexture(kind) {
  const N = 512, [c, g] = cv(N), r = rng(kind === 'fir' ? 3 : 4);
  if (kind === 'fir') { // Zweig von unten (Stamm) nach oben (Spitze), Nadeln
    const twig = (x, y, a, l, w) => { const n = l / 3.2 | 0; g.strokeStyle = '#3a2a1a'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); for (let i = 0; i < n; i++) { const t = i / n, px = x + Math.cos(a) * l * t, py = y + Math.sin(a) * l * t; for (const s of [-1, 1]) { const b = a + s * (.75 + r() * .35), q = (11 + r() * 8) * (1 - t * .45); g.strokeStyle = `hsl(${98 + r() * 34},${30 + r() * 16}%,${21 + r() * 21}%)`; g.lineWidth = 3.4; g.beginPath(); g.moveTo(px, py); g.lineTo(px + Math.cos(b) * q, py + Math.sin(b) * q); g.stroke(); } } };
    for (let i = 0; i < 17; i++) { const t = i / 17, y = 500 - t * 430, l = 225 * (1 - t * .72) * (.8 + r() * .3); twig(256, y, -Math.PI / 2 - .95 + t * .3, l, 3); twig(256, y, -Math.PI / 2 + .95 - t * .3, l, 3); } twig(256, 505, -Math.PI / 2, 470, 7);
  } else { for (let i = 0; i < 40; i++) { const a = r() * 6.3, d = Math.sqrt(r()) * 190; g.strokeStyle = '#4a3826'; g.lineWidth = 3; g.beginPath(); g.moveTo(256, 256); g.lineTo(256 + Math.cos(a) * d, 256 + Math.sin(a) * d); g.stroke(); } for (let i = 0; i < 1100; i++) { const a = r() * 6.3, d = Math.sqrt(r()) * 215, x = 256 + Math.cos(a) * d, y = 256 + Math.sin(a) * d; g.fillStyle = `hsl(${78 + r() * 32},${38 + r() * 18}%,${17 + r() * 21}%)`; g.save(); g.translate(x, y); g.rotate(r() * 6.3); g.beginPath(); g.ellipse(0, 0, 15, 8, 0, 0, 7); g.fill(); g.restore(); } }
  g.fillStyle = '#4b3a2a'; g.fillRect(0, 484, 28, 28); g.fillStyle = '#5d4a37'; for (let i = 0; i < 6; i++) g.fillRect(i * 5, 484, 2, 28);
  return leafTex(c, kind === 'fir' ? [48, 66, 36] : [62, 82, 34]);
}
export function grassTexture() { const N = 256, [c, g] = cv(N), r = rng(8); for (let i = 0; i < 150; i++) { const x = 20 + r() * 216, h = 90 + r() * 150, b = (r() - .5) * 70; g.strokeStyle = `hsl(${74 + r() * 26},${38 + r() * 18}%,${22 + r() * 22}%)`; g.lineWidth = 2.5 + r() * 3; g.beginPath(); g.moveTo(x, 256); g.quadraticCurveTo(x + b * .2, 256 - h * .6, x + b, 256 - h); g.stroke(); } for (let i = 0; i < 9; i++) { g.fillStyle = ['#f4f1e6', '#f2cf3a', '#b888d8'][i % 3]; g.beginPath(); g.arc(20 + r() * 216, 40 + r() * 110, 5, 0, 7); g.fill(); } return leafTex(c, [82, 104, 44]); }
function leafTex(c, bg) { // transparente Pixel mit Blattfarbe füllen, damit keine Säume entstehen
  const n = c.width, d = c.getContext('2d').getImageData(0, 0, n, n).data, o = new Uint8Array(n * n * 4); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, j = ((n - 1 - y) * n + x) * 4, a = d[i + 3] / 255; for (let k = 0; k < 3; k++) o[j + k] = d[i + k] * a + bg[k] * (1 - a); o[j + 3] = d[i + 3]; } const t = tex(o, n, true, 4); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; }
