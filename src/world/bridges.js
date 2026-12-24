// River bridges: Blender arches (tools/blender/works.py, civic.bridge) under the road, solid decks and parapets.
import * as THREE from 'three';
import { place } from './scatter.js';

export function buildBridges({ terrain }) {
  const colliders = [], list = [];
  for (const d of terrain.decks) {
    const S = d.samples, a = S[0], b = S[S.length - 1], len = Math.hypot(b.x - a.x, b.z - a.z), mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }, rot = Math.atan2(b.x - a.x, b.z - a.z);
    // Solid deck, one block per few metres of road so it follows bends and slopes.
    for (let i = 0; i + 1 < S.length; i += 2) {
      const p = S[i], q = S[Math.min(S.length - 1, i + 2)], l = Math.hypot(q.x - p.x, q.z - p.z); if (l < 0.01) continue; const yaw = Math.atan2(q.x - p.x, q.z - p.z), pitch = Math.atan2(q.h - p.h, l), y = (p.h + q.h) / 2;
      colliders.push({ x: (p.x + q.x) / 2, y: y - 0.3 / Math.cos(pitch), z: (p.z + q.z) / 2, hx: d.half, hy: 0.3, hz: l / 2 + 0.05, rot: yaw, rotX: -pitch, tag: 'terrain', owner: 'river-bridge' });
      for (const s of [-1, 1]) colliders.push({ x: (p.x + q.x) / 2 + s * Math.cos(yaw) * (d.half - 0.2), y: y + 0.5, z: (p.z + q.z) / 2 - s * Math.sin(yaw) * (d.half - 0.2), hx: 0.22, hy: 0.55, hz: l / 2 + 0.05, rot: yaw, rotX: -pitch, tag: 'bridge', owner: 'parapet' });
    }
    const m = new THREE.Matrix4(), pitch = Math.atan2(b.h - a.h, len), e = new THREE.Euler(-pitch, rot, 0, 'YXZ'), y = terrain.getHeight(mid.x, mid.z), p = place('civic.bridge', mid.x, y, mid.z, { rot }); p.set.setMatrixAt(p.i, m.compose(new THREE.Vector3(mid.x, y, mid.z), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(1, 1, len / 44)));
    list.push({ x: mid.x, z: mid.z, y, rot, len, road: d.road.name });
  }
  return { colliders, list };
}
