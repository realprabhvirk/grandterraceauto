// CLUB SAFFRON on King Street, across from City Plaza: neon outside, inside a floor that lights up with the beat, a wall of light behind the
// DJ, a mirror ball, people dancing and a bar. The beat itself is made in story/clubNight.js; this file builds the place and moves its lights.
import * as THREE from 'three';
import { PALETTE } from '../art/palette.js';
import { MAT } from '../art/materials.js';
import { frame, makeChunk, createSignAtlas, roofTop } from '../town/townKit.js';
import { T } from '../town/townPlan.js';
import { shell, npc } from '../town/townInteriors.js';
import { createFitOut } from '../town/fitOut.js';
import { buildSwingDoor } from '../world/house62Doors.js';

export const CLUB = {
  block: [3, 1], w: 20, d: 18, H: 5.2, show: 26,          // block of the town grid (its King Street side); metres
  floor: { nx: 9, nz: 7, size: 1.1, z: -8.6 },             // light tiles of the dance floor
  wall: { nx: 18, ny: 7, w: 9, h: 2.9 },                   // light wall behind the DJ
  bpm: 124, colours: ['#ff2f7d', '#ff8a1e', '#ffd23e', '#2fd9ff', '#7a3cff', '#35ff8a'], dancers: 9,
};
const _c = new THREE.Color(), _m = new THREE.Matrix4();

