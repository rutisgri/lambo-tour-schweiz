// Mitspieler auf der Schweizer Karte und Namensschilder
import * as THREE from 'three';
import { TR } from './world.js';
import { ALL, buildCar } from './cars.js';
import { Vehicle } from './vehicle.js';
import { chutePose } from './chute.js';
import { Person } from './actors.js';
import { addLod } from './race.js';
import { crew, clearCrew } from './bikes.js';
import { unpack } from './net.js';
import * as RW from './railway.js';
import { skiPose, kitOn, SnowFx } from './ski.js';
import { cab, floorY } from './lifts.js';
import { LINES } from './world.js';
import { clamp, lerp } from './util.js';
export const COL = ['#ff5a08', '#37b6ff', '#7be04f', '#e04fd0'];
export function nameTag(name, color) { const c = document.createElement('canvas'), g = c.getContext('2d'), F = '700 44px "Roboto Condensed","Arial Narrow",Arial,sans-serif'; g.font = F; const w = c.width = Math.ceil(g.measureText(name).width) + 44; c.height = 64; g.font = F; g.fillStyle = 'rgba(14,17,22,.78)'; g.beginPath(); g.roundRect(0, 0, w, 58, 14); g.fill(); g.fillStyle = color; g.fillRect(12, 12, 8, 34); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.fillText(name, 30, 31); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: true, depthWrite: false, toneMapped: false, fog: false })); s.userData.r = w / 64; s.renderOrder = 5; return s; }
export function placeTag(s, x, y, z, cam) { const d = Math.hypot(x - cam.x, z - cam.z), h = clamp(d * .034, .32, 7); s.visible = d < 600; s.position.set(x, y + h * .5, z); s.scale.set(h * s.userData.r, h, 1); }
export class Mates {
  constructor(scene, net) { this.scene = scene; this.net = net; this.m = new Map(); this.solids = []; this.cars = []; this.craft = []; }
  drop(id) { const e = this.m.get(id); if (!e) return; this.m.delete(id); clearCrew(e.car); this.scene.remove(e.car.root, e.person.root, e.tag); e.fx?.dispose(); for (const m of Object.values(e.car.mats)) m.dispose(); }
  update(dt, cam, night) {
    this.solids.length = this.cars.length = 0; if (TR || !this.net.on) { for (const id of [...this.m.keys()]) this.drop(id); return; }
    for (const id of [...this.m.keys()]) if (!this.net.players.has(id)) this.drop(id);
    for (const p of this.net.others) { let e = this.m.get(p.id); const s = p.w === '' && p.mot.age < 6000 ? p.mot.sample() : null; if (!s) { if (e) e.car.root.visible = e.person.root.visible = e.tag.visible = false; continue; }
      if (!e || e.id !== p.car || e.color !== p.color) { this.drop(p.id); const d0 = ALL.find(c => c.id === p.car), c0 = buildCar(d0, p.color), car = d0.two ? c0 : addLod(c0), col = COL[p.id % COL.length]; e = { id: p.car, color: p.color, car, v: new Vehicle(car, s[0], s[2], s[3]), person: new Person(p.look), look: p.look, tag: nameTag(p.name, col), col }; e.person.root.visible = false; this.scene.add(car.root, e.person.root, e.tag); this.m.set(p.id, e); }
      const d = Math.hypot(s[0] - cam.x, s[2] - cam.z); if (e.look !== p.look) { e.look = p.look; if (JSON.stringify(p.look) !== e.person.lk) e.person.setLook(p.look); } e.name = p.name; e.sp = s[4];
      if (p.ride >= 0) { e.car.root.visible = e.person.root.visible = false; e.at = null; p.mot.rail = false; const by = this.craft[this.net.players.get(p.ride)?.craft]; placeTag(e.tag, s[0], s[1] + (by ? by.def.top : 1.6) + Math.max(.5, d * .045), s[2], cam); if (p.ride === this.net.id) e.tag.visible = false; continue; }
      const a = this.craft[p.craft]; if (a) { if (a.by !== p.id) { a.next = null; a.free = 0; } e.car.root.visible = e.person.root.visible = false; p.mot.rail = !!a.def.train; if (a.def.train) { const q = Math.round(s[5]), t = Math.abs(s[5] - q) < .01 && p.pathOf === p.craft ? [p.path, p.path0].find(t => t?.q === q) : null; if (t) RW.put(a, { P: t.P, h: s[10], q }); Object.assign(a, { v: s[4], pw: s[8] / 1000, by: p.id }); e.at = { x: s[0], z: s[2] }; placeTag(e.tag, a.x, a.y + a.def.top, a.z, cam); e.tag.visible = d < 1500; continue; } Object.assign(a, { x: s[0], y: s[1], z: s[2], yaw: s[3], pitch: s[6], roll: s[7], pw: s[8] / 1000, air: s[10], v: s[4], by: p.id, seen: performance.now() }); e.at = { x: s[0], z: s[2] }; placeTag(e.tag, a.x, a.y + a.def.top, a.z, cam); e.tag.visible = d < 2500; continue; }
      const v = e.v; unpack(v, s); e.at = p.foot ? { x: p.foot[0], z: p.foot[2], yaw: p.foot[3] } : v; if (v.two) { v.push = s[10]; v.air = false; v.ax = 0; const on = !p.foot && p.craft !== -2; if (on) { v.pose(); v.spin(dt); } else { v.pose(); e.car.root.rotation.z = 0; e.car.parkedPose(); } if (d < 500) { const r = this.net.others.find(q => q.ride === p.id), mine = this.riding === p.id ? this.net.me() : null; crew(e.car, v, [on ? p.look : null, on ? (r || mine)?.look : null], Person, mine && this.eyes ? 1 : -1); } } else { v.pose(); v.spin(dt); } e.car.root.visible = d < 1100 && p.craft !== -2; e.car.far(d > 42); e.car.inner.visible = d < 24; e.car.mats.tail.emissiveIntensity = v.brk ? 4 : night > .1 ? 1.4 : .6; e.car.mats.drl.emissiveIntensity = p.foot ? .15 : night > .1 ? 3 : 1.3; if (p.craft !== -2) { this.solids.push(v); this.cars.push(v); }
      const q = e.person, f = p.foot; const df = f ? Math.hypot(f[0] - cam.x, f[2] - cam.z) : 0; q.root.visible = !!f && df < (f[5] ? 1500 : 400); if (f) { const k = clamp(dt * 10, 0, 1), jump = Math.hypot(q.x - f[0], q.z - f[2]) > (f[5] ? 30 : 6); q.x = jump ? f[0] : lerp(q.x, f[0], k); q.y = jump ? f[1] : lerp(q.y, f[1], k); q.z = jump ? f[2] : lerp(q.z, f[2], k); let a = (f[3] - q.yaw) % 6.2832; if (a > Math.PI) a -= 6.2832; if (a < -Math.PI) a += 6.2832; q.yaw += a * k; q.v = f[4]; q.ph += q.v * dt * 2.35; if (f[5] === 7) { if (q.kit) kitOn(q, false); q.root.visible = false; } else if (f[5] >= 3) this.ski(e, q, f, dt, night); else { if (q.kit) kitOn(q, false); e.fx?.update(null, dt); q.anim(); chutePose(q, f[5] || 0, dt); } if (!f[5]) this.solids.push({ x: q.x, z: q.z, yaw: 0, hl: .3, ped: 1 /* schiebt kein Fahrzeug weg */ }); }
      f ? placeTag(e.tag, q.x, q.y + (f[5] === 2 ? 7.8 : 2.05), q.z, cam) : placeTag(e.tag, v.x, v.y + (v.two ? 2.15 : 1.6), v.z, cam); }
  }
  // Skifahrer und Gäste in Gondel oder am Bügel; f: x, y, z, Richtung, Tempo, Art, Neigung oder Bahn, Haltung oder Nummer
  ski(e, q, f, dt, night) { const l = LINES[f[6]]; e.lift = null; if ((f[5] === 4 || f[5] === 5) && l && f[7] < l.N) { const o = cab(l, f[7] | 0, e.lo ||= {}); q.x = o.x; q.z = o.z; q.yaw = o.yaw; q.y = f[5] === 5 ? o.y - 3.98 : floorY(o.x, o.z); if (f[5] === 5) { kitOn(q, false); q.v = 0; q.anim(); } else skiPose(q, { x: q.x, y: q.y, z: q.z, yaw: q.yaw, pitch: -Math.atan((floorY(q.x + Math.sin(q.yaw), q.z + Math.cos(q.yaw)) - q.y)), lift: 1 }, dt); e.lift = { l, i: f[7] | 0, x: q.x, y: q.y, z: q.z, yaw: q.yaw }; e.fx?.update(null, dt); return; }
    if (f[5] !== 3) { kitOn(q, false); q.v = 0; q.anim(); return; } const s = Math.sin(q.yaw), c = Math.cos(q.yaw), k = clamp(dt * 9, 0, 1), P = f[7] | 0, pi = -Math.atan((floorY(q.x + s, q.z + c) - floorY(q.x - s, q.z - c)) / 2); e.sl = lerp(e.sl || 0, f[6], k); e.pi = lerp(e.pi || 0, pi, k); e.ph = (e.ph || 0) + dt * 5; const S = { x: q.x, y: P === 3 ? q.y : Math.max(q.y, floorY(q.x, q.z)), z: q.z, yaw: q.yaw, pitch: e.pi, lean: e.sl, tuck: P === 1 ? 1 : 0, plow: P === 2 ? 1 : 0, fly: P === 3, fall: P === 4, push: P === 5 ? 1 : 0, ph: e.ph, sp: f[4], slip: 0 }; skiPose(q, S, dt); (e.fx ||= new SnowFx(this.scene)).update(S, dt, night); }
  lifts() { const o = []; for (const [id, e] of this.m) if (e.lift && this.net.players.get(id)?.foot?.[5] >= 4) o.push({ id, ...e.lift }); return o; }
  get dots() { return [...this.m].filter(([, e]) => e.at && e.car.root).map(([id, e]) => ({ id, x: e.at.x, z: e.at.z, mc: e.col, name: e.name })); }
}
