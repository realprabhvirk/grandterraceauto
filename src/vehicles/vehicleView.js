// What the camera sees of every vehicle, decided once per frame:
//  - cars swap between the full model (cabin, clear glass) and a light one (dark glass) by distance;
//  - wheels from all stores are gathered into one draw call per rim style and detail level;
//  - parked prop cars are instances of the same models, tinted through the paint mask (surf.w).
import * as THREE from 'three';
import { modelGeometry, setLod } from '../art/assets.js';
import { MAT } from '../art/materials.js';
import { CAR_MAT } from './carMaterials.js';
import { VIEW as RANGE } from '../render/viewRange.js';
import { CAR_TYPES } from './carTypes.js';
import { updateDrivers } from './drivers.js';
import { CONTACT, registerContact, updateContacts, addContact, finishContacts } from './contactShadow.js';
import { wheelStores, wheelGeometry, wheelMaterial, wheelStyle, WHEEL_STYLES } from './wheels.js';

export const VIEW = { near: 26, wheelNear: 18, wheelFar: 190, propFar: 260, revFar: 45, gone: 300 };
const cars = [], props = [];
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const Y = new THREE.Vector3(0, 1, 0), DUMMY = new THREE.Vector3();

/** Register a drawn car: { group, paint, glass, lamps: [mesh], rev, grounded? }. */
export function registerCar(v) {
  v.lod = -1; cars.push(v);
  const b = footprint(v.paint.geometry);
  if (v.contact !== false) registerContact(v.paint, v.contact?.[0] ?? b.hw, v.contact?.[1] ?? b.hl, b.zc, () => v.group.visible && v.group.parent && (!v.grounded || v.grounded()));
  return v;
}
/** Half width / length and centre of a car on the ground (the mirrors do not count). */
function footprint(geo) { if (!geo.boundingBox) geo.computeBoundingBox(); const b = geo.boundingBox; return { hw: b.max.x * 0.84, hl: (b.max.z - b.min.z) / 2, zc: (b.max.z + b.min.z) / 2 }; }

function setCarLod(v, lod) {
  if (v.lod === lod) return;
  v.lod = lod;
  for (const m of [v.paint, v.glass, ...v.lamps, v.rev]) setLod(m.geometry, lod);
  v.glass.material = v.glass.userData.tint || (lod ? CAR_MAT.glassFar : CAR_MAT.glass);
}

/** Register a parked prop car (hidden once stolen: p.hidden). */
export function registerProp(p, y) { props.push({ p, y }); }

let wheelsOut = null, propsOut = null;
function instanced(geo, mat, n, shadow, colour) {
  const m = new THREE.InstancedMesh(geo, mat, n);
  m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  if (colour) { m.setColorAt(0, _c.set('#ffffff')); m.instanceColor.setUsage(THREE.DynamicDrawUsage); }
  m.castShadow = shadow; m.receiveShadow = true; m.frustumCulled = false; m.count = 0;
  return m;
}
function build(scene) {
  const n = wheelStores.reduce((s, w) => s + w.instanceMatrix.count, 0) + props.length * 4;
  wheelsOut = WHEEL_STYLES.map((_, s) => [0, 1].map((lod) => { const m = instanced(wheelGeometry(s, lod), wheelMaterial, lod ? n : Math.min(n, 96), true); m.name = `wheels-${WHEEL_STYLES[s]}-${lod}`; scene.add(m); return m; }));
  propsOut = {};
  for (const type of new Set(props.map((q) => q.p.type))) {
    const k = props.filter((q) => q.p.type === type).length;
    propsOut[type] = [0, 1].map((lod) => ['body', 'glass', 'head', 'tail'].map((part) => {
      const g = modelGeometry(`${type}.${part}`, { paint: '#ffffff' }); setLod(g, lod);
      const mat = part === 'body' ? MAT.instancedPaint : part === 'glass' ? (lod ? CAR_MAT.glassFar : CAR_MAT.glass) : part === 'head' ? CAR_MAT.headOff : CAR_MAT.tailOff;
      const m = instanced(g, mat, k, part === 'body', part === 'body'); m.name = `parked-${type}-${part}-${lod}`;
      scene.add(m); return m;
    }));
    propsOut[type].foot = footprint(propsOut[type][0][0].geometry);
  }
  for (const q of props) {
    const c = CAR_TYPES[q.p.type];
    q.color = new THREE.Color(q.p.color); q.style = wheelStyle(q.p.type);
    _q.setFromAxisAngle(Y, q.p.yaw); q.m = new THREE.Matrix4().compose(new THREE.Vector3(q.p.x, q.y, q.p.z), _q, new THREE.Vector3(1, 1, 1));
    q.wheels = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([sx, sz]) => new THREE.Matrix4().compose(new THREE.Vector3(sx * c.track / 2, c.wheelR, sz * c.wheelBase / 2), new THREE.Quaternion().setFromAxisAngle(Y, sx < 0 ? Math.PI : 0), new THREE.Vector3(c.wheelW, c.wheelR, c.wheelR)).premultiply(q.m));
  }
}
const put = (mesh, m) => { if (mesh.count < mesh.instanceMatrix.count) mesh.setMatrixAt(mesh.count++, m); };

