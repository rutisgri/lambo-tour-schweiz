// Himmel, Sonne, Umgebungslicht, Nebel
import * as THREE from 'three';
export const TIMES = {
  tag: { name: 'Tag', sun: [-.42, .62, .55], sunC: '#fff1dc', sunI: 3.1, top: '#2f6fc4', mid: '#7fb0e2', hor: '#c9dcea', fog: '#b4cadc', env: 1.05, dens: .00026, glow: .5, night: 0, exp: 1.0 },
  abend: { name: 'Abend', sun: [-.75, .2, .5], sunC: '#ffb06a', sunI: 3.0, top: '#34518f', mid: '#8fa3cc', hor: '#ffc18a', fog: '#d3aa94', env: 1.45, dens: .00030, glow: 1.2, night: .35, exp: .95 },
  nacht: { name: 'Nacht', sun: [-.4, .5, -.5], sunC: '#9fb8ff', sunI: 1.0, top: '#050a18', mid: '#0c1730', hor: '#1b2946', fog: '#101a2e', env: 2.2, dens: .00034, glow: .15, night: 1, exp: 1.15 },
};
const FS = `varying vec3 vD; uniform vec3 top,mid,hor,sunC,sun; uniform float glow,night,time;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+17.;a*=.5;}return s;}
void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); vec3 c=mix(hor,mid,smoothstep(0.,.22,y)); c=mix(c,top,smoothstep(.12,.85,y));
 float s=max(dot(d,sun),0.); c+=sunC*(pow(s,6.)*.10+pow(s,40.)*.22)*glow; float disc=smoothstep(.9994,.9997,s);
 vec2 p=d.xz/(d.y+.16); vec2 q=p*1.15+vec2(time*.004,0.); float f=fb(q), f2=fb(q+sun.xz*.12); float cv=smoothstep(.50,.74,f)*smoothstep(.015,.16,d.y); float lit=clamp(.62+(f-f2)*3.2,0.,1.);
 vec3 cc=mix(mix(mid,hor,.35)*.78,mix(vec3(1.),sunC,.45)*1.12,lit); cc=mix(cc,hor*.35+.01,night*night*.93); c=mix(c,cc,cv*.9); float ci=smoothstep(.45,.9,fb(p*vec2(.5,2.6)+9.))*smoothstep(.05,.3,d.y)*.28; c=mix(c,mix(hor,vec3(1.),.6)*(1.-night*.85),ci*(1.-cv));
 c+=disc*sunC*(night>.9?1.6:7.)*(1.-cv);
 if(night>.9){vec2 g=d.xz/(1.+d.y)*260.;vec2 k=floor(g);float r=h(k);vec2 o=fract(g)-.5;c+=vec3(.9,.95,1.)*step(.985,r)*smoothstep(.22,.0,length(o))*(1.-cv)*(r-.985)*60.*smoothstep(.02,.2,d.y);}
 if(d.y<0.) c=mix(hor,hor*.55,smoothstep(0.,-.25,d.y));
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
const HALL = new THREE.Vector3(.16, .97, .12);
export class Sky {
  constructor(renderer, scene, shadow) {
    this.r = renderer; this.scene = scene; this.u = { top: { value: new THREE.Color() }, mid: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunC: { value: new THREE.Color() }, sun: { value: new THREE.Vector3() }, glow: { value: 1 }, night: { value: 0 }, time: { value: 0 } };
    const mat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: 'varying vec3 vD; void main(){vD=position; vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.); gl_Position=p.xyww;}', fragmentShader: FS, side: THREE.BackSide, depthWrite: false, fog: false });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(10, 32, 20), mat); this.dome.frustumCulled = false; this.dome.renderOrder = -10; scene.add(this.dome);
    this.light = new THREE.DirectionalLight('#fff', 3); this.light.castShadow = shadow > 0; const s = this.light.shadow; s.mapSize.set(shadow || 512, shadow || 512); s.bias = -.0004; s.normalBias = .05; s.radius = 2; scene.add(this.light, this.light.target);
    this.setRange(60); this.pm = new THREE.PMREMGenerator(renderer);
    scene.fog = new THREE.FogExp2('#fff', .0003);
  }
  setRange(r) { const c = this.light.shadow.camera; this.range = r; c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = 420; c.updateProjectionMatrix(); }
  set(id) {
    this.fl = false; if (this.in) { this.id = id; this.T = TIMES[id]; this.in = false; this.set(id); this.hall(true); return; } const T = this.T = TIMES[id]; this.id = id; for (const k of ['top', 'mid', 'hor']) this.u[k].value.set(T[k]); this.u.sunC.value.set(T.sunC); this.u.sun.value.set(...T.sun).normalize(); this.u.glow.value = T.glow; this.u.night.value = T.night;
    this.light.color.set(T.sunC); this.light.intensity = T.sunI; this.scene.fog.color.set(T.fog); this.scene.fog.density = T.dens; this.r.toneMappingExposure = T.exp;
    const es = new THREE.Scene(), d = new THREE.Mesh(this.dome.geometry, this.dome.material.clone()); d.material.uniforms = this.u; const g = new THREE.Mesh(new THREE.CircleGeometry(9, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(T.night > .9 ? '#0b0f12' : '#8a8768').multiplyScalar(T.night > .5 ? 1 : .8) })); g.position.y = -.9; es.add(d, g);
    const old = this.env; this.env = this.pm.fromScene(es, .01, .1, 50); this.scene.environment = this.env.texture; this.scene.environmentIntensity = T.env; old?.dispose();
  }
  lamps() { if (!this.henv) { const s = new THREE.Scene(), B = c => new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), side: 2 }), m = new THREE.Mesh(new THREE.BoxGeometry(20, 7, 14), [B([.5, .48, .45]), B([.5, .48, .45]), B([.5, .42, .32]), B([.85, .9, .95]), B([.42, .4, .4]), B([.42, .4, .4])]); s.add(m); for (let i = -3; i < 4; i++) for (const z of [-4, 0, 4]) { const l = new THREE.Mesh(new THREE.BoxGeometry(1.5, .05, .5), B([9, 9, 9.4])); l.position.set(i * 2.7, 3.2, z); s.add(l); } this.henv = this.pm.fromScene(s, .02, .1, 50); } }
  // Flutlicht im Stadion bei Nacht: der Himmel bleibt dunkel, das Feld hell
  flood(on) { if (!!this.fl === on || this.in) return; if (!on) { this.set(this.id); return; } this.fl = true; this.lamps(); this.scene.environment = this.henv.texture; this.scene.environmentIntensity = .5; this.light.color.set('#f4f8ff'); this.light.intensity = 2.1; this.r.toneMappingExposure = 1; }
  // Hallenlicht: helle Deckenlampen statt Sonne, eigene Umgebung für Spiegelungen
  hall(on) { if (!!this.in === on) return; this.in = on; const T = this.T; if (!on) { this.set(this.id); return; } this.lamps(); this.scene.environment = this.henv.texture; this.scene.environmentIntensity = .62; this.light.color.set('#f6f9ff'); this.light.intensity = 1.9; this.scene.fog.density = 0; this.r.toneMappingExposure = .95; }
  update(p, t) { // Schattenkamera rasterfest nachführen
    this.u.time.value = t; const q = this.range * 2 / this.light.shadow.mapSize.x * 4, s = this.in || this.fl ? HALL : this.u.sun.value; const x = Math.round(p.x / q) * q, y = Math.round(p.y / q) * q, z = Math.round(p.z / q) * q;
    this.light.target.position.set(x, y, z); this.light.position.set(x + s.x * 200, y + s.y * 200, z + s.z * 200);
  }
}
