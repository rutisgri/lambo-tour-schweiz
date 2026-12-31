// Bahnbetrieb: Gleislage, Fahrweg über Weichen, Zugfahrt mit Sicherung, Übergänge
import { STN, RAILS, XING, SHALF, PLAT, stnPos, inTunnel, stationAt } from './world.js';
import { clamp, lerp } from './util.js';
export const GV = 2.1, V3 = 10, SLEN = SHALF * 2, CX = 46, LOOK = 720; // halber Gleisabstand, Abstand drittes Gleis, Weichenlänge, Vorausschau
const ease = t => { t = clamp(t, 0, 1); return t * t * t * (t * (6 * t - 15) + 10); }, B = 2.4; // Bremsverzögerung der Zugsicherung
/* ---------- Gleislage ---------- */
export function linkPos(r, s, v, o) { // glatte Kurve durch die Stützpunkte; v nach rechts
  s = clamp(s, 0, r.len); let i = clamp(Math.floor(s / r.len * (r.n - 1)), 0, r.n - 2); while (i > 0 && r.S[i] > s) i--; while (i < r.n - 2 && r.S[i + 1] < s) i++;
  const h = r.S[i + 1] - r.S[i], t = (s - r.S[i]) / h, a = Math.max(0, i - 1), b = Math.min(r.n - 1, i + 2), t2 = t * t, t3 = t2 * t, A = 2 * t3 - 3 * t2 + 1, C = t3 - 2 * t2 + t, D = -2 * t3 + 3 * t2, E = t3 - t2, dA = (6 * t2 - 6 * t) / h, dC = (3 * t2 - 4 * t + 1) / h, dE = (3 * t2 - 2 * t) / h, k0 = h / (r.S[i + 1] - r.S[a]), k1 = h / (r.S[b] - r.S[i]);
  const X = r.X, Y = r.Y, Z = r.Z, mx = (X[i + 1] - X[a]) * k0, mz = (Z[i + 1] - Z[a]) * k0, my = (Y[i + 1] - Y[a]) * k0, nx = (X[b] - X[i]) * k1, nz = (Z[b] - Z[i]) * k1, ny = (Y[b] - Y[i]) * k1; let dx = dA * (X[i] - X[i + 1]) + dC * mx + dE * nx, dz = dA * (Z[i] - Z[i + 1]) + dC * mz + dE * nz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
  o.x = A * X[i] + C * mx + D * X[i + 1] + E * nx - dz * v; o.z = A * Z[i] + C * mz + D * Z[i + 1] + E * nz + dx * v; o.y = A * Y[i] + C * my + D * Y[i + 1] + E * ny; o.yaw = Math.atan2(dx, dz); o.i = i; o.f = r.F[t < .5 ? i : i + 1]; return o; }
