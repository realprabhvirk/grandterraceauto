// Crashes leave their mark: the panels where a car was hit are really pushed in (vertices moved once per crash), creased and scratched.
// Every car draws its own copy of the colours already; positions and normals are copied the first time it is hit.
import * as THREE from 'three';

export const DENT = { depth: [0.05, 0.30], radius: [0.45, 0.70], wall: 1.55, most: 0.42, scratch: 0.6, lamps: 0.45, windows: 45, near: 140 }; // metres; k 0..1 between the two; health below which the windows are gone

const hash = (x, y, z) => { const s = Math.sin(Math.round(x * 24) * 12.9898 + Math.round(y * 24) * 78.233 + Math.round(z * 24) * 37.719) * 43758.5453; return s - Math.floor(s); };
const parts = (car) => [car.paintMesh, car.glassMesh, car.headMesh, car.tailMesh, car.revMesh].filter((m) => m && !m.geometry.userData.empty && m.geometry.attributes.position);

/** Take copies nobody else draws with. */
function own(mesh) {
  const g = mesh.geometry; if (g.userData.dent) return g.userData.dent; const keep = { position: g.attributes.position, normal: g.attributes.normal, p0: null };
  for (const name of ['position', 'normal']) { const a = g.attributes[name], out = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { out[i * 3] = a.getX(i); out[i * 3 + 1] = a.getY(i); out[i * 3 + 2] = a.getZ(i); } g.setAttribute(name, new THREE.BufferAttribute(out, 3)); if (name === 'position') keep.p0 = out.slice(); }
  return (g.userData.dent = keep);
}

/**
 * Push a car in. push: unit vector into the car (world); at: where it was hit (world) or null for the middle of that side;
 * k: how hard, 0..1; wide: hit something flat and big (a wall) rather than a corner.
 */
