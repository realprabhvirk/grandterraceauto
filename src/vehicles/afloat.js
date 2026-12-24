// Life on and in the water: jetties with boats tied up (free to take), wakes and spray, and cars that drive in and drown.
import * as THREE from 'three';
import { place } from '../world/scatter.js';
import { WATER as C } from '../world/waterConfig.js';
import { WATER_Y } from '../world/terrain.js';
import { G_CAR } from '../physics/physicsWorld.js';
import { VEHICLE_TYPES } from './vehicleTypes.js';
import { damageCar } from '../combat/carDamage.js';

/** Broken white foam on black (added to the water: instance colour carries the fade). */
function foamTexture() {
  const n = 64, d = new Uint8Array(n * n * 4), h = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5; return s - Math.floor(s); }, v = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), w = b * b * (3 - 2 * b); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - w) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * w; };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const r = Math.hypot(i - 31.5, j - 31.5) / 32, q = v(i * 0.16, j * 0.16) * 0.6 + v(i * 0.4 + 9, j * 0.4) * 0.4, a = Math.max(0, 1 - r) ** 0.7 * Math.max(0, Math.min(1, (q - 0.34) * 3.2)), k = (j * n + i) * 4; d[k] = d[k + 1] = d[k + 2] = 255; d[k + 3] = a * 255; }
  const t = new THREE.DataTexture(d, n, n); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const PAINT = ['#c8322a', '#2f6fc0', '#e2b33a', '#2f8a6a', '#f07a1a', '#3a4a8a'], _p = new THREE.Vector3(), _q = new THREE.Quaternion();
