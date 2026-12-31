// Rennen: Gegner, Runden, Zeiten, Rangliste
import * as THREE from 'three';
import { TR, trackAt, ground } from './world.js';
import { Vehicle } from './vehicle.js';
import { CARS, RACERS, ALL, buildCar } from './cars.js';
import { crew } from './bikes.js';
import { Person } from './actors.js';
import { cleanLook } from './figure.js';
import { profile, lapTime } from './line.js';
import { GRID } from './track.js';
import { $ } from './ui.js';
import { clamp, lerp, rng } from './util.js';
import { unpack } from './net.js';
export const LEVEL = { leicht: { name: 'Leicht', pace: .76, boost: .82 }, mittel: { name: 'Mittel', pace: .86, boost: .96 }, schwer: { name: 'Schwer', pace: .95, boost: 1.06 } };
const NAMES = ['Keller', 'Rossi', 'Dubois', 'Moser', 'Bianchi', 'Weber', 'Favre', 'Steiner', 'Brunner'];
export const fmt = t => { if (t == null || !isFinite(t)) return '–:––.–––'; const ms = Math.round(t * 1000), m = ms / 60000 | 0; return `${m}:${String((ms - m * 60000) / 1000 | 0).padStart(2, '0')}.${String(ms % 1000).padStart(3, '0')}`; };

