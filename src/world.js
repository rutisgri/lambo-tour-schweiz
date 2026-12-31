// Gelände, Strassennetz und Bodenabfrage
import { TRACKS, LOAD } from './data/tracks.js';
import { PIERLIST, PIERROADS } from './data/piers.js';
import { AIRPORTS } from './data/airports.js';
import { clamp, lerp, smooth, noise, hash } from './util.js';
// Auftrag für diesen Start: ohne Eintrag die Schweiz, sonst eine Rennstrecke (gilt genau einmal)
const takeJob = () => { let s = null; try { s = localStorage.getItem('lts.job'); localStorage.removeItem('lts.job'); } catch {} if (!s && window.name.startsWith('{')) s = window.name; window.name = ''; try { s = JSON.parse(s); } catch { s = null; } const U = new URLSearchParams(location.search), u = U.get('track'); if (u) s = { ...s, track: u, ...(U.get('car') ? { car: U.get('car') } : {}) }; return s && (LOAD[s.track] || s.net) ? s : null; };
export const JOB = takeJob(), setJob = j => { const s = j ? JSON.stringify(j) : ''; try { s ? localStorage.setItem('lts.job', s) : localStorage.removeItem('lts.job'); } catch {} window.name = s; };
const D = LOAD[JOB?.track] ? await LOAD[JOB.track]() : await import('./data/world.js'), W = D.WORLD, HEIGHT_B64 = D.HEIGHT_B64;
export { W, TRACKS };
/* ---------- Flughäfen: u entlang der Piste, v nach rechts zum Terminal ---------- */
export const AIR = W.track ? [] : AIRPORTS.map(a => ({ ...a, cs: Math.cos(a.yaw), sn: Math.sin(a.yaw), R: Math.hypot(a.L, a.B) / 2 }));
for (const a of AIR) W.roads.push({ a: 'Flughafen', b: a.n, k: 1, w: 6.4, p: a.road });
if (!W.track) PIERROADS.forEach((p, i) => W.roads.push({ a: 'Bootssteg', b: String(i), k: 1, w: 5.8, p }));
export const airPos = (a, u, v) => ({ x: a.x + a.sn * u - a.cs * v, z: a.z + a.cs * u + a.sn * v });
export function airAt(x, z, m = 0) { for (const a of AIR) { const dx = x - a.x, dz = z - a.z; if (Math.abs(dx) > a.R + m || Math.abs(dz) > a.R + m) continue; if (Math.abs(dx * a.sn + dz * a.cs) < a.L / 2 + m && Math.abs(-dx * a.cs + dz * a.sn) < a.B / 2 + m) return a; } return null; }
export function pavedAt(x, z) { const a = airAt(x, z); if (!a) return null; const dx = x - a.x, dz = z - a.z, u = dx * a.sn + dz * a.cs, v = -dx * a.cs + dz * a.sn; if (a.pad) return u * u + v * v < 156 ? a : null; const U = Math.abs(u); return U < 300 && (Math.abs(v + 62) < 16 || Math.abs(v + 16) < 6.5) || v > -47 && v < -21 && (U < 7 || Math.abs(U - 285) < 7) || u > -170 && u < 260 && v > -12 && v < 66 || Math.abs(u - 150) < 7 && v > 59 && v < 84 ? a : null; }
// Bootsstege: u vom Ufer zum See, v quer dazu
export const PIERS = W.track ? [] : PIERLIST.map(([x, z, yaw, y, li]) => ({ x, z, yaw, y, li, L: 18, D: .62, sn: Math.sin(yaw), cs: Math.cos(yaw) }));
export const pierPos = (p, u, v) => ({ x: p.x + p.sn * u - p.cs * v, z: p.z + p.cs * u + p.sn * v });
export function pierAt(x, z, m = 0) { for (const p of PIERS) { const dx = x - p.x, dz = z - p.z; if (Math.abs(dx) > 19 + m || Math.abs(dz) > 19 + m) continue; const u = dx * p.sn + dz * p.cs; if (u > -5.6 - m && u < p.L + m && Math.abs(-dx * p.cs + dz * p.sn) < 1.2 + m) return p; } return null; }
const level = (x, z, h) => { for (const a of AIR) { const m = a.pad ? 34 : 105, dx = x - a.x, dz = z - a.z; if (Math.abs(dx) > a.R + m || Math.abs(dz) > a.R + m) continue; const e = Math.max(Math.abs(dx * a.sn + dz * a.cs) - a.L / 2, 0), f = Math.max(Math.abs(-dx * a.cs + dz * a.sn) - a.B / 2, 0), d = Math.hypot(e, f); if (d < m) return lerp(a.y - .3, h, smooth(a.pad ? 2 : 22, m, d)); } return h; };
const { nx: NX, nz: NZ, c: C, x0: X0, z0: Z0 } = W;
export const SIZE = { x0: X0, z0: Z0, x1: X0 + NX * C, z1: Z0 + NZ * C };
let H, MASK;
const inflate = async b => new Uint8Array(await new Response(new Blob([Uint8Array.from(atob(b), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
export async function loadWorld() {
  const raw = await inflate(HEIGHT_B64); if (D.MASK_B64) MASK = await inflate(D.MASK_B64);
  const n = NX * NZ; H = new Float32Array(n);
  for (let j = 0; j < NZ; j++) { let a = 0; for (let i = 0; i < NX; i++) { const k = j * NX + i; a = (a + raw[k] + (raw[k + n] << 8)) & 65535; H[k] = a / 128 - 20; } }
  if (W.track) indexTrack(); indexRoads(); indexLakes();
}
function dem(x, z) { // quadratischer B-Spline: weich, 9 Stützpunkte
  let u = (x - X0) / C, v = (z - Z0) / C; u = clamp(u, 1, NX - 3); v = clamp(v, 1, NZ - 3);
  const i = Math.round(u), j = Math.round(v), a = u - i, b = v - j;
  const p0 = .5 * (.5 - a) * (.5 - a), p1 = .75 - a * a, p2 = .5 * (.5 + a) * (.5 + a), q0 = .5 * (.5 - b) * (.5 - b), q1 = .75 - b * b, q2 = .5 * (.5 + b) * (.5 + b);
  const k = j * NX + i;
  return q0 * (p0 * H[k - NX - 1] + p1 * H[k - NX] + p2 * H[k - NX + 1]) + q1 * (p0 * H[k - 1] + p1 * H[k] + p2 * H[k + 1]) + q2 * (p0 * H[k + NX - 1] + p1 * H[k + NX] + p2 * H[k + NX + 1]);
}
// Trottoir liegt höher als die Fahrbahn
export function walkY(x, z) { const c = cityAt(x, z); return c.d < c.c.r ? .09 : 0; }
export function cityAt(x, z) { let best = null, bd = 1e9; for (const c of W.cities) { const d = Math.hypot(x - c.x, z - c.z); if (d < bd) { bd = d; best = c; } } return { c: best, d: bd }; }
const MH = W.peaks.Matterhorn;
function matterhorn(x, z) { // markante Pyramide mit vier Graten und schiefem Gipfel
  let u = x - MH[0], v = z - MH[1]; const d = Math.hypot(u, v); if (d > 270) return -1; const t = 1 - d / 270; u += t * t * 20 + (noise(x / 55, z / 55, 78) - .5) * 44 * (1 - t); v += (noise(x / 55, z / 55, 79) - .5) * 44 * (1 - t); const c = .82, s = .57, a = Math.abs(u * c - v * s), b = Math.abs(u * s + v * c), q = (Math.max(a, b) * .42 + (a + b) * .62) / 235;
  return 100 + 262 * Math.pow(Math.max(0, 1 - q), 1.28) + (.5 - Math.abs(noise(x / 24, z / 24, 77) - .5) * 2) * 22 * (1 - t * .75);
}
function natural(x, z) { return AIR.length ? level(x, z, relief(x, z)) : relief(x, z); }
function relief(x, z) {
  let h = dem(x, z); if (TR) return h; const mh = Math.abs(x - MH[0]) < 270 && Math.abs(z - MH[1]) < 270 ? matterhorn(x, z) : -1;
  if (mh > h) { const zc = W.cities[5], k = smooth(zc.r * .72, zc.r * 1.02, Math.hypot(x - zc.x, z - zc.z)); return h + (mh - h) * k; }
  if (h > 24) {
    let k = smooth(24, 95, h); if (k > .01) { for (const c of W.cities) { if (c.h < 20) continue; const dx = x - c.x, dz = z - c.z, r = c.r * 1.25, q = dx * dx + dz * dz; if (q < r * r) k *= smooth(c.r * .8, r, Math.sqrt(q)); }
      if (k > .01) { const a = 1 - Math.abs(noise(x / 62, z / 62, 3) * 2 - 1), b = 1 - Math.abs(noise(x / 23 + 7, z / 23, 5) * 2 - 1); h += k * ((a * a - .33) * 17 * smooth(60, 190, h) + (a - .5) * 5 + (b * b - .33) * 4.5 + (noise(x / 8, z / 8, 9) - .5) * 1.3 * smooth(70, 150, h)); } }
  }
  return h;
}

/* ---------- Strassen ---------- */
export const roads = W.roads.map((r, id) => { const n = r.p.length / 3, X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n), S = new Float32Array(n), B = new Float32Array(n); for (let i = 0; i < n; i++) { X[i] = r.p[i * 3]; Y[i] = r.p[i * 3 + 1]; Z[i] = r.p[i * 3 + 2]; S[i] = i ? S[i - 1] + Math.hypot(X[i] - X[i - 1], Z[i] - Z[i - 1]) : 0; } return { id, a: r.a, b: r.b, k: r.k, hw: r.w / 2, n, X, Y, Z, S, B, len: S[n - 1] }; });
/* ---------- Rennstrecke ---------- */
export const TR = W.track || null; // Verlauf in gleichen Schritten: X, Y, Z, Tangente (tx,tz), rechts = (-tz,tx)
function indexTrack() {
  const n = TR.n; TR.ds = TR.len / n; for (const k of ['X', 'Y', 'Z', 'tx', 'tz', 'gR', 'gL']) TR[k] = new Float32Array(n);
  W.roads.forEach((r, q) => { const m = r.p.length / 3 - 1; for (let i = 0; i < m; i++) { const j = r.c0 + i; TR.X[j] = r.p[i * 3]; TR.Y[j] = r.p[i * 3 + 1]; TR.Z[j] = r.p[i * 3 + 2]; } const R = roads[q]; R.wall = [0, 1].map(s => Float32Array.from({ length: m + 1 }, (_, i) => (s ? TR.wr : TR.wl)[(r.c0 + i) % n])); R.c0 = r.c0; });
  for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, b = (i + 1) % n, dx = TR.X[b] - TR.X[a], dz = TR.Z[b] - TR.Z[a], l = Math.hypot(dx, dz); TR.tx[i] = dx / l; TR.tz[i] = dz / l; }
  // Auslaufzonen: aussen an Kurven, weich ein- und ausgeblendet
  const w = Math.round(44 / TR.ds); for (const [g, s] of [[TR.gR, -1], [TR.gL, 1]]) { const t = new Float32Array(n); for (let i = 0; i < n; i++) { let m = 0; for (let j = -w; j <= w * .5; j++) { const q = s * TR.k[(i + j + n) % n]; if (q > m) m = q; } t[i] = smooth(1 / 330, 1 / 150, m); } for (let i = 0; i < n; i++) { let a = 0; for (let j = -5; j <= 5; j++) a += t[(i + j + n) % n]; g[i] = TR.run === 'grass' ? 0 : a / 11; } }
}
export function trackAt(s, off, o) { // s in Metern ab Startlinie, off > 0 rechts
  const n = TR.n; let u = s / TR.ds; u -= Math.floor(u / n) * n; const i = Math.floor(u) % n, j = (i + 1) % n, t = u - Math.floor(u); let tx = lerp(TR.tx[i], TR.tx[j], t), tz = lerp(TR.tz[i], TR.tz[j], t); const l = Math.hypot(tx, tz) || 1; tx /= l; tz /= l;
  o.x = lerp(TR.X[i], TR.X[j], t) - tz * off; o.z = lerp(TR.Z[i], TR.Z[j], t) + tx * off; o.y = lerp(TR.Y[i], TR.Y[j], t); o.yaw = Math.atan2(tx, tz); o.i = i; return o;
}
const FLAT = !TR ? 0 : TR.run === 'grass' ? 2.5 : 14, KERB = TR ? 1.3 : 0;
// Abstand zur Leitplanke: kleiner 0 = innerhalb der Strecke
export function fence(x, z) { const r = nearestRoad(x, z); if (!r) return 99; const a = r.r, i = r.i, sd = (x - a.X[i]) * -(a.Z[i + 1] - a.Z[i]) + (z - a.Z[i]) * (a.X[i + 1] - a.X[i]) > 0 ? 1 : 0; return r.d - a.wall[sd][i]; }
const G = 32, REACH = 58, gx = Math.ceil(NX * C / G), gz = Math.ceil(NZ * C / G); let cellStart, cellSeg;
const segR = [], segI = [];
function indexRoads() {
  for (const r of roads) for (let i = 0; i < r.n; i++) { const f = r.Y[i] - natural(r.X[i], r.Z[i]); r.B[i] = r.k || TR ? 0 : smooth(5, 7, f); }
  const lists = new Map();
  for (const r of roads) for (let i = 0; i < r.n - 1; i++) {
    const id = segR.length; segR.push(r.id); segI.push(i);
    const a = Math.floor((Math.min(r.X[i], r.X[i + 1]) - REACH - X0) / G), b = Math.floor((Math.max(r.X[i], r.X[i + 1]) + REACH - X0) / G), c = Math.floor((Math.min(r.Z[i], r.Z[i + 1]) - REACH - Z0) / G), d = Math.floor((Math.max(r.Z[i], r.Z[i + 1]) + REACH - Z0) / G);
    for (let q = Math.max(0, c); q <= Math.min(gz - 1, d); q++) for (let p = Math.max(0, a); p <= Math.min(gx - 1, b); p++) { const k = q * gx + p; let l = lists.get(k); if (!l) lists.set(k, l = []); l.push(id); }
  }
  cellStart = new Uint32Array(gx * gz + 1); let t = 0; for (let k = 0; k < gx * gz; k++) { cellStart[k] = t; t += lists.get(k)?.length || 0; } cellStart[gx * gz] = t; cellSeg = new Uint32Array(t);
  for (const [k, l] of lists) cellSeg.set(l, cellStart[k]);
}
const nR = new Int32Array(64), nD = new Float32Array(64), nY = new Float32Array(64), nB = new Float32Array(64), nI = new Int32Array(64), nT = new Float32Array(64), kp = new Uint8Array(64); let nN = 0;
// nächster Punkt je Strasse; Ergebnis in Arbeitsfeldern
function near(x, z) {
  nN = 0; const p = Math.floor((x - X0) / G), q = Math.floor((z - Z0) / G); if (p < 0 || q < 0 || p >= gx || q >= gz) return 0;
  const k = q * gx + p;
  for (let e = cellStart[k], E = cellStart[k + 1]; e < E; e++) {
    const s = cellSeg[e], r = roads[segR[s]], i = segI[s], ax = r.X[i], az = r.Z[i], dx = r.X[i + 1] - ax, dz = r.Z[i + 1] - az; let t = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1); t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = x - ax - dx * t, ez = z - az - dz * t, d = Math.sqrt(ex * ex + ez * ez); if (d > REACH) continue;
    let j = -1; for (let m = 0; m < nN; m++) if (nR[m] === r.id) { j = m; break; }
    if (j < 0) { if (nN > 60) continue; j = nN++; nR[j] = r.id; nD[j] = 1e9; }
    if (d < nD[j]) { nD[j] = d; nY[j] = r.Y[i] + (r.Y[i + 1] - r.Y[i]) * t; nB[j] = r.B[i] + (r.B[i + 1] - r.B[i]) * t; nI[j] = i; nT[j] = t; }
  }
  if (TR && nN > 1) { // Abschnitte derselben Strecke: am gemeinsamen Ende zählt nur der nähere
    const N = roads.length; let o = 0; for (let m = 0; m < nN; m++) { let keep = true; for (let q = 0; q < nN; q++) if (q !== m) { const e = nR[q] - nR[m]; if ((e === 1 || e === -1 || e === N - 1 || e === 1 - N) && (nD[q] < nD[m] - 1e-6 || Math.abs(nD[q] - nD[m]) <= 1e-6 && q < m)) { const end = e === 1 || e === 1 - N ? nT[m] > .999 && nI[m] === roads[nR[m]].n - 2 : nT[m] < .001 && nI[m] === 0; if (end) { keep = false; break; } } } kp[m] = keep ? 1 : 0; }
    for (let m = 0; m < nN; m++) if (kp[m]) { if (o !== m) { nR[o] = nR[m]; nD[o] = nD[m]; nY[o] = nY[m]; nB[o] = nB[m]; nI[o] = nI[m]; nT[o] = nT[m]; } o++; } nN = o;
  }
  return nN;
}
export function roadDist(x, z, skip = -1, kindMax = 9) { near(x, z); let d = 1e9; for (let m = 0; m < nN; m++) if (nR[m] !== skip && roads[nR[m]].k <= kindMax) d = Math.min(d, nD[m] - roads[nR[m]].hw); return d; }
export function nearestRoad(x, z, main) { near(x, z); let b = -1; for (let m = 0; m < nN; m++) if ((!main || roads[nR[m]].k === 0) && (b < 0 || nD[m] < nD[b])) b = m; if (b < 0) return null; const r = roads[nR[b]], i = nI[b]; return { r, i, t: nT[b], d: nD[b], y: nY[b], s: lerp(r.S[i], r.S[i + 1], nT[b]), b: nB[b] }; }
export function height(x, z, cell = 4) {
  let h = natural(x, z); if (!near(x, z)) return h;
  const mg = cell * 1.45 + .6 + FLAT; let hi = 1e9, lo = -1e9, w = 0, sy = 0, sb = 0;
  for (let m = 0; m < nN; m++) {
    const e = nD[m] - roads[nR[m]].hw - mg, y = nY[m] - .3 - (cell > 4 ? cell * .06 : 0), b = nB[m];
    if (e <= 0) { const q = e * e + .01; w += q; sy += q * y; sb += q * b; }
    else { hi = Math.min(hi, y + e * 1.15); if (b < .99) lo = Math.max(lo, y - e * .62 - b * 40); }
  }
  let c = h; if (c > hi) c = hi; if (c < lo) c = lo;
  if (w > 0) { sy /= w; sb /= w; c = lerp(sy, Math.min(h, sy), sb); }
  return c;
}
/* Fahrbahn- oder Geländehöhe für Fahrzeuge */
const gi = { y: 0, t: 0, d: 0, bridge: 0 };
export function ground(x, z, out = gi) {
  if (PIERS.length) { const p = pierAt(x, z); if (p) { out.y = Math.max(p.y + p.D, height(x, z, 4)); out.t = 1; out.d = 5; out.bridge = 0; return out; } }
  if (AIR.length) { const a = pavedAt(x, z); if (a) { out.y = a.y; out.t = 1; out.d = 5; out.bridge = 0; return out; } }
  near(x, z); let w = 0, sy = 0, sb = 0, e0 = 1e9;
  for (let m = 0; m < nN; m++) { const e = nD[m] - roads[nR[m]].hw - 1.0 - KERB; if (e < e0) e0 = e; if (e < 0) { const q = e * e + .001; w += q; sy += q * nY[m]; sb += q * nB[m]; } }
  out.d = e0 + 1 + KERB; out.bridge = w ? sb / w : 0;
  if (e0 < -.8) { out.y = sy / w; out.t = 1; return out; }
  const rs = w ? sy / w : 0, h = height(x, z, 4); out.t = 0;
  if (e0 < 1.4 && nN) { let y = rs; if (!w) { let b = 0; for (let m = 1; m < nN; m++) if (nD[m] - roads[nR[m]].hw < nD[b] - roads[nR[b]].hw) b = m; y = nY[b]; } out.y = lerp(y, h, smooth(-.8, 1.4, e0)); } else out.y = h;
  return out;
}
export function roadPos(r, s, off, out) { // Position auf Strasse; off>0 = rechts in Richtung steigender s
  s = clamp(s, 0, r.len); let i = clamp(Math.floor(s / r.len * (r.n - 1)), 0, r.n - 2); while (i > 0 && r.S[i] > s) i--; while (i < r.n - 2 && r.S[i + 1] < s) i++;
  const t = (s - r.S[i]) / (r.S[i + 1] - r.S[i] || 1), dx = r.X[i + 1] - r.X[i], dz = r.Z[i + 1] - r.Z[i], l = Math.hypot(dx, dz) || 1;
  out.x = lerp(r.X[i], r.X[i + 1], t) - dz / l * off; out.z = lerp(r.Z[i], r.Z[i + 1], t) + dx / l * off; out.y = lerp(r.Y[i], r.Y[i + 1], t); out.yaw = Math.atan2(dx, dz); out.i = i; out.b = r.B[i]; return out;
}

/* ---------- Seen ---------- */
const lakeBB = [];
function indexLakes() { for (const [y, p] of W.lakes) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, z] of p) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); } lakeBB.push([a, b, c, d, y, p]); } }
export function lakeAt(x, z, m = 0) {
  for (const [a, b, c, d, y, p] of lakeBB) if (x > a - m && x < b + m && z > c - m && z < d + m) { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; if (r) return y; }
  return null;
}
export const lakeNear = (x, z, m) => { for (const [a, b, c, d, y] of lakeBB) if (x > a - m && x < b + m && z > c - m && z < d + m) return y; return -99; };

