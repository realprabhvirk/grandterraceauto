// Open land is never bare: wild grass and drifts of flowers appear around the camera wherever nobody has built, mown, farmed or paved.
// Which plant stands where is worked out from the place itself (seeded), so walking away and back finds the same flowers. Woods and
// shrubs on the wider hills are fixed instances with solid trunks.
import * as THREE from 'three';
import { modelGeometry, setLod } from '../art/assets.js';
import { MAT } from '../art/materials.js';
import { MAP, WATER_Y, BEACH } from './terrain.js';
import { GROUNDS as C, KEPT } from './groundsConfig.js';
import { fbm } from '../utils/noise.js';
import { makeRng } from '../utils/rng.js';
import { PALETTE } from '../art/palette.js';
import { plantTree, plantSmall } from './plants.js';

const hash = (i, j, k) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(k, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

/** Coarse yes / no map of open land (5 m squares). */
export function buildOpenLand({ terrain, colliders, farms, sites }) {
  const S = 5, w = Math.ceil((MAP.x1 - MAP.x0) / S), h = Math.ceil((MAP.z1 - MAP.z0) / S), open = new Uint8Array(w * h), vn = MAP.nx + 1;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const k = Math.min(MAP.nz, Math.round(((j + 0.5) * S) / MAP.cell)) * vn + Math.min(MAP.nx, Math.round(((i + 0.5) * S) / MAP.cell)); open[j * w + i] = terrain.roadDist[k] > C.meadow.clearRoad && terrain.heights[k] > WATER_Y + 1.2 && terrain.lotMask[k] < 0.35 ? 1 : 0; }
  const shut = (x0, x1, z0, z1) => { for (let j = Math.max(0, Math.floor((z0 - MAP.z0) / S)); j <= Math.min(h - 1, Math.floor((z1 - MAP.z0) / S)); j++) for (let i = Math.max(0, Math.floor((x0 - MAP.x0) / S)); i <= Math.min(w - 1, Math.floor((x1 - MAP.x0) / S)); i++) open[j * w + i] = 0; };
  // Graded farm land counts as "lots": the paddocks and headlands between the crops are open again.
  for (const s of sites) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = MAP.x0 + (i + 0.5) * S, z = MAP.z0 + (j + 0.5) * S; if (Math.abs(x - s.x) < s.hw + 42 && Math.abs(z - s.z) < s.hd + 42) { const k = Math.min(MAP.nz, Math.round(((j + 0.5) * S) / MAP.cell)) * vn + Math.min(MAP.nx, Math.round(((i + 0.5) * S) / MAP.cell)); if (terrain.roadDist[k] > C.meadow.clearRoad && terrain.heights[k] > WATER_Y + 1.2) open[j * w + i] = 1; } }
  for (const k of KEPT) shut(k.x0, k.x1, k.z0, k.z1);
  for (const f of farms) { for (const b of f.config.fields) shut(b.x0 - 1.5, b.x1 + 1.5, b.z0 - 1.5, b.z1 + 1.5); const o = f.config.orchard; shut(o.x0, o.x1, o.z0, o.z1); for (const [k, m] of [['house', 13], ['barn', 16], ['shed', 17], ['silo', 7], ['tank', 6]]) { const p = f.config[k]; shut(p.x - m, p.x + m, p.z - m, p.z + m); } if (f.config.shop) shut(f.config.shop.x - 14, f.config.shop.x + 14, f.config.shop.z - 14, f.config.shop.z + 14); }
  for (const c of colliders) if (c.hx * c.hz > 0.6 && c.hy > 0.3 && c.hx < 60 && c.hz < 60) { const r = Math.max(c.hx, c.hz) + 1; if (Math.max(c.hx, c.hz) > 12 && Math.min(c.hx, c.hz) < 1) continue; shut(c.x - r, c.x + r, c.z - r, c.z + r); }
  return { S, w, h, open, at: (x, z) => { const i = Math.floor((x - MAP.x0) / S), j = Math.floor((z - MAP.z0) / S); return i >= 0 && j >= 0 && i < w && j < h && open[j * w + i] === 1; } };
}

