// Gelände, Strassennetz und Bodenabfrage
import { TRACKS, LOAD } from './data/tracks.js';
import { PIERLIST, PIERROADS } from './data/piers.js';
import { ICEAT } from './data/ice.js';
import { SOCAT } from './data/soccer.js';
import { TENAT } from './data/tennis.js';
import { RHEIN } from './data/rhein.js';
import { RHFAT, RHPIER } from './data/rheinfall.js';
import { AIRPORTS } from './data/airports.js';
import { STATIONS, LINES } from './data/rails.js';
import { DORF, DTOWN, DROADS, LAND, DREL, BOGEN, PLATZ } from './data/dorf.js';
import { clamp, lerp, smooth, noise, hash } from './util.js';
import { mount, EX, ZF } from './eigergeo.js';
import * as SJ from './schanzegeo.js'; import * as BG from './bobgeo.js'; import * as VZ from './verzgeo.js'; import * as CC from './cavegeo.js';
import { AREAS, initSki, skiLevel, skiDist } from './skiarea.js';
// Auftrag für diesen Start: ohne Eintrag die Schweiz, sonst eine Rennstrecke (gilt genau einmal)
const takeJob = () => { let s = null; try { s = localStorage.getItem('lts.job'); localStorage.removeItem('lts.job'); } catch {} if (!s && window.name.startsWith('{')) s = window.name; window.name = ''; try { s = JSON.parse(s); } catch { s = null; } const U = new URLSearchParams(location.search), u = U.get('track'); if (u) s = { ...s, track: u, ...(U.get('car') ? { car: U.get('car') } : {}) }; return s && (LOAD[s.track] || s.net) ? s : null; };
export const JOB = takeJob(), setJob = j => { const s = j ? JSON.stringify(j) : ''; try { s ? localStorage.setItem('lts.job', s) : localStorage.removeItem('lts.job'); } catch {} window.name = s; };
const D = LOAD[JOB?.track] ? await LOAD[JOB.track]() : await import('./data/world.js'), W = D.WORLD, HEIGHT_B64 = D.HEIGHT_B64, TD = W.track ? null : await import('./data/towns.js');
if (TD) { W.roads = TD.ROADS.slice(); W.roads[LAND[0]] = { ...W.roads[LAND[0]], p: LAND.slice(1) }; // echte Ortspläne: Landstrassen, Kreisel, Ortsstrassen; die Landstrasse Basel–Schaffhausen führt durch Löhningen
  const B = W.border, a = B.findIndex(q => q[0] === 656 && q[1] === -3039), b = B.findIndex(q => q[0] === 718 && q[1] === -3510); if (a >= 0 && b > a) B.splice(a + 1, b - a - 1, [603, -3000], [480, -2905], [330, -2880], [215, -2905], [110, -2890], [50, -2960], [40, -3180], [75, -3340], [150, -3450], [270, -3570], [430, -3610], [560, -3600], [650, -3550]); }
