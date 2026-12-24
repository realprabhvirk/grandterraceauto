// Breakable street furniture (all instanced): timber power poles with wires along Grand
// Terrace, regulatory signs (give way / speed 50 / no through road), bollards at the
// cul-de-sac heads, kerbside wheelie bins and letterboxes for the regular houses.
// Returns breakable set definitions; main.js registers them with combat/breakables.js.
import * as THREE from 'three';
import { PALETTE } from '../art/palette.js';
import { standAt } from './scatter.js';
import { signFaces } from './signFaces.js';
import { ROAD } from './roadNetwork.js';
import { lotToWorld } from './layout.js';
import { VARIANTS } from './houses.js';
import { makeRng } from '../utils/rng.js';

export function buildStreetProps(world) {
  const { network, layout, terrain } = world;
  const rng = makeRng(919);
  const group = new THREE.Group();
  group.name = 'street-props';
  const defs = [];
  const occupied = [];
  const free = (x, z, r) => !occupied.some((o) => Math.hypot(o.x - x, o.z - z) < r) && !layout.cuts.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 1);

  // --- Power poles along one side of Grand Terrace, with sagging wires ---------------------
  const S = network.main.samples, poles = [];
  for (let s = 20; s < network.main.length - 20; s += 42) {
    const p = S[Math.round(s / ROAD.step)];
    const lat = -(ROAD.curbOut + 0.3);
    const x = p.x + p.nx * lat, z = p.z + p.nz * lat;
    if (network.junctions.some((j) => Math.hypot(j.x - x, j.z - z) < 16) || !free(x, z, 5)) continue;
    poles.push({ x, y: terrain.getHeight(x, z) - 0.05, z, rot: Math.atan2(p.tx, p.tz) });
    occupied.push({ x, z });
  }
  // Every fifth pole carries a transformer. Both kinds share one item list, so each set hides the other's.
  const poleSets = ['pole.power', 'pole.transformer'].map((id, k) => standAt(id, poles.map((p, i) => ({ ...p, s: (i % 5 === 2) === (k === 1) ? 1 : 1e-6 }))));
  // Wires: 3 sagging lines between consecutive poles (one LineSegments).
  const wire = [];
  for (let i = 0; i + 1 < poles.length; i++) {
    const a = poles[i], b = poles[i + 1];
    if (Math.hypot(a.x - b.x, a.z - b.z) > 70) continue;
    for (const dx of [-0.75, 0, 0.75]) {
      const ax = a.x + Math.cos(a.rot) * dx + Math.sin(a.rot) * 0.16, az = a.z - Math.sin(a.rot) * dx + Math.cos(a.rot) * 0.16;
      const bx = b.x + Math.cos(b.rot) * dx + Math.sin(b.rot) * 0.16, bz = b.z - Math.sin(b.rot) * dx + Math.cos(b.rot) * 0.16;
      for (let k = 0; k < 8; k++) {
        const t0 = k / 8, t1 = (k + 1) / 8, sag = (t) => -Math.sin(t * Math.PI) * 0.7 + 0.02;
        wire.push(ax + (bx - ax) * t0, a.y + 8.55 + (b.y - a.y) * t0 + sag(t0), az + (bz - az) * t0);
        wire.push(ax + (bx - ax) * t1, a.y + 8.55 + (b.y - a.y) * t1 + sag(t1), az + (bz - az) * t1);
      }
    }
  }
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.Float32BufferAttribute(wire, 3));
  group.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#2b2b2b' })));
  defs.push({ name: 'powerPole', meshes: poleSets.map((mesh) => ({ mesh, mode: 'follow' })), items: poles, r: 0.16, h: 9, toughness: 9, carDamage: 25, sparks: true });

  // --- Regulatory signs -----------------------------------------------------------------------
  const signs = [[], [], []];
  for (const j of network.junctions) {
    const b = j.branch.samples[Math.round(12 / ROAD.step)];
    // Give way on the branch's outbound (left) side; no-through-road on the inbound side.
    const gx = b.x + b.nx * (ROAD.curbOut + 0.6), gz = b.z + b.nz * (ROAD.curbOut + 0.6);
    signs[0].push({ x: gx, y: terrain.getHeight(gx, gz), z: gz, rot: Math.atan2(-b.tx, -b.tz) });
    const nx = b.x - b.nx * (ROAD.curbOut + 0.6), nz = b.z - b.nz * (ROAD.curbOut + 0.6);
    signs[2].push({ x: nx, y: terrain.getHeight(nx, nz), z: nz, rot: Math.atan2(b.tx, b.tz) });
  }
  for (const [s0, side] of [[30, -1], [network.main.length - 30, 1]]) {
    const p = S[Math.round(s0 / ROAD.step)];
    const x = p.x + p.nx * side * (ROAD.curbOut + 0.6), z = p.z + p.nz * side * (ROAD.curbOut + 0.6);
    signs[1].push({ x, y: terrain.getHeight(x, z), z, rot: Math.atan2(p.tx * -side, p.tz * -side) });
  }
  // 0: give way, 1: speed 50, 2: no through road.
  [['sign', 'give'], ['signLimit', 'round'], ['signDeadEnd', 'rect']].forEach(([name, kind], i) => {
    const face = signFaces(kind, signs[i]);
    group.add(face);
    defs.push({ name, meshes: [{ mesh: standAt(`sign.${kind}`, signs[i]), mode: 'follow' }, { mesh: face, mode: 'follow' }], items: signs[i], r: 0.08, h: 2.7, toughness: 5, carDamage: 6 });
  });

  // --- Bollards round the cul-de-sac heads ------------------------------------------------------
  const bollards = [];
  for (const pad of network.pads) {
    const back = Math.atan2(pad.inZ, pad.inX);
    for (const da of [-0.45, -0.15, 0.15, 0.45]) {
      const a = back + da, r = pad.r + (ROAD.pathOut - ROAD.halfW) + 0.4;
      const x = pad.x + Math.cos(a) * r, z = pad.z + Math.sin(a) * r;
      if (!free(x, z, 1.5)) continue;
      bollards.push({ x, y: terrain.getHeight(x, z), z, rot: 0 });
    }
  }
  const bollardMesh = standAt('street.bollard', bollards);
  defs.push({ name: 'bollard', meshes: [{ mesh: bollardMesh, mode: 'follow' }], items: bollards, r: 0.12, h: 1, toughness: 7, carDamage: 12 });

  // --- Letterboxes (every regular house) + bins out on the kerb (some houses: bin day) -----------
  const boxes = [], bins = [];
  for (const lot of layout.regular) {
    const v = VARIANTS[lot.variant];
    const lx = v.garageX + (v.garageX > 0 ? -v.driveW / 2 - 0.9 : v.driveW / 2 + 0.9);
    const front = (ROAD.boundary + v.frontYard + v.d / 2) - ROAD.boundary - 0.35;
    const p = lotToWorld(lot, lx, front);
    boxes.push({ x: p.x, y: terrain.getHeight(p.x, p.z), z: p.z, rot: lot.rot });
    if (rng.chance(0.45)) {
      const q = lotToWorld(lot, lx + (v.garageX > 0 ? -1.1 : 1.1), front + 1.7);
      bins.push({ x: q.x, y: terrain.getHeight(q.x, q.z), z: q.z, rot: lot.rot });
    }
  }
  const L = PALETTE.street.letterboxes;
  const lbMesh = standAt('street.letterbox', boxes, { tint: (_, i) => L[(i * 5) % L.length] });
  defs.push({ name: 'letterbox', meshes: [{ mesh: lbMesh, mode: 'follow' }], items: boxes, r: 0.2, h: 1.3, toughness: 3, carDamage: 3 });
  const binMesh = standAt('street.wheelie', bins, { tint: (_, i) => PALETTE.street.binLids[i % 2] });
  defs.push({ name: 'bin', meshes: [{ mesh: binMesh, mode: 'follow' }], items: bins, r: 0.36, h: 1, toughness: 2, carDamage: 2 });

  return { group, defs };
}
