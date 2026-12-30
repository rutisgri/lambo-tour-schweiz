// Lambo Tour Schweiz – Hauptprogramm
import * as THREE from 'three';
import { loadWorld, W, roads, roadPos, ground, height, cityAt, nearestRoad, lakeAt } from './world.js';
import { Sky, TIMES } from './sky.js';
import { Terrain, lakes } from './terrain.js';
import { roadTextures, facadeAtlas } from './textures.js';
import { facadeMaterial, buildCities } from './city.js';
import { buildRoads } from './roadmesh.js';
import { Scatter, Grass } from './flora.js';
import { CARS, buildCar, carGeometry } from './cars.js';
import { Vehicle } from './vehicle.js';
import { Person, Traffic } from './actors.js';
import { Sound } from './audio.js';
import { $, inp, bindInput, readInput, drawMini, drawDial, bigMap, cockpitDisplay, toast, placeInfo, mapBase } from './ui.js';
import { clamp, lerp, rng } from './util.js';

const Q = {
  niedrig: { pr: 1, shadow: 0, range: 40, tree: 420, treeNear: 45, house: 800, houseNear: 90, small: 110, step: 11, grass: 0, gr: 0, detail: 1.15, aniso: 2, traffic: 5, hq: false },
  mittel: { pr: 1.35, shadow: 1024, range: 48, tree: 750, treeNear: 58, house: 1000, houseNear: 125, small: 170, step: 9, grass: 2200, gr: 24, detail: 1.4, aniso: 4, traffic: 8, hq: true },
  hoch: { pr: 1.75, shadow: 2048, range: 72, tree: 1150, treeNear: 120, house: 1600, houseNear: 260, small: 240, step: 8, grass: 5200, gr: 32, detail: 1.7, aniso: 8, traffic: 11, hq: true },
  ultra: { pr: 2, shadow: 4096, range: 95, tree: 1500, treeNear: 170, house: 2000, houseNear: 340, small: 300, step: 7.5, grass: 9000, gr: 40, detail: 2.0, aniso: 16, traffic: 14, hq: true },
};
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('lts.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('lts.' + k, JSON.stringify(v)); } catch {} } };
const url = new URLSearchParams(location.search), mobile = matchMedia('(pointer:coarse)').matches;
const set = Object.assign({ q: mobile ? 'mittel' : 'hoch', steer: 'pad', time: 'tag', sound: true }, store.get('set', {}));
if (url.get('q')) set.q = url.get('q'); if (url.get('t')) set.time = url.get('t');
const q = { ...Q[set.q] }; q.cos = .35; q.treeCap = Math.round(q.tree * q.tree / 90);

const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: url.has('shot') });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = q.shadow > 0; renderer.shadowMap.type = THREE.PCFShadowMap;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, 1, .3, 9000);
let pr = Math.min(q.pr, devicePixelRatio || 1); const prMax = pr;
const resize = () => { renderer.setPixelRatio(pr); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }; addEventListener('resize', resize); resize();
const steerMode = () => { document.body.classList.toggle('pad', set.steer === 'pad'); document.body.classList.toggle('btn', set.steer === 'btn'); }; steerMode();

const G = window.G = { scene, cam, renderer, W, roads, set, q, state: 'boot', mode: 'car', view: 0 };
const VIEWS = ['Hinten', 'Weit oben', 'Cockpit', 'Haube'];
const step = async (t, p) => { $('lt').textContent = t; $('bar').firstElementChild.style.width = p + '%'; await new Promise(r => setTimeout(r, 25)); };
let terrain, water, scatter, grass, sky, facade, traffic, person, veh, sound = new Sound(), parked = [], found = new Set(store.get('found', ['sto'])), roadMats;

