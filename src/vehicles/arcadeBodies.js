// Bodies for things that do not roll on four springs. They answer to the same calls as VehicleBody, so entering, leaving,
// cameras, damage, police and the HUD work on them unchanged. All are ordinary dynamic Rapier bodies: they bump into the world.
//   HeliBody  W/S forward and back, A/D turn, Space up, Shift down.      BikeBody  a bicycle that leans.
import { G_CAR, groups, GROUP } from '../physics/physicsWorld.js';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const yawQuat = (yaw) => ({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });
const mul = (a, b) => ({ w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z, x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x, z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w });
const rotate = (q, v) => { const p = mul(mul(q, { ...v, w: 0 }), { x: -q.x, y: -q.y, z: -q.z, w: q.w }); return { x: p.x, y: p.y, z: p.z }; };
/** yaw about up, then nose down by pitch, then roll. */
const pose = (yaw, pitch, roll) => mul(mul(yawQuat(yaw), { x: Math.sin(pitch / 2), y: 0, z: 0, w: Math.cos(pitch / 2) }), { x: 0, y: 0, z: Math.sin(roll / 2), w: Math.cos(roll / 2) });

export class ArcadeBody {
  constructor(physics, cfg, p, { lift = 0.12, damping = 0.05, hull = null } = {}) {
    const { world, RAPIER } = physics; this.physics = physics; this.cfg = cfg; this.ground = physics.groundAt;
    this.steer = 0; this.parked = true; this.impact = 0; this.impactDv = 0; this.stillT = 0; this.lastAt = { x: 0, y: 0, z: 0 }; this.lastVel = { x: 0, y: 0, z: 0 };
    this.state = { speed: 0, throttle: 0, braking: false, reversing: false, handbrake: false, grounded: 4, slip: 0, boost: false, agl: 0 };
    this.body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y + lift, p.z).setRotation(yawQuat(p.yaw)).setCcdEnabled(true).setLinearDamping(damping).setAngularDamping(1.5).setCanSleep(false));
    const zMid = cfg.frontOverhang - cfg.L / 2 + cfg.wheelBase / 2, boxes = hull || [[cfg.W / 2, (cfg.roof - cfg.clearance) / 2, cfg.L / 2, 0, (cfg.roof + cfg.clearance) / 2, zMid]];
    this.colliders = boxes.map(([hx, hy, hz, x, y, z], i) => { const c = world.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setCollisionGroups(G_CAR).setFriction(0.5).setRestitution(0.1).setDensity(i ? 0 : cfg.mass / (8 * hx * hy * hz)), this.body); physics.tag?.(c, 'car', p.type || cfg.label); return c; });
  }
  get position() { return this.body.translation(); }
  get rotation() { return this.body.rotation(); }
  forward() { return rotate(this.body.rotation(), { x: 0, y: 0, z: 1 }); }
  up() { return rotate(this.body.rotation(), { x: 0, y: 1, z: 0 }); }
  left() { return rotate(this.body.rotation(), { x: 1, y: 0, z: 0 }); }
  yaw() { const f = this.forward(); return Math.atan2(f.x, f.z); }
  teleport(x, y, z, yaw) {
    this.body.setTranslation({ x, y: y + 0.15, z }, true); this.body.setRotation(yawQuat(yaw), true); this.body.setLinvel({ x: 0, y: 0, z: 0 }, true); this.body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    this.steer = 0; this.lastVel = { x: 0, y: 0, z: 0 }; this.impactDv = 0; this.stillT = 0; this.snapRender = true;
  }
  resetUpright(groundY) { const p = this.position; this.teleport(p.x, Math.max(groundY, p.y - 1) + 0.4, p.z, this.yaw()); }
  wheel() { return null; }
  /** Turn towards a pose, quickly but through the solver, so walls still stop it. */
  turnTo(yaw, pitch, roll, dt, rate = 6) {
    let q = mul(pose(yaw, pitch, roll), (({ x, y, z, w }) => ({ x: -x, y: -y, z: -z, w }))(this.body.rotation())); if (q.w < 0) q = { x: -q.x, y: -q.y, z: -q.z, w: -q.w };
    const a = 2 * Math.acos(Math.min(1, q.w)), s = Math.sqrt(Math.max(1e-9, 1 - q.w * q.w)), k = a > 1e-4 ? a / s * Math.min(rate, 0.8 / dt) : 0;
    this.body.setAngvel({ x: q.x * k, y: q.y * k, z: q.z * k }, true);
  }
  /** Things every body reports: how hard it was just hit, whether it is at rest. */
  finish(dt) {
    const v = this.body.linvel(), at = this.body.translation(), moved = Math.abs(at.x - this.lastAt.x) + Math.abs(at.y - this.lastAt.y) + Math.abs(at.z - this.lastAt.z);
    this.stillT = moved < 0.0008 ? this.stillT + dt : 0; this.lastAt = { x: at.x, y: at.y, z: at.z }; this.lastVel = { x: v.x, y: v.y, z: v.z };
  }
  jolt() { const v = this.body.linvel(), l = this.lastVel, dv = Math.hypot(v.x - l.x, v.y - l.y, v.z - l.z); this.impact = dv > 2.2 ? Math.min(1, (dv - 2.2) / 6) : 0; this.impactDv = Math.max(this.impactDv, dv); }
}