export function dentCar(car, push, at, k, wide = false) {
  if (k <= 0.02 || !car.model || car.cfg.boat || car.cfg.air) return false; const C = DENT, m = car.model; m.updateWorldMatrix(true, false);
  const e = m.matrixWorld.elements, dir = [e[0] * push.x + e[1] * push.y + e[2] * push.z, 0, e[8] * push.x + e[9] * push.y + e[10] * push.z], dl = Math.hypot(dir[0], dir[2]) || 1; dir[0] /= dl; dir[2] /= dl; // into the car, flat, in its own axes
  const hw = car.cfg.W / 2, hl = car.cfg.L / 2, t = Math.min(hw / Math.max(1e-3, Math.abs(dir[0])), hl / Math.max(1e-3, Math.abs(dir[2]))); let cx = -dir[0] * t, cz = -dir[2] * t, cy = (car.cfg.clearance || 0.2) + 0.38;
  const square = wide && Math.max(Math.abs(dir[0]), Math.abs(dir[2])) > 0.9; // straight into something flat: the whole end is crushed, not one corner
  if (at && !square) { const x = at.x - e[12], y = at.y - e[13], z = at.z - e[14], lx = e[0] * x + e[1] * y + e[2] * z, lz = e[8] * x + e[9] * y + e[10] * z; if (Math.abs(lx) < hw + 0.6 && Math.abs(lz) < hl + 0.6) { cx = Math.max(-hw, Math.min(hw, lx)); cz = Math.max(-hl, Math.min(hl, lz)); } void y; }
  const depth = C.depth[0] + (C.depth[1] - C.depth[0]) * k, rad = (C.radius[0] + (C.radius[1] - C.radius[0]) * k) * (wide ? C.wall : 1) * (square ? (Math.abs(dir[2]) > 0.9 ? 1.25 : 1.6) : 1), tall = Math.min(rad, 0.75 + 0.35 * k), reach = depth * 2.5 + 0.35, most2 = C.most * C.most; let moved = 0;
  for (const mesh of parts(car)) {
    const own_ = own(mesh), g = mesh.geometry, P = g.attributes.position, N = g.attributes.normal, p = P.array, n = N.array, p0 = own_.p0, col = mesh === car.paintMesh ? g.attributes.color : null, orig = col && car.dmg?.orig; let any = false;
    if (col && !own_.c0) own_.c0 = (orig || col.array).slice();
    for (let i = 0, j = 0; i < P.count; i++, j += 3) {
      const x = p0[j] - cx, y = p0[j + 1] - cy, z = p0[j + 2] - cz, deep = x * dir[0] + z * dir[2]; if (deep > reach || deep < -0.6) continue; const side = x * dir[2] - z * dir[0], d2 = (side / rad) ** 2 + (y / tall) ** 2; if (d2 >= 1) continue;
      const w = (1 - d2) ** 1.4 * (1 - Math.max(0, deep) / reach), h = hash(p0[j], p0[j + 1], p0[j + 2]), a = depth * w * (0.55 + 0.9 * h); p[j] += dir[0] * a + (h - 0.5) * 0.05 * w; p[j + 2] += dir[2] * a + (hash(p0[j + 2], p0[j], p0[j + 1]) - 0.5) * 0.05 * w; p[j + 1] += (h - 0.6) * 0.08 * w * k;
      const ox = p[j] - p0[j], oy = p[j + 1] - p0[j + 1], oz = p[j + 2] - p0[j + 2], o2 = ox * ox + oy * oy + oz * oz; if (o2 > most2) { const q = C.most / Math.sqrt(o2); p[j] = p0[j] + ox * q; p[j + 1] = p0[j + 1] + oy * q; p[j + 2] = p0[j + 2] + oz * q; }
      const h2 = hash(p0[j + 1] + 3, p0[j + 2], p0[j]), c = w * (0.5 + k * 0.7); let nx = n[j] + (h - 0.5) * c * 1.3, ny = n[j + 1] + (h2 - 0.45) * c * 1.3, nz = n[j + 2] + (hash(p0[j], p0[j + 2] + 5, p0[j + 1]) - 0.5) * c * 1.3; const l = Math.hypot(nx, ny, nz) || 1; n[j] = nx / l; n[j + 1] = ny / l; n[j + 2] = nz / l; any = true; moved++;
      if (col && w > 0.3 && h2 > 0.35) { const s = 1 - C.scratch * (w - 0.3) * (0.6 + k) * h2, S = col.itemSize, q = i * S; for (let r = 0; r < 3; r++) { const g0 = 0.05 * (1 - s); col.array[q + r] = col.array[q + r] * s + g0; if (orig) orig[q + r] = orig[q + r] * s + g0; } }
    }
    if (any) { P.needsUpdate = N.needsUpdate = true; if (col) col.needsUpdate = true; }
  }
  if (k > C.lamps && dir[2] < -0.7 && car.headMesh && !car.headBroken) { car.headBroken = true; car.setLights?.(car.lights); }
  car.dents = (car.dents || 0) + 1; return moved > 0;
}

/** Windows go when the car is badly hurt. Returns true the moment they break. */
export function breakWindows(car) { if (car.windowsOut || (car.health ?? 100) > DENT.windows || !car.glassMesh || car.cfg.machine || car.cfg.air || car.cfg.boat) return false; car.windowsOut = true; car.glassMesh.visible = false; return true; }

/** As good as new. */
export function undent(car) {
  if (car.windowsOut) { car.windowsOut = false; car.glassMesh.visible = true; } if (car.headBroken) { car.headBroken = false; car.setLights?.(car.lights); } if (!car.dents) return; car.dents = 0;
  for (const mesh of parts(car)) { const k = mesh.geometry.userData.dent; if (!k) continue; const g = mesh.geometry; g.setAttribute('position', k.position); g.setAttribute('normal', k.normal); if (k.c0) { g.attributes.color.array.set(k.c0); g.attributes.color.needsUpdate = true; car.dmg?.orig.set(k.c0); } delete g.userData.dent; }
}
