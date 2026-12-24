// Terrain: gentle hills from seeded noise, then flattened under roads (exactly road
// height across the whole road corridor) and under house lots. The same height grid
// drives the render mesh, getHeight() (triangle-exact) and the Rapier heightfield.
import * as THREE from 'three';
import { fbm } from '../utils/noise.js';
import { PALETTE } from '../art/palette.js';
import { MAT } from '../art/materials.js';
import { AP } from '../airport/airportPlan.js';
import { RURAL } from '../rural/ruralConfig.js';

// Rectangular grid: the suburb (+-300) plus Terrace Town Centre to the east.
export const MAP = { x0: RURAL.west, z0: -800, cell: 2.5, nx: 1024, nz: 440 }; // Western outer zone; old east/north/south bounds preserved.
MAP.x1 = MAP.x0 + MAP.nx * MAP.cell; MAP.z1 = MAP.z0 + MAP.nz * MAP.cell;
MAP.cx = (MAP.x0 + MAP.x1) / 2; MAP.cz = (MAP.z0 + MAP.z1) / 2;

// Terrace Town Centre: a flat graded district east of the end of Grand Terrace.
export const TOWN = { h: -4.4, x0: 300, x1: 1000, z0: -245, z1: 75, margin: 34 };
export const NORTHGATE = { x0: 305, x1: 1000, z0: -505, z1: -240 }; // Northgate + Industrial, graded flat at TOWN.h
const LINK = { x0: 200, x1: 320, z0: -125, z1: -45 }; // valley between the suburb and town
/** Terrace Beach (south of downtown): promenade at town level, a 1.2 m sea wall, sand at 1:20
 *  down to the water (WATER_Y) and on under it. Blends into the hills over 30 m at x0 / x1. */
export const BEACH = { x0: 625, x1: 1000, prom: 66, wall: 68.5, slope: 1 / 20, floor: -11.5, blend: 30 };
export const WATER_Y = -8.0;
export function beachHeight(z) {
  if (z <= BEACH.prom) return TOWN.h;
  if (z <= BEACH.wall) return TOWN.h - 1.2 * smoothstep(BEACH.prom, BEACH.wall, z);
  return Math.max(BEACH.floor, TOWN.h - 1.2 - (z - BEACH.wall) * BEACH.slope);
}

// Corridor flat half-width measured from a road centreline (asphalt + curb + verge +
// footpath + a little). Beyond it the terrain eases back to natural over BLEND metres.
export const CORRIDOR = { flat: 8.2, blend: 18 };

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Metres outside the built-up basin (suburb, link valley, town, beach, Northgate, airport): there the land rises into hills. */
export function outskirts(x, z) {
  const out = (b, m) => Math.max(b.x0 - m - x, x - b.x1 - m, b.z0 - m - z, z - b.z1 - m);
  return Math.min(Math.max(Math.abs(x), Math.abs(z)) - 220, out(LINK, 0), out(TOWN, 20), out({ x0: BEACH.x0 - 10, x1: BEACH.x1 + 10, z0: 40, z1: 400 }, 0), out(NORTHGATE, 20), out(AP.site, 20));
}

