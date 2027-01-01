// Fallschirmsprung: freier Fall, lenkbarer Gleitschirm, Landung
import * as THREE from 'three';
import { ground, lakeAt, SIZE } from './world.js';
import { roof } from './munotgeo.js';
import { clamp, lerp } from './util.js';
export class Chute {
  constructor(x, y, z, yaw, v, vy) { this.x = x; this.y = y; this.z = z; this.yaw = yaw; this.v = v; this.vy = vy; this.open = false; this.k = 0; this.t = 0; this.roll = 0; this.pitch = 0; this.low = y - this.floor() < 140; this.def = { heli: false, vs: 0 }; }
  floor() { const w = lakeAt(this.x, this.z), g = roof(this.x, this.z) ?? ground(this.x, this.z).y; this.water = w != null && w > g; return this.water ? w : g; }
  get air() { return this.y - this.gy; }
  get kmh() { return Math.hypot(this.v, this.vy) * 3.6; }
  get state() { return this.open ? 2 : 1; }
  get label() { return this.open ? 'Fallschirm offen' : 'freier Fall'; }
  pull() { if (this.open) return false; this.open = true; return true; }
  step(dt, i) { // Rückgabe: 'offen', 'land', 'wasser' oder null
    this.t += dt; this.gy = this.floor(); let ev = null; if (!this.open && (this.air < 95 || this.low && this.t > .5)) { this.open = true; ev = 'offen'; }
    if (this.open) this.k = Math.min(1, this.k + dt * 1.3); const o = this.k, fast = clamp(i.y, 0, 1), slow = clamp(-i.y, 0, 1), sink = lerp(48, 6 + fast * 7 - slow * 2.4, o), fwd = lerp(clamp(6 + i.y * 9, 0, 15), 10 + fast * 8 - slow * 5, o);
    this.vy += clamp(-sink - this.vy, -9.81 * dt, (o > 0 ? 34 : 9) * dt); this.v = lerp(this.v, fwd, clamp(dt * lerp(.5, 1.6, o), 0, 1)); this.yaw -= i.x * lerp(1.1, .95, o) * dt; this.roll = lerp(this.roll, i.x * .42 * o, clamp(dt * 3, 0, 1)); this.pitch = lerp(this.pitch, o > .5 ? .06 + fast * .12 : -1.25, clamp(dt * 2.6, 0, 1));
    this.x = clamp(this.x + Math.sin(this.yaw) * this.v * dt, SIZE.x0 + 60, SIZE.x1 - 60); this.z = clamp(this.z + Math.cos(this.yaw) * this.v * dt, SIZE.z0 + 60, SIZE.z1 - 60); this.y += this.vy * dt; this.gy = this.floor();
    if (this.y <= this.gy) { this.y = this.gy; return this.water ? 'wasser' : 'land'; } return ev;
  }
}
let kit; function canopy() { if (!kit) { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 160; const g = cv.getContext('2d'); for (let i = 0; i < 9; i++) { g.fillStyle = i === 4 || i % 2 === 0 ? '#d5121a' : '#f3f3ef'; g.fillRect(i * 512 / 9, 0, 57, 160); } g.fillStyle = '#d5121a'; g.fillRect(170, 0, 171, 160); g.fillStyle = '#fff'; g.fillRect(241, 34, 30, 92); g.fillRect(210, 65, 92, 30); g.fillStyle = 'rgba(0,0,0,.16)'; for (let i = 1; i < 9; i++) g.fillRect(i * 512 / 9 - 1, 0, 2, 160); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const N = 27, p = [], u = [], ix = [], at = (s, c, y) => { const a = (s - .5) * 1.75, R = 4.6; return [Math.sin(a) * R, 2.6 + Math.cos(a) * R + y, 1.45 - c * 2.9]; }; const bulge = s => .10 * Math.abs(Math.sin(s * 9 * Math.PI)); for (const top of [1, 0]) for (let i = 0; i <= N; i++) for (const c of [0, .12, .35, .7, 1]) { const s = i / N, th = top ? (.06 + .42 * Math.sqrt(c) * (1 - c) * 1.6 + bulge(s) * (1 - c)) : -.05; p.push(...at(s, c, th)); u.push(s, 1 - c); } for (let k = 0; k < 2; k++) for (let i = 0; i < N; i++) for (let j = 0; j < 4; j++) { const a = k * (N + 1) * 5 + i * 5 + j; ix.push(a, a + 1, a + 5, a + 1, a + 6, a + 5); }
    const cg = new THREE.BufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); cg.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); cg.setIndex(ix); cg.computeVertexNormals(); const l = []; for (let i = 0; i <= 9; i++) for (const c of [.08, .5, .92]) l.push(...at(i / 9, c, -.03), i < 5 ? -.2 : .2, 1.62, 0); const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(l, 3));
    kit = { cg, lg, cm: new THREE.MeshStandardMaterial({ map: t, roughness: .7, side: 2 }), lm: new THREE.LineBasicMaterial({ color: '#d8d8d8' }) }; }
  const o = new THREE.Group(), m = new THREE.Mesh(kit.cg, kit.cm); m.castShadow = true; o.add(m, new THREE.LineSegments(kit.lg, kit.lm)); return o; }
// Haltung der Figur; state 0 = am Boden, 1 = freier Fall, 2 = Schirm offen
export function chutePose(q, state, dt, roll = 0) {
  const r = q.root; if (!state) { if (q.sail) q.sail.visible = false; if (q.sk) { r.rotation.set(0, q.yaw, 0); q.sk = 0; q.fall = 0; } return; }
  r.rotation.order = 'YXZ'; if (!q.sail) { q.sail = canopy(); r.add(q.sail); } q.sk = Math.max(.02, lerp(q.sk || 0, state === 2 ? 1 : 0, clamp(dt * 2.6, 0, 1))); q.fall = lerp(q.fall || 0, state === 1 ? 1 : 0, clamp(dt * 3, 0, 1)); const f = q.fall, k = q.sk; q.sail.visible = state === 2; q.sail.scale.set(k, .4 + .6 * k, k); r.position.set(q.x, q.y + f * .3, q.z); r.rotation.set(1.3 * f, q.yaw, roll);
  q.hips.rotation.x = 0; for (const [i, s] of [[0, 1], [1, -1]]) { q.arms[i][0].rotation.set(lerp(-2.75, -.5, f), 0, s * lerp(.12, 1.35, f)); q.arms[i][1].rotation.x = lerp(-.25, -.9, f); q.legs[i][0].rotation.set(lerp(-.22, .15, f), 0, s * .22 * f); q.legs[i][1].rotation.x = lerp(.35, .9, f); }
}
