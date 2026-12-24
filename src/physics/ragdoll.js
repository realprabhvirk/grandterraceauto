// Ragdolls: somebody who is run over, shot or knocked out stops being animated and becomes eleven jointed bodies that fall, tumble over
// bonnets and come to rest on whatever is there. When they get up again the lying pose melts back into the animation.
// One body per bone; a body's origin is its joint, so bones copy it directly.
import * as THREE from 'three';
import { groups, GROUP } from './physicsWorld.js';

export const DOLL = {
  most: 9, maxSpeed: 19, maxSpin: 14, linear: 0.12, angular: 1.6, still: 0.35, rise: 0.85, // bodies at once; m/s; rad/s; damping; m/s that counts as lying still; s to get up
  // bone: shape [kind, sizes...], centre from the joint, mass kg, joint: cone (radians from straight) or hinge about x [from, to]
  bones: {
    hips: { shape: ['box', 0.15, 0.1, 0.1], at: [0, 0, 0], kg: 13 }, torso: { shape: ['box', 0.16, 0.23, 0.1], at: [0, 0.27, 0], kg: 26, cone: 0.45 }, head: { shape: ['ball', 0.115], at: [0, 0.13, 0.01], kg: 5, cone: 0.7 },
    lShoulder: { shape: ['rod', 0.1, 0.05], at: [0, -0.145, 0], kg: 2.4, cone: 1.9 }, lElbow: { shape: ['rod', 0.13, 0.045], at: [0, -0.17, 0], kg: 1.8, hinge: [-2.3, 0.02] }, rShoulder: { shape: ['rod', 0.1, 0.05], at: [0, -0.145, 0], kg: 2.4, cone: 1.9 }, rElbow: { shape: ['rod', 0.13, 0.045], at: [0, -0.17, 0], kg: 1.8, hinge: [-2.3, 0.02] },
    lHip: { shape: ['rod', 0.14, 0.075], at: [0, -0.21, 0], kg: 8, cone: 1.35 }, lKnee: { shape: ['rod', 0.17, 0.06], at: [0, -0.22, 0], kg: 4.5, hinge: [-0.02, 2.3] }, rHip: { shape: ['rod', 0.14, 0.075], at: [0, -0.21, 0], kg: 8, cone: 1.35 }, rKnee: { shape: ['rod', 0.17, 0.06], at: [0, -0.22, 0], kg: 4.5, hinge: [-0.02, 2.3] },
  },
};
const NAMES = Object.keys(DOLL.bones), G_DOLL = groups(GROUP.AIR, GROUP.STATIC | GROUP.CAR);
const _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _s = new THREE.Vector3(), _v = new THREE.Vector3(), _w = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

