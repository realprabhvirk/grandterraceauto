// What stands between the towers: shops under them, mid-rise blocks, the old quarter with its stalls, villas, the metro, the big wheel, the
// beach club and the small things on the pavements. Positions are in dubaiConfig.js, models in tools/blender/dubai2.py.
import * as THREE from 'three';
import { DUBAI as D } from './dubaiConfig.js';
import { WATER_Y } from '../world/terrain.js';
import { frame, makeChunk } from '../town/townKit.js';
import { MAT } from '../art/materials.js';
import { modelGeometry } from '../art/assets.js';
import { PALETTE } from '../art/palette.js';
import { plantTree } from '../world/plants.js';
import { typeOf } from '../vehicles/vehicleTypes.js';
import { CAR_MAT } from '../vehicles/carMaterials.js';
import { CAR_TYPES } from '../vehicles/carTypes.js';

const PAINT = ['#d8271c', '#101216', '#f0b51e', '#e9e6de', '#2456c8', '#1f9a5a', '#d8a742', '#7a2f3a', '#8a8f94'], WHEEL = { suv: 'alloy', royale: 'alloy', saloon: 'sport' };
/** A car for the ring roads: real models, no physics of its own. */
export function carParts(type, k) {
  const cfg = typeOf(type), id = cfg.parts || (CAR_TYPES[type] && { body: `${type}.body`, glass: `${type}.glass`, head: `${type}.head`, tail: `${type}.tail` }), group = new THREE.Group(), wheels = [], c = { paint: PAINT[(k * 2 + type.length) % PAINT.length], paintb: '#d9d3c4', pane: '#1d2a33', lamp: '#fff6e0', rim: '#c9cdd0', ...cfg.colours };
  for (const [part, mat] of [['body', MAT.solid], ['glass', CAR_MAT.glass], ['head', CAR_MAT.headOff], ['tail', CAR_MAT.tailOff]]) { if (!id[part]) continue; const m = new THREE.Mesh(modelGeometry(id[part], c), mat); m.castShadow = part === 'body'; m.receiveShadow = true; group.add(m); }
  for (const s of [-1, 1]) for (const e of [-1, 1]) { const m = new THREE.Mesh(modelGeometry(`wheel.${WHEEL[type] || 'sport'}`, { rim: c.rim }), MAT.solid); m.position.set(s * cfg.track / 2, cfg.wheelR, e * cfg.wheelBase / 2); m.scale.set(s * cfg.wheelW, cfg.wheelR, cfg.wheelR); m.castShadow = true; group.add(m); wheels.push(m); }
  return { type, cfg, group, wheels };
}

