// Ideallinie: Geschwindigkeitsprofil für ein Auto
import { TR } from './world.js';
export function profile(def, boost = 1, mu = def.grip * 1.18, top = def.top / 3.6) {
  const n = TR.n, ds = TR.ds, g = 9.81, v = new Float32Array(n), m = def.kg + 90, P = def.ps * 735.5 * .86 * boost, a0 = g * Math.min(1.12, 28 / def.acc / g);
  for (let i = 0; i < n; i++) v[i] = Math.min(top * .98, Math.sqrt(mu * g * .94 / Math.max(Math.abs(TR.kr[i]), 1e-4)));
  const left = (u, i) => { const l = u * u * Math.abs(TR.kr[i]) / (mu * g); return Math.sqrt(Math.max(.06, 1 - l * l)); };
  for (let r = 0; r < 2; r++) for (let i = n - 1; i >= 0; i--) { const j = (i + 1) % n, s = (TR.Y[j] - TR.Y[i]) / ds; v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * ds * Math.max(2, mu * g * .80 * left(v[j], j) + g * s))); }
  for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, s = (TR.Y[j] - TR.Y[i]) / ds, a = Math.min(P / m / Math.max(v[i], 6), a0) * left(v[i], i) - P / m / top ** 3 * v[i] * v[i] - g * s; v[j] = Math.min(v[j], Math.sqrt(Math.max(9, v[i] * v[i] + 2 * ds * a))); }
  return v;
}
export function lapTime(v) { let t = 0; for (const x of v) t += TR.ds / x; return t; }
