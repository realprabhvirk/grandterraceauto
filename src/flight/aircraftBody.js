// One aircraft the physics engine really moves: the player's, one left flying on its own, or one that was shot down.
// Rapier solves every contact; flightModel.js supplies lift, thrust and the stick; three sprung wheels are rays.
// Damage is measured, not scripted: whatever touched something, and how much speed that cost, decides which wing, tail
// or gear leg is lost, and when nothing useful is left.
import * as THREE from 'three';
import { FLY, EASY, FLIGHT as F } from './flightConfig.js';
import { flightStep } from './flightModel.js';
import { G_AIR, groups, GROUP } from '../physics/physicsWorld.js';
import { setLod } from '../art/assets.js';
import { MAT } from '../art/materials.js';

const RAY = groups(GROUP.AIR, GROUP.STATIC | GROUP.CAR), SOLVE = groups(GROUP.AIR, GROUP.STATIC | GROUP.CAR | GROUP.AIR), G = 9.81; // people never stop an aeroplane
const PARTS = ['fus', 'wingL', 'wingR', 'tail'];
const NEUTRAL = { pitch: 0, roll: 0, yaw: 0, power: 0, boost: false, airbrake: false, brake: 1, gear: 1, steer: 0, reverse: false, nimble: false, light: false };
const rotF = (q, o) => o.set(0, 0, 1).applyQuaternion(q);
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _n = new THREE.Vector3(), _f = new THREE.Vector3(), _l = new THREE.Vector3(), _u = new THREE.Vector3(), _p = new THREE.Vector3();

/** Triangles of the nearest detail level sorted into fuselage, wings and tail (once per geometry). */
function cut(geo, c) {
  if (geo.userData.cut) return geo.userData.cut;
  const r = geo.userData.lods[0], I = geo.index, P = geo.attributes.position, out = { fus: [], wingL: [], wingR: [], tail: [] };
  for (let i = r.start; i < r.start + r.count; i += 3) {
    let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { const v = I.getX(i + k); x += P.getX(v) / 3; y += P.getY(v) / 3; z += P.getZ(v) / 3; }
    const part = z < c.tail.z ? 'tail' : x > c.wing.x + 0.06 ? 'wingL' : x < -c.wing.x - 0.06 ? 'wingR' : 'fus';
    for (let k = 0; k < 3; k++) out[part].push(I.getX(i + k));
  }
  return (geo.userData.cut = out);
}
function pieces(geo, c, names) {
  const g = new THREE.BufferGeometry(), all = cut(geo, c), idx = names.flatMap((n) => all[n]);
  for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
  g.setIndex(idx); g.boundingSphere = geo.boundingSphere.clone(); return g;
}