export class HeliBody extends ArcadeBody {
  constructor(physics, cfg, p) {
    super(physics, cfg, p, { damping: 0.02, hull: [[1.05, 1.15, 2.6, 0, 1.75, 1.0], [0.25, 0.35, 2.9, 0, 2.2, -4.2], [1.1, 0.1, 1.9, 0, 0.12, 0.6]] });
    this.rpm = 0; this.heading = p.yaw; this.pitch = this.roll = 0;
  }
  teleport(x, y, z, yaw) { super.teleport(x, y, z, yaw); this.heading = yaw; this.pitch = this.roll = 0; }
  update(dt, input) {
    const c = this.cfg, st = this.state, v = this.body.linvel(), p = this.body.translation(), g = this.ground(p.x, p.z), dead = this.dead; this.jolt(); this.parked = !input;
    const agl = (st.agl = p.y - g), on = !!input && !dead; this.rpm = clamp(this.rpm + (on ? 0.32 : agl > 1 && !dead ? -0.02 : -0.22) * dt, 0, 1);
    const lift = this.rpm > 0.72 ? (this.rpm - 0.72) / 0.28 : 0, s = Math.sin(this.heading), k = Math.cos(this.heading); let f = 0, turn = 0, side = 0, up = 0;
    if (on) { f = (input.throttle ? 1 : 0) - (input.reverse ? 0.45 : 0); turn = input.steer; side = input.strafe || 0; up = (input.handbrake ? 1 : 0) - (input.boost ? 1 : 0); }
    const free = agl > 0.5 ? 1 : 0; this.steer += (turn * c.steer - this.steer) * Math.min(1, dt * 3); if (on && lift > 0) this.heading += turn * (1.35 - 0.5 * Math.min(1, Math.abs(st.speed) / c.top)) * dt * Math.max(0.3, free);
    if (dead) { this.heading += 2.6 * dt; }
    const vf = f * c.top * free, vs = side * 14 * free, tx = s * vf + k * vs, tz = k * vf - s * vs, a = 13 * lift * dt; let dx = tx - v.x, dz = tz - v.z; const d = Math.hypot(dx, dz); if (d > a) { dx *= a / d; dz *= a / d; }
    // Climb rate is what the pilot asks for; with the rotor stopped it is simply a falling object.
    let vy = v.y - 9.81 * dt * (1 - lift); const want = !on ? -3.5 : up > 0 ? c.climb : up < 0 ? -Math.min(11, 2.5 + agl * 0.8) : 0; if (lift > 0) vy += clamp(want - v.y, -9 * dt, 12 * dt) * lift; if (dead) vy = v.y - 7 * dt;
    if (p.y > 900) vy = Math.min(vy, 0); this.body.setGravityScale(0, true); if (agl < 0.35 && vy < 0 && !up) vy = Math.max(vy, -1.2);
    this.body.setLinvel({ x: v.x + dx, y: vy, z: v.z + dz }, true);
    const nv = this.body.linvel(), fs = nv.x * s + nv.z * k, ss = nv.x * k - nv.z * s; st.speed = fs; st.throttle = on ? Math.max(Math.abs(f), up > 0 ? 0.8 : 0.35) : 0; st.grounded = agl < 0.7 ? 4 : 0;
    const q = Math.min(1, dt * 2.6); this.pitch += (clamp(fs * 0.0065 + f * 0.10, -0.28, 0.42) * free - this.pitch) * q; this.roll += (clamp(-ss * 0.012 - turn * clamp(Math.abs(fs) / 60, 0, 1) * 0.42, -0.5, 0.5) * free - this.roll) * q; if (dead) this.roll += dt * 0.5;
    if (agl > 0.25 || on) this.turnTo(this.heading, this.pitch, this.roll, dt, 7); this.finish(dt);
  }
}

