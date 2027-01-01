// Eigernordwand, reine Geometrie: Wand als Tiefe über Lage u (Ost positiv, beim Blick auf die Wand links) und Höhe t über dem Wandfuss.
// Nach dem Vorbild der Heckmair-Route, Höhe etwa 1:6. Zonen tragen Neigung, Art und Schwierigkeit, daraus entsteht das Relief.
import { clamp, lerp, smooth, noise } from './util.js';
export const EX = -494, ZF = 772, ZC = 900, YF = 80, UM = 112, TS = 277, REAL = [2320, 3967]; // Wandfuss, Grat, halbe Breite, Gipfelhöhe über dem Fuss, wirkliche Höhen
export const real = t => Math.round(lerp(...REAL, clamp(t / TS, 0, 1)));
// Name, Verlauf, halbe Breite, Art (0 Fels, 1 Eis, 2 Firn, 3 brüchiger Fels), Schwierigkeit, Neigung, kurz erklärt
export const SEC = [
  ['Vorbau', [[-30, 0], [-24, 28], [-36, 52], [-46, 69]], 15, 0, .34, 56, 'Gestuftes, leichtes Gelände mit Schneeflecken'],
  ['Schwieriger Riss', [[-46, 69], [-45, 86]], 2.7, 0, .84, 80, 'Steiler Riss unter der Roten Fluh'],
  ['Hinterstoisser-Quergang', [[-45, 86], [-33, 88], [-21, 91]], 2.5, 0, .68, 75, 'Glatte Platten nach links, alte Fixseile'],
  ['Schwalbennest', [[-21, 91], [-18, 95]], 3, 2, .22, 46, 'Geschützter Biwakplatz'],
  ['1. Eisfeld', [[-17, 96], [-5, 111]], 8, 1, .4, 55, 'Blankes Eis, 50 bis 55 Grad'],
  ['Eisschlauch', [[-5, 111], [0, 120], [2, 128]], 2.7, 1, .7, 71, 'Schmale, steile Eisrinne'],
  ['2. Eisfeld', [[2, 128], [19, 138], [36, 147]], 10, 1, .4, 55, 'Langer Quergang nach links, Steinschlag'],
  ['Bügeleisen', [[36, 147], [37, 157], [40, 166]], 3.6, 0, .6, 67, 'Felssporn zwischen den Eisfeldern'],
  ['Todesbiwak', [[39, 166], [42, 168]], 3, 2, .18, 42, 'Bester Platz zum Rasten'],
  ['3. Eisfeld', [[42, 168], [60, 176]], 6, 1, .46, 59, 'Steiles Eis nach links zur Rampe'],
  ['Rampe', [[60, 176], [70, 190], [80, 203]], 4, 0, .6, 64, 'Schräge Felsrampe nach links oben'],
  ['Wasserfallkamin', [[80, 203], [83, 212]], 2.4, 1, .88, 83, 'Vereister Kamin, die steilste Stelle'],
  ['Rampeneisfeld', [[83, 212], [78, 219]], 5, 1, .46, 57, 'Kleines Eisfeld über der Rampe'],
  ['Brüchiges Band', [[78, 219], [63, 220]], 2.6, 3, .5, 58, 'Lose Steine, Haken halten schlecht'],
  ['Brüchiger Riss', [[63, 220], [58, 228]], 2.4, 3, .78, 79, 'Steil und brüchig'],
  ['Götterquergang', [[58, 228], [39, 229.5], [19, 231]], 2.8, 2, .44, 56, 'Ausgesetztes Band nach rechts zur Spinne'],
  ['Spinne', [[19, 231], [14, 238], [10, 246]], 7, 1, .5, 60, 'Steiles Eisfeld, Steinschlag'],
  ['Ausstiegsrisse', [[10, 246], [7, 254], [4, 262]], 2.6, 0, .8, 75, 'Letzte steile Felsstufe'],
  ['Gipfeleisfeld', [[4, 262], [14, 270]], 6, 1, .44, 53, 'Firn bis zum Grat'],
  ['Mittellegigrat', [[14, 270.4], [7, 273], [0, 276]], 4, 2, .24, 44, 'Schmaler Schneegrat zum Gipfel']];
