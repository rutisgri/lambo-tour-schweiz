// Drei Spieler in drei Browserfenstern, Verbindung über die echte Lan-Klasse (tools/lan/Harness.java auf Port 7799)
import { chromium } from 'playwright-core'; import http from 'http'; import fs from 'fs'; import path from 'path';
const MT={'.js':'text/javascript','.html':'text/html','.css':'text/css'},root=process.env.ROOT||'.',N=+process.argv[2]||3,OUT=process.argv[3]||'/tmp/n';
const srv=http.createServer((q,r)=>{const u=decodeURIComponent(q.url.split('?')[0]).replace(/\/$/,'/index.html');if(u.startsWith('/lan/')){const c=[];q.on('data',d=>c.push(d));q.on('end',()=>{const o=http.request({host:'127.0.0.1',port:7799,path:u.slice(4),method:'POST'},a=>{r.statusCode=200;a.pipe(r)});o.on('error',()=>r.end());o.end(Buffer.concat(c))});return}const f=root+u;if(!fs.existsSync(f)){r.statusCode=404;return r.end()}r.setHeader('content-type',MT[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f))}).listen(0);
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--disable-renderer-backgrounding','--disable-background-timer-throttling','--disable-backgrounding-occluded-windows']});
const url=`http://localhost:${srv.address().port}/index.html?q=niedrig`,P=[];
export const names=['Anna','Beat','Carla','Dario'];
for(let i=0;i<N;i++){const c=await b.newContext({viewport:{width:640,height:320}}),p=await c.newPage();p.on('pageerror',e=>console.log(names[i],'FEHLER',e.message,(e.stack||'').split('\n').slice(1,3).join('|')));p.on('console',m=>m.type()==='error'&&!/404/.test(m.text())&&console.log(names[i],m.text().slice(0,300)));
 await p.addInitScript(n=>{const x=(k,b='')=>{const q=new XMLHttpRequest();q.open('POST','/lan/'+n+'/'+k,false);q.send(b);return q.responseText};window.LAN={host:v=>x('host',v),scan:()=>x('scan'),join:a=>x('join',a),send:(i,l)=>x('send',i+'\n'+l),kick:i=>x('kick',''+i),poll:()=>x('poll'),address:()=>x('address'),close:()=>x('close')}},names[i]);P.push(p)}
