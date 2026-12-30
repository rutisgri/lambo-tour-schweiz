// Prüft im Handyformat, ob sich die Menüseiten per Finger scrollen lassen: node tools/touch.mjs [Bildordner]
import { chromium } from 'playwright-core'; import http from 'http'; import fs from 'fs'; import path from 'path';
const MT={'.js':'text/javascript','.html':'text/html','.css':'text/css'},out=process.argv[2]||'/tmp';
const srv=http.createServer((q,r)=>{const f=(process.env.ROOT||'.')+q.url.split('?')[0].replace(/\/$/,'/index.html');if(!fs.existsSync(f)){r.statusCode=404;return r.end()}r.setHeader('content-type',MT[path.extname(f)]||'application/octet-stream');r.end(fs.readFileSync(f))}).listen(0);
const b=await chromium.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',args:['--no-sandbox','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
for(const [w,h] of [[780,360],[640,320],[360,740]]){
 const c=await b.newContext({viewport:{width:w,height:h},hasTouch:true,isMobile:true}),p=await c.newPage();p.on('pageerror',e=>console.log('ERR',e.message));
 await p.goto(`http://localhost:${srv.address().port}/index.html?fresh&shot&q=niedrig&notraffic`);await p.waitForFunction('window.G&&G.state!=="boot"',null,{timeout:100000});
 await p.evaluate('G.pause=1');const cdp=await c.newCDPSession(p);
 const swipe=async()=>{const x=w/2;await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:h-50}]});for(let y=h-60;y>30;y-=15){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y}]});await p.waitForTimeout(16)}await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForTimeout(700)};
 const rep=async(n,last)=>{for(let i=0;i<4;i++)await swipe();const r=await p.evaluate(s=>{const e=[...document.querySelectorAll(s)].pop().getBoundingClientRect(),k=document.getElementById('pBack').getBoundingClientRect();return{unten:Math.round(e.bottom),sichtbar:e.bottom<=innerHeight+1&&e.top>=0,zurueck:Math.round(k.top)}},last);console.log(w+'x'+h,n,JSON.stringify(r));await p.screenshot({path:`${out}/touch-${w}-${n}.png`})};
 await rep('menue','#acts button');
 for(const [id,n,l] of [['oGar','autos','.cars div'],['oSet','einstellungen','#pBody p'],['oMap','karte','#map']]){await p.evaluate(i=>document.getElementById(i).click(),id);await rep(n,l);await p.tap('#pBack')}
 await c.close()}
await b.close();srv.close();