/* einfaches Fernmodell: Punkte auf ein Raster zusammenziehen, entartete Dreiecke weglassen */
const lodCache = new Map();
export function coarse(geo, c) {
  const p = geo.attributes.position, nn = geo.attributes.normal, cc = geo.attributes.color, ix = geo.index, m = new Map(), P = [], N = [], K = [], C = [], I = [], id = new Int32Array(p.count);
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = nn.getX(i), b = nn.getY(i), d = nn.getZ(i), dom = Math.abs(a) > Math.abs(b) && Math.abs(a) > Math.abs(d) ? (a > 0 ? 0 : 1) : Math.abs(b) > Math.abs(d) ? (b > 0 ? 2 : 3) : d > 0 ? 4 : 5; const k = Math.round(x / c) + 200 + (Math.round(y / c) + 200) * 512 + (Math.round(z / c) + 200) * 262144 + dom * 134217728 * 2; let q = m.get(k); if (q === undefined) { m.set(k, q = K.length); P.push(0, 0, 0); N.push(0, 0, 0); C.push(0, 0, 0); K.push(0); } P[q * 3] += x; P[q * 3 + 1] += y; P[q * 3 + 2] += z; N[q * 3] += a; N[q * 3 + 1] += b; N[q * 3 + 2] += d; if (cc) { C[q * 3] += cc.getX(i); C[q * 3 + 1] += cc.getY(i); C[q * 3 + 2] += cc.getZ(i); } K[q]++; id[i] = q; }
  for (let i = 0; i < K.length; i++) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; for (let j = 0; j < 3; j++) { P[i * 3 + j] /= K[i]; N[i * 3 + j] /= l; C[i * 3 + j] /= K[i]; } }
  const T = ix ? ix.count : p.count, at = i => id[ix ? ix.getX(i) : i]; for (let i = 0; i < T; i += 3) { const a = at(i), b = at(i + 1), d = at(i + 2); if (a !== b && b !== d && a !== d) I.push(a, b, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); if (cc) g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
export function addLod(car) { // near/far umschaltbar über car.far(bool)
  let L = lodCache.get(car.def.id); const near = car.root.children.slice(); if (!L) { L = []; car.root.updateMatrixWorld(true); const inv = car.root.matrixWorld.clone().invert(); const seen = o => { for (let q = o; q && q !== car.root; q = q.parent) if (q === car.inner) return false; return true; }; car.root.traverse(o => { if (!o.isMesh || !seen(o)) return; const wheel = !car.body.getObjectById(o.id); L.push([coarse(o.geometry, wheel ? .13 : .085), inv.clone().multiply(o.matrixWorld), Object.keys(car.mats).find(k => car.mats[k] === o.material) || o.material]); }); lodCache.set(car.def.id, L); }
  const g = new THREE.Group(); for (const [geo, m, mat] of L) { const e = new THREE.Mesh(geo, typeof mat === 'string' ? car.mats[mat] : mat); e.matrixAutoUpdate = false; e.matrix.copy(m); g.add(e); } g.visible = false; car.root.add(g); car.far = f => { if (car.isFar === f) return; car.isFar = f; g.visible = f; for (const o of near) o.visible = !f; }; car.lodTris = L.reduce((s, q) => s + q[0].index.count / 3, 0); return car;
}

export class Racer { // Fahrer: Position auf der Strecke, Fahrhilfe für Computerautos
  constructor(name, veh, me) { this.name = name; this.veh = veh; this.me = me; this.prog = 0; this.idx = 0; this.lat = 0; this.fr = 0; this.sh = 0; this.want = 0; this.lapStart = 0; this.last = null; this.best = null; this.done = null; this.laps = 0; this.stuck = 0; this.wild = Math.random(); }
  place(s, off) { const o = {}; trackAt(s, off, o); const v = this.veh; v.x = o.x; v.z = o.z; v.yaw = o.yaw; v.y = ground(o.x, o.z).y; v.vx = v.vy = v.r = v.vv = 0; v.steer = 0; v.gear = 1; this.idx = o.i; this.prog = s / TR.ds; this.locate(true); }
  locate(init) { const n = TR.n, v = this.veh; let b = this.idx, bd = 1e12; const R = init ? 30 : 9; for (let j = -R; j <= R + 6; j++) { const i = (this.idx + j + n) % n, dx = v.x - TR.X[i], dz = v.z - TR.Z[i], d = dx * dx + dz * dz; if (d < bd) { bd = d; b = i; } } const dx = v.x - TR.X[b], dz = v.z - TR.Z[b]; let d = b - this.idx; if (d > n / 2) d -= n; if (d < -n / 2) d += n; const f = clamp((dx * TR.tx[b] + dz * TR.tz[b]) / TR.ds, -.5, .5); if (!init) this.prog += d + f - this.fr; this.idx = b; this.fr = f; this.lat = -dx * TR.tz[b] + dz * TR.tx[b]; }
  get s() { return (this.idx + this.fr) * TR.ds; }
  drive(dt, all, pace) {
    const v = this.veh, sp = Math.max(0, v.vx), Ld = 5.5 + sp * .40, n = TR.n, hw = TR.hw, L = TR.len, o = Racer.o ||= {}, inp = this.inp ||= { steer: 0, gas: 0, brake: 0, hand: false };
    const u = this.idx + this.fr + Ld / TR.ds, i0 = Math.floor(u) % n, i1 = (i0 + 1) % n, ideal = lerp(TR.off[i0], TR.off[i1], u - Math.floor(u)); let vt = this.prof[Math.floor(this.idx + this.fr + sp * .10 / TR.ds + 1) % n] * pace, shift = 0, busy = false;
    for (const q of all) { if (q === this || q.gone) continue; let gap = (q.prog - this.prog) * TR.ds; gap -= Math.round(gap / L) * L; const qv = q.veh.vx, dl = q.lat - this.lat; if (gap < -6.5 || gap > 9 + Math.max(4, sp - qv + 4) * 2.4) continue;
      const side = q === this.pass ? this.side : (ideal < q.lat ? hw + q.lat - 1.2 > 2.5 ? -1 : 1 : hw - q.lat - 1.2 > 2.5 ? 1 : -1);
      if (gap > 4.6) { if (sp > qv - 1.5 && Math.abs(dl) < 3 && !busy) { this.pass = q; this.side = side; shift = q.lat + side * 2.75 - ideal; busy = true; } if (Math.abs(dl) < 2.05 && gap < 5.6 + Math.max(0, sp - qv) * .85) vt = Math.min(vt, qv - (gap < 6 ? 1.5 : 0)); }
      else if (Math.abs(dl) < 2.7) { shift = q.lat - (dl > 0 ? 1 : -1) * 2.65 - ideal; busy = true; } }
    if (!busy) this.pass = null; this.want = lerp(this.want, shift, clamp(dt * (busy ? 3.2 : .9), 0, 1));
    const lat = clamp(ideal + this.want, -hw + 1.25, hw - 1.25), extra = Math.abs(lat - ideal); vt *= 1 - clamp(extra * Math.abs(TR.kr[this.idx]) * 3.2, 0, .14); if (Math.abs(this.lat) > hw + .5) vt = Math.min(vt, 24);
    trackAt((this.idx + this.fr) * TR.ds + Ld, lat, o); let e = Math.atan2(o.x - v.x, o.z - v.z) - v.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); const max = v.two ? v.smax || .5 : lerp(.60, .055, Math.pow(clamp(sp / 75, 0, 1), .55)); inp.steer = clamp(Math.atan(2 * v.L * Math.sin(e) / Ld) * 1.12 / max, -1, 1);
    const d = vt - sp; inp.gas = d > 0 ? clamp(d * .7 + .15, 0, 1) : 0; inp.brake = d < -.8 ? clamp(-d / 3.5, .15, 1) : 0; return inp;
  }
}

