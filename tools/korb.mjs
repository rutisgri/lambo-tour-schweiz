// Trefferfenster der Freiwürfe je Stufe: node tools/korb.mjs
import { Shot, LVL, IDEAL } from '../src/korb.js';
const go = (a, p, lv) => { const s = new Shot(a, p, lv); let n = 0; while (!s.done && n++ < 2000) s.step(1 / 60); return s; };
for (const lv in LVL) { let r = '', w = 0, clean = 0; for (let i = 0; i <= 100; i++) { const s = go(0, i / 100, lv); r += s.hit ? s.rim ? 'o' : '#' : '.'; w += s.hit; clean += s.hit && !s.rim; } console.log(lv, r, 'Fenster', (w / 100 * LVL[lv].t * 1000 | 0) + 'ms', 'sauber', clean); r = ''; for (let i = -40; i <= 40; i++) { const s = go(i / 10 * Math.PI / 180, IDEAL, lv); r += s.hit ? s.rim ? 'o' : '#' : '.'; } console.log('  Richtung -4..4 Grad', r); }
