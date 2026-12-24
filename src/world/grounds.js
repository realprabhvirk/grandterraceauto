// The ground around buildings. City blocks: paved yards with drainage lines, planting along the walls, car parks with marked bays and
// trees, small courtyards. Houses: drive, path, flower beds, hedges or picket fences in front, paling fences behind. Everything is laid
// out from the buildings that are already there, so nothing moves and every collider stays where it was.
import * as THREE from 'three';
import { GROUNDS as C } from './groundsConfig.js';
import { frame, makeChunk } from '../town/townKit.js';
import { T, NORTH, INDUSTRY } from '../town/townPlan.js';
import { staticCar } from '../town/townBuildings.js';
import { VARIANTS } from './houses.js';
import { PALETTE } from '../art/palette.js';
import { place } from './scatter.js';
import { plantTree, plantSmall } from './plants.js';
import { makeRng } from '../utils/rng.js';

const G = PALETTE.tree, PAVE = { town: '#c4bcab@pavers', down: '#bdb8ae@pavers', ind: '#a39f96@concrete' }, KERB = '#cfc9bc@concrete', SOIL = `${PALETTE.ground.mulch}@leaflitter`, BAY = '#e8e4d8', TAR = '#56565b@asphalt';
const HEDGE = ['#4f8a3e', '#5f8a45', '#6a8f3e'];

/** Row of low plants in a mulch bed with a kerb. F: frame whose +z points away from the wall; the bed hugs z = 0. */
function bed(ch, F, x0, x1, depth, rng, { flowers = 0.35, y = 0 } = {}) {
  const w = x1 - x0; if (w < 1.4) return; ch.box(F, w, 0.16, depth, (x0 + x1) / 2, y, depth / 2 + 0.04, SOIL); ch.box(F, w + 0.2, 0.2, 0.1, (x0 + x1) / 2, y, depth + 0.09, KERB); for (const x of [x0 - 0.05, x1 + 0.05]) ch.box(F, 0.1, 0.2, depth + 0.1, x, y, depth / 2 + 0.05, KERB);
  for (let x = x0 + 0.5; x < x1 - 0.3; x += rng.range(0.85, 1.25)) { const p = F.toW(x, depth / 2 + rng.range(-0.1, 0.12)), r = rng.next(), Y = F.y + y + 0.14, rot = rng.range(0, 6.28); if (r < flowers) plantSmall('shrub.bloom', p.x, Y - 0.05, p.z, { scale: rng.range(0.36, 0.5), rot, tint: rng.pick(G.leaves), bloom: rng.pick(C.bloom) }); else if (r < 0.72) plantSmall('shrub', p.x, Y - 0.06, p.z, { scale: rng.range(0.34, 0.52), rot, tint: rng.pick(G.leaves) }); else plantSmall('lomandra', p.x, Y, p.z, { scale: rng.range(0.7, 1), rot, tint: rng.pick(G.leaves) }); }
}
function tree(p, y, rng, trunks, kind = 'shade', s = 1) { const k = s * rng.range(0.85, 1.15); plantTree(kind, p.x, y - 0.05, p.z, { scale: k, rot: rng.range(0, 6.28), tint: rng.chance(0.16) && kind === 'shade' ? G.jacaranda : rng.pick(G.leaves) }); trunks.push({ x: p.x, y, z: p.z, r: 0.24 * k, h: 3 * k }); }

/** Largest rectangle of free cells in a grid: { i0, j0, i1, j1 } (exclusive ends) or null. */
function biggest(free, w, h) {
  let best = null, ba = 0; const run = new Int16Array(w);
  for (let j = 0; j < h; j++) { for (let i = 0; i < w; i++) run[i] = free[j * w + i] ? run[i] + 1 : 0; for (let i = 0; i < w; i++) { let m = 1e9; for (let k = i; k < w && run[k]; k++) { m = Math.min(m, run[k]); const a = m * (k - i + 1); if (a > ba) { ba = a; best = { i0: i, i1: k + 1, j0: j - m + 1, j1: j + 1 }; } } } }
  return best;
}

