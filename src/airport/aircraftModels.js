// Aircraft built in Blender (tools/blender/movers.py), palette liveries: small prop plane, regional jet,
// airliner. Local space: +Z = nose, +Y up, origin on the ground under the fuselage centre with
// the gear down. Parts returned for animation: gear (scaled to retract), props (spin), nav lights
// (red left / green right wingtip), strobe + beacon (blink), engine glow discs.
import * as THREE from 'three';
import { modelMeta, hasModel } from '../art/assets.js';
import { lodMesh } from '../world/scatter.js';
import { MAT } from '../art/materials.js';

export const AIRCRAFT = {
  prop: { label: 'Prop plane', L: 11, span: 14, r: 0.75, gearH: 1.3, vr: 34, vapp: 36, accel: 2.6, climb: 0.14, taxi: 7, prop: true, wing: 'high' },
  regional: { label: 'Regional jet', L: 26, span: 22, r: 1.35, gearH: 2.0, vr: 58, vapp: 60, accel: 3.0, climb: 0.12, taxi: 8, tailEngines: true, tTail: true },
  airliner: { label: 'Airliner', L: 38, span: 34, r: 2.0, gearH: 2.9, vr: 70, vapp: 68, accel: 3.6, climb: 0.1, taxi: 8, wingEngines: true },
};
const LIVERIES = [['#f4f1e8', '#2f6fc0', '#e2c25a'], ['#f4f1e8', '#c8322a', '#26262a'], ['#e9e6dc', '#2f6b5a', '#e2b33a'], ['#f4f1e8', '#d86c3d', '#3d5f8a']];
const BASIC = (c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });

/** Build one aircraft from its Blender model. Returns { group, body, gear, props, navL, navR, strobe, beacon, glows, cfg }. */
export function buildAircraft(type, liveryIndex = 0) {
  const c = AIRCRAFT[type], [base, tail, stripe] = LIVERIES[liveryIndex % LIVERIES.length], id = `air.${type}`;
  const M = modelMeta(id), colours = { base, tail, stripe }, FAR = [60, 220];
  const body = lodMesh(id, colours, MAT.solid, FAR); body.name = `aircraft-${type}`;
  const group = new THREE.Group(); group.add(body);
  // Gear: one mesh hung from the belly line, scaled in y to retract.
  const gear = new THREE.Group(), gm = lodMesh(`${id}.gear`, colours, MAT.solid, FAR);
  gm.position.y = -c.gearH; gear.add(gm); gear.position.y = c.gearH; group.add(gear);
  if (hasModel(`${id}.glass`)) { const g = lodMesh(`${id}.glass`, colours, MAT.glass, FAR); g.castShadow = false; g.renderOrder = 3; group.add(g); }
  const props = [];
  if (M.prop) { const p = lodMesh('air.propeller', {}, MAT.solid, FAR); p.position.set(...M.prop); group.add(p); props.push(p); }
  // Lights.
  const lamp = (col, [x, y, z], s = 0.12) => { const m = new THREE.Mesh(new THREE.SphereGeometry(s, 10, 7), BASIC(col)); m.position.set(x, y, z); group.add(m); return m; };
  const [nx, ny, nz] = M.nav, navL = lamp('#ff2a2a', [nx, ny, nz]), navR = lamp('#2aff6a', [-nx, ny, nz]);
  const strobe = lamp('#ffffff', M.strobe, 0.14), beacon = lamp('#ff3b2a', M.beacon, 0.16);
  const glows = M.glows.map(([x, y, z, r]) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 20).rotateY(Math.PI), new THREE.MeshBasicMaterial({ color: '#ffb36a', toneMapped: false, transparent: true, opacity: 0.2, depthWrite: false })); m.position.set(x, y, z); group.add(m); return m; });
  return { group, body, gear, props, navL, navR, strobe, beacon, glows, cfg: c, type, yC: M.yC };
}
