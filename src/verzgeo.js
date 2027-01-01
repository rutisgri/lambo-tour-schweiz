// Verzasca-Staumauer, reine Geometrie: Bogenmauer, Stausee, Schlucht, Zufahrt, begehbare Krone und Sprungplattform
import { clamp, lerp, smooth, noise } from './util.js';
const { sin, cos, hypot, abs, atan2, max, min, sqrt, PI } = Math;
export const OX = 1630, OZ = 2322, R = 222, YC = 158, YW = 151.5, Y0 = 8, TE = .62, HW = 3.4; // Bogenmitte, Radius, Krone, Wasserspiegel, Talboden, halber Winkel, halbe Kronenbreite
export const PX = 9.5, PW = 5.2, PY = .62; // Plattform: Ausladung über den Mauerrand, halbe Breite, Höhe über der Krone
export const at = (t, r, o = {}) => { o.x = OX + sin(t) * r; o.z = OZ - cos(t) * r; return o; };
// Mauerquerschnitt: Abstand der Seeseite und der Luftseite vom Bogen, k = Tiefe unter der Krone (0..1)
export const face = k => HW + .25 + 5.5 * k * k, back = k => HW + .25 + 14 * k ** 1.25;
export const PLZ = { x: 1781, z: 2150, yaw: -PI / 2, y: YC, U: 17 }; // Parkplatz am linken Ufer
/* ---------- Stausee ---------- */
const LK = [[1630, 2078, 115], [1630, 2004, 78], [1606, 1936, 50], [1584, 1880, 24]];
const shoreD = (x, z) => { let d = 1e9; for (let i = 0; i < 3; i++) { const a = LK[i], b = LK[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1); d = min(d, hypot(x - a[0] - dx * t, z - a[1] - dz * t) - lerp(a[2], b[2], t)); } return d + (noise(x / 26, z / 26, 61) - .5) * 9; };
export const LAKE = (() => { // Uferlinie, unten schliesst sie an die Mauer an
  const p = []; for (let i = 0; i <= 24; i++) { const q = at(lerp(-TE, TE, i / 24), R + 2); p.push([q.x, q.z]); }
  const cx = 1622, cz = 2010, E = p[24], S = p[0], a0 = atan2(E[0] - cx, E[1] - cz), a1 = atan2(S[0] - cx, S[1] - cz) + 2 * PI; for (let i = 1; i < 60; i++) { const a = lerp(a0, a1, i / 60); let r = 20; while (r < 260 && shoreD(cx + sin(a) * r, cz + cos(a) * r) < 1) r += 1; const q = [cx + sin(a) * r, cz + cos(a) * r]; if (hypot(q[0] - OX, q[1] - OZ) > R + 3) p.push(q); } return p; })();
