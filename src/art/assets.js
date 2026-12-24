// Loads what headless Blender made (tools/blender/*.py -> public/assets/) before the world is built.
import * as THREE from 'three';
import { LAYERS } from './surfaces.js';
import { SURF } from './surfaceMaterial.js';

const BASE = `${import.meta.env?.BASE_URL ?? '/'}assets/`;

/** Vertical strip (layer 0 at the bottom, as Blender wrote it) -> mipmapped texture array. */
async function strip(name, renderer) {
  const res = await fetch(BASE + name);
  if (!res.ok) throw new Error(`[gta] missing asset ${name} (${res.status})`);
  const bmp = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const S = bmp.width, n = LAYERS.length;
  if (bmp.height !== S * n) throw new Error(`[gta] ${name}: expected ${n} layers, got ${bmp.height / S}`);
  const cv = document.createElement('canvas');
  cv.width = S; cv.height = S;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  const data = new Uint8Array(S * S * 4 * n);
  // v must grow upward, so every layer is flipped on the way in.
  ctx.setTransform(1, 0, 0, -1, 0, S);
  for (let i = 0; i < n; i++) {
    ctx.drawImage(bmp, 0, (n - 1 - i) * S, S, S, 0, 0, S, S);
    data.set(ctx.getImageData(0, 0, S, S).data, i * S * S * 4);
  }
  bmp.close();
  const t = new THREE.DataArrayTexture(data, S, S, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  t.needsUpdate = true;
  t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; // the GPU has it: give 28 MB back
  return t;
}

export async function loadSurfaces(renderer) {
  const [a, d] = await Promise.all([strip('surf_albedo.webp', renderer), strip('surf_detail.webp', renderer)]);
  SURF.uAlbedo.value = a;
  SURF.uDetail.value = d;
}

// ---- Model packs (tools/blender/kit.py) ----------------------------------------------------------
const models = new Map(); // id -> { slots, meta, lods: [{ verts, tris, ...arrays }] }

/** Load public/assets/<name>.json + .bin. */
export async function loadPack(name) {
  const [j, b] = await Promise.all([fetch(`${BASE}${name}.json`), fetch(`${BASE}${name}.bin`)]);
  if (!j.ok || !b.ok) throw new Error(`[gta] missing model pack ${name}`);
  const head = await j.json(), buf = await b.arrayBuffer();
  for (const [id, m] of Object.entries(head.models)) {
    models.set(id, { slots: head.slots, meta: m.meta, lods: m.lods.map(({ verts: n, tris, at }) => {
      let o = at;
      const take = (T, len) => { const a = new T(buf, o, len); o += Math.ceil(len * T.BYTES_PER_ELEMENT / 4) * 4; return a; };
      return { verts: n, tris, position: take(Float32Array, n * 3), normal: take(Int16Array, n * 4), uv: take(Float32Array, n * 2), surf: take(Uint8Array, n * 4), slot: take(Uint16Array, n), index: take(Uint32Array, tris * 3) };
    }) });
  }
}
export const hasModel = (id) => models.has(id);
export const modelMeta = (id) => { const m = models.get(id); if (!m) throw new Error(`[gta] unknown model ${id}`); return m.meta; };

const _col = new THREE.Color();
function slotColours(m, colours) {
  return m.slots.map((s) => {
    const key = s.split('@')[0], c = key[0] === '#' ? key : colours[key] ?? '#ffffff';
    _col.set(typeof c === 'string' ? c.split('@')[0] : c);
    return [_col.r, _col.g, _col.b];
  });
}
function paintSlots(lod, table, out, at) {
  for (let i = 0; i < lod.verts; i++) { const c = table[lod.slot[i]]; out[at + i * 3] = c[0]; out[at + i * 3 + 1] = c[1]; out[at + i * 3 + 2] = c[2]; }
}
/** Position / normal / uv / surf / index of every LOD back to back; made once per model and shared by all its users. */
function shared(m) {
  if (m.shared) return m.shared;
  const n = m.lods.reduce((s, l) => s + l.verts, 0), t = m.lods.reduce((s, l) => s + l.tris, 0);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), surf = new Uint8Array(n * 4), idx = new (n > 65535 ? Uint32Array : Uint16Array)(t * 3);
  const ranges = [];
  let v = 0, k = 0;
  for (const l of m.lods) {
    pos.set(l.position, v * 3); uv.set(l.uv, v * 2); surf.set(l.surf, v * 4);
    for (let i = 0; i < l.verts; i++) for (let a = 0; a < 3; a++) nor[(v + i) * 3 + a] = l.normal[i * 4 + a] / 32767;
    // Window panes (surf.w 1-9) go to the end of each level, so they can be drawn with their own material.
    const pane = (i) => { const w = l.surf[l.index[i] * 4 + 3]; return !!m.meta?.rooms && w > 0 && w < 10; };
    let o = k;
    for (const want of [false, true]) { for (let i = 0; i < l.tris * 3; i += 3) if (pane(i) === want) for (let a = 0; a < 3; a++) idx[o++] = l.index[i + a] + v; if (!want) ranges.push({ start: k, count: l.tris * 3, walls: o - k }); }
    v += l.verts; k += l.tris * 3;
  }
  const A = (arr, size) => new THREE.BufferAttribute(arr, size);
  m.shared = { n, ranges, position: A(pos, 3), normal: A(nor, 3), uv: A(uv, 2), surf: A(surf, 4), index: A(idx, 1) };
  const g = new THREE.BufferGeometry(); g.setAttribute('position', m.shared.position); g.computeBoundingSphere(); g.computeBoundingBox();
  m.shared.sphere = g.boundingSphere; m.shared.box = g.boundingBox;
  return m.shared;
}
/**
 * Indexed geometry holding every LOD; only the colour buffer belongs to this copy. setLod(geometry, i) picks
 * the detail level by draw range, so per-car colours (damage) cover all levels at once.
 */
