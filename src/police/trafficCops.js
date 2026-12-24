// Traffic cops (speed enforcement - not hostile while you're not wanted):
//  (a) radar posts: a parked patrol car (lights off) on the verge with an officer holding a radar gun;
//  (b) two patrol cars cruising the motorway / main roads at the limit (they live in the traffic
//      system, flagged trafficCop, and can't be carjacked).
// They catch you only if: over limit + 10, within 60 m, clear line of sight, and inside the
// officer's forward ~120 deg (patrol cars: front or rear arc). Catch = radar gun up / lights flash
// for 2 s + a $200 fine (speeding.js). Never heat, never a chase. While wanted they don't fine
// (the regular police response handles you).
import * as THREE from 'three';
import { RADAR_SPOTS, resolveSpot } from '../city/cameraPlan.js';
import { buildCarGeometry, bandMesh, lightBarMesh, lampGeometry, lampSpot, LIVERY } from '../vehicles/carModels.js';
import { CAR_MAT } from '../vehicles/carMaterials.js';
import { createWheelInstances, setWheelStyle, wheelStyle } from '../vehicles/wheels.js';
import { registerCar } from '../vehicles/vehicleView.js';
import { CAR_TYPES } from '../vehicles/carTypes.js';
import { createCharacter } from '../player/character.js';
import { roleOutfit } from '../npc/outfits.js';
import { MAT } from '../art/materials.js';
import { paint } from '../utils/geom.js';
import { groups, GROUP } from '../physics/physicsWorld.js';
import { makeRng } from '../utils/rng.js';

export const RADAR = { range: 60, cone: 120, flash: 2 };
const STATIC_ONLY = groups(GROUP.PLAYER, GROUP.STATIC);

