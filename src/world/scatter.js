// Every small thing that stands around the world in numbers (plants, street furniture): instances of
// Blender models, drawn with one call per model, detail level and light range. Placement code calls
// place() or keeps a ModelSet (breakables move their own matrices); updateScatter() decides each frame
// what is worth drawing from where the camera is.
import { ownShadow } from '../render/sceneTrim.js';
import * as THREE from 'three';
import { modelGeometry, setLod, modelMeta } from '../art/assets.js';
import { MAT } from '../art/materials.js';
import { SCATTER } from './scatterConfig.js';
import { VIEW } from '../render/viewRange.js';

const sets = [], shared = new Map();
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _c = new THREE.Color();
const Y = new THREE.Vector3(0, 1, 0), _cp = new THREE.Vector3(), _f = new THREE.Frustum(), _pv = new THREE.Matrix4();

/**
 * A growing list of matrices for one model + colour scheme. It answers to the parts of InstancedMesh that
 * placement and breakable code use (setMatrixAt, getMatrixAt, instanceMatrix.needsUpdate, count).
 */
export class ModelSet {
  constructor(id, colours = {}, { material = MAT.instancedPaint, shadow = true, kind = null, group = null } = {}) {
    this.id = id; this.colours = colours; this.material = material; this.shadow = shadow; this.group = group;
    this.view = SCATTER[kind || id] || SCATTER[id.replace(/\.(lamps|night)$/, '')] || SCATTER[id.split('.')[0]] || SCATTER.default;
    this.matrices = []; this.tints = []; this.tintsB = null; this.bounds = null; this.count = 0; this.visible = true; this.isModelSet = true; this.userData = {};
    this.instanceMatrix = { needsUpdate: false };
    this.name = `scatter-${id}`;
    sets.push(this);
  }
  /** tintB colours the `roof` slot (material MAT.instancedHouse). */
  add(m, tint = null, tintB = null) { this.bounds = null; if (tintB != null) (this.tintsB ??= [])[this.count] = new THREE.Color(tintB); this.matrices.push(m.clone()); this.tints.push(tint == null ? null : new THREE.Color(tint)); return this.count++; }
  setMatrixAt(i, m) { while (this.count <= i) this.add(_m.identity()); this.matrices[i].copy(m); this.bounds = null; }
  getMatrixAt(i, m) { m.copy(this.matrices[i]); }
  setColorAt(i, c) { this.tints[i] = new THREE.Color(c); }
  computeBoundingSphere() {}
}

/** Every set of one model (street lamps are looked up this way). */
export const setsNamed = (id) => sets.filter((s) => s.id === id);

/** Stand one model at x, y, z. Returns { set, i } so the caller can move or hide it later. */
export function place(id, x, y, z, { rot = 0, scale = 1, tint = null, colours, group = null, material = null } = {}) {
  const key = `${id}|${colours ? JSON.stringify(colours) : ''}|${group?.uuid || ''}`;
  let set = shared.get(key);
  if (!set) shared.set(key, (set = new ModelSet(id, colours, { group, ...(material ? { material: material === 'night' ? MAT.instancedNight : MAT.instancedGlow, shadow: false } : null) })));
  _q.setFromAxisAngle(Y, rot);
  _s.set(...(Array.isArray(scale) ? scale : [scale, scale, scale]));
  return { set, i: set.add(_m.compose(_p.set(x, y, z), _q, _s), tint) };
}
/** One ModelSet standing at every item ({ x, y, z, rot, s }), in item order, as breakables need it. tint: colour or (item, i) => colour. */
export function standAt(id, items, { tint = null, ...o } = {}) {
  const set = new ModelSet(id, o.colours, o);
  items.forEach((it, i) => set.add(_m.compose(_p.set(it.x, it.y, it.z), _q.setFromAxisAngle(Y, it.rot || 0), _s.setScalar(it.s || 1)), typeof tint === 'function' ? tint(it, i) : tint));
  return set;
}
/** Collision height etc. baked with the model. */
export const metaOf = (id) => modelMeta(id);

/** Sphere round every instance of a set, so whole streets can be skipped in one test. */
function boundsOf(set, e) {
  const b = new THREE.Box3(); let big = 1;
  for (const m of set.matrices) { b.expandByPoint(_p.setFromMatrixPosition(m)); big = Math.max(big, m.getMaxScaleOnAxis()); }
  const s = b.getBoundingSphere(new THREE.Sphere()); s.radius += (e.r + e.c.length()) * big;
  return s;
}
const shown = (g) => { for (; g; g = g.parent) if (!g.visible) return false; return true; };