export { W, TRACKS };
/* ---------- Orte: echte Grundrisse, Flüsse und Uferlinien (S: Abstand zum Ufer, innen positiv; D: Bebauungsdichte) ---------- */
export const TOWN = TD ? [...TD.TOWNS, DTOWN].map((t, id) => { const c = W.cities.find(c => c.n === t.n) || DORF, P = t.w.map(([y, rings]) => { let a = 1e9, b = -1e9, e = 1e9, f = -1e9; for (const [x, z] of rings[0]) { a = Math.min(a, x); b = Math.max(b, x); e = Math.min(e, z); f = Math.max(f, z); } return { y, rings, a, b, e, f }; }); return { ...t, id, c, x: c.x, z: c.z, P, R: (t.nn >> 1) * 3 }; }) : [];
const TG = new Map(); for (const t of TOWN) for (let a = Math.floor((t.x - t.R) / 128); a <= (t.x + t.R) / 128; a++) for (let b = Math.floor((t.z - t.R) / 128); b <= (t.z + t.R) / 128; b++) if (t.c !== DORF || !TG.has(a * 4096 + b) || (q => Math.hypot(a * 128 + 64 - t.x, b * 128 + 64 - t.z) < Math.hypot(a * 128 + 64 - q.x, b * 128 + 64 - q.z))(TG.get(a * 4096 + b))) TG.set(a * 4096 + b, t);
export const townAt = (x, z) => TOWN.length ? TG.get(Math.floor(x / 128) * 4096 + Math.floor(z / 128)) : undefined;
const inP = (p, x, z) => { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; };
const wetT = (t, x, z) => { if (!t.S) return -99; const n = t.sn, u = (x - t.x) / 3 + (n >> 1), v = (z - t.z) / 3 + (n >> 1); if (u < 0 || v < 0 || u >= n - 1 || v >= n - 1) return -99; const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i, S = t.S; return (S[k] * (1 - a) + S[k + 1] * a) * (1 - b) + (S[k + n] * (1 - a) + S[k + n + 1] * a) * b; };
/* ---------- Rhein: Flusslauf als Band; rivS liefert den Abstand zum Ufer (innen positiv) und legt Pegel und Lage in rv ab ---------- */
export const RIV = W.track ? [] : RHEIN.map((r, id) => { const n = r.p.length / 4, A = k => Float32Array.from({ length: n }, (_, i) => r.p[i * 4 + k]), q = { id, n: r.n, N: n, X: A(0), Z: A(1), Y: A(2), W: A(3), S: new Float32Array(n) }; for (let i = 1; i < n; i++) q.S[i] = q.S[i - 1] + Math.hypot(q.X[i] - q.X[i - 1], q.Z[i] - q.Z[i - 1]); return q; });
const RG = new Map(), RM = 46; for (const r of RIV) for (let i = 0; i < r.N - 1; i++) { const m = Math.max(r.W[i], r.W[i + 1]) / 2 + RM, a0 = Math.floor((Math.min(r.X[i], r.X[i + 1]) - m) / 32), a1 = Math.floor((Math.max(r.X[i], r.X[i + 1]) + m) / 32), b0 = Math.floor((Math.min(r.Z[i], r.Z[i + 1]) - m) / 32), b1 = Math.floor((Math.max(r.Z[i], r.Z[i + 1]) + m) / 32); for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) { const k = a * 4096 + b; let l = RG.get(k); if (!l) RG.set(k, l = []); l.push(r, i); } }
export const rv = { y: 0, r: null, i: 0, t: 0 };
// bis hier läuft die Limmat in der Stadt: dort gelten der Umriss und die Ufermauern von Zürich
const cityEnd = r => { if (r.c == null) { if (!townAt(r.X[0], r.Z[0])?.S) return 0; r.c = 0; while (r.c < r.N && wet(r.X[r.c], r.Z[r.c]) > 3) r.c++; r.c -= 3; } return r.c; };
export function rivS(x, z) { const l = RG.size && RG.get(Math.floor(x / 32) * 4096 + Math.floor(z / 32)); let s = -99; if (!l) return s; for (let e = 0; e < l.length; e += 2) { const r = l[e], i = l[e + 1], ax = r.X[i], az = r.Z[i], dx = r.X[i + 1] - ax, dz = r.Z[i + 1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); let q = lerp(r.W[i], r.W[i + 1], t) / 2 - Math.hypot(x - ax - dx * t, z - az - dz * t); if (q <= s) continue; if (r.n === 'Limmat' && i < cityEnd(r)) { const w = wet(x, z); if (w <= 0) continue; q = Math.min(q, w); } if (q > s) { s = q; rv.y = lerp(r.Y[i], r.Y[i + 1], t); rv.r = r; rv.i = i; rv.t = t; } } return s; }
export const rivName = (x, z) => rivS(x, z) > 0 ? { Limmat: 'Limmat', Aare: 'Aare' }[rv.r.n] || 'Rhein' : null;
// Rheinfall: steiles Stück des Laufs (Punktnummern a..b), für Boote gesperrt
export const FALL = RIV.length ? (r => { let a = 0; while (r.Y[a] - r.Y[a + 1] < .25) a++; let b = a; while (r.Y[b] - r.Y[b + 1] > .1) b++; return { r, a, b, x: (r.X[a] + r.X[b]) / 2, z: (r.Z[a] + r.Z[b]) / 2, y0: r.Y[a], y1: r.Y[b] }; })(RIV[0]) : null;
export const rivBand = r => { const L = [], Q = []; for (let i = 0; i < r.N; i++) { const a = Math.max(0, i - 1), b = Math.min(r.N - 1, i + 1), dx = r.X[b] - r.X[a], dz = r.Z[b] - r.Z[a], l = Math.hypot(dx, dz) || 1, w = r.W[i] / 2; L.push([r.X[i] - dz / l * w, r.Z[i] + dx / l * w]); Q.push([r.X[i] + dz / l * w, r.Z[i] - dx / l * w]); } return L.concat(Q.reverse()); }; // Umriss für die Karten
// Pegel im Ort am Rhein: vom nächsten Punkt des Laufs
const rivLevel = (x, z) => { let d = 150 * 150, y = null; const r = RIV[0]; for (let i = 0; i < r.N; i += 3) { const q = (r.X[i] - x) ** 2 + (r.Z[i] - z) ** 2; if (q < d) { d = q; y = r.Y[i]; } } return y; };
const carve = (x, z, h) => { const s = rivS(x, z); if (s < -RM) return h; const y = rv.y, d = -s; if (d <= 0) return Math.min(h, y - .1 + Math.max(.55 * d, -3)); const st = FALL && rv.r === FALL.r ? smooth(70, 20, Math.abs(rv.i - (FALL.a + FALL.b) / 2)) : 0; if (h < y + 1.3 && oldLake(x, z) == null && wet(x, z) < -2) h = Math.max(h, lerp(y - .1 + Math.min(.5 * d, 1.4), h, smooth(9, 34, d))); return Math.min(h, y - .1 + d * (.5 + st * .5) + Math.max(0, d - 5) * (.35 + st)); };
export const wet = (x, z) => { const t = townAt(x, z); return t && t.S ? wetT(t, x, z) : -99; };
// Pegel des nächsten Gewässers im Ort; Flüsse folgen dem Gefälle
export function townLevel(t, x, z) { if (t.rhein ??= t.n === 'Basel' || t.n === 'Schaffhausen') { const y = rivLevel(x, z); if (y != null) return y; } let p = t.P[0]; if (t.P.length > 1) { let bd = 1e9; for (const q of t.P) { const d = Math.max(q.a - x, x - q.b, q.e - z, z - q.f, 0); if (d > bd) continue; let e = d; if (d < 1e-9 || d < 60) { e = 1e9; if (inP(q.rings[0], x, z)) e = 0; else for (const c of q.rings[0]) e = Math.min(e, Math.hypot(c[0] - x, c[1] - z)); } if (e < bd) { bd = e; p = q; } } } if (p.y != null) return p.y;
  const r = t.r, n = r[0], u = clamp((x - t.x) / 24 + (n >> 1), 0, n - 1.01), v = clamp((z - t.z) / 24 + (n >> 1), 0, n - 1.01), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i + 1; return (r[k] * (1 - a) + r[k + 1] * a) * (1 - b) + (r[k + n] * (1 - a) + r[k + n + 1] * a) * b; }