async function boot() {
  $('menu').classList.add('boot');
  await loadWorld(); await step('Himmel und Licht', 8);
  sky = G.sky = new Sky(renderer, scene, q.shadow); sky.setRange(q.range); sky.set(set.time);
  await step('Strassenbelag und Fassaden', 14); const rt = roadTextures(q.aniso); await step('Fassaden werden gemalt', 24); const at = facadeAtlas(q.aniso); facade = facadeMaterial(at);
  await step('Strassen, Viadukte und Galerien', 34); const items = []; roadMats = buildRoads(scene, rt, facade, items).mats;
  await step('Städte und Dörfer werden gebaut', 44); buildCities(scene, facade, items); G.items = items; for (const o of scene.userData.props) scene.add(o);
  await step('Alpen werden aufgeschichtet', 54); terrain = G.terrain = new Terrain(scene, q.hq); terrain.detail = q.detail; water = lakes(scene); for (const k of ['verge']) roadMats[k].map = terrain.tex.grass;
  await step('Wälder werden gepflanzt', 62); scatter = G.scatter = new Scatter(scene, facade, null, q); scatter.bakeImpostors(renderer); scatter.addStatic(items); if (q.grass) grass = new Grass(scene, q.grass, q.gr);
  await step('Autos werden poliert', 70); parkCars();
  const sv = store.get('pos', null), o = {}; const z = W.cities.find(c => c.n === 'Zürich'), r = roads.find(r => r.k === 0 && r.a === 'Luzern' && r.b === 'Zürich'); roadPos(r, r.len - 95, -2.1, o); let start = { x: o.x, z: o.z, yaw: o.yaw + Math.PI, id: 'sto', color: null };
  if (sv && !url.has('fresh') && CARS.some(c => c.id === sv.id)) start = sv; if (url.get('at')) { const [rx, s, d] = url.get('at').split(','); const R = roads[+rx]; roadPos(R, +s, 2.1 * +d, o); start = { ...start, x: o.x, z: o.z, yaw: o.yaw + (+d < 0 ? Math.PI : 0) }; } if (url.get('car')) start.id = url.get('car');
  const def = CARS.find(c => c.id === start.id); const car = buildCar(def, start.color); scene.add(car.root); veh = G.veh = new Vehicle(car, start.x, start.z, start.yaw); gauge(car); person = G.person = new Person(); person.root.visible = false; scene.add(person.root); await step('Verkehr', 78); traffic = G.traffic = new Traffic(scene, url.has('notraffic') ? 0 : q.traffic); applyTime();
  G.camYaw = veh.yaw; let p = 80; for (let i = 0; i < 400; i++) { const a = terrain.update(veh, 30); const b = scatter.update(veh, { x: Math.sin(veh.yaw), z: Math.cos(veh.yaw) }, true, 25); if (a && b && i > 2) break; p = Math.min(97, p + .4); if (i % 3 === 0) await step('Landschaft wird geladen', p); }
  updateParked(true); chase(1); renderer.compile(scene, cam); mapBase(); await step('Bereit', 100);
  $('menu').classList.remove('boot'); $('load').hidden = true; $('acts').hidden = false; $('found').textContent = `${found.size}/${CARS.length}`; G.state = 'menu'; requestAnimationFrame(loop); if (url.has('go')) play();
}
/* ---------- parkierte Autos ---------- */
function parkCars() {
  const R = rng(99), o = {}, ids = CARS.map(c => c.id), add = (r, s, side, id) => { roadPos(r, s, 0, o); const ct = cityAt(o.x, o.z); roadPos(r, s, side * (r.hw + (ct.d < ct.c.r * 1.05 ? -1.05 : .55)), o); /* im Ort neben dem Trottoir, sonst halb auf dem Bankett */ const x = o.x, z = o.z; if (o.b > .02 || r.rail?.[side > 0 ? 1 : 0][o.i] || lakeAt(x, z) != null) return false; if (parked.some(p => Math.hypot(p.x - x, p.z - z) < 14)) return false; const d = CARS.find(c => c.id === id); parked.push({ id, color: R() < .55 ? d.paint : d.colors[R() * d.colors.length | 0], x, z, yaw: o.yaw + (side > 0 ? 0 : Math.PI), hl: 1.35, car: null }); return true; };
  const rz = roads.find(r => r.k === 0 && r.a === 'Luzern' && r.b === 'Zürich'); add(rz, rz.len - 128, -1, 'revuelto') || add(rz, rz.len - 136, -1, 'revuelto'); parked[0] && (parked[0].color = '#ff5e00');
  for (const [s, side, id] of [[150, 1, 'sf90'], [192, -1, 'chiron'], [212, 1, 'f40'], [236, -1, 'veyron']]) for (let t = 0; t < 5; t++) if (add(rz, rz.len - s - t * 7, side, id)) { const p = parked[parked.length - 1]; p.color = CARS.find(c => c.id === id).paint; break; }
  let k = 2; for (const r of roads) { if (r.k === 2) continue; if (r.k === 1) { if (r.len > 90 && R() < .30) add(r, r.len * (.3 + R() * .4), R() < .5 ? 1 : -1, ids[k++ % ids.length]); continue; } for (const s of [70 + R() * 40, r.len - 75 - R() * 40]) if (R() < .75) add(r, s, R() < .5 ? 1 : -1, ids[k++ % ids.length]); for (let s = 420 + R() * 200; s < r.len - 300; s += 520 + R() * 420) for (let t = 0; t < 6; t++) if (add(r, s + t * 14, R() < .5 ? 1 : -1, ids[k % ids.length])) { k++; break; } }
  G.parked = parked;
}
function placeParked(p) { const c = p.car, g = ground(p.x, p.z).y, s = Math.sin(p.yaw), k = Math.cos(p.yaw), f = ground(p.x + s * 1.3, p.z + k * 1.3).y, b = ground(p.x - s * 1.3, p.z - k * 1.3).y, l = ground(p.x + k * .8, p.z - s * .8).y, r = ground(p.x - k * .8, p.z + s * .8).y; c.root.position.set(p.x, Math.max((f + b) / 2, (l + r) / 2, g - .05), p.z); c.root.rotation.set(-Math.atan2(f - b, 2.6), p.yaw, Math.atan2(l - r, 1.6), 'YXZ'); }
function drop(car) { scene.remove(car.root); for (const m of Object.values(car.mats)) m.dispose(); }
function updateParked(all) { const c = focus(); for (const p of parked) { const d = Math.hypot(p.x - c.x, p.z - c.z); if (!p.car && d < 230) { p.car = buildCar(CARS.find(q => q.id === p.id), p.color); p.car.mats.drl.emissiveIntensity = .15; p.car.mats.tail.emissiveIntensity = .15; scene.add(p.car.root); placeParked(p); if (!all) return; } else if (p.car && d > 300) { drop(p.car); p.car = null; } else if (p.car) p.car.inner.visible = d < 45; } }
const focus = () => G.mode === 'car' ? veh : person;

