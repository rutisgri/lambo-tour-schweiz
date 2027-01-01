// node tools/shot.mjs carview "c=0" out.png ...
import { chromium } from 'playwright-core'; import http from 'http'; import fs from 'fs'; import esbuild from 'esbuild';
const [,, ...a]=process.argv; await esbuild.build({entryPoints:['tools/carview.js'],bundle:true,outfile:'/tmp/tmp-carview.js',format:'esm',logLevel:'error'});
const srv=http.createServer((q,r)=>{const u=q.url.split('?')[0];r.setHeader('content-type',u.endsWith('.js')?'text/javascript':'text/html');r.end(fs.readFileSync(u.endsWith('.js')?'/tmp/tmp-carview.js':'tools/carview.html'))}).listen(0); const port=srv.address().port;
const b=await chromium.launch({executablePath:fs.existsSync('/usr/bin/google-chrome')?'/usr/bin/google-chrome':undefined,args:['--no-sandbox','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const jobs=[];for(let i=0;i<a.length;i+=2)jobs.push([a[i],a[i+1]]);
await Promise.all(jobs.map(async([q,o])=>{const p=await b.newPage({viewport:{width:1500,height:1000}});p.on('pageerror',e=>console.log('ERR',e.message,e.stack?.split('\n')[1]));p.on('console',m=>m.type()==='error'&&console.log(m.text()));await p.goto(`http://localhost:${port}/x.html?${q}`);await p.waitForFunction('window.DONE',{timeout:50000}).catch(e=>console.log(e.message));console.log(await p.evaluate('window.INFO'));await p.screenshot({path:o});}));
await b.close();srv.close();