export function createAfloat({ scene, physics, world, vehicles, controls, puffs, audio, hud }) {
  const { world: W, RAPIER } = physics, boats = [], jetties = []; let n = 0;
  for (const J of C.jetties) {
    const s = Math.sin(J.yaw), c = Math.cos(J.yaw), y = WATER_Y + C.deck, len = J.n * 8, mx = J.x + s * len / 2, mz = J.z + c * len / 2, shore = physics.bedAt(J.x - s * 2, J.z - c * 2);
    for (let i = 0; i < J.n; i++) place('civic.jetty', J.x + s * (4 + i * 8), y, J.z + c * (4 + i * 8), { rot: J.yaw });
    const box = (x, yy, z, hx, hy, hz, pitch = 0) => { const q = _q.setFromEuler(new THREE.Euler(pitch, J.yaw, 0, 'YXZ')), col = W.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, yy, z).setRotation(q).setCollisionGroups(((0x0001 << 16) | 0xffff) >>> 0)); physics.tag(col, 'jetty', J.label); };
    box(mx, y - 0.1, mz, 1.22, 0.1, len / 2);
    // A ramp between the bank and the deck.
    const drop = y - shore, run = 5, pitch = Math.atan2(drop, run); box(J.x - s * run / 2, (y + shore) / 2 - 0.1, J.z - c * run / 2, 1.22, 0.1, Math.hypot(run, drop) / 2 + 0.2, -pitch); place('civic.jetty', J.x - s * run / 2, (y + shore) / 2, J.z - c * run / 2, { rot: J.yaw, scale: [1, 1, run / 8] });
    jetties.push({ ...J, y, len }); world.places?.push({ kind: 'boat', x: mx, z: mz, label: J.label });
    J.boats.forEach((type, i) => {
      const cfg = VEHICLE_TYPES[type], side = i % 2 ? 1 : -1, along = J.from + Math.floor(i / 2) * 9 + cfg.L * 0.2, off = side * (1.55 + cfg.W / 2), x = J.x + s * along + c * off, z = J.z + c * along - s * off; if (physics.waterAt(x, z) == null) { console.warn(`[gta] ${J.label}: no water for the ${type}`); return; }
      const b = vehicles.spawn({ type, cfg, paint: PAINT[n++ % PAINT.length], x, y: WATER_Y, z, yaw: J.yaw + (i % 3 === 0 ? 0 : 0) }); if (b) { b.unlocked = true; boats.push(b); }
    });
  }
  // Foam left on the surface: flat patches that spread and fade.
  const N = 260, foam = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: foamTexture(), transparent: true, depthWrite: false, opacity: 0.6, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), N), F = Array.from({ length: N }, () => ({ life: 0, max: 1, x: 0, y: 0, z: 0, s: 1, g: 1, r: 0 })), _m = new THREE.Matrix4(), _s = new THREE.Vector3(), _c = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0); let fi = 0;
  foam.name = 'boat-foam'; foam.frustumCulled = false; foam.renderOrder = 3; foam.setColorAt(0, _c.set('#fff')); foam.count = 0; scene.add(foam);
  const lay = (x, y, z, s, g, life) => { const f = F[fi]; fi = (fi + 1) % N; f.life = f.max = life; f.x = x; f.y = y; f.z = z; f.s = s; f.g = g; f.r = Math.random() * 6.28; };
  function stepFoam(dt) { let n = 0; for (const f of F) { if (f.life <= 0) continue; f.life -= dt; f.s += f.g * dt; const k = Math.max(0, f.life / f.max), a = k * Math.min(1, (1 - k) * 8 + 0.35); foam.setMatrixAt(n, _m.compose(_p.set(f.x, f.y, f.z), _q.setFromAxisAngle(UP, f.r), _s.set(f.s, 1, f.s))); foam.setColorAt(n++, _c.setRGB(a, a, a)); } foam.count = n; foam.visible = n > 0; if (n) { foam.instanceMatrix.needsUpdate = true; foam.instanceColor.needsUpdate = true; } }
  const st = { wet: 0, drowned: 0 };
  return {
    boats, jetties, st,
    update(dt) {
      if (dt <= 0) return; stepFoam(dt); const f = controls.focus();
      for (const c of vehicles.cars) {
        if (c.impounded || !c.group.visible) continue; const p = c.position; if (Math.hypot(p.x - f.x, p.z - f.z) > 220) continue; const w = physics.waterAt(p.x, p.z);
        if (c.cfg.boat) { // bow wave and wake
          const v = c.body.state.speed; if (w == null || Math.abs(v) < 2.5) continue; c.wakeT = (c.wakeT || 0) - dt; if (c.wakeT > 0) continue; c.wakeT = 0.05; const yaw = c.body.heading, s = Math.sin(yaw), k = Math.cos(yaw), L = c.cfg.L, B = c.cfg.W, big = Math.min(2.4, 0.5 + B * 0.3);
          const fast = Math.min(1, Math.abs(v) / 14), y = w + 0.05; lay(p.x - s * L * 0.46, y, p.z - k * L * 0.46, B * 0.7, B * 0.35, 2.6 + fast * 2); // churned water behind
          for (const e of [-1, 1]) { lay(p.x - s * L * 0.1 + k * e * B * 0.55, y, p.z - k * L * 0.1 - s * e * B * 0.55, B * 0.45, 0.9 + fast, 1.5 + fast); if (fast > 0.35 && Math.random() < 0.5) puffs.spray(_p.set(p.x + s * L * 0.18 + k * e * B * 0.5, w + 0.1, p.z + k * L * 0.18 - s * e * B * 0.5), 0.22 + big * 0.12 * fast, 0.45); }
          if (c.cfg.pose === 'ride' && fast > 0.5) puffs.spray(_p.set(p.x - s * L * 0.55, w + 0.25, p.z - k * L * 0.55), 0.45, 0.5); continue;
        }
        if (c.sunk) { const b = c.body.body, v = b.linvel(); if (w != null && p.y < w) b.setLinvel({ x: v.x * Math.exp(-dt * 2), y: Math.max(-1.4, v.y), z: v.z * Math.exp(-dt * 2) }, true); continue; }
        const under = w == null ? 0 : w - p.y; if (under < C.car.sink * (c.cfg.air ? 0.2 : Math.max(1, c.cfg.belt / 1.1))) { c.wetT = 0; continue; }
        if (!c.wetT) { st.wet++; for (let i = 0; i < 14; i++) puffs.spray(_p.set(p.x + (Math.random() - 0.5) * 4, w + 0.2, p.z + (Math.random() - 0.5) * 4), 1.6, 1.3); audio.thud(0.8); if (c === controls.car) hud.message('Get out, the car is filling up!', 2.5, '#8fd0ff'); }
        c.wetT += dt; const b = c.body.body, v = b.linvel(), k = Math.exp(-dt * C.car.drag); b.setLinvel({ x: v.x * k, y: Math.max(-1.6, v.y), z: v.z * k }, true);
        if (c.wetT > C.car.dead) { c.sunk = true; st.drowned++; c.dead = true; c.body.dead = true; c.health = 0; c.setLights?.(false); if (c === controls.car) controls.eject(); }
      }
    },
  };
}
