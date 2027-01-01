// Flugverhalten: vereinfachte Jets und Helikopter, auch mit dem Daumen gut zu landen
import { ground, SIZE, lakeAt, pavedAt } from './world.js';
import { boxesAt } from './city.js';
import { houseAt } from './town.js';
import { clamp, lerp } from './util.js';
const G = 9.81, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const inside = (b, x, z, r) => { const c = Math.cos(b.r), s = Math.sin(b.r), dx = x - b.x, dz = z - b.z; return Math.abs(c * dx - s * dz) < b.w / 2 + r && Math.abs(s * dx + c * dz) < b.d / 2 + r; };
const foot = b => b.fy ??= b.y ?? ground(b.x, b.z).y;
export class Flyer {
  constructor(def, s) { this.def = def; this.x = s.x; this.z = s.z; this.yaw = s.yaw; this.y = s.y; this.pitch = this.roll = this.v = this.vy = this.thr = this.pw = 0; this.land = true; this.time = 0; this.vx = 0; this.steer = 0; this.vr = 0; this.gy = s.y; this.car = null; }
  get kmh() { return Math.hypot(this.v, this.def.heli ? this.vy : 0) * 3.6; }
  get air() { return this.y - this.gy; }
  get rpm() { return this.pw * 1000; }
  floor(x, z) { // tragende Höhe: Gelände, Belag, für den Helikopter auch Dächer
    let y = ground(x, z).y; const w = lakeAt(x, z); this.water = w != null && w > y; if (this.water) y = w; if (this.def.heli) { const h = houseAt(x, z, .5); if (h && h.q <= .935) { const t = (h.gy ??= ground(h.x, h.z).y) + h.top; if (this.y > t - .8 && t > y) { y = t; this.water = false; } } } if (this.def.heli) for (const b of boxesAt(x, z)) if (inside(b, x, z, .5)) { const t = foot(b) + (b.h || 0); if (this.y > t - .8 && t > y) { y = t; this.water = false; } } return y; }
  step(dt, i, scatter) { // i: x rechts, y steigen/vorwärts, gas, brake; Rückgabe: null | 'sanft' | 'hart' | 'crash' | 'wasser'
    this.time += dt; const ev = this.def.heli ? this.heli(dt, i) : this.jet(dt, i); this.vx = this.v;
    const m = 260, out = this.x < SIZE.x0 + m || this.x > SIZE.x1 - m || this.z < SIZE.z0 + m || this.z > SIZE.z1 - m; if (out) { const t = Math.atan2(-this.x, -this.z), d = wrap(t - this.yaw); this.yaw += clamp(d, -1.1 * dt, 1.1 * dt); this.edge = true; this.x = clamp(this.x, SIZE.x0 + 40, SIZE.x1 - 40); this.z = clamp(this.z, SIZE.z0 + 40, SIZE.z1 - 40); } else this.edge = false;
    if (ev) return ev; // Hindernisse
    const R = this.def.heli ? 1.6 : 2.2; for (const b of boxesAt(this.x, this.z)) if (this.y < foot(b) + (b.h || 6) - .5 && this.y + 2.5 > foot(b) && inside(b, this.x, this.z, R)) { if (!this.def.heli) return this.v > 14 ? 'crash' : this.bump(b); this.bump(b); }
    if (this.air < 10 && scatter) { const t = scatter.trunk(this.x, this.z, 1.6); if (t) { if (!this.def.heli && this.v > 14) return 'crash'; this.x += (this.x - t[0]) * .4; this.z += (this.z - t[1]) * .4; this.v *= .5; } } return null;
  }
  bump(b) { const dx = this.x - b.x, dz = this.z - b.z, l = Math.hypot(dx, dz) || 1; this.x += dx / l * .6; this.z += dz / l * .6; this.v *= -.2; return null; }
  jet(dt, i) {
    const D = this.def, T = D.thr, sp = this.v; this.thr = clamp(this.thr + (i.gas ? .6 : 0) * dt - (i.brake ? .85 : 0) * dt, 0, 1); this.pw = lerp(this.pw, .18 + .82 * this.thr, clamp(dt * 1.6, 0, 1)); const push = (this.pw - .18) / .82 * T, drag = T * (sp / D.vmax) ** 2; const g = this.floor(this.x, this.z); this.gy = g;
    if (this.land) {
      const tar = !!pavedAt(this.x, this.z) || ground(this.x, this.z).t === 1; let a = push - drag - (sp > .1 ? (tar ? .18 : 1.5) : 0); if (i.brake && this.thr < .03) a -= tar ? 12 : 7; this.v = Math.max(0, sp + a * dt); if (this.v < .15 && this.thr < .03) this.v = 0;
      this.vr = lerp(this.vr, -i.x * clamp(this.v * .10, 0, .62) / (1 + this.v * .035), clamp(dt * 6, 0, 1)); this.yaw += this.vr * dt; const s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.x += s * this.v * dt; this.z += c * this.v * dt; const f = ground(this.x + s * 5, this.z + c * 5).y, b = ground(this.x - s * 3, this.z - c * 3).y, sl = Math.atan2(f - b, 8), g2 = this.floor(this.x, this.z); if (this.water) return 'wasser'; if (sl > .42 && this.v > 9) return 'crash';
      const rot = this.v > D.vr * .8 ? clamp(i.y, 0, 1) * .19 : 0; this.pitch = lerp(this.pitch, sl + rot, clamp(dt * 3.2, 0, 1)); this.roll = lerp(this.roll, 0, clamp(dt * 6, 0, 1)); this.steer = -i.x * .4; this.vy = 0;
      if (g2 < this.y - 1.2 && this.v > D.vr * .7) { this.land = false; } else this.y = lerp(this.y, g2, clamp(dt * 16, 0, 1)); if (this.v > D.vr && this.pitch - sl > .07) { this.land = false; this.y = g2 + .1; return 'ab'; } return null;
    }
    const lift = Math.min(1, (sp / D.vs) ** 2), stall = 1 - lift; this.stall = sp < D.vs * 1.02; const rt = i.x * D.bank; this.roll += clamp(rt - this.roll, -dt * 2.1, dt * 2.1) * clamp(sp / D.vs, .3, 1); const pt = (i.y > 0 ? i.y * .62 : i.y * .55) - stall * .5; this.pitch += clamp(pt - this.pitch, -dt * .8, dt * .8); this.yaw -= G * Math.tan(clamp(this.roll, -1.2, 1.2)) / Math.max(sp, 35) * 1.6 * dt;
    this.v = Math.max(12, sp + (push - drag - G * .62 * Math.sin(this.pitch)) * dt); const ch = Math.cos(this.pitch) * this.v; this.vy = Math.sin(this.pitch) * this.v - stall * 13; this.x += Math.sin(this.yaw) * ch * dt; this.z += Math.cos(this.yaw) * ch * dt; this.y += this.vy * dt; if (this.y > 1500) { this.y = 1500; this.pitch = Math.min(this.pitch, 0); }
    const g2 = this.floor(this.x, this.z); this.gy = g2; if (this.y <= g2) { if (this.water) return 'wasser'; const s = Math.sin(this.yaw), c = Math.cos(this.yaw), rise = (ground(this.x + s * 6, this.z + c * 6).y - ground(this.x - s * 2, this.z - c * 2).y) / 8, sink = -this.vy + rise * ch; this.y = g2; if (sink > 11 || Math.abs(this.roll) > .5 || rise > .35) return 'crash'; this.land = true; this.vy = 0; this.hard = sink; if (sink > 5.5) this.v *= .85; return sink < 3 ? 'sanft' : 'hart'; } return null;
  }
  heli(dt, i) {
    const D = this.def; this.pw = Math.min(1, this.pw + dt * .42); const g = this.floor(this.x, this.z); this.gy = g; const h = this.y - g, ok = this.pw > .85; let want = !ok ? 0 : i.gas ? 12 : i.brake ? -10 : 0; if (want < 0) want = -Math.min(10, .7 + h * .5);
    if (!this.land && this.v > 12) { let m = -99; for (const t of [.6, 1.3, 2.2]) m = Math.max(m, ground(this.x + Math.sin(this.yaw) * this.v * t, this.z + Math.cos(this.yaw) * this.v * t).y); const c = this.y - m; if (c < 9) want = Math.max(want, Math.min(26, (9 - c) * 1.6)); } // hilft über Hügel
    if (this.land) { this.v = lerp(this.v, 0, clamp(dt * 6, 0, 1)); this.pitch = lerp(this.pitch, 0, clamp(dt * 5, 0, 1)); this.roll = lerp(this.roll, 0, clamp(dt * 5, 0, 1)); this.y = g; this.vy = 0; if (this.water) return 'wasser'; if (want > 0) { this.land = false; this.vy = 1; return 'ab'; } return null; }
    this.vy += clamp(want - this.vy, -14 * dt, (want > 12 ? 22 : 8) * dt); const vt = i.y > 0 ? i.y * D.vmax : i.y * 16, a = clamp((vt - this.v) * 1.1, -9, 8); this.v += a * dt; this.vr = lerp(this.vr, -i.x * lerp(1.35, .75, clamp(Math.abs(this.v) / D.vmax, 0, 1)), clamp(dt * 4, 0, 1)); this.yaw += this.vr * dt;
    this.pitch = lerp(this.pitch, -(this.v / D.vmax * .16 + a * .026), clamp(dt * 3.2, 0, 1)); this.roll = lerp(this.roll, i.x * (.06 + .42 * clamp(Math.abs(this.v) / D.vmax, 0, 1)), clamp(dt * 3, 0, 1)); this.x += Math.sin(this.yaw) * this.v * dt; this.z += Math.cos(this.yaw) * this.v * dt; this.y = Math.min(1200, this.y + this.vy * dt);
    const g2 = this.floor(this.x, this.z); this.gy = g2; if (this.y <= g2) { if (this.water) return 'wasser'; const sk = -this.vy; this.y = g2; if (Math.abs(this.v) > 24 || sk > 9.5) return 'crash'; if (Math.abs(this.v) > 6 || want > 0) { this.vy = Math.max(this.vy, 2.5); this.v *= .97; return null; } this.land = true; this.vy = 0; return sk < 3 ? 'sanft' : 'hart'; } return null;
  }
}
