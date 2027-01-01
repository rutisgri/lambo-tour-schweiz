// Haus in Löhningen: Masse, Wände, Türen und Treppe zum Begehen (ohne Grafik)
// u nach Osten, v nach Süden, beide ab der Nordwestecke; Höhe 0 = Boden des oberen Stocks
import { HAU, ground } from './world.js';
const { max, min, hypot, sin, cos, atan2, abs } = Math;
export const OPEN = true, LU = 16.4, LV = 16, KB = -2.6, RH = 2.45, EX = .3, IN = .14, N0 = 5.6, WU = 7.2, BV = 12.4, BU = 5.1; // Keller, Raumhöhe, Mauern, Nordfassade, Garagenflügel, Balkon
const cs = HAU ? HAU.sn : 1, sn = HAU ? HAU.cs : 0; // Ostachse (cs,sn), Südachse (-sn,cs)
export const toW = (u, v) => ({ x: HAU.x + cs * (u - LU / 2) - sn * (v - LV / 2), z: HAU.z + sn * (u - LU / 2) + cs * (v - LV / 2) }), toL = (x, z) => { const a = x - HAU.x, b = z - HAU.z; return [cs * a + sn * b + LU / 2, -sn * a + cs * b + LV / 2]; };
export const RY = -atan2(sn, cs);
/* Wände: [Stock, Achse, Lage, Dicke, von, bis, Öffnungen]; Öffnung [von, bis, unten, oben, Art]: o offen, d Zimmertüre (Blatt angelehnt), h Haustüre, g Glastüre, f Fenster, b Glasbaustein */
const H = 2.02, e = EX / 2, d = (a, b = a + .8, s = 1, t = 0) => [a, b, 0, H, 'd', s, t], f = (a, b, y0 = .85, y1 = 2.15, n = 2) => [a, b, y0, y1, 'f', n];
export const WALL = [
  // oben, aussen
  [0, 'u', N0 + e, EX, WU, LU, [[7.72, 7.98, .05, 2.1, 'b'], [8.35, 9.3, 0, 2.08, 'h'], f(9.72, 10.14, 1.3, 2, 1), f(11, 12.5), f(13.7, 15.4)]], [0, 'v', LU - e, EX, N0, LV, [f(9.3, 10.5, 1.15, 2.1)]],
  [0, 'u', LV - e, EX, BU - .15, LU, [f(5.55, 10.9, .7, 2.05, 5), f(13.2, 15.3)]], [0, 'v', e, EX, N0, BV, [f(6.7, 8.1, 1.05, 2.05), f(9.7, 10.9, .45, 2.1, 1)]],
  [0, 'u', BV - e, EX, 0, BU, [f(.55, 3.05, .6, 2.1), [3.35, 4.3, 0, 2.1, 'g']]], [0, 'u', N0 + e, EX, 0, WU, []],
  // oben, innen
  [0, 'v', 5.02, IN, N0 + EX, LV - EX, [[8.15, 10.34, 0, RH, 'o'], [10.56, 12.06, 0, 2.2, 'o'], f(14.35, 15.55, .7, 2.05, 1)]],
  [0, 'u', 10.42, IN, 4.95, 14.02, [d(12.25, 13.05, 1, 1)]], [0, 'v', 9.42, IN, N0 + EX, 8.7, []], [0, 'u', 8.68, IN, 9.35, LU - EX, [d(9.62, 10.32, -1, 1), d(12.15, 12.95, -1, 0), d(13.14, 13.94, -1, 0)]],
  [0, 'v', 10.52, IN, N0 + EX, 8.68, []], [0, 'v', 13.04, IN, N0 + EX, 8.68, []], [0, 'v', 14.02, IN, 8.68, 11.75, [d(9.1, 9.9, 1, 0)]], [0, 'u', 11.68, IN, 14.02, LU - EX, []], [0, 'v', 11.97, IN, 10.42, LV - EX, []],
  // unten, aussen
  [1, 'u', N0 + e, EX, 0, LU, []], [1, 'v', e, EX, N0, LV, []], [1, 'v', LU - e, EX, N0, LV, [f(12.4, 14.2, .95, 2)]], [1, 'u', LV - e, EX, 0, LU, [f(1.1, 2.7, .95, 2), f(5.2, 7.2, .95, 2), [8.65, 9.55, 0, 2.05, 'g'], f(10.8, 12.9, .95, 2), f(14.4, 15.8, .95, 2)]],
  // unten, innen
  [1, 'v', 5.02, IN, N0 + EX, 8.12, []], [1, 'v', 4.02, IN, N0 + EX, LV - EX, [d(8.9, 9.7, -1, 0)]], [1, 'u', 8.12, IN, 4.02, 6.15, []], [1, 'u', 10.42, IN, 4.02, 13.97, [d(6.6, 7.4, 1, 0), [8.49, 9.71, 0, 2.3, 'o'], d(10.35, 11.15, 1, 1)]],
  [1, 'v', 8.42, IN, 10.42, LV - EX, []], [1, 'v', 9.78, IN, 10.42, LV - EX, []], [1, 'v', 12.6, IN, N0 + EX, 8.68, []], [1, 'u', 8.68, IN, 12.53, 13.97, []], [1, 'v', 13.97, IN, N0 + EX, LV - EX, [d(9.15, 9.95, 1, 1)]],
];
/* Treppe: oberer Lauf nach Westen, Podest, unterer Lauf nach Osten */
export const ST = { u0: 5.09, u1: 6.1, u2: 7.92, u3: 8.18, v0: 5.9, vm: 6.95, v1: 8.06, n1: 7, n2: 8, r: .17333 };
const hole = (u, v) => u < ST.u3 && u > ST.u0 - .2 && v < ST.v1 && !(u > ST.u2 && v > ST.vm);
export function stair(u, v) { if (v < ST.v0 - .01 || v > ST.v1 || u < ST.u0 - .1 || u > ST.u3) return null; const P = -ST.n1 * ST.r; if (u <= ST.u1) return P; if (v > ST.vm) return u >= ST.u2 ? null : P * (ST.u2 - u) / (ST.u2 - ST.u1); return P + (KB - P) * (u - ST.u1) / (ST.u3 - ST.u1); }
/* Möbel, an denen man nicht vorbeikommt: [Stock, u0, v0, u1, v1, Höhe] */
export const F = {
  zeile: [0, .3, 5.9, 4.25, 6.52, .92], hoch: [0, 4.27, 5.9, 4.93, 6.52, 2.15], spuele: [0, .3, 6.52, .92, 8.55, .92], insel: [0, .3, 8.55, 2.6, 9.3, .92], esstisch: [0, 1.15, 10.35, 2.95, 11.25, .75],
  stuhlA: [0, 1.3, 9.85, 1.75, 10.35, .9], stuhlB: [0, 2.25, 9.85, 2.7, 10.35, .9], stuhlC: [0, 1.3, 11.3, 1.75, 11.8, .9], stuhlD: [0, 2.25, 11.3, 2.7, 11.8, .9],
  gelV: [0, 5.09, 8.02, 7.95, 8.1, 1], gelM: [0, 6.1, 6.91, 7.95, 6.99, 1], gelO: [0, 8.16, 5.9, 8.24, 6.99, 1], bank: [0, 6.7, 9.95, 8.4, 10.35, .5], garderobe: [0, 10.62, 8.75, 11.95, 9.2, 2.1], heizung: [0, 9.25, 6.55, 9.35, 7.3, 1.9],
  cheminee: [0, 5.09, 12.45, 5.62, 14.15, 1.1], baum: [0, 5.95, 12.55, 6.95, 13.55, 2.1], tisch: [0, 7.3, 13.95, 9.1, 14.85, .75], sA: [0, 7.5, 13.4, 7.98, 13.9, .95], sB: [0, 8.4, 13.4, 8.88, 13.9, .95], sC: [0, 7.5, 14.9, 7.98, 15.4, .95], sD: [0, 8.4, 14.9, 8.88, 15.4, .95],
  vitrine: [0, 6.05, 10.5, 6.75, 10.9, 1.35], sofa: [0, 8.3, 10.52, 10.4, 11.4, .8], highboard: [0, 11.45, 11.3, 11.9, 12.8, 1.15], tv: [0, 11.45, 13.4, 11.9, 15.1, 1.2], couch: [0, 8.9, 12, 9.8, 12.55, .4],
  wc: [0, 9.75, 5.9, 10.2, 6.6, .8], wcb: [0, 9.49, 7.1, 9.85, 7.5, .85], pult: [0, 10.9, 5.95, 12.5, 6.6, .75], pstuhl: [0, 11.4, 6.65, 11.95, 7.15, .9], regalB: [0, 10.6, 7.4, 10.9, 8.55, 1.9],
  kbett: [0, 15.1, 6.1, 16.08, 8, .7], kpult: [0, 13.15, 5.95, 14.9, 6.4, .6], ktisch: [0, 15.3, 8.05, 16.08, 8.55, .55], schrank: [0, 12.06, 12.3, 12.66, 14.6, 2.15], bett: [0, 14.1, 12.9, 16.08, 14.7, .55], nacht: [0, 15.55, 12.3, 16.05, 12.75, .45],
  wanne: [0, 14.35, 10.85, 16.1, 11.6, .55], waschtisch: [0, 14.65, 8.76, 15.85, 9.22, .85], kasten: [0, 15.72, 10.4, 16.1, 10.82, .5],
  podest: [1, 4.1, 8.05, 7.35, 8.2, 1.2], lauf: [1, 6.1, 6.95, 7.95, 7.02, 1], hohl: [1, 6.1, 7, 7.3, 8.06, 1.2], bahn: [1, 9.5, 6.05, 11.9, 7.6, .95], truhe: [1, 9.9, 7.68, 10.9, 8.15, .5], weissS: [1, 4.12, 8.2, 5.5, 8.72, 2], komm: [1, 5.6, 8.2, 7.1, 8.64, .85], haeng: [1, 12.15, 6.3, 12.52, 7.5, 2],
  wm: [1, .35, 6, 1, 6.65, .9], wt: [1, 1.05, 6, 1.7, 6.65, .9], boiler: [1, 2.9, 6, 3.6, 6.7, 1.9], regalW: [1, .32, 9.5, .75, 12.5, 1.9], gaest: [1, 4.15, 13.6, 6.15, 15.1, .5], regalS: [1, 7.95, 11.4, 8.33, 13.6, 1.9], pultO: [1, 14.1, 15, 16, 15.65, .75], stO: [1, 14.8, 14.4, 15.3, 14.95, .9], regalO: [1, 15.72, 6.2, 16.08, 8.6, 1.9], pultS: [1, 10.9, 15, 12.9, 15.65, .75], stS: [1, 11.6, 14.4, 12.1, 14.95, .9],
};
const FL = Object.values(F), R = .2;
const hitW = (L, u, v, r) => { for (const [l, ax, c, t, a, b, o] of WALL) { if (l !== L) continue; const p = ax === 'u' ? v : u, q = ax === 'u' ? u : v; if (abs(p - c) >= t / 2 + r || q <= a - r || q >= b + r) continue; if (!o.some(k => 'odhg'.includes(k[4]) && q > k[0] + min(r, .2) - .02 && q < k[1] - min(r, .2) + .02)) return true; } return false; };
const hitF = (L, u, v, r, h = 0) => { for (const q of FL) if (q[0] === L && q[5] > h && u > q[1] - r && u < q[3] + r && v > q[2] - r && v < q[4] + r) return true; return false; };
export const inMain = (u, v, m = 0) => u > -m && u < LU + m && v > N0 - m && v < LV + m, inUp = (u, v, m = 0) => inMain(u, v, m) && !(v > BV + .01 && u < BU - .15 - m), inGar = (u, v, m = 0) => u > -m && u < WU + m && v > -m && v < N0 + m;
export const on = (x, z, m = 16) => !!HAU && abs(x - HAU.x) < m && abs(z - HAU.z) < m;
const balk = (u, v) => u > .1 + R && u < BU - .15 - R && v > BV - .1 && v < LV - .1 - R;
// Boden unter der Figur auf Höhe y; null: dort ist eine Wand oder ein Möbel
export function floor(x, z, y) {
  const [u, v] = toL(x, z), h = y - HAU.y, C = [];
  if (inUp(u, v) && !hole(u, v) && !hitW(0, u, v, R) && !hitF(0, u, v, R)) C.push(0); if (balk(u, v) && !hitW(0, u, v, R)) C.push(0);
  const s = stair(u, v); if (s !== null && v > ST.v0 + .15 && v < ST.v1 - .15 && u > ST.u0 + .15 && (u < ST.u1 || abs(v - ST.vm) > .2)) C.push(s);
  if (inMain(u, v) && (s === null || u > ST.u3 - .05) && !hitW(1, u, v, R) && !hitF(1, u, v, R)) C.push(KB);
  let b = null; for (const c of C) if (abs(c - h) < .62 && (b === null || abs(c - h) < abs(b - h))) b = c;
  if (b === null && !inMain(u, v, -.02) && !inGar(u, v, R)) { const g = ground(x, z).y - HAU.y; if (abs(g - h) < .75 && !(h > -1.2 ? hitW(0, u, v, R) : hitW(1, u, v, R))) return g + HAU.y + .02; }
  return b === null ? null : b + HAU.y + .03;
}
const r = { x: 0, z: 0, y: 0 }, put = (x, z, y) => { r.x = x; r.z = z; r.y = y; return r; };
export function walk(ox, oz, nx, nz, y) { // an Wänden entlang gleiten: zuerst entlang der Hausachsen
  let f = floor(nx, nz, y); if (f !== null) return put(nx, nz, f); const [a, b] = toL(ox, oz), [p, q] = toL(nx, nz);
  for (const [u, v] of abs(p - a) > abs(q - b) ? [[p, b], [a, q]] : [[a, q], [p, b]]) { const w = toW(u, v); f = floor(w.x, w.z, y); if (f !== null) return put(w.x, w.z, f); }
  f = floor(ox, oz, y); if (f !== null) return put(ox, oz, f);
  for (let d = .1; d < 9; d += .1) for (let i = 0; i < 20; i++) { const x = ox + sin(i * .314) * d, z = oz + cos(i * .314) * d; f = floor(x, z, y); if (f !== null) return put(x, z, f); } return put(ox, oz, y);
}
/* Dach und Decken */
export const FIRST = 9.9, SL = .2, RT = 3.75, top = v => RT - abs(v - FIRST) * SL, ceil = (u, v) => u > 5.09 && u < 11.9 && v > 10.49 ? top(v) - .3 : RH;
const open = (L, u, v, y) => { for (const [l, ax, c, t, a, b, o] of WALL) { if (l !== L) continue; const p = ax === 'u' ? v : u, q = ax === 'u' ? u : v; if (abs(p - c) >= t / 2 + .07 || q <= a - .07 || q >= b + .07) continue; if (!o.some(k => 'odhg'.includes(k[4]) && q > k[0] + .06 && q < k[1] - .06 && y < k[3] - .08)) return false; } return true; };
function free(x, y, z) { const [u, v] = toL(x, z), h = y - HAU.y; if (inGar(u, v, .1) && h < 3.2) return false; if (!inMain(u, v, .1) || h > RT) return true; const bal = !inUp(u, v, .05);
  if (h > .08 && !bal) return h < ceil(u, v) - .1 && open(0, u, v, h) && !hitF(0, u, v, .03, h < 1.3 ? 1.3 : h); if (bal && h > .08) return true; if (h > -.34) return hole(u, v) && open(0, u, v, .5) && (stair(u, v) ?? -9) < h - .2; const s = stair(u, v); if (s !== null && h < s + .12 && h > s - .25) return false; return h > KB + .08 && open(1, u, v, h - KB) && !hitF(1, u, v, .03, h - KB < 1.3 ? 1.3 : h - KB); }
export const inside = (x, y, z) => { if (!on(x, z)) return false; const [u, v] = toL(x, z), h = y - HAU.y; return h < -1.2 ? inMain(u, v) : inUp(u, v); };
export function clip(px, py, pz, P) { const dx = P.x - px, dy = P.y - py, dz = P.z - pz, L = hypot(dx, dy, dz), n = Math.ceil(L / .06); let k = 0; for (let i = 1; i <= n; i++) { const t = i / n; if (!free(px + dx * t, py + dy * t, pz + dz * t)) break; k = t; } if (k < 1) { k = max(0, k - .06 / L); P.x = px + dx * k; P.y = py + dy * k; P.z = pz + dz * k; } return L * k; }
export const roof = (x, z) => { if (!on(x, z)) return false; const [u, v] = toL(x, z); return inMain(u, v, .3) || inGar(u, v, .3); };
export const door = () => toW(8.8, 3.6);
