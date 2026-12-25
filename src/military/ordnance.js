// Everything that flies through the air to hit something: tracer rounds, tank shells, homing missiles and the flares that
// fool them. Pooled: nothing is allocated per shot. Rounds are real projectiles, so leading and dodging both work.
import * as THREE from 'three';
import { groups, GROUP } from '../physics/physicsWorld.js';
import { ModelSet } from '../world/scatter.js';
import { damageCar } from '../combat/carDamage.js';
import { ARMY as C } from './militaryConfig.js';

const STATIC_ONLY = groups(GROUP.PLAYER, GROUP.STATIC), Z = new THREE.Vector3(0, 0, 1), BUILDING = new Set(['building', 'landmark', 'bridge', 'farm', 'farm shop', 'power station', 'wind farm', 'garrison', 'jetty']);
const _o = new THREE.Vector3(), _u = new THREE.Vector3(), _r = new THREE.Vector3();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0);

/** quarry(): what the army is after right now, { pos, vel, r, hit(n, by), kind } or null. */
export function createOrdnance({ scene, physics, world, puffs, booms, sound, controls, peds, police, vehicles, traffic, particles, quarry, onFlesh, onCivil, onScar }) {
  const { RAPIER } = physics, W = physics.world, st = { rounds: 0, hits: 0, missiles: 0, struck: 0, fooled: 0 };
  const ground = (x, z) => world.farLand.groundAt(x, z) ?? world.terrain.getHeight(x, z);

  // --- Rounds -------------------------------------------------------------------------------------------
  const N = C.rounds, R = Array.from({ length: N }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), sp: 0, dmg: 0, mine: false, shell: null, skip: null, len: 1 }));
  const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.11, 0.11, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), N);
  mesh.frustumCulled = false; mesh.name = 'tracers'; mesh.count = 0; mesh.renderOrder = 12; mesh.setColorAt(0, new THREE.Color('#ffffff')); scene.add(mesh); let ni = 0;
  const HOT = new THREE.Color(3.2, 1.5, 0.45), COOL = new THREE.Color(1.1, 2.6, 1.0), BIG = new THREE.Color(4, 2.4, 1);
  /** dir = unit direction, v0 = the shooter's own velocity (added). shell = { r, dmg } for a tank shell. */
  function round(p, dir, v, dmg, life, { mine = false, v0 = null, shell = null, skip = null } = {}) {
    const q = R[ni]; ni = (ni + 1) % N; q.p.copy(p); q.v.copy(dir).multiplyScalar(v); if (v0) q.v.add(v0); q.sp = q.v.length(); q.life = life; q.dmg = dmg; q.mine = mine; q.shell = shell; q.skip = skip; q.len = 0; st.rounds++;
  }
  /** Distance from point c to the segment a -> a + d (length l, unit u). */
  const segDist = (a, u, l, c) => { _c.subVectors(c, a); const t = Math.max(0, Math.min(l, _c.dot(u))); return Math.hypot(_c.x - u.x * t, _c.y - u.y * t, _c.z - u.z * t); };
  /** Is this part of a building? Walls, windows and roofs are many small pieces, so what it belongs to counts; other things count when they are big. */
  const building = (h) => { if (!h?.collider) return false; const t = physics.tagOf(h.collider.handle).type; if (BUILDING.has(t)) return true; if (t !== 'prop' && t !== 'ramp') return false; const e = h.collider.shape.halfExtents, y = e ? e.y : h.collider.shape.halfHeight, w = e ? Math.max(e.x, e.z) : h.collider.shape.radius; return y > 1.3 && w > 1.8; };
  /** The same, and nobody's but the town's: hitting it is an offence. */
  const built = (h, p) => { const s = C.site; return !(p.x > s.x0 && p.x < s.x1 && p.z > s.z0 && p.z < s.z1) && building(h); };
  /** How far the wall goes on around a point: the burn must not hang in the air beside a small house. */
  function room(p, n) {
    _c.set(-n.x, -n.y, -n.z); _u.set(0, 1, 0); if (Math.abs(n.y) > 0.7) _u.set(1, 0, 0); _r.crossVectors(_u, _c).normalize(); _u.crossVectors(_c, _r).normalize(); let r = C.wounds.size[1] / 2;
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let d = 1; d < r; d += 0.8) { _o.copy(p).addScaledVector(n, 1.6).addScaledVector(_r, x * d).addScaledVector(_u, y * d); if (!W.castRay(new RAPIER.Ray(_o, _c), 3.4, true, undefined, STATIC_ONLY)) { r = d; break; } }
    return Math.max(C.wounds.least, r * 2);
  }
  /** Something went off against a wall: leave a burn if it is a building. p = where, n = out of the wall. */
  function scar(p, n, hit = null) { if (!hit) { _o.copy(p).addScaledVector(n, 1); hit = W.castRay(new RAPIER.Ray(_o, _c.set(-n.x, -n.y, -n.z)), 2.5, true, undefined, STATIC_ONLY); } if (building(hit)) onScar?.(p, n, room(p, n)); }
  function strike(q, p, solid, hit = null) {
    q.life = 0; if (q.mine && solid && built(hit, p)) onCivil?.(q.shell ? 'building' : 'round', p);
    if (q.shell && solid && hit) scar(p, hit.normal, hit);
    if (q.shell) { booms.blast(p, q.shell.r, q.shell.dmg, q.mine ? 'player' : 'army', q.skip); return; }
    if (solid) { if (Math.random() < 0.35) puffs.dust(p, 0.7); else if (Math.random() < 0.5) particles.sparks(p, 3); }
    if (!q.mine) return;
    for (const list of [vehicles.cars, traffic.cars, police.cars]) for (const c of list) { const o = c.position || c.pos; if (!c.impounded && c !== controls.car && Math.abs(o.x - p.x) < 2.6 && Math.abs(o.z - p.z) < 2.6 && Math.abs(o.y - p.y) < 3) { onCivil?.('round', p); damageCar(c, q.dmg); particles.sparks(p, 5); return; } }
    for (const o of peds.peds) if (!o.gone && o.state !== 'dead' && o.ch.root.visible && Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < 1.3 && Math.abs(o.pos.y - p.y) < 2.2) { onCivil?.('person', p); peds.shoot(o, q.dmg * 4, p); return; }
    for (const o of police.foot.officers) if (o.state !== 'dead' && Math.hypot(o.pos.x - p.x, o.pos.z - p.z) < 1.3) { police.foot.damage(o, q.dmg * 4); return; }
  }
  function stepRounds(dt) {
    const prey = quarry(); let n = 0;
    for (const q of R) {
      if (q.life <= 0) continue; q.life -= dt; if (q.life <= 0) continue;
      const l = q.sp * dt; _a.copy(q.v).divideScalar(q.sp); let done = false;
      if (q.mine) { for (const t of booms.targets) { if (t === q.skip || t.dead?.()) continue; const o = t.pos(); if (segDist(q.p, _a, l, o) < (t.r || 1.2) + 0.5) { t.hit(q.shell ? 0 : q.dmg, q.p, 'player'); st.hits++; if (!q.shell) particles.sparks(o, 5); strike(q, o, false); done = true; break; } } }
      else if (prey && segDist(q.p, _a, l, prey.pos) < prey.r) { st.hits++; if (!q.shell) { prey.hit(q.dmg, 'army'); if (prey.kind !== 'foot') particles.sparks(prey.pos, 4); else onFlesh?.(); } strike(q, prey.pos, false); done = true; }
      if (done) continue;
      if (q.p.y < C.tallest || q.p.y - ground(q.p.x, q.p.z) < 75) { const hit = W.castRayAndGetNormal(new RAPIER.Ray(q.p, _a), l, true, undefined, STATIC_ONLY); if (hit) { strike(q, _b.copy(q.p).addScaledVector(_a, hit.timeOfImpact), true, hit); continue; } }
      if (q.shell) { q.v.y -= 9.8 * dt; q.sp = q.v.length(); }
      q.p.addScaledVector(_a, l); q.len = Math.min(q.shell ? 3 : C.tracerLen, q.len + l * 0.6);
      _q.setFromUnitVectors(Z, _a); const w = q.shell ? 2.6 : 1; mesh.setMatrixAt(n, _m.compose(_b.copy(q.p).addScaledVector(_a, -q.len / 2), _q, _s.set(w, w, q.len))); mesh.setColorAt(n++, q.shell ? BIG : q.mine ? HOT : COOL);
    }
    mesh.count = n; mesh.visible = n > 0; if (n) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; }
  }

  // --- Flares -------------------------------------------------------------------------------------------
  const F = Array.from({ length: 24 }, () => ({ t: 0, pos: new THREE.Vector3(), vel: new THREE.Vector3() })); let fi = 0;
  /** Drops a flare; every missile chasing `who` may go for it instead. */
  function flare(p, v, who) {
    const f = F[fi]; fi = (fi + 1) % F.length; f.t = 3.4; f.pos.copy(p); f.vel.copy(v);
    for (const m of M) if (m.life > 0 && m.target?.who === who && !m.fooled && m.p.distanceTo(p) < 900 && !m.tested?.has(f) && Math.random() < m.cfg.flareChance / 2.2) { m.fooled = true; m.target = { pos: f.pos, vel: f.vel, r: 0.5, who: null, hit() {} }; st.fooled++; }
  }
  function stepFlares(dt) { for (const f of F) if (f.t > 0) { f.t -= dt; f.vel.multiplyScalar(Math.exp(-dt * 0.9)); f.vel.y -= 5 * dt; f.pos.addScaledVector(f.vel, dt); if (Math.random() < 0.8) { puffs.flame(f.pos, 0.55); puffs.trail(f.pos, 0.6, 1.5); } } }

  // --- Missiles -----------------------------------------------------------------------------------------
  const small = new ModelSet('missile', {}, { kind: 'missile' }), big = new ModelSet('missile.big', {}, { kind: 'missile' });
  const M = Array.from({ length: C.missiles }, (_, i) => { small.setMatrixAt(i, HIDE); big.setMatrixAt(i, HIDE); return { i, life: 0, p: new THREE.Vector3(), d: new THREE.Vector3(0, 0, 1), v: 0, t: 0, near: 1e9, target: null, cfg: null, mine: false, skip: null, fooled: false, smoke: 0, set: small }; });
  /** target = { pos, vel, r, who, hit } (kept by reference, so it is followed). */
  function missile(p, dir, v, target, cfg, { mine = false, skip = null, sam = false } = {}) {
    const m = M.find((x) => x.life <= 0); if (!m) return null;
    m.p.copy(p); m.d.copy(dir).normalize(); m.v = v; m.t = 0; m.life = cfg.life; m.near = 1e9; m.target = target; m.cfg = cfg; m.mine = mine; m.skip = skip; m.fooled = false; m.smoke = 0; m.set = sam ? big : small; st.missiles++;
    sound.launch(p, controls.focus()); return m;
  }
  function burst(m) { m.life = 0; m.set.setMatrixAt(m.i, HIDE); m.set.instanceMatrix.needsUpdate = true; const hit = m.target && m.p.distanceTo(m.target.pos) < m.cfg.r + (m.target.r || 0); if (hit && !m.fooled) st.struck++; if (m.mine && onCivil) { const near = (o) => o.distanceTo?.(m.p) < m.cfg.r || Math.hypot(o.x - m.p.x, o.y - m.p.y, o.z - m.p.z) < m.cfg.r; for (const list of [vehicles.cars, traffic.cars]) for (const c of list) if (!c.impounded && !c.cfg?.army && near(c.position || c.pos)) onCivil('car', m.p); for (const o of peds.peds) if (!o.gone && o.state !== 'dead' && near(o.pos)) onCivil('person', m.p); } booms.blast(m.p, m.cfg.r, m.cfg.dmg, m.mine ? 'player' : 'army', m.skip); }
  function stepMissiles(dt) {
    for (const m of M) {
      if (m.life <= 0) continue;
      m.life -= dt; m.t += dt; m.v += (m.cfg.v - m.v) * Math.min(1, dt * m.cfg.accel / m.cfg.v * 2.2);
      const T = m.target;
      if (T && m.t > 0.15) { // fly to where the target will be, but only turn so fast
        const d = m.p.distanceTo(T.pos), eta = Math.min(2.5, d / m.v); _a.copy(T.pos); if (T.vel) _a.addScaledVector(T.vel, eta * 0.85); _a.sub(m.p).normalize();
        const ang = m.d.angleTo(_a), turn = m.cfg.turn * dt; if (ang > 1e-4) { if (ang <= turn) m.d.copy(_a); else { _b.crossVectors(m.d, _a).normalize(); m.d.applyAxisAngle(_b, turn).normalize(); } }
        if (ang > 1.9 && d > 40) m.target = null; // it has flown past: lost
        if (m.t > m.cfg.armT && (d < m.cfg.fuse + (T.r || 0) * 0.5 || (d > m.near + 1.5 && m.near < m.cfg.r * 1.4))) { burst(m); continue; } m.near = Math.min(m.near, d);
      }
      const l = m.v * dt, hit = m.p.y < C.tallest || m.p.y - ground(m.p.x, m.p.z) < 90 ? W.castRayAndGetNormal(new RAPIER.Ray(m.p, m.d), l, true, undefined, STATIC_ONLY) : null;
      if (hit && m.t > 0.12) { m.p.addScaledVector(m.d, Math.max(0, hit.timeOfImpact - 0.4)); if (m.mine && built(hit, m.p)) onCivil?.('building', m.p); scar(m.p, hit.normal, hit); burst(m); continue; }
      m.p.addScaledVector(m.d, l); if (m.life <= 0 || m.p.y < ground(m.p.x, m.p.z) + 0.3) { burst(m); continue; }
      m.set.setMatrixAt(m.i, _m.compose(m.p, _q.setFromUnitVectors(Z, m.d), _s.setScalar(1.25))); m.set.instanceMatrix.needsUpdate = true;
      m.smoke -= dt; if (m.smoke <= 0) { m.smoke = 0.035; _b.copy(m.p).addScaledVector(m.d, -1.8); puffs.trail(_b, 1.0, 2.0); if (m.t < 3.2) puffs.flame(_b, 0.5); }
    }
  }
  return {
    st, round, flare, missile, scar, missiles: M, rounds: R, flares: F,
    /** Missiles chasing `who`. */
    chasing: (who, out = []) => { out.length = 0; for (const m of M) if (m.life > 0 && m.target?.who === who) out.push(m); return out; },
    clear() { for (const q of R) q.life = 0; for (const m of M) if (m.life > 0) { m.life = 0; m.set.setMatrixAt(m.i, HIDE); m.set.instanceMatrix.needsUpdate = true; } },
    update(dt) { stepRounds(dt); stepMissiles(dt); stepFlares(dt); },
  };
}