/** Natural (pre-flattening) ground height. */
export function naturalHeight(x, z) {
  let h = 13 * fbm(x / 240 + 3.1, z / 240 - 1.7, 4, 3);
  h += 2.2 * fbm(x / 60, z / 60, 3, 11);
  h += 0.018 * (z - x); // slight fall toward the north-west: views over the valley
  const outerHeight = h;
  // Rise at the edge of the playable area (suburb, link valley, town) so the world reads
  // as a valley, not a cliff. Inside the suburb this is exactly the original +-220 rule.
  const d = outskirts(x, z);
  if (d > 0) { // Rises quickly at first, then rounds off into wooded hills instead of a straight-sided mountain
    const up = (d / 80) ** 2 * 28, w = smoothstep(20, 90, up);
    const tv = 1 - smoothstep(26, 120, Math.hypot(x - 440, z - 232)); // the TV tower's hill keeps its first shape: it was built there
    h += up <= 34 ? up : (34 + 46 * (1 - Math.exp(-(up - 34) / 46))) * (1 - tv) + up * tv;
    h += (1 - tv) * w * (16 * fbm(x / 150 - 6.2, z / 150 + 2.9, 4, 41) + 4 * fbm(x / 38, z / 38, 2, 42));
  }
  // The town itself is graded flat.
  const dx = Math.max(TOWN.x0 - x, 0, x - TOWN.x1), dz = Math.max(TOWN.z0 - z, 0, z - TOWN.z1);
  const w = 1 - smoothstep(0, TOWN.margin, Math.hypot(dx, dz));
  if (w > 0) h = h * (1 - w) + TOWN.h * w;
  {
    const nx = Math.max(NORTHGATE.x0 - x, 0, x - NORTHGATE.x1), nz = Math.max(NORTHGATE.z0 - z, 0, z - NORTHGATE.z1);
    const wn = 1 - smoothstep(0, TOWN.margin, Math.hypot(nx, nz));
    if (wn > 0) h = h * (1 - wn) + TOWN.h * wn;
  }
  { // Terrace Airport: graded flat (Phase 6.1)
    const S = AP.site, ax = Math.max(S.x0 - x, 0, x - S.x1), az = Math.max(S.z0 - z, 0, z - S.z1);
    const wa = 1 - smoothstep(0, TOWN.margin, Math.hypot(ax, az));
    if (wa > 0) h = h * (1 - wa) + AP.h * wa;
  }
  // The beach wins south of the ring road.
  if (z > 50) {
    const ox = Math.max(BEACH.x0 - x, 0, x - BEACH.x1);
    const wb = 1 - smoothstep(0, BEACH.blend, ox);
    if (wb > 0) h = h * (1 - wb) + beachHeight(z) * wb;
  }
  // The former west edge must not grow quadratically into mountains across the extension.
  // Keep every old-map height unchanged; blend to gentle natural hills only outside it.
  if (x < RURAL.oldWest) h += (outerHeight - h) * smoothstep(0, RURAL.edgeBlend, RURAL.oldWest - x);
  return h;
}

