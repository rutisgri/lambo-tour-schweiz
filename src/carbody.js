// Karosserie-Modellierer: Flächen aus Charakterlinien, exakte Ausschnitte (Fenster, Scheinwerfer, Lufteinlässe).
import * as THREE from 'three';

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// Monotone kubische Interpolation (kein Überschwingen)
function pchip(keys, col) {
  const k = [...keys].sort((a, b) => a[0] - b[0]), n = k.length;
  const x = k.map(q => q[0]), y = k.map(q => q[col]), d = [], m = [];
  for (let i = 0; i < n - 1; i++) d.push((y[i + 1] - y[i]) / (x[i + 1] - x[i]));
  for (let i = 0; i < n; i++) {
    if (i === 0) m.push(d[0]); else if (i === n - 1) m.push(d[n - 2]);
    else if (d[i - 1] * d[i] <= 0) m.push(0);
    else { const a = x[i] - x[i - 1], b = x[i + 1] - x[i]; m.push((a + b) * 3 / ((2 * b + a) / d[i - 1] + (b + 2 * a) / d[i])); }
  }
  return q => {
    if (q <= x[0]) return y[0]; if (q >= x[n - 1]) return y[n - 1];
    let i = 0; while (q > x[i + 1]) i++;
    const h = x[i + 1] - x[i], t = (q - x[i]) / h, t2 = t * t, t3 = t2 * t;
    return y[i] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) + y[i + 1] * (3 * t2 - 2 * t3) + m[i + 1] * h * (t3 - t2);
  };
}
// Kurve durch Punkte einer Glättungsgruppe
function curve(P, t) {
  const n = P.length - 1; if (n === 1) return mix(P[0], P[1], t);
  const s = Math.min(n - 1e-6, Math.max(0, t * n)), i = Math.floor(s), f = s - i;
  const p1 = P[i], p2 = P[i + 1];
  const l = Math.hypot(...sub(p2, p1)) || 1e-6;
  const tan = j => { if (j === 0 || j === n) return null; const a = Math.hypot(...sub(P[j], P[j - 1])) || 1e-6, b = Math.hypot(...sub(P[j + 1], P[j])) || 1e-6; return p1.map((_, c) => ((P[j][c] - P[j - 1][c]) / a * b + (P[j + 1][c] - P[j][c]) / b * a) / (a + b) * l); };
  let m1 = tan(i), m2 = tan(i + 1); const d = sub(p2, p1);
  if (!m1 && !m2) return mix(p1, p2, f);
  if (!m1) m1 = d.map((v, c) => 1.5 * v - .5 * m2[c]); if (!m2) m2 = d.map((v, c) => 1.5 * v - .5 * m1[c]);
  const f2 = f * f, f3 = f2 * f;
  return p1.map((v, c) => v * (2 * f3 - 3 * f2 + 1) + m1[c] * (f3 - 2 * f2 + f) + p2[c] * (3 * f2 - 2 * f3) + m2[c] * (f3 - f2));
}

const PROJ = {
  side: p => [p[2], p[1]], top: p => [p[0], p[2]], front: p => [p[0], p[1]],
};
const INDIR = { side: [-1, 0, 0], top: [0, -1, 0], front: [0, 0, -1], rear: [0, 0, 1] };

