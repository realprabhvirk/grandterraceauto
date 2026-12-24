// HOODLANDS: a dead-end court south of The Esplanade, west of the stadium, as in the owner's loading pictures: the welcome sign, palms,
// flats and two houses, a half court, the "Loyalty over everything" wall and somewhere to throw a quad bike around.
import * as THREE from 'three';
import { frame, makeChunk, put, building } from '../town/townKit.js';
import { staticCar } from '../town/townBuildings.js';
import { T } from '../town/townPlan.js';
import { buildHouses, VARIANTS } from '../world/houses.js';
import { plantTree, plantSmall } from '../world/plants.js';
import { modelGeometry } from '../art/assets.js';
import { MAT } from '../art/materials.js';
import { PALETTE } from '../art/palette.js';

/** Everything in metres; `link` is where Meadow Link (rural/ruralPlan.js) runs through and stays clear; `site` is kept flat (terrain) and free of wild plants (groundsConfig KEPT). */
export const HOOD = {
  site: { x0: 304, x1: 398, z0: 55, z1: 154 }, x: 350, hw: 4.2, z0: 49.4, link: [324, 336], court: { x0: 338, x1: 374, z0: 112, z1: 146 }, sign: { x: 341.6, z: 57.6 },
  /** Vehicles waiting here (main.js): [type, x, z, yaw, colour]. */
  rides: [['quad', 343.4, 118.6, 2.5, '#15171b'], ['quad', 346.6, 119.8, 2.9, '#a02a20'], ['saloon', 361.5, 139.5, -2.2, '#121418']],
};
export const hoodLot = () => { const s = HOOD.site; return { x: (s.x0 + s.x1) / 2, z: (s.z0 + 6 + s.z1) / 2, rot: 0, hw: (s.x1 - s.x0) / 2, hd: (s.z1 - s.z0 - 6) / 2, h: T.h, fall: 12 }; };