export class Terrain {
  /**
   * @param {object} opts
   * @param {Array} opts.roads   [{ samples:[{x,z,h}], halfW }]
   * @param {Array} opts.pads    [{ x, z, r, h }]  circular flat areas (cul-de-sac ends)
   * @param {Array} opts.lots    [{ x, z, rot, hw, hd, h, fall }] oriented flat house pads
   */
  constructor({ roads = [], pads = [], lots = [], depressions = [], grades = [], river = null, decks = [] } = {}) {
    const { nx, nz, cell, x0, z0 } = MAP;
    const vn = nx + 1, vz = nz + 1, N = vn * vz;
    this.vn = vn; this.vz = vz;
    const H = (this.heights = new Float32Array(N));
    const roadDist = (this.roadDist = new Float32Array(N).fill(1e9));
    const roadH = new Float32Array(N);
    const lotMask = (this.lotMask = new Float32Array(N));

    for (let iz = 0; iz < vz; iz++) {
      for (let ix = 0; ix < vn; ix++) {
        H[iz * vn + ix] = naturalHeight(x0 + ix * cell, z0 + iz * cell);
      }
    }

    // --- Stamp road centreline distance + height into the grid -------------------
    const R = CORRIDOR.flat + CORRIDOR.blend;
    const stamp = (px, pz, ph, offset, radius) => {
      const r = radius + R;
      const ix0 = Math.max(0, Math.floor((px - r - x0) / cell));
      const ix1 = Math.min(nx, Math.ceil((px + r - x0) / cell));
      const iz0 = Math.max(0, Math.floor((pz - r - z0) / cell));
      const iz1 = Math.min(nz, Math.ceil((pz + r - z0) / cell));
      for (let iz = iz0; iz <= iz1; iz++) {
        const z = z0 + iz * cell;
        for (let ix = ix0; ix <= ix1; ix++) {
          const x = x0 + ix * cell;
          const d = Math.hypot(x - px, z - pz) - offset;
          const k = iz * vn + ix;
          if (d < roadDist[k]) {
            roadDist[k] = d;
            roadH[k] = ph;
          }
        }
      }
    };
    for (const road of roads) for (const s of road.samples) stamp(s.x, s.z, s.h, 0, 0);
    // Pads: treat as a road whose "centreline" is a disc of radius r - halfW.
    for (const p of pads) stamp(p.x, p.z, p.h, Math.max(0, p.r - 3.6), p.r);

    // --- Roads: exact road height inside the corridor, eased outside ---------------
    for (let k = 0; k < N; k++) {
      const d = roadDist[k];
      if (d > R) continue;
      const w = 1 - smoothstep(CORRIDOR.flat, R, d);
      H[k] = H[k] * (1 - w) + roadH[k] * w;
    }

    // --- Lot pads win over the road blend (house footprints stay perfectly flat),
    //     but never inside the road corridor itself. -------------------------------
    for (const lot of lots) {
      const c = Math.cos(lot.rot), s = Math.sin(lot.rot);
      const fall = lot.fall ?? 6;
      const ext = Math.hypot(lot.hw, lot.hd) + fall;
      const ix0 = Math.max(0, Math.floor((lot.x - ext - x0) / cell));
      const ix1 = Math.min(nx, Math.ceil((lot.x + ext - x0) / cell));
      const iz0 = Math.max(0, Math.floor((lot.z - ext - z0) / cell));
      const iz1 = Math.min(nz, Math.ceil((lot.z + ext - z0) / cell));
      for (let iz = iz0; iz <= iz1; iz++) {
        for (let ix = ix0; ix <= ix1; ix++) {
          const dx = x0 + ix * cell - lot.x, dz = z0 + iz * cell - lot.z;
          // Into lot-local space (lot faces +Z local).
          const lx = dx * c - dz * s, lz = dx * s + dz * c;
          const ox = Math.max(0, Math.abs(lx) - lot.hw);
          const oz = Math.max(0, Math.abs(lz) - lot.hd);
          const k = iz * vn + ix;
          const core = smoothstep(CORRIDOR.flat, CORRIDOR.flat + 1.5, roadDist[k]);
          const w = (1 - smoothstep(0, fall, Math.hypot(ox, oz))) * core;
          if (w > lotMask[k]) {
            lotMask[k] = w;
            H[k] = H[k] * (1 - w) + lot.h * w; // lots never overlap meaningfully
          }
        }
      }
    }

    // Explicit pedestrian ramp planes; bounded side blends and unchanged public road cores.
    for(const g of grades){
      const ix0=Math.max(0,Math.floor((g.x0-g.fall-x0)/cell)),ix1=Math.min(nx,Math.ceil((g.x1+g.fall-x0)/cell));
      const iz0=Math.max(0,Math.floor((g.z0-g.fall-z0)/cell)),iz1=Math.min(nz,Math.ceil((g.z1+g.fall-z0)/cell));
      for(let iz=iz0;iz<=iz1;iz++)for(let ix=ix0;ix<=ix1;ix++){
        const x=x0+ix*cell,z=z0+iz*cell,k=iz*vn+ix,dx=Math.max(g.x0-x,0,x-g.x1),dz=Math.max(g.z0-z,0,z-g.z1);
        const w=(1-smoothstep(0,g.fall,Math.hypot(dx,dz)))*smoothstep(CORRIDOR.flat,CORRIDOR.flat+1.5,roadDist[k]);
        if(w>0){const t=Math.max(0,Math.min(1,(x-g.x0)/(g.x1-g.x0))),h=g.h0+(g.h1-g.h0)*t;H[k]+=(h-H[k])*w;}
      }
    }

    // Shallow farm dams inside already-graded land. Roads always win; shared H drives physics.
    for (const p of depressions) {
      const ix0=Math.max(0,Math.floor((p.x-p.hw-p.fall-x0)/cell)),ix1=Math.min(nx,Math.ceil((p.x+p.hw+p.fall-x0)/cell));
      const iz0=Math.max(0,Math.floor((p.z-p.hd-p.fall-z0)/cell)),iz1=Math.min(nz,Math.ceil((p.z+p.hd+p.fall-z0)/cell));
      for(let iz=iz0;iz<=iz1;iz++)for(let ix=ix0;ix<=ix1;ix++){
        const k=iz*vn+ix;if(roadDist[k]<R)continue;
        const dx=Math.max(0,Math.abs(x0+ix*cell-p.x)-p.hw),dz=Math.max(0,Math.abs(z0+iz*cell-p.z)-p.hd),w=1-smoothstep(0,p.fall,Math.hypot(dx,dz));
        H[k]+=(p.h-H[k])*w;
      }
    }
    // The river goes through everything, road corridors too: bridges (this.decks, world/water.js) carry those.
    if (river) {
      const B = river.bank, xs = river.points.map((p) => p[0]), zs = river.points.map((p) => p[1]), m = B + 12;
      const ix0 = Math.max(0, Math.floor((Math.min(...xs) - m - x0) / cell)), ix1 = Math.min(nx, Math.ceil((Math.max(...xs) + m - x0) / cell)), iz0 = Math.max(0, Math.floor((Math.min(...zs) - m - z0) / cell)), iz1 = Math.min(nz, Math.ceil((Math.max(...zs) + m - z0) / cell));
      for (let iz = iz0; iz <= iz1; iz++) for (let ix = ix0; ix <= ix1; ix++) { const q = river.at(x0 + ix * cell, z0 + iz * cell), k = iz * vn + ix, w = 1 - smoothstep(0, B, q.d - q.w); if (w > 0) { const bed = river.bed + 1.6 * Math.min(1, q.d / q.w) ** 2; if (H[k] > bed) { H[k] += (bed - H[k]) * w; if (w > 0.02) roadDist[k] = Math.max(roadDist[k], 60 * w); } } }
    }
    this.decks = decks;
    this.mesh = this._buildMesh();
  }