const ready=p=>p.waitForFunction('window.G&&G.state!=="boot"&&!document.getElementById("acts").hidden',null,{timeout:120000}),all=f=>Promise.all(P.map(f)),ev=(p,s)=>p.evaluate(`(async()=>{${s}})()`),shot=async k=>{await loud();await P[0].waitForTimeout(1200);await all((p,i)=>p.screenshot({path:`${OUT}_${k}${i}.png`,timeout:90000}));await quiet()};
await all(async p=>{await p.goto(url);await ready(p)});
const t0=Date.now(),quiet=()=>all(p=>ev(p,'G.R0||=G.renderer.render.bind(G.renderer);G.renderer.render=()=>{}')),loud=()=>all(p=>ev(p,'if(G.R0)G.renderer.render=G.R0')),log=(...a)=>console.log(((Date.now()-t0)/1000).toFixed(0)+'s',...a.map(x=>JSON.stringify(x)));
await quiet();await P[0].click('#oNet');await P[0].fill('#netName','Anna');await P[0].click('text=Spiel eröffnen');
for(let i=1;i<N;i++){await P[i].click('#oNet');await P[i].fill('#netName',names[i]);await P[i].fill('input[inputmode=decimal]','127.0.0.1');await P[i].click('text=Verbinden')}
await P[0].waitForFunction(`G.NET.players.size===${N}`,null,{timeout:20000});await P[0].waitForTimeout(1500);log('verbunden',await all(p=>ev(p,'return G.NET.list.map(p=>p.name+":"+p.w)')));await shot('lobby');
// Schweiz: Gäste reisen zum Gastgeber
await P[0].click('text=Durch die Schweiz fahren');await P[1].waitForFunction('G.state==="play"');for(let i=1;i<N;i++){await P[i].click('#bMenu');await P[i].click('#oNet');await P[i].click('.mates button')}
await P[0].waitForTimeout(6000);log('Schweiz',await all(p=>ev(p,'return {ich:[G.veh.x|0,G.veh.z|0],andere:[...G.mates.m.values()].map(e=>[e.name,e.v.x|0,e.v.z|0,e.car.root.visible])}')));await shot('ch');
// Fliegen: Gastgeber steigt am Flughafen in den Helikopter, die anderen sehen ihn
if(process.argv[4]==='flug'){const w=ms=>P[0].waitForTimeout(ms),see=async n=>log(n,await all(p=>ev(p,'const c=G.craft[0];return {ich:G.mode,heli:[c.x|0,c.y.toFixed(1),c.z|0,c.by,c.pw.toFixed(1)],park:G.parked.length,andere:[...G.mates.m.values()].map(e=>[e.name,e.car.root.visible,e.person.root.visible,e.tag.visible])}')));
await all(p=>ev(p,'await G.travelAir(G.AIR[0])'));await w(1500);await see('Flughafen');await ev(P[0],"await G.use()");await w(800);await ev(P[0],"const c=G.craft[0],[a,b]=c.o.G.door,s=Math.sin(c.yaw),k=Math.cos(c.yaw);G.person.x=c.x+k*(a+.5)+s*b;G.person.z=c.z-s*(a+.5)+k*b;await new Promise(r=>setTimeout(r,1200));await G.use()");await w(2500);await see('eingestiegen');
await P[0].keyboard.down('w');await w(9000);await shot('flug');await see('fliegt');await quiet();await P[0].keyboard.up('w');await P[0].keyboard.down('ArrowUp');await w(3000);await P[0].keyboard.up('ArrowUp');await w(3000);await P[0].keyboard.down('s');await P[0].waitForFunction('G.fly.land',null,{timeout:60000});await P[0].keyboard.up('s');await w(1500);await see('gelandet');await ev(P[0],'await G.use()');await w(1500);await see('ausgestiegen');
await ev(P[1],"await G.use()");await w(900);await ev(P[1],"const c=G.craft[0],[a,b]=c.o.G.door,s=Math.sin(c.yaw),k=Math.cos(c.yaw);G.person.x=c.x+k*(a+.5)+s*b;G.person.z=c.z-s*(a+.5)+k*b;await new Promise(r=>setTimeout(r,1500));await G.use()");await w(2500);await see('Gast steigt ein');
await ev(P[0],"const q=G.lastCar;window.Q=q;G.teleport(q.x+0,q.z,q.yaw)");await w(2500);await see('Gastgeber im Auto');await ev(P[1],'await G.travel(G.W.cities[2])');await w(2500);await see('Gast gereist');await b.close();srv.close();process.exit()}
// aussteigen und Auto wechseln
await ev(P[0],"const q=G.parked[0];G.teleport(q.x+5,q.z,0);await new Promise(r=>setTimeout(r,2500));await G.use();await new Promise(r=>setTimeout(r,1500))");log('zu Fuss',await ev(P[1],'return G.NET.players.get(0).foot'));
await ev(P[0],"const q=G.parked[0];window.Q=[q.id,q.x,q.z];const h=G.person;h.x=q.x+Math.cos(q.yaw)*1.4;h.z=q.z-Math.sin(q.yaw)*1.4");await P[0].waitForTimeout(1500);await ev(P[0],'await G.use()');await P[0].waitForTimeout(1500);
log('gewechselt',await ev(P[0],'return [Q,G.veh.def.id,G.parked.length]'),await ev(P[1],'return [G.NET.players.get(0).car,G.parked.length,G.parked.slice(-1)[0].id]'));
// Rennen
const old=all(p=>ev(p,'window.OLD=1'));await old;await ev(P[0],"G.netRace({track:'redbullring',laps:1,n:3,lv:'mittel',car:'sf90'})");await all(p=>p.waitForFunction('!window.OLD',null,{timeout:60000}));await all(ready);log('geladen');await quiet();
await all(p=>p.waitForFunction('G.race&&G.race.phase!=="warten"',null,{timeout:90000}));log('Ampel',await all(p=>ev(p,'return [G.race.all.map(c=>c.i+c.name),G.race.go.toFixed(2)]')));
await all(p=>p.waitForFunction('G.race.phase==="rennen"',null,{timeout:90000}));
// eigenes Auto automatisch fahren
await all(p=>ev(p,"const r=G.race,m=r.me,v=G.veh,st=v.step.bind(v);v.step=(dt,i,o,f)=>st(dt,r.phase==='rennen'?m.drive(dt,r.all,.85):i,o,f)"));
for(const w of [12000,15000]){await P[0].waitForTimeout(w);log('Stand',await all(p=>ev(p,'return G.race.order().map(c=>c.name+" "+c.prog.toFixed(0)).join(", ")+" t"+G.race.t.toFixed(1)')))}
await shot('race');
// Ziel abkürzen: Gastgeber setzt niemanden um, jede Seite kürzt die Rundenzahl der Strecke für sich selbst
if(process.argv[4]!=='kurz'){await all(p=>p.waitForFunction('G.race.phase==="ziel"',null,{timeout:420000}));await P[0].waitForTimeout(6000);log('Ziel',await all(p=>ev(p,'return document.querySelector(".res")?.innerText.replace(/\\n/g," ")')));await shot('ziel');
await P[0].click('text=Nochmals fahren');await P[0].waitForTimeout(2500);log('nochmals',await all(p=>ev(p,'return [G.race.phase,G.race.go.toFixed(2),G.state]')))}
await ev(P[N-1],'LAN.close()');await P[N-1].close();await P[0].waitForTimeout(2500);await ev(P[0],'return 1');
P.pop();log('nach Ausstieg',await all(p=>ev(p,'return [G.NET.players.size,G.race.all.filter(c=>c.gone).map(c=>c.name)]')));
await all(p=>ev(p,'window.OLD=1'));await P[0].click('#bMenu').catch(()=>{});await P[0].click('#oHome');await all(p=>p.waitForFunction('!window.OLD',null,{timeout:60000}));await all(ready);await P[0].waitForTimeout(3000);log('zurück',await all(p=>ev(p,'return [G.W.track?.id||"Schweiz",G.state,G.NET.players.size,[...G.mates.m.values()].map(e=>e.name)]')));
await b.close();srv.close();
