// Phase 6 landmarks (seen from far, on the map):
//  - City Hall + clock tower (Station St, opposite Central Gardens): sandstone hall, columned
//    portico, 34 m tower with four clock faces whose hands follow the real local time.
//  - Terrace Stadium (south of The Esplanade, on a graded pad): oval bowl of stepped stands,
//    pitch with markings, four floodlight masts, canopy roofs, open gate on the town side.
//  - TV tower on the southern hill: tapered shaft, observation pod, antenna + red beacon.
//  - Three roadside billboards (motorway x2, The Esplanade).
import * as THREE from 'three';
import { paint, merge } from '../utils/geom.js';
import { MAT } from '../art/materials.js';
import { ModelSet } from '../world/scatter.js';
import { frame, createSignAtlas, put } from '../town/townKit.js';

export const LANDMARKS = {
  cityHall: { x: 530, z: -20, w: 28, d: 28 },            // front (west face) on Station St's building line
  stadium: { x: 450, z: 112, a: 44, b: 34, pad: -4.2 },   // ellipse half-axes (outer)
  tv: { x: 440, z: 232 },
  billboards: [{ x: 600, z: -270, fz: 1, ad: 0 }, { x: 660, z: -270, fz: 1, ad: 1 }, { x: 500, z: 64, fz: -1, ad: 2 }],
};
const ADS = [['TERRACE STADIUM - SAT NIGHT', '#1f6a4a', '#ffffff'], ['SURF FM 101.7', '#2f6fc0', '#ffffff'], ['TERRACE COLA', '#c8322a', '#ffffff']];

/** Terrain lot pad for the stadium (passed to new Terrain({ lots })). */
export function landmarkLots() {
  const S = LANDMARKS.stadium;
  return [{ x: S.x, z: S.z, rot: 0, hw: S.a + 4, hd: S.b + 4, h: S.pad, fall: 16 }];
}

