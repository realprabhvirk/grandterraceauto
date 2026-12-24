// The garrison's two helicopters: on their pads until called, then they fly to the scene, circle at a distance and shoot.
import * as THREE from 'three';
import { lodMesh } from '../world/scatter.js';
import { MAT } from '../art/materials.js';
import { modelMeta } from '../art/assets.js';
import { G_CAR } from '../physics/physicsWorld.js';
import { ARMY as C } from './militaryConfig.js';

const H = C.heli, _v = new THREE.Vector3(), _w = new THREE.Vector3(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function createHelis({ scene, physics, world, pads, booms, puffs, los, shoot, onHurt }) {
  const { RAPIER } = physics, W = physics.world, FAR = [60, 200], T = world.terrain, meta = modelMeta('heli') || {};
  const list = pads.map((pad, i) => {
    const g = new THREE.Group(); g.name = `army-heli-${i}`; const hull = lodMesh('heli', C.olive, MAT.solid, FAR), glass = lodMesh('heli.glass', C.olive, MAT.glass, FAR), rotor = lodMesh('heli.rotor', C.olive, MAT.solid, FAR), tail = lodMesh('heli.tailrotor', C.olive, MAT.solid, FAR);
    glass.castShadow = false; glass.renderOrder = 3; rotor.position.set(...(meta.rotor || [0, 3.6, 0])); tail.position.set(...(meta.tail || [0.25, 3.1, -7.2])); g.add(hull, glass, rotor, tail); scene.add(g);
    const body = W.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(pad.x, pad.y, pad.z)), col = W.createCollider(RAPIER.ColliderDesc.cuboid(1.2, 1.3, 3.4).setTranslation(0, 1.5, 0.6).setCollisionGroups(G_CAR), body); physics.tag?.(col, 'army', `heli-${i}`);
    const h = { i, pad, g, hull, glass, rotor, tail, body, col, pos: new THREE.Vector3(pad.x, pad.y, pad.z), vel: new THREE.Vector3(), yaw: Math.PI, rpm: 0, state: 'pad', hp: H.hp, dead: false, deadT: 0, spin: 0, gunS: { t: 2, left: 0, k: 0 }, los: false, losT: 0, tilt: new THREE.Vector2(), smokeT: 0 };
    const mid = new THREE.Vector3(); h.target = { enemy: true, r: 2.6, vel: h.vel, kind: 'heli', pos: () => mid.set(h.pos.x, h.pos.y + 1.8, h.pos.z), dead: () => h.dead || h.taken, hit: (n, from, by) => { if (by !== 'army') hurt(h, n, by); } }; booms.add(h.target); return h;
  });
  function hurt(h, n, by) { if (h.dead) return; h.hp -= n; if (by === 'player') onHurt?.(h); if (h.hp <= 0) { h.dead = true; h.deadT = 0; h.fell = false; h.spin = Math.random() < 0.5 ? 3.2 : -3.2; h.hull.material = MAT.wreck; } }
  function home(h) { h.state = 'pad'; h.dead = false; h.hp = H.hp; h.rpm = 0; h.spin = 0; h.hull.material = MAT.solid; h.pos.set(h.pad.x, h.pad.y, h.pad.z); h.vel.set(0, 0, 0); h.yaw = Math.PI; h.tilt.set(0, 0); h.g.visible = true; }
  /** Flown away by the player: this one is out of service. */
  function take(h) { h.taken = true; h.g.visible = false; h.body.setEnabled(false); }
  return {
    list, hurt, take,
    get up() { return list.filter((h) => h.state === 'fly' && !h.dead).length; },
    /** want = how many should be in the air after `prey`; ear = the player; last = where the target was last seen. */
    update(dt, { want, prey, last, ear }) {
      let up = list.reduce((n, h) => n + (h.state === 'fly' && !h.dead ? 1 : 0), 0);
      for (const h of list) {
        if (h.taken) continue;
        const far = h.pos.distanceTo(ear);
        if (h.dead) {
          h.deadT += dt; const g = T.getHeight(h.pos.x, h.pos.z);
          if (!h.fell) { h.vel.multiplyScalar(Math.exp(-dt * 0.4)); h.vel.y -= 11 * dt; h.pos.addScaledVector(h.vel, dt); h.yaw += h.spin * dt; h.tilt.y += dt * 0.35; if (h.pos.y <= g + 0.3) { h.pos.y = g; h.fell = true; h.rpm = 0; h.tilt.set(0.06, 0.18); booms.blast(_v.set(h.pos.x, g + 1.5, h.pos.z).clone(), 11, 110, 'player', h.target); } }
          if ((h.smokeT -= dt) <= 0 && far < 1200 && h.deadT < 40) { h.smokeT = 0.06; _v.set(h.pos.x, h.pos.y + 2, h.pos.z); puffs.smoke(_v, true, 1.8); puffs.flame(_v, 1.4); } h.rpm *= Math.exp(-dt * 0.5);
          if (h.deadT > 75 && far > 250) home(h);
        } else if (h.state === 'pad') {
          h.rpm = Math.max(0, h.rpm - dt * 0.2); if (want > up) { up++; h.state = 'fly'; if (far > 420 && last) { const a = Math.random() * 6.28; h.pos.set(last.x + Math.cos(a) * 620, 0, last.z + Math.sin(a) * 620); h.pos.y = T.getHeight(h.pos.x, h.pos.z) + H.alt * 1.6; h.rpm = 1; } }
        } else {
          h.rpm = Math.min(1, h.rpm + dt * 0.35); const back = want < 1, at = back ? h.pad : prey ? prey.pos : last || h.pad, air = prey?.kind === 'air';
          if (back && far > 500) { home(h); continue; }
          // Orbit: keep standOff metres away, slowly going round, at a height that suits the target.
          const dx = h.pos.x - at.x, dz = h.pos.z - at.z, d = Math.hypot(dx, dz) || 1, R = back ? 0 : H.standOff + h.i * 25, a = Math.atan2(dz, dx) + 0.35 * (h.i ? -1 : 1), tx = at.x + Math.cos(a) * R, tz = at.z + Math.sin(a) * R, g = Math.max(T.getHeight(h.pos.x, h.pos.z), T.getHeight(h.pos.x + h.vel.x * 2, h.pos.z + h.vel.z * 2));
          const roof = W.castRay(new RAPIER.Ray({ x: h.pos.x + h.vel.x, y: h.pos.y + 40, z: h.pos.z + h.vel.z }, { x: 0, y: -1, z: 0 }), 200, true, undefined, undefined, h.col), top = roof ? Math.max(g, h.pos.y + 40 - roof.timeOfImpact) : g;
          const ty = back ? (d < 8 ? h.pad.y : g + 26) : Math.max(top + 14, g + H.alt + h.i * 9, air ? Math.min(prey.pos.y + 6, g + 190) : 0);
          _v.set(tx - h.pos.x, 0, tz - h.pos.z); const l = _v.length(); _v.multiplyScalar(Math.min(H.v, l * (back ? 0.5 : 0.7)) / (l || 1)); _v.y = clamp((ty - h.pos.y) * 0.8, -9, 13); if (h.rpm < 0.8) _v.set(0, 0, 0);
          _w.copy(_v).sub(h.vel); const al = _w.length(), am = 11 * dt; if (al > am) _w.multiplyScalar(am / al); h.vel.add(_w); h.pos.addScaledVector(h.vel, dt); if (h.pos.y < g) { h.pos.y = g; h.vel.y = Math.max(0, h.vel.y); }
          if (back && d < 1.5 && h.pos.y < h.pad.y + 0.15) { const y = h.yaw; home(h); h.yaw = y; h.rpm = 0.9; continue; }
          const face = back || !prey ? Math.atan2(h.vel.x, h.vel.z) : Math.atan2(prey.pos.x - h.pos.x, prey.pos.z - h.pos.z); let dy = face - h.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); h.yaw += clamp(dy, -1.5 * dt, 1.5 * dt);
          const s = Math.sin(h.yaw), c = Math.cos(h.yaw), vf = h.vel.x * s + h.vel.z * c, vs = h.vel.x * c - h.vel.z * s, k = Math.min(1, dt * 2.5); h.tilt.x += (clamp(vf * 0.008, -0.25, 0.35) - h.tilt.x) * k; h.tilt.y += (clamp(-vs * 0.01, -0.35, 0.35) - h.tilt.y) * k;
          if (prey && !back) { _v.set(0, 0.7, 3.4).applyEuler(_e.set(h.tilt.x, h.yaw, h.tilt.y)).add(h.pos); const dist = _v.distanceTo(prey.pos); if ((h.losT -= dt) <= 0) { h.losT = 0.35; h.los = dist < H.gun.range && los(_v, prey.pos); } shoot(h.gunS, H.gun, _v, prey, dt, h.los && dist < H.gun.range && Math.abs(dy) < 0.5); }
        }
        const near = far < 1500; h.g.visible = near; if (near || h.state === 'fly') { h.g.position.copy(h.pos); h.g.rotation.set(h.tilt.x, h.yaw, h.tilt.y, 'YXZ'); h.rotor.rotation.y += h.rpm * 28 * dt; h.tail.rotation.x += h.rpm * 46 * dt; h.body.setNextKinematicTranslation(h.pos); h.body.setNextKinematicRotation(h.g.quaternion); }
      }
    },
  };
}