// Startaufstellung: Computerautos vorne, Mitspieler dahinter
export function makeGrid(set, def, humans = []) { const r = Math.random, mix = L => { for (let i = L.length - 1; i > 0; i--) { const j = r() * (i + 1) | 0;[L[i], L[j]] = [L[j], L[i]]; } return L; }, C = mix(CARS.map(c => c.id).filter(i => i !== def.id && (i !== 'urus' || def.id === 'urus'))), B = mix(RACERS.filter(c => c.two).map(c => c.id)), ids = set.field === 'auto' ? C : set.field === 'moto' ? B : C.flatMap((c, i) => B[i] ? r() < .5 ? [c, B[i]] : [B[i], c] : [c]); const names = NAMES.slice().sort(() => r() - .5), kinds = Math.min(set.kinds || 4, set.n, ids.length), g = []; for (let i = 0; i < set.n; i++) { const d = RACERS.find(c => c.id === ids[i % kinds]); g.push({ i: 100 + i, ai: 1, name: names[i], car: d.id, color: i < kinds ? d.colors[0] : d.colors[(1 + (i / kinds | 0)) % d.colors.length], k: .985 + r() * .03 }); } for (const h of humans.slice().sort(() => r() - .5)) g.push({ i: h.id, name: h.name, car: RACERS.some(c => c.id === h.car) ? h.car : 'sto', color: h.color }); return g; }
export class Race {
  constructor(scene, veh, set) {
    const grid = set.grid || makeGrid(set, veh.def); Object.assign(this, { scene, set, phase: 'warten', t: 0, laps: set.laps, race: grid.length > 0 }); this.lv = LEVEL[set.lv] || LEVEL.mittel; const lv = this.lv, me = this.me = new Racer('Du', veh, true); me.i = set.me ?? 0; this.all = [];
    const strong = ALL.find(c => c.id === set.lead) || veh.def, power = strong.ps / (strong.kg + 90);
    grid.forEach((e, k) => { if (!e.ai && e.i === me.i) { this.all.push(me); return; } const def = RACERS.find(c => c.id === e.car), c0 = buildCar(def, e.color), car = def.two ? c0 : addLod(c0); scene.add(car.root); const v = new Vehicle(car, 0, 0, 0), c = new Racer(e.name, v); c.i = e.i; c.color = e.color; c.human = !e.ai; if (def.two) c.look = e.ai ? cleanLook({ top: 'anzug', topC: e.color, hat: 'helm', hatC: ['#f0efea', '#f2c314', '#1d2430', '#2262c4', '#f07d12', '#2f8a3c', '#e06a9c'][k % 7] }) : cleanLook(set.look?.(e)); c.src = set.source?.(e); if (e.ai) { v.boost = clamp(power * lv.boost / (def.ps / (def.kg + 90)) * e.k, .45, def.two ? 3.6 : 2.2); v.gripK = clamp(strong.grip / def.grip, .9, 1.12); if (!c.src) { const sk = lv.pace * (1 - k * .011) * e.k; c.skill = 1; c.prof = profile(def, v.boost, strong.grip * 1.18 * sk * sk, Math.max(def.top, strong.top) / 3.6); } } this.all.push(c); });
    if (!this.all.includes(me)) this.all.push(me);
    me.prof = profile(veh.def); me.color = '#' + veh.car.mats.paint.color.getHexString(); this.grid(); this.best = set.best || null;
  }
  grid() { for (const c of this.all) if (c.src) c.src.b.length = 0; this.all.forEach((c, i) => { const g = GRID(i); c.place(g.s, g.off); c.lapStart = 0; c.last = c.best = c.done = null; c.laps = 0; c.sh = c.want = 0; c.veh.pose(); }); this.phase = 'warten'; this.t = 0; this.wrong = 0; this.lights(0); }
  start(d) { if (this.phase !== 'warten') return; this.phase = 'ampel'; this.t = 0; this.go = d || this.delay(); }
  delay() { return 5 + .6 + Math.random() * 1.2; }
  lights(k) { this.lit = k; for (const [i, m] of (this.lamps || []).entries()) m.emissiveIntensity = i < k ? 6 : 0; }
  order() { return this.all.slice().sort((a, b) => a.done != null && b.done != null ? a.done - b.done : a.done != null ? -1 : b.done != null ? 1 : a.gone !== b.gone ? (a.gone ? 1 : -1) : b.prog - a.prog); }
  others() { return this.others_ ||= this.all.filter(c => !c.me).map(c => c.veh); }
  update(dt, ev) { // Computerautos, Ampel, Runden
    this.t += dt; if (this.phase === 'ampel') { const k = Math.min(5, Math.floor(this.t)); if (k !== this.lit && this.t < this.go) { this.lights(k); if (k) ev.beep(false); } if (this.t >= this.go) { this.lights(0); this.phase = 'rennen'; this.t = 0; ev.beep(true); ev.go(); } }
    const run = this.phase === 'rennen' || this.phase === 'ziel', me = this.me, S = Math.max(1, Math.ceil(dt / .017)), vs = this.vs ||= this.all.map(c => c.veh);
    for (const c of this.all) { const v = c.veh; if (c.gone) continue; if (c.me) { c.locate(); } else if (c.src) { const p = c.src.sample(); if (p) { unpack(v, p); c.prog = p[10]; const n = TR.n, i = ((Math.round(c.prog) % n) + n) % n; c.idx = i; c.fr = c.prog - Math.round(c.prog); c.lat = -(v.x - TR.X[i]) * TR.tz[i] + (v.z - TR.Z[i]) * TR.tx[i]; c.laps = Math.max(c.laps, Math.floor(c.prog / n) + 1); } continue; } else {
        const far = !this.all.some(q => (q.me || q.human) && !q.gone && Math.hypot(v.x - q.veh.x, v.z - q.veh.z) < 420); if (!run) { v.vx = 0; continue; } const lead = (me.prog - c.prog) * TR.ds, rb = this.race && !this.set.net && me.done == null ? clamp(lead / 420, -1, 1) * (this.lv.pace > .9 ? .025 : .055) : 0, pace = c.done != null ? .6 : c.skill * (1 + rb);
        if (far) { const o = Race.o ||= {}, vt = c.prof[(c.idx + 1) % TR.n] * pace; v.vx += clamp(vt - v.vx, -14 * dt, 9 * dt); const s = c.s + v.vx * dt, i = c.idx; trackAt(s, lerp(c.lat, TR.off[i], clamp(dt * 2, 0, 1)), o); v.x = o.x; v.z = o.z; v.yaw = o.yaw; v.y = o.y; v.vy = v.r = v.vv = 0; v.py = o.y; c.locate(); }
        else { const inp = c.drive(dt, this.all, pace), near = vs.filter(q => q !== v && Math.abs(q.x - v.x) + Math.abs(q.z - v.z) < 16); for (let k = 0; k < S; k++) v.step(dt / S, inp, near, null); c.locate(); c.stuck = v.vx < 2 ? c.stuck + dt : 0; if (c.stuck > 4 && !near.length) { const p = c.prog; c.place(c.s, TR.off[c.idx]); c.prog = p; c.stuck = 0; } } }
      if (run && c.done == null) { const L = Math.floor(c.prog / TR.n) + 1; if (L > c.laps) { if (c.laps > 0 || L > 1) { const t = this.t - c.lapStart; c.last = t; if (c.best == null || t < c.best) c.best = t; c.lapStart = this.t; if (c.me) { const rec = this.best == null || t < this.best; if (rec) this.best = t; ev.lap(t, rec, L); } } c.laps = L; if (L > this.laps && this.race) { c.done = this.t; ev.done?.(c); if (c.me) { this.phase = 'ziel'; ev.finish(this.order()); } } } } }
    if (run) { const v = me.veh, i = me.idx, f = Math.sin(v.yaw) * TR.tx[i] + Math.cos(v.yaw) * TR.tz[i]; this.wrong = f * v.vx < -4 ? this.wrong + dt : 0; }
  }
  view(cam, dt) { for (const c of this.all) { const v = c.veh; if (c.me) continue; if (c.gone) { v.car.root.visible = false; continue; } const d = Math.hypot(v.x - cam.x, v.z - cam.z); v.car.root.visible = d < 1100; if (d > 1100) continue; v.pose(); v.spin(dt); v.car.far(d > 42); if (v.two) { if (c.inp) v.push = c.inp.gas > .1 ? 1 : 0; crew(v.car, v, [d < 420 ? c.look : null, null], Person); } v.car.inner.visible = d < 16; v.car.mats.tail.emissiveIntensity = c.inp?.brake > .1 || v.brk ? 4 : .6; } }
  reset() { const m = this.me, p = m.prog; m.place(m.s, clamp(TR.off[m.idx], -TR.hw + 2, TR.hw - 2)); m.prog = p; }
  results() { const t = this.t; return this.order().map((c, i) => ({ pos: i + 1, name: c.name, car: c.veh.def.name, me: c.me, best: c.best, open: c.done == null, gone: c.gone, time: c.done ?? t + (this.laps * TR.n - c.prog) * TR.ds / Math.max(20, c.prog * TR.ds / Math.max(1, t)) })).sort((a, b) => a.time - b.time).map((c, i) => ({ ...c, pos: i + 1 })); }
  hud() { const m = this.me, o = this.order(), p = o.indexOf(m) + 1, T = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; }; T('rPos', this.race ? `${p}/${o.length}` : 'Training'); T('rLap', this.race ? `Runde ${clamp(m.laps, 1, this.laps)}/${this.laps}` : `Runde ${Math.max(1, m.laps)}`); T('rCur', this.phase === 'rennen' && m.laps > 0 ? fmt(this.t - m.lapStart) : fmt(m.done != null ? m.last : 0)); T('rLast', 'Letzte ' + fmt(m.last)); T('rBest', 'Beste ' + fmt(this.best)); const L = $('rList'); if (this.race) { while (L.children.length < o.length) { const d = document.createElement('div'); d.append(document.createElement('i'), document.createElement('span'), document.createElement('b')); L.append(d); } o.forEach((c, i) => { const d = L.children[i], g = (c.prog - m.prog) * TR.ds, s = c === m ? '' : c.gone ? 'weg' : (g > 0 ? '+' : '−') + Math.abs(g).toFixed(0) + ' m'; const w0 = clamp(p - 3, 0, Math.max(0, o.length - 5)); d.className = c === m ? 'me' : i < w0 || i > w0 + 4 ? 'off' : ''; const [x, y, z] = d.children; x.style.background = c.color; if (y.textContent !== `${i + 1} ${c.name}`) y.textContent = `${i + 1} ${c.name}`; if (z.textContent !== s) z.textContent = s; }); } $('rWrong').hidden = !(this.wrong > 1.2); }
}
export { lapTime };
