// Arcade flight as plain maths (no three.js, no Rapier), so it can be tested in Node.
// The wings push the flight path toward where the nose points, but never harder than the airspeed allows: that one rule
// gives take-off speeds, stalls, mushing turns, wing drop when one side is gone and knife-edge sink.
import { FLIGHT as F, EASY as E } from './flightConfig.js';
const G = 9.81, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const rot = (q, x, y, z, o) => {
  const ix = q.w * x + q.y * z - q.z * y, iy = q.w * y + q.z * x - q.x * z, iz = q.w * z + q.x * y - q.y * x, iw = -q.x * x - q.y * y - q.z * z;
  o.x = ix * q.w - iw * q.x - iy * q.z + iz * q.y; o.y = iy * q.w - iw * q.y - iz * q.x + ix * q.z; o.z = iz * q.w - iw * q.z - ix * q.y + iy * q.x;
  return o;
};
const f = {}, u = {}, l = {};

/**
 * One step. s = { q, v } (rotation, velocity); i = { pitch, roll, yaw: -1..1 (+ = nose up, right wing down, nose right),
 * power 0..1, boost, airbrake, gear 0..1 (1 = down) }; c = FLY entry; d = { wingL, wingR, tail: true when gone, engine 0..1 };
 * wheels = how many wheels carry weight. Writes acceleration a and wanted rotation w (world space), stall, speed, lift g.
 */
export function flightStep(s, i, c, d, wheels, o) {
  rot(s.q, 0, 0, 1, f); rot(s.q, 0, 1, 0, u); rot(s.q, 1, 0, 0, l);
  const v = s.v, vf = v.x * f.x + v.y * f.y + v.z * f.z, vu = v.x * u.x + v.y * u.y + v.z * u.z, vl = v.x * l.x + v.y * l.y + v.z * l.z;
  const fast = Math.max(0, vf), wings = d.wingL && d.wingR ? 0.05 : d.wingL || d.wingR ? 0.4 : 1;
  const most = G * Math.min(c.g, (fast / c.vs) ** 2) * wings;
  // Lift: turn the path to the nose and hold the weight, as far as the air allows.
  const trim = wings * wings; // a broken aeroplane no longer holds itself up
  let up = -vu * F.align * wings + G * u.y * trim, side = -vl * F.align * wings + G * l.y * trim;
  if (wheels) { up = Math.min(up, G * Math.min(1, (fast / c.vr) ** 2) * u.y) * (i.nimble && i.brake > 0.3 ? 0.1 : 1); side = 0; } // rolling: the wheels carry the rest
  const short = up - most, stall = !wheels && short > 0.4 && fast < c.vs * 1.35;
  up = clamp(up, -most * 0.6, most); side = clamp(side, -most * F.side, most * F.side);
  // Easy flying: the path follows the nose closely, whatever the wings would say, so it goes where it points.
  if (i.light && !wheels) { const cap = G * E.g * Math.min(1, (v.x * v.x + v.y * v.y + v.z * v.z) / (c.vs * c.vs)) * wings; up = clamp(-vu * E.align * wings + G * u.y * trim, -cap, cap); side = clamp(-vl * E.align * wings + G * l.y * trim, -cap, cap); }
  // Along the nose: engine, drag (set so that full power settles at vmax) and drag from hard turning.
  const top = i.boost && c.boost ? c.boost : c.vmax, push = c.accel * (i.boost && c.boost ? 1.5 : 1) * d.engine;
  const drag = c.accel * (i.boost && c.boost ? 1.5 : 1) * (vf * Math.abs(vf)) / (top * top) + vf * (F.gearDrag * i.gear + F.inducedDrag * (i.light ? 0.3 : 1) * Math.max(0, Math.abs(up) / G - 1)) * 0.25 + (i.airbrake && !wheels ? F.airBrake * clamp(vf / 30, 0, 1) : 0);
  const along = push * (c.idle + (1 - c.idle) * i.power) - drag;
  o.ax = f.x * along + u.x * up + l.x * side; o.ay = f.y * along + u.y * up + l.y * side - G; o.az = f.z * along + u.z * up + l.z * side;
  // Easy flying: lift only bends the path, it hardly brakes (otherwise every pull costs 10-30 m/s a second).
  if (i.light) { const s2 = v.x * v.x + v.y * v.y + v.z * v.z; if (s2 > 100) { const k = 0.88 * Math.min(0, vu * up + vl * side) / s2; o.ax -= v.x * k; o.ay -= v.y * k; o.az -= v.z * k; } }
  // Air on a tumbling or falling body.
  const broken = 1 - wings; o.ax -= v.x * broken * 0.12; o.ay -= v.y * broken * 0.12; o.az -= v.z * broken * 0.12;
  // Rotation the stick asks for; the tail and wings need air to do it.
  const air = clamp(fast / c.vr, 0, 1), auth = air * air, tail = d.tail ? 0.08 : 1;
  let pitch = i.pitch * c.pitch * auth * tail, roll = i.roll * c.roll * auth * wings, yaw = i.yaw * c.yaw * auth * tail, worldYaw = 0;
  if (!wheels) {
    const bank = Math.asin(clamp(l.y, -1, 1)); // + = right wing down
    const upright = u.y > 0;
    if (!i.roll && (upright || c.level > 0.4)) roll -= clamp(Math.atan2(l.y, u.y) * 1.4, -1, 1) * c.level * auth * wings;
    if (!i.pitch && upright) pitch -= clamp(Math.asin(clamp(f.y, -1, 1)) * 2.2, -1, 1) * c.level * 0.45 * auth * tail + clamp((c.vs * 1.45 - fast) / c.vs, 0, 0.5) * 0.6 * wings; // let go: the nose settles, sooner when slow
    worldYaw = -G * clamp(Math.tan(clamp(bank, -1.25, 1.25)), -F.turnMax, F.turnMax) / Math.max(fast, c.vs) * auth * tail * (upright ? 1 : 0);
    if (stall) { const k = clamp(short / G, 0, 1.2); pitch -= F.stallDrop * k * clamp((f.y + 0.75) * 2, 0, 1); roll += Math.sin(o.t * 1.9) * 0.25 * k; }
    // Damage: the side that lost its wing drops, a lost tail lets the nose go.
    const q = Math.min(1.6, (fast / c.vr) ** 2);
    if (d.wingL || d.wingR) pitch -= 0.7 * q;
    if (d.wingL !== d.wingR) roll += (d.wingR ? 1 : -1) * 3.2 * q;
    if (d.tail) { pitch -= 0.9 * q; yaw += Math.sin(o.t * 0.7) * 0.8 * q; }
  } else { roll = 0; if (pitch < 0) pitch *= 0.4; yaw = 0; if (fast < c.vr * 0.8) pitch = 0; }
  o.wx = -l.x * pitch + f.x * roll - u.x * yaw; o.wy = -l.y * pitch + f.y * roll - u.y * yaw + worldYaw; o.wz = -l.z * pitch + f.z * roll - u.z * yaw;
  o.grip = wheels ? auth : clamp(0.15 + auth, 0, 1);
  o.stall = stall; o.speed = vf; o.load = (o.ax * u.x + (o.ay + G) * u.y + o.az * u.z) / G; o.pitchAng = Math.asin(clamp(f.y, -1, 1)); o.bank = Math.atan2(l.y, u.y);
  return o;
}
