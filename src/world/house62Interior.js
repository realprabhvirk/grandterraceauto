// 62 Grand Terrace - interior (first pass): entry hall + stairs, open living / dining /
// kitchen, garage; upstairs landing/rumpus, 3 bedrooms and a bathroom. Low-poly furniture
// merged into one mesh. 4 non-shadow point lights (always present, intensity 0 when off,
// so no shader recompiles). Everything is in lot-local space (+X right as seen from the
// street, +Z toward the street), matching heroHouse62.js.
//
// TWEAK THE LAYOUT HERE: rooms, partitions, door openings, stairs and furniture spots.
import * as THREE from 'three';
import { PALETTE } from '../art/palette.js';
import { MAT } from '../art/materials.js';
import { boxB, cylinder, merge } from '../utils/geom.js';
import { flatModel } from '../art/assets.js';
import { partition } from './wallSlab.js';

const I = PALETTE.interior;

export const INTERIOR = {
  floorY: 0.15,          // ground floor finished level (same as the porch)
  upperY: 3.15,          // upstairs finished level
  upperSlab: [3.0, 3.15],
  groundCeil: 2.97, upperCeil: 5.88,
  door: { w: 0.9, h: 2.1 },
  // Room boxes (for reference + floor finishes): [x0, x1, z0, z1]
  rooms: {
    living: [-9.4, 0.5, -1.0, 4.6], dining: [-9.4, 0.5, -3.0, -1.0], kitchen: [-9.4, 0.5, -6, -3.0],
    hall: [0.5, 3.9, -6, 3.2], garage: [3.9, 10.2, -6, 5.0],
    rumpus: [-3.0, 4.2, -6, 2.6], bed2: [-7.6, -3.0, -1.6, 2.6], bed3: [-7.6, -3.0, -6, -1.6],
    master: [4.2, 9.2, -2.0, 3.3], bath: [4.2, 9.2, -6, -2.0],
  },
  // Stairs rise toward the street from the back of the hall.
  stair: { x0: 2.25, x1: 3.75, zBottom: -5.2, zTop: -0.9, steps: 16 },
  // Partitions: [axis, at, from, to, openings[[a, b]]] - axis 'z' = wall runs along z at x = at.
  ground: [
    ['z', 0.5, -6, 3.2, [[-2.6, 1.6, 2.5]]],      // living | hall (wide open-plan opening)
    ['z', 3.9, -6, 3.2, [[1.7, 2.6]]],            // hall | garage (internal door)
  ],
  upper: [
    ['z', -3.0, -6, 2.6, [[0.4, 1.3], [-3.6, -2.7]]], // rumpus | bed 2 + bed 3
    ['x', -1.6, -7.6, -3.0, []],                      // bed 2 | bed 3
    ['z', 4.2, -6, 2.6, [[0.6, 1.5], [-4.4, -3.5]]],  // landing | master + bathroom
    ['x', -2.0, 4.2, 9.2, []],                        // master | bathroom
  ],
  lights: [[-5.0, 2.65, 1.8], [-5.5, 2.65, -4.0], [1.4, 2.65, -1.0], [0.4, 5.55, 0.2]],
  lightIntensity: 16,
  nearDist: 25,          // interior only renders / lights within this distance of the house
};