export function trackV(st, T, s) { if (T < 2) return T ? GV : -GV; const a = -st.side * V3, b = -st.side * GV; let v = a; if (st.out[-1].length) v = lerp(b, a, ease((s - 2) / 47)); if (s > SHALF && st.out[1].length) v = lerp(b, a, ease((SLEN - 2 - s) / 47)); return v; }
export const lat = (p, s) => p.k ? trackV(STN[p.i], p.T, s) : s < CX + 2 ? lerp(p.v0, p.vm, ease((s - 2) / CX)) : s > p.len - CX - 2 ? lerp(p.v1, p.vm, ease((p.len - 2 - s) / CX)) : p.vm;
export function piecePos(p, s, o) { if (p.k) { const st = STN[p.i], q = stnPos(st, s - SHALF, lat(p, s)); o.x = q.x; o.z = q.z; o.y = st.y; o.yaw = st.yaw; o.f = 0; return o; } return linkPos(RAILS[p.i], s, lat(p, s), o); }
export function pathPos(P, d, o) { let i = P.length - 1; while (i > 0 && P[i].o > d) i--; const p = P[i], q = clamp(d - p.o, 0, p.len); piecePos(p, p.d > 0 ? q : p.len - q, o); if (p.d < 0) o.yaw += Math.PI; o.p = p; o.s = p.d > 0 ? q : p.len - q; return o; }
// Kurvengrenzen je Stützpunkt
for (const r of RAILS) { r.V = new Float32Array(r.n).fill(99); for (let i = 2; i < r.n - 2; i++) { const a = Math.atan2(r.X[i] - r.X[i - 2], r.Z[i] - r.Z[i - 2]), b = Math.atan2(r.X[i + 2] - r.X[i], r.Z[i + 2] - r.Z[i]), k = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) / (r.S[i + 2] - r.S[i]); r.V[i] = Math.min(99, Math.sqrt(4.1 / Math.max(k, 1e-4))); } r.V[0] = r.V[1] = r.V[2]; r.V[r.n - 1] = r.V[r.n - 2] = r.V[r.n - 3]; }
const sgnA = r => r.ea, sgnB = r => -r.eb; // Vorzeichen der Querlage zwischen Bahnhof und Linie
for (const st of STN) for (const e of [1, -1]) { const h = st.yaw + (e < 0 ? Math.PI : 0), o = {}, ang = r => { const a = r.sa === st && r.ea === e; linkPos(r, a ? 200 : r.len - 200, 0, o); const p = stnPos(st, e * SHALF, 0), q = Math.atan2(o.x - p.x, o.z - p.z) - h; return Math.atan2(Math.sin(q), Math.cos(q)); }; st.out[e] = st.out[e].map(r => [ang(r), r]).sort((a, b) => b[0] - a[0]).map(q => q[1]); }
export const farEnd = (st, e, r) => r.sa === st && r.ea === e ? r.sb : r.sa;
export const homeTrack = (st, L) => ({ P: [{ k: 1, i: st.id, d: st.out[1].length ? 1 : -1, T: 2, o: 0, len: SLEN }], h: SHALF + L / 2, q: 0 });
/* ---------- Zug ---------- */
const O = {}, O2 = {};
export class Train {
  constructor(def, c) { this.def = def; this.L = def.L; this.v = 0; this.acc = 0; this.pw = 0; this.thr = 0; this.time = 0; this.pitch = this.roll = 0; this.sel = {}; this.halt = false; this.air = 0; this.land = true; this.gear = 'V'; this.block = 1e9; this.lim = 99; this.set(c.tr || homeTrack(STN[0], def.L)); }
  set(t) { this.P = t.P.map(p => ({ ...p })); this.h = t.h; this.q = t.q || 0; this.trim(); this.plan(); this.sync(); }
  get kmh() { return this.v * 3.6; }
  get vx() { return this.v; }
  get steer() { return this.q; } // im Netz: Nummer des Fahrwegs
  get rpm() { return this.pw * 1000; }
  get cur() { let i = this.P.length - 1; while (i > 0 && this.P[i].o > this.h) i--; return this.P[i]; }
  get end() { const p = this.P[this.P.length - 1]; return p.o + p.len; }
  trim() { while (this.P.length > 1 && this.P[0].o + this.P[0].len < this.h - this.L - 40) this.P.shift(); }
  // Fahrweg vorausplanen: Linie am Bahnhofsende nach Wahl, Gleis im nächsten Bahnhof nach freiem Platz
  plan(taken = () => false) { const P = this.P; for (let g = 0; g < 9 && (this.end < this.h + LOOK || !(P[P.length - 1].k ? P[P.length - 1].o > this.h : 0)); g++) { const p = P[P.length - 1], o = p.o + p.len; if (p.k) { const st = STN[p.i], L = st.out[p.d]; if (!L.length) return; const r = L[clamp(this.sel[p.i + '/' + p.d] ?? this.first(st, p.d), 0, L.length - 1)], a = r.sa === st && r.ea === p.d, d = a ? 1 : -1, v = trackV(st, p.T, p.d > 0 ? SLEN : 0) * (a ? sgnA(r) : sgnB(r)), vm = -GV * d; P.push({ k: 0, i: r.id, d, v0: a ? v : vm, vm, v1: a ? vm : v, o, len: r.len }); }
      else { const r = RAILS[p.i], b = p.d > 0, st = b ? r.sb : r.sa, d = -(b ? r.eb : r.ea), sg = b ? sgnB(r) : sgnA(r), T0 = p.vm * sg < 0 ? 0 : 1, T = [T0, 1 - T0, 2].find(t => !taken(st, t)) ?? T0; const v = trackV(st, T, d > 0 ? 0 : SLEN) * sg; if (b) p.v1 = v; else p.v0 = v; P.push({ k: 1, i: st.id, d, T, o, len: SLEN }); } } }
  first(st, d) { const L = st.out[d]; let b = 0; L.forEach((r, i) => { if (farEnd(st, d, r).out[1].length + farEnd(st, d, r).out[-1].length > farEnd(st, d, L[b]).out[1].length + farEnd(st, d, L[b]).out[-1].length) b = i; }); return b; }
  replan(taken) { const p = this.cur, i = this.P.indexOf(p), left = p.o + p.len - this.h; if (left > (p.k ? 6 : CX + 14 + this.v * this.v / 2 / B)) { this.P.length = i + 1; this.plan(taken); } }
  // nächster Bahnhof, dessen Ausfahrt noch vor dem Zug liegt
  node() { let i = this.P.indexOf(this.cur); if (this.P[i].k && this.P[i].o + SLEN - this.h < 4) i++; for (; i < this.P.length; i++) if (this.P[i].k) return this.P[i]; return null; }
  options() { const p = this.node(); if (!p) return null; const st = STN[p.i], L = st.out[p.d]; return { p, st, list: L.map(r => farEnd(st, p.d, r).n), at: L.length ? clamp(this.sel[p.i + '/' + p.d] ?? this.first(st, p.d), 0, L.length - 1) : -1 }; }
  choose(k, taken) { const o = this.options(); if (!o || o.list.length < 2) return null; const n = (o.at + k + o.list.length) % o.list.length; this.sel[o.p.i + '/' + o.p.d] = n; this.replan(taken); return o.list[n]; }
  stopAt(p) { return p.o + SHALF + this.L / 2; } // Zugmitte in der Mitte des Perrons
  station() { const p = this.cur; if (!p.k) return null; const m = (p.d > 0 ? this.h - p.o : SLEN - (this.h - p.o)) - SHALF - p.d * this.L / 2; return Math.abs(m) < PLAT - this.L / 2 + 14 ? STN[p.i] : null; }
  next() { // nächster Bahnhof mit Abstand bis zum Haltepunkt
    for (const p of this.P) if (p.k) { const d = this.stopAt(p) - this.h; if (d > 2) return { st: STN[p.i], d, p }; } return null; }
  reverse() { if (this.v > .2) return false; const e = this.end, t = this.h - this.L, N = [], keep = this.P.filter(p => p.o < this.h && p.o + p.len > t - 2); const top = keep[keep.length - 1].o + keep[keep.length - 1].len; for (const p of keep.reverse()) N.push({ ...p, d: -p.d, o: top - p.o - p.len }); this.P = N; this.h = top - t; this.q = (this.q + 1) % 1000; this.v = 0; this.halt = false; this.plan(); this.sync(); return true; }
  limit() { // erlaubtes Tempo: Kurven, Weichen, Gleisende, Halt, besetztes Gleis
    let v = this.def.vmax; const cap = (d, w) => { v = Math.min(v, Math.sqrt(w * w + 2 * B * Math.max(0, d))); }; const far = this.v * this.v / 2 / B + 40; this.why = '';
    for (const p of this.P) { if (p.o + p.len < this.h - this.L || p.o > this.h + far) continue; const L = p.len; if (p.k) { if (p.T === 2) cap(p.o - this.h, 12); if (!STN[p.i].out[p.d].length) { const d = this.stopAt(p) + 2 - this.h, w = Math.sqrt(2 * B * Math.max(0, d)); if (w < v) { v = w; this.why = 'ende'; } } }
      else { const r = RAILS[p.i], [a, b] = p.d > 0 ? [p.v0, p.v1] : [p.v1, p.v0]; if (Math.abs(a - p.vm) > .5 && this.h - this.L < p.o + CX) cap(p.o - this.h, 16); if (Math.abs(b - p.vm) > .5) cap(p.o + L - CX - this.h, 16); for (let i = 0; i < r.n; i++) { const d = p.o + (p.d > 0 ? r.S[i] : L - r.S[i]) - this.h; if (d > far || d < -this.L) continue; cap(d, r.V[i]); } } }
    if (this.halt) { const n = this.haltAt; if (n - this.h > -3) { const w = Math.sqrt(2 * B * .82 * Math.max(0, n - this.h)); if (w < v) { v = w; this.why = 'halt'; } } else this.halt = false; }
    const w = Math.sqrt(2 * B * Math.max(0, this.block - 14)); if (w < v) { v = w; this.why = 'besetzt'; } return v; }
  step(dt, i) { const D = this.def, was = this.v; this.time += dt; if (!(this.time < this.lt)) { this.lt = this.time + .1; this.lim = this.limit(); } this.thr = lerp(this.thr, i.brake ? 0 : i.gas, clamp(dt * 2.5, 0, 1)); let a = -.05 - this.v * .0012; if (i.gas && !i.brake) a = Math.min(D.acc, D.acc * 17 / Math.max(this.v, 1)) * this.thr; if (i.brake) a = -3.2;
    let v = Math.max(0, this.v + a * dt); if (v > this.lim) v = Math.max(this.lim, this.v - 3.4 * dt, 0); if (this.lim < .25 && v < .3) v = 0; this.brk = v < was - .5 * dt; this.v = v; this.acc = lerp(this.acc, (v - was) / dt, clamp(dt * 4, 0, 1)); this.pw = lerp(this.pw, .15 + .5 * v / D.vmax + .35 * this.thr, clamp(dt * 3, 0, 1)); this.h += v * dt; if (this.block < 1e8) this.block -= v * dt; const n = this.P.length; this.plan(this.taken); if (this.P.length !== n) this.trim(); this.sync();
    if (was > .05 && v < .02) { this.v = 0; const at = this.station(), w = this.why; if (this.halt) this.halt = false; return at ? 'bahnhof' : w === 'besetzt' ? 'besetzt' : 'steht'; } return null; }
  sync() { pathPos(this.P, this.h - 5, O); pathPos(this.P, this.h - 9, O2); this.x = O.x; this.y = O.y; this.z = O.z; this.yaw = Math.atan2(O.x - O2.x, O.z - O2.z); this.pitch = Math.atan2(O.y - O2.y, 4); this.tunnel = O.f === 2; }
  get tr() { return { P: this.P, h: this.h, q: this.q }; }
  arm() { const n = this.next(); if (!n) return null; if (this.halt) { this.halt = false; return ''; } let m = n; if (n.d < this.v * this.v / 2 / (B * .82) - 2) { const L = this.P.filter(p => p.k && this.stopAt(p) - this.h > n.d + 5); if (!L.length) return null; m = { st: STN[L[0].i], d: 0, p: L[0] }; } this.halt = true; this.haltAt = this.stopAt(m.p); this.lt = 0; return m.st.n; }
}
/* ---------- Übertragung ---------- */
const r2 = v => +v.toFixed(2);
export const packPath = t => { const L = t.P.filter(p => p.o < t.h + 90 && p.o + p.len > t.h - 95); return [t.q | 0, ...L.map(p => p.k ? [1, p.i, p.d, p.T, r2(p.o)] : [0, p.i, p.d, r2(p.v0), r2(p.vm), r2(p.v1), r2(p.o)])]; };
export function unpackPath(a) { if (!Array.isArray(a) || a.length < 2 || a.length > 8) return null; const N = (v, m) => typeof v === 'number' && isFinite(v) && Math.abs(v) <= m, P = []; for (const p of a.slice(1)) { if (!Array.isArray(p) || !Number.isInteger(p[1]) || p[1] < 0 || Math.abs(p[2]) !== 1) return null; if (p[0] === 1) { if (p[1] >= STN.length || !Number.isInteger(p[3]) || p[3] < 0 || p[3] > 2 || !N(p[4], 1e8)) return null; P.push({ k: 1, i: p[1], d: p[2], T: p[3], o: p[4], len: SLEN }); } else { if (p[1] >= RAILS.length || !N(p[3], 12) || !N(p[4], 12) || !N(p[5], 12) || !N(p[6], 1e8)) return null; P.push({ k: 0, i: p[1], d: p[2], v0: p[3], vm: p[4], v1: p[5], o: p[6], len: RAILS[p[1]].len }); } } return { P, q: a[0] | 0 }; }
/* ---------- Belegung ---------- */
export function bodyPoints(t, L, step = 8) { const o = {}, A = []; for (let d = 1; d < L; d += step) { pathPos(t.P, t.h - d, o); A.push([o.x, o.z, o.y]); } pathPos(t.P, t.h - L + 1, o); A.push([o.x, o.z, o.y]); return A; }
export const takenBy = pts => (st, T) => pts.some(([x, z]) => { const dx = x - st.x, dz = z - st.z, u = dx * st.sn + dz * st.cs, v = -dx * st.cs + dz * st.sn; return Math.abs(u) < SHALF - 6 && Math.abs(v - trackV(st, T, u + SHALF)) < 1.6; });
export function freeAhead(t, pts) { // Abstand bis zum nächsten Zug auf dem Fahrweg
  const o = {}, far = Math.min(t.end - t.h, t.v * t.v / 2 / B + 90); if (!pts.length) return 1e9; const near = pts.filter(p => Math.hypot(p[0] - t.x, p[1] - t.z) < far + 30); if (!near.length) return 1e9; for (let d = 2; d < far; d += 5) { pathPos(t.P, t.h + d, o); for (const p of near) if (Math.abs(p[0] - o.x) + Math.abs(p[1] - o.z) < 6 && Math.hypot(p[0] - o.x, p[1] - o.z) < 3.4) return Math.max(0, d - 3); } return 1e9; }
/* ---------- Bahnübergänge ---------- */
for (const q of XING) q.k = 0;
export function crossings(trains, dt) { // trains: [{P,h,v,L}]; q.k 0 offen, 1 zu
  for (const q of XING) { let shut = false; for (const t of trains) { for (const p of t.P) if (!p.k) for (const [i, s] of q.on) if (i === p.i) { const d = p.o + (p.d > 0 ? s : p.len - s) - t.h; if (d > -t.L - 9 && (d < 9 || t.v > .4 && d < Math.max(100, t.v * 9))) shut = true; } } q.shut = shut; q.k = clamp(q.k + (shut ? dt / 2.2 : -dt / 2.6), 0, 1); q.bl = shut || q.k > .02; } }
export { STN, RAILS, XING, stationAt, inTunnel };