export function modelGeometry(id, colours = {}) {
  const m = models.get(id);
  if (!m) throw new Error(`[gta] unknown model ${id}`);
  const s = shared(m), g = new THREE.BufferGeometry(), table = slotColours(m, colours);
  const col = new Float32Array(s.n * 3);
  let at = 0;
  for (const l of m.lods) { paintSlots(l, table, col, at); at += l.verts * 3; }
  for (const k of ['position', 'normal', 'uv', 'surf']) g.setAttribute(k, s[k]);
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(s.index);
  g.boundingSphere = s.sphere.clone(); g.boundingBox = s.box.clone();
  g.userData.lods = s.ranges;
  setLod(g, 0);
  return g;
}
/** part: 'walls' / 'panes' draw only that share of a model with windows. */
export function setLod(g, i, part = null) {
  const L = g.userData.lods;
  if (!L) return;
  const r = L[Math.min(i, L.length - 1)];
  const start = part === 'panes' ? r.start + r.walls : r.start, count = part === 'walls' ? r.walls : part === 'panes' ? r.count - r.walls : r.count;
  if (g.drawRange.start !== start || g.drawRange.count !== count) g.setDrawRange(start, count);
}
/** One LOD as non-indexed triangles with exactly the attributes paint() makes, ready for merge(). */
export function flatModel(id, colours = {}, lod = 0) {
  const m = models.get(id);
  if (!m) throw new Error(`[gta] unknown model ${id}`);
  const l = m.lods[Math.min(lod, m.lods.length - 1)], table = slotColours(m, colours), n = l.tris * 3;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), surf = new Uint8Array(n * 4), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const v = l.index[i], c = table[l.slot[v]];
    for (let a = 0; a < 3; a++) { pos[i * 3 + a] = l.position[v * 3 + a]; nor[i * 3 + a] = l.normal[v * 4 + a] / 32767; col[i * 3 + a] = c[a]; }
    uv[i * 2] = l.uv[v * 2]; uv[i * 2 + 1] = l.uv[v * 2 + 1];
    for (let a = 0; a < 3; a++) surf[i * 4 + a] = l.surf[v * 4 + a];
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('surf', new THREE.BufferAttribute(surf, 4));
  return g;
}
/** Raw model data for code that assembles its own geometry (characterModel.js). */
export function rawModel(id) { const m = models.get(id); if (!m) throw new Error(`[gta] unknown model ${id}`); return m; }
export { slotColours };
