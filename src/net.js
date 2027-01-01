// Spiel im WLAN: ein Gastgeber, bis zu drei Mitspieler. Die Verbindung selbst liegt in der App (window.LAN, siehe Lan.java) und bleibt beim Neuladen bestehen.
import { ALL } from './cars.js';
import { cleanLook } from './figure.js';
import { JOB, TR } from './world.js';
import { clamp, lerp } from './util.js';
import { swapTrain } from './railway.js';
export const PROTO = 30, MAXP = 4;
const num = (v, a, b) => typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : 0, okCar = c => ALL.some(q => q.id === c) ? c : 'sto', okCol = c => /^#[0-9a-f]{6}$/i.test(c) ? c : '#1583c9', okName = s => String(s ?? '').replace(/[\p{C}<>]/gu, '').trim().slice(0, 16) || 'Gast';
const person = p => ({ id: num(p?.id, 0, 1e6) | 0, name: okName(p?.name), car: okCar(p?.car), color: okCol(p?.color), look: cleanLook(p?.look) });
const ang = (a, b, t) => { let d = (b - a) % 6.283185; if (d > Math.PI) d -= 6.283185; if (d < -Math.PI) d += 6.283185; return a + d * t; };
export const F = { x: 0, y: 1, z: 2, yaw: 3, vx: 4, steer: 5, pitch: 6, roll: 7, rpm: 8, brk: 9, prog: 10 };

export class Motion { // Bewegung eines entfernten Autos: 110 ms zurückversetzt zwischen zwei Meldungen
  constructor() { this.b = []; this.off = null; this.out = new Float64Array(11); }
  push(t, v) { const now = performance.now(), d = now - t, L = this.b[this.b.length - 1]; if (L && t <= L.t) { if (L.t - t < 3000) return; this.b.length = 0; this.off = null; } if (this.off == null || d < this.off || Math.abs(d - this.off) > 3000) this.off = d; else this.off += (d - this.off) * .004; const a = new Float64Array(11); for (let i = 0; i < 11; i++) a[i] = num(v[i], -1e7, 1e7); this.b.push({ t, a }); if (this.b.length > 24) this.b.shift(); }
  get age() { const L = this.b[this.b.length - 1]; return L ? performance.now() - this.off - L.t : 1e9; }
  sample() {
    const b = this.b, n = b.length, o = this.out; if (!n) return null; const t = performance.now() - this.off - 110, L = b[n - 1];
    if (t >= L.t || n === 1) { o.set(L.a); const e = clamp(t - L.t, 0, 260) / 1000, d = L.a[4] * e; o[0] += Math.sin(L.a[3]) * d; o[2] += Math.cos(L.a[3]) * d; if (TR) o[10] += d / TR.ds; else if (this.rail) o[10] += d; return o; }
    let i = n - 2; while (i > 0 && b[i].t > t) i--; const p = b[i], q = b[i + 1], k = clamp((t - p.t) / (q.t - p.t || 1), 0, 1); if (Math.hypot(q.a[0] - p.a[0], q.a[2] - p.a[2]) > 30) { o.set(q.a); return o; }
    for (let j = 0; j < 11; j++) o[j] = j === 3 ? ang(p.a[3], q.a[3], k) : lerp(p.a[j], q.a[j], k); return o;
  }
}
export const pack = (v, prog = 0) => [+v.x.toFixed(2), +v.y.toFixed(2), +v.z.toFixed(2), +v.yaw.toFixed(3), +v.vx.toFixed(2), +v.steer.toFixed(3), +v.pitch.toFixed(3), +v.roll.toFixed(3), Math.round(v.rpm), v.brk ? 1 : 0, +prog.toFixed(3)];
export function unpack(v, p) { v.x = p[0]; v.y = p[1]; v.z = p[2]; v.yaw = p[3]; v.vx = p[4]; v.steer = p[5]; v.pitch = p[6]; v.roll = p[7]; v.rpm = p[8]; v.brk = p[9] > .5; }