export function createDubaiFill({ physics, people, group, at, mesh, solid, round, spawn, W, rng, ground }) {
  const G = D.ground, st = { a: 0, metro: { x: D.metro.from + 40, dir: 1, wait: 0, stop: null, v: 0 } }, E = D.eye, M = D.metro, cabins = [], train = []; let rim = null, lights = null;
  /** Which way a building at u, v should look: to the nearest street. */
  function towards(u, v) { let best = 0, bd = 1e9; for (const [a, b, c, d] of D.roads) { const h = a !== c, x = h ? Math.max(Math.min(a, c), Math.min(Math.max(a, c), u)) : a, y = h ? b : Math.max(Math.min(b, d), Math.min(Math.max(b, d), v)), l = Math.hypot(x - u, y - v); if (l < bd) { bd = l; best = Math.abs(x - u) > Math.abs(y - v) ? (x > u ? Math.PI / 2 : -Math.PI / 2) : y > v ? 0 : Math.PI; } } return best; }
  const F = frame(D.cx, D.cz, 0, 1, G), ch = makeChunk('gr-dubai2'), slab = (u0, u1, v0, v1, y, c) => ch.box(F, u1 - u0, 0.02, v1 - v0, (u0 + u1) / 2, y, (v0 + v1) / 2, c), turned = (yaw, w, d) => (Math.abs(Math.sin(yaw)) > 0.7 ? [d, w] : [w, d]);
  const flat = (u, v, y, r = 26) => { slab(u - r, u + r, v - r, v + r, y, '#c6bfae@concrete'); for (let k = -r + 4; k < r; k += 8) { slab(u + k - 0.12, u + k + 0.12, v - r, v + r, y + 0.004, '#a89f8c@concrete'); slab(u - r, u + r, v + k - 0.12, v + k + 0.12, y + 0.004, '#a89f8c@concrete'); } };
  function blocks() {
    const rad = { step: 20, sail: 18 };
    for (const [id, u, v, s] of D.towers) { const h = (rad[id] || 17) * s + D.podium.grow, k = h / 20, yaw = towards(u, v); at('dxb.podium', u, G, v, yaw, { scale: [k, 1, k] }); solid(h * 0.97, 4.3, h * 0.97, u, G + 4.3, v); flat(u, v, 0.010, h + 5); }
    const SIZE = { midrise: [28, 16, 28], office: [24, 22, 39], arcade: [36, 11, 10.6] };
    for (const [id, u, v, yaw, tone] of D.blocks) { const [w, d, h] = SIZE[id], [a, b] = turned(yaw, w, d), off = id === 'arcade' ? -1.5 : 0; at(`dxb.${id}`, u, G, v, yaw, { colours: { wall: D.tones[tone] } }); solid(a / 2, h / 2, b / 2, u + Math.sin(yaw) * off, G + h / 2, v + Math.cos(yaw) * off); slab(u - a / 2 - 3, u + a / 2 + 3, v - b / 2 - 3.6, v + b / 2 + 3.6, 0.0108, '#cfc8b8@concrete'); }
  }
  function souk() {
    const S = D.souk, warm = [], [u0, u1, v0, v1] = S.ground; slab(u0, u1, v0, v1, 0.012, '#c9ae7e@sand'); let k = 0; for (const [v, yaw] of S.rows) for (let u = S.u0; u <= S.u1; u += S.step, k++) { at('dxb.windhouse', u, G, v, yaw, { scale: [1, 0.92 + (k % 4) * 0.05, 1] }); solid(5.5, 3.3, 4.5, u, G + 3.3, v); solid(1.75, 6.3, 1.75, u + 2.9 * Math.cos(yaw), G + 6.3, v - 1.9 * Math.cos(yaw)); }
    for (const v of S.lanes) for (let u = S.u0 - 3; u < S.u1; u += 7) { at('dxb.garland', u, G, v, 0, { material: 'night' }); at('dxb.garland.wire', u, G, v, 0); warm.push([u, v]); }
    { const m = new THREE.Matrix4(), g = new THREE.InstancedMesh(new THREE.CircleGeometry(5.4, 22).rotateX(-Math.PI / 2), MAT.pool, warm.length); g.renderOrder = 4; warm.forEach(([u, v], i) => g.setMatrixAt(i, m.makeTranslation(D.cx + u, G + 0.06, D.cz + v))); g.computeBoundingSphere(); g.name = 'souk-light'; group.add(g); } // the bulbs light the lane
    k = 0; for (const v of S.lanes) for (let u = S.u0 + 5; u < S.u1; u += 8.4, k++) for (const s of [-1, 1]) { if ((k + (s > 0)) % 3 === 2) continue; const x = u + (s > 0 ? 3 : 0), z = v + s * 3.2, yaw = s > 0 ? Math.PI : 0; at(`dxb.stall${(k * 2 + (s > 0)) % 3}`, x, G, z, yaw); solid(1.6, 0.45, 0.65, x, G + 0.45, z); if (k % 2 === 0) { const p = W(x, z - s * -1.2); people.add({ id: `souk-${k}${s}`, look: k % 4 ? null : 'concierge', x: p.x, z: p.z, yaw, action: k % 3 ? 'look' : 'wave', label: '' }); st.folk ??= []; st.folk.push(people.list.at(-1)); } }
  }
  function villas() {
    const V = D.villas; let k = 0; for (const [a, b, s] of [V.west, V.east]) for (let u = a; u <= b; u += s, k++) { at('dxb.villa', u, G, V.v, 0, { colours: { wall: ['#e9dfcb', '#d8b48c', '#f3efe6', '#c9b08a'][k % 4] } }); solid(8.2, 3.7, 5.2, u, G + 3.7, V.v - 0.4); at('dxb.pool', u, G, V.pool, 0); solid(11, 0.85, 0.13, u, G + 0.85, V.pool + 5.42); for (const e of [-1, 1]) { solid(0.13, 0.85, 5.5, u + e * 10.92, G + 0.85, V.pool); at('dubai.lounger', u + e * 1.6 + 6, G + 0.1, V.pool - 1.5, Math.PI / 2 * e); } slab(u - 11, u + 11, V.v - 7, V.v + 7, 0.011, '#7f9a4f@grass'); }
  }
  function metro() {
    const y = G; for (let u = M.from; u < M.to; u += 20) { at('dxb.deck', u + 10, y, M.v); } solid((M.to - M.from) / 2, 0.8, 3, (M.from + M.to) / 2, y + 8.3, M.v); for (let u = M.from + 10; u < M.to; u += M.pillar) { if (Math.abs(u - 30) < 9 || Math.abs(u - 269) < 8 || Math.abs(u + 280) < 8) continue; at('dxb.pillar', u, y, M.v); round(1.1, 7.5, u, y, M.v, 'pole'); }
    for (const u of M.stops) { at('dxb.station', u, y, M.v, Math.PI); for (const s of [-1, 1]) solid(2.4, 4.7, 2.1, u + s * 16, y + 4.7, M.v - 8.3); solid(20, 0.6, 1.55, u, y + 9.3, M.v + 4.65); solid(20, 0.6, 1.55, u, y + 9.3, M.v - 4.65); }
    for (let k = 0; k < M.cars; k++) { const m = mesh('dxb.metro', M.from, y + 9.12, M.v + 1.42, Math.PI / 2); m.geometry = modelGeometry('dxb.metro', {}); train.push(m); }
  }
  function eye() {
    const y = WATER_Y + 1.7; at('dxb.eye.legs', E.u, y, E.v); slab(E.u - 40, E.u + 40, E.v - 32, E.v + 32, WATER_Y + 1.7 - G + 0.03, '#cfc8b8@concrete'); for (const s of [-1, 1]) for (const e of [-1, 1]) round(2.3, 14, E.u + s * 32.6, y, E.v + e * 10.6); solid(16, 1.6, 14, E.u, y + 1.6, E.v); solid(11, 0.15, 4.5, E.u, y + 3.35, E.v);
    for (const s of [-1, 1]) for (let k = 0; k < 10; k++) solid(1.6, 0.16 * (k + 1), 0.21, E.u + s * 13.5, y + 0.16 * (k + 1), E.v + 14.2 + (9 - k) * 0.42);
    rim = mesh('dxb.eye.rim', E.u, y + E.hub, E.v); lights = mesh('dxb.eye.lights', 0, 0, 0, 0, new THREE.MeshBasicMaterial({ vertexColors: true })); lights.castShadow = lights.receiveShadow = false; group.remove(lights); lights.position.set(0, 0, 0); rim.add(lights); for (let k = 0; k < E.cabins; k++) { const g = new THREE.Group(), a = new THREE.Mesh(modelGeometry('dxb.eye.cabin'), MAT.solid), b = new THREE.Mesh(modelGeometry('dxb.eye.cabin.glass'), CAR_MAT.glass); a.castShadow = true; g.add(a, b); group.add(g); cabins.push(g); } st.eyeY = y + E.hub;
  }
  function pavements() {
    const B = D.benches; for (let u = B.from, k = 0; u < B.to; u += B.step, k++) { if (Math.abs(u - D.causeway.u) < 14) continue; at('dxb.bench', u, G, B.v, 0); solid(1, 0.4, 0.3, u, G + 0.4, B.v); if (k % 2) { at('dxb.pylon', u + 9, G, B.v - 6, 0); solid(0.28, 2.1, 0.12, u + 9, G + 2.1, B.v - 6); } }
    for (const [u, v] of D.kiosks) { at('dxb.kiosk', u, G, v, 0); round(1.55, 1.2, u, G, v); }
    const [cu, cv] = D.club, cy = ground(D.cx + cu, D.cz + cv) + 0.05; at('dxb.club', cu, cy, cv, 0); solid(13, 0.11, 7.5, cu, cy + 0.11, cv + 1.5); solid(12, 1.9, 2.25, cu, cy + 2.1, cv - 3.25); solid(4.3, 0.7, 0.45, cu, cy + 0.75, cv + 0.5);
    // Kerbs along the streets and zebra crossings where they meet.
    const H = D.roads.filter((r) => r[1] === r[3]), V = D.roads.filter((r) => r[0] === r[2]);
    for (const h of H) for (const v of V) { const u = v[0], y = h[1]; if (u < Math.min(h[0], h[2]) - 1 || u > Math.max(h[0], h[2]) + 1 || y < Math.min(v[1], v[3]) - 1 || y > Math.max(v[1], v[3]) + 1) continue; for (const s of [-1, 1]) { const x = u + s * (v[4] / 2 + 4); if (x > Math.min(h[0], h[2]) && x < Math.max(h[0], h[2])) for (let k = -h[4] / 2 + 0.7; k < h[4] / 2 - 0.4; k += 1.1) slab(x - 1.6, x + 1.6, y + k, y + k + 0.55, 0.036, '#efeadc@plain'); const z = y + s * (h[4] / 2 + 4); if (z > Math.min(v[1], v[3]) && z < Math.max(v[1], v[3])) for (let k = -v[4] / 2 + 0.7; k < v[4] / 2 - 0.4; k += 1.1) slab(u + k, u + k + 0.55, z - 1.6, z + 1.6, 0.036, '#efeadc@plain'); } }
    const cuts = (r) => { const hz = r[1] === r[3], out = []; for (const o of D.roads) { if (o === r) continue; const oh = o[1] === o[3]; if (oh === hz) continue; const a = hz ? o[0] : o[1], lo = hz ? Math.min(o[1], o[3]) : Math.min(o[0], o[2]), hi = hz ? Math.max(o[1], o[3]) : Math.max(o[0], o[2]), c = hz ? r[1] : r[0]; if (c > lo - 9 && c < hi + 9) out.push([a - o[4] / 2, a + o[4] / 2, lo < c - 9, hi > c + 9]); } return out; };
    for (const r of D.roads) { const hz = r[1] === r[3], a = hz ? Math.min(r[0], r[2]) : Math.min(r[1], r[3]), b = hz ? Math.max(r[0], r[2]) : Math.max(r[1], r[3]), C = cuts(r), c = hz ? r[1] : r[0]; for (const s of [-1, 1]) { let q = a; const stop = C.filter((k) => (s < 0 ? k[2] : k[3])).sort((m, n) => m[0] - n[0]); for (const k of [...stop, [b, b]]) { if (k[0] > q + 0.5) { const e = c + s * (r[4] / 2 + 0.14); if (hz) ch.box(F, k[0] - q, 0.13, 0.28, (q + k[0]) / 2, 0, e, '#e6dfcf@concrete'); else ch.box(F, 0.28, 0.13, k[0] - q, e, 0, (q + k[0]) / 2, '#e6dfcf@concrete'); } q = Math.max(q, k[1]); } } }
    for (const [name, u, v] of D.valets) { at('dxb.valet', u, G, v, 0); solid(0.5, 0.6, 0.35, u, G + 0.6, v); void name; }
  }
  /** The airport side: stands and lines for the jets, a drive to the street, palms, lamps and the vehicles that serve them. */
  function apron() {
    const Y = '#e9b949@plain', LINE = '#f3eee0@plain'; for (let u = -88; u < 170; u += 12) slab(u, u + 0.14, -414, -240, 0.0052, '#a39d90@concrete'); for (let v = -410; v < -240; v += 12) slab(-90, 170, v, v + 0.14, 0.0054, '#a39d90@concrete');
    slab(-86, 166, -411.2, -410.8, 0.014, Y); for (const u of [-22, 22, 66, 118]) { slab(u - 0.16, u + 0.16, -411, -388, 0.0142, Y); slab(u - 10, u + 10, -386.2, -385.9, 0.0142, LINE); for (const s of [-1, 1]) slab(u + s * 10 - 0.15, u + s * 10 + 0.15, -408, -386, 0.0142, LINE); }
    slab(48, 56, -384, -322, 0.013, '#3b3d41@asphalt'); slab(24, 56, -330, -322, 0.0131, '#3b3d41@asphalt'); for (const e of [48.3, 55.5]) slab(e, e + 0.2, -384, -330, 0.02, LINE); for (let k = 0; k < 5; k++) slab(60 + k * 4, 60.15 + k * 4, -366, -360, 0.014, LINE);
    for (const [id, u, v, yaw] of [['apron.fueltruck', 88, -392, -2.5], ['apron.tug', 4, -404, 1.2], ['apron.bagcart', 1, -405, 1.2], ['apron.bagcart', 42, -402, 1.9], ['apron.apronbus', -52, -372, 0.4]]) { at(id, u, G, v, yaw); const w = id.endsWith('truck') || id.endsWith('bus') ? 3.8 : 1.3; solid(1.2, 1, w, u, G + 1, v, yaw); }
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { const u = 30 + s * (34 + k * 9), v = -350 - (k % 2) * 3; if (u > 44 && u < 60) continue; tree(u, v); } for (const [u, v] of [[-10, -368], [62, -352], [-60, -345], [110, -345], [-60, -300], [16, -300], [44, -300]]) { at('dubai.lamp', u, G, v, 0); at('dubai.lamp.lamps', u, G, v, 0, { material: 'glow' }); round(0.16, 6, u, G, v, 'pole'); }
    for (const [u0, u1, v] of [[-14, 8, -338], [62, 100, -338]]) { slab(u0, u1, v - 3, v + 3, 0.02, '#efe8d8@concrete'); slab(u0 + 0.4, u1 - 0.4, v - 2.6, v + 2.6, 0.03, '#6f9a45@grass'); for (let u = u0 + 3; u < u1; u += 7) tree(u, v); }
  }
  const tree = (u, v) => { const p = W(u, v); plantTree('palm', p.x, G, p.z, { rot: u + v, scale: rng.range(0.95, 1.25), tint: PALETTE.tree.palm[Math.abs(Math.round(u + v)) % PALETTE.tree.palm.length], group }); round(0.22, 5, u, G, v, 'tree'); };
  const p3 = new THREE.Vector3();
  return {
    st, cabins,
    build() { blocks(); souk(); villas(); metro(); eye(); pavements(); apron(); const c = ch.finish(group); c.group.traverse((m) => { m.castShadow = false; }); for (const [type, u, v, yaw, paint] of D.parked) spawn(type, u, v, yaw, paint); },
    show(on) { for (const p of st.folk || []) p.show(on); },
    /** Floor of a cabin of the wheel (world): k = which. */
    cabin(k, out = p3) { const c = cabins[k]; return out.set(c.position.x, c.position.y - 3.65, c.position.z); },
    update(dt, focus) {
      if (!rim) return; st.a = (st.a + E.speed * dt) % (Math.PI * 2); rim.rotation.z = st.a; lights.visible = MAT.instancedNight.visible; if (lights.visible) { st.hue = ((st.hue ?? 0.52) + dt * 0.02) % 1; lights.material.color.setHSL(st.hue, 0.95, 0.56).multiplyScalar(2.4); } for (let k = 0; k < cabins.length; k++) { const a = st.a + (k / cabins.length) * Math.PI * 2; cabins[k].position.set(D.cx + E.u + Math.cos(a) * (E.r + 3.5), st.eyeY + Math.sin(a) * (E.r + 3.5) + 2.4, D.cz + E.v); }
      // The train runs end to end and waits at its stops.
      const m = st.metro, L = 17.4, lo = M.from + L * 1.6, hi = M.to - L * 1.6; if (m.wait > 0) m.wait -= dt; else { const goal = M.stops.filter((u) => (m.dir > 0 ? u > m.x + 0.5 : u < m.x - 0.5) && u !== m.stop).sort((a, b) => (a - b) * m.dir)[0] ?? (m.dir > 0 ? hi : lo), left = Math.abs(goal - m.x), want = Math.min(M.speed, Math.sqrt(2 * 3.2 * left)); m.v += Math.max(-6 * dt, Math.min(3 * dt, want - m.v)); m.x += m.dir * Math.min(left, m.v * dt); if (left < 0.6) { m.v = 0; m.wait = M.wait; m.stop = goal; if (goal === hi || goal === lo) { m.dir *= -1; m.stop = null; } } }
      for (let k = 0; k < train.length; k++) train[k].position.x = D.cx + m.x + (k - (train.length - 1) / 2) * L; void focus;
    },
  };
}