  /** Height for a vehicle near y: the bridge deck if (x, z) is on one and we're up there, else the ground. */
  driveHeight(x, z, nearY = -1e9) {
    const g = this.getHeight(x, z);
    for (const b of this.bridges || []) if (x >= b.x0 && x <= b.x1 && z >= b.z0 && z <= b.z1 && nearY > b.y - 2.5) return b.y;
    return g;
  }

  /** What you stand on: a river bridge if there is one here, else the ground. */
  getHeight(x, z) {
    for (const d of this.decks) if (x > d.x0 && x < d.x1 && z > d.z0 && z < d.z1) { const h = d.heightAt(x, z); if (h !== null) return h; }
    return this.bedHeight(x, z);
  }

  /** Height exactly matching the rendered triangles (the river bed under a bridge). */
  bedHeight(x, z) {
    const { nx, nz, cell, x0, z0 } = MAP;
    const vn = this.vn;
    let fx = (x - x0) / cell, fz = (z - z0) / cell;
    fx = Math.min(nx - 1e-4, Math.max(0, fx));
    fz = Math.min(nz - 1e-4, Math.max(0, fz));
    const ix = Math.floor(fx), iz = Math.floor(fz);
    const tx = fx - ix, tz = fz - iz;
    const H = this.heights;
    const a = H[iz * vn + ix], b = H[iz * vn + ix + 1];
    const c = H[(iz + 1) * vn + ix + 1], d = H[(iz + 1) * vn + ix];
    // Same split as Rapier's heightfield (anti-diagonal b-d), verified by ray-cast probe.
    return tx + tz <= 1 ? a + (b - a) * tx + (d - a) * tz : c + (d - c) * (1 - tx) + (b - c) * (1 - tz);
  }

  /** Heights in Rapier's layout: index = ix * (nz + 1) + iz. */
  rapierHeights() {
    const vn = this.vn, vz = this.vz;
    const out = new Float32Array(vn * vz);
    for (let ix = 0; ix < vn; ix++) for (let iz = 0; iz < vz; iz++) out[ix * vz + iz] = this.heights[iz * vn + ix];
    return out;
  }

  _buildMesh() {
    const group = new THREE.Group(); group.name = 'terrain';
    this.chunks = [];
    const size = RURAL.terrainChunkCells;
    for (let iz = 0; iz < MAP.nz; iz += size) for (let ix = 0; ix < MAP.nx; ix += size) {
      const x1 = Math.min(MAP.nx, ix + size), z1 = Math.min(MAP.nz, iz + size);
      const mesh = this._buildPart(ix, iz, x1, z1);
      group.add(mesh);
      this.chunks.push({ mesh, x: MAP.x0 + (ix + x1) * MAP.cell / 2, z: MAP.z0 + (iz + z1) * MAP.cell / 2, r: Math.hypot(x1 - ix, z1 - iz) * MAP.cell / 2 });
    }
    this.triangleCount = MAP.nx * MAP.nz * 2;
    return group;
  }

  updateVisibility(focus, distance) {
    for (const c of this.chunks) c.mesh.visible = Math.hypot(focus.x - c.x, focus.z - c.z) <= distance + c.r;
  }

