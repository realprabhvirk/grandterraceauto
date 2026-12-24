// Geometry helpers: per-face colour painting, primitive builders, merging.
// Every static mesh in the game goes through paint(): palette colour (with a small per-triangle
// brightness/warmth jitter) plus the texture layer that colour is made of (src/art/surfaces.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surfaceOf, LAYERS, SPEC } from '../art/surfaces.js';

const _c = new THREE.Color();

/**
 * Texture coordinates in metres plus the surface layer, per triangle: walls run u along the ground and v up,
 * slopes run v up the slope, flat ground lies on x/z. Whole tiles are subtracted so far-away places keep
 * full precision and neighbouring pieces still line up. Needs non-indexed position + normal.
 */
export function addSurface(g, layer = 0, sway = 0) {
  const p = g.attributes.position.array, n = p.length / 3;
  const uv = new Float32Array(n * 2), surf = new Uint8Array(n * 4);
  const [tw, th] = SPEC[LAYERS[layer]];
  for (let i = 0; i < n; i += 3) {
    const a = i * 3, b = a + 3, c = a + 6;
    const ax = p[b] - p[a], ay = p[b + 1] - p[a + 1], az = p[b + 2] - p[a + 2];
    const bx = p[c] - p[a], by = p[c + 1] - p[a + 1], bz = p[c + 2] - p[a + 2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    // t = horizontal axis in the face, b = n x t.
    let tx = 1, ty = 0, tz = 0;
    if (Math.abs(ny) < 0.96) { const h = Math.hypot(nx, nz); tx = nz / h; tz = -nx / h; }
    else { const d = nx; tx = 1 - nx * d; ty = -ny * d; tz = -nz * d; const h = Math.hypot(tx, ty, tz); tx /= h; ty /= h; tz /= h; }
    const qx = ny * tz - nz * ty, qy = nz * tx - nx * tz, qz = nx * ty - ny * tx;
    let ou = 0, ov = 0;
    for (let j = 0; j < 3; j++) {
      const k = (i + j) * 3, u = p[k] * tx + p[k + 1] * ty + p[k + 2] * tz, v = p[k] * qx + p[k + 1] * qy + p[k + 2] * qz;
      if (j === 0) { ou = Math.round(u / tw) * tw; ov = Math.round(v / th) * th; }
      uv[(i + j) * 2] = u - ou; uv[(i + j) * 2 + 1] = v - ov;
    }
  }
  for (let i = 0; i < n; i++) { surf[i * 4] = layer; surf[i * 4 + 2] = sway; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setAttribute('surf', new THREE.BufferAttribute(surf, 4));
  return g;
}

/**
 * Convert to non-indexed, keep only position+normal, add a per-triangle 'color'
 * attribute: base colour with a small deterministic brightness + warmth jitter.
 */
export function paint(geo, color, jitter = 0.05, seed = 1) {
  let g = geo.index ? geo.toNonIndexed() : geo;
  if (g !== geo) geo.dispose();
  for (const name of Object.keys(g.attributes)) {
    if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  const { hex, layer } = surfaceOf(color);
  _c.set(hex);
  let s = (seed * 2654435761) >>> 0;
  for (let i = 0; i < n; i += 3) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const r1 = (s / 4294967296 - 0.5) * 0.45; // textures carry the variation now; keep a trace
    s = (s * 1664525 + 1013904223) >>> 0;
    const r2 = s / 4294967296 - 0.5;
    const k = 1 + r1 * 2 * jitter;
    const warm = r2 * jitter * 0.6;
    const r = _c.r * k * (1 + warm), gg = _c.g * k, b = _c.b * k * (1 - warm);
    for (let j = 0; j < 3; j++) {
      col[(i + j) * 3] = r;
      col[(i + j) * 3 + 1] = gg;
      col[(i + j) * 3 + 2] = b;
    }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return addSurface(g, layer);
}

let _seed = 1;
const nextSeed = () => (_seed = (_seed * 48271) % 2147483647);

/** Axis-aligned box centred at (x, y, z), optional Y rotation, painted. */
export function box(w, h, d, x, y, z, color, { rotY = 0, jitter = 0.05 } = {}) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rotY) g.rotateY(rotY);
  g.translate(x, y, z);
  return paint(g, color, jitter, nextSeed());
}

/** Box whose bottom sits at y (handier for building parts). */
export function boxB(w, h, d, x, y, z, color, opts) {
  return box(w, h, d, x, y + h / 2, z, color, opts);
}

export function cylinder(rTop, rBot, h, seg, x, y, z, color, { jitter = 0.05 } = {}) {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, seg);
  g.translate(x, y + h / 2, z);
  return paint(g, color, jitter, nextSeed());
}

export function icosa(r, detail, x, y, z, color, { sx = 1, sy = 1, sz = 1, jitter = 0.08 } = {}) {
  const g = new THREE.IcosahedronGeometry(r, detail);
  g.scale(sx, sy, sz);
  g.translate(x, y, z);
  return paint(g, color, jitter, nextSeed());
}

/** Paint an arbitrary geometry and translate it. */
export function painted(geo, color, x = 0, y = 0, z = 0, jitter = 0.05) {
  geo.translate(x, y, z);
  return paint(geo, color, jitter, nextSeed());
}

/** Build a painted geometry from a flat list of triangles [[x,y,z]x3, ...]. */
export function trisGeometry(tris, color, jitter = 0.05) {
  const pos = new Float32Array(tris.length * 9);
  tris.forEach((t, i) => t.forEach((v, j) => pos.set(v, i * 9 + j * 3)));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return paint(g, color, jitter, nextSeed());
}

/** Merge painted geometries (all must have position/normal/color). Disposes inputs. */
export function merge(list) {
  const valid = list.filter(Boolean);
  if (!valid.length) return new THREE.BufferGeometry();
  // Pieces without surface data (sign faces, hand-built strips) join as the plain layer.
  for (const [name, size, Arr] of [['uv', 2, Float32Array], ['surf', 4, Uint8Array]]) {
    if (!valid.some((g) => g.attributes[name])) continue;
    for (const g of valid) if (!g.attributes[name]) g.setAttribute(name, new THREE.BufferAttribute(new Arr(g.attributes.position.count * size), size));
  }
  const out = mergeGeometries(valid, false);
  for (const g of valid) g.dispose();
  return out;
}

/** Apply a transform matrix to a list of geometries in place. */
export function transformAll(list, matrix) {
  for (const g of list) g.applyMatrix4(matrix);
  return list;
}