const out = new Map(); // material uuid | id | colours -> [mesh per lod]
let parent = null;
/** Every mesh in here stands at the origin (the instances carry the places), so the group never needs positioning. */
function root(scene) { parent = new THREE.Group(); parent.name = 'scatter'; parent.updateMatrixWorld = () => {}; scene.add(parent); }
function meshes(set) {
  const key = `${set.id}|${JSON.stringify(set.colours)}|${set.material.uuid}|${set.shadow}|${!!set.tintsB}`;
  let e = out.get(key);
  if (!e) {
    const cap = Math.max(1, sets.filter((s) => s.id === set.id && s.material === set.material && s.shadow === set.shadow && JSON.stringify(s.colours) === JSON.stringify(set.colours) && !s.tintsB === !set.tintsB).reduce((n, s) => n + s.count, 0));
    const probe = modelGeometry(set.id, set.colours), n = probe.userData.lods.length;
    e = { r: probe.boundingSphere.radius, c: probe.boundingSphere.center.clone(), lods: [] };
    const rooms = modelMeta(set.id).rooms ? set.material.userData.rooms : null;
    const make = (l, material, part) => {
      const g = l || part === 'panes' ? new THREE.BufferGeometry() : probe; // every level draws from the same buffers
      if (g !== probe) { for (const k in probe.attributes) g.setAttribute(k, probe.attributes[k]); g.setIndex(probe.index); g.userData.lods = probe.userData.lods; }
      setLod(g, l, part);
      const m = new THREE.InstancedMesh(g, material, cap);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.setColorAt(0, _c.set('#ffffff')); m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      if (set.tintsB) { m.tintB = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('tintB', m.tintB); }
      m.shades = m.castShadow = set.shadow && l < (set.view.shade ?? 2); m.receiveShadow = true; // distant small things do not need their own shadow passes
      m.count = 0; m.visible = false; m.lo = new THREE.Vector3(); m.hi = new THREE.Vector3(); m.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); // kept exact by updateScatter(), which also culls each instance itself
      m.name = `${set.name}-${l}${part === 'panes' ? '-panes' : ''}`;
      ownShadow(m); parent.add(m);
      return m;
    };
    for (let l = 0; l < n; l++) {
      // Walls and window panes are separate draws up close; the far level is one, all in the pane material.
      const split = rooms && l < n - 1, m = make(l, rooms && !split ? rooms : set.material, split ? 'walls' : null);
      if (split) {
        m.panes = make(l, rooms, 'panes'); m.panes.castShadow = false;
        m.panes.boundingSphere = m.boundingSphere; m.panes.instanceMatrix = m.instanceMatrix; m.panes.instanceColor = m.instanceColor;
        if (m.tintB) m.panes.geometry.setAttribute('tintB', m.tintB);
      }
      e.lods.push(m);
    }
    out.set(key, e);
  }
  return e;
}

/** Build one mesh for every kind of material in use, so its shader can be compiled while loading. */
export function warmScatter(scene) {
  if (!parent) root(scene);
  const done = new Set();
  for (const s of sets) { const k = `${s.material.uuid}|${!!s.tintsB}|${!!modelMeta(s.id).rooms}`; if (s.count && !done.has(k)) { done.add(k); meshes(s); } }
}

