// Car theft + crime reporting. The hero car is owned; any other car is stolen.
//  - Parked car: hold F 1.2 s; it's a crime only if WITNESSED (a non-police pedestrian within
//    30 m with line of sight, or a police car within 60 m).
//  - Traffic car: carjack (always witnessed) - the driver is pulled out and stumbles away,
//    the traffic car is swapped for a drivable copy you get straight into.
// Also turns combat events (people hit, props broken, police damaged, footpath scares) into heat.
import * as THREE from 'three';
import { createCharacter } from '../player/character.js';
import { driverOutfit } from '../vehicles/drivers.js';
import { bandMesh, taxiSign, LIVERY } from '../vehicles/carModels.js';
import { typeOf } from '../vehicles/vehicleTypes.js';
import { roleOutfit } from '../npc/outfits.js';
import { makeRng } from '../utils/rng.js';
import { MAT } from '../art/materials.js';
import { carLocalToWorld } from '../vehicles/exitSpot.js';
import { groups, GROUP } from '../physics/physicsWorld.js';

const STATIC_ONLY = groups(GROUP.PLAYER, GROUP.STATIC);

export function createTheft({ scene, controls, vehicles, traffic, peds, police, wanted, physics, combat, world, crimes }) {
  const ejected = [];
  const los = (a, b) => {
    const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    if (d < 0.5) return true;
    const hit = physics.world.castRay(new physics.RAPIER.Ray(a, { x: (b.x - a.x) / d, y: (b.y - a.y) / d, z: (b.z - a.z) / d }), d, true, undefined, STATIC_ONLY);
    return !hit || hit.timeOfImpact > d - 0.6;
  };
  // Phase 5.1: all witness logic lives in crimeWitness.js.
  const witnessed = (pos) => crimes.isWitnessed(pos);
  function witnessedOld(pos) {
    const at = { x: pos.x, y: pos.y + 1, z: pos.z };
    if (police.cars.some((c) => Math.hypot(c.pos.x - pos.x, c.pos.z - pos.z) < 60)) return true;
    return peds.peds.some((p) => p.ch.root.visible && p.state !== 'down' && Math.hypot(p.pos.x - pos.x, p.pos.z - pos.z) < 30 && los({ x: p.pos.x, y: p.pos.y + 1.6, z: p.pos.z }, at));
  }

  // Witnessed theft: police vehicle +60, ambulance +30, anything else +25.
  controls.hooks.onTheft = (car) => crimes.report(car.emergency?.kind === 'police' ? 'theftPolice' : car.emergency?.kind === 'ambulance' ? 'theftAmbulance' : 'theft', car.position);
  controls.hooks.onCarjack = (t) => {
    const p = t.pos, yaw = Math.atan2(t.fwd.x, t.fwd.z);
    traffic.removeCar(t);
    takeOver({ type: t.type, cfg: typeOf(t.type) || t.cfg, paint: t.paint || '#8a8f96', x: p.x, y: p.y, z: p.z, yaw, driver: t.noDriver ? null : { outfit: driverOutfit(t) }, livery: t.service || null });
  };
  const rng = makeRng(4711);
  /** Swap something the world was driving for a drivable copy and get in. driver: { outfit | role } is pulled out first. */
  function takeOver({ type, cfg, paint, x, y, z, yaw, driver = null, crime = 'carjack', livery = null, known = null }) {
    const car = vehicles.spawn({ type, cfg, paint, x, z, yaw });
    if (!car) return null;
    car.unlocked = car.stolen = true;
    if (livery === 'bus') car.model.add(bandMesh('bus', { band: '#f4f1e8', band2: '#f2c41a' })); else if (livery === 'van') car.model.add(bandMesh('van', { band: '#2f6b5a', band2: '#f2c41a' })); else if (livery === 'sedan') { car.taxi = true; car.model.add(taxiSign(cfg, MAT.solid), bandMesh('sedan', LIVERY.taxi)); }
    let victim = null;
    if (driver) {
      // The driver is pulled out and stumbles away.
      const door = carLocalToWorld(car, -(cfg.W / 2 + 0.5), 0, cfg.seat[2]), ch = createCharacter(driver.outfit || roleOutfit(driver.role, rng), { name: 'ejected' });
      ch.root.position.set(door.x, y ?? door.y, door.z);
      ch.root.rotation.y = yaw + Math.PI / 2;
      scene.add(ch.root);
      ejected.push({ ch, t: 0, dir: new THREE.Vector3(-Math.cos(yaw), 0, Math.sin(yaw)) });
      victim = { ref: ch, alive: () => true };
    }
    crimes.report(crime, { x, y: y ?? car.position.y, z }, { ...(victim && { victim }), ...known }); // the driver always saw it
    controls.enterCar(car);
    return car;
  }
  for (const t of traffic.cars) controls.registerTraffic(t, traffic.cars);

  combat.on('pedHit', (e) => { if (e.car?.player) crimes.report('runOver', e.ped?.pos || e.car, { exclude: e.ped }); });
  // Phase 6: breaking street furniture (poles, signs, bins...) is never a crime.
  combat.on('policeDamaged', (e) => { const c = e?.car; crimes.report('policeDamage', c ? c.pos : controls.focus(), c ? { victim: { ref: c, alive: () => !c.dead } } : {}); });
  // Only when the player's car is OFF the road (on a footpath / verge / lawn).
  peds.onScare?.((e) => { if (e.car?.player && !world.network.index.nearest(e.car.x, e.car.z, 4.6)) crimes.report('footpathScare', { x: e.car.x, y: controls.focus().y, z: e.car.z }); });

  return {
    witnessed, takeOver,
    update(dt, terrain) {
      for (const e of [...ejected]) {
        e.t += dt;
        const r = e.ch.root;
        r.position.addScaledVector(e.dir, dt * (e.t < 1 ? 1.2 : 2.6));
        r.position.y = terrain.getHeight(r.position.x, r.position.z);
        r.rotation.y = Math.atan2(e.dir.x, e.dir.z);
        e.ch.animate({ dt, speed: e.t < 1 ? 1.5 : 4, grounded: true, crouch: false, action: null, steer: 0 });
        if (e.t > 7) { scene.remove(r); ejected.splice(ejected.indexOf(e), 1); }
      }
    },
  };
}
