// Car geometry for one vehicle, from the Blender pack (tools/blender/cars.py -> public/assets/cars.*).
// Separate geometries per material so each car is a few draw calls + shared wheels. Every geometry carries
// two detail levels in one buffer (assets.js setLod); vehicleView.js switches them by distance.
import * as THREE from 'three';
import { modelGeometry, modelMeta, flatModel } from '../art/assets.js';
import { MAT } from '../art/materials.js';
import { PALETTE } from '../art/palette.js';
import { ARMY } from '../military/militaryConfig.js';
import { CAR_MAT } from './carMaterials.js';

const EMPTY = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(0), 3)); g.boundingSphere = new THREE.Sphere(); g.boundingBox = new THREE.Box3(); g.userData.empty = true; return g; };

/** @returns { paint, glass, head, tail, reverse } geometries (car-local) + light anchor points */
export function buildCarGeometry(type, cfg, paintColor) {
  if (cfg.parts) { // machines, army, aircraft (vehicleTypes.js): whatever parts they have, nothing for the rest
    const P = cfg.parts, c = { paint: paintColor, pane: PALETTE.cars.glassLight, lamp: PALETTE.cars.head, ...(cfg.army ? ARMY.olive : null), ...cfg.colours }, g = (id) => (id ? modelGeometry(id, c) : EMPTY());
    return { paint: g(P.body), glass: g(P.glass), head: g(P.head), tail: g(P.tail), reverse: g(P.rev), anchors: { headZ: cfg.wheelBase / 2 + cfg.frontOverhang, headY: cfg.belt * 0.8, headX: cfg.W * 0.35, tailZ: -cfg.L / 2 } };
  }
  const g = (part) => modelGeometry(`${type}.${part}`, { paint: paintColor });
  return { paint: g('body'), glass: g('glass'), head: g('head'), tail: g('tail'), reverse: g('rev'), anchors: { ...modelMeta(`${type}.body`) } };
}

const mesh = (geo, x = 0, y = 0, z = 0, mat = MAT.solid) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z); m.receiveShadow = true;
  return m;
};
export const LIVERY = {
  police: { band: '#2d4f7c', band2: '#e9e6dc' }, ambulance: { band: '#2f6fc0', band2: '#e2c25a' }, taxi: { band: '#1d1e21', band2: '#f6eedf' },
};
const roofZ = (cfg) => (cfg.roofSpan[0] + cfg.roofSpan[1]) / 2;
/** Painted stripes that follow the doors. */
export const bandMesh = (type, colours) => mesh(modelGeometry(`${type}.band`, colours));
/** Roof light bar base; lampGeometry() makes the lenses, centred on lampSpot(). */
export const lightBarMesh = (cfg) => { const m = mesh(modelGeometry('kit.lightbar'), 0, cfg.roof - 0.005, roofZ(cfg)); m.castShadow = true; return m; };
export const lampGeometry = () => modelGeometry('kit.lamp');
export const lampSpot = (cfg, side) => [side * 0.31, cfg.roof + 0.035, roofZ(cfg)];
export const taxiSign = (cfg, mat) => mesh(modelGeometry('kit.taxi'), 0, cfg.roof - 0.012, roofZ(cfg), mat);
export const spoilerMesh = (cfg, paint) => { const m = mesh(modelGeometry('kit.spoiler', { paint }), 0, cfg.belt - 0.01, cfg.wheelBase / 2 + cfg.frontOverhang - cfg.L + 0.22); m.castShadow = true; return m; };

/** Non-indexed stripes + light bar for cars that are merged into a map chunk (car-local). */
export function mergedLivery(type, cfg, kind) {
  const at = (g, x, y, z) => g.translate(x, y, z), lamp = (side, color) => at(flatModel('kit.lamp').deleteAttribute('color'), ...lampSpot(cfg, side)).setAttribute('color', solidColour('kit.lamp', color));
  return [flatModel(`${type}.band`, LIVERY[kind]), at(flatModel('kit.lightbar'), 0, cfg.roof - 0.005, roofZ(cfg)), lamp(-1, '#c8322a'), lamp(1, '#2a5ad0')];
}
function solidColour(id, color) {
  const n = flatModel(id).attributes.position.count, c = new THREE.Color(color), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  return new THREE.BufferAttribute(a, 3);
}
export { CAR_MAT };
