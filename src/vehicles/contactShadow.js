// The soft dark patch where a vehicle meets the ground. The sun's shadow falls away to one side; without this
// every car looks as if it hovers. One draw call for all of them; aircraft-style jumps hide it (ok() false).
import * as THREE from 'three';

export const CONTACT = { far: 95, opacity: 0.88, lift: 0.035, grow: 0.3 };
const list = [], sources = [], cap = 160;
let mesh = null;
const _m = new THREE.Matrix4(), _l = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();

/** Rounded rectangle that fades to nothing at its rim (distance field, so there are no corners to see). */
function patchTexture() {
  const n = 64, data = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = Math.abs((i + 0.5) / n * 2 - 1), y = Math.abs((j + 0.5) / n * 2 - 1), r = 0.42;
    const d = Math.hypot(Math.max(0, x - (1 - r)), Math.max(0, y - (1 - r))) / r, t = Math.max(0, 1 - d), a = 1 - (1 - t) ** 2;
    data[(j * n + i) * 4 + 3] = Math.round(a * 255);
  }
  const t = new THREE.DataTexture(data, n, n); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

/** obj: Object3D on the ground; hw/hl half width and length (m); zc centre along its length; ok(): false while airborne. */
export function registerContact(obj, hw, hl, zc = 0, ok = null) { list.push({ obj, hw: hw + CONTACT.grow, hl: hl + CONTACT.grow, zc, ok }); }

/** fn(add(matrix, half width, half length), eye): for instanced things that have no Object3D of their own. */
export function registerContactSource(fn) { sources.push(fn); }

export function updateContacts(scene, eye) {
  if (!mesh) {
    const mat = new THREE.MeshBasicMaterial({ color: '#000000', map: patchTexture(), transparent: true, opacity: CONTACT.opacity, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
    mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), mat, cap);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.frustumCulled = false; mesh.name = 'contact-shadows'; mesh.renderOrder = 1; scene.add(mesh);
  }
  mesh.count = 0;
  for (const c of list) {
    if (mesh.count >= cap) break;
    if (!c.obj.visible || !c.obj.parent || c.ok && !c.ok()) continue;
    const e = c.obj.matrixWorld.elements;
    if (Math.hypot(e[12] - eye.x, e[13] - eye.y, e[14] - eye.z) > CONTACT.far || e[5] < 0.5) continue; // far away, or on its side
    c.obj.updateWorldMatrix(true, false);
    _l.compose(_p.set(0, CONTACT.lift, c.zc), _q.identity(), _s.set(c.hw, 1, c.hl));
    mesh.setMatrixAt(mesh.count++, _m.multiplyMatrices(c.obj.matrixWorld, _l));
  }
  for (const fn of sources) fn(addContact, eye);
  return mesh;
}
/** Parked prop cars have a fixed matrix instead of an object. */
export function addContact(m, hw, hl, zc = 0) {
  if (mesh.count >= cap) return;
  _l.compose(_p.set(0, CONTACT.lift, zc), _q.identity(), _s.set(hw + CONTACT.grow, 1, hl + CONTACT.grow)); mesh.setMatrixAt(mesh.count++, _m.multiplyMatrices(m, _l));
}
export function finishContacts() { mesh.visible = mesh.count > 0; mesh.instanceMatrix.needsUpdate = true; }