export class BikeBody extends ArcadeBody {
  constructor(physics, cfg, p) { super(physics, cfg, p, { hull: [[0.16, 0.42, 0.72, 0, 0.62, 0]] }); this.heading = p.yaw; this.lean = 0; this.speed = 0; this.pedal = 0; }
  teleport(x, y, z, yaw) { super.teleport(x, y, z, yaw); this.heading = yaw; this.lean = 0; this.speed = 0; }
  update(dt, input) {
    const c = this.cfg, st = this.state, p = this.body.translation(), v = this.body.linvel(); this.jolt(); this.parked = !input; const on = !!input && !this.dead, { world, RAPIER } = this.physics;
    const own = this.colliders[0].handle, hit = world.castRay(new RAPIER.Ray({ x: p.x, y: p.y + 0.8, z: p.z }, { x: 0, y: -1, z: 0 }), 4, true, undefined, groups(GROUP.CAR, GROUP.STATIC), undefined, this.body, (k) => k.handle !== own), h = hit ? hit.timeOfImpact - 0.8 : 9;
    st.agl = h; const ground = h < 0.25; st.grounded = ground ? 4 : 0; const s = Math.sin(this.heading), k = Math.cos(this.heading), real = v.x * s + v.z * k; if (Math.abs(real) < Math.abs(this.speed) - 2) this.speed = real; // a wall
    const top = c.top * (on && input.boost ? 1.3 : 1) * (this.physics.gripAt?.(p.x, p.z) < 1 ? 0.72 : 1);
    if (ground) { const w = on ? (input.throttle ? top : input.reverse ? (this.speed > 0.3 ? -20 : -2) : 0) : 0, r = on && input.handbrake ? 14 : w > this.speed ? 3.4 : on && input.reverse && this.speed > 0.3 ? 11 : on ? 1.4 : 5; this.speed += clamp((on && input.handbrake ? 0 : w) - this.speed, -r * dt, r * dt); if (on && input.reverse && this.speed < -2) this.speed = -2; }
    const turn = on ? input.steer : 0; this.steer += (turn * c.steer - this.steer) * Math.min(1, dt * 5); const rate = turn * clamp(Math.abs(this.speed) * 0.8, 0, 2.3) * Math.sign(this.speed || 1) / (1 + Math.max(0, this.speed - 6) * 0.09); this.heading += rate * dt;
    this.lean += (clamp(-rate * this.speed * 0.075, -0.62, 0.62) + (on ? 0 : 0.0) - this.lean) * Math.min(1, dt * 7); this.pedal += this.speed * dt;
    const f = this.physics.groundAt, slope = Math.atan2(f(p.x + s * 0.6, p.z + k * 0.6) - f(p.x - s * 0.6, p.z - k * 0.6), 1.2);
    this.body.setLinvel({ x: s * this.speed, y: ground ? clamp(-h * 12, -3, 4) + Math.sin(slope) * this.speed : v.y, z: k * this.speed }, true); st.speed = this.speed; st.throttle = on ? input.throttle : 0; st.braking = on && !!input.reverse && this.speed > 0.3;
    this.turnTo(this.heading, ground ? -slope : 0, this.lean, dt, 14); this.finish(dt);
  }
}
export const ARCADE = { heli: HeliBody, bike: BikeBody };

