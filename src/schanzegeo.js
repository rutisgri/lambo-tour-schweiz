// Skisprungschanze, reine Geometrie: Länge u waagrecht ab Schanzentisch, h Höhe über der Tischkante. Masse nach der Gross-Titlis-Schanze (K 125, HS 140).
import { clamp, lerp, smooth } from './util.js';
const D = Math.PI / 180;
export const KP = 125, HS = 140, TABLE = 3.15, AL = 11 * D, GA = 36 * D, TL = 7, R1 = 100, INR = 99, GATES = 23;
const A1 = R1 * (GA - AL), S1 = TL + A1; // Tisch, Bogen, Gerade
export const INU = TL * Math.cos(AL) + R1 * (Math.sin(GA) - Math.sin(AL)) + (INR + 4 - S1) * Math.cos(GA); // waagrechte Länge des Anlaufs
/* Anlauf: s Meter zurück ab Tischkante */
export function inrun(s, o = {}) { let u, h, a; if (s < TL) { a = AL; u = s * Math.cos(AL); h = s * Math.sin(AL); } else { const q = Math.min(s, S1), b = a = AL + (q - TL) / R1; u = TL * Math.cos(AL) + R1 * (Math.sin(b) - Math.sin(AL)); h = TL * Math.sin(AL) + R1 * (Math.cos(AL) - Math.cos(b)); if (s > S1) { u += (s - S1) * Math.cos(GA); h += (s - S1) * Math.sin(GA); } } o.u = -u; o.h = h; o.a = a; return o; }
/* Aufsprunghang: Neigung über der Bogenlänge s */
export const SE = 300, beta = s => s < 76 ? lerp(5, 37.6, smooth(-8, 76, s)) * D : s < 104 ? 37.6 * D : s < KP ? lerp(37.6, 34.8, (s - 104) / 21) * D : s < HS ? lerp(34.8, 32, (s - KP) / 15) * D : s < 206 ? lerp(32, 0, (s - HS) / 66) * D : -lerp(0, 2.5, clamp((s - 206) / 50, 0, 1)) * D;
const N = SE * 2, HU = new Float32Array(N + 1), HH = new Float32Array(N + 1); HH[0] = -TABLE; for (let i = 1; i <= N; i++) { const b = beta((i - .5) / 2); HU[i] = HU[i - 1] + Math.cos(b) / 2; HH[i] = HH[i - 1] - Math.sin(b) / 2; }
export const OUTU = HU[N], LOW = Math.min(...HH);
export function hill(s, o = {}) { const v = clamp(s * 2, 0, N - 1e-3), i = v | 0; o.u = lerp(HU[i], HU[i + 1], v - i); o.h = lerp(HH[i], HH[i + 1], v - i); o.a = beta(s); return o; }
export function sAt(u) { let a = 0, b = N; if (u <= 0) return 0; if (u >= OUTU) return SE; while (b - a > 1) { const m = (a + b) >> 1; HU[m] < u ? a = m : b = m; } return (a + (u - HU[a]) / (HU[b] - HU[a])) / 2; }
export const hillH = u => { const s = sAt(u) * 2, i = Math.min(N - 1, s | 0); return lerp(HH[i], HH[i + 1], s - i); };
const TI = []; for (let s = 0; s <= INR + 4; s++) TI.push(inrun(s)); export const inH = u => { u = -u; let i = 0; while (i < TI.length - 2 && -TI[i + 1].u < u) i++; const a = TI[i], b = TI[i + 1]; return lerp(a.h, b.h, (u + a.u) / (a.u - b.u)); };
/* ---------- Lage und Gelände ---------- */
export const HX = 106, HZ = -18, HY = 111; // Tischkante; der Hang fällt nach Norden (-z), u = HZ - z, v = x - HX
export const wid = u => u < 0 ? 2.2 : u < 110 ? lerp(5.5, 12, clamp(u / 90, 0, 1)) : lerp(12, 17, smooth(110, 190, u)); // halbe Breite der Schneefläche
export const snowY = (u, v) => hillH(u) + Math.max(0, Math.abs(v) - wid(u) + 1.4) * .12;
export const endH = hillH(OUTU);
const clear = u => 1.7 + 12 * smooth(-34, -INU, u) + 2.4 * smooth(-12, -4, u); // Luft unter dem Anlauf, oben steht er auf Stützen
export function near(x, z) { return Math.abs(x - HX) < 150 && z < HZ + INU + 130 && z > HZ - OUTU - 60; }
export function mount(x, z, h) {
  const u = HZ - z, a = Math.abs(x - HX), c = clamp(u, -INU - 7, OUTU), over = Math.max(0, -INU - 7 - u, u - OUTU), T = HY + (c < 0 ? inH(Math.max(c, -INU)) - clear(c) : hillH(c) - .35), w = c < 0 ? 7 : wid(c) + 5, d = Math.hypot(Math.max(0, a - w), over); if (d <= 0) return T;
  const D = Math.abs(T - h), R = 22 + D * (T > h ? 2.1 : 1.5); return d >= R ? h : lerp(T, h, smooth(0, R, d)); }
/* Schneehöhe für Fussgänger und Springer, sonst null */
export function top(x, z) { const u = HZ - z, v = x - HX; return u > .2 && u < OUTU && Math.abs(v) < wid(u) + 3 ? HY + snowY(u, v) : null; }
export const cover = (x, z) => { const u = HZ - z, a = Math.abs(x - HX); return Math.max(a - (u < 0 ? 12 : wid(u) + 8), u - OUTU - 4, -INU - 14 - u); }; // Abstand zum freien Streifen
