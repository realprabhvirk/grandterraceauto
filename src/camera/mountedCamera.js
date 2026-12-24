// Cameras bolted to the vehicle: bonnet, bumper, front wheel, and straight down from above. They are placed from the vehicle's own
// measurements, so one set fits a bicycle and a yacht. The mouse looks round from the mount and drifts back while driving.
import * as THREE from 'three';
export const CAM_NAME = { chase: 'chase', far: 'far chase', bonnet: 'bonnet', bumper: 'bumper', wheel: 'wheel', top: 'top down', cabin: 'inside', cinematic: 'cinematic' };
export function createMountedCamera(camera, physics) {
  const st = { kind: null, yaw: 0, pitch: 0, zoom: 1, fov: 0, jolt: 0, vy: 0 }, q = new THREE.Quaternion(), off = new THREE.Vector3(), at = new THREE.Vector3(), dir = new THREE.Vector3(), up = new THREE.Vector3(), E = new THREE.Euler(0, 0, 0, 'YXZ'), Q2 = new THREE.Quaternion();
  /** Where each mount sits: car-local position and the way it looks (yaw, pitch). */
  function mount(kind, c) {
    const nose = (c.wheelBase || c.L * 0.6) / 2 + (c.frontOverhang ?? c.L * 0.2), cab = c.cabin?.[1] ?? 0, low = c.clearance > 0 ? c.clearance : 0; if (kind === 'bonnet') { if (c.boat) return [0, c.L > 15 ? 3.4 : c.belt + 0.55, nose * (c.L > 15 ? 0.55 : 0.35), 0, -0.05]; if (c.air) return [0, 0.75, nose + 0.7, 0, -0.1]; if (c.open && c.L < 2) return [0, 1.35, 0.1, 0, -0.12]; const flat = nose - cab < 0.9; return [0, (flat ? c.roof : c.belt) + (flat ? 0.12 : 0.26), flat ? cab - 0.1 : Math.min(cab + 0.15, nose - 0.5), 0, flat ? -0.12 : -0.05]; }
    if (kind === 'bumper') return [0, Math.max(0.5, low + 0.3) + (c.boat ? 0.5 : 0) + (c.air ? 0.2 : 0), nose + 0.28, 0, 0]; const s = c.W / 2, z = -(c.wheelBase || c.L * 0.5) / 2; return [s + 0.55 + s * 0.12, (c.wheelR || 0.35) * 1.25 + (c.boat ? 0.6 : 0) + 0.22, z - 0.5 - (c.L > 7 ? 1.4 : 0.2), -0.12, -0.03];
  }
  return {
    st, enter(kind, car) { st.kind = kind; st.yaw = st.pitch = 0; st.vy = 0; st.jolt = 0; st.car = car; },
    update(dt, car, input) {
      const c = car.cfg, v = Math.abs(car.body.state.speed), look = input.look(dt), back = input.down('KeyB'), M = car.model, moving = v > 3; st.zoom = THREE.MathUtils.clamp(st.zoom * (1 + input.wheel() * 0.1), 0.6, 1.9); st.yaw -= look.x * 0.0026; st.pitch = THREE.MathUtils.clamp(st.pitch - look.y * 0.002, -0.7, 0.8); st.yaw = THREE.MathUtils.clamp(st.yaw, -2.6, 2.6); if (moving && Math.abs(look.x) < 0.5) { const k = 1 - Math.min(1, dt * 1.7); st.yaw *= k; st.pitch *= k; }
      if (st.kind === 'top') {
        const p = car.position, h = (13 + c.L * 1.5 + v * 0.42) * st.zoom, f = car.body.yaw() + (back ? Math.PI : 0), ahead = Math.min(16, v * 0.42); st.fy = st.fy == null ? f : st.fy + Math.atan2(Math.sin(f - st.fy), Math.cos(f - st.fy)) * Math.min(1, dt * 3.2); let y = p.y + h; const hit = physics.world.castRay(new physics.RAPIER.Ray({ x: p.x, y: p.y + c.roof + 0.4, z: p.z }, { x: 0, y: 1, z: 0 }), h, true, undefined, undefined, undefined, car.body.body); if (hit) y = Math.max(p.y + c.roof + 3, p.y + c.roof + hit.timeOfImpact - 0.4); at.set(p.x + Math.sin(st.fy) * ahead, p.y, p.z + Math.cos(st.fy) * ahead); camera.position.set(at.x - Math.sin(st.fy) * 0.01, y, at.z - Math.cos(st.fy) * 0.01); up.set(Math.sin(st.fy), 0, Math.cos(st.fy)); camera.up.copy(up); camera.lookAt(at); camera.up.set(0, 1, 0); fov(52, dt); return;
      }
      M.updateWorldMatrix(true, false); const [x, y, z, yw, pt] = mount(st.kind, c); off.set(st.kind === 'wheel' ? -x : x, y, back ? -z - (st.kind === 'wheel' ? 0 : 0.2) : z).applyMatrix4(M.matrixWorld); M.getWorldQuaternion(q); E.set(-(pt + st.pitch), yw * (st.kind === 'wheel' ? -1 : 1) + st.yaw + (back ? Math.PI : 0), 0); dir.set(0, 0, 1).applyQuaternion(Q2.setFromEuler(E)).applyQuaternion(q); up.set(0, 1, 0).applyQuaternion(q);
      const vy = car.body.body?.linvel().y ?? 0; st.jolt += ((vy - st.vy) * 0.012 - st.jolt) * Math.min(1, dt * 14); st.vy = vy; off.y += THREE.MathUtils.clamp(st.jolt, -0.05, 0.05); const g = physics.groundAt(off.x, off.z); if (off.y < g + 0.22) off.y = g + 0.22; const w = physics.waterAt?.(off.x, off.z); if (w != null && off.y < w + 0.3) off.y = w + 0.3; camera.position.copy(off); camera.up.lerpVectors(camera.up.set(0, 1, 0), up, c.air || c.open ? 0.85 : 0.6).normalize(); camera.lookAt(at.copy(off).add(dir)); camera.up.set(0, 1, 0); fov((st.kind === 'wheel' ? 58 : 66) + Math.min(14, v * 0.24), dt);
    },
  };
  function fov(f, dt) { if (Math.abs(camera.fov - f) < 0.05) return; camera.fov += (f - camera.fov) * Math.min(1, dt * 6); camera.updateProjectionMatrix(); }
}
