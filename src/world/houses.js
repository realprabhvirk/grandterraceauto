// Regular houses: 4 variants modelled in Blender (tools/blender/build.py house.0-3), drawn by scatter.js
// with one tint for the walls and one for the roof, both from the palette.
import * as THREE from 'three';
import { PALETTE } from '../art/palette.js';
import { MAT } from '../art/materials.js';
import { ModelSet } from './scatter.js';

const H = PALETTE.house;
/** Joinery colours: dark or light frames by variant. The model's `wall` and `roof` slots stay white for the tints. */
const houseColours = (vi) => ({ frame: vi % 2 ? H.frame : H.frameLight, door: H.door, garage: H.garage, base: H.base, sill: '#e6e2da', soffit: H.frameLight, step: '#b9ae99', brick: PALETTE.town.brick, home: H.glass });

// Footprint data used by the layout (w along the street, d toward the back).
export const VARIANTS = [
  { name: 'flat-single', w: 12, d: 9, frontYard: 6.5, garageX: 3.3, driveW: 5.0, wallH: 3.2 },
  { name: 'flat-double', w: 11, d: 9, frontYard: 6.0, garageX: 3.4, driveW: 3.6, wallH: 3.0 },
  { name: 'gable-single', w: 13, d: 9.5, frontYard: 6.5, garageX: 3.9, driveW: 5.0, wallH: 2.85 },
  { name: 'hip-wide', w: 14, d: 10, frontYard: 6.0, garageX: -4.2, driveW: 5.0, wallH: 2.8 },
];

/**
 * @param lots   regular lots from layout (x, z, rot, h, variant, wallColor, roofColor)
 * @returns { group, colliders }
 */
export function buildHouses(lots) {
  const group = new THREE.Group();
  group.name = 'houses';
  const colliders = [];
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  const Y = new THREE.Vector3(0, 1, 0);

  VARIANTS.forEach((v, vi) => {
    const mine = lots.filter((l) => l.variant === vi);
    if (!mine.length) return;
    const set = new ModelSet(`house.${vi}`, houseColours(vi), { material: MAT.instancedHouse, group });
    const tall = v.name === 'flat-double' ? v.wallH + 2.8 : v.wallH + 1.5;
    for (const lot of mine) {
      m.compose(p.set(lot.x, lot.h, lot.z), q.setFromAxisAngle(Y, lot.rot), s);
      set.add(m, PALETTE.walls[lot.wallColor % PALETTE.walls.length], PALETTE.roofs[lot.roofColor % PALETTE.roofs.length]);
      colliders.push({ x: lot.x, y: lot.h + tall / 2, z: lot.z, hx: v.w / 2, hy: tall / 2, hz: v.d / 2, rot: lot.rot });
    }
  });
  return { group, colliders };
}
