// The two suburbs south of the valley road, where the crew lives. BAHRS SCRUB: a new estate, rendered houses with white roofs round a
// short street; Prabh's is the one at the end. WINDAROO: a loop from the eighties, brick, tiled hip roofs in red, grey and cream, solar
// panels, pools, sheds, a clothes line in every yard and a reserve with big trees in the middle. (Haider lives in the Hoodlands flats.)
import * as THREE from 'three';
import { frame, makeChunk, put } from '../town/townKit.js';
import { staticCar } from '../town/townBuildings.js';
import { T } from '../town/townPlan.js';
import { ModelSet, place } from '../world/scatter.js';
import { plantTree, plantSmall } from '../world/plants.js';
import { modelGeometry } from '../art/assets.js';
import { MAT } from '../art/materials.js';
import { PALETTE } from '../art/palette.js';

export const SOUTH = {
  bahrs: { site: { x0: 8, x1: 100, z0: 190, z1: 286 }, x: 54, z0: 184, end: 236, r: 9.5, hw: 3.8 },
  winda: { site: { x0: -280, x1: -112, z0: 190, z1: 288 }, x: -196, hw: 3.8, loop: [[62, 184], [62, 206], [55, 228], [37, 244], [15, 251], [-13, 251], [-36, 244], [-54, 228], [-62, 206], [-62, 184]] },
};
/** Flat ground for both (world.js) and no wild plants there (groundsConfig.js). */
export const southLots = () => [SOUTH.bahrs, SOUTH.winda].map(({ site: s }) => ({ x: (s.x0 + s.x1) / 2, z: (s.z0 + s.z1) / 2, rot: 0, hw: (s.x1 - s.x0) / 2, hd: (s.z1 - s.z0) / 2, h: T.h, fall: 30 }));
/** Where they live: the door, the spot on the drive, and which way it faces. Filled in by the builder. */
export const HOMES = { prabh: null, linky: null };

/** Even steps along a curve: [{ x, z, tx, tz, nx, nz, s }], n to the right. */
function along(points, step) {
  const c = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal'), n = Math.ceil(c.getLength() / step), out = [], L = c.getLength();
  for (let k = 0; k <= n; k++) { const p = c.getPointAt(k / n), t = c.getTangentAt(k / n); out.push({ x: p.x, z: p.z, tx: t.x, tz: t.z, nx: -t.z, nz: t.x, s: (k / n) * L }); } return out;
}
const LOOP = SOUTH.winda.loop.map(([x, z]) => [x + SOUTH.winda.x, z]);
/** For the maps, the street names and the speed limits. */
export function southRoads() {
  const B = SOUTH.bahrs, W = SOUTH.winda, road = (name, samples, halfW) => ({ name, street: name, samples, halfW, local: true, length: samples[samples.length - 1].s });
  return [road('Scrubwren St', along([[B.x, B.z0], [B.x, (B.z0 + B.end) / 2], [B.x, B.end]], 1.6), B.hw), road('Windaroo Loop', along(LOOP, 1.6), W.hw)];
}

