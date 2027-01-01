// Munot in Schaffhausen: Masse, Böden und Wände zum Begehen (ohne Grafik)
import { MUN } from './world.js';
const { PI, sin, cos, hypot, abs, atan2, sqrt, max, min } = Math;
export const RO = 21, RI = 17.5, ZF = 9, PW = 1.2, TO = 5.2, TI = 4.5, TC = 1, DT = 15, AH = .085, DH = .27, T1 = 4 * PI + 1.4, PR = 1.15, PD = 9.5, GD = 1.7, GW = 3.3, RC = 3.4; // aussen, innen, Zinne, Brüstung, Turm, Kern, Tore, Rampe (zwei Umgänge), Pfeiler, Torbau, Rundtürme
export const AE = MUN ? MUN.yaw : 0, AT = AE + PI * .75, tx = sin(AT) * DT, tz = cos(AT) * DT, A0 = AT + PI; // Richtung Tor, Turm und Turmtüre
export const wrap = a => atan2(sin(a), cos(a));
export const PILL = Array.from({ length: 8 }, (_, k) => { const a = AT + PI / 8 + k * PI / 4; return [sin(a) * PD, cos(a) * PD]; });
export const CAP = [1.05, -1.05, 3.3].map(a => [sin(AE + a) * (RO + 1.2), cos(AE + a) * (RO + 1.2)]);
export const GUN = [AE + PI, AE - 1.5, AE - .55].map(a => ({ a, x: sin(a) * 16.6, z: cos(a) * 16.6 })), SEAT = [AE - 2.3, AE - 1.05, AE + .55, AE + 1.2].map(a => ({ a, x: sin(a) * 10.5, z: cos(a) * 10.5 }));
export const ramp = t => max(0, min(1, (t - .7) / (4 * PI))) * ZF;
export const gate = a => 2.3 + 1.3 * sqrt(max(0, 1 - (a / AH) ** 2)), door = a => 1.95 + .85 * sqrt(max(0, 1 - (a / DH) ** 2));
export function vault(x, z) { let d = RI - hypot(x, z); for (const p of PILL) d = min(d, hypot(x - p[0], z - p[1]) - PR); d = min(d, hypot(x - tx, z - tz) - TO); const k = 1 - max(0, min(1, d / 4)); return 3.1 + 3.2 * (1 - k * k); }
export const on = (x, z, m = 29) => !!MUN && hypot(x - MUN.x, z - MUN.z) < m;
// Boden unter der Figur auf Höhe y; null: dort ist eine Wand
export function floor(X, Z, y, R = .35) {
  const x = X - MUN.x, z = Z - MUN.z, h = y - MUN.y, d = hypot(x, z), e = abs(wrap(atan2(x, z) - AE)), ux = x - tx, uz = z - tz, q = hypot(ux, uz), t = wrap(atan2(ux, uz) - A0), C = [], tow = q < TO + R;
  if (!tow) { const gt = e * d < AH * d - R; if (d < RI - R ? PILL.every(p => hypot(x - p[0], z - p[1]) > PR + R) : d < RO + GD + R ? gt || d > RO + 1 + R && e * d > GW + R && CAP.every(p => hypot(x - p[0], z - p[1]) > RC + R) : CAP.every(p => hypot(x - p[0], z - p[1]) > RC + R)) C.push(0); if (d < RO - PW - R && GUN.every(p => hypot(x - p.x, z - p.z) > 1 + R) && SEAT.every(p => { const s = sin(p.a), c = cos(p.a), a = x - p.x, b = z - p.z; return abs(a * s + b * c) > .3 + R || abs(a * c - b * s) > 1.3 + R; })) C.push(ZF); }
  else if (q > TI - R) { if (abs(t) < DH - R / q) C.push(0); if (abs(wrap(t - T1)) < DH - R / q) C.push(ZF); }
  else if (q > TC + R * .8) for (let k = -1; k < 4; k++) { const T = t + k * 2 * PI; if (T > -.7 + R / q && T < T1 + .7 - R / q) C.push(ramp(T)); }
  let b = null; for (const c of C) if (abs(c - h) < .8 && (b === null || abs(c - h) < abs(b - h))) b = c; return b === null ? null : b + MUN.y + .05;
}
const r = { x: 0, z: 0, y: 0 };
export function walk(ox, oz, nx, nz, y) { // an Wänden entlang gleiten
  let f = floor(nx, nz, y); if (f !== null) { r.x = nx; r.z = nz; r.y = f; return r; } const a = atan2(nx - ox, nz - oz), l = hypot(nx - ox, nz - oz);
  for (const k of [.25, .5, .8, 1.1, 1.4]) for (const s of [1, -1]) { const x = ox + sin(a + k * s) * l * max(.35, cos(k)), z = oz + cos(a + k * s) * l * max(.35, cos(k)); f = floor(x, z, y); if (f !== null) { r.x = x; r.z = z; r.y = f; return r; } }
  f = floor(ox, oz, y); r.x = ox; r.z = oz; if (f !== null) { r.y = f; return r; }
  for (let d = .15; d < 7; d += .15) for (let i = 0; i < 20; i++) { const x = ox + sin(i * .314) * d, z = oz + cos(i * .314) * d; f = floor(x, z, y); if (f !== null) { r.x = x; r.z = z; r.y = f; return r; } } r.y = y; return r;
}
export const roof = (x, z) => on(x, z, RO) ? MUN.y + ZF + .05 : null; // Landung mit dem Fallschirm auf der Zinne
function free(X, Y, Z) { const x = X - MUN.x, z = Z - MUN.z, y = Y - MUN.y, d = hypot(x, z), q = hypot(x - tx, z - tz), t = wrap(atan2(x - tx, z - tz) - A0);
  if (d > RO + GD) return CAP.every(p => hypot(x - p[0], z - p[1]) > RC + .2 || y > 9); if (y > 24) return true;
  if (q < TO + .15) { if (q > TI - .15) return abs(t) < DH - .05 && y > .1 && y < door(t) - .1 || abs(wrap(t - T1)) < DH - .05 && y > ZF + .1 && y < ZF + door(wrap(t - T1)) - .1; if (q < TC + .12 || y > ZF + 3.1) return false; for (let k = -1; k < 4; k++) { const T = t + k * 2 * PI; if (T < -.7 || T > T1 + .7) continue; const h = ramp(T); if (y > h - .55 && y < h + .15) return false; } return y > .1; }
  if (y > ZF + .15) return d < RO - PW - .1 || y > ZF + 2 || d > RO + .1; if (d < RI - .15) return y > .1 && y < vault(x, z) - .15 && PILL.every(p => hypot(x - p[0], z - p[1]) > PR + .12);
  const e = wrap(atan2(x, z) - AE); if (abs(e) < AH - .01) return y > .1 && y < gate(e) - .12; return d > RO + 1.2 && abs(e) * d > GW + .15 && CAP.every(p => hypot(x - p[0], z - p[1]) > RC + .2 || y > 9); }
export const inside = (x, y, z) => { if (!on(x, z, RO + 1)) return false; const a = x - MUN.x, b = z - MUN.z, h = y - MUN.y; return h < ZF - .5 || hypot(a - tx, b - tz) < TI; };
export function clip(px, py, pz, P) { // Kamera bleibt vor der Wand; liefert ihren Abstand
  const dx = P.x - px, dy = P.y - py, dz = P.z - pz, L = hypot(dx, dy, dz), n = Math.ceil(L / .12); let k = 0; for (let i = 1; i <= n; i++) { const t = i / n; if (!free(px + dx * t, py + dy * t, pz + dz * t)) break; k = t; } if (k < 1) { k = max(0, k - .08 / L); P.x = px + dx * k; P.y = py + dy * k; P.z = pz + dz * k; } return L * k; }