/** Anything that floats. W/S throttle, A/D steer, Space slows. It planes and leans, slides a little in turns and runs aground. */
export class BoatBody extends ArcadeBody {
  constructor(physics, cfg, p) {
    super(physics, cfg, p, { lift: 0, damping: 0.02, hull: [...[[cfg.W * 0.46, (cfg.belt - cfg.clearance) / 2, cfg.L * 0.34, 0, (cfg.belt + cfg.clearance) / 2, -cfg.L * 0.1], [cfg.W * 0.26, (cfg.belt - cfg.clearance) * 0.36, cfg.L * 0.2, 0, cfg.belt * 0.62, cfg.L * 0.28]], ...(cfg.solids || [])] });
    this.heading = p.yaw; this.speed = 0; this.pitch = this.roll = 0; this.t = (p.x * 7 + p.z * 3) % 6; this.plane = 0; this.rate = 0; this.body.setGravityScale(0, true); const w = physics.waterAt?.(p.x, p.z); if (w != null) this.body.setTranslation({ x: p.x, y: w, z: p.z }, true);
  }
  teleport(x, y, z, yaw) { super.teleport(x, y, z, yaw); this.heading = yaw; this.speed = 0; const w = this.physics.waterAt?.(x, z); if (w != null) this.body.setTranslation({ x, y: w, z }, true); }
  resetUpright() { const p = this.position; this.teleport(p.x, p.y, p.z, this.yaw()); }
  update(dt, input) {
    const c = this.cfg, st = this.state, p = this.body.translation(), v = this.body.linvel(), w = this.physics.waterAt?.(p.x, p.z), on = !!input && !this.dead; this.jolt(); this.parked = !input; this.t += dt;
    const s = Math.sin(this.heading), k = Math.cos(this.heading), vf = v.x * s + v.z * k, vs = v.x * k - v.z * s; if (Math.abs(vf) < Math.abs(this.speed) - 1.2) this.speed = vf; // it hit something
    if (w == null) { this.body.setGravityScale(1, true); this.speed = vf * Math.exp(-dt * 4) + (on ? (input.throttle - input.reverse) * 1.6 : 0) * dt * 6; this.body.setLinvel({ x: s * this.speed, y: v.y, z: k * this.speed }, true); st.speed = this.speed; st.aground = true; this.finish(dt); return; }
    this.body.setGravityScale(0, true); const deep = w - this.physics.bedAt(p.x + s * c.L * 0.3 * Math.sign(this.speed || 1), p.z + k * c.L * 0.3 * Math.sign(this.speed || 1)), shallow = deep < c.draft + 0.15; st.aground = shallow;
    const boost = on && input.boost && input.throttle ? 1.18 : 1, want = on ? (input.throttle ? c.top * boost : input.reverse ? -c.top * 0.22 : 0) : 0, cap = shallow ? 1.4 : 1e9, target = clamp(want, -cap, cap), r = target > this.speed && this.speed >= 0 ? c.accel * (1 - 0.55 * Math.max(0, this.speed) / (c.top * 1.2)) : on && (input.reverse || input.handbrake) ? c.accel * 1.3 : shallow && Math.abs(this.speed) > 1.4 ? 9 : 0.5 + Math.abs(this.speed) * 0.24;
    this.speed += clamp(target - this.speed, -r * dt, r * dt); if (this.dead) this.speed *= Math.exp(-dt);
    const turn = on ? input.steer : 0, way = clamp(Math.abs(this.speed) / 4 + (on && input.throttle ? 0.35 : 0), 0, 1) * Math.sign(this.speed || 1); this.steer += (turn - this.steer) * Math.min(1, dt * 3.5); this.rate += (this.steer * c.turn * way / (1 + Math.abs(this.speed) * 0.012) - this.rate) * Math.min(1, dt * 3); this.heading += this.rate * dt;
    this.plane += (clamp((this.speed - c.top * 0.22) / (c.top * 0.35), 0, 1) - this.plane) * Math.min(1, dt * 1.6); const slip = vs * Math.exp(-dt * 2.4), big = Math.min(1, 4 / c.L), chop = (Math.sin(this.t * 1.7 + p.x * 0.3) * 0.05 + Math.sin(this.t * 2.9 + p.z * 0.4) * 0.03) * (1 + this.plane * Math.min(1, this.speed / 14) * 1.5) * big;
    const sink = this.dead ? Math.min(c.belt + 0.4, (this.sunk = (this.sunk || 0) + dt * 0.25)) : 0, y = w + chop + this.plane * 0.12 * Math.min(1, c.L / 6) - sink; this.body.setLinvel({ x: s * this.speed + k * slip, y: clamp((y - p.y) * 7, -4, 4), z: k * this.speed - s * slip }, true);
    const up = clamp(this.speed / c.top, 0, 1); this.pitch += (-0.13 * Math.sin(Math.min(1, up * 2.2) * Math.PI * 0.62) * big ** 0.5 + Math.sin(this.t * 1.3) * 0.018 * big - this.pitch) * Math.min(1, dt * 3); this.roll += (clamp(-this.rate * this.speed * 0.022, -0.42, 0.42) * big ** 0.6 + Math.sin(this.t * 1.1 + 1) * 0.025 * big - this.roll) * Math.min(1, dt * 3.4);
    st.speed = this.speed; st.throttle = on ? Math.max(input.throttle, input.reverse) : 0; st.grounded = 4; st.reversing = this.speed < -0.5; this.turnTo(this.heading, this.pitch, this.roll, dt, 9); this.finish(dt);
  }
}
ARCADE.boat = BoatBody;