/* ---------- Ein- und Aussteigen ---------- */
let anim = null, useTarget = null;
const wait = ms => new Promise(r => setTimeout(r, ms)), fade = v => { $('fade').style.opacity = v; };
const sidePos = (x, z, yaw, s, d = 1.55) => ({ x: x + Math.cos(yaw) * s * d + Math.sin(yaw) * .15, z: z - Math.sin(yaw) * s * d + Math.cos(yaw) * .15 });
async function doors(car, to) { const from = car.dk || 0, t0 = performance.now(), T = 420; if (to) sound.door(); return new Promise(res => { const f = () => { const k = clamp((performance.now() - t0) / T, 0, 1), e = k * k * (3 - 2 * k); car.dk = lerp(from, to, e); car.door(car.dk); if (k < 1) requestAnimationFrame(f); else { if (!to) sound.door(); res(); } }; f(); }); }
async function use() {
  if (anim || G.state !== 'play') return;
  if (G.mode === 'car') {
    if (veh.kmh > 6) { toast('Zum Aussteigen anhalten'); return; } anim = 'aus'; veh.vx = veh.vy = 0; await doors(veh.car, 1);
    let p = sidePos(veh.x, veh.z, veh.yaw, 1); person.x = p.x; person.z = p.z; person.y = ground(p.x, p.z).y; person.yaw = veh.yaw + Math.PI / 2; person.v = 0; person.root.visible = true; person.anim(); G.mode = 'foot'; G.camYaw = veh.yaw; inp.look[0] = inp.look[1] = 0; document.body.classList.add('foot'); veh.car.mats.drl.emissiveIntensity = .15; veh.car.mats.tail.emissiveIntensity = .15; veh.car.inner.visible = true; if (veh.car.glass) veh.car.glass.visible = true;
    const me = { id: veh.def.id, color: '#' + veh.car.mats.paint.color.getHexString(), x: veh.x, z: veh.z, yaw: veh.yaw, hl: 1.35, car: veh.car, pose: [veh.y] }; parked.push(me); G.lastCar = me; await wait(250); doors(veh.car, 0); anim = null; toast('Such dir ein Auto am Strassenrand');
  } else { const t = useTarget; if (!t) { toast('Kein Auto zum Einsteigen in der Nähe'); return; } if (!t.car) return; anim = 'ein'; await doors(t.car, 1); await wait(180); person.root.visible = false; parked.splice(parked.indexOf(t), 1); const v = new Vehicle(t.car, t.x, t.z, t.yaw); v.y = t.car.root.position.y; veh = G.veh = v; gauge(t.car); G.mode = 'car'; document.body.classList.remove('foot'); inp.look[0] = inp.look[1] = 0; G.camYaw = veh.yaw; applyTime(); sound.setEngine(v.def.cyl); await doors(t.car, 0); anim = null; const neu = !found.has(v.def.id); found.add(v.def.id); store.set('found', [...found]); toast(`${v.def.name}: ${v.def.ps} PS, ${v.def.top} km/h` + (neu ? `. Neu gefunden, ${found.size} von ${CARS.length}` : ''), 3800); save(); }
}
function gauge(car) { if (car.gauge) return; const c = document.createElement('canvas'); c.width = 512; c.height = 230; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const G0 = car.G, m = new THREE.Mesh(new THREE.PlaneGeometry(.25, .112), new THREE.MeshBasicMaterial({ map: t, toneMapped: false })); m.position.set(G0.seat, .853 + G0.sy, .497); m.rotation.set(0, Math.PI, 0); car.inner.add(m); car.gauge = { g: c.getContext('2d'), t }; }