export function updateVehicleView(scene, camera) {
  if (!wheelsOut) build(scene);
  const cp = camera.getWorldPosition(DUMMY), zoom = Math.tan(THREE.MathUtils.degToRad(Math.min(camera.fov, 75)) / 2) / Math.tan(Math.PI / 6);
  for (const v of cars) {
    if (!v.group.visible || !v.group.parent) continue;
    const d = v.group.position.distanceTo(cp) * zoom;
    // A car 300 m off is a few pixels in the haze and still eight draws: leave it out until it is nearer (layers, because `visible` belongs to the game).
    const gone = d > VIEW.gone * RANGE.k * (v.gone ? 0.94 : 1); if (gone !== !!v.gone) { v.gone = gone; v.group.traverse((o) => { o.layers.mask = gone ? 0 : 1; }); }
    if (gone) continue;
    setCarLod(v, d > VIEW.near + (v.lod === 0 ? 2 : 0) ? 1 : 0); // 2 m of hysteresis so nothing flickers at the edge
    v.rev.visible = !v.noRev && (d < VIEW.revFar || v.rev.material === CAR_MAT.revOn);
  }
  updateContacts(scene, cp);
  updateDrivers(scene, cp, zoom);
  for (const st of wheelsOut) for (const m of st) m.count = 0;
  const wheel = (m, style) => {
    const e = m.elements;
    if (e[0] === 0 && e[1] === 0 && e[2] === 0) return; // zero scale = switched off
    const d = Math.hypot(e[12] - cp.x, e[13] - cp.y, e[14] - cp.z) * zoom;
    if (d < VIEW.wheelFar) put(wheelsOut[style][d < VIEW.wheelNear ? 0 : 1], m);
  };
  for (const w of wheelStores) {
    if (!w.visible || !w.parent) continue;
    const st = w.userData.style;
    for (let i = 0; i < w.count; i++) { _m.fromArray(w.instanceMatrix.array, i * 16); wheel(_m, st[i]); }
  }
  for (const t in propsOut) for (const l of propsOut[t]) for (const m of l) m.count = 0;
  for (const q of props) {
    if (q.p.hidden) continue;
    const d = Math.hypot(q.p.x - cp.x, q.y - cp.y, q.p.z - cp.z) * zoom;
    if (d > VIEW.propFar) continue;
    const set = propsOut[q.p.type][d < VIEW.near ? 0 : 1], f = propsOut[q.p.type].foot;
    if (d < CONTACT.far) addContact(q.m, f.hw, f.hl, f.zc);
    set[0].setColorAt(set[0].count, q.color);
    for (const m of set) put(m, q.m);
    for (const m of q.wheels) wheel(m, q.style);
  }
  finishContacts();
  for (const st of wheelsOut) for (const m of st) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = m.visible; }
  for (const t in propsOut) for (const l of propsOut[t]) for (const m of l) { m.visible = m.count > 0; if (m.visible) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; } }
}