// Standplätze; b: Biwakplatz, von dort geht es später weiter
export const STAND = [[-30, 0, 'Einstieg', 1], [-25, 26, 'Erster Pfeiler'], [-36, 52, 'Zerschrundener Pfeiler'], [-46, 69, 'Unter dem Schwierigen Riss'], [-45, 86.5, 'Beginn Hinterstoisser'], [-19, 94, 'Schwalbennest', 1], [-5, 111, '1. Eisfeld oben'], [2, 128, '2. Eisfeld unten'], [19, 138, 'Mitte 2. Eisfeld'], [36, 147, 'Unter dem Bügeleisen'], [40, 167, 'Todesbiwak', 1], [60, 176, 'Beginn der Rampe'], [70, 190, 'Auf der Rampe'], [80, 203, 'Spanisches Biwak', 1], [81, 214.5, 'Rampeneisfeld'], [63, 220, 'Brüchiges Band', 1], [58, 228, 'Beginn Götterquergang'], [39, 229.5, 'Götterquergang'], [19, 231, 'Rand der Spinne', 1], [10, 246, 'Spinne oben'], [4.6, 260.5, 'Ausstiegsrisse oben'], [14, 270.4, 'Mittellegigrat', 1], [0, 276, 'Gipfel', 1]];
const DECO = [[[[-64, 104], [-44, 126]], 15, 0, 3, 87, 1], [[[-12, 126], [4, 130]], 7, 1, 1.15, 56], [[[10, 246], [0, 257]], 1.6, 1, 1.2, 68], [[[11, 246], [22, 256]], 1.6, 1, 1.2, 68], [[[14, 232], [4, 222]], 1.5, 1, 1.2, 70], [[[21, 233], [33, 240]], 1.5, 1, 1.2, 68], [[[12, 238], [-2, 241]], 1.4, 1, 1.2, 70]];
const Z = []; SEC.forEach(([, P, r, k, g, a], i) => { for (let j = 0; j < P.length - 1; j++) Z.push([...P[j], ...P[j + 1], r, k, g, a, i, 0]); }); STAND.forEach(([u, t], i) => { if (i && i < STAND.length - 1) Z.push([u - 1.2, t, u + 1.2, t + .3, 1.9, -1, .16, 40, -1, 0]); }); for (const [[p, q], r, k, g, a, red] of DECO) Z.push([...p, ...q, r, k, g, a, -2, red || 0]);
const segD = (z, u, t) => { const dx = z[2] - z[0], dy = z[3] - z[1], k = clamp(((u - z[0]) * dx + (t - z[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1); return Math.hypot(u - z[0] - dx * k, t - z[1] - dy * k); };
export const crest = u => TS - (u > 0 ? .33 * u + Math.max(0, u - 60) * .62 : -.66 * u) + (noise(u / 9, 3, 41) - .5) * 5 * smooth(6, 20, Math.abs(u)) * smooth(112, 90, Math.abs(u)), foot = u => ZF - .0016 * u * u;
/* Beschaffenheit an einer Stelle: g Schwierigkeit (über 1 nicht kletterbar), k Art, s Abschnitt, a Neigung in Grad */
const O = { g: 0, k: 0, s: -1, a: 0, ice: 0, snow: 0, red: 0 };
export function zone(u, t, o = O) {
  const n = noise(u / 26, t / 15, 31), wt = t + (noise(u / 34, t / 30, 34) - .5) * 26 + u * .1, st = noise(u / 62 + 3, wt / 7.5, 32), low = smooth(72, 50, t); let a = lerp(73 + n * 10 + (st < .34 ? (st - .34) * 230 : (st - .34) * 22), 59 + (st - .5) * 46, low), g = lerp(1.35, .52, smooth(74, 60, t)), k = 0, s = -1, best = 1e9, ice = 0, snow = 0, red = 0, bw = 0, hard = 0;
  for (const z of Z) { const R = z[4]; if (t < Math.min(z[1], z[3]) - R * 1.5 || t > Math.max(z[1], z[3]) + R * 1.5 || u < Math.min(z[0], z[2]) - R * 1.5 || u > Math.max(z[0], z[2]) + R * 1.5) continue; const q = segD(z, u, t) / R + (z[5] === 1 ? (noise(u / 3.1, t / 3.1, 33) - .5) * .34 * (R > 4 ? 1 : .5) : 0), w = smooth(1.3, .85, q); if (w <= 0) continue; a = lerp(a, z[7], w * (z[8] === -2 ? .8 : 1)); if (z[5] >= 0) { ice = Math.max(ice * (z[5] === 1 ? 1 : 1 - w * .9), z[5] === 1 ? w : 0); snow = Math.max(snow * (1 - w * .5), z[5] === 2 ? w : 0); } red = Math.max(red, z[9] * w); if (z[6] < 1 && w > .5) { g = z[8] === -1 || q < .95 && z[6] > .58 ? z[6] : bw > .5 ? Math.min(g, hard ? 9 : z[6]) : z[6]; if (q < .95 && z[6] > .58) hard = 1; bw = Math.max(bw, w); } else if (z[6] < 1) g = Math.min(g, lerp(1.35, .98, w * 2)); if (z[8] >= 0 && q < best) { best = q; s = z[8]; k = z[5]; } }
  if (bw <= .5 && ice > .5) k = 1; o.g = g; o.k = k; o.s = s; o.a = a; o.ice = ice; o.snow = snow; o.red = red; return o;
}
/* ---------- Raster ---------- */
export const NU = 184, NR = 216, T0 = -9, DU = UM * 2 / (NU - 1); let D = null, M = null, HC = null; export const grid = () => ({ D, HC, at: attr }); let attr;
export function init() {
  if (D) return; D = new Float32Array(NU * (NR + 1)); M = new Float32Array(NU * (NR + 1)); HC = new Float32Array(NU); attr = new Uint8Array(NU * (NR + 1) * 4); const q = {}, FK = new Float32Array(NU);
  for (let i = 0; i < NU; i++) { const u = -UM + i * DU, h = HC[i] = crest(u), dt = (h - T0) / NR; let d = T0 * .5; for (let j = 0; j <= NR; j++) { const t = T0 + j * dt, e = i * (NR + 1) + j; zone(u, t, q); if (t <= 0) d = t * .5; else d += dt / Math.tan(clamp(q.a, 30, 88.5) * Math.PI / 180); M[e] = d; const rough = 1 - Math.max(q.ice, q.snow) * .72, a = 1 - Math.abs(noise(u / 13, t / 17, 35) * 2 - 1), b = 1 - Math.abs(noise(u / 4.6 + 9, t / 6.5, 36) * 2 - 1); const rib = 1 - Math.abs(noise(u / 27 + 5, t / 120 + noise(u / 40, t / 50, 39), 40) * 2 - 1); D[e] = (-(rib - .55) * 15 * smooth(0, 40, t) * smooth(h, h - 45, t) * smooth(112, 92, Math.abs(u))) - ((a - .5) * 3.4 * lerp(.45, 1, rough) + (b - .5) * 1.25 * rough + (noise(u / 1.9, t / 1.7, 37) - .5) * .5 * rough) * smooth(-4, 5, t) * smooth(h + .5, h - 9, t); attr[e * 4] = q.ice * 255; attr[e * 4 + 1] = Math.max(q.snow, smooth(h - 7, h - 2.5, t + (noise(u / 5, t / 5, 38) - .5) * 5)) * 255; attr[e * 4 + 2] = q.red * 255; attr[e * 4 + 3] = clamp(128 + (a - .5) * 120 + (b - .5) * 110, 0, 255); }
    FK[i] = (ZC - foot(u)) / M[i * (NR + 1) + NR]; }
  { const S = FK.map((_, i) => { let a = 0, w = 0; for (let k = -12; k <= 12; k++) { const q = clamp(i + k, 0, NU - 1), g = Math.exp(-k * k / 50); a += FK[q] * g; w += g; } return a / w; }); for (let i = 0; i < NU; i++) { const E = i * (NR + 1), r = (FK[i] - S[i]) * M[E + NR]; for (let j = 0; j <= NR; j++) { const t = T0 + (HC[i] - T0) * j / NR; if (t > 0) M[E + j] = M[E + j] * S[i] + r * (t / HC[i]) ** 2; } } }
  // quer glätten, damit Spalten benachbarter Neigung keine Stufen bilden
  const B = M.slice(); for (let i = 1; i < NU - 1; i++) for (let j = 0; j <= NR; j++) { const e = i * (NR + 1) + j; B[e] = (M[e - NR - 1] + 2 * M[e] + M[e + NR + 1]) / 4; } M = B; for (let e = 0; e < D.length; e++) D[e] += M[e];
}
const col = (A, i, t) => { const v = clamp((t - T0) / (HC[i] - T0) * NR, 0, NR - 1e-3), j = v | 0, e = i * (NR + 1) + j; return A[e] + (A[e + 1] - A[e]) * (v - j); }, get = (A, u, t) => { const v = clamp((u + UM) / DU, 0, NU - 1.001), i = v | 0; return lerp(col(A, i, t), col(A, i + 1, t), v - i); };
export const depth = (u, t) => get(D, u, t), top = u => { const v = clamp((u + UM) / DU, 0, NU - 1.001), i = v | 0; return lerp(HC[i], HC[i + 1], v - i); };
/* Ort auf der Wand in Weltkoordinaten, off: Abstand von der Wand */
export const pos = (u, t, off = 0, o = {}) => { o.x = EX + u; o.y = YF + t; o.z = foot(u) + depth(u, t) - off; return o; };
export const normal = (u, t, o = {}, e = .6) => { const a = depth(u + e, t) + foot(u + e) - depth(u - e, t) - foot(u - e), b = depth(u, t + e) - depth(u, t - e), x = a / (2 * e), y = b / (2 * e), l = Math.hypot(x, y, 1); o.x = x / l; o.y = y / l; o.z = -1 / l; return o; };
/* ---------- Gelände ---------- */
const inv = (u, d) => { let a = 0, b = top(u); for (let k = 0; k < 11; k++) { const m = (a + b) / 2; get(M, u, m) < d ? a = m : b = m; } return (a + b) / 2; };
export function mount(x, z, h) { // der Berg im Höhenfeld: hinter der Wand etwas zurückgesetzt
  const u = x - EX, a = Math.abs(u), s = Math.max(0, a - UM); if (s > 260 || z < ZF - 130 || z > ZC + 250) return h; if (!D) init(); const q = clamp(u, -UM, UM), f = foot(q), c = top(q); let E;
  if (z < f + 3) E = YF - Math.max(0, f - z) * .44; else if (z < ZC) E = YF + inv(q, z - f - 3); else E = YF + c - (z - ZC) * .9; E -= s * 1.05 * smooth(f - 30, f + 40, z) + s * .2; if (s > 0 || z > ZC) E += ((1 - Math.abs(noise(x / 34, z / 34, 44) * 2 - 1)) * 22 - 13 + (noise(x / 9, z / 9, 45) - .5) * 6) * smooth(f, f + 40, z) * Math.max(smooth(0, 24, s), smooth(ZC + 6, ZC + 30, z));
  const m = smooth(64, 20, f - z) * smooth(70, 8, s) * (z > f + 30 ? a < UM ? 1 : smooth(80, 30, z - f) : 1); return lerp(Math.max(h, E), E, z > ZC ? 0 : m);
}
/* ---------- Route ---------- */
export const ROUTE = []; { let L = 0, p = null; for (const [, P] of SEC) for (const [u, t] of P) { if (p && Math.hypot(u - p[0], t - p[1]) < .8) continue; if (p) L += Math.hypot(u - p[0], t - p[1]); p = [u, t, L]; ROUTE.push(p); } } export const RL = ROUTE[ROUTE.length - 1][2];
export const along = l => { let i = 0; while (i < ROUTE.length - 2 && ROUTE[i + 1][2] < l) i++; const a = ROUTE[i], b = ROUTE[i + 1], k = clamp((l - a[2]) / (b[2] - a[2]), 0, 1); return [lerp(a[0], b[0], k), lerp(a[1], b[1], k)]; };
export const nearest = (u, t) => { let bd = 1e9, bl = 0; for (let i = 0; i < ROUTE.length - 1; i++) { const a = ROUTE[i], b = ROUTE[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], k = clamp(((u - a[0]) * dx + (t - a[1]) * dy) / (dx * dx + dy * dy), 0, 1), d = Math.hypot(u - a[0] - dx * k, t - a[1] - dy * k); if (d < bd) { bd = d; bl = lerp(a[2], b[2], k); } } return { d: bd, l: bl }; };
export const standL = STAND.map(([u, t]) => nearest(u, t).l); standL[0] = 0;