export function buildNightclub({ parent, rng }) {
  const C = CLUB, [i, j] = C.block, y = T.h, z0 = T.Z[j] + T.front, z1 = T.Z[j + 1] - T.front, F = frame(T.X[i + 1] - T.front, (z0 + 40 + (z1 - 34)) / 2, 1, 0, y), { w, d, H } = C, out = { colliders: [], toggles: [], targets: [], updaters: [], chunks: [], doors: [], shops: [], places: [], F };
  const ch = makeChunk('club'), inside = makeChunk('club-inside'), atlas = createSignAtlas(4), glowMat = (c) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false });
  shell(ch, F, { w, d, h: H, wall: '#2a2530', doorX: 0, doorW: 1.9, inner: '#1c1822', floor: '#17151b' }); ch.block(F, w, 0.5, d, 0, H, -d / 2, '#2a2530'); roofTop(ch, F, w, d, H + 0.5, { wall: '#2a2530', trim: '#4a4356', h: 0.8 });
  for (const x of [-7.6, -4.4, 4.4, 7.6]) ch.box(F, 0.5, H, 0.3, x, 0, 0.12, '#3a3344'); ch.box(F, 7.2, 1.7, 0.3, 0, 3.05, 0.2, '#141116'); ch.box(F, 4.2, 0.16, 2.0, 0, 2.86, 1.0, '#141116'); // piers, sign box, canopy
  atlas.sign(F, atlas.row('CLUB SAFFRON', '#141116', '#ff9a3c', 'bold 52px Bahnschrift, Arial'), 6.8, 1.35, 0, 3.92, 0.37); atlas.mat.emissiveIntensity = 1.1;
  // Neon tubes round the front.
  const tubes = new THREE.Group(); tubes.name = 'club-neon'; const tube = (len, x, yy, up, c) => { const p = F.toW(x, 0.34), m = new THREE.Mesh(new THREE.BoxGeometry(up ? 0.07 : len, up ? len : 0.07, 0.07), c); m.position.set(p.x, y + yy, p.z); m.rotation.y = F.rot; tubes.add(m); }; const pink = glowMat('#ff2f8f'), cyan = glowMat('#2fd9ff');
  for (const x of [-9.2, -6, 6, 9.2]) tube(4.2, x, 2.5, true, Math.abs(x) > 7 ? cyan : pink); tube(7.5, 0, 4.86, false, pink); tube(7.5, 0, 2.98, false, pink); for (const s of [-1, 1]) tube(3.2, s * 7.6, 4.7, false, cyan); parent.add(tubes);

  // ---- inside --------------------------------------------------------------------------------------------------------------------
  const looks = { low: '#2a2036', high: '#1c1822', trim: '#c79a4a', seat: '#7d1f4a', floor: '#17151b', fa: '#1d1a22', fb: '#151318' }, fit = createFitOut(F, F.y, looks), solid = (x, z, hx, hz, h = 1) => inside.collide(F, hx * 2, h, hz * 2, x, 0.05, z);
  fit.add('shop.counter.plain', 7.6, 0.05, -8.6, -Math.PI / 2); solid(7.6, -8.6, 0.5, 2.75, 1.1); for (const z of [-6.6, -7.8, -9.0, -10.2]) fit.add('shop.shelf', 9.35, 0.05, z, -Math.PI / 2); solid(9.4, -8.4, 0.35, 2.5, 2);
  for (const z of [-3.2, -5.6, -8.0, -10.4]) { fit.add('shop.booth', -8.2, 0.05, z); solid(-8.2, z, 1.05, 0.7); } for (const [x, z] of [[4.6, -3.2], [-4.8, -14.2], [4.9, -14.0]]) { fit.add('shop.table', x, 0.05, z, 0.3); solid(x, z, 0.5, 0.45, 0.8); }
  inside.box(F, 9.4, 0.5, 3.0, 0, 0.05, -16.0, '#141116'); inside.collide(F, 9.4, 0.5, 3.0, 0, 0.05, -16.0); inside.box(F, 2.6, 1.0, 0.7, 0, 0.55, -15.0, '#2b2733'); inside.box(F, 2.7, 0.06, 0.8, 0, 1.55, -15.0, '#c79a4a@steel'); for (const s of [-1, 1]) { inside.box(F, 0.56, 0.05, 0.5, s * 0.72, 1.61, -15.0, '#17181b@paintedmetal'); inside.box(F, 0.9, 1.9, 0.8, s * 3.9, 0.55, -15.6, '#17181b@paintedmetal'); inside.box(F, 0.62, 0.62, 0.03, s * 3.9, 1.6, -15.19, '#2c2e33@rubber'); inside.box(F, 0.62, 0.62, 0.03, s * 3.9, 0.8, -15.19, '#2c2e33@rubber'); } inside.collide(F, 2.7, 1.1, 0.8, 0, 0.55, -15.0);
  for (const s of [-1, 1]) fit.add('bank.rope', s * 1.5, 0, 2.3, Math.PI / 2); for (const s of [-1, 1]) ch.collide(F, 0.12, 0.95, 1.8, s * 1.5, 0, 2.3);

  const chunk = inside.finish(parent), G = new THREE.Group(); G.name = 'club-lights'; chunk.group.add(G); fit.finish(chunk.group); out.colliders.push(...inside.colliders);
  // Tiles: one instanced mesh each for the floor and the wall, coloured per beat.
  const K = C.floor, tile = new THREE.InstancedMesh(new THREE.BoxGeometry(K.size - 0.06, 0.05, K.size - 0.06), new THREE.MeshBasicMaterial({ toneMapped: false }), K.nx * K.nz); for (let a = 0, n = 0; a < K.nx; a++) for (let b = 0; b < K.nz; b++, n++) { const p = F.toW((a - (K.nx - 1) / 2) * K.size, K.z + (b - (K.nz - 1) / 2) * K.size); _m.makeRotationY(F.rot).setPosition(p.x, y + 0.085, p.z); tile.setMatrixAt(n, _m); tile.setColorAt(n, _c.set('#000000')); } tile.frustumCulled = false; G.add(tile);
  const Q = C.wall, led = new THREE.InstancedMesh(new THREE.BoxGeometry(Q.w / Q.nx - 0.05, Q.h / Q.ny - 0.05, 0.05), new THREE.MeshBasicMaterial({ toneMapped: false }), Q.nx * Q.ny); for (let a = 0, n = 0; a < Q.nx; a++) for (let b = 0; b < Q.ny; b++, n++) { const p = F.toW((a - (Q.nx - 1) / 2) * Q.w / Q.nx, -d + 0.42); _m.makeRotationY(F.rot).setPosition(p.x, y + 0.95 + (b + 0.5) * Q.h / Q.ny, p.z); led.setMatrixAt(n, _m); led.setColorAt(n, _c.set('#000000')); } led.frustumCulled = false; G.add(led);
  // Mirror ball and moving beams.
  const bp = F.toW(0, K.z), ball = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 2), new THREE.MeshStandardMaterial({ color: '#e8ecf0', metalness: 0.95, roughness: 0.12, flatShading: true })); ball.geometry.computeVertexNormals(); ball.position.set(bp.x, y + H - 0.95, bp.z); G.add(ball); { const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 6), MAT.solid.clone()); rod.material = glowMat('#2b2733'); rod.position.set(bp.x, y + H - 0.35, bp.z); G.add(rod); }
  const cone = new THREE.CylinderGeometry(0.06, 0.62, 5, 14, 1, true).translate(0, -2.5, 0), beams = C.colours.slice(0, 6).map((c, n) => { const m = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })), a = n / 6 * 6.283, p = F.toW(Math.sin(a) * 3.4, K.z + Math.cos(a) * 2.8); m.position.set(p.x, y + H - 0.25, p.z); m.renderOrder = 6; G.add(m); return m; });
  // People: dancers, the DJ, somebody at the bar, the doorman and a queue at night.
  const cr = rng.fork(3), people = new THREE.Group(); chunk.group.add(people); const crowd = [], add = (x, z, yaw, act, role = 'shopper', lift = 0.1) => { const p = F.toW(x, z), n = npc(people, cr.fork(crowd.length + 1), p.x, p.z, F.rot + yaw, y + lift, role); n.act = act; crowd.push(n); return n; };
  for (let n = 0; n < C.dancers; n++) { const a = n / C.dancers * 6.283 + cr.range(-0.2, 0.2), r = n % 3 ? cr.range(2.2, 3.4) : cr.range(0.5, 1.4); add(Math.sin(a) * r * 1.15, K.z + Math.cos(a) * r * 0.85, a + Math.PI + cr.range(-0.7, 0.7), 'dance', n % 4 === 1 ? 'office' : 'shopper', 0.11); } const dj = add(0, -15.7, 0, 'dj', 'shopper', 0.6), keeper = add(8.55, -8.4, -Math.PI / 2, null, 'cashier', 0.06); add(6.6, -6.9, Math.PI / 2, 'look', 'shopper', 0.06); add(6.55, -10.4, Math.PI / 2 - 0.4, 'phone', 'office', 0.06); for (const [z, s] of [[-3.2, 1], [-8.0, -1], [-10.4, 1]]) add(-8.2 + s * 0.74, z, -s * Math.PI / 2, 'seated', 'shopper', 0.05);
  const outside = new THREE.Group(); outside.name = 'club-queue'; parent.add(outside); const queue = [], line = (x, z, yaw, act, role) => { const p = F.toW(x, z), n = npc(outside, cr.fork(60 + queue.length), p.x, p.z, F.rot + yaw, y + 0.06, role); n.act = act; n.night = role !== 'guard'; queue.push(n); }; line(2.1, 1.2, 0, 'look', 'guard'); line(-2.4, 1.6, Math.PI / 2 + 0.2, 'look', 'shopper'); line(-3.4, 1.7, Math.PI / 2, 'phone', 'office'); line(-4.5, 1.5, Math.PI / 2 - 0.3, 'talk', 'shopper'); line(-5.3, 1.9, -Math.PI / 2 + 0.4, 'talk', 'shopper');

  out.chunks.push(ch.finish(parent)); out.colliders.push(...ch.colliders); parent.add(atlas.mesh());
  const door = buildSwingDoor({ id: 'club-door', ...F.toW(0, -0.15), y: F.y, w: 1.8, h: 2.4, rot: F.rot, color: '#7d1f4a' }); parent.add(door.group); out.doors.push(door); out.toggles.push(...door.toggles); out.targets.push(door.target);
  const centre = F.toW(0, -d / 2), dp = F.toW(0, 1.5), counter = F.toW(6.7, -8.6), shop = { id: 'club', name: 'CLUB SAFFRON', label: 'Club Saffron', kind: 'club', counter: { x: counter.x, y: F.y, z: counter.z }, door: dp, centre, inside: chunk.group, keeper, F, H, dancers: crowd, dj, beat: 0, level: 0, night: 0,
    menu: [{ label: 'Mango lassi', price: 12, hp: 10 }, { label: 'Saffron sour', price: 18, hp: 6, drink: 1 }, { label: 'Terrace mule', price: 22, hp: 8, drink: 1 }] };
  out.shops.push(shop); out.places.push({ kind: 'club', x: dp.x, z: dp.z, label: 'Club Saffron' }); out.shop = shop;
  let t = 0, last = -1;
  out.updaters.push((dt, { focus, dusk = 0 }) => {
    door.update(dt); shop.night = dusk; atlas.mat.emissiveIntensity = 0.7 + dusk * 1.6; const far = Math.hypot(focus.x - centre.x, focus.z - centre.z), near = far < (door.state.t > 0.02 ? C.show : 12) + 4; shop.open = door.state.t; tubes.visible = far < 260; outside.visible = far < 70;
    if (outside.visible) for (const n of queue) { n.root.visible = !n.night || dusk > 0.4; if (n.root.visible) n.animate({ dt, speed: 0, grounded: true, crouch: false, action: n.act, steer: 0 }); }
    chunk.group.visible = near || !!shop.film; if (!chunk.group.visible) return; t += dt; const beat = Math.floor(t * C.bpm / 60), frac = t * C.bpm / 60 - beat, pulse = Math.exp(-frac * 3.2);
    for (const n of crowd) n.animate({ dt: n.act === 'dance' ? dt * 0.8 : dt, speed: 0, grounded: true, crouch: false, action: shop.scaredT > 0 || shop.gunT > 0 ? 'cower' : n.act === 'dj' ? 'dance' : n.act, steer: 0 });
    ball.rotation.y += dt * 0.7; beams.forEach((m, n) => { m.rotation.set(Math.sin(t * 0.9 + n * 1.7) * 0.55, 0, Math.cos(t * 0.7 + n * 2.1) * 0.55); m.material.opacity = 0.07 + pulse * 0.12; });
    if (beat === last && frac > 0.55 && shop.dimmed === beat) return; const P = C.colours, dim = 0.32 + pulse * 0.9; last = beat; if (frac > 0.55) shop.dimmed = beat;
    for (let a = 0, n = 0; a < K.nx; a++) for (let b = 0; b < K.nz; b++, n++) { const mode = Math.floor(beat / 16) % 3, k = mode === 0 ? (a + b + beat) % 6 : mode === 1 ? (Math.floor(Math.hypot(a - 4, b - 3)) + 6 - beat % 6) % 6 : (a * 7 + b * 3 + beat * 5) % 6; tile.setColorAt(n, _c.set(P[k]).multiplyScalar(((a + b + beat) % 2 ? 1 : 0.35) * dim)); }
    for (let a = 0, n = 0; a < Q.nx; a++) { const h = (0.35 + 0.65 * Math.abs(Math.sin(a * 1.3 + beat * 2.1) * Math.cos(a * 0.7 - beat))) * Q.ny * (0.45 + pulse * 0.6); for (let b = 0; b < Q.ny; b++, n++) led.setColorAt(n, _c.set(P[(b + Math.floor(beat / 8)) % 6]).multiplyScalar(b < h ? 0.95 : 0.05)); }
    tile.instanceColor.needsUpdate = led.instanceColor.needsUpdate = true;
  });
  void PALETTE; return out;
}
