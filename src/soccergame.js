// Fussball im Stadion Schaffhausen: Sport für das Mannschaftsspiel in icegame.js
import { SOC } from './world.js';
import { Match, clean, seat, N, OU, OV, LVL, TEAMS, BR } from './soccer.js';
import { Kicker, NO, ballMesh } from './kicker.js';
import { buildStadium } from './stadium.js';
import { Arena } from './icegame.js';
import { clamp } from './util.js';
import * as THREE from 'three';
const AX = new THREE.Vector3(), Q = new THREE.Quaternion(), OUT = { ein: 'Einwurf', eck: 'Eckball', ab: 'Abstoss' };
export const SOCCER = { t: 'ball', site: SOC, n: N * 2, N, CU: OU, CV: OV, floor: .03, near: 30, see: 170, far: 1400, Match, clean, seat, build: buildStadium, no: NO, LVL, TEAMS, hud: ['SCHAFFHAUSEN', 'GÄSTE'], ink: '#16181c', lunge: .55, exit: [-1, -23.6], fig: (t, r, look) => new Kicker(t, r, look), ball: () => ballMesh(BR), bh: BR, ringR: .2,
  W: { sport: 'Fussball', btn: 'Fussball in Schaffhausen', title: 'Fussball im Stadion Schaffhausen', at: 'Fussballstadion Schaffhausen', home: 'Schaffhausen', in: 'Bei Schaffhausen', won: 'Schaffhausen siegt', on: 'auf dem Rasen', team: 'Fünf Feldspieler und ein Torhüter je Mannschaft', play: 'Fussball spielen', bye: 'Spiel verlassen', own: 'Du hast den Ball', start: 'Anstoss in ', chk: 'Grätsche', tip: ['Regler: laufen. «Schuss» halten und loslassen. «Pass» spielt zum markierten Mitspieler. Ohne Ball: «Grätsche» und «Pass rufen».', 'WASD: laufen. Leertaste halten und loslassen: Schuss, ohne Ball Grätsche. Umschalt: Pass. C: Kamera'] },
  snd: S => ({ schuss: () => { S.thump(.5); S.click(.12, 320, .04); }, schlag: () => { S.thump(.85); S.click(.2, 260, .05); }, pass: () => S.thump(.28), huepf: () => S.thump(.16), bande: () => S.thump(.4), pfosten: () => S.click(.45, 900, .6), save: () => S.thump(.5), check: () => S.thump(.45), klau: () => S.thump(.2), block: () => S.thump(.4), bully: () => S.whistle(), ein: () => S.whistle(), eck: () => S.whistle(), ab: () => S.whistle(), ot: () => S.whistle(), tor: () => S.whistle(), ende: () => { for (const t of [0, 550, 1100]) setTimeout(() => S.whistle(), t); } }),
  cam: { u: 25, h: 13.5, v: -28.4, tv: -2.4, k: .5, fov: 50, D: 9.6, H: 6.2, ahead: 4.6, cu: 42, cv: 27, eye: 1.68 } };
export class Pitch extends Arena {
  constructor(scene, say, sound) { super(scene, say, sound, SOCCER); }
  phase() { const m = this.m; return m?.ph === 'aus' && m.out ? OUT[m.out.k] : ''; }
  flags(s, save, wind) { s.save = save ? .3 : 0; s.dive = save ? clamp(save - 2, -1, 1) : 0; if (wind < 0) { if (!this.auth && !(s.lunge > 0)) s.lunge = .3; s.wind = 0; s.sl = 1; } else { if (s.sl && !this.auth) s.lunge = 0; s.sl = 0; if (wind >= 1.5) { if (s.shotT > .5) s.shotT = 0; s.wind = 0; } else s.wind = wind; } }
  send8(s) { return [s.lunge > 0 ? -1 : s.wind, s.save > 0 ? 2 + s.dive : 0]; }
  parry(s) { if (s.cd > 0) return; s.save = .8; s.cd = 1.2; s.dive = Math.abs(this.mv) > .3 ? Math.sign(this.mv) : 0; s.vv += s.dive * 4; }
  slid(s, dt) { s.lunge = Math.max(0, s.lunge - dt); if (!s.lunge && !(this.m.p.last === s.i)) s.stun = Math.max(s.stun, .45); }
  look(s, i, sp, dt) { const m = this.m, P = m.p, O = m.out, hold = P.own === i && !s.r, th = O?.k === 'ein' && O.i === i && O.on && Math.hypot(s.u - O.u, s.v - O.v) < 1.3; return { x: s.u, y: this.D.floor, z: s.v, yaw: s.yaw, sp, fw: Math.sin(s.yaw) * s.vu + Math.cos(s.yaw) * s.vv, lean: s.lean || 0, wind: s.wind || 0, shotT: s.shotT, save: s.save, dive: s.dive || 0, dh: P.h, stun: s.stun, slide: s.lunge > 0, hold, over: th, hd: s.head ?? 9, joy: m.ph === 'tor' && m.goal?.t === s.t && !m.goal.og || m.ph === 'ende' && m.sc[s.t] > m.sc[1 - s.t], star: m.ph === 'tor' && m.goal?.i === i }; }
  roll(P, dt) { const v = Math.hypot(P.vu, P.vv); if (v > .1 && dt < .5 && !(P.own >= 0 && !this.m.S[P.own].r)) { AX.set(P.vv / v, 0, -P.vu / v); this.puck.quaternion.premultiply(Q.setFromAxisAngle(AX, v * dt / BR * .6)); } }
  update(dt, cam, inside, night = 0) { this.R.night(night); super.update(dt, cam, inside); }
}
