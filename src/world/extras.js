// The small things between the big ones: fences and stalls along the country roads, hay, rocks and fallen logs on the open land, cafe
// tables and flags on City Plaza, surfboards and towels on the beach, barbecues, skips, bicycles. Only free ground is used: open land
// from the meadow map, clear of roads, trees and anything solid. Fence panels break like street signs when a car hits them.
import { EXTRAS as C } from './extrasConfig.js';
import { ModelSet, place } from './scatter.js';
import { beachHeight, WATER_Y, BEACH } from './terrain.js';
import { T } from '../town/townPlan.js';
import { PIER } from '../districts/beach.js';
import { modelGeometry } from '../art/assets.js';
import { MAT } from '../art/materials.js';
import { PALETTE } from '../art/palette.js';
import { RESPRAY } from '../vehicles/respray.js';
import { STUNT } from '../vehicles/stuntConfig.js';
import { makeRng } from '../utils/rng.js';
import * as THREE from 'three';

export function buildExtras({ parent, town, rural, land, terrain, colliders, trunks }) {
  const rng = makeRng(C.seed), out = { colliders: [], breakables: [], npcSpots: [], refused: [], stats: {} }, count = (k, n = 1) => { out.stats[k] = (out.stats[k] || 0) + n; };
  const H = (x, z) => terrain.getHeight(x, z), fall = (x, z, r = 3) => Math.max(...[[r, 0], [-r, 0], [0, r], [0, -r]].map(([a, b]) => Math.abs(H(x + a, z + b) - H(x, z))));
  // Everything solid in 20 m squares, so asking "is this spot free" stays quick.
  const grid = new Map(), S = 20, key = (x, z) => `${Math.floor(x / S)},${Math.floor(z / S)}`;
  const note = (x, z, hx, hz, rot = 0) => { const s = Math.abs(Math.sin(rot)), k = Math.abs(Math.cos(rot)), a = hx * k + hz * s, b = hx * s + hz * k; if (Math.max(a, b) > 200) return; const q = { x, z, a, b }; for (let i = Math.floor((x - a - 2) / S); i <= Math.floor((x + a + 2) / S); i++) for (let j = Math.floor((z - b - 2) / S); j <= Math.floor((z + b + 2) / S); j++) { const n = `${i},${j}`; if (!grid.has(n)) grid.set(n, []); grid.get(n).push(q); } };
  for (const c of colliders) { const r = c.radius ?? null; if (c.shape === 'convex' || c.tag === 'terrain') continue; note(c.x, c.z, r ?? c.hx, r ?? c.hz, c.rot || 0); } for (const t of trunks) note(t.x, t.z, t.r, t.r);
  const free = (x, z, r) => { for (const q of grid.get(key(x, z)) || []) if (Math.abs(q.x - x) < q.a + r && Math.abs(q.z - z) < q.b + r) return false; return true; };
  const solid = (x, y, z, hx, hy, hz, rot = 0) => { out.colliders.push({ x, y: y + hy, z, hx, hy, hz, rot, tag: 'prop', owner: 'extras' }); note(x, z, hx, hz, rot); };
  /** Stand a model with a solid of half size [hx, hy, hz]; refuses (and remembers) a spot that is taken. */
  const stand = (kind, id, x, y, z, rot, half, { scale = 1, colours, force = false } = {}) => {
    if (half && !force && !free(x, z, Math.min(half[0], half[2]))) { out.refused.push([id, Math.round(x), Math.round(z)]); return false; }
    place(id, x, y, z, { rot, scale, colours }); if (half) solid(x, y, z, half[0] * scale, half[1] * scale, half[2] * scale, rot); count(kind); return true;
  };

  // ---- Country roads: post and rail fences -------------------------------------------------------------
  { const F = C.fence, set = new ModelSet('ex.rail'), items = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
    const line = (r) => [r.samples[0], r.samples.at(-1)], near = (x, z, self) => rural.roads.some((o) => { if (o === self) return false; const [a, b] = line(o); return x > Math.min(a.x, b.x) - o.halfW - 3 && x < Math.max(a.x, b.x) + o.halfW + 3 && z > Math.min(a.z, b.z) - o.halfW - 3 && z < Math.max(a.z, b.z) + o.halfW + 3; });
    for (const r of rural.roads) { if (r.base) continue; const [a, b] = line(r), up = a.x === b.x, len = r.length, tx = (b.x - a.x) / len, tz = (b.z - a.z) / len;
      for (const side of [-1, 1]) { let left = rng.int(...F.run), gap = 0; for (let s = 6; s < len - 6; s += F.step) {
        if (gap > 0) { gap--; if (!gap) left = rng.int(...F.run); continue; } if (--left <= 0) gap = rng.int(...F.gap);
        const x = a.x + tx * s - tz * side * (r.halfW + F.off), z = a.z + tz * s + tx * side * (r.halfW + F.off), dx = Math.abs(tx) * F.step / 2, dz = Math.abs(tz) * F.step / 2, y0 = H(x - dx, z - dz), y1 = H(x + dx, z + dz);
        if (Math.abs(y1 - y0) > F.maxStep || x > 300 && x < 1000 && z > -245 && z < 75 || near(x, z, r) || !free(x, z, 1.7) || H(x, z) < WATER_Y + 0.4 || !land.at(x + tz * side * -3, z + tx * side * 3)) continue;
        const y = (y0 + y1) / 2 - 0.03, rot = up ? Math.PI / 2 : 0; e.set(0, rot, Math.asin((up ? y0 - y1 : y1 - y0) / F.step), 'YXZ'); set.add(m.compose(p.set(x, y, z), q.setFromEuler(e), one)); items.push({ x, y, z, rot });
      } } }
    out.breakables.push({ name: 'countryFence', meshes: [{ mesh: set, mode: 'follow' }], items, r: F.r, h: F.h, box: F.box, toughness: F.toughness, carDamage: F.carDamage }); count('fence', items.length); for (const i of items) note(i.x, i.z, 1.5, 0.1, i.rot); }

  // ---- Open land: hay in the paddocks, rocks and logs on the hills ---------------------------------------
  const wild = (x, z, r, slope) => land.at(x, z) && land.at(x + r, z) && land.at(x - r, z) && land.at(x, z + r) && land.at(x, z - r) && fall(x, z) <= slope && free(x, z, r);
  for (let n = 0, tries = 0; n < C.hay.count && tries < 900; tries++) { const [cx, cz] = rng.pick(C.hay.near), gx = cx + rng.range(-1, 1) * C.hay.spread, gz = cz + rng.range(-1, 1) * C.hay.spread, turn = rng.range(0, 6.28); if (!wild(gx, gz, 4, C.hay.slope)) continue;
    for (let k = rng.int(...C.hay.group); k > 0; k--) { const x = gx + rng.range(-6, 6), z = gz + rng.range(-6, 6); if (!wild(x, z, 1.2, C.hay.slope)) continue; const rot = turn + rng.range(-0.35, 0.35); if (stand('hay', 'ex.roll', x, H(x, z) - 0.06, z, rot, [0.62, 0.72, 0.72])) n++; } }
  for (let n = 0, tries = 0; n < C.rocks.count && tries < 5000; tries++) { const x = rng.range(-1440, 990), z = rng.range(-770, 280); if (!wild(x, z, 2.2, C.rocks.slope) || fall(x, z) < 0.35 && !rng.chance(0.12)) continue; const k = rng.int(0, 2), s = rng.range(0.7, 1.9), y = H(x, z) - 0.12 - fall(x, z, 1.2) * 0.45; if (stand('rocks', `ex.rock${k}`, x, y, z, rng.range(0, 6.28), [[0.8, 0.42, 0.65], [0.5, 0.32, 0.6], [1.25, 0.72, 0.95]][k], { scale: s })) n++; }
  for (let n = 0, tries = 0; n < C.logs.count && tries < 2500; tries++) { const x = rng.range(-1440, 700), z = rng.range(-770, 280); if (!wild(x, z, 2, C.logs.slope)) continue; if (stand('logs', 'ex.log', x, H(x, z) - 0.05, z, rng.range(0, 6.28), [1.65, 0.27, 0.28])) n++; }
  for (const f of rural.farms || []) for (const b of f.config.paddocks) { const x = (b.x0 + b.x1) / 2, z = b.z0 + 5; stand('troughs', 'ex.trough', x, H(x, z), z, 0, [1.2, 0.28, 0.4]); }
  for (const [x, z, r] of C.stands) stand('stands', 'ex.stand', x, H(x, z), z, r, [1.25, 0.6, 0.65]);
  for (const [x, z, r] of C.barbecues) { const y = H(x, z); if (!stand('barbecues', 'ex.bbq', x, y, z, r, null)) continue; const c = Math.cos(r), s = Math.sin(r); for (const [lx, lz, hx, hy, hz] of [[-1.4, -0.8, 0.6, 0.48, 0.38], [0.7, 0.3, 1.0, 0.41, 0.4], [-2.2, -1.4, 0.07, 1.25, 0.07], [2.2, -1.4, 0.07, 1.25, 0.07], [-2.2, 1.4, 0.07, 1.25, 0.07], [2.2, 1.4, 0.07, 1.25, 0.07]]) solid(x + lx * c + lz * s, y, z - lx * s + lz * c, hx, hy, hz, r); }

  // ---- The beach -------------------------------------------------------------------------------------------
  const sand = (kind, id, o, half) => { for (let n = 0, t = 0; n < o.count && t < 300; t++) { const x = rng.range(...o.x), z = rng.range(...o.z); if (Math.abs(x - PIER.x) < 7 || Math.abs(x - 760) < 9 || Math.abs(x - 860) < 5 || !free(x, z, 2.4)) continue; const y = beachHeight(z) + 0.01; place(id, x, y, z, { rot: rng.range(-0.5, 0.5) }); if (half) solid(x, y, z, ...half); else note(x, z, 1.6, 1.4); count(kind); n++; } };
  sand('towels', 'ex.towels', C.towels); sand('castles', 'ex.castle', C.castles, [0.55, 0.3, 0.55]); for (const [x, z, r] of C.surf) stand('surf', 'ex.surf', x, beachHeight(z) - 0.05, z, r, [1.75, 0.75, 0.35]);

  // ---- City Plaza --------------------------------------------------------------------------------------------
  const P = town.places.find((q) => q.label === 'City Plaza'), y = T.h + 0.06;
  if (P) { const at = (o) => [P.x + o[0], P.z + o[1]], K = C.plaza; { const [x, z] = at(K.sculpture); stand('sculpture', 'ex.sculpture', x, y, z, 0.4, [2.0, 0.28, 2.0]); }
    K.cafes.forEach((o, i) => { const [x, z] = at(o), rot = i * 0.7; if (!stand('cafes', i % 2 ? 'ex.cafe' : 'ex.cafe2', x, y, z, rot, [0.45, 0.4, 0.45])) return; for (const k of i % 3 === 0 ? [0, 2] : i % 3 === 1 ? [1] : [0, 1, 3]) { const a = rot + Math.PI / 2 * k + 0.3; out.npcSpots.push({ role: ['office', 'shopper', 'walker'][(i + k) % 3], x: x + Math.sin(a) * 0.78, y, z: z + Math.cos(a) * 0.78, yaw: a + Math.PI, action: 'bench' }); } });
    for (const o of K.planters) { const [x, z] = at(o); stand('planters', 'ex.planter', x, y, z, o[2] * Math.PI / 2, [1.5, 0.31, 0.4]); } for (const o of K.flags) { const [x, z] = at(o); stand('flags', 'ex.flag', x, y, z, 0.5, [0.2, 4.2, 0.2]); }
    for (const o of K.carts) { const [x, z] = at(o); if (stand('carts', 'ex.cart', x, y, z, o[2], [0.8, 0.6, 0.45])) out.npcSpots.push({ role: 'vendor', x: x - Math.sin(o[2]) * 0.95, y, z: z - Math.cos(o[2]) * 0.95, yaw: o[2], action: 'look' }); } for (const o of K.racks) { const [x, z] = at(o); stand('racks', 'ex.bikerack', x, y, z, o[2], [1.3, 0.45, 0.7]); } }
  // ---- Lamps where people walk: pole, glowing lens, soft pool on the ground (they come on with the street lights) ----
  { const list = [...C.lamps.map(([x, z, r]) => [x, H(x, z) + 0.03, z, r]), ...(P ? C.plazaLamps.map(([x, z, r]) => [P.x + x, y, P.z + z, r]) : [])].filter(([x, , z]) => free(x, z, 0.35) || !out.refused.push(['lamp', Math.round(x), Math.round(z)])), poles = new ModelSet('light.town', { pole: PALETTE.street.townPole }), M = new THREE.Matrix4();
    const heads = new THREE.InstancedMesh(modelGeometry('lens.town'), MAT.streetHead, list.length), pools = new THREE.InstancedMesh(new THREE.CircleGeometry(9, 24).rotateX(-Math.PI / 2).translate(0, 0.13, 1.85), MAT.pool, list.length); pools.renderOrder = 4;
    list.forEach(([x, yy, z, r], i) => { poles.add(M.makeRotationY(r).setPosition(x, yy, z)); heads.setMatrixAt(i, M); pools.setMatrixAt(i, M); note(x, z, 0.2, 0.2); }); for (const m of [heads, pools]) { m.computeBoundingSphere(); m.name = 'walk-lamps'; parent.add(m); }
    out.breakables.push({ name: 'walkLamp', meshes: [{ mesh: poles, mode: 'follow' }, { mesh: heads, mode: 'hide' }, { mesh: pools, mode: 'hide' }], items: list.map(([x, yy, z, rot]) => ({ x, y: yy, z, rot })), r: 0.12, h: 7, toughness: 8, carDamage: 20, sparks: true }); count('lamps', list.length); }
  for (const p of RESPRAY.places) { // Spray N Pray: walls, roof and door posts; the door belongs to vehicles/respray.js
    const y0 = p.y = Math.max(...[[-4, -5], [4, -5], [-4, 6], [4, 6], [0, 0]].map(([u, v]) => H(p.x + Math.cos(p.yaw) * u + Math.sin(p.yaw) * v, p.z - Math.sin(p.yaw) * u + Math.cos(p.yaw) * v))) + 0.02, c = Math.cos(p.yaw), s = Math.sin(p.yaw); place('ex.spray', p.x, y0, p.z, { rot: p.yaw });
    for (const [u, v, hx, hy, hz, yy] of [[-4.38, 0, 0.13, 2.4, 6, 0], [4.38, 0, 0.13, 2.4, 6, 0], [0, -5.88, 4.5, 2.4, 0.13, 0], [-3.55, 5.86, 0.95, 2.4, 0.15, 0], [3.55, 5.86, 0.95, 2.4, 0.15, 0], [0, 5.86, 2.6, 0.45, 0.15, 3.9], [0, 0, 4.7, 0.12, 6.2, 4.8], [-4.0, -1.7, 0.26, 0.9, 3.6, 0], [3.8, -4, 0.45, 0.6, 1.2, 0], [-3.2, 6.9, 0.1, 0.5, 0.1, 0], [3.2, 6.9, 0.1, 0.5, 0.1, 0]]) solid(p.x + c * u + s * v, y0 + yy, p.z - s * u + c * v, hx, hy, hz, p.yaw);
    town.places.push({ kind: 'spray', x: p.x + s * 8, z: p.z + c * 8, label: 'Spray N Pray' }); count('respray');
  }
  for (const j of STUNT.jumps) {
    const R = STUNT.ramp, c = Math.cos(j.yaw), s = Math.sin(j.yaw), yy = Math.min(...[-1, 0, 1].map((e) => { const a = -R.l / 2, b = e * R.w / 2; return H(j.x + s * a + c * b, j.z + c * a - s * b); })) - 0.03; // no lip at the start, whatever the ground does
    place('ex.ramp', j.x, yy, j.z, { rot: j.yaw }); for (let k = 1; k < R.line.length; k++) { const v = [], [a, ha] = R.line[k - 1], [b, hb] = R.line[k]; for (const x of [-1, 1]) v.push(x * R.w / 2, -0.3, a, x * R.w / 2, ha, a, x * R.w / 2, -0.3, b, x * R.w / 2, hb, b);
    out.colliders.push({ shape: 'convex', vertices: new Float32Array(v), x: j.x, y: yy, z: j.z, rot: j.yaw, hx: R.w / 2, hy: R.h / 2, hz: R.l / 2, tag: 'ramp', owner: 'stunt' }); }
    note(j.x, j.z, R.w / 2, R.l / 2, j.yaw); town.places.push({ kind: 'stunt', x: j.x, z: j.z, label: 'Stunt jump' }); count('ramps');
  }
  for (const [x, z, r] of C.racks) stand('racks', 'ex.bikerack', x, T.h + 0.05, z, r, [1.3, 0.45, 0.7]); for (const [x, z, r] of C.skips) { const spot = [0, 5, -5, 10, -10, 15, -15].flatMap((q) => [[x + q, z], [x, z + q]]).find(([a, b]) => free(a, b, 2)); if (spot) stand('skips', 'ex.skip', spot[0], T.h + 0.03, spot[1], r, [1.6, 0.68, 0.85]); }
  return out;
}
