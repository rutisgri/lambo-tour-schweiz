// Bungy-Sprung: freier Fall, Gummiseil, Ausfedern, Winde; Haltung der Figur
import { lerp, clamp, smooth } from './util.js';
import { YC, PY, OZ, R, tip, at, face, bach, PX, HW } from './verzgeo.js';
const { sin, cos, hypot, PI, max, min, abs, atan2 } = Math, G = 9.81;
export const L0 = 70, KM = .6, STYLE = ['Kopfsprung', 'Rückwärts', 'Salto']; // Seillänge ungespannt, Federhärte je Masse
export class Bungy {
  constructor(lane = 0, style = 0) { this.bj = true; this.lane = lane; this.style = style; this.ph = 'bereit'; this.a = tip(lane); this.a.y -= .12; this.a.z += .5; const q = tip(lane); this.h = { x: q.x, y: q.y, z: q.z }; this.x = q.x; this.y = q.y; this.z = q.z; this.cx = q.x; this.cy = q.y + .93; this.cz = q.z - .3; this.v3 = [0, 0, 0]; this.p = 0; this.yaw = style === 1 ? PI : 0; this.yv = 0; this.t = 0; this.T = 0; this.g = 1; this.v = 0; this.vy = 0; this.k = 0; this.down = 0; this.deep = 0; this.top = 0; this.free = 0; this.gm = 1; this.n = 0; this.len = L0; this.def = { heli: false, vs: 0 }; this.back = 0; this.place(); }
  get state() { return 8; } get kmh() { return hypot(...this.v3) * 3.6; } get gy() { return this.cz > OZ - R + 2 ? bach(clamp(this.cz, 2112, 2380)).y : YC; } get air() { return max(0, this.cy - .9 - this.gy); } get open() { return this.ph !== 'fall' || this.g > .1; }
  get label() { return this.ph === 'bereit' ? STYLE[this.style] : this.ph === 'winde' ? 'Winde zieht dich hoch' : this.g > .15 ? `am Seil, ${this.g.toFixed(1)} g` : 'freier Fall'; }
  place() { const s = this.p, u = .93; /* Füsse aus der Körpermitte */ const ux = sin(this.yaw) * sin(s), uy = cos(s), uz = cos(this.yaw) * sin(s); this.ux = ux; this.uy = uy; this.uz = uz; this.x = this.cx - ux * u; this.y = this.cy - uy * u; this.z = this.cz - uz * u; }
  turn(d) { if (this.ph !== 'bereit') return; this.style = (this.style + d + 3) % 3; }
  go() { if (this.ph !== 'bereit' || this.t < .5) return false; this.ph = 'fall'; this.T = 0; this.cz = this.h.z; this.v3 = [0, 1.7, this.style === 1 ? 2.2 : 2.9]; this.y0 = this.cy; return true; }
  up() { if (this.ph !== 'fall' || this.T < 9) return false; this.ph = 'winde'; this.w = 0; return true; }
  step(dt, i) { // Rückgabe: 'seil', 'unten', 'winde', 'oben', 'los' oder null
    this.t += dt; let ev = null;
    if (this.ph === 'bereit') { const Y = this.style === 1 ? PI : 0; let d = (Y - this.yaw) % (2 * PI); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; this.yaw += d * clamp(dt * 5, 0, 1); this.back = i.y < -.6 ? this.back + dt : 0; this.place(); return this.back > .7 ? 'los' : null; }
    if (this.ph === 'winde') { this.w = min(this.w + dt * 3.2, 15, sqrtv(this.h.y + .93 - this.cy)); const k = clamp(dt * 1.3, 0, 1), q = smooth(this.h.y - 14, this.h.y - 2, this.cy); this.cx = lerp(this.cx, this.h.x, k); this.cz = lerp(this.cz, this.h.z + lerp(0, 1.1, q * (this.cy < this.h.y + .7 ? 1 : 0)), k); this.cy += max(this.w, .35) * dt; this.v3 = [0, this.w, 0]; this.p = lerp(this.p, 0, clamp(dt * 1.5, 0, 1)); this.yv *= 1 - dt; this.g = 1; this.place(); if (this.cy >= this.h.y + .93) { this.cy = this.h.y + .93; this.ph = 'oben'; return 'oben'; } return null; }
    if (this.ph === 'oben') return null;
    const fx = this.cx - this.ux * .93, fy = this.cy - this.uy * .93, fz = this.cz - this.uz * .93, rx = this.a.x - fx, ry = this.a.y - fy, rz = this.a.z - fz, L = hypot(rx, ry, rz) || 1, V = this.v3, sp = hypot(...V), s = L - this.len; let ax = -V[0] * sp * G / 4000, ay = -G - V[1] * sp * G / 4000, az = -V[2] * sp * G / 4000, T = 0;
    if (s > 0) { const vr = -(V[0] * rx + V[1] * ry + V[2] * rz) / L; T = max(0, KM * s * (1 - .0022 * s) + vr * .075); ax += T * rx / L; ay += T * ry / L; az += T * rz / L; if (!this.taut) { this.taut = true; if (!this.n) { ev = 'seil'; this.free = this.T; } } } else this.taut = false;
    this.g = T / G; if (this.g > this.gm) this.gm = this.g; const pv = V[1]; V[0] += ax * dt - V[0] * .05 * dt; V[1] += ay * dt; V[2] += az * dt - V[2] * .05 * dt; this.cx += V[0] * dt; this.cy += V[1] * dt; this.cz += V[2] * dt; this.T += dt; this.top = max(this.top, hypot(...V) * 3.6); this.deep = max(this.deep, this.y0 - this.cy); this.vy = V[1]; if (pv < 0 && V[1] >= 0 && this.T > 2) { this.n++; if (this.n === 1) ev = 'unten'; }
    { const k = (YC - this.cy) / 150, lim = OZ - R + face(clamp(k, 0, 1)) + 2.2; if (this.cz < lim && k > .02) { this.cz = lim; if (V[2] < 0) V[2] *= -.3; } }
    /* Körper: Absprung nach Wahl, danach hängt er an den Füssen und pendelt */
    const Z = this.style === 1 ? -PI : this.style === 2 ? 3 * PI : PI, tq = this.style === 2 ? 2.9 : 1.9, q = smooth(.12, tq, this.T), base = Z * (this.T < tq ? q * (2 - q) * .5 + q * .5 : 1); const sw = this.taut ? 0 : sin(this.T * 1.3) * .28 * smooth(5, 8, this.T); this.sw = lerp(this.sw || 0, sw + clamp(i.y, -1, 1) * .5 * (this.g < 1.6 ? 1 : .35), clamp(dt * 2, 0, 1)); this.p = base + this.sw; this.yv = lerp(this.yv, -i.x * 2.6 + (this.T > 5 ? .35 : 0), clamp(dt * 1.2, 0, 1)); this.yaw += this.yv * dt; this.place();
    if (this.T > 36) { this.ph = 'winde'; this.w = 0; return 'winde'; } return ev;
  }
}
const sqrtv = d => max(.35, Math.sqrt(max(0, 2 * 3 * (d - .2))));
/* Haltung; p Neigung, f: 0 steht, 1 fliegt, hang: 0..1 Arme hängen nach unten */
export function bungyPose(q, p, f, t, dt) { const r = q.root; r.rotation.order = 'YXZ'; q.sk = Math.max(q.sk || 0, .02); if (q.sail) q.sail.visible = false; q.bf = lerp(q.bf || 0, f, clamp(dt * 4, 0, 1)); const k = q.bf, w = sin(t * 2.3) * .08; r.position.set(q.x, q.y, q.z); r.rotation.set(p, q.yaw, 0); q.hips.position.y = .93; q.hips.rotation.set(0, 0, 0); q.head.rotation.set(lerp(.12, -.35, k), 0, 0); q.arms.forEach((a, i) => { const e = i ? -1 : 1; a[0].rotation.set(lerp(-.1, -2.5 + w * e, k), 0, e * lerp(1.35, .42, k)); a[1].rotation.set(lerp(-.12, -.3, k), 0, 0); }); q.legs.forEach((l, i) => { l[0].rotation.set(lerp(0, -.06, k), 0, (i ? 1 : -1) * .035); l[1].rotation.x = lerp(.02, .14 + w * .4, k); }); }
export const ankle = (q, p) => ({ x: q.x + sin(q.yaw) * sin(p) * .1, y: q.y + cos(p) * .1, z: q.z + cos(q.yaw) * sin(p) * .1 });