  /** One chunk: shared vertices with normals from the full height grid, so chunk edges never show. */
  _buildPart(ix0, iz0, ix1, iz1) {
    const { nx, nz, cell, x0, z0 } = MAP;
    const vn = this.vn, H = this.heights;
    const w = ix1 - ix0 + 1, d = iz1 - iz0 + 1, n = w * d;
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), surf = new Uint8Array(n * 4);
    const P = PALETTE.ground;
    const C = (this._colours ||= {
      grass: new THREE.Color(P.grass), dry: new THREE.Color(P.grassDry), dark: new THREE.Color(P.grassDark), lawn: new THREE.Color(P.lawn),
      verge: new THREE.Color(P.verge), bank: new THREE.Color(P.bank), bush: new THREE.Color(P.bush), sand: new THREE.Color('#e6d3a3'), wet: new THREE.Color('#bfa877'), seabed: new THREE.Color('#7f9a8c'),
    });
    const tmp = new THREE.Color();
    for (let j = 0, v = 0; j < d; j++) for (let i = 0; i < w; i++, v++) {
      const ix = ix0 + i, iz = iz0 + j, k = iz * vn + ix, x = x0 + ix * cell, z = z0 + iz * cell, h = H[k];
      const l = H[ix > 0 ? k - 1 : k], r = H[ix < nx ? k + 1 : k], u = H[iz > 0 ? k - vn : k], b = H[iz < nz ? k + vn : k];
      const gx = (r - l) / (cell * (ix > 0 && ix < nx ? 2 : 1)), gz = (b - u) / (cell * (iz > 0 && iz < nz ? 2 : 1));
      const nl = 1 / Math.hypot(gx, 1, gz), slope = Math.hypot(gx, gz);
      pos[v * 3] = x; pos[v * 3 + 1] = h; pos[v * 3 + 2] = z;
      nor[v * 3] = -gx * nl; nor[v * 3 + 1] = nl; nor[v * 3 + 2] = -gz * nl;

      const dryness = fbm(x / 90 + 7, z / 90, 3, 5) * 0.5 + 0.5;
      const dark = fbm(x / 25, z / 25 + 4, 2, 8) * 0.5 + 0.5;
      tmp.copy(C.grass).lerp(C.dry, smoothstep(0.45, 0.85, dryness)).lerp(C.dark, smoothstep(0.6, 0.9, dark) * 0.6);
      tmp.lerp(C.lawn, smoothstep(0.3, 0.9, this.lotMask[k]));
      if (this.roadDist[k] < CORRIDOR.flat + 0.5) tmp.lerp(C.verge, 0.85);
      let soil = smoothstep(0.3, 0.75, slope), sand = 0;
      tmp.lerp(C.bush, smoothstep(0.12, 0.34, slope) * 0.75 * smoothstep(26, 60, this.roadDist[k]));
      tmp.lerp(C.bank, soil * 0.85);
      // Lake and river shores: a strip of wet sand, dark mud below the surface.
      if (h < WATER_Y + 1.1 && z < 200 && !(z > BEACH.prom && x > BEACH.x0 - BEACH.blend)) { const s = 1 - smoothstep(WATER_Y + 0.35, WATER_Y + 1.1, h); tmp.lerp(C.wet, s * 0.8); tmp.lerp(C.seabed, smoothstep(WATER_Y - 0.4, WATER_Y - 2.2, h) * 0.8); sand = s * 0.85; soil *= 1 - s; }
      // Terrace Beach: dry sand -> wet sand at the waterline -> sea bed under the water.
      if (z > BEACH.prom + 1.5 && x > BEACH.x0 - BEACH.blend && x < BEACH.x1 + BEACH.blend) {
        sand = 1 - smoothstep(0, BEACH.blend, Math.max(BEACH.x0 - x, 0, x - BEACH.x1));
        tmp.lerp(C.sand, sand);
        if (h < WATER_Y + 0.6) tmp.lerp(C.wet, smoothstep(WATER_Y + 0.6, WATER_Y - 0.2, h) * sand);
        if (h < WATER_Y - 0.5) tmp.lerp(C.seabed, smoothstep(WATER_Y - 0.5, WATER_Y - 2.5, h) * sand);
        soil *= 1 - sand;
      }
      col[v * 3] = tmp.r; col[v * 3 + 1] = tmp.g; col[v * 3 + 2] = tmp.b;
      surf[v * 4] = soil * 255; surf[v * 4 + 1] = sand * 255;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('surf', new THREE.BufferAttribute(surf, 4));
    geo.setIndex(this._gridIndex(w, d));
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, MAT.terrain);
    mesh.receiveShadow = true;
    mesh.name = 'terrain';
    return mesh;
  }

  /** Triangles (a, d, b) then (b, d, c): split along b-d exactly like Rapier's heightfield. Shared per chunk size. */
  _gridIndex(w, d) {
    const key = `${w}x${d}`, cache = (this._indices ||= {});
    if (cache[key]) return cache[key];
    const idx = new (w * d > 65535 ? Uint32Array : Uint16Array)((w - 1) * (d - 1) * 6);
    let p = 0;
    for (let j = 0; j < d - 1; j++) for (let i = 0; i < w - 1; i++) {
      const a = j * w + i, b = a + 1, e = a + w, c = e + 1;
      idx[p++] = a; idx[p++] = e; idx[p++] = b; idx[p++] = b; idx[p++] = e; idx[p++] = c;
    }
    return (cache[key] = new THREE.BufferAttribute(idx, 1));
  }
}
