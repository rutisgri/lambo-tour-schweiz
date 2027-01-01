// Fahrphysik (Arcade mit Reifenhaftung, Getriebe, Federung) und Kollision
import { ground, nearestRoad, lakeAt, roads, TR, walkY } from './world.js';
import { boxesAt } from './city.js';
import { size } from './bikes.js';
import { clamp, lerp } from './util.js';
const g1 = {}, w = [0, 0, 0, 0];
export class Vehicle {
  constructor(car, x, z, yaw) { this.setCar(car); this.x = x; this.z = z; this.yaw = yaw; this.y = ground(x, z, g1).y; this.vx = 0; this.vy = 0; this.r = 0; this.vv = 0; this.pitch = 0; this.roll = 0; this.steer = 0; this.gear = 1; this.rpm = 900; this.shift = 0; this.air = false; this.ax = 0; this.bp = 0; this.br = 0; this.slip = 0; this.hit = 0; this.dist = 0; }
  setCar(car) { this.car = car; this.def = car.def; const G = car.G; this.zf = G.wb[0]; this.zr = G.wb[1]; this.tr = G.tr[0]; this.L = this.zf - this.zr; this.top = this.def.top / 3.6; const two = this.two = this.def.two; Object.assign(this, { hl: undefined, rw: undefined, len: undefined, low: false }, two ? size(this.def) : {}); }
  get kmh() { return Math.abs(this.vx) * 3.6; }
  step(dt, inp, others, forest) {
    const D = this.def, tar = ground(this.x, this.z, g1).t === 1, gravel = !tar && this.surf === 'gravel', on = tar || this.surf === 'asphalt', mu = D.grip * (on ? 1.18 : gravel ? .55 : D.id === 'urus' ? .85 : .62) * (this.gripK || 1), g = 9.81;
    const sp = Math.abs(this.vx), dir = this.vx >= 0 ? 1 : -1;
    // Lenkung, auf zwei Rädern durch die Schräglage begrenzt
    const two = this.two, max = two ? Math.min(two === 'brett' ? .30 : .62, Math.atan(this.L * mu * g * .97 / Math.max(sp * sp, .1))) : lerp(.60, .055, Math.pow(clamp(sp / 75, 0, 1), .55)); const tgt = inp.steer * max; this.smax = max; const rate = dt * (two ? max * 3.4 + .1 : 2.6 - clamp(sp / 60, 0, 1) * 1.4); this.steer += clamp(tgt - this.steer, -rate, rate); if (two) this.steer = clamp(this.steer, -max - .03, max + .03); const hop = D.hop && inp.hand; if (D.hop) inp = { ...inp, hand: false };
    // Antrieb
    let thr = inp.gas, brk = inp.brake, rev = false; if (brk > 0 && this.vx < .6 && !thr) { rev = true; }
    if (thr > 0 && this.vx < -.5) { brk = 1; thr = 0; }
    const P = D.ps * 735.5 * .86 * (this.boost || 1), m = D.kg + 90; const drag = P / m / Math.pow(this.top, 3); let a = 0;
    if (thr && this.shift <= 0) a += Math.min(P / m / Math.max(sp, 6), g * Math.min(1.12, 28 / D.acc / g * 1.02) * (on ? 1 : .55)) * thr;
    if (rev) a -= this.vx > -11 ? 5 * brk : 0; else if (brk) a -= dir * Math.min(sp / dt, g * mu * .98 * brk);
    if (inp.hand) a -= dir * Math.min(sp / dt, g * .42);
    a -= dir * drag * sp * sp + dir * Math.min(sp / dt, on ? D.roll ?? .22 : (gravel ? 3 + sp * .13 : 1.6 + sp * .10) * (D.mud ?? 1)); if (!thr && !brk) a -= dir * Math.min(sp / dt, D.coast ?? .9);
    if (!this.air) a -= Math.sin(this.pitch) * g * -1 * -1; // Hangabtrieb: pitch>0 = Nase hoch
    if (this.air) a = -dir * drag * sp * sp;
    if (!this.air && thr > .1) { const v0 = (two === 'velo' || two === 'brett' ? on ? 3.2 : 2.5 : 3.6) * clamp(1.15 - Math.max(0, this.pitch), .3, 1); if (this.vx < v0) a = Math.max(a, .25 + 2 * (1 - Math.max(0, this.vx) / v0)); } // auf Schnee, Wiese und am Hang geht es mindestens im Schritttempo voran
    this.vx += a * dt; if (sp < .25 && !thr && !rev && Math.abs(this.pitch) < .25) this.vx = 0; this.ax = lerp(this.ax, a, clamp(dt * 7, 0, 1));
    // Gieren mit Haftgrenze
    const lim = mu * g / Math.max(sp, 3), want = this.vx / this.L * Math.tan(this.steer), hs = inp.hand && sp > 5; let r = clamp(want, -lim * (hs ? 1.7 : 1), lim * (hs ? 1.7 : 1)); if (!two && thr > .8 && sp > 6 && sp < 45 && Math.abs(want) > lim * .8) r *= 1.12;
    if (!this.air) this.r = lerp(this.r, r, clamp(dt * (hs ? 5 : 8.5), 0, 1)); this.yaw += this.r * dt;
    // Querschlupf: Geschwindigkeit bleibt träge, Reifen ziehen zurück
    this.vy -= this.r * this.vx * dt * (hs ? .55 : on ? .15 : .28); const pull = mu * g * (hs ? .45 : 1.4); this.vy -= clamp(this.vy * 5.5, -pull, pull) * dt; this.slip = Math.abs(this.vy) + (inp.hand && sp > 3 ? 1.5 : 0) + (brk > .9 && sp > 12 ? .8 : 0);
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw); // links = +x lokal
    this.x += (s * this.vx + c * this.vy) * dt; this.z += (c * this.vx - s * this.vy) * dt; this.dist += sp * dt;
    this.collide(others, forest, dt);
    // Fahrwerk
    const P4 = [[this.tr, this.zf], [-this.tr, this.zf], [this.tr, this.zr], [-this.tr, this.zr]]; for (let i = 0; i < 4; i++) { const wx = this.x + c * P4[i][0] + s * P4[i][1], wz = this.z - s * P4[i][0] + c * P4[i][1]; w[i] = ground(wx, wz, g1).y; if (two) w[i] += .04 + (g1.d > .1 && g1.d < 2.4 ? walkY(wx, wz) : 0); }
    const ty = (w[0] + w[1] + w[2] + w[3]) / 4, tp = Math.atan2((w[0] + w[1] - w[2] - w[3]) / 2, this.L), tr = Math.atan2((w[0] + w[2] - w[1] - w[3]) / 2, this.tr * 2);
    if (hop && !this.air && !this.hopped && sp > .8) { this.y = ty + .08; this.vv = D.hop; this.air = true; } this.hopped = hop;
    if (this.y > ty + .06 && this.vv > -40 && (this.air || this.vv - 9.81 * dt > (ty - this.py || 0) / dt + .8)) { this.air = true; this.vv -= 9.81 * dt; this.y += this.vv * dt; if (this.y <= ty) { this.y = ty; this.air = false; this.bump = Math.min(1, -this.vv * .08); this.vv = 0; } }
    else { this.air = false; const ny = lerp(this.y, ty, clamp(dt * 22, 0, 1)); this.vv = lerp(this.vv, (ny - this.y) / dt, clamp(dt * 12, 0, 1)); this.y = ny; }
    this.py = ty; const k = clamp(dt * (this.air ? 1.5 : 13), 0, 1); this.pitch = lerp(this.pitch, tp, k); if (two) { this.ln = lerp(this.ln || 0, this.air ? this.ln || 0 : -Math.atan(this.r * this.vx / g) * .92, clamp(dt * 7, 0, 1)); this.roll = this.ln; this.push = !this.air && inp.gas > .1 && this.vx > -.5 ? 1 : 0; } else this.roll = lerp(this.roll, tr, k);
    this.bp = lerp(this.bp, clamp(-this.ax * .0026, -.032, .036), clamp(dt * 6, 0, 1)); this.br = lerp(this.br, clamp(this.r * this.vx * .0030, -.045, .045), clamp(dt * 6, 0, 1));
    // Getriebe
    const G = D.gears, gt = q => Math.pow(q / G, 1.12) * this.top * 1.04; this.shift -= dt; const vr = sp / gt(this.gear); let rp = clamp(vr, 0, 1.02); if (this.shift <= 0) { if (vr > .97 && this.gear < G) { this.gear++; this.shift = .09; } else if (this.gear > 1 && sp < gt(this.gear - 1) * (thr > .5 ? .80 : .62)) { this.gear--; this.shift = .07; } }
    const idle = .11, tr2 = Math.max(idle + (thr && sp < 4 ? .35 * thr : 0), rp); this.rpm = lerp(this.rpm, tr2 * D.rpm, clamp(dt * 13, 0, 1)); this.thr = thr;
    if (!this.ug && lakeAt(this.x, this.z) != null && this.y < lakeAt(this.x, this.z) - .55) return 'wasser';
    return null;
  }
  collide(others, forest, dt) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.hit = Math.max(0, this.hit - dt * 3);
    const push = (nx, nz, d) => { this.x += nx * d; this.z += nz * d; const vX = s * this.vx + c * this.vy, vZ = c * this.vx - s * this.vy, vn = vX * nx + vZ * nz; if (vn < 0) { const e = -vn * 1.18, ax = vX + nx * e, az = vZ + nz * e, f = clamp(1 - Math.abs(vn) * .012, .55, 1); this.vx = (s * ax + c * az) * f; this.vy = (c * ax - s * az) * f; if (-vn > 2.5) { this.hit = Math.min(1, -vn / 14); this.hitNew = this.hit; } } };
    for (const o of this.two ? [this.zf + .12, 0, this.zr - .12] : [this.zf + .35, 0, this.zr - .35]) {
      let px = this.x + s * o, pz = this.z + c * o; const R = this.rw || .98;
      for (const b of boxesAt(px, pz)) { if (!b.ug !== !this.ug || this.y > b.y + (b.h || 99)) continue; const bc = Math.cos(b.r), bs = Math.sin(b.r), dx = px - b.x, dz = pz - b.z, u = bc * dx - bs * dz, v = bs * dx + bc * dz, hu = b.w / 2, hv = b.d / 2; if (Math.abs(u) > hu + R || Math.abs(v) > hv + R) continue; let nu, nv, d; const cu = clamp(u, -hu, hu), cv = clamp(v, -hv, hv); if (cu === u && cv === v) { const pu = hu - Math.abs(u), pv = hv - Math.abs(v); if (pu < pv) { nu = Math.sign(u); nv = 0; d = pu + R; } else { nu = 0; nv = Math.sign(v); d = pv + R; } } else { const l = Math.hypot(u - cu, v - cv); if (l > R) continue; nu = (u - cu) / l; nv = (v - cv) / l; d = R - l; } push(bc * nu + bs * nv, -bs * nu + bc * nv, d); px = this.x + s * o; pz = this.z + c * o; }
      const t = !this.ug && forest?.trunk(px, pz, R - .2); if (t) { const l = Math.hypot(px - t[0], pz - t[1]) || 1; push((px - t[0]) / l, (pz - t[1]) / l, R + .15 - l); }
      for (const q of others) { if (q.low || q.ped || Math.abs(q.x - px) + Math.abs(q.z - pz) > 14) continue; const qs = Math.sin(q.yaw), qc = Math.cos(q.yaw), hl = q.hl || 1.3; for (const e of [hl, 0, -hl]) { const dx = px - q.x - qs * e, dz = pz - q.z - qc * e, l = Math.hypot(dx, dz) || .01; if (l < R + (q.rw || .95)) { push(dx / l, dz / l, R + (q.rw || .95) - l); if (typeof q.bump === 'function') q.bump(this); px = this.x + s * o; pz = this.z + c * o; } } }
    }
    const n = this.ug ? null : nearestRoad(this.x, this.z, true); if (n && n.d < (n.r.wall ? 60 : n.r.hw + 2)) { const r = n.r, i = n.i, dx = r.X[i + 1] - r.X[i], dz = r.Z[i + 1] - r.Z[i], l = Math.hypot(dx, dz) || 1, rx = -dz / l, rz = dx / l, cx = lerp(r.X[i], r.X[i + 1], n.t), cz = lerp(r.Z[i], r.Z[i + 1], n.t), off = (this.x - cx) * rx + (this.z - cz) * rz, sd = off > 0 ? 1 : 0, hull = this.two ? .4 + Math.abs(s * rx + c * rz) * .6 : 1.0 + Math.abs(s * rx + c * rz) * 1.2, lm = (r.wall ? lerp(r.wall[sd][i], r.wall[sd][i + 1], n.t) : r.hw + .7) - hull; if (r.wall) { const g = (sd ? TR.gR : TR.gL)[(r.c0 + i) % TR.n]; this.surf = g > .3 && n.d > r.hw + 2 && n.d < r.hw + 2 + (r.wall[sd][i] - r.hw - 3.4) * g ? TR.run : null; } if ((r.wall || r.rail?.[sd][i]) && Math.abs(off) > lm && Math.abs(this.y - n.y) < 3) push(sd ? -rx : rx, sd ? -rz : rz, Math.abs(off) - lm); }
  }
  pose() { const c = this.car; if (this.two) { this.poseTwo(c); return; } c.root.position.set(this.x, this.y, this.z); c.root.rotation.set(-this.pitch, this.yaw, this.roll, 'YXZ'); c.body.rotation.set(this.bp, 0, this.br); c.body.position.y = -(this.bump || 0) * .06; if (this.bump) this.bump = Math.max(0, this.bump - .05); }
  poseTwo(c) { const brett = this.two === 'brett', L = this.roll; c.root.position.set(this.x, this.y, this.z); c.root.rotation.set(-this.pitch, this.yaw, brett ? L * .22 : L, 'YXZ'); this.lean = brett ? L * .72 : 0; c.body.rotation.set(brett && this.air ? clamp(-this.vv * .09, -.32, .22) : this.air ? -.10 : clamp(this.bp * 1.1, -.03, .03), 0, 0); c.body.position.y = 0; if (this.bump) this.bump = Math.max(0, this.bump - .05); }
  spin(dt) { if (this.two) { this.car.move(this, dt); return; } this.ang = ((this.ang || 0) + this.vx * dt / .35) % 6.2832; for (const [i, w] of this.car.wheels.entries()) { w.spin.rotation.x = this.ang; if (i < 2) w.steer.rotation.y = this.steer * 1.0; } this.car.steering.rotation.z = -this.steer * 5.5 * (1 - Math.min(.6, this.kmh / 400)); }
}
