// What tyres leave behind: black marks and smoke on sealed roads, ruts and dust on gravel, grass and sand. The marks are one ribbon
// buffer (one draw call); the oldest pieces fade and are used again.
import * as THREE from 'three';

export const TRACKS = {
  pieces: 1400, fade: 120, step: 0.32, reach: 110,           // quads kept, how many of the oldest are fading, metres per piece, how far from the camera
  slide: 0.3, brake: 9, spin: 5.5,                           // sideways slip that marks; m/s above which full braking marks; m/s below which wheels spin
  road: [0.012, 0.012, 0.013], gravel: [0.21, 0.155, 0.095], sand: [0.36, 0.27, 0.15], grass: [0.075, 0.062, 0.022],
  rut: { gravel: 0.2, sand: 0.42, grass: 0.26 },              // how strongly a rolling tyre marks soft ground
  thick: { gravel: 1.25, sand: 1.15, grass: 0.7 }, tone: { gravel: 1.2, sand: 1.45, grass: 1.0 }, // dust: density, brightness
  dustFrom: { gravel: 5, sand: 4, grass: 12 }, smokeAt: 0.55, // m/s where dust starts; strength where rubber smokes
};

export function createTyreTracks({ scene, vehicles, camera, puffs, kindAt }) {
  const C = TRACKS, N = C.pieces, pos = new Float32Array(N * 12), col = new Float32Array(N * 16), index = new Uint32Array(N * 6), memo = new WeakMap(), st = { made: 0, smoke: 0, dust: 0 };
  for (let i = 0; i < N; i++) index.set([0, 2, 1, 1, 2, 3].map((k) => i * 4 + k), i * 6);
  const geo = new THREE.BufferGeometry(), P = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), K = new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', P); geo.setAttribute('color', K); geo.setIndex(new THREE.BufferAttribute(index, 1));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, side: THREE.DoubleSide, forceSinglePass: true });
  const mesh = new THREE.Mesh(geo, mat); mesh.name = 'tyre-tracks'; mesh.frustumCulled = false; mesh.renderOrder = 3; scene.add(mesh);
  let next = 0, dirty = false, clock = 0;

  /** One piece of ribbon between two pairs of edge points. */
  function piece(a, b, tone, s0, s1) {
    const o = next * 12, q = next * 16; pos.set(a, o); pos.set(b, o + 6);
    for (let k = 0; k < 4; k++) { col[q + k * 4] = tone[0]; col[q + k * 4 + 1] = tone[1]; col[q + k * 4 + 2] = tone[2]; col[q + k * 4 + 3] = k < 2 ? s0 : s1; }
    next = (next + 1) % N; st.made++; dirty = true;
    for (let k = 0; k < C.fade; k++) { const w = ((next + k) % N) * 16; for (let e = 3; e < 16; e += 4) col[w + e] *= 0.965; }
  }

  return {
    mesh, st,
    update(dt) {
      if (dt <= 0) return; clock += dt; const cam = camera.position;
      for (const car of vehicles.cars) {
        const b = car.body, cfg = car.cfg, ctrl = b?.ctrl; if (!ctrl?.wheelContactPoint || cfg.boat || cfg.air || car.impounded) continue;
        const p = car.position; if (Math.abs(p.x - cam.x) > C.reach || Math.abs(p.z - cam.z) > C.reach) continue;
        const v = b.body.linvel(), speed = Math.hypot(v.x, v.z); let m = memo.get(car); if (!m) memo.set(car, m = { w: [null, null, null, null], puff: 0, kind: 'road', at: -1 });
        if (speed < 0.7) { m.w.fill(null); continue; } if (clock > m.at) { m.kind = kindAt(p.x, p.z); m.at = clock + 0.12; }
        const s = b.state, soft = m.kind !== 'road', tone = C[m.kind], dx = v.x / speed, dz = v.z / speed, half = (cfg.wheelW || 0.22) / 2; let loud = 0;
        for (let i = 0; i < 4; i++) {
          if (!ctrl.wheelIsInContact(i)) { m.w[i] = null; continue; }
          const rear = i >= 2, spin = s.throttle > 0.9 && speed < C.spin && b.driven?.includes(i) ? 0.55 * (s.boost ? 1.3 : 1) : 0;
          let k = Math.max(spin, s.slip > C.slide ? 0.35 + s.slip : 0, s.handbrake && rear && speed > 3 ? 0.9 : 0, (b.brakeLvl || 0) > 0.95 && speed > C.brake ? 0.42 : 0); loud = Math.max(loud, k); if (soft) k = Math.max(k * 0.8, C.rut[m.kind]);
          if (k < 0.12) { m.w[i] = null; continue; }
          const c = ctrl.wheelContactPoint(i); if (!c) { m.w[i] = null; continue; } const y = c.y + 0.066, last = m.w[i];
          if (last && Math.hypot(c.x - last.x, c.z - last.z) < C.step) continue;
          const nx = last ? c.x - last.x : dx, nz = last ? c.z - last.z : dz, l = Math.hypot(nx, nz) || 1, ox = (nz / l) * half, oz = (-nx / l) * half, edge = [c.x + ox, y, c.z + oz, c.x - ox, y, c.z - oz], a = Math.min(0.78, k * (soft ? 0.85 : 0.7));
          if (last && l < 2.5) piece(last.edge, edge, tone, last.a, a); m.w[i] = { x: c.x, z: c.z, edge, a };
        }
        // Smoke from burning rubber, dust from loose ground.
        m.puff -= dt; if (m.puff > 0 || !s.grounded || !puffs) continue;
        const f = b.forward(), side = Math.random() < 0.5 ? 1 : -1, bx = p.x - f.x * cfg.wheelBase / 2 + f.z * side * cfg.track / 2, bz = p.z - f.z * cfg.wheelBase / 2 - f.x * side * cfg.track / 2, at = { x: bx, y: p.y + 0.18, z: bz };
        if (!soft && loud > C.smokeAt && speed > 1.5) { puffs.emit(4, at, v.x * 0.25, 0.5, v.z * 0.25, 1.1 + loud * 0.6, 0.55, 2.6, { drag: 1.6, rise: 0.5, ground: p.y, thick: 0.8, tone: 0.95 }); m.puff = 0.045; st.smoke++; }
        else if (soft && (speed > C.dustFrom[m.kind] || loud > 0.4 && speed > 2)) { const h = Math.min(1, speed / 28); puffs.emit(3, at, v.x * 0.18, 0.7 + h, v.z * 0.18, 1.2 + h * 1.1, 0.7 + h * 0.7, 2.4, { drag: 1.4, rise: 0.25, ground: p.y, thick: C.thick[m.kind], tone: C.tone[m.kind] }); m.puff = m.kind === 'grass' ? 0.12 : 0.05; st.dust++; }
      }
      if (dirty) { P.needsUpdate = K.needsUpdate = true; dirty = false; }
    },
  };
}