export function buildSouthside({ parent, rng }) {
  const out = { chunks: [], colliders: [], places: [], npcSpots: [], propChunks: [], trunks: [] }, y = T.h, TAR = `${PALETTE.road.asphaltPatch}@asphalt`, KERB = '#b3ada1@concrete', LAWN = '#5d7a3c@grass';
  const [street, loop] = southRoads(), M = new THREE.Matrix4(), O = frame(0, 0, 0, 1, y), sets = {}, tree = (kind, x, z, s = 1, tint = null) => { plantTree(kind, x, y - 0.05, z, { scale: s, rot: rng.range(0, 6.28), tint: tint || rng.pick(PALETTE.tree.leaves) }); out.trunks.push({ x, y, z, r: 0.24 * s, h: 4.5 * s }); };
  const small = (id, x, z, s) => plantSmall(id, x, y, z, { scale: s, rot: rng.range(0, 6.28), tint: rng.pick(PALETTE.tree.leaves) });
  /** A house with its own wall and roof colour, solid. */
  const house = (id, F, wall, roof, boxes, colours) => { const set = (sets[id] ??= new ModelSet(id, { frame: '#efeae0', door: '#6b3f2c', garage: '#e4dccb', base: '#9a948a', sill: '#d8d0c0', soffit: '#efeae0', step: '#b9ae99', brick: PALETTE.town.brick, home: PALETTE.house.glass, ...colours }, { material: MAT.instancedHouse, group: parent })); set.add(M.makeRotationY(F.rot).setPosition(F.cx, y, F.cz), wall, roof); for (const [w, d, x, z, h = 3.6] of boxes) ch.collide(F, w, h, d, x, 0, z); };
  let ch;
  const pave = (R, hw) => { for (let k = 0; k + 1 < R.samples.length; k++) { const p = R.samples[k], q = R.samples[k + 1], F = frame((p.x + q.x) / 2, (p.z + q.z) / 2, p.tx + q.tx, p.tz + q.tz, y), l = Math.hypot(q.x - p.x, q.z - p.z) + 0.34; ch.box(F, hw * 2, 0.06, l, 0, 0.045, 0, TAR, { jitter: 0.02 }); } };
  const kerbs = (R, hw, skip) => { for (let k = 0; k + 1 < R.samples.length; k++) for (const s of [-1, 1]) { const p = R.samples[k], q = R.samples[k + 1], x = (p.x + q.x) / 2 + p.nx * s * (hw + 0.14), z = (p.z + q.z) / 2 + p.nz * s * (hw + 0.14); if (skip(x, z, p.s, s)) continue; ch.box(frame(x, z, p.tx + q.tx, p.tz + q.tz, y), 0.28, 0.13, Math.hypot(q.x - p.x, q.z - p.z) + 0.2, 0, 0.02, 0, KERB, { jitter: 0.02 }); } };
  const lamps = [], lamp = (x, z, fx, fz) => lamps.push([x, z, fx, fz]);
  const fence = (F, x0, z0, x1, z1) => { const a = F.toW(x0, z0), b = F.toW(x1, z1), L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.round(L / 2.4)), rot = Math.atan2(-(b.z - a.z), b.x - a.x); for (let k = 0; k < n; k++) { const u = (k + 0.5) / n; place('fence.paling', a.x + (b.x - a.x) * u, y, a.z + (b.z - a.z) * u, { rot, scale: [L / n / 2.4, 1, 1], colours: { fence: '#9a7f60' } }); } out.colliders.push({ x: (a.x + b.x) / 2, y: y + 0.9, z: (a.z + b.z) / 2, hx: L / 2, hy: 0.9, hz: 0.06, rot }); };

  // ---- Bahrs Scrub ----------------------------------------------------------------------------------------------------------
  {
    const B = SOUTH.bahrs, S = B.site; ch = makeChunk('bahrs-scrub'); ch.box(O, S.x1 - S.x0, 0.05, S.z1 - S.z0, (S.x0 + S.x1) / 2, -0.02, (S.z0 + S.z1) / 2, '#66833f@grass', { jitter: 0.04 }); pave(street, B.hw);
    for (let k = 0; k < 30; k++) { const a = (k / 30) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); ch.box(frame(B.x + s * B.r / 2, B.end + 4 + c * B.r / 2, s, c, y), 2.3, 0.061, B.r, 0, 0.045, 0, TAR, { jitter: 0.02 }); if (c > -0.86) ch.box(frame(B.x + s * (B.r + 0.14), B.end + 4 + c * (B.r + 0.14), c, -s, y), 0.28, 0.13, 2.25, 0, 0.02, 0, KERB, { jitter: 0.02 }); }
    // [x, z, facing, wall, roof, mirrored drive side is always the model's right]
    const lots = [[-1, 203], [-1, 221.5], [1, 203], [1, 221.5]].map(([s, z]) => ({ F: frame(B.x + s * (B.hw + 7.2 + 6.25), z, -s, 0, y), front: 7.2 })); lots.push({ F: frame(B.x, B.end + 4 + B.r + 6.6 + 6.25, 0, -1, y), front: 6.6, prabh: true });
    const tone = [['#e4dfd3', '#d9dad6'], ['#cfcabf', '#6a6f77'], ['#dad3c4', '#a9adae'], ['#e8e4da', '#7b8087'], ['#eceae4', '#f1f1ee']];
    lots.forEach(({ F, front, prabh }, i) => {
      const zf = 6.25, [wall, roof] = tone[i]; house('sub.bahrs', F, wall, roof, [[15.4, 10.8, 0, -0.85], [5.95, 1.75, 4.73, 5.38], [0.6, 0.66, -5.25, 5.96], [0.5, 0.66, -0.1, 5.96]], {});
      ch.box(F, 5.5, 0.07, front + 0.35, 4.75, 0.03, zf + front / 2, '#c3bfb5@concrete', { jitter: 0.03 }); for (let k = 0; k < 90; k++) ch.box(F, 0.09, 0.012, 0.09, 4.75 + rng.range(-2.6, 2.6), 0.096, zf + rng.range(0.1, front), rng.pick(['#8f8a80', '#dedad0', '#a59a88'])); // pebbles in the concrete
      ch.box(F, 1.2, 0.07, 1.1, 1.4, 0.03, zf + 0.5, '#c3bfb5@concrete');
      ch.box(F, 7.6, 0.10, front * 0.46, -3.2, 0.0, zf + front * 0.26, '#5a4032@soil', { jitter: 0.08 }); ch.box(F, 7.8, 0.12, 0.1, -3.2, 0, zf + front * 0.26 + front * 0.23, '#6a6660@concrete'); // mulch and its edge
      for (let k = 0; k < 13; k++) { const p = F.toW(-6.7 + (k % 7) * 1.1 + rng.range(-0.2, 0.2), zf + 0.6 + (k > 6 ? 1.35 : 0) * (front / 7.2) + rng.range(-0.2, 0.2)); small(['lomandra', 'cordyline', 'lomandra', 'shrub'][k % 4], p.x, p.z, rng.range(0.42, 0.72)); }
      { const p = F.toW(-4.4, zf + front * 0.32); tree('street', p.x, p.z, 0.52); } put(F, 'sub.mail', 1.15, 0.02, zf + front * 0.62); ch.collide(F, 0.8, 1, 0.5, 1.15, 0, zf + front * 0.62); put(F, 'yard.aircon', -7.95, 0.02, -2, { rot: -Math.PI / 2 });
      { fence(F, -8.6, -3.5, -8.6, -12.6); fence(F, 8.6, -3.5, 8.6, -12.6); fence(F, -8.6, -12.6, 8.6, -12.6); fence(F, -8.6, -3.5, -7.8, -3.5); fence(F, 7.8, -3.5, 8.6, -3.5); }
      const q = F.toW(4.75, zf + front * 0.5); if (i === 1) staticCar(ch, q.x, q.z, F.rot, 'suv', '#e8e8e4'); if (i === 2) staticCar(ch, q.x, q.z, F.rot, 'hatch', '#9c2f2a');
      if (prabh) { const d = F.toW(0.98, zf - 0.6), dr = F.toW(4.75, zf + 2.9), st = F.toW(0.3, zf + 1.4); HOMES.prabh = { x: d.x, z: d.z, yaw: F.rot, stand: { x: st.x, z: st.z }, drive: { x: dr.x, z: dr.z, yaw: F.rot }, label: 'Prabh\'s place' }; }
    });
    kerbs(street, B.hw, (x, z, s, side) => s < 5 || z > B.end - 5 || lots.some(({ F, front }) => { const p = F.toW(4.75, 6.25 + front); return Math.hypot(p.x - x, p.z - z) < 3; }));
    for (const s of [-1, 1]) for (const z of [212, 230]) lamp(B.x + s * (B.hw + 1.1), z, -s, 0); for (const [x, z] of [[14, 214], [16, 238], [94, 214], [93, 236], [18, 262], [92, 264], [30, 281], [80, 280]]) tree('gum', x, z, rng.range(0.9, 1.25));
    const sg = frame(B.x + 7.4, 189.2, 0, -1, y); ch.block(sg, 5.4, 1.15, 0.34, 0, 0, 0, '#d9d4c6@render'); ch.box(sg, 5.6, 0.12, 0.44, 0, 1.15, 0, '#8d8a80@concrete'); board(sg, 'BAHRS SCRUB', 0.62);
    for (let k = 0; k < 7; k++) small('lomandra', sg.cx - 2.7 + k * 0.9, sg.cz - 0.8, 0.6);
    out.places.push({ kind: 'landmark', x: B.x, z: 214, label: 'Bahrs Scrub' }); out.propChunks.push(ch); out.chunks.push(ch.finish(parent)); out.colliders.push(...ch.colliders); out.npcSpots.push({ role: 'walker', x: B.x + 5.4, y: y + 0.05, z: 207, yaw: -1.6, action: 'phone' });
  }

  // ---- Windaroo ---------------------------------------------------------------------------------------------------------------
  {
    const W = SOUTH.winda, S = W.site; ch = makeChunk('windaroo'); ch.box(O, S.x1 - S.x0, 0.05, S.z1 - S.z0, (S.x0 + S.x1) / 2, -0.02, (S.z0 + S.z1) / 2, LAWN, { jitter: 0.06 }); pave(loop, W.hw);
    const walls = ['#a8654a', '#b98a63', '#8d5340', '#cbb393', '#9c6f55', '#c9a27d'], roofs = ['#8e3b2e', '#4d5156', '#c9bda5', '#6b2f28', '#75797c', '#a5553c', '#3f4a45'], taken = [], drives = [], back = loop.samples, near = (x, z) => back.reduce((m, p) => Math.min(m, Math.hypot(p.x - x, p.z - z)), 1e9);
    let n = 0; const lots = [];
    for (const side of [-1, 1]) for (let s = 21; s < loop.length - 18; s += 1.5) { // outside of the curve first (n points right: the loop turns right)
      const p = back[Math.min(back.length - 1, Math.round((s / loop.length) * (back.length - 1)))], plan = (n * 7 + (side > 0 ? 1 : 0)) % 3 === 1 ? 1 : 0, off = W.hw + (plan ? 11.2 : 6.4) + 4.6, x = p.x + p.nx * side * off, z = p.z + p.nz * side * off, r = 10.4;
      if (x < S.x0 + 9 || x > S.x1 - 9 || z < S.z0 + 11 || z > S.z1 - 8 || taken.some((q) => Math.hypot(q.x - x, q.z - z) < 19.2) || near(x, z) < off - 0.8) continue; if (side > 0 && Math.hypot(x - W.x, z - 214) < 21) continue; // the reserve
      taken.push({ x, z, r }); lots.push({ F: frame(x, z, -p.nx * side, -p.nz * side, y), plan, side, s: p.s }); n++;
    }
    const mine = lots.filter((l) => l.side < 0 && l.plan === 0)[1] || lots[1]; // Linky's: nothing special about it, except the yard
    lots.forEach((l, i) => {
      const { F, plan } = l, linky = l === mine, zf = plan ? 3.9 : 4.6, gx = plan ? 7.65 : 4.0, front = plan ? 11.2 - 3.9 + 4.6 : 6.4; house(plan ? 'sub.brickl' : 'sub.brick', F, linky ? '#a8654a' : walls[(i * 5 + 1) % walls.length], linky ? '#8e3b2e' : roofs[(i * 4 + 2) % roofs.length], plan ? [[11.6, 7.8, 0, 0], [5.6, 4.6, -3, 6.1]] : [[14, 9.2, 0, 0]]);
      ch.box(F, plan ? 3.4 : 5.2, 0.07, front + 0.3, gx, 0.03, zf + front / 2, i % 3 ? '#aaa49a@concrete' : '#9a6a55@brick', { jitter: 0.04 }); drives.push(F.toW(gx, zf + front)); if (!plan) ch.box(F, 1.1, 0.07, front - 0.6, -0.35, 0.03, zf + 1.2 + front / 2 - 0.6, '#aaa49a@concrete');
      for (let k = 0; k < 6; k++) { const p = F.toW(-6 + k * 1.0, zf + (plan ? 5.4 : 0.8)); if (!plan || k < 5) small(k % 3 ? 'shrub' : 'shrub.bloom', p.x, p.z, rng.range(0.5, 0.95)); }
      { const p = F.toW(-5.4 + rng.range(-1, 1), zf + front - 1.8); if (rng.chance(0.75)) tree(rng.pick(['shade', 'street', 'gum']), p.x, p.z, rng.range(0.62, 1.0)); } put(F, 'street.letterbox', plan ? 5.2 : 0.9, 0.02, zf + front - 0.5); put(F, 'street.wheelie', plan ? -6.3 : -7.4, 0.02, 1.4);
      // The back yard: as deep as there is room for.
      const zb = plan ? -3.9 : -4.6, room = (d) => { const p = F.toW(0, zb - d); return p.x > S.x0 + 2 && p.x < S.x1 - 2 && p.z > S.z0 + 2 && p.z < S.z1 - 2 && Math.hypot(p.x - W.x, p.z - 214) > (l.side > 0 ? 17 : 0) && !taken.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 11 && Math.hypot(q.x - F.cx, q.z - F.cz) > 1) && near(p.x, p.z) > 6; }; let deep = 0; while (deep < 14 && room(deep + 1.5)) deep += 1.5; const wide = 8.6;
      if (deep >= 6) {
        fence(F, -wide, zb, -wide, zb - deep); fence(F, wide, zb, wide, zb - deep); fence(F, -wide, zb - deep, wide, zb - deep);
        if (deep >= 9 && (linky || i % 3 !== 2)) { put(F, 'sub.pool', -2.6, 0.03, zb - 5.2); ch.collide(F, 8.3, 0.12, 4.5, -2.6, 0.03, zb - 5.2); } else put(F, 'sub.hoist', -3.4, 0.03, zb - 3.6, { rot: i });
        put(F, 'sub.shed', 6.3, 0.03, zb - deep + 1.7, { colours: { wall: ['#c9c3b0', '#7d8a78', '#8f9aa0'][i % 3], roof: '#8f9496', frame: '#dcd6c8', door: '#a8a294' } }); ch.collide(F, 3, 2.3, 2.4, 6.3, 0, zb - deep + 1.7); if (deep > 9 && i % 2) put(F, 'sub.hoist', 5.6, 0.03, zb - 3.2, { rot: i });
        const p = F.toW(-7, zb - deep + 1.6); tree(rng.pick(['shade', 'fruit', 'gum']), p.x, p.z, rng.range(0.6, 0.95));
      }
      const q = F.toW(gx, zf + front * 0.45); if (!linky && i % 2 === 0) staticCar(ch, q.x, q.z, F.rot, ['sedan', 'ute', 'hatch', 'suv'][i % 4], ['#d9d4c6', '#2f4f7c', '#7a2f2a', '#8a8f94', '#2b2d31'][i % 5]);
      if (linky) { put(F, 'hood.couch', -4.4, 0.03, zf + 2.6, { rot: 0.3 }); ch.collide(F, 2, 0.8, 0.9, -4.4, 0, zf + 2.6); put(F, 'pallets', -6.6, 0.03, zf + 1.4, { rot: 0.7 }); put(F, 'hood.drum', -2.4, 0.03, zf + 3.4); const d = F.toW(-0.35, zf + 0.9), dr = F.toW(gx, zf + front * 0.45), st = F.toW(-2.6, zf + 2.0); HOMES.linky = { x: d.x, z: d.z, yaw: F.rot, stand: { x: st.x, z: st.z }, drive: { x: dr.x, z: dr.z, yaw: F.rot }, label: 'Linky\'s place' }; }
    });
    kerbs(loop, W.hw, (x, z, s) => s < 5 || s > loop.length - 5 || drives.some((p) => Math.hypot(p.x - x, p.z - z) < 3.1));
    // The reserve: big trees, a playground, somewhere to sit.
    const C = frame(W.x, 212, 0, 1, y); put(C, 'park.playground', -4, 0.03, 4, { rot: 0.4 }); put(C, 'park.picnic', 6, 0.03, 6); ch.collide(C, 1.9, 0.8, 1.6, 6, 0, 6); put(C, 'bench.park', 8.5, 0.03, -3, { rot: -1.2 }); for (const [x, z, s, k] of [[-14, -8, 1.35, 'gum'], [-9, -13, 1.1, 'shade'], [12, -9, 1.3, 'gum'], [15, 3, 1.15, 'shade'], [-16, 5, 1.2, 'gum'], [-11, 13, 1.0, 'shade'], [11, 14, 1.25, 'gum'], [1, -14, 1.2, 'gum'], [2, 17, 1.05, 'shade'], [-20, -3, 1.0, 'gum'], [20, 10, 1.1, 'gum']]) { const p = C.toW(x, z); if (near(p.x, p.z) > 6 && !taken.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 10.5)) tree(k, p.x, p.z, s); }
    for (let k = 4; k < back.length - 4; k += 15) { const p = back[k], s = k % 2 ? 1 : -1; lamp(p.x + p.nx * s * (W.hw + 0.9), p.z + p.nz * s * (W.hw + 0.9), -p.nx * s, -p.nz * s); } for (const [x, z] of [[-274, 200], [-275, 226], [-272, 262], [-240, 283], [-196, 284], [-150, 282], [-118, 262], [-117, 226], [-118, 200], [-262, 280], [-132, 279]]) if (!taken.some((q) => Math.hypot(q.x - x, q.z - z) < 11)) tree(rng.pick(['gum', 'gum', 'shade']), x, z, rng.range(1.0, 1.45));
    const sg = frame(W.x + 62 - 8.4, 189.4, 0, -1, y); ch.block(sg, 4.6, 1.3, 0.4, 0, 0, 0, '#9c6f55@brick'); ch.box(sg, 4.9, 0.14, 0.5, 0, 1.3, 0, '#d9cdb2@concrete'); board(sg, 'WINDAROO', 0.7);
    out.places.push({ kind: 'landmark', x: W.x, z: 214, label: 'Windaroo' }); out.lots = lots; out.propChunks.push(ch); out.chunks.push(ch.finish(parent)); out.colliders.push(...ch.colliders);
    for (const [x, z, yaw, act] of [[W.x + 5, 217, 2.5, 'bench'], [W.x + 57, 212, 0.2, 'phone'], [W.x - 40, 236, 1, 'look']]) out.npcSpots.push({ role: 'walker', x, y: y + 0.05, z, yaw, action: act === 'bench' ? 'look' : act });
  }
  /** Raised letters on an entry wall. */
  function board(F, text, up) { const c = document.createElement('canvas'); c.width = 1024; c.height = 160; const g = c.getContext('2d'); g.font = '700 118px "Bahnschrift Condensed",Bahnschrift,"Arial Narrow",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#23262b'; g.fillText(text, 512, 88); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 0.67), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2 })); const p = F.toW(0, 0.23); m.position.set(p.x, y + up, p.z); m.rotation.y = F.rot; m.name = `sign-${text}`; parent.add(m); }

  const heads = new THREE.InstancedMesh(modelGeometry('lens.town'), MAT.streetHead, lamps.length), pool = new THREE.InstancedMesh(new THREE.CircleGeometry(8, 22).rotateX(-Math.PI / 2).translate(0, 0.13, 1.85), MAT.pool, lamps.length), post = makeChunk('southside-lamps'); pool.renderOrder = 4;
  lamps.forEach(([x, z, fx, fz], i) => { const F = frame(x, z, fx, fz, y); put(F, 'light.town', 0, 0.02, 0, { colours: { pole: PALETTE.street.townPole } }); post.collide(F, 0.22, 6, 0.22, 0, 0, 0); M.makeRotationY(F.rot).setPosition(x, y + 0.02, z); heads.setMatrixAt(i, M); pool.setMatrixAt(i, M); }); heads.computeBoundingSphere(); pool.computeBoundingSphere(); parent.add(heads, pool); out.colliders.push(...post.colliders); return out;
}
