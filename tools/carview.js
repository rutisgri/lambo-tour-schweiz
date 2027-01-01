import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ALL, CARS, buildCar } from '../src/cars.js';
const q=new URLSearchParams(location.search), W=1500,H=1000;
const r=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}); r.setSize(W,H); document.body.append(r.domElement); r.toneMapping=THREE.ACESFilmicToneMapping; r.shadowMap.enabled=true;
const s=new THREE.Scene(); s.background=new THREE.Color('#9fb0bd'); s.environment=new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(),.04).texture; s.environmentIntensity=.7;
const L=new THREE.DirectionalLight('#fff',2.6); L.position.set(4,8,5); L.castShadow=true; L.shadow.mapSize.set(2048,2048); for(const k of['left','bottom'])L.shadow.camera[k]=-4; for(const k of['right','top'])L.shadow.camera[k]=4; s.add(L);
const fl=new THREE.Mesh(new THREE.PlaneGeometry(60,60).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({color:'#6d7072',roughness:.9})); fl.receiveShadow=true; s.add(fl);
const d=ALL.find(c=>c.id===q.get('c'))||CARS[+q.get('c')||0]; const t0=performance.now(); const c=buildCar(d); const ms=performance.now()-t0; s.add(c.root); let tri=0; c.root.traverse(o=>{if(o.isMesh)tri+=o.geometry.attributes.position.count/3});
if(q.get('d'))c.door(+q.get('d'));window.INFO=`${d.name} ${ms.toFixed(0)}ms ${tri} tris`;
const V=[[[4.2,1.5,4.6],[0,.5,.1]],[[-4,1.7,-4.6],[0,.5,-.1]],[[6.2,.75,0],[0,.55,0]],[[1.2,4.6,3.2],[0,.4,0]]];
r.setScissorTest(true);
const cock=q.get('v')==='in';
if(cock){const e=c.G.eye;const cam=new THREE.PerspectiveCamera(72,W/H,.03,100);cam.position.set(...e);cam.lookAt(e[0],e[1]-.18,e[2]+2);r.setScissorTest(false);r.render(s,cam);}
else if(q.get('v')==='f'){const cam=new THREE.PerspectiveCamera(26,W/H,.1,100);cam.position.set(...(q.get('p')||'2.5,1.2,6').split(',').map(Number));cam.lookAt(0,.5,0);r.setScissorTest(false);r.render(s,cam);}
else V.forEach(([p,t],i)=>{const cam=new THREE.PerspectiveCamera(30,W/H,.1,100);cam.position.set(...p);cam.lookAt(...t);const x=(i%2)*W/2,y=i<2?H/2:0;r.setViewport(x,y,W/2,H/2);r.setScissor(x,y,W/2,H/2);r.render(s,cam);});
window.DONE=1;
