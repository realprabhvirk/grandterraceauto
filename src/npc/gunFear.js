// Draw a weapon in public and people notice: whoever sees it gets a fright, then runs or ducks. Point it at somebody close and they stand
// there with their hands up until you look away. Customers in a shop duck. Put it away and the street calms down again.
import * as THREE from 'three';
import { groups, GROUP } from '../physics/physicsWorld.js';

export const FEAR = {
  see: 18, near: 5.5, behind: -0.25,   // m at which it is noticed; closer than this also from behind; cosine of what counts as behind them
  aim: 11, cone: 0.93, hold: 0.45,     // m and cosine: held at gunpoint; s the hands stay up after that
  every: 0.25, fright: [0.3, 0.9],     // s between two looks round; s of standing there before they run
  shop: 9, calm: 1.2,                  // m from the middle of a shop; s until its customers dare to move
};
const WALLS = groups(GROUP.PLAYER, GROUP.STATIC);

export function createGunFear({ peds, controls, weapons, world, physics, chatter }) {
  const C = FEAR, { RAPIER } = physics, W = physics.world, st = { t: 0, scared: 0, held: 0 }, due = new Map(), eye = new THREE.Vector3(), dir = new THREE.Vector3();
  const usable = (q) => !q.away && !q.gone && !q.event && !q.doll && q.ch.root.visible && q.state !== 'dead' && q.state !== 'down' && q.state !== 'fight';
  /** Nothing solid between the two of you. */
  function sees(q) { const p = controls.player.position; eye.set(q.pos.x, q.pos.y + 1.5, q.pos.z); dir.set(p.x - eye.x, p.y + 1.2 - eye.y, p.z - eye.z); const l = dir.length(); return l < 0.6 || !W.castRay(new RAPIER.Ray(eye, dir.divideScalar(l)), l - 0.4, true, undefined, WALLS); }
  return {
    st, FEAR: C,
    update(dt) {
      // Those who had their fright: off they go.
      for (const [q, t] of due) { if (!usable(q)) due.delete(q); else if (q.startled > 0) continue; else if (t - dt > 0) due.set(q, t - dt); else { due.delete(q); peds.frighten(q, controls.player.position); } }
      for (const s of world.town?.shops || []) if (s.gunT > 0) s.gunT -= dt;
      if (controls.mode !== 'walk' || !weapons.arsenal.armed || world.peaceful || world.cutscene?.active || (st.t -= dt) > 0) return; st.t = C.every; st.held = 0;
      const p = controls.player.position, yaw = controls.player.state.yaw, fx = Math.sin(yaw), fz = Math.cos(yaw);
      for (const q of peds.peds) {
        const dx = q.pos.x - p.x, dz = q.pos.z - p.z, d = Math.hypot(dx, dz); if (d > C.see || Math.abs(q.pos.y - p.y) > 4 || !usable(q)) continue;
        if (weapons.aiming && d < C.aim && (dx * fx + dz * fz) / (d || 1) > C.cone && sees(q)) { // at gunpoint
          q.flee = q.cower = 0; q.action = null; q.yaw = Math.atan2(-dx, -dz); q.startled = C.hold; due.set(q, 0.05); st.held++; chatter?.say(q, 'gun'); continue;
        }
        if (q.flee > 1 || q.cower > 0 || q.startled > 0 || due.has(q)) continue;
        if (d > C.near && (-dx * Math.sin(q.yaw) - dz * Math.cos(q.yaw)) / d < C.behind || !sees(q)) continue;
        q.startled = C.fright[0] + q.rng.next() * (C.fright[1] - C.fright[0]); q.action = null; q.yaw = Math.atan2(-dx, -dz); due.set(q, 0.01); st.scared++; chatter?.say(q, 'gun');
      }
      for (const s of world.town?.shops || []) if (s.inside?.visible && Math.hypot(s.centre.x - p.x, s.centre.z - p.z) < C.shop) s.gunT = C.calm;
    },
  };
}