/* ---------- Gelände ---------- */
const BX = [1500, 1760], BZ = [1880, 2120], KX = 1772, KZ = 2132; export const near = (x, z) => x > 1280 && x < 1965 && z > 1660 && z < 2412;
const midX = z => 1630 - 14 * smooth(2230, 2400, z) + 5 * sin((z - 2100) / 38) * smooth(2110, 2160, z);
export const bedY = z => lerp(Y0, 1.4, smooth(2130, 2375, z));
export const bare = (x, z) => { const up = hypot(x - OX, z - OZ) - R; return abs(up) < 30 && abs(atan2(x - OX, OZ - z)) < .78 || z > 2100 && up < 0 && abs(x - midX(z)) < 15; };
export const bach = z => ({ x: midX(z), y: bedY(z) });
export function mount(x, z, h) {
  const dx = max(BX[0] - x, x - BX[1], 0), dz = max(BZ[0] - z, z - BZ[1], 0), o = hypot(dx, dz), rid = 1 - abs(noise(x / 58, z / 58, 64) * 2 - 1), n = (rid * rid - .35) * 20 + (noise(x / 19, z / 19, 65) - .5) * 7;
  const big = noise(x / 105 + 3, z / 105, 68), dome = 168 + (big - .4) * 46 * smooth(2140, 2070, z) - .82 * o + n * smooth(-6, 20, shoreD(x, z)), k = 16, q = clamp(.5 + .5 * (dome - h) / k, 0, 1); let y = lerp(h, dome, q) + k * q * (1 - q) * .5; y = lerp(h, y, smooth(1280, 1330, x) * smooth(1905, 1870, x) * smooth(1660, 1710, z) * smooth(2345, 2325, z));
  { const a = z < KZ ? 0 : atan2(z - KZ, max(x - KX, .01)), s = z < KZ ? z - KZ : a * 70, q = z < KZ ? x - KX : hypot(x - KX, z - KZ), v = smooth(128, 92, s) * smooth(-235, -185, s) * smooth(-4, 14, q) * smooth(190, 150, q); if (v > 0) y = lerp(y, 168 - .86 * q + n * .22, v); } // Hang der Zufahrt
  const r = hypot(x - OX, z - OZ), up = r - R, t = atan2(x - OX, OZ - z);
  if (z < 2200 && up > 0) { const s = shoreD(x, z); y = min(y, s < 0 ? max(YW - 42, YW - .6 + s * .9) : YW + .2 + s * (s < 10 ? .55 : .8) + n * .25 * smooth(4, 24, s)); if (s < 26 && s > -3 && up > 9) y = max(y, YW - 1 + min(3, s * .5)); } // Ufer, dahinter bleibt ein Rand stehen
  if (up < 46) { const u = abs(x - midX(z)) + (noise(x / 15, z / 15, 66) - .5) * 9 * smooth(8, 30, abs(x - midX(z))), f = bedY(max(z, 2110)), w = lerp(9, 15, smooth(2130, 2330, z)), g = f + (u < w ? -.9 * smooth(6.5, 4, u) : (u - w) * lerp(1.42, .95, smooth(2140, 2330, z)) + (noise(x / 7, z / 7, 67) - .5) * 3 * smooth(w, w + 12, u)); y = min(y, up > 0 ? lerp(g, y, smooth(14, 46, up)) : g); }
  if (abs(t) < .9 && abs(up) < 30) { const e = (abs(t) - .50) * R; if (e > 0 && e < 60) { const d = max(abs(up) - 7, 0, e > 30 ? (e - 30) * .5 : 0); y = lerp(YC - .35, y, smooth(0, 16, d)) ; if (e < 14) y = min(y, YC - .35); } } // Widerlager auf Kronenhöhe
  return y;
}
/* ---------- Zufahrt: vier Rampen mit drei Kehren am Hang über Bellinzona ---------- */
export const ROAD = (() => { const P = [], K = [1772, 2132], c = (s, r) => s < 0 ? [K[0] + r, K[1] + s] : [K[0] + cos(s / 70) * r, K[1] + sin(s / 70) * r]; // s: längs der Höhenlinie, negativ nach Norden
  const leg = (s0, s1, r0, r1, n = 26) => { for (let i = 0; i <= n; i++) { const t = i / n; P.push(c(lerp(s0, s1, t), lerp(r0, r1, t))); } };
  P.push([1905, 2243], [1899, 2237]); leg(36, -150, 139, 126); leg(-150, 62, 104, 86); leg(62, -160, 64, 54); leg(-160, -12, 34, 27);
  P.push([1793, 2137], [1788, 2143]); // Parkplatz
  let Q = P; const rs = (L, d) => { const o = [L[0]]; let r = 0; for (let i = 1; i < L.length; i++) { let a = o[o.length - 1], l = hypot(L[i][0] - a[0], L[i][1] - a[1]); while (l >= d) { a = [lerp(a[0], L[i][0], d / l), lerp(a[1], L[i][1], d / l)]; o.push(a); l = hypot(L[i][0] - a[0], L[i][1] - a[1]); } } o.push(L[L.length - 1]); return o; };
  Q = rs(Q, 3); for (let k = 0; k < 14; k++) Q = Q.map((p, i) => i && i < Q.length - 1 ? [(Q[i - 1][0] + p[0] * 2 + Q[i + 1][0]) / 4, (Q[i - 1][1] + p[1] * 2 + Q[i + 1][1]) / 4] : p); Q = rs(Q, 5); if (hypot(Q[Q.length - 1][0] - Q[Q.length - 2][0], Q[Q.length - 1][1] - Q[Q.length - 2][1]) < 2) Q.splice(Q.length - 2, 1);
  const S = [0]; for (let i = 1; i < Q.length; i++) S.push(S[i - 1] + hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1])); const L = S[S.length - 1], o = [], ys = 44.25; Q.forEach((p, i) => { const a = 24, b = 22, s = S[i], m = (YC - ys) / (L - (a + b) / 2); o.push(+p[0].toFixed(2), +(s < a ? ys + m * s * s / a / 2 : s > L - b ? YC - m * (L - s) ** 2 / b / 2 : ys + m * (s - a / 2)).toFixed(2), +p[1].toFixed(2)); }); return o; })();