export class Body {
  constructor() { this.f = []; this.half = true; }
  tri(a, b, c, mat, tag, na, nb, nc) {
    if (!na) { na = nb = nc = norm(cross(sub(b, a), sub(c, a))); }
    this.f.push({ mat, tag, v: [{ p: a, n: na }, { p: b, n: nb }, { p: c, n: nc }] });
  }
  quad(a, b, c, d, mat, tag) { this.tri(a, b, c, mat, tag); this.tri(a, c, d, mat, tag); }
  // Gitterfläche; pts[i][j], Normalen aus Differenzen, flip kehrt Aussenseite um
  grid(pts, mat, tag, flip) {
    const I = pts.length, J = pts[0].length, N = [];
    for (let i = 0; i < I; i++) { N.push([]); for (let j = 0; j < J; j++) {
      const du = sub(pts[Math.min(I - 1, i + 1)][j], pts[Math.max(0, i - 1)][j]);
      let dv = sub(pts[i][Math.min(J - 1, j + 1)], pts[i][Math.max(0, j - 1)]);
      let n = cross(du, dv); if (Math.hypot(...n) < 1e-10) { const q = Math.min(I - 1, Math.max(0, i + (i < I / 2 ? 1 : -1))); n = cross(du, sub(pts[q][Math.min(J - 1, j + 1)], pts[q][Math.max(0, j - 1)])); }
      if (Math.abs(pts[i][j][0]) < 1e-6 && tag !== 'part') n[0] = 0; n = norm(n); N[i].push(flip ? n.map(v => -v) : n);
    } }
    for (let i = 0; i < I - 1; i++) for (let j = 0; j < J - 1; j++) {
      const a = [i, j], b = [i + 1, j], c = [i + 1, j + 1], d = [i, j + 1], T = typeof tag === 'function' ? tag(i, j) : tag;
      const q = flip ? [[a, c, b], [a, d, c]] : [[a, b, c], [a, c, d]];
      for (const t of q) { const [x, y, z] = t.map(k => pts[k[0]][k[1]]); if (Math.hypot(...cross(sub(y, x), sub(z, x))) < 1e-9) continue; this.tri(x, y, z, mat, T, ...t.map(k => N[k[0]][k[1]])); }
    }
  }
  /* lines: Liste {k:[[z,x,y]...], crease}; von Mitte oben nach unten aussen */
  loft(lines, { nt = 84, nu = 5, nose = [], tail = [], mat = 'paint' } = {}) {
    const L = lines.map(l => { const z = l.k.map(q => q[0]); return { x: pchip(l.k, 1), y: pchip(l.k, 2), z0: Math.max(...z), z1: Math.min(...z), c: l.c }; });
    this.L = L;
    const at = (i, t) => { const l = L[i], z = l.z0 + (l.z1 - l.z0) * t; return [l.x(z), l.y(z), z]; };
    const groups = []; let g = [0];
    for (let i = 1; i < L.length; i++) { g.push(i); if (L[i].c || i === L.length - 1) { groups.push(g); g = [i]; } }
    for (const G of groups) {
      const J = (G.length - 1) * nu, pts = [];
      for (let i = 0; i <= nt; i++) { const t = i / nt, P = G.map(q => at(q, t)); pts.push(Array.from({ length: J + 1 }, (_, j) => curve(P, j / J))); }
      this.grid(pts, mat, (i, j) => 'b' + (G[0] + Math.floor(j / nu)), true);
    }
    this.at = at; this.nu = nu; this.groups = groups;
    return this;
  }
  // Querschnittskante bei t=0/1 über Linien a..b
  edge(t, a, b, s) {
    const k = a + s * (b - a);
    for (const G of this.groups) if (k <= G[G.length - 1] + 1e-9 && k >= G[0]) return curve(G.map(q => this.at(q, t)), (k - G[0]) / (G.length - 1));
  }
  // Front/Heck als Coons-Fläche: centre = [[y,z]...] von oben nach unten, bottom=[[x,y,z]...] Mitte→aussen
  cap(t, corner, centre, bottom, tag, flip, nu = 22, nv = 16) {
    const last = this.L.length - 1;
    const T = u => this.edge(t, 0, corner, u), Rr = v => this.edge(t, corner, last, v);
    const top0 = T(0), Cp = [[0, top0[1], top0[2]], ...centre.map(q => [0, q[0], q[1]])], C = v => curve(Cp, v);
    const end = Rr(1), Bp = [Cp[Cp.length - 1], ...bottom, end], B = u => curve(Bp, u);
    const P00 = T(0), P10 = T(1), P01 = B(0), P11 = B(1), pts = [];
    for (let i = 0; i <= nu; i++) { const u = i / nu, r = []; for (let j = 0; j <= nv; j++) { const v = j / nv, a = T(u), b = B(u), c = C(v), d = Rr(v);
      r.push([0, 1, 2].map(k => (1 - v) * a[k] + v * b[k] + (1 - u) * c[k] + u * d[k] - ((1 - u) * (1 - v) * P00[k] + u * (1 - v) * P10[k] + (1 - u) * v * P01[k] + u * v * P11[k]))); } pts.push(r); }
    this.grid(pts, 'paint', tag, flip);
  }
  /* Ausschnitt: proj side|top|front, poly 2D, mat neues Material (null = Loch), depth Tiefe, on = Filter Tags, from = Filter Material */
  cut({ proj, poly, mat, depth = 0, on, from, dir, wall = 'black', zmin = 1.72 }) {
    const P = PROJ[proj], D = INDIR[dir || proj];
    const area = THREE.ShapeUtils.area(poly.map(q => new THREE.Vector2(...q)));
    if (area < 0) poly = [...poly].reverse();
    const v2 = poly.map(q => new THREE.Vector2(...q)), n = poly.length;
    const T = isConvex(poly) ? [poly.map((_, i) => i)] : THREE.ShapeUtils.triangulateShape(v2, []);
    const parts = T.map(t => { let ids = t; const pp = ids.map(i => poly[i]); if (sArea(pp) < 0) ids = [...ids].reverse(); return ids.map((a, i) => { const b = ids[(i + 1) % ids.length]; return { a: poly[a], b: poly[b], real: (a + 1) % n === b }; }); });
    const xs = poly.map(q => q[0]), ys = poly.map(q => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const out = [], add = [];
    for (const f of this.f) {
      if ((on && !on.includes(f.tag)) || (from && !from.includes(f.mat)) || f.mat === wall && !from) { out.push(f); continue; }
      if (proj === 'front' && f.tag !== 'part') { const z = f.v[0].p[2]; if (dir === 'rear' || this.rearSeam ? z > -zmin : z < zmin) { out.push(f); continue; } }
      const q = f.v.map(v => P(v.p));
      if (Math.max(q[0][0], q[1][0], q[2][0]) < x0 || Math.min(q[0][0], q[1][0], q[2][0]) > x1 || Math.max(q[0][1], q[1][1], q[2][1]) < y0 || Math.min(q[0][1], q[1][1], q[2][1]) > y1) { out.push(f); continue; }
      let rest = [f.v.map(v => ({ ...v }))];
      for (const E of parts) {
        const next = [];
        for (let pg of rest) {
          let inside = pg; const outs = [];
          for (const e of E) {
            const s = v => { const w = P(v.p); return (e.b[0] - e.a[0]) * (w[1] - e.a[1]) - (e.b[1] - e.a[1]) * (w[0] - e.a[0]); };
            const I = [], O = []; let any = false;
            for (let i = 0; i < inside.length; i++) {
              const a = inside[i], b = inside[(i + 1) % inside.length], sa = s(a), sb = s(b);
              if (sa >= 0) I.push(a); else O.push(a);
              if ((sa >= 0) !== (sb >= 0)) { const t = sa / (sa - sb), m = { p: mix(a.p, b.p, t), n: norm(mix(a.n, b.n, t)) }; I.push(m); O.push(m); }
            }
            if (O.length > 2) outs.push(O);
            inside = I; if (I.length < 3) { any = true; break; }
          }
          if (inside.length < 3) { next.push(pg); continue; }
          next.push(...outs);
          const mv = v => ({ p: v.p.map((c, k) => c + D[k] * depth), n: v.n });
          if (mat) fan(inside.map(mv), mat, f.tag, add);
          if (depth) for (let i = 0; i < inside.length; i++) {
            const a = inside[i], b = inside[(i + 1) % inside.length], pa = P(a.p), pb = P(b.p);
            for (const e of E) if (e.real && onLine(e, pa) && onLine(e, pb)) {
              const c = mv(b).p, d = mv(a).p; const nn = norm(cross(sub(b.p, a.p), sub(c, a.p)));
              for (const [t, m] of [[[a.p, b.p, c], 1], [[a.p, c, d], 1], [[a.p, c, b.p], -1], [[a.p, d, c], -1]]) add.push({ mat: wall, tag: 'wall', v: t.map(p => ({ p, n: nn.map(k => k * m) })) });
              break;
            }
          }
        }
        rest = next;
      }
      for (const pg of rest) fan(pg, f.mat, f.tag, out);
    }
    this.f = out.concat(add); return this;
  }
  // dunkle Fuge entlang eines Linienzugs
  seam(proj, line, on, w = .007, mat = 'gap', from) {
    for (let i = 0; i < line.length - 1; i++) {
      const [a, b] = [line[i], line[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / l, dy = (b[1] - a[1]) / l, h = w / 2;
      const A = [a[0] - dx * h, a[1] - dy * h], B = [b[0] + dx * h, b[1] + dy * h];
      this.cut({ proj, on, from: from || ['paint', 'accent'], mat, poly: [[A[0] - dy * h, A[1] + dx * h], [B[0] - dy * h, B[1] + dx * h], [B[0] + dy * h, B[1] - dx * h], [A[0] + dy * h, A[1] - dx * h]] });
    }
    return this;
  }
  solid(fn) { // sorgt für nach aussen zeigende Flächen
    const i0 = this.f.length; fn(); let V = 0; const c = this.f[i0].v[0].p;
    for (let i = i0; i < this.f.length; i++) { const [a, b, d] = this.f[i].v.map(v => sub(v.p, c)); V += a[0] * (b[1] * d[2] - b[2] * d[1]) - a[1] * (b[0] * d[2] - b[2] * d[0]) + a[2] * (b[0] * d[1] - b[1] * d[0]); }
    if (V < 0) for (let i = i0; i < this.f.length; i++) { const f = this.f[i]; f.v = [f.v[0], f.v[2], f.v[1]].map(v => ({ p: v.p, n: v.n.map(k => -k) })); }
    return this;
  }
  prism(...a) { return this.solid(() => this._prism(...a)); }
  box(...a) { return this.solid(() => this._box(...a)); }
  tube(...a) { return this.solid(() => this._tube(...a)); }
  lathe(...a) { return this.solid(() => this._lathe(...a)); }
  // Prisma: 2D-Polygon in Ebene (side: z,y | top: x,z | front: x,y), von a bis b entlang der dritten Achse
  _prism(proj, poly, a, b, mat, taper = 1) {
    const to = (q, d) => proj === 'side' ? [d, q[1], q[0]] : proj === 'top' ? [q[0], d, q[1]] : [q[0], q[1], d];
    let p = poly; const flipA = proj === 'front' ? 1 : -1; if (sArea(p) * flipA * (b - a) < 0) p = [...p].reverse();
    const cx = p.reduce((s, q) => s + q[0], 0) / p.length, cy = p.reduce((s, q) => s + q[1], 0) / p.length, p2 = p.map(q => [cx + (q[0] - cx) * taper, cy + (q[1] - cy) * taper]);
    const idx = THREE.ShapeUtils.triangulateShape(p.map(q => new THREE.Vector2(...q)), []);
    const A = p.map(q => to(q, a)), B = p2.map(q => to(q, b));
    const ref = sArea(p) > 0;
    for (const t of idx) { const s = sArea(t.map(i => p[i])) > 0 === ref ? t : [t[0], t[2], t[1]]; this.tri(B[s[0]], B[s[1]], B[s[2]], mat, 'part'); this.tri(A[s[0]], A[s[2]], A[s[1]], mat, 'part'); }
    for (let i = 0; i < p.length; i++) { const j = (i + 1) % p.length; this.quad(A[i], A[j], B[j], B[i], mat, 'part'); }
    return this;
  }
  _box(x, y, z, w, h, d, mat, rx = 0) {
    const c = Math.cos(rx), s = Math.sin(rx), v = [];
    for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) { const Y = j * h / 2, Z = k * d / 2; v.push([x + i * w / 2, y + Y * c - Z * s, z + Y * s + Z * c]); }
    for (const [a, b, e, f] of [[4, 6, 7, 5], [0, 1, 3, 2], [2, 3, 7, 6], [0, 4, 5, 1], [1, 5, 7, 3], [0, 2, 6, 4]]) this.quad(v[a], v[b], v[e], v[f], mat, 'part');
    return this;
  }
  // Rohr entlang Punkten
  _tube(pts, r, mat, seg = 8) {
    const R = [];
    for (let i = 0; i < pts.length; i++) {
      const d = norm(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)])), up = Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0], a = norm(cross(up, d)), b = cross(d, a), rr = Array.isArray(r) ? r[i] : r;
      R.push(Array.from({ length: seg + 1 }, (_, k) => { const t = k / seg * Math.PI * 2; return pts[i].map((v, c) => v + (a[c] * Math.cos(t) + b[c] * Math.sin(t)) * rr); }));
    }
    this.grid(R, mat, 'part', false); return this;
  }
  _lathe(prof, c, axis, mat, seg = 20) { // prof [[r, d]...]
    const pts = prof.map(([r, d]) => Array.from({ length: seg + 1 }, (_, k) => { const t = k / seg * Math.PI * 2, a = Math.cos(t) * r, b = Math.sin(t) * r; return axis === 'x' ? [c[0] + d, c[1] + a, c[2] + b] : axis === 'z' ? [c[0] + a, c[1] + b, c[2] + d] : [c[0] + b, c[1] + d, c[2] + a]; }));
    this.grid(pts, mat, 'part', false); return this;
  }
  // Innenverkleidung: umgekehrte Kopie der Kabinenflächen
  lining(z0, z1, tags, off = .02) {
    const add = [];
    for (const f of this.f) if (tags.includes(f.tag) && !['glass', 'wall', 'interior'].includes(f.mat)) {
      const cz = (f.v[0].p[2] + f.v[1].p[2] + f.v[2].p[2]) / 3; if (cz > z0 || cz < z1) continue;
      add.push({ mat: 'interior', tag: 'lining', v: [f.v[0], f.v[2], f.v[1]].map(v => ({ p: v.p.map((c, k) => c - v.n[k] * off), n: v.n.map(c => -c) })) });
    }
    this.f.push(...add); return this;
  }
  mirror() { // rechte Hälfte (x>0) spiegeln
    const m = this.f.map(f => ({ ...f, v: [f.v[0], f.v[2], f.v[1]].map(v => ({ p: [-v.p[0], v.p[1], v.p[2]], n: [-v.n[0], v.n[1], v.n[2]] })) }));
    this.f = this.f.concat(m); return this;
  }
  merge(o) { this.f = this.f.concat(o.f); return this; }
  // Türe: Flächen, deren Schwerpunkt im Türumriss (z,y) liegt
  splitDoor(poly, xmin = .42) {
    const D = [new Body(), new Body()], R = new Body();
    for (const f of this.f) {
      const c = [0, 1, 2].map(k => (f.v[0].p[k] + f.v[1].p[k] + f.v[2].p[k]) / 3);
      const ok = Math.abs(c[0]) > xmin && f.mat !== 'liner' && inPoly(poly, c[2], c[1]) && (f.tag !== 'part' || f.door || c[1] > .72 && Math.abs(c[0]) > .8);
      (ok ? D[c[0] > 0 ? 0 : 1] : R).f.push(f);
    }
    return { rest: R, left: D[0], right: D[1] };
  }
  geometries() {
    const by = {}; for (const f of this.f) (by[f.mat] ||= []).push(f);
    const res = {};
    for (const k in by) {
      const n = by[k].length, p = new Float32Array(n * 9), q = new Float32Array(n * 9); let i = 0;
      for (const f of by[k]) for (const v of f.v) { p.set(v.p, i); q.set(v.n, i); i += 3; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(q, 3)); res[k] = g;
    }
    return res;
  }
}
function fan(pg, mat, tag, out) { for (let i = 1; i < pg.length - 1; i++) { const a = pg[0], b = pg[i], c = pg[i + 1]; if (Math.hypot(...cross(sub(b.p, a.p), sub(c.p, a.p))) > 1e-9) out.push({ mat, tag, v: [a, b, c] }); } }
function sArea(p) { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; }
function isConvex(p) { for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], c = p[(i + 2) % p.length]; if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) < -1e-9) return false; } return true; }
function onLine(e, p) { const l = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]); return Math.abs((e.b[0] - e.a[0]) * (p[1] - e.a[1]) - (e.b[1] - e.a[1]) * (p[0] - e.a[0])) / l < 1e-5; }
export const circle = (z, y, r, n = 40, a0 = 0, a1 = Math.PI * 2) => Array.from({ length: n }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [z + Math.cos(a) * r, y + Math.sin(a) * r]; });
function inPoly(p, x, y) { let r = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) if ((p[i][1] > y) !== (p[j][1] > y) && x < (p[j][0] - p[i][0]) * (y - p[i][1]) / (p[j][1] - p[i][1]) + p[i][0]) r = !r; return r; }