// ---------------------------------------------------------------------------------
// Furniture: Blender pieces (tools/blender/home.py), front = +z before turning. Merged with the rooms, so all of it is one draw.
// ---------------------------------------------------------------------------------
function furniture(s, lamps) {
  const F = INTERIOR.floorY, U = INTERIOR.upperY, G = 0.08, Q = Math.PI / 2;
  const put = (id, x, y, z, rot = 0, list = s) => list.push(flatModel(`home.${id}`).rotateY(rot).translate(x, y, z)), lamp = (id, x, y, z) => put(id, x, y, z, 0, lamps);
  const plant = (x, y, z, r = 0.3) => { s.push(cylinder(0.17, 0.13, 0.3, 14, x, y, z, I.pot)); s.push(flatModel('cordyline', { paint: I.plant, paintb: '#6f9a4a' }, 0).scale(r * 2.9, r * 3.4, r * 2.9).translate(x, y + 0.27, z)); };
  const art = (k, x, y, z, rot, w = 1) => s.push(flatModel(`shop.art${k}`).scale(w, w, 1).rotateY(rot).translate(x, y, z));
  // Living, dining, kitchen
  put('rug.living', -6.2, F, 2.3); put('sofa', -4.6, F, 2.3, -Q); put('coffee', -6.35, F, 2.3, Q); put('tv', -8.98, F, 2.3, Q); put('armchair', -6.5, F, 3.75, Math.PI - 0.35); put('floorlamp', -3.6, F, 0.85); lamp('shade.floor', -3.54, F + 1.5, 0.85); plant(-8.9, F, 4.1, 0.38); art(0, 0.38, F + 1.65, 2.6, -Q); art(2, 0.38, F + 1.7, 0.6, -Q, 0.9);
  put('dtable', -5.0, F, -2.0); for (const dx of [-0.65, 0, 0.65]) { put('dchair', -5 + dx, F, -2.72); put('dchair', -5 + dx, F, -1.28, Math.PI); } put('pendant', -5, 2.35, -2); lamp('shade.pendant', -5, 2.38, -2);
  put('kitchen', -5.7, F, -5.49); put('fridge', -1.6, F, -5.55); put('island', -5.4, F, -3.6); for (const dx of [-0.8, 0, 0.8]) put('stool', -5.4 + dx, F, -2.72, Math.PI); for (const dx of [-0.7, 0.7]) { put('pendant', -5.4 + dx, 2.35, -3.6); lamp('shade.small', -5.4 + dx, 2.42, -3.6); }
  // Hall, garage with Harmz's gym
  put('console', 0.78, F, -4.8, Q); put('mirror', 0.62, F + 1.55, -4.8, Q); plant(0.85, F, 2.7); art(1, 0.63, F + 1.7, -1.55 - 1.6, Q, 0.8);
  put('shelving', 9.75, G, -3.8, -Q); put('workbench', 5.4, G, -5.5); put('gym', 7.9, G, -3.75);
  // Upstairs
  put('rug.rumpus', -0.9, U, -3.4); put('books', -2.76, U, -4.75, Q); put('bean', -1.25, U, -3.05); put('bean.b', -0.15, U, -2.5); plant(3.9, U, 2.2, 0.32); art(0, -2.88, U + 1.6, -1.6, Q, 0.8);
  put('bed.master', 6.7, U, -0.82); for (const dx of [-1.17, 1.17]) { put('bedside', 6.7 + dx, U, -1.62); lamp('shade.table', 6.7 + dx + 0.06, U + 0.66, -1.62); } put('robe', 8.82, U, 1.2, -Q); put('rug.small', 6.7, U, 1.45); art(2, 6.7, U + 1.75, -1.9, 0, 1.1);
  put('bath', 7.9, U, -5.45); put('vanity', 5.3, U, -2.36, Math.PI); put('mirror', 5.3, U + 1.55, -2.1, Math.PI); put('loo', 4.72, U, -5.5); put('shower', 7.0, U, -5.25);
  put('bed.single', -6.6, U, 0.55); put('desk', -4.0, U, 2.2, Math.PI); put('gchair', -4.05, U, 1.5, 0.25); s.push(flatModel('home.robe').scale(0.42, 1, 1).rotateY(0).translate(-3.72, U, -1.2)); art(1, -5.2, U + 1.7, -1.5, 0, 0.8);
  put('bed.guest', -5.4, U, -4.72); s.push(flatModel('home.robe').scale(0.66, 1, 1).rotateY(Q).translate(-7.25, U, -2.6)); put('rug.small', -5.0, U, -2.75);
}

/**
 * Build the interior.
 * @param windows  [{x, y, z, w, h, face}] window openings recorded by heroHouse62.js
 *                 (the outer face); inner "view out" panes are placed on the lining.
 * @returns { group, colliders (lot-local boxes, some with rotX), lights[], update() }
 */