const last = { p: new THREE.Vector3(1e9, 0, 0), d: new THREE.Vector3(), fov: 0 }, _d = new THREE.Vector3();
let ticks = 0;
/** Refill the instance lists when the view has moved enough to matter (or something was moved). */
export function updateScatter(scene, camera) {
  if (!parent) root(scene);
  camera.getWorldPosition(_cp); camera.getWorldDirection(_d);
  let dirty = ticks++ % 30 === 0 || last.p.distanceToSquared(_cp) > 1 || last.d.dot(_d) < 0.9986 || Math.abs(last.fov - camera.fov) > 1;
  for (const s of sets) if (s.instanceMatrix.needsUpdate) { dirty = true; s.instanceMatrix.needsUpdate = false; }
  if (!dirty) return;
  last.p.copy(_cp); last.d.copy(_d); last.fov = camera.fov;
  const zoom = Math.tan(THREE.MathUtils.degToRad(Math.min(camera.fov, 75)) / 2) / Math.tan(Math.PI / 6);
  camera.updateMatrixWorld();
  _f.setFromProjectionMatrix(_pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  for (const e of out.values()) for (const m of e.lods) { m.count = 0; m.near = false; m.lo.set(1e9, 1e9, 1e9); m.hi.set(-1e9, -1e9, -1e9); }
  const pl = _f.planes;
  // Past the haze everything is one flat colour: only tall things (towers against the sky) are still worth drawing.
  const haze = (scene.fog?.far ?? 1e5) + 20;
  for (const s of sets) {
    if (!s.count || !s.visible || (s.group && !shown(s.group))) continue;
    const e = meshes(s), v = s.view, far = v.tall ? v.far * VIEW.k : Math.min(v.far * VIEW.k, haze * zoom), M = s.matrices, white = _c.set('#ffffff');
    s.bounds ??= boundsOf(s, e);
    if ((s.bounds.center.distanceTo(_cp) - s.bounds.radius) * zoom > far) continue;
    for (let i = 0; i < s.count; i++) {
      const a = M[i].elements, sx = Math.hypot(a[0], a[1], a[2]);
      if (sx < 1e-4) continue;
      const x = a[12], y = a[13] + e.c.y * sx, z = a[14], flat = Math.hypot(x - _cp.x, y - _cp.y, z - _cp.z), d = flat * zoom;
      if (d > far) continue;
      const r = e.r * sx + 1.5;
      // Behind the camera only matters while its shadow can still fall into view.
      if (flat > r + SCATTER.shadowKeep) { let seen = true; for (let k = 0; k < 6 && seen; k++) if (k !== 4 && pl[k].normal.x * x + pl[k].normal.y * y + pl[k].normal.z * z + pl[k].constant < -r - 4) seen = false; if (!seen) continue; }
      const lod = d < v.near ? 0 : d < v.mid ? 1 : 2, m = e.lods[Math.min(lod, e.lods.length - 1)];
      if (flat - r < VIEW.shadow) m.near = true; m.lo.set(Math.min(m.lo.x, x - r), Math.min(m.lo.y, y - r), Math.min(m.lo.z, z - r)); m.hi.set(Math.max(m.hi.x, x + r), Math.max(m.hi.y, y + r), Math.max(m.hi.z, z + r)); m.setMatrixAt(m.count, M[i]); if (m.tintB) { const t = s.tintsB[i] || white; m.tintB.setXYZ(m.count, t.r, t.g, t.b); } m.setColorAt(m.count++, s.tints[i] || white);
    }
  }
  // Exact bounds, so each of the sun's two shadow ranges draws only what reaches it.
  for (const e of out.values()) for (const m of e.lods) { m.visible = m.count > 0; m.castShadow = m.shades && m.near; if (m.visible) { m.boundingSphere.center.addVectors(m.lo, m.hi).multiplyScalar(0.5); m.boundingSphere.radius = m.lo.distanceTo(m.hi) / 2; } if (m.panes) { m.panes.visible = m.visible; m.panes.count = m.count; } if (m.visible) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, m.count * 16); m.instanceMatrix.needsUpdate = true; m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, m.count * 3); m.instanceColor.needsUpdate = true; if (m.tintB) { m.tintB.clearUpdateRanges(); m.tintB.addUpdateRange(0, m.count * 3); m.tintB.needsUpdate = true; } } }
}
export const scatterStats = () => ({ sets: sets.length, instances: sets.reduce((n, s) => n + s.count, 0), drawn: [...out.values()].flatMap((e) => e.lods).reduce((n, m) => n + m.count, 0), calls: [...out.values()].flatMap((e) => e.lods).filter((m) => m.visible).length });

/** One moving model as a mesh that picks its own detail level: far = distances where levels 1 and 2 take over. */
export function lodMesh(id, colours = {}, material = MAT.solid, far = [22, 70]) {
  const g = modelGeometry(id, colours), m = new THREE.Mesh(g, material);
  m.castShadow = m.receiveShadow = true;
  m.onBeforeRender = (renderer, scene, camera) => {
    const a = m.matrixWorld.elements, b = camera.matrixWorld.elements, d = Math.hypot(a[12] - b[12], a[13] - b[13], a[14] - b[14]);
    setLod(g, d < far[0] ? 0 : d < far[1] ? 1 : 2);
  };
  return m;
}
