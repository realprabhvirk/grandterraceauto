// The people at the wheel of moving traffic. Six of the game's ordinary characters are posed "seated" once and
// frozen into plain geometry, then drawn as instances, so a street full of drivers costs a handful of draw calls.
import * as THREE from 'three';
import { MAT } from '../art/materials.js';
import { makeRng } from '../utils/rng.js';
import { createCharacter, HIP_HEIGHT } from '../player/character.js';
import { randomOutfit, roleOutfit } from '../npc/outfits.js';

export const DRIVERS = { near: 16, far: 62, cap: 32, civilians: 5 };
const list = [], _m = new THREE.Matrix4(), _t = new THREE.Matrix4();
let outfits = null, sets = null, riders = null;

function wardrobe() {
  if (!outfits) { const rng = makeRng(6262); outfits = Array.from({ length: DRIVERS.civilians }, () => randomOutfit(rng)); outfits.push(roleOutfit('cop', rng)); }
  return outfits;
}
const hash = (s) => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const pick = (t) => String(t.id).startsWith('patrol') ? DRIVERS.civilians : hash(t.id) % DRIVERS.civilians;
/** What the driver of this traffic car is wearing (the same person is pulled out when it is stolen). */
export const driverOutfit = (t) => wardrobe()[pick(t)];

/** t: traffic car { id, cfg.seat, dead }; model: Object3D the car body hangs from. */
export function registerDriver(t, model) { list.push({ t, model, k: pick(t) }); }

/** Freeze one detail level of a posed character into ordinary (unskinned) geometry. */
function freeze(mesh, range) {
  const g = mesh.geometry, src = g.index.array, map = new Map(), idx = [], v = new THREE.Vector3(), n = new THREE.Vector3(), tip = new THREE.Vector3(), pos = [], nor = [];
  for (let i = range.start; i < range.start + range.count; i++) { const o = src[i]; if (!map.has(o)) map.set(o, map.size); idx.push(map.get(o)); }
  for (const o of map.keys()) {
    v.fromBufferAttribute(g.attributes.position, o); n.fromBufferAttribute(g.attributes.normal, o); tip.copy(v).addScaledVector(n, 0.01);
    mesh.applyBoneTransform(o, v); mesh.applyBoneTransform(o, tip); n.copy(tip).sub(v).normalize();
    pos.push(v.x, v.y - HIP_HEIGHT, v.z); nor.push(n.x, n.y, n.z);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  for (const name of ['uv', 'surf', 'color']) {
    const a = g.attributes[name], arr = new a.array.constructor(map.size * a.itemSize);
    for (const [o, k] of map) for (let c = 0; c < a.itemSize; c++) arr[k * a.itemSize + c] = a.array[o * a.itemSize + c];
    out.setAttribute(name, new THREE.BufferAttribute(arr, a.itemSize, a.normalized));
  }
  out.setIndex(idx); return out;
}

function build(scene, pose = 'seated') {
  return wardrobe().map((o, i) => {
    const ch = createCharacter(o, { name: 'driver', idlePhase: 0 }), mesh = ch.root.children[0];
    ch.animate({ dt: 1, speed: 0, grounded: true, action: pose, steer: 0 }); ch.root.updateMatrixWorld(true); mesh.visible = false;
    return [1, 2].map((l) => {
      const m = new THREE.InstancedMesh(freeze(mesh, mesh.geometry.userData.lods[l]), MAT.instanced, DRIVERS.cap);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.receiveShadow = true; m.count = 0; m.name = `drivers-${i}-${l}`; scene.add(m); return m;
    });
  });
}

export function updateDrivers(scene, eye, zoom) {
  if (!sets) sets = build(scene); if (!riders && list.some(({ t }) => t.cfg.pose === 'moto')) riders = build(scene, 'moto');
  for (const s of [...sets, ...(riders || [])]) for (const m of s) m.count = 0;
  for (const { t, model, k } of list) {
    if (t.dead || t.noDriver || !model.parent?.visible || !model.parent.parent) continue;
    const d = Math.hypot(t.pos.x - eye.x, t.pos.z - eye.z) * zoom; if (d > DRIVERS.far) continue;
    const m = (t.cfg.pose === 'moto' ? riders : sets)[k][d < DRIVERS.near ? 0 : 1]; if (m.count >= DRIVERS.cap) continue;
    const [x, y, z] = t.cfg.seat; model.updateWorldMatrix(true, false);
    m.setMatrixAt(m.count++, _m.multiplyMatrices(model.matrixWorld, _t.makeTranslation(x, y, z)));
  }
  for (const s of [...sets, ...(riders || [])]) for (const m of s) { m.visible = m.count > 0; if (m.visible) m.instanceMatrix.needsUpdate = true; }
}
