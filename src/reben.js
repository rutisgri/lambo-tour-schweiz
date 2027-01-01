// Löhninger Rebberg am Randenhang: Rebzeilen quer zum Hang
import * as THREE from 'three';
import { rebAt, clearDist, height, cityAt } from './world.js';
import { houseAt } from './town.js';
import { CELL as C } from './textures.js';
import { Mesh } from './munot.js';
export function buildReben(scene, facade) {
  const V = []; for (let z = -3560; z < -3438; z += 2.4) for (let x = 668; x < 806; x += 2.05) { if (!rebAt(x, z) || clearDist(x, z) < 3.2 || houseAt(x, z, 3) || Math.floor(x / 41) * 41 + 2.1 > x) continue; V.push([x, height(x, z), z]); } if (!V.length) return;
  const g = new Mesh(); g.box(0, .45, 0, 2.05, .95, .42, C.leaf); for (const e of [-1, 1]) g.box(e * .6, 0, 0, .07, 1.55, .07, C.wood); const me = new THREE.InstancedMesh(g.build(), facade, V.length), m = new THREE.Matrix4(); V.forEach((v, i) => { const s = (height(v[0] + 1, v[2]) - height(v[0] - 1, v[2])) / 2; m.makeShear(s, 0, 0, 0, 0, 0).setPosition(v[0] - 737, v[1], v[2] + 3500); me.setMatrixAt(i, m); });
  me.position.set(737, 0, -3500); me.receiveShadow = true; me.frustumCulled = false; me.userData.far = 800; scene.add(me); (scene.userData.props ||= []).push(me);
}
