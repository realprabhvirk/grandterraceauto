// The country beyond the playable map: hills to the horizon and the open sea past the beach. You can only see it (and
// crash into it) from an aeroplane, so it is one coarse mesh that starts exactly at the edge of the real terrain.
import * as THREE from 'three';
import { MAP, WATER_Y } from './terrain.js';
import { fbm } from '../utils/noise.js';
import { PALETTE } from '../art/palette.js';
import { MAT } from '../art/materials.js';

const REACH = 2600, STEP = 20, BLEND = 620;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const outside = (x, z) => x < MAP.x0 || x > MAP.x1 || z < MAP.z0 || z > MAP.z1;
/** 0 = land, 1 = sea: opens like a bay from the south end of the beach. */
const seaAt = (x, z) => { const d = z - MAP.z1; return smooth(0, 90, d) * smooth(-90, 60, x - (600 - d * 0.9)) * (1 - smooth(-60, 90, x - (1030 + d * 0.9))); };

export function createFarLand(terrain, parent) {
  const hills = (x, z) => 16 + 26 * fbm(x / 420 + 9.3, z / 420 - 4.1, 4, 21) + 7 * fbm(x / 95, z / 95, 3, 22);
  function height(x, z) {
    const ex = Math.min(MAP.x1, Math.max(MAP.x0, x)), ez = Math.min(MAP.z1, Math.max(MAP.z0, z)), d = Math.hypot(x - ex, z - ez);
    const h = terrain.getHeight(ex, ez), land = h + (hills(x, z) - h) * smooth(0, BLEND, d) + 12 * fbm(x / 130, z / 130, 3, 43) * smooth(0, 200, d), s = seaAt(x, z);
    return land + (WATER_Y - 5 - land) * s;
  }
  // Grid lines: every 20 m along the map (so the edges meet), wider and wider outside.
  const axis = (a, b) => { const out = []; let s = STEP, p = 0; const far = []; while (p < REACH) { p += s; far.push(p); s *= 1.16; } for (const q of far.slice().reverse()) out.push(a - q); for (let v = a; v <= b + 0.01; v += STEP) out.push(v); for (const q of far) out.push(b + q); return out; };
  const X = axis(MAP.x0, MAP.x1), Z = axis(MAP.z0, MAP.z1), w = X.length, n = w * Z.length;
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 3), surf = new Uint8Array(n * 4), idx = [];
  const P = PALETTE.ground, C = { grass: new THREE.Color(P.grass), dry: new THREE.Color(P.grassDry), dark: new THREE.Color(P.grassDark), bush: new THREE.Color(P.bush), sand: new THREE.Color('#e6d3a3') }, tmp = new THREE.Color();
  Z.forEach((z, j) => X.forEach((x, i) => {
    const k = j * w + i, inside = x > MAP.x0 && x < MAP.x1 && z > MAP.z0 && z < MAP.z1;
    const h = inside ? terrain.getHeight(x, z) - 12 : height(x, z) - (outside(x, z) ? 0 : 0.35); // tucked under the real edge
    pos.set([x, h, z], k * 3);
    const dry = fbm(x / 160 + 7, z / 160, 3, 5) * 0.5 + 0.5, wood = fbm(x / 210 - 3, z / 210 + 8, 3, 31) * 0.5 + 0.5, s = seaAt(x, z);
    tmp.copy(C.grass).lerp(C.dry, smooth(0.45, 0.85, dry)).lerp(C.bush, smooth(0.5, 0.68, wood) * 0.85).lerp(C.sand, smooth(0.35, 0.6, s));
    col.set([tmp.r, tmp.g, tmp.b], k * 3); surf[k * 4 + 1] = smooth(0.35, 0.6, s) * 255;
  }));
  for (let j = 0; j < Z.length - 1; j++) for (let i = 0; i < w - 1; i++) {
    const mx = (X[i] + X[i + 1]) / 2, mz = (Z[j] + Z[j + 1]) / 2, t = STEP * 1.01;
    if (mx > MAP.x0 + t && mx < MAP.x1 - t && mz > MAP.z0 + t && mz < MAP.z1 - t) continue; // the real map
    const a = j * w + i, b = a + 1, e = a + w, c = e + 1; idx.push(a, e, b, b, e, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('surf', new THREE.BufferAttribute(surf, 4)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, MAT.terrain); mesh.name = 'far-land'; parent.add(mesh);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(REACH * 2.4, REACH).rotateX(-Math.PI / 2).translate(815, WATER_Y - 0.02, MAP.z1 + REACH / 2), MAT.sea); sea.geometry.setAttribute('depth', new THREE.BufferAttribute(new Float32Array(sea.geometry.attributes.position.count).fill(12), 1)); sea.name = 'far-sea'; parent.add(sea);
  const regions = []; // other countries, far outside (dubai/dubaiWorld.js): { has, groundAt, waterAt }
  const region = (x, z) => { for (const r of regions) if (r.has(x, z)) return r; return null; };
  return {
    mesh, sea, height, hidden: false, addRegion(r) { regions.push(r); }, inRegion: (x, z) => !!region(x, z),
    groundAt: (x, z) => (outside(x, z) ? region(x, z)?.groundAt(x, z) ?? height(x, z) : null),
    /** Water level at a point, or null over land. */
    waterAt(x, z) { if (outside(x, z)) { const r = region(x, z); if (r) return r.waterAt(x, z); } if (outside(x, z)) return seaAt(x, z) > 0.55 ? WATER_Y : null; return terrain.waterAt?.(x, z) ?? null; },
    /** Nearest place inside the walls. */
    inside: (x, z) => ({ x: Math.min(MAP.x1 - 60, Math.max(MAP.x0 + 60, x)), z: Math.min(MAP.z1 - 60, Math.max(MAP.z0 + 60, z)) }),
    /** Only drawn when it can be seen. */
    update(cam) { const d = Math.min(cam.x - MAP.x0, MAP.x1 - cam.x, cam.z - MAP.z0, MAP.z1 - cam.z), up = cam.y - terrain.getHeight(cam.x, cam.z); mesh.visible = sea.visible = !this.hidden && (d < 260 || up > 12); },
  };
}