/* ---------- Kamera ---------- */
const P = new THREE.Vector3(), T = new THREE.Vector3(), E = new THREE.Vector3(); let fov = 62;
function chase(dt) {
  if (inp.lookT < 0 && G.mode === 'car') { inp.look[0] *= 1 - clamp(dt * 3, 0, 1); inp.look[1] *= 1 - clamp(dt * 3, 0, 1); }
  const [lx, ly] = inp.look; let near = .3, tf = 60;
  if (G.mode === 'car') {
    const c = veh.car, v = G.view, k = clamp(veh.kmh / 300, 0, 1); let d = (veh.yaw - G.camYaw) % 6.2832; if (d > Math.PI) d -= 6.2832; if (d < -Math.PI) d += 6.2832; G.camYaw += d * clamp(dt * (3.4 + k * 4), 0, 1); const inside = v === 2; c.inner.visible = true; if (c.glass) c.glass.visible = !inside;
    if (v < 2) { const a = G.camYaw - lx, D = (v ? 11.5 : 6.1) + k * 1.5, Hh = (v ? 5.6 : 2.25) + ly * 5, sy = veh.y + (veh.def.id === 'urus' ? .3 : 0); P.set(veh.x - Math.sin(a) * D, sy + Hh, veh.z - Math.cos(a) * D); const g = ground(P.x, P.z).y + .7; if (P.y < g) P.y = g; T.set(veh.x + Math.sin(a) * 2.6, sy + (v ? .7 : 1.0), veh.z + Math.cos(a) * 2.6); if (dt < 1) { G.cy = lerp(G.cy ?? P.y, P.y, clamp(dt * 9, 0, 1)); P.y = Math.max(G.cy, g); } else G.cy = P.y; cam.position.copy(P); if (veh.hit > .1) { cam.position.x += (Math.random() - .5) * veh.hit * .3; cam.position.y += (Math.random() - .5) * veh.hit * .3; } cam.up.set(0, 1, 0); cam.lookAt(T); tf = 58 + k * 17; }
    else { c.root.updateMatrixWorld(true); const e = c.G.eye; if (inside) E.set(e[0], e[1] + .01, e[2] - .02 - clamp(veh.ax * .002, -.03, .03)); else E.set(0, c.G.suv ? 1.42 : 1.08, .75); P.copy(E).applyMatrix4(c.body.matrixWorld); const yy = -lx * 1.2 + veh.steer * .35; T.set(E.x + Math.sin(yy) * 5, E.y - (inside ? .55 : .3) - ly * 3, E.z + Math.cos(yy) * 5).applyMatrix4(c.body.matrixWorld); cam.position.copy(P); cam.up.set(0, 1, 0).applyQuaternion(c.body.getWorldQuaternion(new THREE.Quaternion())).lerp(new THREE.Vector3(0, 1, 0), .35); cam.lookAt(T); near = .04; tf = (inside ? 66 : 64) + k * 9; }
  } else { const a = G.camYaw - lx, D = 4.3, y = person.y + 1.5; const cy = Math.max(-.2, .22 + ly * .8); P.set(person.x - Math.sin(a) * D * Math.cos(cy), y + Math.sin(cy) * D, person.z - Math.cos(a) * D * Math.cos(cy)); P.y = Math.max(P.y, ground(P.x, P.z).y + .35); if (dt < 1) cam.position.lerp(P, clamp(dt * 12, 0, 1)); else cam.position.copy(P); cam.up.set(0, 1, 0); T.set(person.x, y, person.z); cam.lookAt(T); tf = 58; if (inp.lookT > -9 && person.v > .5 && inp.lookT < 0) { let d = (person.yaw - a) % 6.2832; if (d > Math.PI) d -= 6.2832; if (d < -Math.PI) d += 6.2832; if (Math.abs(d) < 2.2) inp.look[0] -= d * dt * 1.1; } }
  if (cam.aspect < 1) tf = Math.min(88, tf * 1.32); fov = lerp(fov, tf, clamp(dt * 4, 0, 1)); if (Math.abs(cam.fov - fov) > .05 || cam.near !== near) { cam.fov = fov; cam.near = near; cam.updateProjectionMatrix(); }
}

