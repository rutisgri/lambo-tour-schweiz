// Plätze für Bootsstege suchen (Ufer nahe der Strasse, genug Tiefe, keine Gebäude) -> src/data/piers.js. Aufruf: node tools/piers.mjs
import fs from 'fs'; import { execSync } from 'child_process';
const js = `
const w=await import('/src/world.js'),{boxesAt}=await import('/src/city.js'),{W,lakeAt,height,nearestRoad,roadDist,cityAt,SIZE,airAt}=w,out=[],info=[],far=(x,z)=>{let d=1e9,y=0,k=0;for(const r of w.roads)for(let i=0;i<r.n;i+=2){const e=Math.hypot(r.X[i]-x,r.Z[i]-z);if(e<d&&r.B[i]<.02){d=e;y=r.Y[i];k=r.k}}return{d,y,k}};
W.lakes.forEach(([y,p],li)=>{ if(li===12)return;let A=0;p.forEach((q,j)=>{const n=p[(j+1)%p.length];A+=q[0]*n[1]-n[0]*q[1]});A=Math.abs(A/2);const max=A>4e5?6:A>2e5?4:A>1e5?3:A>5e4?2:1,C=[],why={};
 for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],l=Math.hypot(b[0]-a[0],b[1]-a[1]);if(l<1)continue;for(let s=0;s<l;s+=9){let x=a[0]+(b[0]-a[0])*s/l,z=a[1]+(b[1]-a[1])*s/l,nx=(b[1]-a[1])/l,nz=-(b[0]-a[0])/l;if(lakeAt(x+nx*4,z+nz*4)==null){nx=-nx;nz=-nz}
  const bad=k=>{why[k]=(why[k]||0)+1};for(const q of [0,.35,-.35]){const cx=nx*Math.cos(q)-nz*Math.sin(q),cz=nx*Math.sin(q)+nz*Math.cos(q),P=(u,v)=>[x+cx*u-cz*v,z+cz*u+cx*v];
  if(x<SIZE.x0+300||x>SIZE.x1-300||z<SIZE.z0+300||z>SIZE.z1-300){bad('rand');continue}
  // Uferlinie suchen: wo das Gelände den Deckrand erreicht
  let u0=null;for(let u=12;u>-16;u-=1){if(height(...P(u,0))>y+.45){u0=u;break}}if(u0==null){bad('ufer');continue}
  const Q=(u,v)=>P(u0+u,v),h=height(...Q(-2.5,0));if(h>y+2.2){bad('steil');continue}if([10,16,22,30,45].some(u=>[-5,0,5].some(v=>lakeAt(...Q(u,v))==null||y-height(...Q(u,v))<.6))){bad('flach');continue}
  if([-25,25].some(v=>lakeAt(...Q(38,v))==null)){bad('eng');continue}let hit=false;for(let u=-8;u<30&&!hit;u+=2)for(const v of [-5,-2,0,2,5]){const g=Q(u,v);if(roadDist(...g)<2.5||airAt(g[0],g[1],10)||boxesAt(...g).some(b=>{const c=Math.cos(b.r),s=Math.sin(b.r),dx=g[0]-b.x,dz=g[1]-b.z;return Math.abs(c*dx-s*dz)<b.w/2+1.5&&Math.abs(s*dx+c*dz)<b.d/2+1.5})){hit=true;break}}if(hit){bad('besetzt');continue}
  const o=Q(0,0),n=far(...o);if(n.d>1100){bad('strasse');continue}const rise=Math.abs(n.y-y);if(rise>14||height(...Q(-13,0))>y+3.2||n.d>58&&rise>n.d*.12){bad('hoch');continue}const c=cityAt(...o);C.push({x:o[0],z:o[1],yaw:Math.atan2(cx,cz),y,li,d:n.d,k:n.k,c:c.c.n,sc:n.d*(n.d>58?1.6:1)+rise*3+Math.max(0,h-y-.8)*12+Math.min(c.d,900)*.04+(n.k?14:0)+Math.abs(q)*10})}}}
 C.sort((a,b)=>a.sc-b.sc);const T=[];for(const c of C){if(T.length>=max||T.length&&c.d>420)break;if(T.every(t=>Math.hypot(t.x-c.x,t.z-c.z)>330))T.push(c)}out.push(...T);info.push([li,C.length,T.map(t=>t.c+' '+(t.d|0)),why])});return {out,info}`;
fs.writeFileSync('/tmp/piers.json', JSON.stringify([{ o: '/tmp/piers.png', url: 'q=niedrig&notraffic', js }]));
const r = execSync('node tools/play.mjs /tmp/piers.json 1', { maxBuffer: 1e8 }).toString(), l = r.split('\n').find(l => l.includes('{"out"')); if (!l) { console.log(r); process.exit(1); } const d = JSON.parse(l.slice(l.indexOf('{')));
for (const i of d.info) console.log(JSON.stringify(i)); const f = v => +v.toFixed(2);
fs.writeFileSync('src/data/piers.js', '// Generiert von tools/piers.mjs: Bootsstege [x, z, Richtung zum See, Seehöhe, See]\nexport const PIERLIST=' + JSON.stringify(d.out.map(p => [f(p.x), f(p.z), f(p.yaw), p.y, p.li])) + ';\n'); console.log(d.out.length, 'Stege');
