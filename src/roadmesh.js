// Strassenkörper, Trottoirs, Leitplanken, Viadukte, Lawinengalerien, Schilder
import * as THREE from 'three';
import { ORTE, DORF, built, nearestRoad, wet, roads, W, roadDist, cityAt, natH, height, lakeAt, roadPos, railDist } from './world.js';
import { Geo, smooth, lerp, rng } from './util.js';
import { CELL, cellUV } from './textures.js';
const T = 640;
class Tiles { constructor() { this.m = new Map(); } at(k, x, z) { const id = k + '|' + Math.floor(x / T) + '|' + Math.floor(z / T); let g = this.m.get(id); if (!g) this.m.set(id, g = new Geo()); return g; } }
export function km(a, b) { const R = 6371, S = 30, d = Math.hypot(a.x - b.x, a.z - b.z) * S / 1000; return Math.max(1, Math.round(d * 1.22)); }
export function buildRoads(scene, tex, facade, items) {
  const tl = new Tiles(), galleries = [], solids = [];
  const P = (r, i, o, dy = 0) => { const a = Math.max(0, i - 1), b = Math.min(r.n - 1, i + 1); let dx = r.X[b] - r.X[a], dz = r.Z[b] - r.Z[a]; if (r.k === 2 && (i === 0 || i === r.n - 1)) { dx = r.X[1] - r.X[r.n - 2]; dz = r.Z[1] - r.Z[r.n - 2]; } const l = Math.hypot(dx, dz) || 1; return [r.X[i] - dz / l * o, r.Y[i] + dy, r.Z[i] + dx / l * o]; };
  for (const r of roads) {
    r.rail = [new Uint8Array(r.n), new Uint8Array(r.n)]; const hw = r.hw, lift = r.k === 2 ? .035 : r.k === 0 ? .02 : .005; let lastG = -400;
    const city = []; for (let i = 0; i < r.n; i++) { const c = cityAt(r.X[i], r.Z[i]); city.push(c.d < c.c.r * 1.02 ? c.c : null); }
    for (let i = 0; i < r.n - 1; i++) {
      const hb = r.river ? r.hw + r.wk : r.hw, x = (r.X[i] + r.X[i + 1]) / 2, z = (r.Z[i] + r.Z[i + 1]) / 2, v0 = r.S[i] / 12, v1 = r.S[i + 1] / 12, y = (r.Y[i] + r.Y[i + 1]) / 2;
      const clear = roadDist(x, z, r.id) > -.5, C = city[i];
      const g = tl.at(r.k === 0 && clear && !(C && r.S[i] < 26) && !(C && r.len - r.S[i] < 26) ? 'main' : 'street', x, z);
      // Fahrbahn: 2 Quads quer
      for (const [a, b] of [[-hw, 0], [0, hw]]) { const k = g.count; const q = [P(r, i, a, lift), P(r, i, b, lift), P(r, i + 1, b, lift), P(r, i + 1, a, lift)], ua = a / hw / 2 + .5, ub = b / hw / 2 + .5; for (const s of q) { g.p.push(...s); g.n.push(0, 1, 0); } g.u.push(ua, v0, ub, v0, ub, v1, ua, v1); g.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
      const br = (r.B[i] + r.B[i + 1]) / 2;
      for (const s of [-1, 1]) {
        const of = C && r.k === 1 ? hw + r.wk * .7 : hw + 1.2, e0 = P(r, i, s * of), e1 = P(r, i + 1, s * of), mx = (e0[0] + e1[0]) / 2, mz = (e0[2] + e1[2]) / 2, od = Math.min(roadDist(mx, mz, r.id), railDist(mx, mz, false)); if (od < .9 && !(C && br <= .3)) continue;
        const Q = (G, o0, y0, o1, y1, uv) => { const a = P(r, i, s * o0, y0), b = P(r, i, s * o1, y1), c = P(r, i + 1, s * o1, y1), d = P(r, i + 1, s * o0, y0); s > 0 ? G.quad(a, b, c, d, [uv[0], uv[1], uv[2], uv[3]]) : G.quad(b, a, d, c, [uv[2], uv[1], uv[0], uv[3]]); };
        const inner = r.k === 2 && s < 0; // Innenseite des Kreisels
        if (br > .3) { r.rail[s > 0 ? 1 : 0][i] = 1; // Viadukt
          const st = tl.at('stone', x, z), cu = cellUV(CELL.stone), cc = cellUV(CELL.concrete); if (hb > hw) { const w = tl.at('walk', x, z), a = r.S[i] / 4, b = r.S[i + 1] / 4; Q(w, hw, -.02, hw, .13, [0, a, .05, b]); Q(w, hw, .13, hb, .13, [0, a, 1, b]); if (r.k) { const p = P(r, i, s * (hb + .2)), q = P(r, i + 1, s * (hb + .2)); solids.push({ x: (p[0] + q[0]) / 2, z: (p[2] + q[2]) / 2, y: (p[1] + q[1]) / 2 - .3, r: Math.atan2(q[0] - p[0], q[2] - p[2]), w: .5, d: Math.hypot(q[0] - p[0], q[2] - p[2]) + .1, h: 1.1, low: 1 }); } } Q(st, hb - .05, -.1, hb - .05, .75, [cu[0], cu[1], cu[0] + .02, cu[3]]); // Innenseite Brüstung
          Q(st, hb - .05, .75, hb + .4, .75, cc); const bay = 16, dep = t => 1.6 + 8.5 * (1 - Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)));
          for (let q = 0; q < 4; q++) { const s0 = lerp(r.S[i], r.S[i + 1], q / 4), s1 = lerp(r.S[i], r.S[i + 1], (q + 1) / 4), t0 = s0 / bay % 1, t1 = t0 + (s1 - s0) / bay, pa = P(r, i, s * (hb + .4)), pb = P(r, i + 1, s * (hb + .4)), ip = t => [0, 1, 2].map(k => lerp(pa[k], pb[k], t)), a = ip(q / 4), b = ip((q + 1) / 4), d0 = dep(Math.min(1, t0)), d1 = dep(Math.min(1, t1)); const A = [a[0], a[1] - d0, a[2]], B = [b[0], b[1] - d1, b[2]], Cc = [b[0], b[1] + .75, b[2]], D = [a[0], a[1] + .75, a[2]]; s > 0 ? st.quad(B, A, D, Cc, cu) : st.quad(A, B, Cc, D, cu);
            if (s > 0) { const oa = P(r, i, -(hb + .4)), ob = P(r, i + 1, -(hb + .4)), ip2 = t => [0, 1, 2].map(k => lerp(oa[k], ob[k], t)), a2 = ip2(q / 4), b2 = ip2((q + 1) / 4); st.quad(A, B, [b2[0], b2[1] - d1, b2[2]], [a2[0], a2[1] - d0, a2[2]], cc); }
            if (s > 0 && Math.floor(s1 / bay) > Math.floor(s0 / bay)) { const w = 1.5, m = ip(q / 4 + .12), dirx = (pb[0] - pa[0]), dirz = (pb[2] - pa[2]), L = Math.hypot(dirx, dirz) || 1, tx = dirx / L, tz = dirz / L, nx = -tz, nz = tx, o = hb * 2 + .8; const top = m[1] - 8, base = Math.min(natH(m[0], m[2]), natH(m[0] - nx * o, m[2] - nz * o)) - 2; const c4 = [[m[0] + tx * w, m[2] + tz * w], [m[0] - tx * w, m[2] - tz * w], [m[0] - tx * w - nx * o, m[2] - tz * w - nz * o], [m[0] + tx * w - nx * o, m[2] + tz * w - nz * o]]; for (let e = 0; e < 4; e++) { const f = c4[e], h = c4[(e + 1) % 4]; for (let yy = top; yy > base; yy -= 5) { const lo = Math.max(base, yy - 5); st.quad([f[0], lo, f[1]], [h[0], lo, h[1]], [h[0], yy, h[1]], [f[0], yy, f[1]], cu); st.quad([h[0], lo, h[1]], [f[0], lo, f[1]], [f[0], yy, f[1]], [h[0], yy, h[1]], cu); } } } }
          continue;
        }
        if (C && !inner) { const w = tl.at('walk', x, z), K = r.wk, pl = [hw, hw, hw + K, hw + K + .1].map((o, k) => { const dy = [-.02, .13, .13, -.6][k]; return [P(r, i, s * o, dy), P(r, i + 1, s * o, dy)]; }), at = (q, t) => [0, 1, 2].map(k => lerp(q[0][k], q[1][k], t)), len = r.S[i + 1] - r.S[i], N = Math.max(1, Math.round(len / 1.6)), run = (t0, t1) => { const a = (r.S[i] + len * t0) / 4, b = (r.S[i] + len * t1) / 4; [[0, .05], [0, 1], [.9, 1]].forEach(([u0, u1], k) => { const A = at(pl[k], t0), B = at(pl[k + 1], t0), D = at(pl[k + 1], t1), E = at(pl[k], t1); s > 0 ? w.quad(A, B, D, E, [u0, a, u1, b]) : w.quad(B, A, E, D, [u1, a, u0, b]); }); };
          if (od > len + 2) run(0, 1); else { let t0 = -1; for (let q = 0; q <= N; q++) { let ok = false; if (q < N) { const m = at(pl[2], (q + .5) / N), c = P(r, i, 0), e = P(r, i + 1, 0), t = (q + .5) / N, u = lerp(lerp(c[0], e[0], t), m[0], .65), v = lerp(lerp(c[2], e[2], t), m[2], .65); ok = roadDist(m[0], m[2], r.id) > .05 && roadDist(u, v, r.id) > 0 && railDist(m[0], m[2], false) > .2; } if (ok && t0 < 0) t0 = q; if (!ok && t0 >= 0) { run(t0 / N, q / N); t0 = -1; } } } }
        else if (!inner) Q(tl.at('verge', x, z), hw, lift - .01, hw + 1.7, -.45, [0, r.S[i] / 3, .6, r.S[i + 1] / 3]);
        else Q(tl.at('walk', x, z), hw, -.02, hw, .16, [0, r.S[i] / 4, .05, r.S[i + 1] / 4]);
        if (C || r.k) continue;
        // Leitplanke bei Abhang oder Wasser
        const f = P(r, i, s * (hw + 9)), drop = r.Y[i] - natH(f[0], f[2]), lk = lakeAt(f[0], f[2]) != null || lakeAt(...(q => [q[0], q[2]])(P(r, i, s * (hw + 22)))) != null;
        if (drop > 3.2 || lk) { r.rail[s > 0 ? 1 : 0][i] = 1; const G = tl.at('rail', x, z), o = hw + .75; Q(G, o, .42, o - .05, .52, [0, 0, 1, .3]); Q(G, o - .05, .52, o, .60, [0, .3, 1, .5]); Q(G, o, .60, o - .05, .68, [0, .5, 1, .7]); Q(G, o - .05, .68, o, .76, [0, .7, 1, 1]); const oo = o + .04, a = P(r, i, s * oo, .42), b = P(r, i + 1, s * oo, .42); s > 0 ? G.quad(b, a, [a[0], a[1] + .34, a[2]], [b[0], b[1] + .34, b[2]]) : G.quad(a, b, [b[0], b[1] + .34, b[2]], [a[0], a[1] + .34, a[2]]); const p = P(r, i, s * (o + .1), -.6); const w = .06; for (const [ax, az] of [[w, 0], [0, w]]) { G.quad([p[0] - ax, p[1], p[2] - az], [p[0] + ax, p[1], p[2] + az], [p[0] + ax, p[1] + 1.3, p[2] + az], [p[0] - ax, p[1] + 1.3, p[2] - az]); G.quad([p[0] + ax, p[1], p[2] + az], [p[0] - ax, p[1], p[2] - az], [p[0] - ax, p[1] + 1.3, p[2] - az], [p[0] + ax, p[1] + 1.3, p[2] + az]); } }
        else if (i % 9 === 4) { const p = P(r, i, s * (hw + .55)); items.push({ t: 'post', x: p[0], y: p[1] - .1, z: p[2], r: Math.atan2(r.X[i + 1] - r.X[i], r.Z[i + 1] - r.Z[i]) }); }
      }
      // Lawinengalerie
      if (r.k === 0 && !C && br < .05 && y > 62 && r.S[i] - lastG > 420 && i < r.n - 16) {
        const up = s => { const p = P(r, i + 6, s * (hw + 7)); return natH(p[0], p[2]) - r.Y[i + 6]; }, s = up(1) > up(-1) ? 1 : -1; if (up(s) > 5.5 && up(-s) < 1) { lastG = r.S[i]; galleries.push([r, i, 12, s]); }
      }
      if (C && r.k < 2 && i % 6 === 3) { const s = i % 12 < 6 ? 1 : -1, p = P(r, i, s * (hw + .5)); if (roadDist(p[0], p[2], r.id) > 1) items.push({ t: 'lamp', x: p[0], y: p[1] + .1, z: p[2], r: Math.atan2(-(r.Z[i + 1] - r.Z[i]) * -s, (r.X[i + 1] - r.X[i]) * -s) }); }
    }
    // Fussgängerstreifen (gelb)
    if (r.k === 0) for (const s0 of [14, r.len - 14]) crosswalk(tl, r, s0);
  }
  for (const [r, i0, n, s] of galleries) { const hw = r.hw, cu = cellUV(CELL.concrete);
    for (let i = i0; i < i0 + n; i++) { const x = r.X[i], z = r.Z[i], g = tl.at('stone', x, z), q = (o0, y0, o1, y1) => { const a = P(r, i, s * o0, y0), b = P(r, i, s * o1, y1), c = P(r, i + 1, s * o1, y1), d = P(r, i + 1, s * o0, y0); g.quad(a, b, c, d, cu); g.quad(b, a, d, c, cu); };
      q(hw + .9, -.5, hw + .9, 5.4); q(hw + 3.5, 6.4, -hw - 1.6, 5.2); q(hw + .9, 4.9, -hw - 1.2, 4.7); q(-hw - 1.6, 5.2, -hw - 1.6, 4.3); q(-hw - 1.2, 4.3, -hw - 1.6, 4.3); q(-hw - .8, -.5, -hw - .8, .7); q(-hw - 1.2, -.5, -hw - 1.2, .7); q(-hw - .8, .7, -hw - 1.2, .7);
      const c = P(r, i, -s * (hw + 1)), w = .24; for (const [ax, az] of [[w, w], [-w, w], [-w, -w], [w, -w]].map((v, k, A) => v)) { const b = [-az, ax]; const p0 = [c[0] + ax, c[1] - .5, c[2] + az], p1 = [c[0] + b[0], c[1] - .5, c[2] + b[1]], p2 = [p1[0], c[1] + 4.6, p1[2]], p3 = [p0[0], c[1] + 4.6, p0[2]]; g.quad(p0, p1, p2, p3, cu); g.quad(p1, p0, p3, p2, cu); } } }
  signs(scene); scene.userData.solids = solids;
  const std = (o) => new THREE.MeshStandardMaterial(o), po = (f, u) => ({ polygonOffset: true, polygonOffsetFactor: f, polygonOffsetUnits: u });
  const mats = { main: std({ map: tex.main, normalMap: tex.n, roughness: .82, ...po(-2, -8) }), street: std({ map: tex.street, normalMap: tex.n, roughness: .85, ...po(-2, -6) }), walk: std({ map: tex.walk, roughness: .9, ...po(-1, -4) }), verge: std({ color: '#f6efd4', roughness: 1, ...po(-1, -4) }), rail: std({ color: '#b9bec2', roughness: .38, metalness: .75 }), stone: facade, zebra: std({ color: '#e9b400', roughness: .8, ...po(-4, -14) }) };
  tex.n.repeat?.set(2, 3); 
  for (const [id, g] of tl.m) { const k = id.split('|')[0], me = new THREE.Mesh(g.build(), mats[k]); me.receiveShadow = true; me.castShadow = k === 'stone' || k === 'rail'; me.matrixAutoUpdate = false; me.userData.near = ['walk', 'verge', 'rail', 'zebra'].includes(k); scene.add(me); (scene.userData.roadTiles ||= []).push(me); }
  return { mats, galleries };
}
function crosswalk(tl, r, s0) { const o = {}, g0 = [], q = {}; roadPos(r, s0, 0, o); const c = Math.cos(o.yaw), s = Math.sin(o.yaw), g = tl.at('zebra', o.x, o.z); for (let k = -4; k <= 4; k++) { const cx = o.x - c * k * -.95, cz = o.z + s * k * -.95, a = .24, b = 1.7, V = (u, v) => [cx + c * u + s * v, o.y + .045, cz - s * u + c * v]; g.quad(V(-a, b), V(a, b), V(a, -b), V(-a, -b)); } }
/* ---------- Ortstafeln und Wegweiser ---------- */
function signTex(draw, w = 512, h = 256) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function signs(scene) {
  const post = new THREE.MeshStandardMaterial({ color: '#8d9296', metalness: .7, roughness: .4 }), back = new THREE.MeshStandardMaterial({ color: '#9a9ea1', metalness: .5, roughness: .5 }), o = {}, F = '"Helvetica Neue",Arial,sans-serif';
  const put = (r, s, side, dir, tex, w, h, y0) => { roadPos(r, s, side * (r.hw + (y0 > 2 ? 1.2 : 1.6)), o); const g = new THREE.Group(); g.position.set(o.x, o.y, o.z); g.rotation.y = o.yaw + (dir > 0 ? Math.PI : 0); const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: .45, emissive: '#fff', emissiveMap: tex, emissiveIntensity: .12 })); f.position.set(0, y0 + h / 2, .05); const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, .05), back); b.position.set(0, y0 + h / 2, 0); g.add(f, b); for (const k of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, y0 + h + 1, 6), post); p.position.set(k * w * .36, (y0 + h - 1) / 2, -.06); g.add(p); } g.traverse(m => { m.castShadow = true; }); g.userData.far = 340; (scene.userData.props ||= []).push(g); };
  for (const c of ORTE) {
    const name = signTex((g, w, h) => { g.fillStyle = '#0f4fa8'; g.beginPath(); g.roundRect(0, 0, w, h, 26); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); g.roundRect(9, 9, w - 18, h - 18, 20); g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; let f = 104; do { g.font = `700 ${f}px ${F}`; f -= 4; } while (g.measureText(c.n).width > w - 60); g.fillText(c.n, w / 2, h / 2 + 6); });
    if (c === DORF) { const r = nearestRoad(c.x, c.z, true).r; let a = -1, b = -1; for (let i = 0; i < r.n; i++) if (cityAt(r.X[i], r.Z[i]).c === c && Math.hypot(r.X[i] - c.x, r.Z[i] - c.z) < 345) { if (a < 0) a = i; b = i; } if (a > 0) { put(r, r.S[a] - 12, 1, 1, name, 2.6, 1.3, 1.1); put(r, r.S[b] + 12, -1, -1, name, 2.6, 1.3, 1.1); } continue; }
    for (const r of roads) if (r.k === 0 && (r.a === c.n || r.b === c.n)) {
      const start = r.a === c.n, at = d => start ? d : r.len - d, dirIn = start ? -1 : 1, other = W.cities.find(q => q.n === (start ? r.b : r.a)); let s = 0; for (let i = 0; i < r.n; i++) { const k = start ? i : r.n - 1 - i; if (Math.hypot(r.X[k] - c.x, r.Z[k] - c.z) > c.r * 1.06) { s = Math.abs(r.S[k] - (start ? 0 : r.len)); break; } }
      if (s) put(r, at(s), dirIn, dirIn, name, 2.6, 1.3, 1.1);
      const wt = signTex((g, w, h) => { g.fillStyle = '#0f4fa8'; g.beginPath(); g.roundRect(0, 0, w, h, 18); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, 14); g.stroke(); g.fillStyle = '#fff'; g.textBaseline = 'middle'; g.font = `700 74px ${F}`; g.fillText('↑', 28, h / 2); let f = 72; do { g.font = `700 ${f}px ${F}`; f -= 4; } while (g.measureText(other.n).width > 280); g.fillText(other.n, 96, h / 2 + 4); g.textAlign = 'right'; g.font = `600 48px ${F}`; g.fillText(km(c, other) + ' km', w - 26, h / 2 + 4); }, 640, 160);
      put(r, at(44), -dirIn, -dirIn, wt, 2.24, .56, 2.6);
    }
  }
}
