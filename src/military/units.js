// The army's vehicles: tanks, gun carriers, missile carriers, jeeps and trucks. Each one is a kinematic box for the physics
// plus a few instanced parts (hull, turret, gun, wheels), so thirty of them cost about as much to draw as three.
import * as THREE from 'three';
import { G_CAR } from '../physics/physicsWorld.js';
import { ModelSet } from '../world/scatter.js';
import { MAT } from '../art/materials.js';

import { ARMY as C } from './militaryConfig.js';

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), BURNT = new THREE.Color('#2d2926'), WHITE = new THREE.Color('#ffffff');
const TURN = new THREE.Quaternion().setFromAxisAngle(Y, Math.PI), _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(1, 1, 1), _t = new THREE.Vector3(), _n = new THREE.Vector3();
// Hull box (half sizes, centre height), wheels [x, y, z] on the left side, wheel scale, turret and gun models.
const APC = { box: [1.4, 0.95, 3.5, 1.1], wheels: [2.45, 1.15, -0.95, -2.25].map((z) => [1.18, 0.56, z]), wr: 1 };
const LOOK = {
  aa: { hull: 'army.apc', ...APC, turret: 'army.aa', gun: 'army.aaguns', col: C.olive },
  sam: { hull: 'army.apc', ...APC, turret: 'army.sam', gun: 'army.samtubes', col: C.desert },
  tank: { hull: 'army.tank', box: [1.75, 0.85, 3.4, 0.95], wheels: [], wr: 1, turret: 'army.turret', gun: 'army.gun', col: C.olive },
  jeep: { hull: 'army.jeep', box: [0.95, 0.75, 2.1, 0.95], wheels: [[0.82, 0.42, 1.45], [0.82, 0.42, -1.4]], wr: 0.42 / 0.56, col: C.olive },
  truck: { hull: 'army.truck', box: [1.25, 1.3, 3.7, 1.5], wheels: [[1.02, 0.52, 2.7], [1.02, 0.52, -1.55], [1.02, 0.52, -2.75]], wr: 0.52 / 0.56, col: C.olive },
};