export function createRagdolls({ physics }) {
  const { world: W, RAPIER: R } = physics, active = [], st = { made: 0 };

  function shape(d, k) { const [kind, a, b, c] = d.shape; return kind === 'box' ? R.ColliderDesc.cuboid(a * k, b * k, c * k) : kind === 'ball' ? R.ColliderDesc.ball(a * k) : R.ColliderDesc.capsule(a * k, b * k); }
  /** Let go of a character. vel: m/s; spin: rad/s about the hips (world axes). Returns a handle, also kept as ch.limp. */
  function start(ch, { vel = { x: 0, y: 0, z: 0 }, spin = { x: 0, y: 0, z: 0 }, tag = 'person' } = {}) {
    if (ch.limp) { ch.limp.push(vel, spin); return ch.limp; } if (active.length >= DOLL.most) active[0].drop();
    ch.root.updateMatrixWorld(true); const k = ch.root.scale.x, bodies = {}, joints = [], hipsAt = ch.bones.hips.getWorldPosition(new THREE.Vector3());
    for (const n of NAMES) {
      const d = DOLL.bones[n], bone = ch.bones[n]; bone.matrixWorld.decompose(_p, _q, _s); const r = _v.subVectors(_p, hipsAt); _w.set(spin.y * r.z - spin.z * r.y, spin.z * r.x - spin.x * r.z, spin.x * r.y - spin.y * r.x);
      const b = W.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(_p.x, _p.y, _p.z).setRotation({ x: _q.x, y: _q.y, z: _q.z, w: _q.w }).setLinvel(vel.x + _w.x, vel.y + _w.y, vel.z + _w.z).setAngvel(spin).setLinearDamping(DOLL.linear).setAngularDamping(DOLL.angular).setCcdEnabled(true));
      const col = W.createCollider(shape(d, k).setTranslation(d.at[0] * k, d.at[1] * k, d.at[2] * k).setMass(d.kg).setFriction(0.9).setRestitution(0.05).setCollisionGroups(G_DOLL), b); physics.tag?.(col, 'ragdoll', tag); bodies[n] = b;
      const parent = bone.parent, pn = NAMES.find((q) => ch.bones[q] === parent); if (!pn) continue; const a = bone.position, A = { x: a.x * k, y: a.y * k, z: a.z * k }, O = { x: 0, y: 0, z: 0 }; let j;
      if (d.hinge) { j = W.createImpulseJoint(R.JointData.revolute(A, O, { x: 1, y: 0, z: 0 }), bodies[pn], b, true); j.setLimits?.(d.hinge[0], d.hinge[1]); } else { j = W.createImpulseJoint(R.JointData.spherical(A, O), bodies[pn], b, true); joints.push([bodies[pn], b, d.cone]); } j.setContactsEnabled?.(false);
    }
    const doll = {
      ch, bodies, phase: 'limp', t: 0, stillT: 0, from: null, k,
      get hips() { return bodies.hips?.translation(); },
      get still() { return this.stillT > 0.5; },
      push(v, s) { for (const n of NAMES) { const b = bodies[n]; if (!b) return; const o = b.linvel(); b.setLinvel({ x: o.x + v.x * 0.7, y: o.y + v.y * 0.7, z: o.z + v.z * 0.7 }, true); void s; } this.stillT = 0; },
      /** Every physics step: keep joints from folding the wrong way and nobody faster than a real body would be. */
      step(dt) {
        if (this.phase !== 'limp') return; this.t += dt;
        for (const [a, b, lim] of joints) { const qa = a.rotation(), qb = b.rotation(); _q.set(-qa.x, -qa.y, -qa.z, qa.w); _r.set(qb.x, qb.y, qb.z, qb.w); _q.multiply(_r); if (_q.w < 0) _q.set(-_q.x, -_q.y, -_q.z, -_q.w); const ang = 2 * Math.acos(Math.min(1, _q.w)); if (ang <= lim) continue; const s = Math.sqrt(Math.max(1e-9, 1 - _q.w * _q.w)); _v.set(_q.x / s, _q.y / s, _q.z / s).applyQuaternion(_r.set(qa.x, qa.y, qa.z, qa.w)); const e = Math.min(7, (ang - lim) * 16), wa = a.angvel(), wb = b.angvel(); b.setAngvel({ x: wb.x * 0.85 - _v.x * e * 0.7, y: wb.y * 0.85 - _v.y * e * 0.7, z: wb.z * 0.85 - _v.z * e * 0.7 }, true); a.setAngvel({ x: wa.x + _v.x * e * 0.15, y: wa.y + _v.y * e * 0.15, z: wa.z + _v.z * e * 0.15 }, true); }
        let fast = 0; for (const n of NAMES) { const b = bodies[n], v = b.linvel(), l = Math.hypot(v.x, v.y, v.z); fast = Math.max(fast, l); if (l > DOLL.maxSpeed) { const f = DOLL.maxSpeed / l; b.setLinvel({ x: v.x * f, y: v.y * f, z: v.z * f }, true); } const w = b.angvel(), o = Math.hypot(w.x, w.y, w.z); if (o > DOLL.maxSpin) { const f = DOLL.maxSpin / o; b.setAngvel({ x: w.x * f, y: w.y * f, z: w.z * f }, true); } }
        this.stillT = fast < DOLL.still ? this.stillT + dt : 0; if (this.t > 1.5) for (const n of NAMES) bodies[n].setAngularDamping(Math.min(7, 1.6 + (this.t - 1.5) * 3)); // settles instead of twitching
      },
      /** Bones follow the bodies (called by character.animate instead of the animation). */
      write() {
        const B = ch.bones, h = bodies.hips.translation(), rt = ch.root; rt.position.set(h.x, h.y - B.hips.position.y * k, h.z); rt.rotation.set(0, 0, 0); B.hips.position.set(0, 0.92, 0); rt.position.y = h.y - 0.92 * k;
        for (const n of NAMES) { const q = bodies[n].rotation(), bone = B[n]; _r.set(q.x, q.y, q.z, q.w); const pn = NAMES.find((o) => B[o] === bone.parent); if (pn) { const pq = bodies[pn].rotation(); _q.set(-pq.x, -pq.y, -pq.z, pq.w); bone.quaternion.copy(_q.multiply(_r)); } else bone.quaternion.copy(_r); }
      },
      free() { for (const n of NAMES) if (bodies[n]) { W.removeRigidBody(bodies[n]); bodies[n] = null; } joints.length = 0; const i = active.indexOf(doll); if (i >= 0) active.splice(i, 1); },
      /** Give the body back to the animation at once. */
      drop() { if (this.phase === 'limp') this.free(); this.phase = 'gone'; ch.limp = null; },
      /** Start getting up. Returns { x, y, z, yaw } to put the character at. */
      rise(ground) { const h = bodies.hips.translation(), q = bodies.torso.rotation(); _v.copy(UP).applyQuaternion(_q.set(q.x, q.y, q.z, q.w)); const yaw = Math.hypot(_v.x, _v.z) > 0.15 ? Math.atan2(_v.x, _v.z) : 0, out = { x: h.x, y: ground ?? h.y, z: h.z, yaw }; this.from = { hips: new THREE.Vector3(h.x, h.y, h.z), q: Object.fromEntries(NAMES.map((n) => { const o = bodies[n].rotation(); return [n, new THREE.Quaternion(o.x, o.y, o.z, o.w)]; })), local: Object.fromEntries(NAMES.map((n) => [n, ch.bones[n].quaternion.clone()])) }; this.free(); this.phase = 'rise'; this.t = 0; return out; },
      /** After the animation posed the bones: blend from the lying pose. Returns true when done. */
      blend(dt) {
        this.t += dt; const u = Math.min(1, this.t / DOLL.rise), e = u * u * (3 - 2 * u), B = ch.bones, rt = ch.root; rt.updateMatrixWorld(true); _q.copy(rt.quaternion).invert().multiply(this.from.q.hips); B.hips.quaternion.copy(_q.slerp(_r.copy(B.hips.quaternion), e)); _p.copy(this.from.hips); rt.worldToLocal(_p); B.hips.position.lerpVectors(_p, _v.copy(B.hips.position), e);
        for (const n of NAMES) if (n !== 'hips') { _r.copy(B[n].quaternion); B[n].quaternion.copy(this.from.local[n]).slerp(_r, e); } if (u >= 1) { this.phase = 'gone'; ch.limp = null; return true; } return false;
      },
    };
    active.push(doll); ch.limp = doll; st.made++; return doll;
  }
  physics.onStep((dt) => { for (const d of active) d.step(dt); });
  return { st, active, start,
    /** What a car does to somebody standing: legs are swept away, the body goes over the bonnet. */
    fromCar(ch, c, tag) { const s = Math.sign(c.speed) || 1, v = Math.min(17, Math.abs(c.speed)), fx = c.fx * s, fz = c.fz * s, spin = Math.min(9, 1.5 + v * 0.42) * (0.8 + Math.random() * 0.4); return start(ch, { vel: { x: fx * v * 0.72 + (Math.random() - 0.5) * 1.2, y: 1.1 + v * 0.2, z: fz * v * 0.72 + (Math.random() - 0.5) * 1.2 }, spin: { x: -fz * spin, y: (Math.random() - 0.5) * 3, z: fx * spin }, tag }); },
    /** A bullet or a blow: shoved along (fx, fz). */
    fromBlow(ch, fx, fz, push = 2, tag) { return start(ch, { vel: { x: fx * push, y: 0.5 + push * 0.12, z: fz * push }, spin: { x: fz * push * 0.7, y: (Math.random() - 0.5) * 2, z: -fx * push * 0.7 }, tag }); } };
}