class Net {
  constructor() { this.L = window.LAN; this.on = false; this.host = false; this.id = 0; this.players = new Map(); this.found = new Map(); this.swaps = []; this.ready = new Set(); this.cb = {}; this.state = ''; this.world = TR ? TR.id : ''; this.last = 0; this.cop = null; this.ai = new Map(); this.look = null; this.path = null; this.pc = 0; }
  get can() { return !!this.L; }
  get list() { return [...this.players.values()]; }
  get others() { return this.list.filter(p => p.id !== this.id); }
  me() { return this.players.get(this.id); }
  fire(k, ...a) { this.cb[k]?.(...a); }
  restore(me) { const s = JOB?.net; if (!this.L) return; if (!s) { this.L.close(); return; } this.on = true; this.host = !!s.host; this.id = s.id; this.swaps = TR ? [] : s.swaps || []; this.cop = TR ? null : this.cleanCop(s.cop); for (const p of s.players) this.add(p); if (me && this.me()) this.setMe(me.car, me.color); this.toAll({ t: 'rdy', w: this.world }); if (this.host) this.ready.add(0); }
  snapshot(swaps) { return this.on ? { host: this.host, id: this.id, players: this.list.map(({ id, name, car, color, look }) => ({ id, name, car, color, look })), swaps: swaps ? this.swaps : [], cop: swaps ? this.cop : null } : undefined; }
  add(p) { const q = this.players.get(p.id) || { mot: new Motion(), w: null, foot: null, craft: -1, ride: -1, tr: new Map() }; Object.assign(q, person(p)); q.id = p.id; this.players.set(q.id, q); return q; }
  open(name, car, color) { const e = this.L.host(name); if (e) { this.fire('say', e); return false; } this.players.clear(); this.on = this.host = true; this.id = 0; this.swaps = []; this.add({ id: 0, name, car, color, look: this.look }); this.players.get(0).w = this.world; this.fire('list'); return true; }
  scan() { if (this.L && !this.on && this.state !== 'join') { this.found.clear(); const e = this.L.scan(); if (e) this.fire('say', e); } }
  join(addr, name, car, color) { this.state = 'join'; this.mine = { name: okName(name), car, color, look: this.look }; this.L.join(addr); this.fire('list'); }
  leave(msg) { this.L?.close(); this.on = this.host = false; this.cop = null; this.state = ''; const gone = this.others; this.players.clear(); this.ready.clear(); for (const p of gone) this.fire('gone', p); this.fire('list'); if (msg) this.fire('say', msg); }
  setMe(car, color) { const m = this.me(); if (!m) return; m.car = car; m.color = color; m.look = cleanLook(this.look); this.toAll({ t: 'me', car, color, look: m.look }); this.fire('list'); }
  toAll(o) { if (this.on) this.L.send(-1, JSON.stringify(o)); } // Gast: geht an den Gastgeber
  relay(o, from) { const s = JSON.stringify(o); for (const p of this.players.values()) if (p.id && p.id !== from) this.L.send(p.id, s); }
  setCop(g) { const was = this.cop; this.cop = g; this.toAll({ t: 'cop', g }); this.fire('cop', was); }
  cleanCop(g) { if (!g || typeof g !== 'object' || !g.team || typeof g.team !== 'object') return null; const team = {}; for (const [k, v] of Object.entries(g.team).slice(0, MAXP)) if (v === 'p' || v === 'r') team[num(+k, 0, 1e6) | 0] = v; const hid = {}; if (g.hid && typeof g.hid === 'object') for (const k of Object.keys(team)) { const v = num(g.hid[k], 0, 600); if (v > 0) hid[k] = v; } return { seq: num(g.seq, 0, 1e12), team, inv: g.inv !== false, hid, time: num(g.time, 1, 3600), left: num(g.left, 0, 3700), head: num(g.head, 0, 120), caught: (Array.isArray(g.caught) ? g.caught : []).slice(0, MAXP).map(v => num(v, 0, 1e6)), city: num(g.city, 0, 99) | 0, res: g.res === 'p' || g.res === 'r' ? g.res : null, over: num(g.over, 0, 20) }; }
  go(job) { if (this.cop) this.setCop(null); this.swaps = []; this.ready.clear(); this.toAll({ t: 'go', job }); }
  swap(s) { if (!this.on) return; if (this.host) { this.swaps.push(s); if (this.swaps.length > 80) this.swaps.shift(); } this.toAll({ t: 'swap', s }); }
  pump() {
    if (!this.L || !this.on && !this.state && !this.scanning) return; const s = this.L.poll(); if (!s) return;
    for (const l of s.split('\n')) { const c = l[0]; if (c === '=') { const k = l.indexOf('\t'); let m; try { m = JSON.parse(l.slice(k + 1)); } catch { continue; } if (m && typeof m === 'object') this.msg(+l.slice(1, k), m); }
      else if (c === '+') { if (!this.host) { this.L.send(0, JSON.stringify({ t: 'hi', v: PROTO, ...this.mine })); } }
      else if (c === '-') { const id = +l.slice(1); if (this.host) { const p = this.players.get(id); if (p) { this.players.delete(id); this.ready.delete(id); this.relay({ t: 'gone', id }); this.fire('gone', p); this.fire('list'); this.fire('say', p.name + ' ist nicht mehr dabei'); } } else if (this.on || this.state) { const w = this.state === 'join' ? null : 'Die Verbindung zum Gastgeber ist getrennt'; this.leave(w); this.fire('lost'); } }
      else if (c === '?') { const [a, n] = l.slice(1).split('\t'); this.found.set(a, { name: okName(n), t: Date.now() }); this.fire('found'); }
      else if (c === '!') { this.state = ''; this.fire('say', l.slice(1)); this.fire('list'); this.scan(); } }
  }
  msg(from, m) {
    const sender = this.host ? this.players.get(from) : null, who = this.host ? from : num(m.i, 0, 1e6);
    if (this.host && !sender) { if (m.t !== 'hi') return; if (m.v !== PROTO) { this.L.send(from, JSON.stringify({ t: 'no', why: 'Nicht die gleiche Version der App. Bitte auf allen Handys die neueste installieren.' })); return; } if (this.players.size >= MAXP) { this.L.send(from, JSON.stringify({ t: 'no', why: 'Das Spiel ist schon voll.' })); return; }
      const p = this.add({ ...m, id: from }); this.L.send(from, JSON.stringify({ t: 'wel', id: from, players: this.list.map(({ id, name, car, color, look, w }) => ({ id, name, car, color, look, w })), swaps: this.swaps })); this.relay({ t: 'new', p: { id: p.id, name: p.name, car: p.car, color: p.color, look: p.look } }, from); this.fire('list'); this.fire('say', p.name + ' ist dabei'); return; }
    const P = this.host ? sender : this.players.get(who);
    switch (m.t) {
      case 's': if (!P || P.id === this.id || !Array.isArray(m.d)) return; P.w = typeof m.w === 'string' ? m.w : null; P.mot.push(num(m.k, 0, 1e12), m.d); { const r = Number.isInteger(m.r) ? m.r : -1, was = P.ride; P.ride = r; if (was !== r && (was === this.id || r === this.id)) this.fire('ride', P, r === this.id, Array.isArray(m.f) && (m.f[5] === 1 || m.f[5] === 2)); } if (P.id === 0 && typeof m.l === 'number') this.clk = { t: num(m.l, 0, 1e9), at: performance.now() }; P.craft = Number.isInteger(m.c) ? clamp(m.c, -2, 299) : -1; if (m.p) { const q = swapTrain({ tr: m.p, h: 0 }); if (q) { if (P.path && P.path.q !== q.q) P.path0 = P.path; P.path = q; P.pathOf = m.c; } } P.foot = Array.isArray(m.f) ? m.f.slice(0, 9).map(v => num(v, -1e6, 1e6)) : null; if (this.host) this.relay({ ...m, i: from }, from); return;
      case 'v': { if (!P || P.id === this.id || !Array.isArray(m.l)) return; const seen = new Set(); for (const r of m.l.slice(0, 14)) { if (!Array.isArray(r) || !(r[0] >= 0 && r[0] < 14)) continue; const i = r[0] | 0; seen.add(i); let q = P.tr.get(i); if (!q) P.tr.set(i, q = new Motion()); q.push(num(m.k, 0, 1e12), r.slice(1)); } for (const i of P.tr.keys()) if (!seen.has(i)) P.tr.delete(i); if (this.host) this.relay({ ...m, i: from }, from); return; }
      case 'a': if (this.host || !Array.isArray(m.a)) return; for (const r of m.a.slice(0, 8)) { let q = this.ai.get(r[0]); if (!q) this.ai.set(r[0], q = new Motion()); q.push(num(m.k, 0, 1e12), r.slice(1)); } return;
      case 'me': if (!P) return; P.car = okCar(m.car); P.color = okCol(m.color); if (m.look) P.look = cleanLook(m.look); if (this.host) this.relay({ t: 'me', i: from, car: P.car, color: P.color, look: P.look }, from); this.fire('car', P); this.fire('list'); return;
      case 'rdy': if (!P) return; P.w = typeof m.w === 'string' ? m.w : ''; if (this.host) { this.ready.add(from); this.relay({ t: 'rdy', i: from, w: P.w }, from); if (!P.w) { { const l = this.hid?.(); if (l) this.L.send(from, JSON.stringify({ t: 'hid', l })); } this.L.send(from, JSON.stringify({ t: 'swaps', l: this.swaps })); this.L.send(from, '{"t":"feld","k":0}'); for (const [k, r] of this.fields?.() || []) this.L.send(from, JSON.stringify({ t: 'feld', k, r })); } this.fire('ready'); } this.fire('list'); return;
      case 'hide': if (this.host && P) this.fire('hide', P.id); return;
      case 'got': if (this.host && P) this.fire('got', num(m.r, 0, 1e6)); return;
      case 'ski': if (!P || P.id === this.id) return; { const q = { t: 'ski', i: P.id, k: m.k === 'go' || m.k === 'aus' ? m.k : 'fin', p: num(m.p, 0, 99) | 0, d: num(m.d, 0, 9), time: num(m.time, 0, 3600) }; if (this.host) this.relay(q, from); this.fire('ski', P.id, q); } return;
      case 'ice': if (!P || P.id === this.id || typeof m.k !== 'string') return; if (this.host) this.relay({ ...m, i: from }, from); this.fire('ice', P.id, m); return;
      case 'schach': case 'korb': case 'eiger': case 'sprung': case 'bogen': case 'bob': case 'hoehle': if (!P || P.id === this.id || typeof m.k !== 'string') return; if (this.host) this.relay({ ...m, i: from }, from); this.fire(m.t, P.id, m); return;
      case 'tennis': if (!P || P.id === this.id || typeof m.k !== 'string') return; if (this.host) this.relay({ ...m, i: from }, from); this.fire('tennis', P.id, m); return;
      case 'ball': if (!P || P.id === this.id || typeof m.k !== 'string') return; if (this.host) this.relay({ ...m, i: from }, from); this.fire('ball', P.id, m); return;
      case 'fin': if (this.host) { if (!P) return; m = { ...m, i: from }; this.relay(m, from); } this.fire('fin', num(m.i, 0, 1e6), num(m.time, 0, 1e6), num(m.best, 0, 1e6)); return;
      case 'swap': if (this.host) { this.swaps.push(m.s); if (this.swaps.length > 80) this.swaps.shift(); this.relay({ t: 'swap', s: m.s }, from); } this.fire('swap', this.cleanSwap(m.s)); return;
    }
    if (this.host) return; // ab hier nur Meldungen des Gastgebers
    switch (m.t) {
      case 'wel': this.players.clear(); this.on = true; this.state = ''; this.id = num(m.id, 1, 1e6); for (const p of (m.players || []).slice(0, MAXP)) this.add(p).w = typeof p.w === 'string' ? p.w : ''; this.toAll({ t: 'rdy', w: this.world }); this.fire('list'); this.fire('joined'); return;
      case 'no': this.leave(String(m.why || 'Beitritt nicht möglich').slice(0, 120)); this.scan(); return;
      case 'new': if (m.p) { const p = this.add(m.p); this.fire('list'); this.fire('say', p.name + ' ist dabei'); } return;
      case 'gone': { const p = this.players.get(m.id); if (p) { this.players.delete(m.id); this.fire('gone', p); this.fire('list'); } return; }
      case 'hid': if (from === 0 && !this.host && Array.isArray(m.l)) this.fire('hid', m.l.slice(0, 4).filter(p => p && typeof p === 'object').map(p => ({ id: okCar(p.id), color: okCol(p.color), x: num(p.x, -1e6, 1e6), z: num(p.z, -1e6, 1e6), yaw: num(p.yaw, -100, 100) }))); return;
      case 'feld': if (from === 0 && !this.host) { if (!m.k) this.fire('feld', 0); else if ((m.k === 1 || m.k === 2) && Array.isArray(m.r)) this.fire('feld', m.k, m.r.slice(0, 300).map(v => num(v, -2e5, 2e5))); } return;
      case 'swaps': for (const s of (m.l || []).slice(-80)) this.fire('swap', this.cleanSwap(s)); return;
      case 'cop': { const was = this.cop; this.cop = this.cleanCop(m.g); this.fire('cop', was); return; }
      case 'go': this.fire('go', m.job); return;
      case 'start': this.fire('start', num(m.d, 3, 12)); return;
      case 'again': this.fire('again', num(m.d, 3, 12)); return;
    }
  }
  cleanSwap(s) { const L = s?.left, T = s?.take, R = s?.tr ? swapTrain(s) : null, mark = a => { if (R) a.tr = R; return a; }; return { take: Array.isArray(T) ? [num(T[0], -1e6, 1e6), num(T[1], -1e6, 1e6)] : null, left: L ? { id: okCar(L.id), color: okCol(L.color), x: num(L.x, -1e6, 1e6), z: num(L.z, -1e6, 1e6), yaw: num(L.yaw, -100, 100), ...(L.ug ? { ug: 1 } : {}) } : null, craft: Array.isArray(s?.craft) ? mark([num(s.craft[0], 0, 299) | 0, ...s.craft.slice(1, 5).map(v => num(v, -1e6, 1e6))]) : null }; }
  // 20 Meldungen je Sekunde
  get rider() { return this.others.find(p => p.ride === this.id); } // wer bei mir mitfährt
  tick(mine, foot, ai, craft = -1, ride = -1, cars) { if (!this.on || this.players.size < 2) return; const now = performance.now(); if (now - this.last < 48) return; this.last = now; const m = this.me(); if (m) { m.w = this.world; m.ride = ride; } const key = this.path ? craft + '/' + mine[5] : ''; if (key !== this.pk) { this.pk = key; this.pc = 0; } const k = Math.round(now); this.toAll({ t: 's', i: this.id, k, w: this.world, d: mine, ...(craft === -1 ? {} : { c: craft }), ...(ride < 0 ? {} : { r: ride }), ...(foot ? { f: foot } : {}), ...(this.host && this.clock ? { l: +this.clock.toFixed(2) } : {}), ...(this.path && this.pc++ % 5 === 0 ? { p: this.path() } : {}) }); if (this.host && ai?.length) this.toAll({ t: 'a', k, a: ai }); if (cars && this.rider && (this.odd = !this.odd)) this.toAll({ t: 'v', i: this.id, k, l: cars() }); }
}
export const NET = new Net();
