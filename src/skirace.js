// Skirennen: Starthäuschen, Tore, Zeitmessung, Fehlversuch, Bestzeit und Medaillen
import { PISTES, stripPos } from './world.js';
import { REF } from './data/skiref.js';
import { clamp, lerp } from './util.js';
const line = new Map(), A0 = {}, B0 = {};
// Start und Ziel so weit vom Platz weg, dass sich die Bögen zweier Rennpisten nicht überschneiden
function ends(p) { let e = line.get(p); if (e) return e; const O = p.A.pistes.filter(q => q.race && q.nr < p.nr), far = (a, m) => { stripPos(p, a, 0, A0); return O.every(q => { const E = ends(q), s = m ? E.b : E.a; stripPos(q, s, 0, B0); if (Math.hypot(A0.x - B0.x, A0.z - B0.z) > p.hw + q.hw + 2) return true; return false; }); }; let a = 36, b = p.len - 40; while (a < 160 && !far(a, 0)) a += 2; while (b > p.len - 170 && !far(b, 1)) b -= 2; line.set(p, e = { a, b }); return e; }
export const START = p => ends(p).a, FINISH = p => ends(p).b, HUT = 3.7; // halbe Breite der Tür im Starthäuschen
const cache = new Map();
// Riesenslalom: abwechselnd links und rechts der Mitte; gefahren wird zwischen dem inneren Drehtor und dem äusseren Tor hindurch
export function gates(p) { let g = cache.get(p); if (g) return g; g = []; const a = START(p) + 34, b = FINISH(p) - 26, n = Math.floor((b - a) / 40); for (let i = 0; i <= n; i++) { const e = i % 2 ? 1 : -1; g.push({ s: lerp(a, b, i / n), v: e * p.hw * .47, w: p.hw * .27, e }); } cache.set(p, g); return g; }
export const medal = (p, t) => { const r = REF[p.pid]; return !r ? null : t <= r * 1.07 ? 'Gold' : t <= r * 1.2 ? 'Silber' : t <= r * 1.42 ? 'Bronze' : null; };
export const goals = p => { const r = REF[p.pid]; return r ? [r * 1.07, r * 1.2, r * 1.42] : null; };
// Lage auf einer bestimmten Piste, Suche rund um die letzte Stelle
export function along(p, x, z, near = -1) { let bd = 1e9, bs = 0, bv = 0; const a = near < 0 ? 0 : Math.max(0, near - 9), b = near < 0 ? p.n - 1 : Math.min(p.n - 1, near + 10); let bi = a; for (let i = a; i < b; i++) { const ax = p.X[i], az = p.Z[i], dx = p.X[i + 1] - ax, dz = p.Z[i + 1] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz), 0, 1), ex = x - ax - dx * t, ez = z - az - dz * t, d = Math.hypot(ex, ez); if (d < bd) { bd = d; bs = lerp(p.S[i], p.S[i + 1], t); bv = ex * -dz + ez * dx > 0 ? d : -d; bi = i; } } return { s: bs, v: bv, d: bd, i: bi }; }
export const startAt = (x, z) => { let b = null, bd = 15; const o = {}; for (const p of PISTES) if (p.race) { if (Math.abs(p.X[4] - x) > 220 || Math.abs(p.Z[4] - z) > 220) continue; stripPos(p, START(p) - 5, 0, o); const d = Math.hypot(o.x - x, o.z - z); if (d < bd) { bd = d; b = p; } } return b; };
export class SkiRace {
  // Die Zeit läuft ab der Tür des Starthäuschens. Ein verpasstes Tor hält sie an: Fehlversuch.
  constructor(p, delay, lane = 0, mates = []) { this.p = p; this.wait = delay; this.lane = lane; this.G = gates(p); this.k = 0; this.t = 0; this.phase = delay > 0 ? 'bereit' : 'haus'; this.i = -1; this.last = null; this.beep = Math.ceil(delay); this.res = []; this.mates = mates; const o = stripPos(p, START(p) - 2.2, lane, {}); this.x = o.x; this.z = o.z; this.yaw = o.yaw; }
  get time() { return this.t; } get over() { return this.phase === 'ziel' || this.phase === 'aus'; }
  begin(t) { this.phase = 'lauf'; this.t = t; return this; }
  // Rückgabe: 'piep' | 'los' | 'start' | 'tor' | 'aus' | 'ziel' | 'weg'
  update(dt, x, z) { if (this.phase === 'bereit') { this.wait -= dt; const b = Math.ceil(this.wait); if (this.wait <= 0) { this.phase = 'haus'; return 'los'; } if (b < this.beep) { this.beep = b; if (b < 4) return 'piep'; } return null; }
    if (this.phase === 'haus') { const q = along(this.p, x, z, this.i), L = this.last, S = START(this.p); this.i = q.i; this.last = { s: q.s, v: q.v }; if (q.s < S - 30 || q.s > S + 12 || q.d > this.p.hw + 8) { this.phase = 'weg'; return 'weg'; } if (L && L.s < S && q.s >= S && Math.abs(q.v) < HUT) { this.begin(dt * (1 - (S - L.s) / (q.s - L.s))); return 'start'; } return null; }
    if (this.phase !== 'lauf') return null; this.t += dt; const q = along(this.p, x, z, this.i), L = this.last; this.i = q.i; this.pos = q; let ev = null; if (q.d > 70) { this.phase = 'weg'; return 'weg'; }
    while (this.k < this.G.length && q.s >= this.G[this.k].s) { const g = this.G[this.k], t = L && q.s > L.s ? clamp((g.s - L.s) / (q.s - L.s), 0, 1) : 1, v = L ? lerp(L.v, q.v, t) : q.v; this.k++; if (Math.abs(v - g.v) > g.w + .5) { this.phase = 'aus'; this.last = { s: q.s, v: q.v }; return 'aus'; } ev ||= 'tor'; }
    const F = FINISH(this.p); if (q.s >= F) { const t = L && q.s > L.s ? clamp((F - L.s) / (q.s - L.s), 0, 1) : 1; this.t -= dt * (1 - t); this.phase = 'ziel'; ev = 'ziel'; } this.last = { s: q.s, v: q.v }; return ev; }
}
/* Wer frei durch das Starthäuschen fährt, startet die Zeit: gibt { p, t } zurück, t = schon vergangene Sekunden */
export class Hut { constructor() { this.p = null; } update(dt, x, z, v) { const p = startAt(x, z); if (!p) { this.p = null; return null; } const q = along(p, x, z, this.p === p ? this.i : -1), L = this.p === p ? this.last : null, S = START(p); this.p = p; this.i = q.i; this.last = q; return L && v > .3 && L.s < S && q.s >= S && q.s - L.s < 6 && Math.abs(q.v) < HUT ? { p, t: dt * (1 - (S - L.s) / (q.s - L.s)) } : null; } }
// Freies Fahren durch die Tore: zählt, wie viele hintereinander getroffen wurden
export class FreeRun {
  constructor() { this.p = null; this.n = this.idle = 0; }
  update(dt, p, x, z) { this.idle += dt; if (!p?.race) { if (this.idle > 5) { this.p = null; this.n = 0; } return null; } if (this.p !== p) { this.p = p; this.i = -1; this.last = null; this.n = 0; } const q = along(p, x, z, this.i), L = this.last; this.i = q.i; this.last = q; if (q.d > p.hw + 14) { this.p = null; return null; } if (!L || q.s <= L.s || q.s - L.s > 9) return null;
    for (const g of gates(p)) if (g.s > L.s && g.s <= q.s) { const t = (g.s - L.s) / (q.s - L.s); this.idle = 0; if (Math.abs(lerp(L.v, q.v, t) - g.v) <= g.w + .5) { this.n++; return 'tor'; } this.n = 0; return 'vorbei'; } return null; }
}