export function buildGrounds({ parent, town, plan, layout, terrain, network }) {
  const rng = makeRng(33071), out = { chunks: [], colliders: [], trunks: [], props: [], stats: { bays: 0, courts: 0, beds: 0, gardens: 0 } }, y = T.h;
  const solids = town.colliders.filter((c) => c.hx && c.hy > 1.1 && c.hx * c.hz > 2);
  const fences = [];
  const box = (c) => { const s = Math.abs(Math.sin(c.rot || 0)), k = Math.abs(Math.cos(c.rot || 0)); return { x0: c.x - c.hx * k - c.hz * s, x1: c.x + c.hx * k + c.hz * s, z0: c.z - c.hx * s - c.hz * k, z1: c.z + c.hx * s + c.hz * k }; };
  const finish = (ch) => { const c = ch.finish(parent); for (const m of c.group.children) m.castShadow = false; out.chunks.push(c); out.colliders.push(...ch.colliders); out.props.push(...ch.props); };

  // ---- City blocks ---------------------------------------------------------------------------------
  for (const b of plan.blocks) {
    const grid = !b.grid ? 'town' : b.grid === NORTH ? 'north' : 'ind', key = `${grid}:${b.i}:${b.j}`; if (C.designed.includes(key) || C.houses.includes(key)) continue;
    const e = T.kerb + T.path, x0 = b.x0 + e, x1 = b.x1 - e, z0 = b.z0 + e, z1 = b.z1 - e, ch = makeChunk(`grounds-${key}`), F = frame(0, 0, 0, 1, y), pave = grid === 'ind' ? PAVE.ind : b.i >= 3 ? PAVE.down : PAVE.town;
    ch.box(F, x1 - x0, 0.03, z1 - z0, (x0 + x1) / 2, 0, (z0 + z1) / 2, pave); // the whole yard
    for (let x = x0 + 6; x < x1 - 1; x += 6) ch.box(F, 0.06, 0.004, z1 - z0, x, 0.03, (z0 + z1) / 2, '#9d978b@concrete'); for (let z = z0 + 6; z < z1 - 1; z += 6) ch.box(F, x1 - x0, 0.004, 0.06, (x0 + x1) / 2, 0.03, z, '#9d978b@concrete');
    // What is already standing or marked out here.
    const cell = C.cell, w = Math.floor((x1 - x0) / cell), h = Math.floor((z1 - z0) / cell), free = new Uint8Array(w * h).fill(1), ox = x0 + ((x1 - x0) - w * cell) / 2, oz = z0 + ((z1 - z0) - h * cell) / 2;
    const take = (q, m) => { for (let j = Math.max(0, Math.floor((q.z0 - m - oz) / cell)); j < Math.min(h, Math.ceil((q.z1 + m - oz) / cell)); j++) for (let i = Math.max(0, Math.floor((q.x0 - m - ox) / cell)); i < Math.min(w, Math.ceil((q.x1 + m - ox) / cell)); i++) free[j * w + i] = 0; };
    const here = solids.map(box).filter((q) => q.x1 > x0 && q.x0 < x1 && q.z1 > z0 && q.z0 < z1); for (const q of here) take(q, C.apron + C.bed);
    for (const q of town.paved || []) if (q.x1 > x0 && q.x0 < x1 && q.z1 > z0 && q.z0 < z1) take(q, 0.4);
    for (const p of town.propCars) if (p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1) take({ x0: p.x - 2.6, x1: p.x + 2.6, z0: p.z - 2.6, z1: p.z + 2.6 }, 0);
    // Planting along the blind sides of the big buildings.
    const doorish = (x, z) => town.targets.some((t) => { const q = t.position?.(); return q && Math.hypot(q.x - x, q.z - z) < 6; });
    if (grid !== 'ind') for (const q of here) {
      if (q.x1 - q.x0 < 9 || q.z1 - q.z0 < 7) continue;
      for (const [f, a, bb, cx, cz] of [[[0, 1], q.x0, q.x1, 0, q.z1], [[0, -1], q.x0, q.x1, 0, q.z0], [[1, 0], q.z0, q.z1, q.x1, 0], [[-1, 0], q.z0, q.z1, q.x0, 0]]) {
        const horiz = f[1] !== 0, mid = (a + bb) / 2, px = horiz ? mid : cx, pz = horiz ? cz : mid, tx = px + f[0] * 3, tz = pz + f[1] * 3; if (tx < x0 + 1 || tx > x1 - 1 || tz < z0 + 1 || tz > z1 - 1) continue; // street fronts keep their pavement
        if (here.some((o) => o !== q && tx > o.x0 - 0.5 && tx < o.x1 + 0.5 && tz > o.z0 - 0.5 && tz < o.z1 + 0.5) || (town.paved || []).some((o) => tx > o.x0 && tx < o.x1 && tz > o.z0 && tz < o.z1) || doorish(px, pz)) continue;
        const L = frame(px, pz, f[0], f[1], y), half = (bb - a) / 2 - 0.8; let s = -half; while (s < half - 2) { const len = Math.min(rng.range(5, 11), half - s); bed(ch, L, s, s + len, C.bed, rng); out.stats.beds++; s += len + 1.7; if (s < half - 2 && rng.chance(0.55)) { const p = L.toW(s - 0.85, 0.55); place('yard.aircon', p.x, y + 0.03, p.z, { rot: L.rot }); ch.collide(L, 1.1, 0.9, 0.5, s - 0.85, 0, 0.5); } }
      }
    }
    // Fill what is left: car parks in the big spaces, courts and planters in the rest.
    for (let n = 0; n < 7; n++) {
      const r = biggest(free, w, h); if (!r) break; const W = (r.i1 - r.i0) * cell, D = (r.j1 - r.j0) * cell; if (W * D < 24) break; const cx = ox + (r.i0 + r.i1) * cell / 2, cz = oz + (r.j0 + r.j1) * cell / 2; for (let j = r.j0; j < r.j1; j++) for (let i = r.i0; i < r.i1; i++) free[j * w + i] = 0;
      if (Math.max(W, D) >= 15 && Math.min(W, D) >= 11.5 && (grid === 'ind' || n === 0 || rng.chance(0.4))) carpark(ch, W >= D ? frame(cx, cz, 0, 1, y) : frame(cx, cz, 1, 0, y), Math.max(W, D) - 1, Math.min(W, D) - 0.6, grid); else if (Math.min(W, D) >= 5) court(ch, W >= D ? frame(cx, cz, 0, 1, y) : frame(cx, cz, 1, 0, y), Math.max(W, D) - 0.8, Math.min(W, D) - 0.8);
      else { const L = W >= D ? frame(cx, cz, 0, 1, y) : frame(cx, cz, 1, 0, y), l = Math.max(W, D); for (let s = -l / 2 + 1.6; s < l / 2 - 1; s += 6) { const p = L.toW(s, 0); if (rng.chance(0.6)) { ch.box(L, 1.8, 0.42, 1.2, s, 0.03, 0, KERB); ch.box(L, 1.6, 0.06, 1.0, s, 0.41, 0, SOIL); ch.collide(L, 1.8, 0.45, 1.2, s, 0, 0); for (const d of [-0.45, 0.35]) { const q = L.toW(s + d, 0); plantSmall(rng.chance(0.5) ? 'shrub.bloom' : 'shrub', q.x, y + 0.4, q.z, { scale: 0.45, rot: s, tint: rng.pick(G.leaves), bloom: rng.pick(C.bloom) }); } } else place('street.wheelie', p.x, y + 0.03, p.z, { rot: L.rot + rng.range(-0.3, 0.3) }); } }
    }
    finish(ch);
  }
  function carpark(ch, F, W, D, grid) {
    const V = C.car, two = D >= V.l * 2 + V.aisle, n = Math.floor((W - 3) / V.w), rows = two ? [-(D / 2 - V.l / 2 - 0.3), D / 2 - V.l / 2 - 0.3] : [D / 2 - V.l / 2 - 0.3]; ch.box(F, W, 0.04, D, 0, 0.03, 0, TAR);
    for (const [w, d, x, z] of [[W + 0.2, 0.14, 0, -D / 2], [W + 0.2, 0.14, 0, D / 2], [0.14, D, -W / 2, 0]]) ch.box(F, w, 0.15, d, x, 0.03, z, KERB);
    rows.forEach((z, k) => { const s = z > 0 ? 1 : -1; for (let i = 0; i <= n; i++) ch.box(F, 0.1, 0.012, V.l, -n * V.w / 2 + i * V.w, 0.07, z, BAY); for (let i = 0; i < n; i++) { const x = -n * V.w / 2 + (i + 0.5) * V.w; out.stats.bays++; ch.box(F, 1.7, 0.1, 0.16, x, 0.07, z + s * (V.l / 2 - 0.45), '#b9b4a8@concrete'); if (i % 6 === 5) { const p = F.toW(x, z + s * 1.4); ch.box(F, 1.7, 0.16, 1.9, x, 0.07, z + s * 1.4, KERB); ch.box(F, 1.4, 0.05, 1.6, x, 0.21, z + s * 1.4, SOIL); tree(p, y + 0.2, rng, out.trunks, 'shade', 0.62); continue; } if (rng.chance(V.chance * (grid === 'ind' ? 0.5 : 1)) && out.props.length + ch.props.length < 46) { const p = F.toW(x, z); staticCar(ch, p.x, p.z, F.rot + (s > 0 ? 0 : Math.PI) + (rng.chance(0.3) ? Math.PI : 0), rng.pick(['sedan', 'hatch', 'suv', 'ute']), rng.pick(['#8a4f3a', '#d8d2c4', '#46566b', '#9aa37a', '#5c5f66', '#b98a4a', '#7c2f2f', '#2f4f6b', '#e9e6dc'])); } } });
    const a = F.toW(W / 2 - 2.2, 0); ch.box(F, 0.12, 0.012, 2.2, W / 2 - 3, 0.07, 0, BAY); void a; // way out
  }
  function court(ch, F, W, D) {
    out.stats.courts++; ch.box(F, W, 0.05, D, 0, 0.03, 0, `${PALETTE.town.grassPark}@grass`); for (const s of [-1, 1]) { ch.box(F, W + 0.2, 0.12, 0.12, 0, 0.03, s * D / 2, KERB); ch.box(F, 0.12, 0.12, D, s * W / 2, 0.03, 0, KERB); }
    ch.box(F, 1.6, 0.03, D, 0, 0.07, 0, '#cfc6b4@pavers'); if (W > 14) ch.box(F, W, 0.03, 1.4, 0, 0.069, 0, '#cfc6b4@pavers');
    for (const sx of [-1, 1]) for (let x = 2.6; x < W / 2 - 1.2; x += 5.2) for (const sz of D > 9 ? [-1, 1] : [1]) if (rng.chance(0.75)) tree(F.toW(sx * x, sz * (D / 2 - 1.7)), y + 0.05, rng, out.trunks, 'shade', 0.72);
    for (const s of [-1, 1]) { const p = F.toW(s * 1.9, -Math.min(1.6, D / 4)); place('bench.park', p.x, y + 0.08, p.z, { rot: F.rot - s * Math.PI / 2 }); ch.collide(F, 0.6, 0.8, 1.7, s * 1.9, 0, -Math.min(1.6, D / 4)); }
    if (W > 10) for (const s of [-1, 1]) bed(ch, frame(F.toW(s * (W / 2 - 2.6), -D / 2 + 0.1).x, F.toW(s * (W / 2 - 2.6), -D / 2 + 0.1).z, Math.sin(F.rot), Math.cos(F.rot), y), -1.8, 1.8, 0.9, rng, { flowers: 0.8, y: 0.05 });
  }

  // ---- Houses: Northgate (flat blocks) and the suburb round 62 ----------------------------------------
  const paling = (x, z, rot, h) => { place('fence.paling', x, h, z, { rot, colours: { fence: '#a08361' } }); fences.push({ x, y: h + 0.9, z, hx: 1.2, hy: 0.9, hz: 0.06, rot }); };
  function garden(lot, ch, ground, { frontGap, side, back, hedge }) {
    const v = VARIANTS[lot.variant], F = frame(lot.x, lot.z, Math.sin(lot.rot), Math.cos(lot.rot), lot.h), zf = v.d / 2, r = rng.next(), doorX = Math.sign(-v.garageX) * v.w * 0.12, flat = !!ch; out.stats.gardens++;
    // Beds along the front wall, clear of the garage door and the front door.
    const gl = v.garageX - v.driveW / 2 - 0.2, gr = v.garageX + v.driveW / 2 + 0.2, spans = [[-v.w / 2 + 0.2, Math.min(gl, v.w / 2 - 0.2)], [Math.max(gr, -v.w / 2 + 0.2), v.w / 2 - 0.2]];
    for (const [a, b] of spans) for (const [p, q] of a < doorX && b > doorX ? [[a, doorX - 0.9], [doorX + 0.9, b]] : [[a, b]]) if (q - p > 1.3) { if (flat) bed(ch, frame(F.toW(0, zf).x, F.toW(0, zf).z, Math.sin(lot.rot), Math.cos(lot.rot), lot.h - 0.06), p, q, 0.85, rng, { flowers: 0.55 }); else for (let x = p + 0.4; x < q; x += 0.95) { const w = F.toW(x, zf + 0.65); plantSmall(rng.pick(['shrub', 'shrub.bloom', 'shrub.bloom', 'lomandra']), w.x, ground(w.x, w.z), w.z, { scale: rng.range(0.38, 0.55), rot: x, tint: rng.pick(G.leaves), bloom: rng.pick(C.bloom) }); } }
    if (flat) { // drive and front path across the yard to the pavement
      ch.box(F, v.driveW, 0.05, frontGap + 0.3, v.garageX, -0.05, zf + frontGap / 2, '#c9c2b2@concrete'); ch.box(F, 1.2, 0.05, frontGap + 0.3, doorX, -0.052, zf + frontGap / 2, '#cfc6b4@pavers');
      const line = zf + frontGap - 0.35, gaps = [[gl - 0.1, gr + 0.1], [doorX - 0.8, doorX + 0.8]]; if (hedge && r < 0.72) for (let x = -side + 1.1; x < side - 0.9; x += 2.0) { if (gaps.some(([a, b]) => x + 1 > a && x - 1 < b)) continue; const w = F.toW(x, line); if (r < 0.4) { place('hedge', w.x, lot.h - 0.06, w.z, { rot: lot.rot, scale: [1, 0.85, 1], tint: HEDGE[lot.variant % 3], colours: { paint: '#dfe6d6', paintb: '#ffffff' } }); fences.push({ x: w.x, y: lot.h + 0.35, z: w.z, hx: 1, hy: 0.42, hz: 0.3, rot: lot.rot }); } else place('fence.picket', w.x, lot.h - 0.06, w.z, { rot: lot.rot, scale: [2 / 2.4, 1, 1], colours: { fence: '#ece8dc' } }); }
      const m = F.toW(gr + 0.6 < side ? gr + 0.6 : gl - 0.6, line + 0.1); place('street.letterbox', m.x, lot.h - 0.06, m.z, { rot: lot.rot });
    }
    // Back garden: paling fence on three sides, a tree or two, something to sit at.
    const zb = -v.d / 2 - back, steps = (a, b) => { const n = Math.max(1, Math.round(Math.abs(b - a) / 2.4)); return Array.from({ length: n }, (_, i) => a + (b - a) * (i + 0.5) / n); }, put = (lx, lz, rot) => { const w = F.toW(lx, lz), near = network.index.nearest(w.x, w.z, 9); if (near) return; paling(w.x, w.z, rot, ground(w.x, w.z)); };
    for (const x of steps(-side, side)) put(x, zb, lot.rot + Math.PI); for (const s of [-1, 1]) for (const z of steps(zb, -v.d / 2 + 2)) put(s * side, z, lot.rot + s * Math.PI / 2);
    const t = F.toW(rng.range(-side + 2, side - 2), zb + 1.8); tree(t, ground(t.x, t.z), rng, out.trunks, 'shade', 0.6); if (rng.chance(0.5)) { const q = F.toW(rng.range(-2, 2), -v.d / 2 - back * 0.5); place('park.picnic', q.x, ground(q.x, q.z), q.z, { rot: lot.rot + 0.3, scale: 0.62 }); }
    for (let k = 0; k < 4; k++) { const q = F.toW(rng.range(-side + 0.8, side - 0.8), zb + rng.range(0.6, 1.0)); plantSmall(rng.pick(['shrub', 'shrub.bloom', 'cordyline']), q.x, ground(q.x, q.z), q.z, { scale: rng.range(0.4, 0.65), rot: k, tint: rng.pick(G.leaves), bloom: rng.pick(C.bloom) }); }
  }
  {
    const ch = makeChunk('grounds-houses'); for (const lot of town.northgate?.lots || []) garden(lot, ch, () => y + 0.02, { frontGap: 4, side: Math.min(8.6, VARIANTS[lot.variant].w / 2 + 2.2), back: 6.5, hedge: true }); if (town.northgate?.lots?.length) finish(ch);
    const rects = [[NORTH.X, NORTH.Z, C.houses]]; for (const [X, Z] of rects) for (const key of C.houses) { // a little green in the middle of each block
      const [, i, j] = key.split(':').map(Number), cx = (X[i] + X[i + 1]) / 2, cz = (Z[j] + Z[j + 1]) / 2, L = makeChunk(`green-${key}`), F = frame(cx, cz, 0, 1, y); L.box(F, 1.5, 0.05, 17, 0, 0, 0, '#cfc6b4@pavers'); L.box(F, 17, 0.05, 1.5, 0, 0.001, 0, '#cfc6b4@pavers'); for (let k = 0; k < 7; k++) { const a = k * 0.9, d = 5 + (k % 3) * 2.4; tree({ x: cx + Math.cos(a) * d, z: cz + Math.sin(a) * d }, y, rng, out.trunks, 'shade', 0.95); } place(j ? 'park.playground' : 'park.picnic', cx + 5, y + 0.02, cz - 5); for (const s of [-1, 1]) { place('bench.park', cx + s * 1.8, y + 0.04, cz + 1.8, { rot: -s * Math.PI / 2 }); bed(L, frame(cx + s * 4.4, cz + 5.5, 0, 1, y), -1.8, 1.8, 1.1, rng, { flowers: 0.85 }); } finish(L); }
  }
  for (const lot of layout.regular) garden(lot, null, (x, z) => terrain.getHeight(x, z) - 0.02, { frontGap: 0, side: VARIANTS[lot.variant].w / 2 + 2.4, back: 7, hedge: false });
  out.colliders.push(...fences); return out;
}