/* ---------- Bewuchs ---------- */
export function forest(x, z, h) {
  if (TR) { let u = clamp((x - X0) / C, 0, NX - 1.01), v = clamp((z - Z0) / C, 0, NZ - 1.01); const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * NX + i, M = q => MASK[q] >> 4; const m = ((M(k) * (1 - a) + M(k + 1) * a) * (1 - b) + (M(k + NX) * (1 - a) + M(k + NX + 1) * a) * b) / 15; const f = smooth(.3, .62, m + (noise(x / 19, z / 19, 23) - .5) * .5); return f > .01 ? f * smooth(1, 6, fence(x, z)) : 0; }
  if (h > 150 || airAt(x, z, 24)) return 0;
  let f = noise(x / 210, z / 210, 21) * .62 + noise(x / 70, z / 70, 22) * .3 + noise(x / 22, z / 22, 23) * .08;
  f += smooth(26, 75, h) * .13 - smooth(112, 148, h) * .5;
  return smooth(.53, .60, f);
}
export const farm = (x, z) => MASK[clamp(Math.round((z - Z0) / C), 0, NZ - 1) * NX + clamp(Math.round((x - X0) / C), 0, NX - 1)] % 16 / 15;
export const natH = natural, seed = hash;
export const rawH = (i, j) => H[j * NX + i];