export function buildLandmarks({ scene, physics, terrain }) {
  const parts = [], colliders = [], places = [], updaters = [];
  const atlas = createSignAtlas();
  const P = (geo, color, j = 0.03) => parts.push(paint(geo, color, j));
  const box = (w, h, d, x, y, z, color, rotY = 0) => P(new THREE.BoxGeometry(w, h, d).rotateY(rotY).translate(x, y + h / 2, z), color);
  const col = (hx, hy, hz, x, y, z, rotY = 0) => colliders.push({ x, y, z, hx, hy, hz, rot: rotY });

  // ---------------------------------------------------------------- City Hall + clock tower
  {
    const C = LANDMARKS.cityHall, y = terrain.getHeight(C.x + 10, C.z), F = frame(C.x, C.z, -1, 0, y);
    const at = (lx, lz) => F.toW(lx, lz);
    const solid = (w, h, d, lx, ly, lz) => { const p = at(lx, lz); col(w / 2, h / 2, d / 2, p.x, y + ly + h / 2, p.z, F.rot); };
    put(F, 'civic.cityhall', 0, 0, 0);                                      // tools/blender/works.py: same sizes as these solids
    solid(C.w, 9, C.d - 4, 0, 0, -C.d / 2 - 2);                             // main hall
    for (let k = 0; k < 6; k++) solid(14, (k + 1) * 0.2, 4 - k * 0.25, 0, 0, -2 - k * 0.125); // portico steps you can walk up
    for (let k = 0; k < 6; k++) solid(0.8, 6.9, 0.8, -6 + k * 2.4, 1.2, -1.95);
    solid(14.6, 2.6, 2.8, 0, 8, -2.6);                                      // entablature and pediment
    solid(6, 25, 6, 0, 9, -9); solid(6.8, 5, 6.8, 0, 26, -9);               // clock tower
    const sp = at(0, -9);
    // The clock faces are part of the model; the hands are separate so they can tell the time.
    const hand = (w, l, z) => new THREE.Mesh(merge([paint(new THREE.CylinderGeometry(w * 0.35, w, l, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.3).translate(0, l / 2 - 0.25, z), '#1c1d20', 0), paint(new THREE.CylinderGeometry(w * 1.1, w * 1.1, 0.05, 16).rotateX(Math.PI / 2).translate(0, 0, z), '#1c1d20', 0)]), MAT.solid);
    const faces = [];
    for (let k = 0; k < 4; k++) {
      const yaw = F.rot + k * Math.PI / 2, g = new THREE.Group();
      g.position.set(sp.x + Math.sin(yaw) * 3.46, y + 28.5, sp.z + Math.cos(yaw) * 3.46); g.rotation.y = yaw;
      const hr = hand(0.13, 1.35, 0.02), mn = hand(0.085, 1.85, 0.06);
      g.add(hr, mn); scene.add(g); faces.push({ hr, mn });
    }
    atlas.sign(frame(at(0, -1.4).x, at(0, -1.4).z, -1, 0, y), atlas.row('CITY HALL', '#efe6d2', '#3a2f22', 'bold 46px Georgia'), 7, 0.62, 0, 8.47, 0.02);
    const st = { faces: faces.length, hour: 0, minute: 0 };
    updaters.push(() => {
      const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60, h = (d.getHours() % 12) + m / 60;
      st.hour = h; st.minute = m;
      for (const f of faces) { f.hr.rotation.z = -h / 12 * Math.PI * 2; f.mn.rotation.z = -m / 60 * Math.PI * 2; }
    });
    const door = at(0, 2);
    places.push({ kind: 'landmark', x: door.x, z: door.z, label: 'City Hall' });
    LANDMARKS.cityHall.clock = st;
  }

  // ---------------------------------------------------------------- Terrace Stadium
  {
    const S = LANDMARKS.stadium, y = S.pad, N = 28, TIERS = 5;
    const ring = (sa, sb, k) => { const a = ((k - 0.5) / N) * Math.PI * 2; return { x: S.x + Math.cos(a) * sa, z: S.z + Math.sin(a) * sb, a }; };
    const gate = (k) => k === Math.round(N * 0.75); // north (-z, facing town)
    for (let k = 0; k < N; k++) {
      if (gate(k)) continue;
      for (let t = 0; t <= TIERS; t++) {
        const f = t / TIERS, sa = S.a - 12 + f * 12, sb = S.b - 12 + f * 12;
        const p0 = ring(sa, sb, k), p1 = ring(sa, sb, k + 1), mx = (p0.x + p1.x) / 2, mz = (p0.z + p1.z) / 2;
        const len = Math.hypot(p1.x - p0.x, p1.z - p0.z) + 0.5, rot = Math.atan2(p1.z - p0.z, p1.x - p0.x);
        const outer = t === TIERS, h = outer ? 15 : 1.4 + t * 2.4, thick = outer ? 1.0 : 2.6;
        col(len / 2, h / 2, thick / 2, mx, y + h / 2, mz, -rot);
      }
    }
    put(frame(S.x, S.z, 0, 1, y), 'civic.stadium', 0, 0, 0);
    // Single seats on every tier (only drawn close up; the model carries plain rows for the distance).
    const seats = new ModelSet('civic.seats'), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1);
    for (let k = 0; k < N; k++) {
      if (gate(k)) continue;
      for (let t = 0; t < TIERS; t++) for (const o of [-0.75, 0.25]) {
        const off = -12 + 2.4 * t + o, p0 = ring(S.a + off, S.b + off, k), p1 = ring(S.a + off, S.b + off, k + 1), dx = p1.x - p0.x, dz = p1.z - p0.z, len = Math.hypot(dx, dz), n = Math.floor(len * 0.86 / 2.1);
        let yaw = Math.atan2(dx, dz) - Math.PI / 2; if (Math.sin(yaw) * (p0.x - S.x) + Math.cos(yaw) * (p0.z - S.z) < 0) yaw += Math.PI; // backs outward
        for (let i = 0; i < n; i++) { const u = 0.5 + (i - (n - 1) / 2) * 2.1 / len; seats.add(M.compose(new THREE.Vector3(p0.x + dx * u, y + 1.4 + 2.4 * t, p0.z + dz * u), Q.setFromAxisAngle(UP, yaw), ONE), (t + Math.floor(k / 4)) % 2 ? '#2f6fc0' : '#e8e4dc'); }
      }
    }
    for (const s of [-1, 1]) put(frame(S.x + s * (S.a - 15), S.z, -s, 0, y + 0.06), 'civic.goal', 0, 0, 0);
    // Pitch + markings, canopy roofs over the long stands, floodlights, sign.
    box(S.a * 2 - 26, 0.06, S.b * 2 - 26, S.x, y, S.z, '#4f9a3a');
    for (let k = -3; k <= 3; k++) box(4.5, 0.02, S.b * 2 - 28, S.x + k * 9, y + 0.06, S.z, k % 2 ? '#5aa844' : '#4f9a3a', 0);
    box(0.25, 0.03, S.b * 2 - 30, S.x, y + 0.08, S.z, '#f4f1e8');
    box(S.a * 2 - 30, 0.03, 0.25, S.x, y + 0.08, S.z - S.b + 15, '#f4f1e8');
    box(S.a * 2 - 30, 0.03, 0.25, S.x, y + 0.08, S.z + S.b - 15, '#f4f1e8');
    for (const s of [-1, 1]) box(0.25, 0.03, S.b * 2 - 30, S.x + s * (S.a - 15), y + 0.08, S.z, '#f4f1e8');
    const line = '#f4f1e8', ringLine = (r, x, a0 = 0, a = Math.PI * 2) => P(new THREE.RingGeometry(r - 0.12, r + 0.12, 48, 1, a0, a).rotateX(-Math.PI / 2).translate(x, y + 0.115, S.z), line, 0);
    ringLine(6, S.x); ringLine(0.18, S.x);
    for (const s of [-1, 1]) {
      const gx = S.x + s * (S.a - 15);
      for (const [d, hw] of [[10, 11], [4, 6]]) { box(0.2, 0.03, hw * 2, gx - s * d, y + 0.08, S.z, line); for (const t of [-1, 1]) box(d, 0.03, 0.2, gx - s * d / 2, y + 0.08, S.z + t * hw, line); }
      ringLine(0.15, gx - s * 7);
    }
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const x = S.x + sx * (S.a - 3), z = S.z + sz * (S.b - 3);
      col(0.45, 15, 0.45, x, y + 15, z);
    }
    const gp = ring(S.a, S.b, Math.round(N * 0.75) + 0.5);
    atlas.sign(frame(gp.x, gp.z - 0.8, 0, -1, y), atlas.row('TERRACE STADIUM', '#1f6a4a', '#ffffff', 'bold 46px Arial'), 16, 1.6, 0, 12.5, 0);
    places.push({ kind: 'landmark', x: gp.x, z: gp.z, label: 'Terrace Stadium' });
  }

  // ---------------------------------------------------------------- TV tower
  {
    const V = LANDMARKS.tv, y = terrain.getHeight(V.x, V.z);
    put(frame(V.x, V.z, 0, 1, y), 'civic.tvtower', 0, 0, 0);
    col(4.4, 1.5, 4.4, V.x, y + 1.5, V.z); col(5.2, 3.6, 5.2, V.x, y + 54, V.z);
    col(2.4, 31, 2.4, V.x, y + 31, V.z);
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.7, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff2a2a', toneMapped: false }));
    beacon.position.set(V.x, y + 83.2, V.z); scene.add(beacon);
    let t = 0;
    updaters.push((dt) => { t += dt; beacon.visible = (t % 1.6) < 0.8; });
    places.push({ kind: 'landmark', x: V.x, z: V.z, label: 'TV Tower' });
  }

  // ---------------------------------------------------------------- Roadside billboards
  for (const b of LANDMARKS.billboards) {
    const y = terrain.getHeight(b.x, b.z), F = frame(b.x, b.z, 0, b.fz, y), ad = ADS[b.ad];
    for (const s of [-1, 1]) { const p = F.toW(s * 5, -0.7); col(0.25, 3.5, 0.25, p.x, y + 3.5, p.z); }
    put(F, 'billboard.road', 0, 0, -0.34);
    atlas.sign(F, atlas.row(ad[0], ad[1], ad[2], 'bold 40px Arial'), 15, 4.6, 0, 8.3, -0.32, { u0: 0.14, u1: 0.86 });
  }

  const mesh = new THREE.Mesh(merge(parts), MAT.solid);
  mesh.name = 'landmarks'; mesh.castShadow = true; mesh.receiveShadow = true;
  scene.add(mesh);
  scene.add(atlas.mesh());
  for (const c of colliders) {
    const q = { x: 0, y: Math.sin(c.rot / 2), z: 0, w: Math.cos(c.rot / 2) };
    const cl = physics.world.createCollider(physics.RAPIER.ColliderDesc.cuboid(c.hx, c.hy, c.hz).setTranslation(c.x, c.y, c.z).setRotation(q));
    physics.tag?.(cl, 'landmark');
  }
  return { mesh, places, colliders: colliders.length, update(dt, dusk = 0) { for (const u of updaters) u(dt); atlas.mat.emissiveIntensity = 0.15 + dusk * 1.2; }, atlas, clock: LANDMARKS.cityHall.clock };
}
