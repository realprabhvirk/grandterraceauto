// Lakes and the river: the visible surface (one mesh made from the terrain grid, so every shoreline is exact), the bridges that
// carry roads across, and level queries. The channel itself is cut in terrain.js.
import * as THREE from 'three';
import { MAP, WATER_Y, BEACH } from './terrain.js';
import { WATER as C } from './waterConfig.js';
import { MAT } from '../art/materials.js';

/** Distance from (x, z) to the river's centre line and its half width there. */
export function riverAt(x, z, P = C.river.points) {
  let best = 1e9, w = 0;
  for (let i = 1; i < P.length; i++) { const [ax, az, aw] = P[i - 1], [bx, bz, bw] = P[i], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))), d = Math.hypot(x - ax - dx * t, z - az - dz * t); if (d < best) { best = d; w = aw + (bw - aw) * t; } }
  return { d: best, w };
}

/** Where roads cross the cut: decks that follow the road's own heights. Returned to the terrain so every height query agrees. */
export function riverDecks(roads) {
  const out = [];
  for (const r of roads) {
    const S = r.samples; let run = [];
    const flush = () => { if (run.length > 2) out.push(deck(r, run)); run = []; };
    for (const s of S) { const q = riverAt(s.x, s.z); if (q.d < q.w + C.river.bank + 7) run.push(s); else flush(); } flush();
  }
  return out;
}
function deck(road, S) {
  const half = 8.7, xs = S.map((s) => s.x), zs = S.map((s) => s.z), d = { road, samples: S, half, x0: Math.min(...xs) - half, x1: Math.max(...xs) + half, z0: Math.min(...zs) - half, z1: Math.max(...zs) + half };
  /** Deck height at (x, z), or null beside the bridge. */
  d.heightAt = (x, z) => {
    if (x < d.x0 || x > d.x1 || z < d.z0 || z > d.z1) return null;
    let bi = 0, bd = 1e9; for (let i = 0; i < S.length; i++) { const q = (S[i].x - x) ** 2 + (S[i].z - z) ** 2; if (q < bd) { bd = q; bi = i; } }
    const s = S[bi], along = (x - s.x) * s.tx + (z - s.z) * s.tz, side = Math.abs((x - s.x) * s.tz - (z - s.z) * s.tx); if (side > half) return null;
    const o = S[along > 0 ? Math.min(S.length - 1, bi + 1) : Math.max(0, bi - 1)], len = Math.hypot(o.x - s.x, o.z - s.z); if (len < 1e-6) return Math.abs(along) < 0.6 ? s.h : null; return s.h + (o.h - s.h) * Math.min(1, Math.abs(along) / len);
  };
  return d;
}

export function buildWater({ scene, terrain }) {
  const { cell, x0, z0, nx } = MAP, H = terrain.heights, vn = nx + 1, group = new THREE.Group(); group.name = 'fresh-water'; scene.add(group);
  const wet = (ix, iz) => H[iz * vn + ix] < WATER_Y; let cells = 0; const meshes = [];
  for (const L of C.lakes) {
    const pos = [], depth = [], idx = [], id = new Map(), i0 = Math.max(0, Math.floor((L.x0 - x0) / cell)), i1 = Math.min(nx - 1, Math.ceil((L.x1 - x0) / cell)), j0 = Math.max(0, Math.floor((L.z0 - z0) / cell)), j1 = Math.min(MAP.nz - 1, Math.ceil((L.z1 - z0) / cell));
    const v = (ix, iz) => { const k = iz * vn + ix; let q = id.get(k); if (q === undefined) { q = pos.length / 3; id.set(k, q); pos.push(x0 + ix * cell, WATER_Y, z0 + iz * cell); depth.push(WATER_Y - H[k]); } return q; };
    for (let iz = j0; iz < j1; iz++) for (let ix = i0; ix < i1; ix++) { if (!wet(ix, iz) && !wet(ix + 1, iz) && !wet(ix, iz + 1) && !wet(ix + 1, iz + 1)) continue; const a = v(ix, iz), b = v(ix + 1, iz), c = v(ix + 1, iz + 1), d = v(ix, iz + 1); idx.push(a, d, b, b, d, c); cells++; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('depth', new THREE.Float32BufferAttribute(depth, 1)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, MAT.water); m.name = `water-${L.id}`; m.receiveShadow = true; m.renderOrder = 2; group.add(m); meshes.push({ m, L, r: g.boundingSphere.radius, c: g.boundingSphere.center });
  }
  const inLake = (x, z) => C.lakes.some((L) => x >= L.x0 && x <= L.x1 && z >= L.z0 && z <= L.z1), inSea = (x, z) => z > 90 && x > BEACH.x0 - 185;
  /** Water level at a place inside the map, or null on dry land. */
  const levelAt = (terrain.waterAt = (x, z) => ((inLake(x, z) || inSea(x, z)) && terrain.bedHeight(x, z) < WATER_Y - 0.05 ? WATER_Y : null));
  return {
    group, cells, config: C, decks: terrain.decks, levelAt,
    /** Calls f(x, z, size) for every wet grid square (maps). */
    eachWet(f) { for (const [bx0, bz0, bx1, bz1] of [...C.lakes.map((l) => [l.x0, l.z0, l.x1, l.z1]), [BEACH.x0 - 180, 92, MAP.x1, MAP.z1]]) for (let x = Math.max(MAP.x0, bx0); x < Math.min(bx1, MAP.x1); x += cell) for (let z = Math.max(MAP.z0, bz0); z < Math.min(bz1, MAP.z1); z += cell) if (levelAt(x + cell / 2, z + cell / 2) != null) f(x, z, cell); },
    update(eye, far) { for (const q of meshes) q.m.visible = Math.hypot(q.c.x - eye.x, q.c.z - eye.z) < far + q.r; },
  };
}
