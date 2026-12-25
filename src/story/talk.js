// A serious conversation as a film: black bars, a wide shot of everybody, then a cut to whoever speaks, from whichever side has a clear
// view. The people stand where they are put and look at each other. Each shot lasts as long as its line (voices: tools/voices).
import * as THREE from 'three';
import { groups, GROUP } from '../physics/physicsWorld.js';

const WALLS = groups(GROUP.PLAYER, GROUP.STATIC), lerp = (a, b, k) => a + (b - a) * k;
export function createTalk({ cinema, controls, physics, voice, stage, clock }) {
  const P = controls.player, a = new THREE.Vector3(), d = new THREE.Vector3(), heads = {}, st = { on: null, played: 0 };
  const open = (from, to) => { d.subVectors(to, from); const l = d.length(); d.divideScalar(l); const h = physics.world.castRay(new physics.RAPIER.Ray(from, d), l + 0.15, true, undefined, WALLS); return !h; };
  const head = (c, out = new THREE.Vector3()) => { const p = c.at(); return out.set(p.x, p.y + (c.up ?? (c.seated ? 1.36 : 1.69)), p.z); };
  /**
   * cast = { Name: { at: () => pos, ch, yaw: (y) => void, seated } }, lines = [[who, text, note]], wide = seconds of the opening shot.
   * before() once the screen is black, done() when it is over. extra = shots to put after the talk ({ dur, fov, cam, ... }).
   */
  function play(cast, lines, { before = null, done = null, hour = null, wide = 2.6, first = [], extra = [], turn = true, during = null } = {}) {
    const names = Object.keys(cast), mid = new THREE.Vector3(), list = []; let set = false; Object.assign(heads, Object.fromEntries(names.map((n) => [n, cast[n].ch])));
    const place = () => { if (set) return; set = true; before?.(); if (hour != null) clock.set(hour); mid.set(0, 0, 0); for (const n of names) mid.add(head(cast[n], a)); mid.divideScalar(names.length || 1); if (turn) for (const n of names) { const p = cast[n].at(); cast[n].yaw?.(Math.atan2(mid.x - p.x, mid.z - p.z)); } };
    const seen = (c, other, side) => { // over the shoulder of the one listening; the speaker turns to them, or keeps looking where they were told to look
      const h = head(c), o = other ? head(other) : mid; let w = Math.atan2(o.x - h.x, o.z - h.z); if (turn) c.yaw?.(w); else w = c.facing?.() ?? w; for (const [q, r, u] of [[side * 0.5, 1.75, 0], [-side * 0.5, 1.75, 0], [side * 0.85, 1.6, 0.03], [-side * 0.85, 1.6, 0.03], [side * 0.2, 1.4, 0.02], [side * 1.25, 1.4, 0.06], [-side * 1.25, 1.4, 0.06], [0, 1.05, 0.08]]) { const p = new THREE.Vector3(h.x + Math.sin(w + q) * r, h.y + u, h.z + Math.cos(w + q) * r); if (open(h, p)) return p; } return new THREE.Vector3(h.x + Math.sin(w) * 0.9, h.y + 0.1, h.z + Math.cos(w) * 0.9);
    };
    let from = null, at = null, W = null;
    if (wide) list.push({ dur: wide, fov: 40, enter() { place(); W = null; for (const [r, h] of [[5.4, 0.7], [4.2, 0.5], [3.2, 0.4], [2.5, 0.35]]) { for (let k = 0; k < 14 && !W; k++) { const w = 0.6 + k * 0.449, p = new THREE.Vector3(mid.x + Math.sin(w) * r, mid.y + h, mid.z + Math.cos(w) * r); if (open(mid, p)) W = { w, r, h }; } if (W) break; } W ??= { w: 0.6, r: 2.2, h: 0.4 }; }, cam(k, t, c) { const w = W.w + k * 0.12, r = W.r * (1 - k * 0.1); c.position.set(mid.x + Math.sin(w) * r, mid.y + W.h * (1 - k * 0.3), mid.z + Math.cos(w) * r); c.lookAt(mid.x, mid.y - 0.32, mid.z); } });
    lines.forEach(([who, text, note], i) => {
      const c = cast[who], sec = voice.seconds(who, text) ?? 1.1 + text.length * 0.058, prev = lines[i - 1]?.[0], other = names.find((n) => n === prev && n !== who) || names.find((n) => n === lines[i + 1]?.[0] && n !== who) || names.find((n) => n !== who);
      list.push({ dur: sec + (i === lines.length - 1 ? 1.25 : 0.62) + (note?.hold || 0), fov: note?.fov || 27, say: [[0.16, who, text, sec]], enter() { place(); note?.enter?.(); const q = c || cast[other]; at = head(q); from = note?.from?.() || seen(q, cast[other], i % 2 ? 1 : -1); }, cam(k, t, cm) { const q = c || cast[other]; head(q, a); at.lerp(a, 0.2); const z = 1 - k * 0.055; cm.position.set(lerp(at.x, from.x, z), lerp(at.y, from.y, z), lerp(at.z, from.z, z)); cm.lookAt(at.x, at.y - 0.035, at.z); during?.(t); } });
    });
    st.on = { names }; st.played++; if (P.setFirstPerson && P.state.firstPerson) st.fp = true; cinema.play([...first.map((s) => ({ ...s, enter() { place(); s.enter?.(); } })), ...list, ...extra], () => { place(); st.on = null; done?.(); });
  }
  return { st, play, heads, /** Harmz himself as one of the cast. */ harmz: () => ({ ch: P.character, at: () => P.position, facing: () => P.state.facing, yaw: (y) => { P.state.facing = y; P.state.yaw = y; } }), /** One of the crew, or any fighter. */ person: (f) => ({ ch: f.ch, at: () => f.pos, facing: () => f.yaw, yaw: (y) => { f.yaw = f.face = y; } }) };
}