/* ---------- Begehen: Krone und Plattform, Geländer halten ---------- */
export const PT = 0; // Winkel der Plattform
const loc = (x, z) => { const dx = x - OX, dz = OZ - z, r = hypot(dx, dz), t = atan2(dx, dz); return [t, R - r]; }; // v: Richtung Tal positiv
export const on = (x, z, y = YC) => { if (abs(y - YC) > 6) return false; const [t, v] = loc(x, z); return abs(t) < TE + .02 && v > -HW - 3 && v < HW + PX + 2; };
export const onTop = (x, z) => { const [t, v] = loc(x, z); return abs(t) < TE && v > -HW && v < HW; };
function floor(x, z, m = .35) { const [t, v] = loc(x, z), a = t * R, p = abs(a) < PW - m; if (v > -HW + m && v < HW - m) { const e = smooth(HW - 2.3, HW - .4, v); return YC + (abs(a) < 1.5 ? PY * e : 0); } if (p && v >= HW - m && v < HW + PX - m && (v > HW + .5 || abs(a) < 1.5 - m)) return YC + PY; return null; }
const w = { x: 0, z: 0, y: 0 };
export function walk(ox, oz, nx, nz, y) { let f = floor(nx, nz); const [t] = loc(nx, nz); if (f === null && abs(t) > TE - .01) return null; if (f !== null) { w.x = nx; w.z = nz; w.y = f; return w; } const a = atan2(nx - ox, nz - oz), l = hypot(nx - ox, nz - oz); for (const k of [.3, .6, .9, 1.2, 1.45]) for (const s of [1, -1]) { const x = ox + sin(a + k * s) * l * max(.3, cos(k)), z = oz + cos(a + k * s) * l * max(.3, cos(k)); f = floor(x, z); if (f !== null) { w.x = x; w.z = z; w.y = f; return w; } } f = floor(ox, oz); if (f !== null) { w.x = ox; w.z = oz; w.y = f; return w; } const [t2, v2] = loc(nx, nz), q = at(t2, R - clamp(v2, -HW + .4, HW - .4)); w.x = q.x; w.z = q.z; w.y = YC; return w; }
export const top = (x, z) => { const [t, v] = loc(x, z); return abs(t) < TE + .03 && v > -HW - .4 && v < HW + .4 ? YC : abs(t * R) < PW && v >= HW && v < HW + PX ? YC + PY : null; };
export const tip = (i = 0, o = {}) => { at(((i % 4) - 1.5) * 2.1 / (R - HW - PX), R - HW - PX + .45, o); o.y = YC + PY; o.yaw = 0; return o; }; // Absprungstelle, Blick ins Tal
export const atTip = (x, z) => { const [t, v] = loc(x, z); return abs(t * R) < PW && v > HW + 1; };
