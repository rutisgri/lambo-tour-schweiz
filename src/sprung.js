// Ein Sprung: Anlauf, Absprung, Flug mit Auftrieb und Wind, Landung, Auslauf, Noten und Punkte. Ohne Darstellung, auch für Gegner und Prüfung.
import { inrun, hill, hillH, sAt, wid, INR, KP, HS, OUTU, TL } from './schanzegeo.js';
import { clamp, lerp } from './util.js';
const UP0 = 1.5, UP1 = 1.3, KL = .0078, KD = .0049, G = 9.81, hyp = Math.hypot;
// win: Zeitfenster am Tisch (s), gust: Unruhe in der Luft, auto: Landung geht ohne Antippen gut aus
export const LVL = { leicht: { name: 'Leicht', win: .2, gust: .26, self: 0, land: .25 }, mittel: { name: 'Mittel', win: .125, gust: .48, self: .2, land: .45 }, schwer: { name: 'Schwer', win: .08, gust: 1, self: .8, land: .6 } };
export const S0 = INR - 9, IDEAL = .09; // Sitz im Balken, bester Absprung in Sekunden vor der Kante
export const half = v => Math.round(v * 2) / 2;
export class Jump {
  constructor(lv, wind = 0, seed = Math.random() * 100) { this.L = LVL[lv]; this.w = wind; this.sd = seed; this.ph = 'oben'; this.s = S0; this.v = 0; this.t = 0; this.p = this.r = this.lat = 0; this.lp = 0; this.q = 0; this.to = null; this.ev = []; this.unr = 0; this.n = 0; this.place(); }
  place() { const o = inrun(this.s, {}); this.u = o.u; this.h = o.h; this.a = o.a; }
  go() { if (this.ph === 'oben') { this.ph = 'anlauf'; this.v = .6; this.t = 0; this.ev.push('los'); } }
  get left() { return this.ph === 'anlauf' ? this.s / Math.max(1, this.v) : 9; } // Sekunden bis zur Kante
  tap() { if (this.ph === 'anlauf') { if (this.to == null && this.s < 24) { this.to = this.left; this.ev.push('ab'); } } else if (this.ph === 'flug' && !this.lw && this.t > .7) { this.lw = true; this.ev.push('lande'); } }
  get kmh() { return (this.ph === 'flug' ? hyp(this.vx, this.vy) : this.v) * 3.6; }
  get clear() { return this.h - hillH(this.u); }
  step(dt, mx = 0, my = 0) { const n = Math.max(1, Math.ceil(dt / .01)); for (let i = 0; i < n; i++) this.sub(dt / n, mx, my); }
  sub(dt, mx, my) { this.t += dt; const L = this.L;
    if (this.ph === 'anlauf') { const o = inrun(this.s, {}); this.v += (G * Math.sin(o.a) - .022 * G * Math.cos(o.a) - .00215 * this.v * this.v) * dt; this.s -= this.v * dt; if (this.s > 0) { this.place(); return; }
      const e = this.to == null ? 9 : this.to - IDEAL; this.err = e; this.q = Math.exp(-((e / L.win) ** 2)); this.v0 = this.v; const a = inrun(0, {}).a, up = UP0 + UP1 * this.q; this.vx = this.v * Math.cos(a) + up * Math.sin(a); this.vy = -this.v * Math.sin(a) + up * Math.cos(a); this.u = this.h = 0; this.a = a; this.ph = 'flug'; this.t = 0; this.p = -.55; this.ev.push('luft'); return; }
    if (this.ph === 'flug') { const t = this.t, N = f => Math.sin(t * f + this.sd) + .6 * Math.sin(t * f * 2.3 + this.sd * 3), k = clamp(t * 1.6, 0, 1);
      // Körperlage p: 0 ideal, darüber zu weit vorn; r: Kippen zur Seite
      this.p = clamp(this.p + (my * 1.9 + L.self * this.p * .9 + N(1.25) * L.gust * .55 * k + (t < .7 ? (.0 - this.p) * 2.2 * (1 - L.self * .5) : 0)) * dt, -1.2, 1.2); this.r = clamp(this.r + (mx * 1.9 + L.self * this.r * .8 + N(.95 + .1 * L.gust) * L.gust * .42 * k) * dt, -1.2, 1.2); if (this.lw) this.lp = Math.min(1, this.lp + dt / .38);
      const e = Math.exp(-((this.p / .62) ** 2)) * Math.exp(-((this.r / .95) ** 2)), rx = this.vx + this.w * 2.2, ry = this.vy, V = hyp(rx, ry), op = clamp(t / .4, 0, 1), kl = KL * lerp(.45, lerp(.45, 1, e), op) * (1 - .45 * this.lp), kd = KD * lerp(1.1, lerp(1.45, 1, e), op) * (1 + .6 * this.lp);
      this.vx += (-kd * V * rx - kl * V * ry) * dt; this.vy += (-G - kd * V * ry + kl * V * rx) * dt; this.u += this.vx * dt; this.h += this.vy * dt; this.lat += this.r * 1.1 * dt; this.a = Math.atan2(-this.vy, this.vx); this.unr += (Math.abs(this.p) * .9 + Math.abs(this.r) * 1.1) * dt; this.n += dt;
      if (Math.abs(this.p) > 1.1 || Math.abs(this.r) > 1.1) { this.over = (this.over || 0) + dt; if (this.over > .5) this.tum = true; } else this.over = 0;
      if (this.h <= hillH(this.u)) this.land(); return; }
    if (this.ph === 'aus') { this.v += (G * Math.sin(this.a) - (this.fall ? .42 : .03 + (this.sb > 205 ? .36 * clamp((this.sb - 205) / 20, 0, 1) : 0)) * G - .002 * this.v * this.v) * dt; this.v = Math.max(0, this.v); this.sb += this.v * dt; const o = hill(Math.min(this.sb, 292), {}); this.u = o.u; this.h = o.h; this.a = o.a; if (this.v < .6 && this.t > 2 || this.t > 13) { this.ph = 'fertig'; this.ev.push('steht'); } } }
  /* Sekunden bis zum Aufsetzen, höchstens m */
  ttl(m = 1.2) { if (this.ph !== 'flug') return 9; let u = this.u, h = this.h, x = this.vx, y = this.vy, t = 0; const e = Math.exp(-((this.p / .62) ** 2)) * Math.exp(-((this.r / .95) ** 2)), kl = KL * lerp(.45, 1, e), kd = KD * lerp(1.45, 1, e), d = .04; for (; t < m; t += d) { const rx = x + this.w * 2.2, V = hyp(rx, y); u += x * d; h += y * d; x += (-kd * V * rx - kl * V * y) * d; y += (-G - kd * V * y + kl * V * rx) * d; if (h < hillH(u)) return t; } return 9; }
  land() { const s = this.sb = sAt(this.u), b = hill(s, {}).a, d = this.d = half(s), vn = this.vx * Math.sin(b) + this.vy * Math.cos(b); this.v = this.vx * Math.cos(b) - this.vy * Math.sin(b); this.hit = -vn; this.h = hillH(this.u); this.a = b; const L = this.L, far = clamp((s - HS) / 12, 0, 1.5);
    let art = this.lp > .8 ? 'telemark' : this.lp > .25 ? 'wackelig' : 'beidbeinig'; if (art === 'telemark' && (far > .7 || Math.abs(this.r) > .5)) art = 'wackelig'; const bad = Math.abs(this.r) * .75 + Math.max(0, Math.abs(this.p) - .35) * .7 + far * .55 + (art === 'beidbeinig' ? .5 : art === 'wackelig' ? .15 : 0) + L.land * .3; this.fall = !!this.tum || bad > 1.12 || Math.abs(this.r) > .95; this.art = this.fall ? 'sturz' : art;
    const mean = this.unr / Math.max(.5, this.n), base = 20 - clamp(mean * 2.6, .2, 4) - ({ telemark: .2, wackelig: 1.3, beidbeinig: 2.8, sturz: 7 })[this.art] - clamp((KP - 15 - s) / 30, 0, 2); this.no = Array.from({ length: 5 }, (_, i) => clamp(half(base + Math.sin(this.sd * 7 + i * 2.1) * .55), 5, 20)); this.ph = 'aus'; this.t = 0; this.ev.push('land'); }
  get style() { const q = this.no.slice().sort((a, b) => a - b); return q[1] + q[2] + q[3]; }
  get comp() { return Math.round(-this.w * (HS - 36) / 20 * 1.8 * 10) / 10; } // Aufwind kostet, Rückenwind bringt Punkte
  get points() { return Math.max(0, Math.round((60 + (this.d - KP) * 1.8 + this.style + this.comp) * 10) / 10); }
}
// Gegner: springt mit gegebener Güte 0..1 im Zeitraffer
export function rival(k, wind, rnd) { const j = new Jump(k > .6 ? 'mittel' : 'leicht', wind, rnd() * 100); j.go(); const e = (rnd() - .5) * 2 * (1.1 - k) * .16, l = .42 + rnd() * .3 * (1.2 - k); for (let i = 0; i < 4000 && j.ph !== 'aus'; i++) { if (j.ph === 'anlauf' && j.left <= IDEAL + e) j.tap(); if (j.ph === 'flug' && j.t > 1 && j.ttl() < l) j.tap(); const z = (1 - k) * .7 * Math.sin(i * .011 + j.sd); j.step(.01, clamp(-j.r * 3, -1, 1), clamp((z - j.p) * 3, -1, 1)); } return { d: j.d, pts: j.points }; }