export function buildHoodlands({ parent, rng }) {
  const out = { chunks: [], colliders: [], places: [], npcSpots: [], propChunks: [], trunks: [] }, y = T.h, S = HOOD.site, C = HOOD.court, X = HOOD.x, F = frame(0, 0, 0, 1, y), ch = makeChunk('hoodlands'), TAR = `${PALETTE.road.asphaltPatch}@asphalt`, SLAB = '#b7b0a3@concrete', DIRT = '#8f8a62@soil', LAWN = '#8a9350@grass';
  // ---- ground: tired lawn, the road in, the court, footpaths -------------------------------------------------------------
  const [L0, L1] = HOOD.link; for (const [a, b] of [[S.x0, L0], [L1, S.x1]]) ch.box(F, b - a, 0.05, S.z1 - S.z0, (a + b) / 2, -0.02, (S.z0 + S.z1) / 2, LAWN, { jitter: 0.05 });
  for (let k = 0; k < 9; k++) ch.box(F, rng.range(5, 11), 0.05, rng.range(3, 7), k % 3 ? rng.range(L1 + 7, S.x1 - 8) : rng.range(S.x0 + 6, L0 - 6), -0.014 + k * 0.0006, rng.range(S.z0 + 8, S.z1 - 8), DIRT, { jitter: 0.06 });
  ch.box(F, HOOD.hw * 2, 0.06, C.z0 - HOOD.z0, X, 0.045, (C.z0 + HOOD.z0) / 2, TAR, { jitter: 0.04 }); ch.box(F, C.x1 - C.x0, 0.06, C.z1 - C.z0, (C.x0 + C.x1) / 2, 0.045, (C.z0 + C.z1) / 2, TAR, { jitter: 0.04 });
  for (const s of [-1, 1]) { ch.box(F, 0.25, 0.12, C.z0 - 55, X + s * (HOOD.hw + 0.12), 0.03, (C.z0 + 55) / 2, SLAB); ch.box(F, 1.8, 0.08, C.z0 - 55, X + s * (HOOD.hw + 1.15), 0.03, (C.z0 + 55) / 2, SLAB, { jitter: 0.03 }); }
  for (let z = 58; z < C.z0 - 3; z += 6) ch.box(F, 0.12, 0.012, 2.6, X, 0.1, z, '#cfc9b8'); // worn centre line
  for (let k = 0; k < 14; k++) { const onRoad = k < 6, x = onRoad ? X + rng.range(-3, 3) : rng.range(C.x0 + 3, C.x1 - 3), z = onRoad ? rng.range(60, 108) : rng.range(C.z0 + 3, C.z1 - 3); ch.box(frame(x, z, Math.sin(k), Math.cos(k), y), rng.range(1, 2.6), 0.012, rng.range(0.7, 1.8), 0, 0.1, 0, k % 2 ? '#565453@asphalt' : '#7d7a77@asphalt'); } // patches
  // Drift marks somebody left with a quad.
  for (let r = 0; r < 2; r++) for (let k = 0; k < 60; k++) { const a = k * 0.09 + r * 2.6, R = 6.2 + r * 1.3; ch.box(frame(352 + r * 4 + Math.sin(a) * R, 129 + Math.cos(a) * R, Math.cos(a), -Math.sin(a), y), 0.2, 0.01, 0.74, 0, 0.104 + r * 0.002, 0, '#37363a@asphalt'); }

  // ---- the sign and the walls ----------------------------------------------------------------------------------------------
  const sign = frame(HOOD.sign.x, HOOD.sign.z, 0.32, -0.95, y); put(sign, 'hood.sign', 0, 0, 0); for (const s of [-1.45, 1.45]) ch.collide(sign, 0.16, 3.9, 0.16, s, 0, -0.07);
  const wall = (id, x, z, fx, fz, w, h) => { const W = frame(x, z, fx, fz, y); put(W, id, 0, 0, 0); ch.collide(W, w, h, 0.36, 0, 0, -0.15); return W; };
  wall('hood.loyalty', X, C.z1 + 1.2, 0, -1, 18.1, 4.7); wall('hood.wall', C.x0 - 1.2, 126, 1, 0, 14.1, 3); wall('hood.wall', 377, 63.5, -0.2, -1, 14.1, 3);
  const fence = (ax, az, bx, bz) => { const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 3)), W = frame((ax + bx) / 2, (az + bz) / 2, -(bz - az) / L, (bx - ax) / L, y); for (let k = 0; k < n; k++) put(W, 'fence.palisade', -L / 2 + (k + 0.5) * (L / n), 0, 0, { scale: [L / n / 3, 1, 1], colours: { fence: '#7b7f82' } }); ch.collide(W, L, 2, 0.12, 0, 0, 0); };
  fence(C.x0 - 1.4, C.z1 + 1.4, X - 9.3, C.z1 + 1.4); fence(X + 9.3, C.z1 + 1.4, 396, C.z1 + 1.4); fence(396, 104, 396, C.z1 + 1.4); fence(C.x0 - 1.4, 133.5, C.x0 - 1.4, C.z1 + 1.4);

  // ---- flats on the west side, two houses on the east ------------------------------------------------------------------------
  for (const [z, w, wall_, floors] of [[72, 24, '#b5795a@brick', 3], [98, 22, '#c9b48e@render', 2]]) {
    const B = frame(L0 - 4.6, z, 1, 0, y); building(ch, B, { w, d: 11, floors, floorH: 3.1, wall: wall_, trim: '#dcd4c2' }); ch.box(B, 2.4, 0.07, 4.4, 0, 0.03, 2.2, SLAB); // path to the door
    for (let f = 1; f < floors; f++) for (const s of [-1, 1]) { const lx = s * w * 0.3; ch.box(B, 4.2, 0.16, 1.5, lx, f * 3.1 - 0.1, 0.75, '#dcd4c2'); ch.box(B, 4.2, 0.06, 0.06, lx, f * 3.1 + 0.95, 1.46, '#3a3d42'); for (let k = 0; k <= 10; k++) ch.box(B, 0.03, 0.95, 0.03, lx - 2.08 + k * 0.416, f * 3.1 + 0.02, 1.46, '#3a3d42'); for (const e of [-1, 1]) ch.box(B, 0.06, 0.06, 1.45, lx + e * 2.08, f * 3.1 + 0.95, 0.74, '#3a3d42'); } // balconies
    put(B, 'yard.aircon', w * 0.42, 0.02, 0.5); put(B, 'street.wheelie', w * 0.36, 0.02, 0.7); put(B, 'street.wheelie', w * 0.36 - 0.8, 0.02, 0.72, { rot: 0.2 });
  }
  const lots = [[78, 2, 1, 3], [97, 0, 4, 1]].map(([z, variant, wallColor, roofColor]) => ({ x: X + HOOD.hw + 2.2 + VARIANTS[variant].frontYard + VARIANTS[variant].d / 2, z, rot: -Math.PI / 2, h: y, variant, wallColor, roofColor })), houses = buildHouses(lots); houses.group.name = 'hoodlands-houses'; parent.add(houses.group); out.colliders.push(...houses.colliders);
  for (const l of lots) { const v = VARIANTS[l.variant], H = frame(l.x, l.z, -1, 0, y); ch.box(H, v.driveW, 0.07, v.frontYard + 0.4, v.garageX, 0.03, v.d / 2 + v.frontYard / 2, SLAB); ch.box(H, 1.2, 0.07, v.frontYard, v.garageX > 0 ? -1.2 : 1.6, 0.03, v.d / 2 + v.frontYard / 2, SLAB); for (const s of [-1, 1]) for (let k = 0; k < 4; k++) plantSmall(k % 2 ? 'shrub' : 'cordyline', H.toW(s * (v.w / 2 - 0.6), v.d / 2 + 1 + k * 1.3).x, y, H.toW(s * (v.w / 2 - 0.6), v.d / 2 + 1 + k * 1.3).z, { scale: rng.range(0.7, 1.1), rot: k }); }
  staticCar(ch, X + 11.4, 97 - 3.3, -Math.PI / 2, 'ute', '#8a8f94'); staticCar(ch, X - HOOD.hw + 1.1, 88, 0, 'hatch', '#7a2f6a'); staticCar(ch, C.x1 - 3, 118, -Math.PI / 2, 'sedan', '#d9d4c6');

  // ---- half court -------------------------------------------------------------------------------------------------------------
  const HC = frame(385, 108, 0, 1, y), line = (w, d, x, z) => ch.box(HC, w, 0.012, d, x, 0.075, z, '#e6e0d0'); ch.box(HC, 16, 0.06, 15, 0, 0.02, 7.5, '#7a4a86@asphalt', { jitter: 0.03 }); ch.box(HC, 4.9, 0.01, 5.8, 0, 0.078, 3.9, '#d8752f@asphalt');
  line(15, 0.08, 0, 0.9); line(15, 0.08, 0, 14.6); line(0.08, 13.7, -7.5, 7.75); line(0.08, 13.7, 7.5, 7.75); line(4.9, 0.08, 0, 6.8); line(0.08, 5.9, -2.45, 3.85); line(0.08, 5.9, 2.45, 3.85); for (let k = 0; k <= 22; k++) { const a = (k / 22) * Math.PI; ch.box(frame(385 + Math.cos(a) * 6.3, 108 + 2.2 + Math.sin(a) * 6.3, Math.cos(a), Math.sin(a), y), 0.92, 0.012, 0.08, 0, 0.075, 0, '#e6e0d0'); }
  put(HC, 'hood.hoop', 0, 0.02, 1.2); ch.collide(HC, 0.2, 3, 0.2, 0, 0, 0.2);

  // ---- the corner where people sit, palms, lights --------------------------------------------------------------------------------
  const Q = frame(342.5, 139.6, 0.75, -0.66, y); put(Q, 'hood.couch', 0, 0.1, 0); ch.collide(Q, 2.1, 0.75, 0.9, 0, 0.1, 0); put(Q, 'hood.drum', 1.9, 0.1, 1.3); ch.collide(Q, 0.55, 0.9, 0.55, 1.9, 0.1, 1.3); put(Q, 'pallets', -2.6, 0.1, 0.2, { rot: 0.4 }); ch.collide(Q, 1.2, 0.8, 1.2, -2.6, 0.1, 0.2);
  put(frame(371.5, 143, -1, 0, y), 'hood.drum', 0, 0.1, 0); put(frame(370.6, 143.6, -1, 0, y), 'hood.drum', 0, 0.1, 0); ch.collide(frame(371, 143.3, -1, 0, y), 1.4, 0.9, 1.6, 0, 0.1, 0);
  const palm = (x, z, h) => { plantTree('palm', x, y - 0.05, z, { scale: [1.15, h / 6.6, 1.15], rot: rng.range(0, 6.28), tint: rng.pick(PALETTE.tree.palm) }); out.trunks.push({ x, y, z, r: 0.2, h: h * 0.85 }); };
  for (let z = 61; z < 110; z += 12) { palm(X - HOOD.hw - 3.1, z + 3, rng.range(9, 12.5)); palm(X + HOOD.hw + 3.1, z, rng.range(9, 12.5)); }
  for (const [x, z, h] of [[338.5, 149.8, 13], [361.8, 150, 12], [321.4, 116, 11], [376.5, 128, 12.5], [377.5, 140, 10.5], [312, 60, 11], [392, 60, 12], [309, 120, 12], [316, 141, 10], [391, 131, 11]]) palm(x, z, h);
  for (let k = 0; k < 26; k++) { const x = rng.range(S.x0 + 2, L0 - 2), z = rng.range(112, S.z1 - 3); plantSmall(k % 3 ? 'lomandra' : 'shrub', x, y, z, { scale: rng.range(0.7, 1.3), rot: k * 2.1, tint: rng.pick(PALETTE.tree.leaves) }); }
  const lamps = [[X + HOOD.hw + 0.9, 70, -1, 0], [X - HOOD.hw - 0.9, 92, 1, 0], [C.x0 + 0.6, 119, 1, 0], [C.x1 + 0.6, 134, -1, 0], [X - 7.4, C.z1 + 0.2, 0, -1]], M = new THREE.Matrix4(), heads = new THREE.InstancedMesh(modelGeometry('lens.town'), MAT.streetHead, lamps.length), pool = new THREE.InstancedMesh(new THREE.CircleGeometry(8, 22).rotateX(-Math.PI / 2).translate(0, 0.13, 1.85), MAT.pool, lamps.length); pool.renderOrder = 4;
  lamps.forEach(([x, z, fx, fz], i) => { const W = frame(x, z, fx, fz, y); put(W, 'light.town', 0, 0.05, 0, { colours: { pole: PALETTE.street.townPole } }); ch.collide(W, 0.22, 6, 0.22, 0, 0, 0); M.makeRotationY(W.rot).setPosition(x, y + 0.05, z); heads.setMatrixAt(i, M); pool.setMatrixAt(i, M); }); heads.computeBoundingSphere(); pool.computeBoundingSphere(); parent.add(heads, pool);

  const who = (role, x, z, yaw, action) => out.npcSpots.push({ role, x, y: y + 0.1, z, yaw, action });
  who('walker', 345.2, 137, -2.2, 'look'); who('walker', 346.4, 138.8, -1.4, 'phone'); who('jogger', 384, 114, Math.PI, 'look'); who('walker', 387.5, 116, 2.6, 'wave'); who('walker', 345.2, 103, 1.4, 'phone');
  out.places.push({ kind: 'landmark', x: X, z: 116, label: 'Hoodlands' }); out.propChunks.push(ch); out.chunks.push(ch.finish(parent)); out.colliders.push(...ch.colliders); return out;
}
