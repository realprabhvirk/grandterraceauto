// Per-car damage (player, parked, traffic, police): health 0-100 with visuals.
//   every crash pushes the panels in where it happened (vehicles/dents.js)   < 50  grey smoke   < 45  windows gone
//   < 25  black smoke                                  < 20  flames (emissive cones, no light)
//   0     engine dead, dark wreck; non-hero wrecks despawn after 3 min.
// Works on any car object with { cfg, model, paintMesh, health? } (+ body for Rapier cars).
import { newTyres } from '../vehicles/tyres.js';
import * as THREE from 'three';
import { breakWindows, undent } from '../vehicles/dents.js';


function ensure(car) {
  if (car.dmg) return car.dmg;
  const c = car.cfg, zf = c.wheelBase / 2 + c.frontOverhang;
  const col = car.paintMesh.geometry.attributes.color;
  const d = car.dmg = { orig: col.array.slice(), shade: 1, smokeT: 0, wreckT: 0, burnT: 0, parts: new THREE.Group(), zf };
  const flames = new THREE.Group();
  flames.visible = false;
  d.parts.add(flames);
  Object.assign(d, { flames });
  car.model.add(d.parts);
  return d;
}

/** Damage a car. Returns the health left. */
export function damageCar(car, amount) {
  if (amount <= 0 || car.health <= 0) return car.health ?? 100;
  car.health = Math.max(0, (car.health ?? 100) - amount * (car.cfg.armour ?? 1));
  ensure(car);
  if (car.health <= 0) {
    car.dead = true;
    if (car.body) car.body.dead = true;
  }
  return car.health;
}

/** Repair (respawned hero car). */
export function repairCar(car) {
  undent(car); newTyres(car); car.health = 100; car.dead = car.blown = false;
  if (car.body) car.body.dead = false;
  if (!car.dmg) return;
  car.paintMesh.geometry.attributes.color.array.set(car.dmg.orig);
  car.paintMesh.geometry.attributes.color.needsUpdate = true;
  car.dmg.shade = 1;
  car.dmg.flames.visible = false;
  car.dmg.wreckT = 0; car.dmg.burnT = 0;
}

/** Destroyed cars burn for this long (flames + black smoke), then smoulder. */
export const BURN_TIME = 5;

/** Per-frame visuals (smoke/flames/darkening) + wreck timer. */
export function updateCarDamage(car, dt, particles) {
  const h = car.health ?? 100;
  if (h >= 100 || !car.dmg) return;
  const d = car.dmg;
  // Darken panels (only when the band changes - avoids re-uploading every frame).
  const shade = h <= 0 ? 0.32 : Math.round((0.55 + 0.45 * (h / 100)) * 10) / 10;
  if (shade !== d.shade) {
    const col = car.paintMesh.geometry.attributes.color;
    for (let i = 0; i < col.array.length; i++) col.array[i] = d.orig[i] * shade;
    col.needsUpdate = true;
    d.shade = shade;
  }
  if (breakWindows(car) && particles?.glass) particles.glass(new THREE.Vector3(0, car.cfg.belt + 0.25, 0).applyMatrix4(car.model.matrixWorld));
  if (h <= 0) d.burnT += dt;
  const burning = h <= 0 && d.burnT < BURN_TIME;
  d.flames.visible = (h > 0 && h < 20) || burning;
  if (d.flames.visible && particles?.flame && (d.fireT = (d.fireT || 0) - dt) <= 0) { // real fire: licking out of the bonnet, then through the whole cabin
    d.fireT = burning ? 0.035 : 0.07; car.model.updateMatrixWorld(true); const c = car.cfg, in_ = burning && Math.random() < 0.55; particles.flame(new THREE.Vector3((Math.random() - 0.5) * c.W * 0.6, c.belt + (in_ ? 0.15 : 0.02), in_ ? (Math.random() - 0.6) * c.L * 0.35 : d.zf - 0.35 - Math.random() * 0.6).applyMatrix4(car.model.matrixWorld), burning ? 1.15 : 0.7);
  }
  if (h < 50 && (h > 0 || d.burnT < BURN_TIME + 6)) {
    d.smokeT -= dt;
    if (d.smokeT <= 0 && particles) {
      d.smokeT = burning ? 0.06 : h < 25 ? 0.09 : 0.18;
      car.model.updateMatrixWorld(true);
      particles.smoke(new THREE.Vector3(0, car.cfg.belt + 0.1, d.zf - 0.6).applyMatrix4(car.model.matrixWorld), h < 25);
    }
  }
  if (h <= 0) d.wreckT += dt;
}
