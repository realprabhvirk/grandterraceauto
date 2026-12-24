// Turns "fly that way" into stick movements: used by the army's jets and by the turn-back at the edge of the map.
const clamp = (x, a = -1, b = 1) => Math.max(a, Math.min(b, x));
/** q = rotation, o = flight readout, dir = wanted unit direction (world); writes pitch / roll / yaw into i. hard = 0..1. */
export function steer(q, o, dir, i, hard = 1) {
  // World direction into the aircraft's own axes (+x left, +y up, +z nose).
  const x = -q.x, y = -q.y, z = -q.z, w = q.w, ix = w * dir.x + y * dir.z - z * dir.y, iy = w * dir.y + z * dir.x - x * dir.z, iz = w * dir.z + x * dir.y - y * dir.x, iw = -x * dir.x - y * dir.y - z * dir.z;
  const lx = ix * w - iw * x - iy * z + iz * y, ly = iy * w - iw * y - iz * x + ix * z, lz = iz * w - iw * z - ix * y + iy * x;
  const off = Math.acos(clamp(lz));
  if (off > 0.22) { // big turn: put the target above the canopy, then pull
    const e = Math.atan2(-lx, ly); i.roll = clamp(e * 1.6) * (0.4 + 0.6 * hard); i.pitch = Math.max(0, Math.cos(e)) ** 2 * clamp(off * 2.2) * hard; i.yaw = 0;
  } else { const want = clamp(-lx * 5, -0.9, 0.9); i.roll = clamp((want - o.bank) * 1.6); i.pitch = clamp(ly * 6 + Math.abs(o.bank) * 0.12); i.yaw = clamp(-lx * 5); }
  return off;
}
