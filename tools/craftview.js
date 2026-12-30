import * as THREE from 'three';
import { CRAFT, buildCraft, poseCraft } from '../src/aircraft.js';
import { Sky } from '../src/sky.js';
const q = new URLSearchParams(location.search), c = document.querySelector('canvas') || document.body.appendChild(document.createElement('canvas')), W = 1500, H = 1000;
const r = new THREE.WebGLRenderer({ canvas: c, antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H); r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = true; const s = new THREE.Scene(), sky = new Sky(r, s, 2048); sky.setRange(14); sky.set('tag'); sky.update({ x: 0, y: 0, z: 0 }, 1);
const f = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#8b8d8c', roughness: .9 })); f.receiveShadow = true; s.add(f);
const o = buildCraft(CRAFT[+q.get('c') || 0]); s.add(o.root); poseCraft(o, { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, pw: +(q.get('pw') || 0), air: 0 }, .01); let t = 0; for (const m of Object.values(o.G.g)) t += m.attributes.position.count / 3;
let [x, y, z, tx, ty, tz, fov] = (q.get('p') || '9,4,12,0,1.8,0,38').split(',').map(Number); if (q.has('in')) { o.shell.visible = false; o.inner.visible = true;[x, y, z] = o.G.eye; tx = x; ty = y - .15; tz = z + 5; fov = 70; } const cam = new THREE.PerspectiveCamera(fov, W / H, .05, 500); cam.position.set(x, y, z); cam.lookAt(tx, ty, tz); r.render(s, cam); window.DONE = 'tris ' + t;
