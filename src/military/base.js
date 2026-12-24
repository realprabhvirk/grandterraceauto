// Stoneleaf Garrison, the base west of the farms: main gate, barracks, vehicle halls, helipads, ammunition stores, a range,
// and an airfield with a runway, a tower and hardened shelters. Buildings are Blender models (tools/blender/army.py).
import * as THREE from 'three';
import { PALETTE as P } from '../art/palette.js';
import { MAT } from '../art/materials.js';
import { paint, merge } from '../utils/geom.js';
import { frame, createSignAtlas } from '../town/townKit.js';
import { ModelSet, place, lodMesh } from '../world/scatter.js';
import { makeRng } from '../utils/rng.js';
import { ARMY as C } from './militaryConfig.js';

const LINE = P.town.line, YELLOW = P.town.yellow;

export function buildBase({ parent, terrain }) {
  const group = new THREE.Group(); group.name = 'stoneleaf-garrison'; parent.add(group);
  const rng = makeRng(C.seed), y = C.h, colliders = [], paving = [], marks = [], surfaces = [], posts = [], lights = [], features = [];
  const wall = (kind, x, z, w, h, d, { rot = 0, ly = 0 } = {}) => colliders.push({ x, y: y + ly + h / 2, z, hx: w / 2, hy: h / 2, hz: d / 2, rot, tag: 'garrison', owner: `garrison:${kind}:${colliders.length}` });
  const at = (x, z, rot, lx, lz) => ({ x: x + lx * Math.cos(rot) + lz * Math.sin(rot), z: z - lx * Math.sin(rot) + lz * Math.cos(rot) });
  const stand = (id, x, z, rot = 0, o = {}) => { features.push({ kind: id, x, z }); return place(id, x, y + (o.ly || 0), z, { rot, ...o }); };
  const COL = { wall: C.wall, trim: C.trim, roof: C.roof, door: C.door }, COLB = { ...COL, wall: C.wallB };

  // --- Ground: big flat slabs (the site is graded level), markings just above --------------------------
  function slab(x0, x1, z0, z1, color, up = 0.012, list = paving) {
    const nx = Math.max(1, Math.ceil((x1 - x0) / 60)), nz = Math.max(1, Math.ceil((z1 - z0) / 60)), g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y + up, (z0 + z1) / 2);
    list.push(paint(g.index ? g.toNonIndexed() : g, color, 0.012, C.seed + list.length)); if (list === paving) surfaces.push({ x0, x1, z0, z1, owner: 'garrison' });
  }
  const mark = (x0, x1, z0, z1, color = LINE) => slab(x0, x1, z0, z1, color, 0.03, marks);
  const R = C.runway, asphalt = P.road.asphalt, conc = P.industry.concrete;
  slab(R.x0, R.x1, R.z - R.halfW, R.z + R.halfW, asphalt);
  for (const s of [-1, 1]) mark(R.x0 + 2, R.x1 - 2, R.z + s * 21 - 0.45, R.z + s * 21 + 0.45);
  for (let x = R.x0 + 70; x < R.x1 - 70; x += 30) mark(x, x + 16, R.z - 0.45, R.z + 0.45);
  for (const [a, b] of [[R.x0 + 6, R.x0 + 36], [R.x1 - 36, R.x1 - 6]]) for (let k = -5; k <= 5; k++) if (k) mark(a, b, R.z + k * 3.4 - 0.9, R.z + k * 3.4 + 0.9);
  // Apron in front of the shelters, leaving the two roads that cross it as they are.
  const A = { x0: -745, x1: -540 }; for (const [z0, z1] of [[-687.5, -660], [-650, -625], [-615, -585]]) slab(A.x0, A.x1, z0, z1, conc);
  for (const x of C.shelters) { mark(x - 0.15, x + 0.15, -687, -660.5, YELLOW); mark(x - 0.15, x + 0.15, -649.5, -625.5, YELLOW); mark(x - 0.15, x + 0.15, -614.5, -609, YELLOW); }
  mark(A.x0 + 2, A.x1 - 2, -686.6, -686.2, YELLOW);

  // --- Airfield ---------------------------------------------------------------------------------------
  const shelters = C.shelters.map((x, i) => {
    stand('base.shelter', x, C.shelterZ, Math.PI, { colours: COL });
    for (const s of [-1, 1]) { wall('shelter', x + s * 9.5, C.shelterZ, 1.1, 3.4, 24); wall('shelter', x + s * 8.4, C.shelterZ, 1.2, 1.8, 24, { ly: 3.2 }); wall('shelter', x + s * 10, C.shelterZ - 11.3, 1.9, 3, 1.8); }
    wall('shelter-roof', x, C.shelterZ, 15, 1.2, 24, { ly: 6.3 }); wall('shelter-back', x, C.shelterZ + 11.7, 18, 6.4, 0.6);
    return { x, z: C.shelterZ - 0.5, y, yaw: Math.PI, i };
  });
  const T = { x: -545, z: -600 }; stand('base.tower', -515, -597, Math.PI, { colours: COL }); wall('tower', -515, -597, 7.2, 4, 7.2); wall('tower', -515, -597, 5.6, 9.5, 5.6, { ly: 4 }); wall('tower-cab', -515, -597, 8.6, 4, 8.6, { ly: 13.4 }); void T;
  const hall = (x, z, rot, col = COL) => { // hollow: walls and door posts, the middle bay is open
    stand('base.depot', x, z, rot, { colours: col }); const w = (lx, lz, a, b) => { const p = at(x, z, rot, lx, lz); wall('hall', p.x, p.z, a, 6.4, b, { rot }); };
    w(0, -7.9, 26, 0.3); w(-12.9, 0, 0.3, 16); w(12.9, 0, 0.3, 16); w(-8.3, 7.85, 9.2, 0.35); w(8.3, 7.85, 9.2, 0.35); const p = at(x, z, rot, 0, -7.2); wall('bench', p.x, p.z, 6.4, 1.2, 0.8, { rot });
  };
  hall(-685, -600, Math.PI); hall(-716, -600, Math.PI, COLB);
  stand('base.dome', -765, -590, 0, { colours: COL }); wall('dome', -765, -590, 4.8, 7, 4.8); for (const x of [-560, -660, -740]) lights.push({ x, z: -628 });
  const dishes = [[-800, -560], [-530, -560]].map(([x, z]) => { const d = lodMesh('base.dish', C.olive, MAT.solid, [40, 140]); d.position.set(x, y + 2.2, z); group.add(d); stand('base.crate', x, z, 0, { scale: [2.2, 3.8, 3.6] }); wall('dish', x, z, 2.6, 2.2, 2.2); return d; });

  // --- Barracks, parade ground, flags -----------------------------------------------------------------
  const barracks = [[-560, -287], [-598, -287], [-636, -287], [-674, -287], [-579, -318], [-617, -318], [-655, -318]];
  barracks.forEach(([x, z], i) => { stand('base.barracks', x, z, 0, { colours: i % 2 ? COLB : COL }); wall('barracks', x, z, 30, 6.4, 11); });
  for (const [x] of barracks.slice(0, 4)) slab(x - 1.2, x + 1.2, -281, -257, P.road.footpath);
  slab(-650, -557.5, -235, -190, asphalt); mark(-648, -559.5, -233.5, -233.2); mark(-648, -559.5, -191.8, -191.5); for (let x = -640; x < -565; x += 12) mark(x, x + 0.25, -228, -197);
  const flags = [-615, -604, -593].map((x, i) => { stand('base.flag', x, -238.5); wall('flag', x, -238.5, 0.3, 11, 0.3); const g = new THREE.PlaneGeometry(2.7, 1.6, 12, 4).translate(1.45, 0, 0).toNonIndexed(), m = new THREE.Mesh(paint(g, ['#c9682f', '#f0e8d6', '#2f6b5a'][i], 0), MAT.solid); m.material = MAT.solid.clone(); m.material.side = THREE.DoubleSide; m.position.set(x + 0.08, y + 9.8, -238.5); m.castShadow = true; m.userData.rest = g.attributes.position.array.slice(); group.add(m); return m; });
  for (const x of [-552, -655]) for (const z of [-232, -193]) lights.push({ x, z });
  stand('base.depot', -590, -165, Math.PI, { colours: COLB }); wall('hall-south', -590, -165, 26, 6.4, 16); // dining hall: closed
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) stand('park.picnic', -590 + s * (4 + k * 2.6), -176.5 + (k % 2) * 1.8, 0);

  // --- Vehicle park, helipads, stores --------------------------------------------------------------
  slab(-800, -697.5, -240, -180, conc); for (let k = 0; k <= 10; k++) mark(-795 + k * 9, -794.8 + k * 9, -238, -227, YELLOW);
  hall(-720, -165, Math.PI); hall(-752, -165, Math.PI, COLB); hall(-784, -165, Math.PI);
  const pads = [[-835, -215], [-870, -215]]; for (const [x, z] of pads) stand('base.pad', x, z);
  const fuel = [-812, -190]; for (let k = 0; k < 9; k++) stand('base.drum', fuel[0] + (k % 3) * 0.72, fuel[1] + (k / 3 | 0) * 0.72, 0, { colours: { paint: '#ffffff' }, tint: ['#5a6048', '#c8553e', '#3d5f8a'][k % 3] }); wall('drums', fuel[0] + 0.7, fuel[1] + 0.7, 2.2, 0.9, 2.2);
  for (const x of [-730, -765, -800, -835]) { stand('base.bunker', x, -300, 0, { colours: COL }); wall('store', x, -302, 9, 4.6, 13); wall('store', x, -303, 14, 3, 11); slab(x - 2.5, x + 2.5, -295, -257, P.town.gravel); }
  for (const [x, z] of [[-700, -262], [-820, -262], [-900, -240]]) lights.push({ x, z });

  // --- Tents, range ---------------------------------------------------------------------------------
  for (let i = 0; i < 8; i++) { const x = -640 + (i % 4) * 12, z = -120 + (i / 4 | 0) * 16; stand('base.tent', x, z, 0); wall('tent', x, z, 6, 2, 9); }
  const range = { x0: -1090, x1: -1030, z: -232 }; for (let k = 0; k < 7; k++) { const x = -1086 + k * 9; stand('base.board', x, -330, 0); wall('board', x, -330, 2, 2.4, 0.2); slab(x - 1.6, x + 1.6, -270, -266, P.town.gravel); }
  stand('base.bunker', -1059, -345, 0, { scale: [4.4, 1.1, 0.8], colours: COL }); wall('butt', -1059, -347, 62, 4.6, 8);

  // --- Sandbags, blast walls, crates ------------------------------------------------------------------
  const bags = (x, z, rot) => { stand('base.bags', x, z, rot); for (let k = 0; k < 5; k++) { const a = Math.PI * (k + 0.5) / 5, p = at(x, z, rot, 2.4 * Math.cos(a), 2.4 * Math.sin(a)); wall('sandbags', p.x, p.z, 1.5, 0.95, 0.45, { rot: rot - a + Math.PI / 2 }); } };
  bags(-492, -262, Math.PI / 2); bags(-492, -241, Math.PI / 2); bags(-535, -628, -Math.PI / 2); bags(-760, -628, Math.PI);
  for (const [x, z] of [[-508, -266], [-508, -238]]) for (let k = 0; k < 4; k++) { stand('base.tee', x - k * 2, z, 0); wall('blast-wall', x - k * 2, z, 2, 2.6, 0.5); }
  for (let k = 0; k < 14; k++) { const x = [-703, -768, -736][k % 3] + rng.range(-1.5, 1.5), z = [-181, -181, -181][k % 3] + rng.range(-1, 1); stand('base.crate', x, z, rng.range(0, 3)); wall('crate', x, z, 1.1, 0.6, 1.1); }
  // Watchtowers at the corners and gates.
  const S = C.site; for (const [x, z, r] of [[S.x1 - 6, S.z1 - 6, -2.4], [S.x1 - 6, -400, -1.57], [S.x1 - 6, -230, -1.57], [S.x1 - 6, S.z0 + 8, -0.7], [S.x0 + 50, S.z1 - 6, 2.4], [S.x0 + 50, -300, 1.57]]) { stand('base.watch', x, z, r, { colours: COL }); for (const a of [-1, 1]) for (const b of [-1, 1]) { const p = at(x, z, r, a * 1.55, b * 1.55); wall('watchtower', p.x, p.z, 0.3, 7.5, 0.3, { rot: r }); } wall('watchtower', x, z, 4.2, 1.2, 4.2, { rot: r, ly: 7.4 }); }

  // --- Fence: palisade with razor wire, gaps at the gates ------------------------------------------------
  function fence(ax, az, bx, bz, gaps = []) {
    const L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 3), tx = (bx - ax) / L, tz = (bz - az) / L, rot = Math.atan2(-tz, tx), M = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot), one = new THREE.Vector3(L / n / 3, 1.25, 1), two = new THREE.Vector3(L / n / 3, 1, 1), p = new THREE.Vector3();
    let start = null; const near = (d) => gaps.some((g) => Math.abs((g.x - ax) * tx + (g.z - az) * tz - d) < g.w / 2), flush = (d) => { if (start == null) return; const m = (start + d) / 2, len = d - start; wall('fence', ax + tx * m, az + tz * m, len, 2.9, 0.16, { rot }); start = null; };
    for (let s = 0; s < n; s += 34) { // one set per stretch so whole stretches can be skipped when drawing
      const f = new ModelSet('fence.palisade', { fence: '#7d8186' }, { shadow: true }), r = new ModelSet('base.razor', {}, { shadow: false, kind: 'razor' });
      for (let k = s; k < Math.min(n, s + 34); k++) { const d = (k + 0.5) * L / n; if (near(d)) { flush(k * L / n); continue; } start ??= k * L / n; f.add(M.compose(p.set(ax + tx * d, y, az + tz * d), q, one)); r.add(M.compose(p.set(ax + tx * d, y + 2.42, az + tz * d), q, two)); }
    }
    flush(L); features.push({ kind: 'fence', x: (ax + bx) / 2, z: (az + bz) / 2 });
  }
  const W = -1405, N = -592.5; fence(S.x1, S.z1, S.x1, S.z0, C.gates); fence(S.x1, S.z0, S.x0, S.z0); fence(S.x0, S.z0, S.x0, N); fence(S.x0, N, W, N); fence(W, N, W, S.z1); fence(W, S.z1, S.x1, S.z1, C.gates);

  // --- Gates: guardhouse, boom, sign ----------------------------------------------------------------------
  const booms = C.gates.map((g, i) => {
    const south = i === 2, rot = south ? 0 : Math.PI / 2, gh = south ? [g.x + 8, g.z - 4] : [g.x - 5, g.z + 7.6]; stand('base.guard', gh[0], gh[1], south ? Math.PI : Math.PI, { colours: COL }); wall('guardhouse', gh[0], gh[1], 4.6, 2.9, 3.4);
    const side = south ? [g.x + 4.8, g.z] : [g.x, g.z + 4.8]; stand('base.armpost', side[0], side[1], rot, { colours: COL }); wall('gatepost', side[0], side[1], 0.6, 1.2, 0.6);
    const m = lodMesh('base.arm', {}, MAT.solid, [30, 100]); m.position.set(side[0], y + 1.05, side[1]); m.rotation.order = 'YXZ'; m.rotation.y = south ? Math.PI : Math.PI / 2; group.add(m); return { ...g, m, open: 0, south };
  });
  const atlas = createSignAtlas(4), sf = frame(S.x1 + 6, -263, 1, 0, y), blade = '#3b4230';
  { const b = new THREE.BoxGeometry(9, 2.2, 0.3).translate(0, 1.9, 0).rotateY(Math.PI / 2).translate(S.x1 + 5.75, y, -263).toNonIndexed(); marks.push(paint(b, C.trim, 0)); for (const s of [-1, 1]) { const q = new THREE.BoxGeometry(0.4, 3.1, 0.4).translate(S.x1 + 5.75, y + 1.55, -263 + s * 4.7).toNonIndexed(); marks.push(paint(q, conc, 0)); } wall('sign', S.x1 + 5.75, -263, 0.4, 3.1, 9.8); }
  atlas.sign(sf, atlas.row('STONELEAF GARRISON', blade, '#f0e8d6'), 8.4, 1.25, 0, 2.25, 0.03); atlas.sign(sf, atlas.row('ARMED GUARDS - KEEP OUT', blade, '#e2b33a'), 6.4, 0.55, 0, 1.25, 0.03);
  const signs = atlas.mesh(); group.add(signs);

  // --- Flood lights -----------------------------------------------------------------------------------------
  for (const l of [...lights, { x: -505, z: -262 }, { x: -505, z: -643 }]) { stand('base.mast', l.x, l.z); wall('mast', l.x, l.z, 0.5, 13, 0.5); const g = new THREE.CircleGeometry(15, 28).rotateX(-Math.PI / 2).translate(l.x, y + 0.05, l.z + 5).toNonIndexed(); posts.push(g); }
  const pools = new THREE.Mesh(merge(posts), MAT.pool); pools.renderOrder = 4; group.add(pools);
  const ground = new THREE.Mesh(merge(paving), MAT.decal), lines = new THREE.Mesh(merge(marks), MAT.decal); ground.receiveShadow = lines.receiveShadow = true; ground.name = 'garrison-paving'; lines.renderOrder = 1; lines.name = 'garrison-lines'; group.add(ground, lines);

  // --- Where the army keeps its things --------------------------------------------------------------------
  const vehicles = [
    ...[0, 1, 2, 3, 4].map((k) => ({ kind: 'tank', x: -790 + k * 9, z: -232, yaw: 0 })), ...[5, 6].map((k) => ({ kind: 'jeep', x: -790 + k * 9, z: -232, yaw: 0 })), ...[7, 8, 9].map((k) => ({ kind: 'truck', x: -790 + k * 9, z: -232, yaw: 0 })),
    { kind: 'aa', x: -555, z: -575, yaw: 0 }, { kind: 'aa', x: -770, z: -565, yaw: 0 }, { kind: 'aa', x: -520, z: -210, yaw: Math.PI / 2 }, { kind: 'aa', x: -900, z: -300, yaw: 0 }, { kind: 'aa', x: -1100, z: -560, yaw: 0 },
    { kind: 'sam', x: -640, z: -565, yaw: 0 }, { kind: 'sam', x: -880, z: -560, yaw: 0 }, { kind: 'sam', x: -930, z: -130, yaw: Math.PI / 2 }, { kind: 'truck', x: -752, z: -166, yaw: Math.PI }, { kind: 'jeep', x: -513, z: -242, yaw: -Math.PI / 2 }, { kind: 'jeep', x: -668, z: -612, yaw: 1.9 },
  ];
  const soldiers = [
    { x: -489, z: -246.8, yaw: Math.PI / 2 }, { x: -489, z: -257.3, yaw: Math.PI / 2 }, { x: -489, z: -650, yaw: Math.PI / 2 }, { x: -1357, z: 56, yaw: 0 },
    ...[0, 1, 2, 3, 4, 5].map((k) => ({ x: -625 + k * 3, z: -212, yaw: 0, drill: true })), ...[0, 1, 2, 3, 4, 5].map((k) => ({ x: -625 + k * 3, z: -209.4, yaw: 0, drill: true })),
    ...[1, 3, 5].map((k) => ({ x: -1086 + k * 9, z: -268, yaw: Math.PI, range: true })),
    ...C.shelters.map((x, k) => ({ x: x + (k % 2 ? 6 : -6), z: -606, yaw: Math.PI })), { x: -640, z: -655, yaw: 0, walk: [[-740, -668], [-550, -668]] }, { x: -700, z: -245, walk: [[-800, -245], [-560, -245]] }, { x: -600, z: -262, walk: [[-690, -262], [-520, -262]] },
    { x: -835, z: -203, yaw: Math.PI }, { x: -775, z: -222, yaw: 0 }, { x: -488.5, z: -400, yaw: Math.PI / 2, up: 7.66 }, { x: -488.5, z: -230, yaw: Math.PI / 2, up: 7.66 }, { x: -488.5, z: 56.5, yaw: 0.7, up: 7.66 },
  ];

  let ft = 0;
  function update(dt, { focus, dusk }) {
    atlas.mat.emissiveIntensity = 0.15 + dusk * 0.8; pools.visible = dusk > 0.3; for (const d of dishes) d.rotation.y += dt * 0.9;
    if (Math.hypot(focus.x + 604, focus.z + 238) < 260) { ft += dt; for (const m of flags) { const a = m.geometry.attributes.position, r = m.userData.rest; for (let i = 0; i < a.count; i++) { const x = r[i * 3], w = Math.min(1, x / 2.6); a.array[i * 3 + 2] = Math.sin(x * 2.6 - ft * 6) * 0.2 * w; a.array[i * 3 + 1] = r[i * 3 + 1] + Math.sin(x * 1.7 - ft * 4) * 0.07 * w - w * w * 0.12; } a.needsUpdate = true; } }
    for (const b of booms) { const near = b.near || 0; b.open += (near - b.open) * Math.min(1, dt * 2.5); b.m.rotation.z = b.open * 1.35; }
  }
  return {
    site: { id: 'garrison', label: C.label, group, features, runway: R, gates: C.gates, booms, shelters, pads: pads.map(([x, z]) => ({ x, z, y: y + 0.1 })), vehicles, soldiers, range },
    areas: [{ ...S, color: '#8b8a62' }, { x0: R.x0, x1: R.x1, z0: R.z - R.halfW, z1: R.z + R.halfW, color: '#5b5a5c' }, { x0: A.x0, x1: A.x1, z0: -687.5, z1: -585, color: '#8d8a82' }],
    chunks: [{ group, x: (S.x0 + S.x1) / 2, z: (S.z0 + S.z1) / 2, r: 560 }], colliders, surfaces, updaters: [update],
    places: [{ kind: 'army', x: C.gates[0].x + 2, z: C.gates[0].z, label: C.label }, { kind: 'airport', x: -600, z: -640, label: 'Garrison airfield' }],
  };
}
