// Guns modelled in Blender (tools/blender/guns.py) at real-world scale; invented designs, no real makes.
// Local space: origin = the right hand's grip point, +Z = forward (muzzle), +Y = up. Each model has a body
// mesh plus moving parts (slide / magazine / pump) as separate meshes, and a spec: grip, fore (left hand,
// long guns), muzzle, sightY (sight line height), mag (where the left hand goes when reloading) and
// viewmodel hip / ADS positions.
import * as THREE from 'three';
import { MAT } from '../art/materials.js';
import { modelGeometry, hasModel } from '../art/assets.js';

const SPEC = {
  pistol: { grip: [0, 0, 0], fore: null, muzzle: [0, 0.077, 0.152], sightY: 0.1, mag: [0, -0.05, -0.02], hip: [0.13, -0.17, -0.34], ads: [0, -0.1, -0.3], len: 0.19 },
  smg: { grip: [0, 0, 0], fore: [0, 0.005, 0.17], muzzle: [0, 0.075, 0.272], sightY: 0.114, mag: [0, -0.1, 0.1], hip: [0.14, -0.17, -0.27], ads: [0, -0.114, -0.2], len: 0.45 },
  shotgun: { grip: [0, 0, 0], fore: [0, 0.04, 0.32], muzzle: [0, 0.082, 0.62], sightY: 0.097, mag: [0, 0.03, 0.12], hip: [0.15, -0.18, -0.24], ads: [0, -0.097, -0.18], len: 0.955 },
  rifle: { grip: [0, 0, 0], fore: [0, 0.04, 0.29], muzzle: [0, 0.075, 0.625], sightY: 0.13, mag: [0, -0.1, 0.14], hip: [0.14, -0.18, -0.24], ads: [0, -0.13, -0.17], len: 0.925 },
  sniper: { grip: [0, 0, 0], fore: [0, 0.035, 0.34], muzzle: [0, 0.079, 0.87], sightY: 0.142, mag: [0, -0.02, 0.11], hip: [0.15, -0.2, -0.24], ads: [0, -0.142, -0.2], len: 1.24 },
  launcher: { grip: [0, 0, 0], fore: [0, 0, 0.235], muzzle: [0, 0.115, 0.52], sightY: 0.192, mag: [0, 0.12, 0.42], hip: [0.2, -0.24, -0.26], ads: [0.05, -0.2, -0.24], len: 1.26 },
};

const cache = new Map();
function geometries(id) {
  if (!cache.has(id)) {
    const out = { spec: SPEC[id], parts: {} };
    for (const k of ['body', 'slide', 'mag', 'pump']) if (hasModel(`gun.${id}.${k}`)) out.parts[k] = modelGeometry(`gun.${id}.${k}`);
    cache.set(id, out);
  }
  return cache.get(id);
}

/** A new gun instance (shares geometry). Returns { group, parts: {body, slide?, mag?, pump?}, spec }. */
export function createGun(id, { shadow = true } = {}) {
  const g = geometries(id);
  const group = new THREE.Group();
  group.name = `gun-${id}`;
  const parts = {};
  for (const [k, geo] of Object.entries(g.parts)) {
    const m = new THREE.Mesh(geo, MAT.solid);
    m.castShadow = shadow;
    group.add(m);
    parts[k] = m;
  }
  return { id, group, parts, spec: g.spec };
}

/** Pump / slide / magazine animation: kick 0..1 (slide back), pump 0..1, magOut 0..1. */
export function animateGun(gun, { kick = 0, pump = null, magOut = 0 } = {}) {
  if (gun.parts.slide) gun.parts.slide.position.z = -kick * 0.03;
  if (gun.parts.pump) gun.parts.pump.position.z = pump == null ? 0 : -Math.sin(pump * Math.PI) * 0.08;
  if (gun.parts.mag && gun.id === 'launcher') { gun.parts.mag.visible = !gun.empty || magOut > 0.7; gun.parts.mag.position.z = magOut * 0.3; } // the rocket goes in at the front
  else if (gun.parts.mag) { gun.parts.mag.position.y = -magOut * 0.18; gun.parts.mag.visible = magOut < 0.95; }
}
