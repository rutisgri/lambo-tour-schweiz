// Räuber und Polizist auf der Schweizer Karte. Der Gastgeber führt Zeit und Gefangene, jedes Handy meldet Berührungen.
import * as THREE from 'three';
import { W, roads, roadPos } from './world.js';
import { NET } from './net.js';
import { $ } from './ui.js';
import { clamp } from './util.js';
export const HEAD = 20, LOOT = "CHF 2'500'000";
const F = Math.sin, TOWNS = W.track ? [] : W.cities.filter(c => c.s !== 'chalet' && roads.filter(r => r.k === 0 && (r.a === c.n || r.b === c.n)).length > 1).map(c => c.n);
export const role = id => { const g = NET.cop; return g && !g.res && !g.caught.includes(id) ? g.team[id] || null : null; };
export const mine = () => role(NET.id);
export const locked = () => mine() === 'p' && NET.cop.head > 0;
export function start(team, time) { NET.setCop({ seq: Date.now() % 1e9, team, time, left: time + HEAD, head: HEAD, caught: [], city: Math.random() * TOWNS.length | 0, res: null }); }
export function startPos() { // Räuber und Polizei verlassen die Stadt auf verschiedenen Strassen
  const g = NET.cop, c = W.cities.find(c => c.n === TOWNS[g.city % TOWNS.length]), L = roads.filter(r => r.k === 0 && (r.a === c.n || r.b === c.n)), me = g.team[NET.id], i = Object.keys(g.team).filter(k => g.team[k] === me).map(Number).sort((a, b) => a - b).indexOf(NET.id), r = L[me === 'r' ? 0 : 1], st = r.a === c.n, d = 95 + i * 14, o = {}, along = st === (me === 'r'); roadPos(r, st ? d : r.len - d, along ? 2.1 : -2.1, o); return { x: o.x, z: o.z, yaw: o.yaw + (along ? 0 : Math.PI), // Räuber stadtauswärts, Polizei Richtung Stadt
     city: c.n }; }
const parts = v => v.foot ? [[v.x, v.z, .85]] : [1.6, 0, -1.6].map(o => [v.x + F(v.yaw) * o, v.z + Math.cos(v.yaw) * o, 1]);
export function touch(a, b) { if (Math.abs((a.y || 0) - (b.y || 0)) > 3.5 || Math.abs(a.x - b.x) + Math.abs(a.z - b.z) > 12) return false; for (const p of parts(a)) for (const q of parts(b)) if (Math.hypot(p[0] - q[0], p[1] - q[1]) < p[2] + q[2] + .35) return true; return false; }
/* ---------- Ablauf beim Gastgeber ---------- */
export function got(id) { const g = NET.cop; if (!NET.host || !g || g.res || g.head > 0 || g.team[id] !== 'r' || g.caught.includes(id)) return; const p = NET.players.get(id), all = [id, ...NET.list.filter(q => q.ride === id || p?.ride === q.id || p?.ride >= 0 && q.ride === p.ride).map(q => q.id)]; for (const i of all) if (g.team[i] === 'r' && !g.caught.includes(i)) g.caught.push(i); judge(); NET.setCop(g); }
function judge() { const g = NET.cop, on = k => Object.keys(g.team).map(Number).filter(i => g.team[i] === k && NET.players.has(i)); if (g.res) return; if (on('r').every(i => g.caught.includes(i))) g.res = 'p'; else if (!on('p').length || g.left <= 0) g.res = 'r'; if (g.res) g.over = 9; }
let sent = 0, seenAt = 0, hit = 0; const spy = new Map();
export function tick(dt, me, mates) { // me: eigenes Fahrzeug oder Figur, null im Flug und als Beifahrer
  const g = NET.cop; $('cop').hidden = !g; document.body.classList.toggle('hunt', !!g); if (!g) { spy.clear(); return; }
  if (!g.res) { g.left = Math.max(0, g.left - dt); g.head = Math.max(0, g.head - dt); } if (NET.host) { if (!g.res) judge(); else if ((g.over -= dt) <= 0) { NET.setCop(null); return; } if ((sent -= dt) < 0 || g.res && !g.told) { if (g.res) g.told = 1; sent = 1; NET.setCop(g); } }
  const my = mine(); hit -= dt; if (me && my && !g.res && g.head <= 0 && hit < 0) for (const [id, e] of mates.m) { const p = NET.players.get(id), r = role(id); if (!p || !r || r === my || p.ride >= 0 || !e.at || p.mot.age > 1500) continue; const c = mates.craft[p.craft]; if (c && c.air > 2.5) continue; const v = c ? { x: c.x, y: c.y, z: c.z, yaw: c.yaw } : p.foot ? { x: p.foot[0], y: p.foot[1], z: p.foot[2], foot: 1 } : { x: e.v.x, y: e.v.y, z: e.v.z, yaw: e.v.yaw }; if (p.foot?.[5] || !touch(me, v)) continue; hit = .4; const t = my === 'r' ? NET.id : id; if (NET.host) got(t); else NET.toAll({ t: 'got', r: t }); break; }
}
// Gegner auf der Karte: in der Nähe sofort, sonst sieht die Polizei die Räuber alle 20 Sekunden
export function dots(list, at, dt) { const g = NET.cop, my = mine(); if (!g) return list; if (g.res) return list; const now = performance.now(), ping = now - seenAt > 20000; if (ping) seenAt = now; const out = []; for (const d of list) { const r = role(d.id), c = g.team[d.id] === 'p' ? '#3d8bff' : g.team[d.id] === 'r' ? '#ff8a00' : d.mc; if (!my || !r || r === my) { out.push({ ...d, mc: c }); continue; } const near = Math.hypot(d.x - at.x, d.z - at.z) < 350; if (near || my === 'p' && (ping || !spy.has(d.id))) spy.set(d.id, { ...d, mc: c }); if (near || my === 'p') out.push(spy.get(d.id)); } return out; }
const clock = s => `${Math.floor(s / 60)}:${String(Math.ceil(s) % 60).padStart(2, '0')}`, km = d => d < 1000 ? Math.round(d / 10) * 10 + ' m' : (d / 1000).toFixed(1) + ' km';
export function hud(at, list) { const g = NET.cop; if (!g) return; const t = g.team[NET.id], my = mine(), [A, B] = $('cop').children, rob = Object.keys(g.team).filter(i => g.team[i] === 'r').length; $('cop').className = t || ''; let a, b = '';
  if (g.res) a = g.res === 'p' ? 'Die Polizei gewinnt' : 'Die Räuber entkommen', b = g.res === 'p' ? 'Beute gesichert' : `Beute: ${LOOT}`;
  else { a = (t === 'p' ? 'Polizei ' : t === 'r' ? (my ? 'Räuber ' : 'Gefangen ') : 'Jagd ') + clock(Math.max(0, Math.min(g.time, g.left))); let best = null; for (const d of list) { const r = role(d.id); if (!r || r === my) continue; const q = Math.hypot(d.x - at.x, d.z - at.z); if (!best || q < best[0]) best = [q, d]; }
    const arrow = best ? '↑↖←↙↓↘→↗'[Math.round(((Math.atan2(best[1].x - at.x, best[1].z - at.z) - at.yaw) / 6.28318 % 1 + 1) % 1 * 8) % 8] : ''; b = g.head > 0 ? (my === 'p' ? `Losfahren in ${Math.ceil(g.head)}` : my === 'r' ? `Vorsprung noch ${Math.ceil(g.head)} s` : '') : my === 'p' ? best ? `Räuber ${arrow} ${km(best[0])}` : 'Räuber gesucht' : my === 'r' ? best ? `Polizei ${arrow} ${km(best[0])}!` : `Beute ${LOOT}` : ''; if (rob > 1) b += ` (${g.caught.length}/${rob} gefangen)`; }
  if (A.textContent !== a) A.textContent = a; if (B.textContent !== b) B.textContent = b; }
