// Every wheel of every car. createWheelInstances() returns plain matrix stores (InstancedMesh objects that
// never draw themselves), so cars, traffic, police and farm machines just write poses into their own slots;
// vehicleView.js gathers the nearby ones into a handful of shared draw calls, by style and detail level.
// Unit wheel: radius 1, width 1, axle along X, rim face on +X. Instances are scaled to
// (width, radius, radius); wheels on the car's right side are turned 180 deg so the rim
// faces outward.
import * as THREE from 'three';
import { setLod, modelGeometry } from '../art/assets.js';
import { MAT } from '../art/materials.js';
import { PALETTE } from '../art/palette.js';

const C = PALETTE.cars;
export const WHEEL_STYLES = ['steel', 'alloy', 'sport', 'farm', 'black', 'quad', 'moto'];
export const FARM_WHEEL = 3;
const STYLE_OF = { hatch: 1, sedan: 1, suv: 2 };
export const wheelStyle = (type, hero = false) => (hero ? 2 : STYLE_OF[type] || 0);
export const wheelStores = [];

const HIDDEN = new THREE.MeshBasicMaterial({ visible: false });
const POINT = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));

function store(count, name) {
  const mesh = new THREE.InstancedMesh(POINT, HIDDEN, count);
  mesh.name = name;
  mesh.frustumCulled = false;
  mesh.userData.style = new Uint8Array(count);
  wheelStores.push(mesh);
  return mesh;
}
/** Give the four wheels starting at `offset` a rim style (index into WHEEL_STYLES). */
export function setWheelStyle(mesh, offset, style) { mesh.userData.style.fill(style, offset, offset + 4); }

export function createWheelInstances(count) {
  return { mesh: store(count, 'car-wheels'), hero: store(4, 'car-wheels-hero') };
}

/** Shared geometry for one style + detail level. */
export function wheelGeometry(style, lod) {
  const name = WHEEL_STYLES[style], g = modelGeometry(`wheel.${name === 'black' ? 'sport' : name}`, { rim: name === 'black' || name === 'quad' || name === 'moto' ? C.rimBlack : style === 2 ? C.rimHero : style === FARM_WHEEL ? C.rimFarm : C.rim });
  setLod(g, lod);
  return g;
}
export const wheelMaterial = MAT.instanced;
