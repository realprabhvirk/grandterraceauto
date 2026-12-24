// The vehicles from the loading pictures, parked where you would look for them: the black Kurrawa RS at the kerb outside 62 with a quad on
// the lawn, and more of them in Hoodlands.
import { VEHICLE_TYPES } from './vehicleTypes.js';
import { ROAD } from '../world/roadNetwork.js';
import { HERO_LOT } from '../world/heroHouse62.js';
import { lotToWorld } from '../world/layout.js';
import { HOOD } from '../districts/hoodlands.js';

/** Bikes parked round town: x, z, yaw, colour. */
const MOTOS = [[446.5, -92.4, 0.5, '#17191d'], [604, -99.6, 0.4, '#2456c8'], [738, 51.8, 2.8, '#f0b51e'], [838, -92.4, 0.4, '#c8281f'], [545, -285.4, 1.2, '#1f9a5a'], [352, 113.5, -0.8, '#f3efe6'], [705, 63.6, 1.9, '#d86a1f']];
export function spawnHarmzRides({ vehicles, world }) {
  const hero = world.layout.hero, s = hero.sample, out = {}, add = (type, x, z, yaw, paint, his) => { const c = vehicles.spawn({ type, cfg: VEHICLE_TYPES[type], paint, x, z, yaw }); if (c && his) c.unlocked = true; return c; };
  // On the side of the road the house is on, facing the way that side drives.
  const side = Math.sign((hero.x - s.x) * s.nx + (hero.z - s.z) * s.nz) || 1, lat = side * (ROAD.halfW - 1.1), dir = side > 0 ? -1 : 1, back = 7.5;
  out.saloon = add('saloon', s.x + s.nx * lat - s.tx * dir * back, s.z + s.nz * lat - s.tz * dir * back, Math.atan2(s.tx * dir, s.tz * dir), '#121418', true);
  const q = lotToWorld(hero, HERO_LOT.garageX - Math.sign(HERO_LOT.garageX || 1) * 6.2, HERO_LOT.garageFrontZ + 7); out.quad = add('quad', q.x, q.z, Math.atan2(hero.fx, hero.fz) + 0.5, '#15171b', true);
  const h = lotToWorld(hero, HERO_LOT.garageX - Math.sign(HERO_LOT.garageX || 1) * 10, HERO_LOT.garageFrontZ + 6.4); out.moto = add('moto', h.x, h.z, Math.atan2(hero.fx, hero.fz) + 0.35, '#c8281f', true);
  for (const [x, z, yaw, paint] of MOTOS) add('moto', x, z, yaw, paint, false);
  out.hood = HOOD.rides.map(([type, x, z, yaw, paint]) => add(type, x, z, yaw, paint, type === 'quad')); return out;
}