export const built = (x, z) => { const t = townAt(x, z); if (!t) return 0; const n = t.dn, u = clamp((x - t.x + t.R) / 9, 0, n - 1.01), v = clamp((z - t.z + t.R) / 9, 0, n - 1.01), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * n + i, D = t.D; return ((D[k] * (1 - a) + D[k + 1] * a) * (1 - b) + (D[k + n] * (1 - a) + D[k + n + 1] * a) * b) / 255; };
const shore = (x, z, h) => { const t = townAt(x, z); if (!t || !t.S) return h; const s = wetT(t, x, z); if (s < -60) return h; const lv = townLevel(t, x, z), T = t.P.some(p => p.y == null) ? 4.4 : 2.6, d = Math.max(-s - 3, 0); h = Math.min(h, lv + T + d * .8); if (h < lv + 1.2 && s > -30 && oldLake(x, z) == null) h = Math.max(h, lerp(lv + 1.2, h, smooth(5, 30, -s))); return h; };
/* ---------- Flughäfen: u entlang der Piste, v nach rechts zum Terminal ---------- */
export const AIR = W.track ? [] : AIRPORTS.map(a => ({ ...a, cs: Math.cos(a.yaw), sn: Math.sin(a.yaw), R: Math.hypot(a.L, a.B) / 2 }));
for (const a of AIR) W.roads.push({ a: 'Flughafen', b: a.n, k: 1, w: 6.4, p: a.road });
if (!W.track) PIERROADS.forEach((p, i) => W.roads.push({ a: 'Bootssteg', b: String(i), k: 1, w: 5.8, p }));
initSki(W.track); for (const a of AREAS) W.roads.push({ a: 'Skigebiet', b: a.n, k: 1, w: 5.8, p: a.road });
/* ---------- Eisstadion Chur, Fussballstadion Schaffhausen: u entlang des Feldes, v nach rechts (weg von der Strasse) ---------- */
const EROAD = [-728.6,46.95,689.4,-725.1,46.78,687.9,-720.1,46.62,685.8,-715,46.46,684,-711,46.33,682.9,-706.9,46.21,682.2,-700,46.12,681.5,-696.2,46.06,681.3,-691.8,46.03,681,-686.8,46.04,680.8,-681.6,46.1,680.6,-676.1,46.19,680.4,-670.6,46.34,680.2,-665.2,46.53,680.1,-660,46.77,680,-655,47.06,679.9,-650,47.41,679.8,-645,47.8,679.8,-640,48.24,679.8,-635,48.74,679.8,-630,49.28,679.8,-625,49.87,679.9,-620,50.5,680,-614.9,51.17,680.1,-609.8,51.87,680.3,-604.6,52.61,680.5,-599.5,53.36,680.7,-594.4,54.14,681,-589.4,54.92,681.3,-584.6,55.71,681.6,-580,56.5,682,-574.1,57.27,682.5,-568.3,58.03,683.1,-562.8,58.75,683.7,-557.5,59.44,684.5,-552.5,60.08,685.4,-548,60.68,686.5,-543.1,61.23,688.2,-538.8,61.73,690.1,-534.8,62.17,692.3,-531.3,62.57,694.6,-528,62.92,697,-524.3,63.22,700.3,-521,63.5,703.9,-518.3,63.76,707.6,-516,64,711,-513.3,64,717.6,-512,64,722.5]; // Strasse von Interlaken zum Wandfuss
const SROAD = [-26.3,42.01,-212,-20.9,42.01,-213.3,-15.4,41.92,-214.6,-10.2,41.68,-216,-5.4,41.28,-217.4,-0.3,40.71,-219,4.9,40.01,-220.8,10,39.34,-222.8,15.1,38.64,-225,20.1,37.95,-227.5,25.1,37.24,-230.2,29.9,36.54,-233.3,34.6,35.81,-236.7,39.2,35.07,-240.5,43.5,34.34,-244.5,47.6,33.6,-248.7,51.4,32.86,-253.3,54.9,32.12,-258.1,58.2,31.39,-263.1,61.2,30.66,-268,63.8,29.94,-273.2,66.3,29.23,-278.4,68.6,28.54,-283.3,71.4,27.82,-288.5,74.1,27.16,-293,77.2,26.59,-297.7,80.5,26.23,-301.6,84.6,26.02,-305.1,89,25.98,-308,93.6,25.98,-310,97,25.98,-311]; // Zufahrt zur Skisprungschanze
const BROAD = [430.4,22.16,-1192.3,431.08,22.16,-1197.03,432.19,22.16,-1201.78,433.63,22.15,-1206.53,435.32,22.15,-1211.25,437.14,22.14,-1215.91,439.01,22.14,-1220.5,440.82,22.13,-1224.99,442.47,22.12,-1229.36,443.88,22.12,-1233.57,444.94,22.11,-1237.61,445.55,22.11,-1241.46,445.62,22.1,-1245.08,445.04,22.1,-1248.46,443.73,22.1,-1251.58];
const BBROAD = [3451.0,54.1,567.0,3455.03,54.13,570.11,3458.68,54.2,573.39,3462.02,54.3,576.75,3465.11,54.44,580.11,3468.04,54.59,583.39,3470.88,54.75,586.5,3473.69,54.91,589.36,3476.56,55.06,591.89,3479.55,55.2,594.0,3482.74,55.3,595.61,3486.2,55.37,596.64,3490.0,55.4,597.0];
const site = (a, o) => { const s = { ...a, ...o, cs: Math.cos(a.yaw), sn: Math.sin(a.yaw) }; s.R = Math.hypot(s.U, s.V) + 20; if (s.road) W.roads.push({ a: s.title, b: s.n, k: 1, w: 5.8, p: s.road }); return s; };
export const ICE = W.track ? null : site(ICEAT, { n: 'Chur', title: 'Eisstadion', U: 36, V: 22 }), SOC = W.track ? null : site(SOCAT, { n: 'Schaffhausen', title: 'Fussballstadion', U: 47, V: 35 }), TEN = W.track ? null : site(TENAT, { n: 'Basel', title: 'Tennisanlage', U: 31, V: 17 }), RHF = W.track ? null : site(RHFAT, { n: 'Neuhausen', title: 'Rheinfall', U: 16, V: 8, see: true }), CHS = W.track ? null : site({ x: 758, z: -2012, yaw: -2.8942, y: 19.7 }, { n: 'Zürich', title: 'Schachplatz', U: 9, V: 9, f: 6, info: ['Schachplatz Zürich', 'Hineingehen und Schach spielen'], col: '#33211a' }), BKB = W.track ? null : site({ x: -2730, z: 156, yaw: 1.9827, y: 32.33 }, { n: 'Freiburg', title: 'Basketballplatz', U: 16.5, V: 10, f: 6, info: ['Basketballplatz Freiburg', 'Hineingehen und Freiwürfe trainieren'], col: '#e0661c' }), MUN = W.track ? null : site({ x: 1302, z: -3246, yaw: .655, y: 25.5, road: [1350.28,18.87,-3181.6,1348.61,18.87,-3181.97,1346.2,18.98,-3182.49,1343.52,19.26,-3183.16,1341.0,19.57,-3184.0,1338.66,19.89,-3185.0,1336.3,20.25,-3186.15,1334.03,20.63,-3187.48,1332.0,21.01,-3189.0,1330.22,21.4,-3190.74,1328.62,21.8,-3192.69,1327.22,22.2,-3194.79,1326.0,22.6,-3197.0,1325.01,23.02,-3199.43,1324.24,23.44,-3202.06,1323.6,23.84,-3204.66,1323.0,24.19,-3207.0,1322.44,24.46,-3208.94,1321.97,24.69,-3210.62,1321.56,24.89,-3212.25,1321.2,25.1,-3214.0,1320.89,25.32,-3216.12,1320.64,25.5,-3218.44,1320.44,25.5,-3220.54,1320.3,25.5,-3222] }, { n: 'Schaffhausen', title: 'Munot', U: 30, V: 30, f: 20, rd: 1, see: true, info: ['Munot Schaffhausen', 'Zu Fuss hinein und auf die Zinne'], col: '#8a6a3a' }), HAU = W.track ? null : site({ x: PLATZ.x, z: PLATZ.z, yaw: Math.PI / 2 - .05, y: 30.3 }, { n: 'Löhningen', title: 'Haus in Löhningen', U: 9.8, V: 11, hs: 1, still: 1 }), EIG = W.track ? null : site({ x: -512, z: 738, yaw: Math.PI / 2, y: 64, road: EROAD }, { n: 'Grindelwald', title: 'Eigernordwand', U: 15, V: 9, f: 14, info: ['Eigernordwand bei Grindelwald', 'Hingehen und die Wand durchsteigen'], col: '#4a6f93' }), SJP = W.track ? null : site({ x: SJ.HX, z: SJ.HZ - SJ.OUTU - 14, yaw: Math.PI / 2, y: SJ.HY + SJ.endH, road: SROAD }, { n: 'Engelberg', title: 'Skisprungschanze', U: 15, V: 9, f: 12, info: ['Skisprungschanze Engelberg', 'Hinfahren und von der Schanze springen'], col: '#2b6cb0' }), BOG = W.track ? null : site({ x: 410, z: -1250, yaw: 300 * Math.PI / 180, y: 22.1, road: BROAD }, { n: 'Luzern', title: 'Bogenschiessplatz', U: 43, V: 14, f: 8, info: ['Bogenschiessplatz Luzern', 'Hinfahren und auf die Scheiben schiessen'], col: '#14532d' }), BOB = W.track ? null : site({ x: 3503, z: 604, yaw: Math.PI / 2, y: 55.4, road: BBROAD }, { n: 'St. Moritz', title: 'Bobbahn', U: 15, V: 8, f: 12, info: ['Bobbahn St. Moritz', 'Hinfahren und mit dem Bob durch den Eiskanal'], col: '#12408f' }), VER = W.track ? null : site({ ...VZ.PLZ, road: VZ.ROAD }, { n: 'Gordola', title: 'Verzasca-Staumauer', V: 17, rd: 1, see: true, info: ['Verzasca-Staumauer', 'Auf die Mauer gehen und Bungy springen'], col: '#0f6f6a' }), SITES = ICE ? [ICE, SOC, TEN, RHF, CHS, BKB, MUN, HAU, EIG, SJP, BOG, BOB, VER, ...CC.CAVES.map(c => site({ ...CC.toW(c, -8, 0), yaw: c.yaw, y: c.y }, { n: c.n, title: 'Kristallhöhle ' + c.n, U: 8, V: 8, rd: 1, cv: c, see: true, info: ['Kristallhöhle ' + c.n, 'Helm nehmen und hineingehen'], col: '#5b3aa8' }))] : [];
if (VER) W.lakes.push([VZ.YW, VZ.LAKE]);
export const sitePos = (s, u, v) => ({ x: s.x + s.sn * u - s.cs * v, z: s.z + s.cs * u + s.sn * v }), siteUV = (s, x, z) => { const dx = x - s.x, dz = z - s.z; return [dx * s.sn + dz * s.cs, -dx * s.cs + dz * s.sn]; };
export const icePos = (u, v) => sitePos(ICE, u, v), iceUV = (x, z) => siteUV(ICE, x, z);
// Rebberg zwischen Munot und Rhein: hier stehen keine Bäume, die Aussicht bleibt frei
export const rebAt = (x, z) => !!MUN && z < -3438 && z > -3562 && x < 806 && x > (z < -3506 ? 668 : 752); // Löhninger Rebberg am Randenhang
export const vineAt = (x, z) => { if (!MUN) return false; if (rebAt(x, z)) return true; const u = x - MUN.x, v = z - MUN.z, d = Math.hypot(u, v), a = Math.atan2(u, v); return d > 30 && d < 128 && a > .08 && a < .92; };
export function siteAt(x, z, m = 0) { for (const s of SITES) { if (Math.abs(x - s.x) > s.R + m || Math.abs(z - s.z) > s.R + m) continue; const [u, v] = siteUV(s, x, z); if (s.rd) { if (u * u + v * v < (s.U + m) ** 2) return s; continue; } if (Math.abs(u) < s.U + m && v < s.V + m && v > -s.V - 4.5 - m) return s; } return null; } // Stadion und Vorplatz
export const airPos = (a, u, v) => ({ x: a.x + a.sn * u - a.cs * v, z: a.z + a.cs * u + a.sn * v });
export function airAt(x, z, m = 0) { for (const a of AIR) { const dx = x - a.x, dz = z - a.z; if (Math.abs(dx) > a.R + m || Math.abs(dz) > a.R + m) continue; if (Math.abs(dx * a.sn + dz * a.cs) < a.L / 2 + m && Math.abs(-dx * a.cs + dz * a.sn) < a.B / 2 + m) return a; } return null; }
export function pavedAt(x, z) { const a = airAt(x, z); if (!a) return null; const dx = x - a.x, dz = z - a.z, u = dx * a.sn + dz * a.cs, v = -dx * a.cs + dz * a.sn; if (a.pad) return u * u + v * v < 156 ? a : null; const U = Math.abs(u); return U < 300 && (Math.abs(v + 62) < 16 || Math.abs(v + 16) < 6.5) || v > -47 && v < -21 && (U < 7 || Math.abs(U - 285) < 7) || u > -170 && u < 260 && v > -12 && v < 66 || Math.abs(u - 150) < 7 && v > 59 && v < 84 ? a : null; }
// Bootsstege: u vom Ufer zum See, v quer dazu
export const PIERS = W.track ? [] : [...PIERLIST, RHPIER].map(([x, z, yaw, y, li]) => ({ x, z, yaw, y, li, L: 18, D: .62, sn: Math.sin(yaw), cs: Math.cos(yaw) }));
export const pierPos = (p, u, v) => ({ x: p.x + p.sn * u - p.cs * v, z: p.z + p.cs * u + p.sn * v });
export function pierAt(x, z, m = 0) { for (const p of PIERS) { const dx = x - p.x, dz = z - p.z; if (Math.abs(dx) > 19 + m || Math.abs(dz) > 19 + m) continue; const u = dx * p.sn + dz * p.cs; if (u > -5.6 - m && u < p.L + m && Math.abs(-dx * p.cs + dz * p.sn) < 1.2 + m) return p; } return null; }
/* ---------- Bahn: Bahnhöfe (u entlang der Gleise, v nach rechts) und Linien (F: 0 Boden, 1 Brücke, 2 Tunnel) ---------- */
export const PLAT = 35, THROAT = 50, SHALF = PLAT + THROAT; // halbe Perronlänge, Weichenzone, halbe Bahnhofslänge
export const STN = W.track ? [] : STATIONS.map((s, id) => ({ ...s, id, sn: Math.sin(s.yaw), cs: Math.cos(s.yaw), out: { 1: [], '-1': [] } }));
export const stnPos = (s, u, v) => ({ x: s.x + s.sn * u - s.cs * v, z: s.z + s.cs * u + s.sn * v });
const stnUV = (s, x, z) => { const dx = x - s.x, dz = z - s.z; return [dx * s.sn + dz * s.cs, (-dx * s.cs + dz * s.sn) * s.side]; }; // v hier positiv zur Gebäudeseite
export const RAILS = W.track ? [] : LINES.map((l, id) => { const n = l.p.length / 4, A = () => new Float32Array(n), r = { id, rail: 1, a: l.a, b: l.b, ea: l.ea, eb: l.eb, sa: STN.find(s => s.n === l.a), sb: STN.find(s => s.n === l.b), n, X: A(), Y: A(), Z: A(), S: A(), B: A(), F: new Uint8Array(n), cross: l.X.map(q => q[0] === LAND[0] && q[1] > BOGEN[0] ? [q[0], q[1] + BOGEN[1], q[2], q[3]] : q), tun: [], hw: 4.4 }; for (let i = 0; i < n; i++) { r.X[i] = l.p[i * 4]; r.Y[i] = l.p[i * 4 + 1]; r.Z[i] = l.p[i * 4 + 2]; r.F[i] = l.p[i * 4 + 3]; if (r.F[i] === 0) { const s = rivS(r.X[i], r.Z[i]); if (s > -99 && s > Math.min(-2.5, (rv.y - r.Y[i]) * 1.1)) r.F[i] = 1; } r.B[i] = r.F[i] === 1 ? 1 : 0; r.S[i] = i ? r.S[i - 1] + Math.hypot(r.X[i] - r.X[i - 1], r.Z[i] - r.Z[i - 1]) : 0; } r.len = r.S[n - 1]; for (let i = 0; i < n;) { let j = i; while (j < n && r.F[j] === 2) j++; if (j > i) r.tun.push([r.S[i], r.S[j - 1]]); i = j + 1; } r.sa.out[r.ea].push(r); r.sb.out[r.eb].push(r); return r; });
export const inTunnel = (r, s, m = 0) => r.tun.some(t => s > t[0] + m && s < t[1] - m);
/* Löhningen: eigenes, feineres Gelände (Gewicht w blendet am Ortsrand aus) */
const dorfH = (x, z, h) => { const u = (x - DREL.x) / DREL.st, v = (z - DREL.z) / DREL.st; if (u < 0 || v < 0 || u >= DREL.nx - 1 || v >= DREL.nz - 1 || !DREL.H) return h; const i = u | 0, j = v | 0, a = u - i, b = v - j, n = DREL.nx, k = j * n + i, M = A => (A[k] * (1 - a) + A[k + 1] * a) * (1 - b) + (A[k + n] * (1 - a) + A[k + n + 1] * a) * b, w = M(DREL.W) / 255; return w > 0 ? lerp(h, M(DREL.H) / 100, w) : h; };
const level = (x, z, h) => { h = dorfH(x, z, h); for (const s of SITES) if (!s.cv && Math.abs(x - s.x) < s.R + 20 && Math.abs(z - s.z) < s.R + 20) { const [u, v] = siteUV(s, x, z); if (s.hs) { /* Haus am Hang: Vorplatz oben, Gartensitzplatz unten */ const d = Math.hypot(Math.max(Math.abs(u) - 8.6, 0), Math.max(-v - 10.1, v - 12, 0)); h = lerp(s.y - .12 - 2.6 * clamp((v + 1.5) / 7.5, 0, 1), h, smooth(.5, 6.5, d)); continue; } const m = s.f ? 1 : 3, F = s.f || 18, d = s.rd ? Math.max(Math.hypot(u, v) - s.U - 1, 0) : Math.hypot(Math.max(Math.abs(u) - s.U - m, 0), v > 0 ? Math.max(v - s.V - m, 0) : Math.max(-v - s.V - (s.f ? 4.6 : 9), 0)); if (d < F) h = lerp(s.y - .3, h, smooth(s.f ? .3 : 1, F, d)); } for (const a of STN) { const dx = x - a.x, dz = z - a.z; if (Math.abs(dx) > 130 || Math.abs(dz) > 130) continue; const [u, v] = stnUV(a, x, z), d = Math.hypot(Math.max(Math.abs(u) - SHALF - 2, 0), v > 0 ? Math.max(v - 25, 0) : Math.max(-v - 14.5, 0)); if (d < 26) h = lerp(a.y - .5, h, smooth(3, 26, d)); } for (const a of AIR) { const m = a.pad ? 34 : 105, dx = x - a.x, dz = z - a.z; if (Math.abs(dx) > a.R + m || Math.abs(dz) > a.R + m) continue; const e = Math.max(Math.abs(dx * a.sn + dz * a.cs) - a.L / 2, 0), f = Math.max(Math.abs(-dx * a.cs + dz * a.sn) - a.B / 2, 0), d = Math.hypot(e, f); if (d < m) return lerp(a.y - .3, h, smooth(a.pad ? 2 : 22, m, d)); } return h; };
const { nx: NX, nz: NZ, c: C, x0: X0, z0: Z0 } = W;
export const SIZE = { x0: X0, z0: Z0, x1: X0 + NX * C, z1: Z0 + NZ * C };
let H, MASK;
const inflate = async b => new Uint8Array(await new Response(new Blob([Uint8Array.from(atob(b), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer());
export async function loadWorld() {
  const raw = await inflate(HEIGHT_B64); if (D.MASK_B64) MASK = await inflate(D.MASK_B64);
  const n = NX * NZ; H = new Float32Array(n);
  for (let j = 0; j < NZ; j++) { let a = 0; for (let i = 0; i < NX; i++) { const k = j * NX + i; a = (a + raw[k] + (raw[k + n] << 8)) & 65535; H[k] = a / 128 - 20; } }
  for (const t of TOWN) { t.D = await inflate(t.d); t.B = await inflate(t.b); if (t.s) { const q = new Int8Array((await inflate(t.s)).buffer); t.S = Float32Array.from(q, v => Math.sign(v) * v * v / 256); } }
  if (TD) { DREL.H = new Int16Array((await inflate(DREL.h)).buffer); DREL.W = await inflate(DREL.w); }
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
export const ORTE = TD ? [...W.cities, DORF] : W.cities; // Löhningen ist ein Dorf an der Landstrasse, kein Knoten im Strassennetz
export { DORF };
export function cityAt(x, z) { let best = null, bd = 1e9; for (const c of ORTE) { const d = Math.hypot(x - c.x, z - c.z); if (d < bd) { bd = d; best = c; } } return { c: best, d: bd }; }
const MH = W.peaks.Matterhorn;
function matterhorn(x, z) { // markante Pyramide mit vier Graten und schiefem Gipfel
  let u = x - MH[0], v = z - MH[1]; const d = Math.hypot(u, v); if (d > 270) return -1; const t = 1 - d / 270; u += t * t * 20 + (noise(x / 55, z / 55, 78) - .5) * 44 * (1 - t); v += (noise(x / 55, z / 55, 79) - .5) * 44 * (1 - t); const c = .82, s = .57, a = Math.abs(u * c - v * s), b = Math.abs(u * s + v * c), q = (Math.max(a, b) * .42 + (a + b) * .62) / 235;
  return 100 + 262 * Math.pow(Math.max(0, 1 - q), 1.28) + (.5 - Math.abs(noise(x / 24, z / 24, 77) - .5) * 2) * 22 * (1 - t * .75);
}
function natural(x, z) { if (TR) return relief(x, z); const h = carve(x, z, shore(x, z, AIR.length || STN.length ? level(x, z, relief(x, z)) : relief(x, z))); return AREAS.length ? skiLevel(x, z, h) : h; }
function relief(x, z) {
  let h = dem(x, z); if (TR) return h; const mh = Math.abs(x - MH[0]) < 270 && Math.abs(z - MH[1]) < 270 ? matterhorn(x, z) : -1;
  if (mh > h) { const zc = W.cities[5], k = smooth(zc.r * .72, zc.r * 1.02, Math.hypot(x - zc.x, z - zc.z)); return h + (mh - h) * k; }
  if (h > 24) {
    let k = smooth(24, 95, h); if (k > .01) { for (const c of W.cities) { if (c.h < 20) continue; const dx = x - c.x, dz = z - c.z, r = c.r * 1.25, q = dx * dx + dz * dz; if (q < r * r) k *= smooth(c.r * .8, r, Math.sqrt(q)); }
      if (k > .01) { const a = 1 - Math.abs(noise(x / 62, z / 62, 3) * 2 - 1), b = 1 - Math.abs(noise(x / 23 + 7, z / 23, 5) * 2 - 1); h += k * ((a * a - .33) * 17 * smooth(60, 190, h) + (a - .5) * 5 + (b * b - .33) * 4.5 + (noise(x / 8, z / 8, 9) - .5) * 1.3 * smooth(70, 150, h)); } }
  }
  if (SJP && SJ.near(x, z)) return SJ.mount(x, z, h); if (BOB && BG.near(x, z)) return BG.mount(x, z, h); if (VER && VZ.near(x, z)) return VZ.mount(x, z, h); { const c = ICE && CC.near(x, z); if (c) return CC.mount(c, x, z, h); }
  return EIG && z > ZF - 130 && z < ZF + 380 && Math.abs(x - EX) < 372 ? mount(x, z, h) : h;
}

/* ---------- Strassen ---------- */
if (TD) W.roads.push(...DROADS);
const REACH = 58;
export const roads = W.roads.map((r, id) => { const n = r.p.length / 3, X = new Float32Array(n), Y = new Float32Array(n), Z = new Float32Array(n), S = new Float32Array(n), B = new Float32Array(n); for (let i = 0; i < n; i++) { X[i] = r.p[i * 3]; Y[i] = r.p[i * 3 + 1]; Z[i] = r.p[i * 3 + 2]; S[i] = i ? S[i - 1] + Math.hypot(X[i] - X[i - 1], Z[i] - Z[i - 1]) : 0; } return { id, a: r.a, b: r.b, k: r.k, hw: r.w / 2, wk: r.wk || (r.k ? 1.6 : 2.4), reach: TD && r.k === 1 && r.a === r.b ? 27 : REACH, n, X, Y, Z, S, B, len: S[n - 1] }; });
// Bahnübergänge: Strasse auf Gleishöhe bringen; Übergänge nebeneinander liegender Linien gehören zusammen
export const XING = []; for (const l of RAILS) for (const [rid, rs, s, y] of l.cross) { const r = roads[rid]; let i = 0; while (i < r.n - 2 && r.S[i + 1] < rs) i++; const t = (rs - r.S[i]) / (r.S[i + 1] - r.S[i] || 1), yr = lerp(r.Y[i], r.Y[i + 1], t), D = y - yr, sn = Math.abs(Math.sin(Math.atan2(r.X[i + 1] - r.X[i], r.Z[i + 1] - r.Z[i]) - (() => { let j = 0; while (j < l.n - 2 && l.S[j + 1] < s) j++; return Math.atan2(l.X[j + 1] - l.X[j], l.Z[j + 1] - l.Z[j]); })())), hw = Math.min(26, 5 / Math.max(.2, sn));
  const F = r.k === 0 && Math.abs(r.Y[Math.min(i + 2, r.n - 1)] - r.Y[Math.max(0, i - 2)]) / (r.S[Math.min(i + 2, r.n - 1)] - r.S[Math.max(0, i - 2)]) > .09 ? clamp((Math.min(rs, r.len - rs) - hw) * .7, 26, 64) : 26; for (let k = 0; k < r.n; k++) { const d = Math.abs(r.S[k] - rs), e = r.k === 2 ? 0 : smooth(0, 9, Math.min(r.S[k], r.len - r.S[k])), w = (1 - smooth(hw + 3, hw + 20 + Math.abs(D) * 9, d)) * e, f = (1 - smooth(hw, hw + F, d)) * e; if (w > 0 || f > 0) r.Y[k] += D * w - (r.Y[k] - yr) * f; }
  const q = XING.find(q => q.r === r && Math.abs(q.s - rs) < q.hw + hw + 6); if (q) { const a = Math.min(q.s - q.hw, rs - hw), b = Math.max(q.s + q.hw, rs + hw); q.s = (a + b) / 2; q.hw = (b - a) / 2; q.on.push([l.id, s]); } else XING.push({ r, s: rs, hw, y, on: [[l.id, s]] }); }
// Brücken über den Rhein: Fahrbahn genügend hoch über dem Wasser
if (RIV.length) for (const r of roads) { const up = []; for (let i = 0; i < r.n; i++) if (rivS(r.X[i], r.Z[i]) > -3) up.push([r.S[i], rv.y + 3.1]); for (const [s, y] of up) for (let i = 0; i < r.n; i++) { const d = Math.abs(r.S[i] - s), e = smooth(0, 9, Math.min(r.S[i], r.len - r.S[i])); if (d < 60) r.Y[i] = Math.max(r.Y[i], lerp(r.Y[i], y - Math.max(0, d - 3) * .075, e)); } }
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
const G = 32, gx = Math.ceil(NX * C / G), gz = Math.ceil(NZ * C / G); let cellStart, cellSeg;
const segR = [], segI = [];
function indexRoads() {
  for (const r of roads) for (let i = 0; i < r.n; i++) { const f = r.Y[i] - natural(r.X[i], r.Z[i]); r.B[i] = r.k || TR ? 0 : smooth(5, 7, f); if (TOWN.length && wet(r.X[i], r.Z[i]) > -.6) { r.B[i] = 1; r.river = true; } else if (RIV.length) { const s = rivS(r.X[i], r.Z[i]); if (s > -99 && s > Math.min(-2.5, (rv.y - r.Y[i]) * 1.1)) { r.B[i] = 1; (r.over ||= []).push(i); } } }
  for (const q of XING) for (let i = 0; i < q.r.n; i++) if (Math.abs(q.r.S[i] - q.s) < q.hw + 14) q.r.B[i] = 0; indexRails();
  const lists = new Map();
  for (const r of roads) for (let i = 0; i < r.n - 1; i++) {
    const id = segR.length; segR.push(r.id); segI.push(i);
    const a = Math.floor((Math.min(r.X[i], r.X[i + 1]) - r.reach - X0) / G), b = Math.floor((Math.max(r.X[i], r.X[i + 1]) + r.reach - X0) / G), c = Math.floor((Math.min(r.Z[i], r.Z[i + 1]) - r.reach - Z0) / G), d = Math.floor((Math.max(r.Z[i], r.Z[i + 1]) + r.reach - Z0) / G);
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
    const ex = x - ax - dx * t, ez = z - az - dz * t, d = Math.sqrt(ex * ex + ez * ez); if (d > r.reach) continue;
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
// Gleise: nächster Punkt je Linie, ohne die Stücke tief im Tunnel
const railCells = new Map(), rK = (x, z) => Math.floor((x - X0) / G) * 4096 + Math.floor((z - Z0) / G), RR = 34; let rN = 0; const rD = new Float32Array(16), rY = new Float32Array(16), rB = new Float32Array(16), rL = new Int32Array(16), rSs = new Float32Array(16);
function indexRails() { for (const r of RAILS) for (let i = 0; i < r.n - 1; i++) { if (inTunnel(r, r.S[i], 6) && inTunnel(r, r.S[i + 1], 6)) continue; const x0 = Math.min(r.X[i], r.X[i + 1]) - RR, x1 = Math.max(r.X[i], r.X[i + 1]) + RR, z0 = Math.min(r.Z[i], r.Z[i + 1]) - RR, z1 = Math.max(r.Z[i], r.Z[i + 1]) + RR; for (let a = Math.floor((x0 - X0) / G); a <= Math.floor((x1 - X0) / G); a++) for (let b = Math.floor((z0 - Z0) / G); b <= Math.floor((z1 - Z0) / G); b++) { const k = a * 4096 + b; let l = railCells.get(k); if (!l) railCells.set(k, l = []); l.push(r, i); } } }
function nearRail(x, z) { rN = 0; const l = railCells.get(rK(x, z)); if (!l) return 0; for (let e = 0; e < l.length; e += 2) { const r = l[e], i = l[e + 1], ax = r.X[i], az = r.Z[i], dx = r.X[i + 1] - ax, dz = r.Z[i + 1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d > RR) continue; const s = r.S[i] + (r.S[i + 1] - r.S[i]) * t; if (r.tun.length && inTunnel(r, s, 4.5)) continue; let j = -1; for (let m = 0; m < rN; m++) if (rL[m] === r.id) j = m; if (j < 0) { if (rN > 15) continue; j = rN++; rL[j] = r.id; rD[j] = 1e9; } if (d < rD[j]) { rD[j] = d; rY[j] = lerp(r.Y[i], r.Y[i + 1], t); rB[j] = lerp(r.B[i], r.B[i + 1], t); rSs[j] = s; } } return rN; }
export function railDist(x, z, bridge = true) { let d = 1e9; if (!STN.length) return d; nearRail(x, z); for (let m = 0; m < rN; m++) if (bridge || rB[m] < .5) { const L = RAILS[rL[m]].tun; d = Math.min(d, rD[m] - (L.length && L.some(t => Math.abs(rSs[m] - t[0]) < 16 || Math.abs(rSs[m] - t[1]) < 16) ? 14 : 4.4)); } for (const a of STN) if (Math.abs(x - a.x) < 120 && Math.abs(z - a.z) < 120) { const [u, v] = stnUV(a, x, z), wide = Math.abs(u) < PLAT + 9; d = Math.min(d, Math.hypot(Math.max(Math.abs(u) - (wide ? PLAT + 9 : SHALF), 0), v > 0 ? Math.max(v - (wide ? 23 : 4.5), 0) : Math.max(-v - 12.5, 0))); } return d; }
export const nearestRail = (x, z) => { nearRail(x, z); let b = -1; for (let m = 0; m < rN; m++) if (b < 0 || rD[m] < rD[b]) b = m; return b < 0 ? null : { r: RAILS[rL[b]], d: rD[b], y: rY[b], s: rSs[b], b: rB[b] }; };
export const clearDist = (x, z) => Math.min(roadDist(x, z), railDist(x, z), skiDist(x, z));
export * from './skiarea.js';
export function stationAt(x, z, m = 0) { for (const a of STN) if (Math.abs(x - a.x) < 130 && Math.abs(z - a.z) < 130) { const [u, v] = stnUV(a, x, z); if (Math.abs(u) < SHALF + m && v < 25 + m && v > -14 - m) return a; } return null; }
// Perrons: seitlich am Gebäude und zwischen zweitem und drittem Gleis
export const PDY = .36; export function platAt(x, z) { for (const a of STN) if (Math.abs(x - a.x) < 60 && Math.abs(z - a.z) < 60) { const [u, v] = stnUV(a, x, z); if (Math.abs(u) < PLAT && (v > 3.75 && v < 8.4 || v < -3.75 && v > -8.35)) return a; } return null; }
export function roadDist(x, z, skip = -1, kindMax = 9) { near(x, z); let d = 1e9; for (let m = 0; m < nN; m++) if (nR[m] !== skip && roads[nR[m]].k <= kindMax) d = Math.min(d, nD[m] - roads[nR[m]].hw); return d; }
export function nearestRoad(x, z, main) { near(x, z); let b = -1; for (let m = 0; m < nN; m++) if ((!main || roads[nR[m]].k === 0) && (b < 0 || nD[m] < nD[b])) b = m; if (b < 0) return null; const r = roads[nR[b]], i = nI[b]; return { r, i, t: nT[b], d: nD[b], y: nY[b], s: lerp(r.S[i], r.S[i + 1], nT[b]), b: nB[b] }; }
// Flussbett unter dem Wasserspiegel; das gezeichnete Gelände (terrainH) wird an der Uferlinie abgeschnitten statt abgesenkt
const bed = (x, z, h) => { const t = townAt(x, z); if (!t || !t.S) return h; const s = wetT(t, x, z); return s > 0 ? Math.min(h, townLevel(t, x, z) - .7 - 2.6 * smooth(0, 4, s)) : h; };
export const height = (x, z, cell = 4) => TOWN.length ? bed(x, z, terrainH(x, z, cell)) : terrainH(x, z, cell);
export function terrainH(x, z, cell = 4) {
  let h = natural(x, z); const nr = STN.length ? nearRail(x, z) : 0; if (!near(x, z) && !nr) return h;
  const mg = cell * 1.45 + .6 + FLAT; let hi = 1e9, lo = -1e9, w = 0, sy = 0, sb = 0;
  for (let m = 0; m < nN; m++) {
    const e = nD[m] - roads[nR[m]].hw - mg, y = nY[m] - .3 - (cell > 4 ? cell * .06 : 0), b = nB[m];
    if (e <= 0) { const q = e * e + .01; w += q; sy += q * y; sb += q * b; }
    else { hi = Math.min(hi, y + e * 1.15); if (b < .99) lo = Math.max(lo, y - e * .62 - b * 40); }
  }
  for (let m = 0; m < nr; m++) { const e = rD[m] - 4.4 - cell * 1.45 - .4, y = rY[m] - .5 - (cell > 4 ? cell * .06 : 0), b = rB[m]; if (e <= 0) { const q = (e * e + .01) * .6; w += q; sy += q * y; sb += q * b; } else { hi = Math.min(hi, y + e * 1.25); if (b < .99) lo = Math.max(lo, y - e * .7 - b * 40); } }
  let c = h; if (c > hi) c = hi; if (c < lo) c = lo;
  if (w > 0) { sy /= w; sb /= w; c = lerp(sy, Math.min(h, sy), sb); } else if (RIV.length) { const s = rivS(x, z); if (s > -14) c = Math.min(c, rv.y - .1 + (s > 0 ? Math.max(-.55 * s, -3) : -s * 1.5)); }
  return c;
}
/* Fahrbahn- oder Geländehöhe für Fahrzeuge */
const gi = { y: 0, t: 0, d: 0, bridge: 0 };
export const UG = { on: false, f: null }; // im Parkhaus gilt der Boden unter der Erde
export function ground(x, z, out = gi) {
  if (UG.on) { out.y = UG.f(x, z); out.t = 1; out.d = 5; out.bridge = 0; return out; }
  if (PIERS.length) { const p = pierAt(x, z); if (p) { out.y = Math.max(p.y + p.D, height(x, z, 4)); out.t = 1; out.d = 5; out.bridge = 0; return out; } }
  if (AIR.length) { const a = pavedAt(x, z); if (a) { out.y = a.y; out.t = 1; out.d = 5; out.bridge = 0; return out; } }
  { const c = ICE && CC.near(x, z), h = c && CC.court(c, x, z, 0) !== null ? CC.court(c, x, z, height(x, z)) : null; if (h !== null) { out.y = h; out.t = 1; out.d = 5; out.bridge = 0; return out; } }
  const st = SITES.length && siteAt(x, z); if (st && !st.hs && !st.cv) { out.y = st.y; out.t = 1; out.d = 5; out.bridge = 0; return out; }
  if (SJP && SJ.near(x, z)) { const y = SJ.top(x, z); if (y != null) { out.y = y; out.t = 0; out.d = 5; out.bridge = 0; return out; } }
  if (BOB && BG.near(x, z)) { const y = BG.top(x, z); if (y != null) { out.y = y; out.t = 0; out.d = 5; out.bridge = 0; return out; } }
  if (VER && VZ.near(x, z)) { const y = VZ.top(x, z); if (y != null) { out.y = y; out.t = 1; out.d = 5; out.bridge = 0; return out; } }
  if (STN.length) { const p = platAt(x, z); if (p) { out.y = p.y + PDY; out.t = 1; out.d = 5; out.bridge = 0; return out; } }
  near(x, z); let w = 0, sy = 0, sb = 0, e0 = 1e9;
  for (let m = 0; m < nN; m++) { const e = nD[m] - roads[nR[m]].hw - 1.0 - KERB - (nB[m] > .45 && roads[nR[m]].river ? roads[nR[m]].wk : 0); if (e < e0) e0 = e; if (e < 0) { const q = e * e + .001; w += q; sy += q * nY[m]; sb += q * nB[m]; } }
  out.d = e0 + 1 + KERB; out.bridge = w ? sb / w : 0;
  if (e0 < -.8) { out.y = sy / w; out.t = 1; return out; }
  const rs = w ? sy / w : 0, h = height(x, z, 4); out.t = 0;
  if (e0 < 1.4 && nN) { let y = rs; if (!w) { let b = 0; for (let m = 1; m < nN; m++) if (nD[m] - roads[nR[m]].hw < nD[b] - roads[nR[b]].hw) b = m; y = nY[b]; } out.y = lerp(y, h, smooth(-.8, 1.4, e0)); } else out.y = h;
  if (STN.length && nearRail(x, z)) for (let m = 0; m < rN; m++) if (rB[m] < .02 && rD[m] < 4.6 && !stationAt(x, z, 2)) out.y = Math.max(out.y, lerp(rY[m] - .16, h, smooth(3.6, 4.6, rD[m]))); return out;
}
export function roadPos(r, s, off, out) { // Position auf Strasse; off>0 = rechts in Richtung steigender s
  s = clamp(s, 0, r.len); let i = clamp(Math.floor(s / r.len * (r.n - 1)), 0, r.n - 2); while (i > 0 && r.S[i] > s) i--; while (i < r.n - 2 && r.S[i + 1] < s) i++;
  const t = (s - r.S[i]) / (r.S[i + 1] - r.S[i] || 1), dx = r.X[i + 1] - r.X[i], dz = r.Z[i + 1] - r.Z[i], l = Math.hypot(dx, dz) || 1;
  out.x = lerp(r.X[i], r.X[i + 1], t) - dz / l * off; out.z = lerp(r.Z[i], r.Z[i + 1], t) + dx / l * off; out.y = lerp(r.Y[i], r.Y[i + 1], t); out.yaw = Math.atan2(dx, dz); out.i = i; out.b = r.B[i]; return out;
}

export const CASTLE = { x: 886, z: -2929, y: 17.1 }, atCastle = (x, z, m = 0) => FALL && Math.abs(x - CASTLE.x) < 15 + m && Math.abs(z - CASTLE.z) < 12 + m; // Schloss Laufen
// Sperrzone für Boote an der Fallkante
export const atFall = (x, z) => FALL && rivS(x, z) > -3 && rv.r === FALL.r && rv.i >= FALL.a - 3 && rv.i <= FALL.b;
/* ---------- Seen ---------- */
const lakeBB = [];
function indexLakes() { for (const [y, p] of W.lakes) { let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, z] of p) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); } lakeBB.push([a, b, c, d, y, p]); } }
export function lakeAt(x, z, m = 0) { if (TOWN.length) { const t = townAt(x, z); if (t && t.S && wetT(t, x, z) > 0) return townLevel(t, x, z); } if (rivS(x, z) > -m) return rv.y; return oldLake(x, z, m); }
function oldLake(x, z, m = 0) {
  for (const [a, b, c, d, y, p] of lakeBB) if (x > a - m && x < b + m && z > c - m && z < d + m) { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > z) !== (p[j][1] > z) && x < (p[j][0] - p[i][0]) * (z - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; if (r) return y; }
  return null;
}
export const lakeNear = (x, z, m) => { const t = townAt(x, z); if (t && t.S && wetT(t, x, z) > -m) return townLevel(t, x, z); if (rivS(x, z) > -m) return rv.y; for (const [a, b, c, d, y] of lakeBB) if (y !== VZ.YW && x > a - m && x < b + m && z > c - m && z < d + m) return y; return -99; };

/* ---------- Bewuchs ---------- */
export function forest(x, z, h) { if (EIG && z > 712 && z < 1010 && Math.abs(x - EX) < 190 - Math.max(0, 760 - z)) return 0;
  if (TR) { let u = clamp((x - X0) / C, 0, NX - 1.01), v = clamp((z - Z0) / C, 0, NZ - 1.01); const i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * NX + i, M = q => MASK[q] >> 4; const m = ((M(k) * (1 - a) + M(k + 1) * a) * (1 - b) + (M(k + NX) * (1 - a) + M(k + NX + 1) * a) * b) / 15; const f = smooth(.3, .62, m + (noise(x / 19, z / 19, 23) - .5) * .5); return f > .01 ? f * smooth(1, 6, fence(x, z)) : 0; }
  if (VER && VZ.near(x, z) && VZ.bare(x, z)) return 0; { const c = ICE && CC.near(x, z); if (c && CC.bare(c, x, z)) return 0; }
  if (h > 150 || airAt(x, z, 24) || siteAt(x, z, 12)) return 0;
  let f = noise(x / 210, z / 210, 21) * .62 + noise(x / 70, z / 70, 22) * .3 + noise(x / 22, z / 22, 23) * .08;
  f += smooth(26, 75, h) * .13 - smooth(112, 148, h) * .5;
  return smooth(.53, .60, f);
}
export const farm = (x, z) => MASK[clamp(Math.round((z - Z0) / C), 0, NZ - 1) * NX + clamp(Math.round((x - X0) / C), 0, NX - 1)] % 16 / 15;
export const natH = (x, z) => TOWN.length ? bed(x, z, natural(x, z)) : natural(x, z), seed = hash;
export const rawH = (i, j) => H[j * NX + i];