export function createUnits({ physics, world, booms, puffs, onHurt }) {
  const { RAPIER } = physics, W = physics.world, list = [], sets = new Map(), free = new Map(); let serial = 0;
  const slot = (id, col, m, shadow = true) => { const k = id + col.base; let s = sets.get(k); if (!s) { s = new ModelSet(id, col, { material: MAT.instancedColor, shadow, kind: 'army' }); s.key = k; sets.set(k, s); free.set(k, []); } const f = free.get(k); const i = f.length ? f.pop() : s.add(m); s.setMatrixAt(i, m); s.setColorAt(i, WHITE); s.instanceMatrix.needsUpdate = true; return { s, i }; };
  const put = (r, m) => { r.s.matrices[r.i].copy(m); r.s.bounds = null; r.s.instanceMatrix.needsUpdate = true; };
  const drop = (r) => { const m = r.s.matrices[r.i]; m.elements[0] = m.elements[1] = m.elements[2] = 0; m.elements[4] = m.elements[5] = m.elements[6] = 0; m.elements[8] = m.elements[9] = m.elements[10] = 0; r.s.instanceMatrix.needsUpdate = true; free.get(r.s.key).push(r.i); };

  function spawn(kind, { x, z, yaw = 0, home = false }) {
    const L = LOOK[kind], K = C.kinds[kind] || null, y = world.terrain.getHeight(x, z), I = _m.identity(), u = {
      id: `army-${serial++}`, kind, K, L, home, pos: new THREE.Vector3(x, y, z), quat: new THREE.Quaternion(), yaw, v: 0, spin: 0, ty: 0, tp: K?.pitch ? Math.max(0.04, K.pitch[0]) : 0, wantT: 0, wantP: null,
      hp: K?.hp || 90, dead: false, deadT: 0, lane: null, s: 0, drive: false, gunS: { t: 1 + Math.random(), left: 0, k: 0 }, samT: 0, shellT: 2 + Math.random() * 3, los: false, losT: Math.random() * 0.4, moved: true, smokeT: 0,
    };
    u.hull = slot(L.hull, L.col, I); if (L.turret) u.turret = slot(L.turret, L.col, I); if (L.gun) u.gun = slot(L.gun, L.col, I); u.wheels = L.wheels.flatMap((w) => [1, -1].map((side) => ({ w, side, r: slot('army.wheel', C.olive, I) })));
    u.body = W.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, z)); const [hx, hy, hz, cy] = L.box;
    u.col = W.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(0, cy, 0).setCollisionGroups(G_CAR), u.body); physics.tag?.(u.col, 'army', u.id);
    const mid = new THREE.Vector3(); u.target = { enemy: true, r: hz * 0.55, vel: new THREE.Vector3(), kind: 'ground', unit: u, pos: () => mid.set(u.pos.x, u.pos.y + cy, u.pos.z), dead: () => u.dead, hit: (n, from, by) => { if (by !== 'army') hurt(u, n, by); } };
    u.unhook = booms.add(u.target); list.push(u); pose(u); return u;
  }
  function remove(u) { const k = list.indexOf(u); if (k < 0) return; list.splice(k, 1); u.unhook(); W.removeRigidBody(u.body); drop(u.hull); if (u.turret) drop(u.turret); if (u.gun) drop(u.gun); for (const w of u.wheels) drop(w.r); }
  function hurt(u, n, by = 'player') {
    if (u.dead) return false; u.hp -= n; if (by === 'player') onHurt?.(u); if (u.hp > 0) return false;
    u.dead = true; u.deadT = 0; u.v = 0; for (const r of [u.hull, u.turret, u.gun, ...u.wheels.map((w) => w.r)]) if (r) { r.s.setColorAt(r.i, BURNT); r.s.instanceMatrix.needsUpdate = true; }
    _p.copy(u.pos); _p.y += 1.2; booms.blast(_p.clone(), 7, 60, by === 'player' ? 'player' : 'army', u.target); u.tp = -0.05; u.moved = true; return true;
  }
  function pose(u) {
    const T = world.terrain, L = u.L, h = L.box[2] * 0.75, w = L.box[0], s = Math.sin(u.yaw), c = Math.cos(u.yaw), p = u.pos;
    const f = T.getHeight(p.x + s * h, p.z + c * h), b = T.getHeight(p.x - s * h, p.z - c * h), l = T.getHeight(p.x + c * w, p.z - s * w), r = T.getHeight(p.x - c * w, p.z + s * w);
    p.y = (f + b + l + r) / 4; _n.set(0, 1, 0); _t.set(s * 2 * h, f - b, c * 2 * h).normalize(); _p.set(c * 2 * w, l - r, -s * 2 * w).normalize(); _n.crossVectors(_t, _p).normalize(); _m.makeBasis(_p, _n, _p.clone().cross(_n)); u.quat.setFromRotationMatrix(_m);
    u.body.setNextKinematicTranslation(p); u.body.setNextKinematicRotation(u.quat);
  }
  /** World matrices of every part. u.mT / u.mG are kept for muzzles. */
  function draw(u) {
    const K = u.K, H = (u.mH ??= new THREE.Matrix4()); _s.setScalar(1); H.compose(u.pos, u.quat, _s); put(u.hull, H);
    if (K) { u.mT ??= new THREE.Matrix4(); u.mG ??= new THREE.Matrix4(); u.mT.compose(_p.set(...K.ring), _q.setFromAxisAngle(Y, u.ty), _s).premultiply(H); u.mG.compose(_p.set(...K.pivot), _q.setFromAxisAngle(X, -u.tp), _s).premultiply(u.mT); if (u.turret) put(u.turret, u.mT); if (u.gun) put(u.gun, u.mG); }
    for (const { w, side, r } of u.wheels) { _q.setFromAxisAngle(X, u.spin / (0.56 * u.L.wr)); if (side < 0) _q.multiply(TURN); put(r, _m.compose(_p.set(side * w[0], w[1], w[2]), _q, _s.setScalar(u.L.wr)).premultiply(H)); }
  }
  return {
    list, spawn, remove, hurt,
    byCollider: (h) => list.find((u) => u.col.handle === h) || null,
    muzzle(u, k, o = new THREE.Vector3()) { const m = u.K.muzzles[k % u.K.muzzles.length]; return o.set(...m).applyMatrix4(u.mG); },
    barrel: (u, o = new THREE.Vector3()) => o.set(0, 0, 1).transformDirection(u.mG),
    /** Turn the turret so the gun points along `dir` (world). Returns how far off it still is (rad). */
    aim(u, dir, dt) {
      _q.copy(u.quat).invert(); _t.copy(dir).applyQuaternion(_q); const y = Math.atan2(_t.x, _t.z), p = Math.max(u.K.pitch[0], Math.min(u.K.pitch[1], Math.asin(Math.max(-1, Math.min(1, _t.y))))); let d = y - u.ty; d = Math.atan2(Math.sin(d), Math.cos(d)); const r = (u.kind === 'tank' ? 0.8 : 1.9) * dt;
      u.ty += Math.max(-r, Math.min(r, d)); const e = p - u.tp; u.tp += Math.max(-r, Math.min(r, e)); u.moved = true; return Math.hypot(d, Math.asin(Math.max(-1, Math.min(1, _t.y))) - u.tp);
    },
    move(u, x, z, yaw, dist) { u.pos.x = x; u.pos.z = z; u.yaw = yaw; u.spin += dist; pose(u); u.moved = true; },
    update(dt, ear) {
      for (const u of list) {
        if (u.moved) { if (u.pos.distanceTo(ear) < 1500) { draw(u); u.moved = false; } }
        if (u.dead) { u.deadT += dt; u.smokeT -= dt; if (u.smokeT <= 0 && u.deadT < 40 && u.pos.distanceTo(ear) < 900) { u.smokeT = 0.09; _p.set(u.pos.x + (Math.random() - 0.5) * 1.5, u.pos.y + 1.8, u.pos.z + (Math.random() - 0.5) * 2); puffs.smoke(_p, true, 1.6); if (u.deadT < 16) puffs.flame(_p, 1.3); } }
      }
    },

  };
}