/** Woods and scrub on the open hills: permanent, with trunks you can hit. */
export function plantWoods({ land, terrain }) {
  const rng = makeRng(C.woods.seed), trunks = [], G = PALETTE.tree; let shrubs = 0;
  for (let n = 0; n < 60000 && (trunks.length < C.woods.trees || shrubs < C.woods.shrubs); n++) {
    const x = rng.range(MAP.x0 + 45, MAP.x1 - 60), z = rng.range(MAP.z0 + 12, MAP.z1 - 8); if (!land.at(x, z) || !land.at(x + 4, z) || !land.at(x, z + 4)) continue; const wood = fbm(x / 95 + 31, z / 95 - 8, 3, 61); if (wood < 0.02 && !rng.chance(0.06)) continue;
    const y = terrain.getHeight(x, z); if (trunks.length < C.woods.trees && rng.chance(0.5)) { if (trunks.some((t) => Math.hypot(t.x - x, t.z - z) < 4.5)) continue; const r = rng.next(), kind = r < 0.6 ? 'gum' : r < 0.82 ? 'shade' : 'pine', s = rng.range(0.85, 1.5) * (kind === 'gum' ? 0.95 : 1); plantTree(kind, x, y - 0.08, z, { scale: s, rot: rng.range(0, 6.28), tint: kind === 'pine' ? rng.pick(G.pine) : rng.pick(G.leaves) }); trunks.push({ x, y, z, r: 0.25 * s, h: 2.6 * s }); }
    else if (shrubs < C.woods.shrubs) { shrubs++; plantSmall(rng.chance(0.3) ? 'shrub.bloom' : 'shrub', x, y - 0.06, z, { scale: rng.range(0.6, 1.3), rot: rng.range(0, 6.28), tint: rng.pick(G.leaves), bloom: rng.pick(C.bloom) }); }
  }
  return { trunks, shrubs };
}

export function createMeadow({ scene, terrain, land }) {
  const M = C.meadow, R = Math.ceil(M.radius / M.cell), CAP = [120, 700, 2600], kinds = ['meadow.flowers', 'meadow.tall'].map((id) => [0, 1, 2].map((l) => { const g = modelGeometry(id, { paint: '#ffffff' }); setLod(g, l); const m = new THREE.InstancedMesh(g, MAT.instancedPaint, CAP[l]); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, new THREE.Color('#fff')); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; m.name = `${id}-${l}`; scene.add(m); return m; }));
  const last = { x: 1e9, z: 1e9, dx: 0, dz: 0 }, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _d = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), tints = C.bloom.map((c) => new THREE.Color(c)), white = new THREE.Color('#fff'), st = { drawn: 0, rebuilds: 0 };
  return {
    st, land, kinds,
    update(camera) {
      camera.getWorldPosition(_p); camera.getWorldDirection(_d); const cx = _p.x, cz = _p.z, high = _p.y - terrain.bedHeight(cx, cz); const show = high < 90 && cx > MAP.x0 - 100 && cx < MAP.x1 + 100;
      if (!show) { if (st.drawn) { for (const k of kinds) for (const m of k) { m.count = 0; m.visible = false; } st.drawn = 0; last.x = 1e9; } return; }
      if (Math.hypot(cx - last.x, cz - last.z) < M.step && _d.x * last.dx + _d.z * last.dz > 0.93) return; last.x = cx; last.z = cz; const dl = Math.hypot(_d.x, _d.z) || 1; last.dx = _d.x / dl; last.dz = _d.z / dl; st.rebuilds++; st.drawn = 0;
      for (const k of kinds) for (const m of k) m.count = 0; const ci = Math.round(cx / M.cell), cj = Math.round(cz / M.cell);
      for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
        const gi = ci + i, gj = cj + j, x = (gi + hash(gi, gj, 1) - 0.5) * M.cell, z = (gj + hash(gi, gj, 2) - 0.5) * M.cell, dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz, high * 0.6); if (d > M.radius) continue; if (d > 9 && dx * last.dx + dz * last.dz < -4 - d * 0.25) continue; // behind us
        if (!land.at(x, z)) continue; const drift = fbm(x / 46 + 5, z / 46 - 3, 2, 71), r = hash(gi, gj, 3), flowers = drift > 0.02 ? r < 0.86 : r < 0.12; if (!flowers && r > 0.6 + drift) continue; // glades of plain grass between the drifts
        const l = d < M.near ? 0 : d < M.mid ? 1 : 2, m = kinds[flowers ? 0 : 1][l]; if (m.count >= CAP[l]) continue; const s = 0.85 + hash(gi, gj, 4) * 0.5, fade = Math.min(1, (M.radius - d) / 20); _m.compose(_p.set(x, terrain.bedHeight(x, z) - 0.03, z), _q.setFromAxisAngle(UP, hash(gi, gj, 5) * 6.28), _s.set(s, s * (0.35 + 0.65 * fade), s)); m.setMatrixAt(m.count, _m);
        const pick = Math.floor((fbm(x / 130 - 9, z / 130 + 4, 2, 72) * 0.5 + 0.5) * 9.7 + (hash(gi, gj, 6) < 0.16 ? 2 : 0)) % tints.length; m.setColorAt(m.count++, flowers ? tints[(pick + tints.length) % tints.length] : white); st.drawn++;
      }
      for (const k of kinds) for (const m of k) { m.visible = m.count > 0; if (m.visible) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, m.count * 16); m.instanceMatrix.needsUpdate = true; m.instanceColor.clearUpdateRanges(); m.instanceColor.addUpdateRange(0, m.count * 3); m.instanceColor.needsUpdate = true; } }
    },
  };
}