export function createTrafficCops({ scene, world, physics, traffic, speeding }) {
  const rng = makeRng(6060);
  const posts = [];
  const cosHalf = Math.cos((RADAR.cone / 2) * Math.PI / 180);
  const cfg = CAR_TYPES.sedan;
  const wheels = createWheelInstances(RADAR_SPOTS.length * 4).mesh; wheels.name = 'radar-wheels'; scene.add(wheels);
  const lampGeo = lampGeometry();
  const RED = new THREE.MeshBasicMaterial({ color: '#ff2a2a' }), BLUE = new THREE.MeshBasicMaterial({ color: '#2a6bff' }), OFF = new THREE.MeshBasicMaterial({ color: '#2a2a2e' });
  for (const spot of RADAR_SPOTS) {
    const s = resolveSpot(world.network.allRoads, spot, 4.5);
    if (!s) continue;
    const y = world.terrain.driveHeight ? world.terrain.driveHeight(s.x, s.z, 50) : world.terrain.getHeight(s.x, s.z);
    // Patrol car parked along the verge (nose with the traffic), officer beside it facing traffic.
    const carG = new THREE.Group();
    const g = buildCarGeometry('sedan', cfg, '#f1f1ec'), part = (geo, mat, shadow = false) => { const m = new THREE.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; carG.add(m); return m; };
    registerCar({ group: carG, paint: part(g.paint, MAT.solid, true), glass: part(g.glass, CAR_MAT.glass), lamps: [part(g.head, CAR_MAT.headOff), part(g.tail, CAR_MAT.tailOff)], rev: part(g.reverse, CAR_MAT.revOff) });
    const lamps = [1, -1].map((side) => { const m = new THREE.Mesh(lampGeo, OFF); m.position.set(...lampSpot(cfg, side)); return m; });
    carG.add(bandMesh('sedan', LIVERY.police), lightBarMesh(cfg), ...lamps);
    const carX = s.x - s.tx * 4 - s.tz * 0.0, carZ = s.z - s.tz * 4;
    carG.position.set(carX, y + 0.05, carZ); carG.rotation.y = Math.atan2(s.tx, s.tz);
    scene.add(carG);
    carG.updateMatrixWorld(true);
    const w0 = posts.length * 4, showWheels = (on) => {
      [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([sx, sz], k) => wheels.setMatrixAt(w0 + k, on ? new THREE.Matrix4().compose(new THREE.Vector3(sx * cfg.track / 2, cfg.wheelR, sz * cfg.wheelBase / 2), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), sx < 0 ? Math.PI : 0), new THREE.Vector3(cfg.wheelW, cfg.wheelR, cfg.wheelR)).premultiply(carG.matrixWorld) : new THREE.Matrix4().makeScale(0, 0, 0)));
      wheels.instanceMatrix.needsUpdate = true;
    };
    setWheelStyle(wheels, w0, wheelStyle('sedan')); showWheels(true);
    const col = physics.world.createCollider(physics.RAPIER.ColliderDesc.cuboid(cfg.W / 2, 0.7, cfg.L / 2).setTranslation(carX, y + 0.85, carZ).setRotation({ x: 0, y: Math.sin(carG.rotation.y / 2), z: 0, w: Math.cos(carG.rotation.y / 2) }));
    physics.tag?.(col, 'traffic cop', spot.id);
    const ch = createCharacter(roleOutfit('cop', rng.fork(posts.length + 3)), { name: `radar-${spot.id}` });
    ch.root.position.set(s.x, y, s.z); ch.root.rotation.y = s.yaw;
    scene.add(ch.root);
    // Radar gun in the right hand.
    const gun = new THREE.Mesh(paint(new THREE.BoxGeometry(0.08, 0.1, 0.22).translate(0, -0.3, 0.08), '#2b2b2e', 0.02), MAT.solid);
    ch.bones.rElbow.add(gun);
    const post = { id: spot.id, x: s.x, y, z: s.z, yaw: s.yaw, ch, lamps, flashT: 0, catches: 0, carG, col, away: false };
    post.catcher = { id: spot.id, kind: 'post', pose: { x: carX, y, z: carZ, yaw: carG.rotation.y },
      hide() { post.away = true; carG.visible = false; showWheels(false); col.setEnabled(false); ch.root.visible = false; },
      restore() { post.away = false; carG.visible = true; showWheels(true); col.setEnabled(true); ch.root.visible = true; } };
    posts.push(post);
    world.places?.push({ kind: 'radar', x: s.x, z: s.z, label: 'Radar cop' });
  }
  // Two cruising patrol cars in the traffic system.
  const cruisers = traffic.cars.filter((c) => c.trafficCop);
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  for (const c of cruisers) c.catcher = { id: c.id, kind: 'cruiser', get pose() { return { x: c.pos.x, y: c.pos.y, z: c.pos.z, yaw: Math.atan2(c.fwd.x, c.fwd.z) }; },
    hide() { c.suspended = true; c.group.visible = false; c.body.setEnabled(false); for (let k = 0; k < 4; k++) c.wheels.setMatrixAt(c.wheelOffset + k, ZERO); c.wheels.instanceMatrix.needsUpdate = true; },
    restore() { c.suspended = false; c.group.visible = true; c.body.setEnabled(true); } };
  const hooks = { spot: null }; // set by main.js: pull-over pursuit (Phase 6.1)

  const los = (a, b) => {
    const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    if (d < 0.5) return true;
    const hit = physics.world.castRay(new physics.RAPIER.Ray(a, { x: (b.x - a.x) / d, y: (b.y - a.y) / d, z: (b.z - a.z) / d }), d, true, undefined, STATIC_ONLY);
    return !hit || hit.timeOfImpact > d - 0.8;
  };
  const st = { catches: 0, last: null };
  /** Can catcher at (x, y, z) facing yaw see the player's car (front arc, or both arcs for cars)? */
  function sees(x, y, z, yaw, p, bothArcs) {
    const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz);
    if (d > RADAR.range) return false;
    const f = (dx * Math.sin(yaw) + dz * Math.cos(yaw)) / (d || 1);
    if (!(f > cosHalf || (bothArcs && f < -cosHalf))) return false;
    return los({ x, y: y + 1.5, z }, { x: p.x, y: p.y + 1, z: p.z });
  }
  function caught(catcher, onCatch) {
    const s = speeding.status();
    if (speeding.blocked(s, catcher.id)) return false;
    const ok = hooks.spot ? hooks.spot(catcher) : speeding.tryFine(catcher.id, 'traffic cop');
    if (ok) { st.catches++; st.last = catcher.id; onCatch(); }
    return ok;
  }

  return {
    posts, cruisers, st, sees, hooks,
    update(dt) {
      const s = speeding.status();
      for (const p of posts) {
        p.flashT = Math.max(0, p.flashT - dt);
        // Radar gun up while catching, otherwise relaxed.
        p.ch.animate({ dt, speed: 0, grounded: true, crouch: false, action: p.flashT > 0 ? 'point' : 'look', steer: 0 });
        const on = p.flashT > 0 && Math.floor(p.flashT * 6) % 2 === 0;
        p.lamps[0].material = p.flashT > 0 ? (on ? RED : OFF) : OFF; p.lamps[1].material = p.flashT > 0 ? (on ? OFF : BLUE) : OFF;
        if (!p.away && s && s.over && sees(p.x, p.y, p.z, p.yaw, s.car.position, false)) caught(p.catcher, () => { p.flashT = RADAR.flash; p.catches++; });
      }
      for (const c of cruisers) {
        if (!traffic.cars.includes(c) || c.suspended) continue;
        c.copFlashT = Math.max(0, (c.copFlashT || 0) - dt);
        if (c.emergency) { c.emergency.on = c.copFlashT > 0; c.emergency.update(dt); }
        if (s && s.over && sees(c.pos.x, c.pos.y, c.pos.z, Math.atan2(c.fwd.x, c.fwd.z), s.car.position, true)) caught(c.catcher, () => { c.copFlashT = RADAR.flash; });
      }
    },
  };
}