export function buildInterior(windows) {
  const solid = [], lamps = [], panes = [];
  const out = { solid, colliders: [] };
  const D = INTERIOR.door, F = INTERIOR.floorY, U = INTERIOR.upperY;

  // --- Floors -----------------------------------------------------------------------------
  const floor = (x0, x1, z0, z1, y0, y1, color, collide = true) => {
    solid.push(boxB(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, y0, (z0 + z1) / 2, color, { jitter: 0.03 }));
    if (collide) out.colliders.push({ x0, x1, z0, z1, y0, y1 });
  };
  floor(-9.2, 0.5, -5.8, 4.4, 0, F, I.timber);
  floor(0.5, 3.9, -5.8, 3.2, 0, F, I.tile);
  floor(3.9, 10.0, -5.8, 5.0, 0, 0.08, I.garageFloor);
  // Upstairs slab with the stair void cut out.
  const St = INTERIOR.stair, [s0, s1] = INTERIOR.upperSlab;
  for (const [x0, x1, z0, z1, c] of [
    [-7.6, St.x0, -6, 2.6, I.carpet], [St.x1, 4.2, -6, 2.6, I.carpet],
    [St.x0, St.x1, -6, St.zBottom, I.carpet], [St.x0, St.x1, St.zTop, 2.6, I.carpet],
    [4.2, 9.2, -2.0, 3.3, I.carpet], [4.2, 9.2, -6, -2.0, I.wetTile],
  ]) {
    floor(x0, x1, z0, z1, s0 + 0.02, s1, c);
    solid.push(boxB(x1 - x0, 0.02, z1 - z0, (x0 + x1) / 2, s0, (z0 + z1) / 2, `${I.ceiling}@plain`, { jitter: 0.01 }));
  }
  // Ground-floor ceilings outside the upstairs footprint (under the lower roof), and the
  // upstairs ceiling. Downward planes only (no edges to see from inside).
  const ceil = (x0, x1, z0, z1, y) => {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2);
    solid.push(paintPlane(g, I.ceiling));
    out.colliders.push({ x0, x1, z0, z1, y0: y, y1: y + 0.08 });
  };
  ceil(-9.4, -7.6, -6, 4.6, INTERIOR.groundCeil);
  ceil(-7.6, 0.5, 2.6, 4.6, INTERIOR.groundCeil);
  ceil(0.5, 3.9, 2.6, 3.2, INTERIOR.groundCeil);
  ceil(3.9, 10.2, 3.3, 5.0, INTERIOR.groundCeil);
  ceil(9.2, 10.2, -6, 3.3, INTERIOR.groundCeil);
  ceil(-7.6, 4.2, -6, 2.6, INTERIOR.upperCeil);
  ceil(4.2, 9.2, -6, 3.3, INTERIOR.upperCeil);

  // --- Partitions with door openings --------------------------------------------------------
  for (const [axis, at, from, to, ops] of INTERIOR.ground) {
    partition(out, { axis, at, from, to, y0: 0, y1: INTERIOR.groundCeil + 0.03, color: `${I.wall}@plain`, openings: ops.map(([a, b, top]) => ({ a, b, top: top ?? D.h })) });
  }
  for (const [axis, at, from, to, ops] of INTERIOR.upper) {
    partition(out, { axis, at, from, to, y0: U - 0.02, y1: INTERIOR.upperCeil + 0.03, color: `${I.wallWarm}@plain`, openings: ops.map(([a, b]) => ({ a, b, top: U + D.h })) });
  }

  // --- Stairs: solid treads, stringer, handrail; ramp collider + under-stair cupboard --------
  const rise = (U - F) / St.steps, run = (St.zTop - St.zBottom) / St.steps;
  for (let i = 0; i < St.steps; i++) {
    const za = St.zBottom + i * run;
    solid.push(boxB(St.x1 - St.x0, F + (i + 1) * rise, run, (St.x0 + St.x1) / 2, 0, za + run / 2, i % 2 ? I.stair : '#a37b57', { jitter: 0.03 }));
  }
  const len = Math.hypot(St.zTop - St.zBottom, U - F), ang = Math.atan2(U - F, St.zTop - St.zBottom);
  out.colliders.push({ x0: St.x0, x1: St.x1, z0: (St.zBottom + St.zTop) / 2 - len / 2, z1: (St.zBottom + St.zTop) / 2 + len / 2, y0: (F + U) / 2 - 0.06, y1: (F + U) / 2 + 0.06, rotX: -ang });
  out.colliders.push({ x0: St.x0, x1: St.x1, z0: St.zTop - 1.7, z1: St.zTop, y0: 0, y1: 1.85 }); // nobody walks under the top flight
  // Handrail along the open side + balustrade round the stair void upstairs.
  for (let i = 0; i <= 8; i++) {
    const z = St.zBottom + (i / 8) * (St.zTop - St.zBottom), y = F + (i / 8) * (U - F);
    solid.push(boxB(0.04, 0.9, 0.04, St.x0 + 0.04, y, z, I.rail));
  }
  const railLen = Math.hypot(St.zTop - St.zBottom, U - F);
  const rail = new THREE.BoxGeometry(0.06, 0.06, railLen).rotateX(-ang).translate(St.x0 + 0.04, (F + U) / 2 + 0.9, (St.zBottom + St.zTop) / 2);
  solid.push(paintPlane(rail, I.rail));
  for (const [x0, x1, z0, z1] of [[St.x0 - 0.04, St.x0 + 0.04, St.zBottom, St.zTop], [St.x0, St.x1, St.zBottom - 0.04, St.zBottom + 0.04], [St.x1 - 0.04, St.x1 + 0.04, St.zBottom, St.zTop - 0.2]]) {
    solid.push(boxB(x1 - x0, 0.06, z1 - z0, (x0 + x1) / 2, U + 0.95, (z0 + z1) / 2, I.rail));
    const n = Math.max(2, Math.round(Math.max(x1 - x0, z1 - z0) / 0.3));
    for (let k = 0; k <= n; k++) {
      const t = k / n;
      solid.push(boxB(0.03, 0.95, 0.03, x0 + (x1 - x0) * t, U, z0 + (z1 - z0) * t, I.rail));
    }
    out.colliders.push({ x0, x1, z0, z1, y0: U, y1: U + 1.0 });
  }

  furniture(solid, lamps);
  // Furniture colliders (rough boxes so you can't walk through the big pieces).
  for (const b of [
    [-5.1, -4.1, 1.0, 3.6, F, F + 0.85], [-9.3, -8.8, 1.3, 3.3, F, F + 0.6], [-6.0, -4.0, -2.5, -1.5, F, F + 0.8],
    [-8.8, -2.6, -6, -5.3, F, F + 0.9], [-6.7, -4.1, -4.1, -3.1, F, F + 0.9], [-2.05, -1.15, -6, -5.25, F, F + 1.9],
    [5.85, 7.55, -1.65, 0.45, U, U + 0.6], [-7.15, -6.05, -0.45, 1.65, U, U + 0.6], [-6.15, -4.65, -5.65, -3.55, U, U + 0.6],
    [7.05, 8.75, -5.9, -5.1, U, U + 0.6], [9.6, 10.1, -5.3, -2.3, 0.08, 2.1], [4.3, 6.5, -5.9, -5.15, 0.08, 1.0], [7.55, 8.25, -4.5, -3.05, 0.08, 0.6], [-6.85, -6.15, 3.4, 4.1, F, F + 0.8], [-6.65, -6.05, 1.75, 2.85, F, F + 0.45], [4.7, 5.9, -2.65, -2.1, U, U + 0.9], [-4.65, -3.4, 1.9, 2.5, U, U + 0.8], [8.5, 9.15, 0, 2.4, U, U + 2.2], [-2.95, -2.55, -5.65, -3.85, U, U + 1.95],
  ]) out.colliders.push({ x0: b[0], x1: b[1], z0: b[2], z1: b[3], y0: b[4], y1: b[5] });

  // --- Inner "view out" panes on the lining behind every window ------------------------------
  windows.forEach((wdw, k) => {
    const t = 0.225; // just proud of the lining, or the two flicker
    const g = wdw.face === 'z' ? new THREE.PlaneGeometry(wdw.w, wdw.h).rotateY(Math.PI).translate(wdw.x, wdw.y, wdw.z - t)
      : wdw.face === '-z' ? new THREE.PlaneGeometry(wdw.w, wdw.h).translate(wdw.x, wdw.y, wdw.z + t)
      : wdw.face === 'x' ? new THREE.PlaneGeometry(wdw.w, wdw.h).rotateY(-Math.PI / 2).translate(wdw.x - t, wdw.y, wdw.z)
      : new THREE.PlaneGeometry(wdw.w, wdw.h).rotateY(Math.PI / 2).translate(wdw.x + t, wdw.y, wdw.z);
    const uv = g.attributes.uv, u0 = (k * 0.37) % 0.6, wide = Math.min(0.4, wdw.w * 0.16); for (let i = 0; i < uv.count; i++) uv.setXY(i, u0 + uv.getX(i) * wide, 0.12 + uv.getY(i) * 0.8); // every window looks out on another bit of garden
    panes.push(g); dress(wdw, t);
  });
  /** Frame, sill, glazing bars and, in the rooms people sit and sleep in, curtains on a rod. */
  function dress({ x, y, z, w, h, face }, t) {
    const side = face.endsWith('x'), s = face.startsWith('-') ? 1 : -1, at = side ? x + s * t : z + s * t, c = side ? z : x; // s: which way is into the room
    const box = (bw, bh, bd, u, y0, d, col) => solid.push(side ? boxB(bd, bh, bw, at + s * d, y0, c + u, col, { jitter: 0.015 }) : boxB(bw, bh, bd, c + u, y0, at + s * d, col, { jitter: 0.015 }));
    const W0 = '#f4f1ea@paintedmetal', lo = y - h / 2, up = y > INTERIOR.upperY; for (const e of [-1, 1]) { box(0.07, h + 0.14, 0.05, e * (w / 2 + 0.035), lo - 0.07, 0.02, W0); box(w, 0.07, 0.05, 0, e < 0 ? lo - 0.07 : lo + h, 0.02, W0); }
    box(w + 0.24, 0.035, 0.09, 0, lo - 0.1, 0.035, W0); if (w > 0.85) for (let n = 1, m = Math.max(2, Math.round(w / 0.8)); n < m; n++) box(0.035, h, 0.03, -w / 2 + n * w / m, lo, 0.012, W0); if (h > 1) box(w, 0.035, 0.03, 0, lo + h * 0.62, 0.012, W0);
    const soft = up ? !(x > 4.2 && z < -2) : x < 0.5 && z > -2.6; if (!soft || w < 0.7) return; const top = lo + h + 0.2, foot = Math.max((up ? INTERIOR.upperY : INTERIOR.floorY) + 0.04, lo - 0.55), tone = up ? (x < -3 ? '#4d7480@fabric' : '#c9784f@fabric') : '#e4d8c2@fabric';
    box(w + 0.7, 0.03, 0.03, 0, top, 0.13, '#2c2d30@paintedmetal'); for (const e of [-1, 1]) for (let n = 0; n < 6; n++) box(0.062, top - foot, 0.05, e * (w / 2 + 0.24 - n * 0.056), foot, 0.11 + (n % 2) * 0.035, tone);
  }

  const group = new THREE.Group();
  group.name = 'hero-62-interior';
  const solidMesh = new THREE.Mesh(merge(solid), MAT.solid);
  solidMesh.receiveShadow = true;
  solidMesh.castShadow = true;
  const lampMesh = new THREE.Mesh(merge(lamps), MAT.interiorLamp);
  const paneMesh = new THREE.Mesh(mergePlain(panes), MAT.innerPane);
  group.add(solidMesh, lampMesh, paneMesh);

  const lights = INTERIOR.lights.map(([x, y, z]) => {
    const l = new THREE.PointLight('#ffd7a3', 0, 9, 2);
    l.position.set(x, y, z);
    l.castShadow = false;
    return l;
  });
  return { group, colliders: out.colliders, lights };
}

function paintPlane(g, color) {
  for (const n of Object.keys(g.attributes)) if (n !== 'position' && n !== 'normal') g.deleteAttribute(n);
  const geo = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color), n = geo.attributes.position.count, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}
function mergePlain(list) {
  const pos = [], nrm = [], uv = [];
  for (const g0 of list) {
    const g = g0.index ? g0.toNonIndexed() : g0;
    pos.push(...g.attributes.position.array);
    nrm.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3)); out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return out;
}