/* ---------- Tageszeit, Menü ---------- */
const beams = new THREE.SpotLight('#fff2dc', 0, 150, .72, .9, 1.1); beams.target.position.set(0, -.6, 14); beams.castShadow = false; const beamRig = new THREE.Group(); beamRig.add(beams, beams.target); scene.add(beamRig);
function applyTime() { const n = TIMES[set.time].night; facade.userData.u.uNight.value = n > .9 ? .8 : n > .1 ? .5 : 0; beams.intensity = n > .9 ? 260 : n > .1 ? 90 : 0; beams.visible = n > .1; if (veh) { veh.car.mats.drl.emissiveIntensity = n > .1 ? 3 : 1.3; veh.car.mats.tail.emissiveIntensity = .7; } }
function save() { if (G.mode === 'car') store.set('pos', { x: veh.x, z: veh.z, yaw: veh.yaw, id: veh.def.id, color: '#' + veh.car.mats.paint.color.getHexString() }); store.set('set', set); }
function play() { sound.start(); sound.setEngine(veh.def.cyl); $('menu').hidden = true; $('hud').hidden = false; G.state = 'play'; if (mobile) { document.documentElement.requestFullscreen?.().then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); } }
function menu() { if (G.state !== 'play') { if (G.state === 'menu') play(); return; } G.state = 'menu'; save(); $('hud').hidden = true; $('menu').hidden = false; $('panel').hidden = true; $('sub').hidden = true; $('go').textContent = 'Weiterfahren'; $('found').textContent = `${found.size}/${CARS.length}`; }
const panel = fn => { $('panel').hidden = false; $('pBody').style.overflow = ''; $('pBody').replaceChildren(); fn($('pBody')); };
const showMap = () => panel(b => bigMap(b, focus(), parked, travel));
async function travel(c) { $('panel').hidden = true; fade(1); await wait(300); const r = roads.find(r => r.k === 0 && (r.a === c.n || r.b === c.n)), o = {}, st = r.a === c.n; roadPos(r, st ? 80 : r.len - 80, st ? -2.1 : 2.1, o); teleport(o.x, o.z, o.yaw + (st ? Math.PI : 0)); for (let i = 0; i < 90; i++) { const a = terrain.update(veh, 22), b = scatter.update(veh, { x: Math.sin(veh.yaw), z: Math.cos(veh.yaw) }, true, 14); if (a && b) break; if (i % 4 === 0) await wait(0); } updateParked(true); if (G.state !== 'play') play(); fade(0); toast('Willkommen in ' + c.n); }
function teleport(x, z, yaw) { if (G.mode === 'foot') { person.root.visible = false; G.mode = 'car'; document.body.classList.remove('foot'); const i = parked.indexOf(G.lastCar); if (i >= 0) { parked.splice(i, 1); veh.car = G.lastCar.car || veh.car; } if (!veh.car.root.parent) { veh.car = buildCar(veh.def, G.lastCar.color); scene.add(veh.car.root); gauge(veh.car); } applyTime(); } const v = new Vehicle(veh.car, x, z, yaw); veh = G.veh = v; G.camYaw = yaw; G.cy = null; chase(1); }
window.appBack = () => { if (G.state === 'play') { menu(); return true; } if (!$('panel').hidden) { $('pBack').click(); return true; } return false; };
G.teleport = teleport; G.use = use; G.travel = travel;
const row = (b, l, o, cur, fn) => { const d = document.createElement('div'); d.className = 'row'; const s = document.createElement('span'); s.textContent = l; d.append(s); for (const [k, n] of o) { const t = document.createElement('button'); t.textContent = n; t.className = k === cur() ? 'on' : ''; t.onclick = () => { fn(k); store.set('set', set); for (const e of d.querySelectorAll('button')) e.className = ''; t.className = 'on'; }; d.append(t); } b.append(d); };
const settings = () => panel(b => { row(b, 'Tageszeit', Object.entries(TIMES).map(([k, t]) => [k, t.name]), () => set.time, k => { set.time = k; sky.set(k); applyTime(); }); row(b, 'Lenkung', [['pad', 'Regler'], ['btn', 'Tasten']], () => set.steer, k => { set.steer = k; steerMode(); }); row(b, 'Ton', [[true, 'Ein'], [false, 'Aus']], () => set.sound, k => { set.sound = sound.on = k; }); row(b, 'Grafik', [['niedrig', 'Niedrig'], ['mittel', 'Mittel'], ['hoch', 'Hoch'], ['ultra', 'Ultra']], () => set.q, k => { if (k === set.q) return; set.q = k; save(); store.set('set', set); setTimeout(() => location.reload(), 150); }); const p = document.createElement('p'); p.textContent = 'Die Grafikstufe lädt das Spiel neu. Mit Tastatur: Pfeile oder WASD fahren, C Kamera, F ein- und aussteigen, Leertaste Handbremse, M Karte, H Hupe.'; const p2 = document.createElement('p'); p2.style.opacity = .7; p2.style.fontSize = '14px'; p2.textContent = 'Kartendaten: Terrain Tiles (Mapzen/AWS, u. a. SRTM, EU-DEM), Seen und Grenze: Natural Earth. Inoffizielles Fanprojekt, nicht mit Automobili Lamborghini, Ferrari oder Bugatti verbunden.'; b.append(p, p2); });
const garage = () => panel(b => { const g = document.createElement('div'); g.className = 'cars'; for (const c of CARS) { const d = document.createElement('div'), n = document.createElement('b'); const ok = found.has(c.id); if (ok) d.style.background = `linear-gradient(120deg,${c.paint === '#f1f1ee' ? '#8d9196' : c.paint}, #11151b 92%)`; else d.className = 'no'; n.textContent = ok ? c.name : 'Noch nicht gefunden'; d.append(n, ok ? `${c.ps} PS, ${c.eng || 'V' + c.cyl}, ${c.top} km/h, 0–100 in ${c.acc.toLocaleString('de-CH')} s` : 'Such ihn am Strassenrand'); g.append(d); } b.append(g); });
$('go').onclick = play; $('oMap').onclick = showMap; $('oSet').onclick = settings; $('oGar').onclick = garage; $('pBack').onclick = () => { $('panel').hidden = true; if (G.fromHud) { G.fromHud = false; play(); } };
const setCam = () => { G.view = (G.view + 1) % 4; $('camName').textContent = VIEWS[G.view]; document.body.classList.toggle('cock', G.view === 2); toast('Kamera: ' + VIEWS[G.view], 1100); }; G.setCam = setCam;
bindInput({ cam: () => G.mode === 'car' && setCam(), use, menu, map: () => { if (G.state === 'play') { menu(); G.fromHud = true; showMap(); } }, horn: v => sound.horn(v && G.mode === 'car') });
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G.state === 'play') menu(); sound.c?.suspend(); } else if (sound.c) sound.c.resume(); });
document.addEventListener('contextmenu', e => e.preventDefault());