let serial = 0;
export class AircraftBody {
  /** m = buildAircraft() result; pose = { x, y, z, q | yaw }; env = { terrain, puffs, debris, onHit, onWreck, groundAt, waterAt }. */
  constructor(physics, scene, m, pose, env) {
    this.id = `air-${serial++}`; this.physics = physics; this.scene = scene; this.m = m; this.type = m.type; this.env = env;
    const c = this.cfg = FLY[m.type], { world, RAPIER } = physics;
    const q = pose.q || new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), pose.yaw || 0);
    const body = this.body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(pose.x, pose.y, pose.z).setRotation(q).setCcdEnabled(true).setCanSleep(false).setGravityScale(0));
    const comZ = c.wheels.reduce((s, w) => s + w[1] * w[2], 0), M = c.mass, box = (desc, x, y, z, part, density = 0) => { const col = world.createCollider(desc.setTranslation(x, y, z).setCollisionGroups(G_AIR).setSolverGroups(SOLVE).setFriction(0.45).setRestitution(0.05).setDensity(density), body); physics.tag?.(col, 'aircraft', this.id); this.cols[part].push(col); return col; };
    this.cols = { fus: [], wingL: [], wingR: [], tail: [] };
    const [fx, fy, fz, hx, hy, hz] = c.fus, fus = RAPIER.ColliderDesc.roundCuboid(hx * 0.7, hy * 0.7, hz - hx * 0.3, hx * 0.3);
    const Lz = hz * 2.4, Wx = c.wing.span * 1.6, Hy = 2;
    fus.setMassProperties(M, { x: 0, y: c.yC * 0.85 - fy, z: comZ - fz }, { x: M / 12 * (Lz * Lz + Hy * Hy), y: M / 12 * (Wx * Wx + Lz * Lz), z: M / 12 * (Wx * Wx + Hy * Hy) }, { x: 0, y: 0, z: 0, w: 1 });
    const col = world.createCollider(fus.setTranslation(fx, fy, fz).setCollisionGroups(G_AIR).setSolverGroups(SOLVE).setFriction(0.45).setRestitution(0.05), body); physics.tag?.(col, 'aircraft', this.id); this.cols.fus.push(col);
    const t = c.tailBoom; box(RAPIER.ColliderDesc.cuboid(t[3], t[4], t[5]), t[0], t[1], t[2], 'tail'); box(RAPIER.ColliderDesc.cuboid(c.tail.hx, 0.1, 0.5), 0, t[1] + 0.3, t[2] - t[5] * 0.5, 'tail'); box(RAPIER.ColliderDesc.cuboid(0.1, (c.tail.y - t[1]) * 0.75, 0.7), 0, c.tail.y, t[2] - t[5] * 0.4, 'tail');
    const W = c.wing, half = (W.span - W.x) / 2, tilt = Math.atan2(W.lift, W.span);
    for (const s of [1, -1]) { const d = RAPIER.ColliderDesc.cuboid(half, W.hy, W.hz); d.setRotation({ x: 0, y: 0, z: Math.sin(s * tilt / 2), w: Math.cos(tilt / 2) }); box(d, s * (W.x + half), W.y + W.lift * (W.x + half) / W.span, W.z, s > 0 ? 'wingL' : 'wingR'); }
    this.d = { wingL: false, wingR: false, tail: false, engine: 1 };
    this.hp = c.hp; this.dead = false; this.fire = 0; this.t = 0; this.idleT = 0; this.gear = pose.gear ?? 1; this.gearWant = this.gear; this.gearGone = false; this.power = pose.power || 0; this.spool = this.power;
    this.o = { t: 0, ax: 0, ay: 0, az: 0, wx: 0, wy: 0, wz: 0, grip: 0, stall: false, speed: 0, load: 1, pitchAng: 0, bank: 0 };
    this.s = { q: { x: q.x, y: q.y, z: q.z, w: q.w }, v: { x: 0, y: 0, z: 0 } }; this.pred = { x: 0, y: 0, z: 0 }; this.stun = 0; this.wheels = 0; this.contact = false; this.steer = 0; this.lastDv = 0; this.scrapeT = 0;
    this.input = { ...NEUTRAL }; this.agl = 0; this.rpm = 0; this.spinY = m.props.map(() => 0);
    if (pose.v) body.setLinvel(pose.v, true);
    const v = body.linvel(); this.pred.x = v.x; this.pred.y = v.y; this.pred.z = v.z;
    this.p0 = new THREE.Vector3(pose.x, pose.y, pose.z); this.p1 = this.p0.clone(); this.q0 = q.clone(); this.q1 = q.clone(); this.pos = this.p0.clone(); this.quat = q.clone();
    this.vel = new THREE.Vector3(v.x, v.y, v.z);
  }

  get speed() { return this.o.speed; }
  get alive() { return !this.dead; }
  get airborne() { return !this.wheels && !this.contact && this.agl > 0.6; }
  yaw() { _f.set(0, 0, 1).applyQuaternion(this.quat); return Math.atan2(_f.x, _f.z); }
  forward(o = new THREE.Vector3()) { return o.set(0, 0, 1).applyQuaternion(this.quat); }
  /** Model point -> world (rendered pose). */
  point(x, y, z, o = new THREE.Vector3()) { return o.set(x, y, z).applyQuaternion(this.quat).add(this.pos); }

  fixedUpdate(dt, input) {
    const { body, cfg: c, d, o, s } = this, { world, RAPIER } = this.physics, i = this.input;
    this.p0.copy(this.p1); this.q0.copy(this.q1);
    const t = body.translation(), r = body.rotation(); let v = body.linvel();
    // --- what the last physics step did to us -------------------------------------------------------
    const dv = Math.hypot(v.x - this.pred.x, v.y - this.pred.y, v.z - this.pred.z); this.contact = false;
    if (dv > 0.12) this.#touch(dv, v, dt);
    v = body.linvel();
    Object.assign(i, input || NEUTRAL); if (!input) { i.power = this.power; i.brake = 1; i.gear = this.gearWant; }
    if (this.dead) i.power = 0;
    this.power = i.power; this.spool += (i.power * d.engine - this.spool) * Math.min(1, dt * F.spool);
    s.q.x = r.x; s.q.y = r.y; s.q.z = r.z; s.q.w = r.w; _q.set(r.x, r.y, r.z, r.w); _p.set(t.x, t.y, t.z);
    // --- wheels --------------------------------------------------------------------------------------
    this.gearWant = c.gearFixed ? 1 : i.gear; this.gear += Math.max(-dt / F.gearTime, Math.min(dt / F.gearTime, this.gearWant - this.gear));
    this.wheels = 0;
    const w2 = (2 * Math.PI * F.springHz) ** 2, sag = G / w2, damp = 2 * F.dampingRatio * Math.sqrt(w2), M = c.mass;
    this.steer += (Math.max(-1, Math.min(1, i.steer || 0)) * (i.nimble ? EASY.steer / (1 + (o.speed / EASY.steerV) ** 2) : F.steer / (1 + Math.abs(o.speed) / F.steerV)) - this.steer) * Math.min(1, dt * 6);
    if (this.gear > 0.92 && !this.gearGone) for (let k = 0; k < 3; k++) {
      const [x, z, share] = c.wheels[k], m = share * M;
      _v.set(x, F.travel, z).applyQuaternion(_q).add(_p); _u.set(0, 1, 0).applyQuaternion(_q);
      const L = F.travel + sag, hit = world.castRayAndGetNormal(new RAPIER.Ray({ x: _v.x, y: _v.y, z: _v.z }, { x: -_u.x, y: -_u.y, z: -_u.z }), L, true, undefined, RAY);
      if (!hit || hit.normal.y < 0.35) continue;
      _v.addScaledVector(_u, -hit.timeOfImpact); _n.set(hit.normal.x, hit.normal.y, hit.normal.z);
      const pv = body.velocityAtPoint(_v), vn = pv.x * _n.x + pv.y * _n.y + pv.z * _n.z;
      if (vn < -F.gearBreakSink && !this.wasWheels) { this.#loseGear(-vn); break; }
      const N = Math.max(0, Math.min(m * G * 9, m * (w2 * (L - hit.timeOfImpact) - damp * vn)));
      body.applyImpulseAtPoint({ x: _n.x * N * dt, y: _n.y * N * dt, z: _n.z * N * dt }, _v, true);
      // Tyres: roll along the wheel, grip across it, brake when asked. Pushed near the centre height so turns never tip us over.
      const a = k ? 0 : this.steer; _f.set(-Math.sin(a), 0, Math.cos(a)).applyQuaternion(_q); _f.addScaledVector(_n, -_f.dot(_n)).normalize(); _l.crossVectors(_n, _f);
      const vf = pv.x * _f.x + pv.y * _f.y + pv.z * _f.z, vl = pv.x * _l.x + pv.y * _l.y + pv.z * _l.z, cap = F.tyreGrip * N * dt;
      const lat = Math.max(-cap, Math.min(cap, -vl * m * 0.55)), lon = -Math.sign(vf) * Math.min(Math.abs(vf) * m, Math.min(cap, (F.rolling + (i.power < 0.02 && !i.reverse && Math.abs(vf) < F.parkV ? F.parkDrag : 0) + (i.brake || 0) * c.brake) * m * dt)); // no power at walking pace: it stops
      _v.addScaledVector(_u, c.yC * 0.62);
      body.applyImpulseAtPoint({ x: _l.x * lat + _f.x * lon, y: _l.y * lat + _f.y * lon, z: _l.z * lat + _f.z * lon }, _v, true);
      this.wheels++;
    }
    this.wasWheels = this.wheels > 0;
    // --- air ----------------------------------------------------------------------------------------
    v = body.linvel(); s.v.x = v.x; s.v.y = v.y; s.v.z = v.z; o.t = this.t += dt;
    const power = i.power; i.power = this.spool; flightStep(s, i, c, d, this.wheels, o); i.power = power;
    const nv = { x: v.x + o.ax * dt, y: v.y + o.ay * dt, z: v.z + o.az * dt };
    if (this.wheels && i.reverse && !this.dead) { rotF(_q, _f); const vf = nv.x * _f.x + nv.z * _f.z; if (vf > -F.reverseV) { nv.x -= _f.x * F.reverseA * dt; nv.z -= _f.z * F.reverseA * dt; } }
    // Water and the land beyond the map have no collider: handle them here.
    const wy = this.env.waterAt?.(t.x, t.z), gy = this.env.groundAt?.(t.x, t.z);
    if (wy != null && t.y + c.yC * 0.35 < wy) { const hard = Math.hypot(nv.x, nv.y, nv.z); if (!this.wet) { this.wet = true; this.env.onSplash?.(this, hard); } if (hard > 24 && !this.dead) this.wreck('water', hard); d.engine = 0; const k = Math.exp(-dt * 2.4); nv.x *= k; nv.z *= k; nv.y = nv.y * k + dt * (t.y + c.yC < wy - 1.5 ? 9.3 : 9.7); }
    if (gy != null && t.y < gy) { const sink = Math.max(0, -nv.y), fast = Math.hypot(nv.x, nv.z); const blow = sink + fast * 0.2; if (blow > 8 && !this.contact0) { this.env.onHit?.(this, blow, 'fus', { type: 'terrain' }); if (!this.dead) this.wreck('ground', blow); } this.contact0 = true; nv.y = Math.max(0, nv.y); const k = Math.exp(-dt * 1.4); nv.x *= k; nv.z *= k; body.setTranslation({ x: t.x, y: gy, z: t.z }, true); this.contact = true; }
    body.setLinvel(nv, true); this.pred.x = nv.x; this.pred.y = nv.y; this.pred.z = nv.z; this.vel.set(nv.x, nv.y, nv.z);
    this.stun = Math.max(0, this.stun - dt);
    const a = body.angvel(), hold = this.contact || this.stun > 0 ? 0.12 : 1, g = Math.min(1, F.damp * o.grip * hold * dt), slow = 1 - (this.wheels ? 0.4 : 0.25) * dt;
    if (!this.wheels) body.setAngvel({ x: a.x * slow + (o.wx - a.x) * g, y: a.y * slow + (o.wy - a.y) * g, z: a.z * slow + (o.wz - a.z) * g }, true);
    else { // on the wheels the tail only lifts or lowers the nose; everything else is the tyres' job
      _l.set(1, 0, 0).applyQuaternion(_q); const have = a.x * _l.x + a.y * _l.y + a.z * _l.z, want = o.wx * _l.x + o.wy * _l.y + o.wz * _l.z, add = (want - have) * g; body.setAngvel({ x: a.x * slow + _l.x * add, y: a.y * slow + _l.y * add, z: a.z * slow + _l.z * add }, true);
    }
    // --- fire ---------------------------------------------------------------------------------------
    if (this.hp < c.hp * 0.25 && !this.dead) { this.fire += dt; if (this.fire > F.fireT * 2) this.wreck('fire', 10); }
    const h = world.castRay(new RAPIER.Ray({ x: t.x, y: t.y + 1, z: t.z }, { x: 0, y: -1, z: 0 }), 1500, true, undefined, RAY);
    this.agl = h ? Math.max(0, h.timeOfImpact - 1) : Math.max(0, t.y - Math.max(gy ?? -4, wy ?? -9));
  }

  /** Something was hit: find out which part, and take it off if the blow was hard enough. */
  #touch(dv, v, dt) {
    const w = this.physics.world, c = this.cfg; let part = null, tag = null, n = null;
    for (const name of ['wingL', 'wingR', 'tail', 'fus']) for (const col of this.cols[name]) if (!part && col.isEnabled()) w.contactPairsWith(col, (other) => {
      if (part || (other.collisionGroups() >>> 16) & GROUP.PLAYER) return;
      w.contactPair(col, other, (m, flip) => { if (part || !m.numContacts()) return; const q = m.normal(), s = flip ? 1 : -1; part = name; n = { x: q.x * s, y: q.y * s, z: q.z * s }; tag = this.physics.tagOf(other.handle); this.hitCol = other; const lp = m.solverContactPoint?.(0); this.hitAt = lp ? _w.set(lp.x, lp.y, lp.z).clone() : null; });
    });
    if (!part) return;
    this.contact = true; this.lastDv = dv; this.lastTag = tag;
    const slide = Math.hypot(v.x, v.z); if (this.input.nimble && this.wasWheels && dv < EASY.bump) { this.stun = 0.15; return; } // taxiing bumps are free
    if (slide > 5) { this.hp -= slide * F.scrape * dt * 2; this.scrapeT -= dt; if (this.scrapeT <= 0 && this.hitAt) { this.scrapeT = 0.07; this.env.onScrape?.(this, this.hitAt, tag); } }
    if (dv > F.hitMin) {
      this.stun = Math.min(1.6, dv * 0.12);
      if (!this.dead) this.hp -= dv * F.hpPerDv * (part === 'fus' ? 1 : 0.55);
      this.env.onHit?.(this, dv, part, tag);
      if (part.startsWith('wing') && dv > F.wingBreak) this.breakOff(part);
      if (part === 'tail' && dv > F.tailBreak) this.breakOff('tail');
      if (dv > F.wreckDv) { for (const q of PARTS.slice(1)) if (Math.random() < 0.75) this.breakOff(q); this.wreck('impact', dv); }
    }
    if (this.hp <= 0 && !this.dead) this.wreck('damage', dv);
  }
  #loseGear(sink) { this.gearGone = true; this.m.gear.visible = false; this.hp -= sink * 3; this.env.onHit?.(this, sink, 'gear', { type: 'ground' }); }

  /** Damage from outside (bullets, blasts). */
  damage(n) { if (this.dead) return; this.hp -= n; if (this.hp <= 0) this.wreck('shot', 12); }

  breakOff(part) {
    if (this.d[part]) return;
    this.d[part] = true; for (const col of this.cols[part]) col.setEnabled(false);
    const src = this.srcGeo || (this.srcGeo = this.m.body.geometry), keep = PARTS.filter((n) => !this.d[n]), old = this.m.body;
    const mesh = new THREE.Mesh(pieces(src, this.cfg, keep), this.dead ? MAT.wreck : MAT.torn); mesh.castShadow = mesh.receiveShadow = true; mesh.name = 'aircraft-broken';
    this.m.group.add(mesh); old.visible = false; if (this.torn) { this.m.group.remove(this.torn); this.torn.geometry.dispose(); } this.torn = mesh;
    const c = this.cfg, W = c.wing, half = (W.span - W.x) / 2, s = part === 'wingL' ? 1 : -1;
    this.env.debris?.(this, pieces(src, c, [part]), part === 'tail' ? { x: 0, y: c.tail.y - 0.6, z: c.tailBoom[2], hx: c.tailBoom[3], hy: c.tail.y - c.tailBoom[1], hz: c.tailBoom[5] } : { x: s * (W.x + half), y: W.y + 0.1, z: W.z, hx: half, hy: W.hy, hz: W.hz });
    if (part === 'tail') this.m.strobe.visible = false;
    if (part === 'wingL') this.m.navL.scale.setScalar(0); if (part === 'wingR') this.m.navR.scale.setScalar(0);
  }
  wreck(why, dv) {
    if (this.dead) return;
    this.dead = true; this.hp = 0; this.why = why; this.d.engine = 0; this.fire = 0; this.wreckT = 0;
    if (this.torn) this.torn.material = MAT.wreck; else this.m.body.material = MAT.wreck;
    this.env.onWreck?.(this, why, dv);
  }

  /** Per frame: rendered pose between the last two physics steps, moving parts, lights. */
  sync(alpha, dt) {
    const t = this.body.translation(), r = this.body.rotation(), m = this.m;
    this.p1.set(t.x, t.y, t.z); this.q1.set(r.x, r.y, r.z, r.w);
    this.pos.lerpVectors(this.p0, this.p1, alpha); this.quat.copy(this.q0).slerp(this.q1, alpha);
    m.group.position.copy(this.pos); m.group.quaternion.copy(this.quat);
    m.gear.scale.y = Math.max(0.02, this.gear); m.gear.visible = !this.gearGone && this.gear > 0.03;
    this.rpm += ((this.dead ? 0 : 0.25 + this.spool * 0.75) - this.rpm) * Math.min(1, dt * 0.9);
    for (const p of m.props) p.rotation.z += dt * this.rpm * 62;
    const T = this.t, on = !this.dead; m.strobe.visible = on && !this.d.tail && T % 1.2 < 0.08; m.beacon.visible = on && T % 1 < 0.5; m.navL.visible = m.navR.visible = on;
    for (const g of m.glows) { g.material.opacity = on ? 0.12 + this.spool * 0.7 + (this.input.boost && this.cfg.boost ? 0.3 : 0) : 0; if (g.userData.flame) { g.userData.flame.visible = on && this.input.boost && this.spool > 0.6; g.userData.flame.scale.set(1, 1, 0.8 + Math.random() * 0.4); } }
  }
  /** Put it back to new (the model is reused by the airport). */
  restore() {
    const m = this.m; if (this.torn) { m.group.remove(this.torn); this.torn.geometry.dispose(); this.torn = null; }
    m.body.visible = true; m.body.material = MAT.solid; setLod(m.body.geometry, 0); m.gear.visible = true; m.gear.scale.y = 1; m.navL.scale.setScalar(1); m.navR.scale.setScalar(1);
  }
  dispose() { this.restore(); this.physics.world.removeRigidBody(this.body); }
}
