// Bogenschiessen: Flugbahn des Pfeils mit Luftwiderstand und Wind. Ohne Grafik, damit es sich durchrechnen lässt.
// x: Richtung Scheibe ab der Schiesslinie, h: Höhe, v: nach rechts
export const H0 = 1.545, X0 = .8, HC = 1.3, TILT = .2, V0 = 58, KD = .0024, G = 9.81, AR = .0035, FULL = 1.1, MIN = .4, RING = ['#f4f4f0', '#f4f4f0', '#1d1f22', '#1d1f22', '#39a5dc', '#39a5dc', '#e5322d', '#e5322d', '#ffd91c', '#ffd91c'];
export const DIST = [{ d: 18, r: .2, v: -7.5 }, { d: 30, r: .4, v: -2.5 }, { d: 50, r: .4, v: 2.5 }, { d: 70, r: .61, v: 7.5 }]; // echte Auflagen: 40, 80, 80 und 122 cm
export const LVL = { leicht: { name: 'Leicht', sway: .08, wind: 1, off: .35, bot: .36 }, mittel: { name: 'Mittel', sway: .19, wind: 2.6, off: .5, bot: .235 }, schwer: { name: 'Schwer', sway: .32, wind: 4.5, off: .7, bot: .15 } };
const ST = Math.sin(TILT), CT = Math.cos(TILT);
export class Arrow { // a: seitlich, b: Höhe (Winkel neben der Mitte), p: Auszug 0..1, w: Wind [quer, längs] in m/s
  constructor(i, a, b, p, w, e = elev(i)) { this.i = i; this.D = DIST[i]; const s = V0 * (1 - .34 * (1 - p)), c = Math.cos(e + b); this.x = X0; this.h = H0; this.v = 0; this.vx = s * c * Math.cos(a); this.vh = s * Math.sin(e + b); this.vv = s * c * Math.sin(a); this.w = w; this.t = 0; this.acc = 0; this.done = false; this.hit = null; this.pts = 0; this.off = 9; }
  step(dt) { this.acc += Math.min(dt, .1); while (this.acc >= 1 / 480 && !this.done) { this.acc -= 1 / 480; this.sub(1 / 480); } }
  side() { return (this.x - this.D.d) * CT - (this.h - HC) * ST; } // Abstand zur geneigten Scheibenebene
  sub(d) { const rx = this.vx - this.w[1], rv = this.vv - this.w[0], s = Math.hypot(rx, this.vh, rv), k = KD * s * d, a = this.side(), X = this.x, H = this.h, V = this.v; this.vx -= k * rx; this.vh -= k * this.vh + G * d; this.vv -= k * rv; this.x += this.vx * d; this.h += this.vh * d; this.v += this.vv * d; this.t += d; const b = this.side();
    if (a < 0 && b >= 0) { const q = a / (a - b), h = H + (this.h - H) * q, v = V + (this.v - V) * q, y = (h - HC) / CT; if (Math.abs(v) < .66 && Math.abs(y) < .66) { this.x = X + (this.x - X) * q; this.h = h; this.v = v; this.hit = [v, y]; this.off = Math.hypot(v, y); this.pts = score(this.off, this.D.r); this.done = true; return; } }
    if (this.x > 75.5) { this.x = 75.5; this.done = true; } if (this.h < .02) { this.h = .02; this.done = true; } } }
export const score = (o, R) => { const r = Math.max(0, o - AR); return r >= R ? 0 : 10 - Math.floor(r / (R / 10)); };
const EL = []; export function elev(i) { if (EL[i] != null) return EL[i]; let lo = -.05, hi = .2; for (let n = 0; n < 40; n++) { const m = (lo + hi) / 2, s = new Arrow(i, 0, 0, 1, [0, 0], m); while (!s.done) { if (s.side() > -.2 && s.h > 0) break; s.sub(1 / 480); } const y = s.h + (s.D.d - s.x) * s.vh / s.vx; y > HC ? hi = m : lo = m; } return EL[i] = (lo + hi) / 2; }
export function drift(i, w) { const s = new Arrow(i, 0, 0, 1, w); while (!s.done) s.step(.05); return s.hit || [0, 0]; } // wohin der Wind einen genau gezielten Pfeil trägt
// Ruhe beim Zielen: die ersten Sekunden ruhig, danach werden die Arme müde
export const shake = h => h < .7 ? 1.7 - h : h < 3.5 ? 1 : 1 + (h - 3.5) * .55;
export const swayAt = (T, s) => [Math.sin(T * 1.25 + s) * .7 + Math.sin(T * 2.7 + s * 2.3) * .34 + Math.sin(T * 7.9 + s) * .07, Math.sin(T * 1.05 + s * 1.7) * .7 + Math.sin(T * 2.3 + s * 3.1) * .34 + Math.sin(T * 8.7 + s) * .07];
export function rival(i, w, q, R) { const D = DIST[i], [x, y] = drift(i, w), g = () => Math.sqrt(-2 * Math.log(1 - R() * .9999)) * Math.cos(6.2832 * R()), n = () => g() * q * D.r, c = .8 + R() * .3; return [(n() - x * c) / D.d, (n() - y * c) / D.d, 1]; }
