// Owns every car: spawning, per-step physics (only the driven car gets input; the rest
// sit parked on the handbrake), per-frame visual sync and road/grass grip lookup.
import { Car } from './car.js';
import { buildSpawns } from './spawns.js';
import { createWheelInstances } from './wheels.js';
import { WEATHER } from '../world/weatherConfig.js';
import { createGroundKind } from '../world/groundKind.js';

export function createVehicles({ physics, scene, world }) {
  const spawns = buildSpawns(world);
  const regular = spawns.filter((s) => !s.hero).length;
  const SPARE = 140; // room for carjacked / stolen-prop cars (traffic or merged parked props -> drivable)
  const wheels = createWheelInstances((regular + SPARE) * 4);
  scene.add(wheels.mesh, wheels.hero);

  // Grip: asphalt (roads, turning circles) = 1, everything else (grass) = 0.78.
  const kindAt = createGroundKind(world), surfaceAt = (x, z) => { const k = kindAt(x, z); return (k === 'road' || k === 'gravel' ? 1 : 0.78) * (1 - (1 - WEATHER.grip) * (api?.wet || 0)); };
  let api = null;

  let next = 0;
  const cars = spawns.map((s) => new Car(physics, scene, s,
    s.hero ? { mesh: wheels.hero, offset: 0 } : { mesh: wheels.mesh, offset: (next++) * 4 },
    { surfaceAt }));
  wheels.mesh.count = next * 4; // unused spare slots stay hidden
  const added = [];

  let active = null; // the car being driven
  let input = null;
  const SLEEP_D = 120; // parked cars further than this from the focus stop simulating
  const focus = { x: 0, z: 0 };
  const asleep = (car) => car !== active && Math.hypot(car.position.x - focus.x, car.position.z - focus.z) > SLEEP_D && Math.abs(car.body.state.speed) < 0.3 && (car.cfg.boat || car.body.stillT > 0.4); // settled on its springs, or it would sleep in mid-air

  return (api = {
    wet: 0, // how wet the ground is (weather.js): less grip
    cars, surfaceAt, kindAt,
    get active() { return active; },
    setActive(car) { active = car; Car.ridden = car; if (!car) input = null; },
    setInput(i) { input = i; },
    /** Fixed-step physics for every car (call after the controls set this step's input). */
    fixedUpdate(dt) {
      for (const car of cars) {
        if (car.impounded) continue;
        const z = asleep(car);
        if (z) { if (!car.sleeping) { car.sleeping = true; car.body.body.sleep(); } continue; }
        car.sleeping = false;
        car.capturePrev(); // pose before this fixed step (render interpolation)
        car.body.update(dt, car === active ? input : null);
        if ((car.checkN = (car.checkN || 0) + 1) % 15 === 0) this.rescue(car);
      }
    },
    rescued: 0,
    /** Squeezed through the ground by a wall or a blast: back up, on the nearest bit of road. */
    rescue(car) {
      const p = car.body.position, floor = world.farLand?.groundAt?.(p.x, p.z) ?? world.terrain.bedHeight?.(p.x, p.z) ?? world.terrain.getHeight(p.x, p.z); if (!(p.y < floor - 2.5)) return false;
      let b = null, bd = 1e9; for (const l of world.traffic?.graph.lanes || []) for (let i = 0; i + 1 < l.pts.length; i += 3) { const d = (l.pts[i].x - p.x) ** 2 + (l.pts[i].z - p.z) ** 2; if (d < bd) { bd = d; b = [l.pts[i], l.pts[i + 1]]; } }
      const [q, r] = b && bd < 400 ** 2 ? b : [{ x: p.x, z: p.z }, { x: p.x, z: p.z + 1 }]; car.body.teleport(q.x, world.terrain.getHeight(q.x, q.z) + 0.7, q.z, Math.atan2(r.x - q.x, r.z - q.z)); this.rescued++; return true;
    },
    /** After the solver: no contact may shoot a car away. */
    solved() { for (const car of cars) if (!car.impounded && !car.sleeping) car.body.tameContact?.(); },
    /** alpha = fraction into the next physics step (render interpolation between the last two poses). */
    sync(alpha = 1) { for (const car of cars) if (!car.impounded && !car.sleeping) car.sync(alpha); },
    setFocus(p) { focus.x = p.x; focus.z = p.z; },
    get sleepingCount() { return cars.filter((c) => c.sleeping).length; },
    /** Add a drivable car (e.g. a carjacked traffic car). Returns it, or null if no slots left. */
    spawn(spec) {
      if (next >= regular + SPARE) return null;
      const car = new Car(physics, scene, { ...spec, y: spec.y ?? world.terrain.getHeight(spec.x, spec.z) }, { mesh: wheels.mesh, offset: (next++) * 4 }, { surfaceAt });
      wheels.mesh.count = next * 4;
      cars.push(car);
      added.forEach((f) => f(car));
      return car;
    },
    onAdded(f) { added.push(f); },
    /** Impound (busted): the car disappears from the world. */
    impound(car) {
      car.impounded = true; car.group.visible = false; car.hideWheels();
      car.body.colliders.forEach((k) => k.setEnabled(false));
      car.body.teleport(car.position.x, -300, car.position.z, 0);
      car.body.body.setEnabled(false);
      if (active === car) { active = null; input = null; }
    },
    nearest(p, maxD) {
      let best = null, bd = maxD;
      for (const c of cars) {
        const q = c.position;
        const d = Math.hypot(q.x - p.x, q.z - p.z);
        if (d < bd) { bd = d; best = c; }
      }
      return best;
    },
  });
}