/* ---------- Blaulicht und Beutesack ---------- */
let M; const worn = new Set();
function make(kind) { M ||= { bar: new THREE.MeshStandardMaterial({ color: '#dfe3e6', roughness: .4 }), l: new THREE.MeshBasicMaterial({ color: '#0a2cff', toneMapped: false }), r: new THREE.MeshBasicMaterial({ color: '#0a2cff', toneMapped: false }), sack: new THREE.MeshStandardMaterial({ color: '#8a6a3d', roughness: .95 }), rope: new THREE.MeshStandardMaterial({ color: '#3b2a16', roughness: 1 }) }; const g = new THREE.Group(), add = (geo, m, x, y, z) => { const e = new THREE.Mesh(geo, m); e.position.set(x, y, z); e.castShadow = true; g.add(e); return e; };
  if (kind === 'p') { add(new THREE.BoxGeometry(.96, .05, .26), M.bar, 0, .03, 0); add(new THREE.BoxGeometry(.36, .11, .2), M.l, .28, .1, 0); add(new THREE.BoxGeometry(.36, .11, .2), M.r, -.28, .1, 0); add(new THREE.BoxGeometry(.16, .08, .2), M.bar, 0, .09, 0); }
  else { const s = add(new THREE.SphereGeometry(.27, 18, 14), M.sack, 0, .23, 0); s.scale.set(1.15, .92, 1); add(new THREE.CylinderGeometry(.13, .07, .16, 12), M.sack, 0, .52, 0); add(new THREE.TorusGeometry(.085, .022, 8, 16).rotateX(Math.PI / 2), M.rope, 0, .45, 0); const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'); x.fillStyle = '#2b1d0c'; x.font = '800 30px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('CHF', 32, 34); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; for (const k of [1, -1]) { const e = add(new THREE.PlaneGeometry(.3, .3), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }), 0, .24, k * .285); if (k < 0) e.rotation.y = Math.PI; e.castShadow = false; } }
  return g; }
export function dress(cars, time) { // cars: [[Auto, Rolle]]
  const want = new Map(cars); for (const c of worn) if (want.get(c) !== c.deco?.kind) { c.body.remove(c.deco.g); c.deco = null; worn.delete(c); } for (const [c, k] of want) if (k && !c.deco) { const g = make(k), e = c.G.eye; g.position.set(0, e[1] + .19, e[2] - .32); c.body.add(g); c.deco = { g, kind: k }; worn.add(c); } if (M) { const q = time * 3.2 % 1; M.l.color.set(q < .5 && q % .25 < .13 ? '#5aa0ff' : '#03104a'); M.r.color.set(q >= .5 && q % .25 < .13 ? '#5aa0ff' : '#03104a'); } }