/* ---------- Schleife ---------- */
let last = 0, n = 0, time = 0, acc = 0, slow = 0, lastCity = ''; const dirV = new THREE.Vector3();
function sim(dt) {
  const i = readInput(dt), foot = G.mode === 'foot'; let near = parked.filter(p => Math.hypot(p.x - focus().x, p.z - focus().z) < 60); const tr = traffic.cars.filter(c => c.on);
  if (!foot) { const I = anim ? { steer: 0, gas: 0, brake: 0, hand: true } : i, S = Math.max(1, Math.ceil(dt / .0125)); for (let k = 0; k < S; k++) { const ev = veh.step(dt / S, I, near.concat(tr), scatter); if (ev === 'wasser' && !anim) { anim = 'x'; fade(1); setTimeout(() => { let nr = null; for (let r = 0; r < 260 && !nr; r += 20) for (let a = 0; a < 12 && !nr; a++) nr = nearestRoad(veh.x + Math.cos(a * .52) * r, veh.z + Math.sin(a * .52) * r, true); const o = {}; if (nr) { roadPos(nr.r, nr.s, 2.1, o); teleport(o.x, o.z, o.yaw); } fade(0); anim = null; toast('Das Auto mag kein Wasser. Zurück auf der Strasse.'); }, 320); break; } } if (veh.hitNew > .15) { sound.thump(veh.hitNew * .9); } veh.hitNew = 0; veh.pose(); veh.spin(dt); veh.off = ground(veh.x, veh.z).t !== 1; const n0 = TIMES[set.time].night; veh.car.mats.tail.emissiveIntensity = i.brake && veh.vx > .5 ? 4 : n0 > .1 ? 1.4 : .6; }
  else { if (!anim) person.step(dt, i.mx, i.my, G.camYaw - inp.look[0], i.run, near.concat(tr)); let b = null, bd = 3.1; for (const p of parked) if (p.car) { for (const s of [1, -1]) { const e = sidePos(p.x, p.z, p.yaw, s, 1.2), d = Math.hypot(e.x - person.x, e.z - person.z); if (d < bd) { bd = d; b = p; } } } useTarget = b; }
  traffic.update(dt, focus(), foot ? [...near, { x: person.x, z: person.z, hl: .3 }] : [...near, veh]);
  const B = $('bUse'), L = B.lastElementChild, txt = foot ? useTarget ? 'Einsteigen: ' + CARS.find(c => c.id === useTarget.id).name : 'Einsteigen' : 'Aussteigen'; if (L.textContent !== txt) L.textContent = txt; const nearCar = !foot && veh.kmh < 6 && near.some(p => Math.hypot(p.x - veh.x, p.z - veh.z) < 22); B.className = foot ? useTarget ? 'hot' : 'dim' : veh.kmh < 6 ? nearCar ? 'hot' : '' : 'dim';
}
function loop(t) {
  requestAnimationFrame(loop); const raw = (t - last) / 1000; last = t; if (G.pause) return; const dt = clamp(raw, .001, .05); time += dt; n++;
  if (G.state === 'play') sim(dt); else if (G.mode === 'car') { veh.pose(); veh.spin(0); }
  if (G.state === 'menu' && $('sub').hidden === false) { const a = time * .12 + veh.yaw + 2.6, D = 6.6; cam.position.set(veh.x + Math.sin(a) * D, veh.y + 1.35, veh.z + Math.cos(a) * D); cam.position.y = Math.max(cam.position.y, ground(cam.position.x, cam.position.z).y + .5); cam.fov = 42; cam.near = .3; cam.lookAt(veh.x + Math.cos(a) * 1.6, veh.y + .55, veh.z - Math.sin(a) * 1.6); cam.updateProjectionMatrix(); fov = 42; } else chase(dt);
  render(dt); if (sound.c) { sound.on = set.sound; sound.update(veh, G.mode === 'car' && G.state === 'play', G.view === 2, G.state === 'play' ? .85 : 0); }
  if (G.state === 'play') { if (n % 2 === 0 && G.mode === 'car') drawDial(veh); if (n % 4 === 0) { const f = focus(); drawMini(f.x, f.z, f.yaw, parked); } if (n % 20 === 0) { const [a, b] = placeInfo(focus().x, focus().z); $('place').firstElementChild.textContent = a; $('place').lastElementChild.textContent = b; if (b === 'Ortsgebiet' && a !== lastCity) { if (lastCity !== '') toast(a, 2200); } lastCity = b === 'Ortsgebiet' ? a : '-'; } if (n % 600 === 0) save(); }
  // Auflösung an Leistung anpassen
  if (raw < .2 && G.state === 'play' && !url.has('shot')) { acc = lerp(acc || raw, raw, .03); if (n % 90 === 0) { if (acc > 1 / 38 && pr > prMax * .62) { pr = Math.max(prMax * .62, pr * .88); resize(); } else if (acc < 1 / 57 && pr < prMax && ++slow > 5) { slow = 0; pr = Math.min(prMax, pr * 1.07); resize(); } } }
}
function render(dt) {
  const f = focus(); cam.getWorldDirection(dirV); const l = Math.hypot(dirV.x, dirV.z) || 1; dirV.x /= l; dirV.z /= l; const c = { x: cam.position.x, y: f.y, z: cam.position.z };
  terrain.update(c, 3.5); scatter.update(c, dirV, false, 3); if (grass) grass.update(f, veh.kmh > 110 && G.mode === 'car'); if (n % 10 === 0) { updateParked(); for (const p of scene.userData.props) { const d = Math.hypot(p.position.x - c.x, p.position.z - c.z); p.visible = d < p.userData.far * (set.q === 'niedrig' ? .6 : 1); if (p.isMesh) p.castShadow = d < 220; } for (const m of scene.userData.roadTiles) { const s = m.geometry.boundingSphere; m.visible = Math.hypot(s.center.x - c.x, s.center.z - c.z) < s.radius + (m.userData.near ? 520 : 1700); if (m.material === facade) m.castShadow = Math.hypot(s.center.x - c.x, s.center.z - c.z) < s.radius + 90; } }
  sky.update({ x: f.x + dirV.x * q.range * .6, y: f.y, z: f.z + dirV.z * q.range * .6 }, time); water.uT.value = time; scatter.treeMats.wind.uT.value = time;
  if (beams.visible) { const v = veh; beamRig.position.set(v.x + Math.sin(v.yaw) * 1.9, v.y + .75, v.z + Math.cos(v.yaw) * 1.9); beamRig.rotation.set(-v.pitch, v.yaw, 0, 'YXZ'); }
  if (G.mode === 'car' && G.view === 2 && n % 3 === 0 && veh.car.gauge) { cockpitDisplay(veh.car.gauge.g, veh, 512, 230); veh.car.gauge.t.needsUpdate = true; }
  renderer.render(scene, cam);
}
G.shot = (x, y, z, tx, ty, tz, f = 55) => { G.pause = 1; document.getElementById('hud').hidden = true; document.getElementById('menu').hidden = true; if (y < 60 || y < ground(x, z).y) y += ground(x, z).y; cam.near = .3; cam.fov = f; cam.up.set(0, 1, 0); cam.position.set(x, y, z); cam.lookAt(tx, ty, tz); cam.updateProjectionMatrix(); G.loadAll(); const k = {}; const o = [veh.x, veh.y, veh.z]; if (G.mode === 'car') { veh.x = x + (tx - x) * .15; veh.z = z + (tz - z) * .15; veh.y = ground(veh.x, veh.z).y; } if (grass) { grass.at = null; grass.gen = null; for (let i = 0; i < 60; i++) grass.update(veh, false); } n = 10; render(.01); updateParked(true); render(.01); render(.01); [veh.x, veh.y, veh.z] = o; };
G.drive = (ri, dir, T, dt = 1 / 60, vmax = 60) => { const r = roads[ri], o = {}; roadPos(r, dir > 0 ? 60 : r.len - 60, dir * 2.1, o); teleport(o.x, o.z, o.yaw + (dir > 0 ? 0 : Math.PI)); const R = { hits: 0, max: 0, t100: 0, off: 0, air: 0, water: 0 }; let t = 0, s = 30; for (; t < T; t += dt) { const nr = nearestRoad(veh.x, veh.z, true); let S = nr && nr.r === r ? nr.s : s; s = S; const v = Math.abs(veh.vx), a = clamp(S + dir * (7 + v * .55), 0, r.len); roadPos(r, a, dir * 2.1, o); let e = Math.atan2(o.x - veh.x, o.z - veh.z) - veh.yaw; e = Math.atan2(Math.sin(e), Math.cos(e)); let curv = 0; for (let k = 10; k < 20 + v * 2.2; k += 8) { const p = {}, q = {}; roadPos(r, clamp(S + dir * k, 0, r.len), 0, p); roadPos(r, clamp(S + dir * (k + 9), 0, r.len), 0, q); let y = Math.abs(p.yaw - q.yaw) % 6.283; if (y > 3.14) y = 6.283 - y; curv = Math.max(curv, y / 9); } const vt = Math.min(vmax, Math.sqrt(9 / Math.max(curv, .0005))); const ev = veh.step(dt, { steer: clamp(e * 4, -1, 1), gas: v < vt ? 1 : 0, brake: v > vt + 3 ? 1 : 0, hand: false }, [], null); if (ev) { R.water++; break; } if (veh.hitNew > .1) { R.hits++; veh.hitNew = 0; } R.max = Math.max(R.max, veh.kmh | 0); if (!R.t100 && veh.kmh >= 100) R.t100 = +t.toFixed(1); if (nr && nr.d > r.hw) R.off++; if (veh.air) R.air++; if ((dir > 0 ? r.len - S : S) < 40) break; } R.t = +t.toFixed(0); R.end = +((dir > 0 ? r.len - s : s)).toFixed(0); return [r.a, r.b, R]; };
G.render = render; G.chase = chase; G.sim = sim; G.loadAll = () => { for (let i = 0; i < 4000; i++) { const c = cam.position, a = terrain.update(c, 40); const b = scatter.update(c, { x: 0, z: 1 }, true, 40); if (a && b) break; } };
boot().catch(e => { console.error(e); $('lt').textContent = 'Fehler beim Start: ' + e.message + '. Bitte Seite neu laden.'; });
