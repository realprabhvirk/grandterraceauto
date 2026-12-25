// The army's side of the story. A stolen aeroplane brings gun carriers, a helicopter and an interceptor; a stolen fighter (or an
// attack on the garrison) brings everything: missiles, tanks, jets, helicopters and every soldier on the base.
// It stops when the wanted level is gone. Numbers and on/off flags are in militaryConfig.js.
import * as THREE from 'three';
import { groups, GROUP } from '../physics/physicsWorld.js';
import { sampleLane } from '../traffic/laneGraph.js';
import { buildAircraft } from '../airport/aircraftModels.js';
import { damageCar } from '../combat/carDamage.js';
import { steer } from '../flight/steer.js';
import { createOrdnance } from './ordnance.js';
import { createUnits } from './units.js';
import { createHelis } from './helis.js';
import { createTroops } from './troops.js';
import { createJetWeapons } from './jetWeapons.js';
import { createWounds } from './wounds.js';
import { ARMY as C } from './militaryConfig.js';

const STATIC_ONLY = groups(GROUP.PLAYER, GROUP.STATIC), G_PARK = groups(GROUP.STATIC, 0xffff), Y = new THREE.Vector3(0, 1, 0);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3(), _q = new THREE.Quaternion();
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export function createArmy(ctx) {
  const { scene, physics, world, camera, puffs, particles, vehicles, traffic, police, peds, controls, combat, wanted, audio, weapons, copGuns, flight, hud } = ctx;
  const { RAPIER } = physics, W = physics.world, site = world.garrison, booms = flight.booms, sound = flight.sound, fx = weapons.fx, graph = traffic.graph, ear = () => controls.focus();
  const st = { level: 0, t: 0, aware: 0, wave: 0, jetT: 0, shots: 0, raised: 0, nextMsl: 0, hunt: false, stage: 0, heat: 0, armyT: 0, last: new THREE.Vector3() }, lost = [];
  const ground = (x, z) => world.farLand.groundAt(x, z) ?? world.terrain.getHeight(x, z);
  const los = (from, to) => { _d.subVectors(to, from); const d = _d.length(); if (d < 2) return true; const h = W.castRay(new RAPIER.Ray(from, _d.divideScalar(d)), d, true, undefined, STATIC_ONLY); return !h || h.timeOfImpact > d - 2.5; };

  // --- What everybody shoots at -----------------------------------------------------------------------
  const prey = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), r: 1, kind: 'foot', who: null, hit: null }, busy = () => combat.ko || world.cutscene?.active || police.st.busted;
  const hitAir = (n) => flight.pilot.b?.damage(n), hitCar = (n) => { if (controls.car) damageCar(controls.car, n * C.carDmg); }, hitFoot = (n) => combat.damagePlayer(n * C.personDmg, 'bullet');
  let live = null;
  function look() {
    live = null; if (!C.hostile || !st.level || busy()) return; const b = controls.plane;
    if (b) { if (b.dead) return; prey.kind = 'air'; prey.who = b; prey.pos.copy(b.pos); prey.pos.y += b.cfg.yC * 0.9; prey.vel.copy(b.vel); prey.r = 0.9 + b.cfg.r * 1.1; prey.hit = hitAir; if (st.level < 2 && !b.hot) return; live = prey; return; }
    if (st.level < 2) return;
    if (controls.mode === 'drive' && controls.car) { const c = controls.car, f = c.body.forward(), v = c.body.state.speed; prey.kind = 'car'; prey.who = c; prey.pos.set(c.position.x, c.position.y + 0.8, c.position.z); prey.vel.set(f.x * v, 0, f.z * v); prey.r = 1.4; prey.hit = hitCar; live = prey; }
    else if (controls.mode === 'walk') { const p = controls.player.position, s = controls.player.state; prey.kind = 'foot'; prey.who = controls.player; prey.pos.set(p.x, p.y + 1.1, p.z); prey.vel.set(s.vel?.x || 0, 0, s.vel?.z || 0); prey.r = 0.5; prey.hit = hitFoot; live = prey; }
  }
  /** The same, but only while somebody knows where that is. */
  const seen = () => (st.aware > 0 ? live : null);

  const ordnance = createOrdnance({ scene, physics, world, puffs, booms, sound, controls, peds, police, vehicles, traffic, particles, quarry: () => live, onCivil: (kind) => offence(C.offence[kind] || 0), onScar: (p, n, room) => wounds.add(p, n, room) }); world.scar = ordnance.scar;
  const wounds = createWounds({ scene, puffs, ear }); wounds.ground = ground;
  const units = createUnits({ physics, world, booms, puffs, onHurt: () => raise(2) });
  const arms = createJetWeapons({ flight, ordnance, booms, controls, sound, world });

  // --- Shooting: bursts of rounds with the right lead ----------------------------------------------------
  function lead(from, q, v, drop, out) { let t = from.distanceTo(q.pos) / v; for (let k = 0; k < 3; k++) { out.copy(q.pos).addScaledVector(q.vel, t); if (drop) out.y += 4.9 * t * t; t = out.distanceTo(from) / v; } return out.sub(from).normalize(); }
  const spread = (d, k) => { d.x += (Math.random() - 0.5) * 2 * k; d.y += (Math.random() - 0.5) * 2 * k; d.z += (Math.random() - 0.5) * 2 * k; return d.normalize(); };
  /** dir given: shoot along it (a turret); otherwise straight at the lead point. */
  function shoot(s, G, from, q, dt, ok, dir = null, v0 = null) {
    s.t -= dt; if (!ok) { s.left = 0; s.t = Math.max(s.t, 0.3); return 0; } let n = 0;
    while (s.t <= 0 && n < 4) {
      if (s.left <= 0) s.left = G.burst; s.left--; s.k++; s.t += s.left > 0 ? 1 / G.rps : G.pause * (0.7 + Math.random() * 0.6); if (dir) _a.copy(dir); else lead(from, q, G.v, 0, _a);
      spread(_a, G.spread); ordnance.round(from, _a, G.v, G.dmg, G.range / G.v * 1.25, { v0 }); st.shots++; n++; fx.muzzle(from, _a, { light: false, scale: 1.4 }); if (s.k % 2 || G.rps < 10) sound.cannon(from, ear(), 0.9);
    }
    return n;
  }

  // --- Vehicles ---------------------------------------------------------------------------------------------
  for (const v of site.vehicles) units.spawn(v.kind, { ...v, home: true });
  const field = () => units.list.filter((u) => !u.home);
  /** A place on a road, out of sight, near where the target will be. */
  function pickSpot(q) {
    const k = clamp(q.vel.length() * 4, 0, 520) / (q.vel.length() || 1), cx = q.pos.x + q.vel.x * k, cz = q.pos.z + q.vel.z * k, o = {}; camera.getWorldDirection(_c);
    for (let n = 0; n < 70; n++) {
      const lane = graph.lanes[Math.random() * graph.lanes.length | 0]; if (lane.len < 14 || lane.slow || lane.road?.highway) continue; const s = 4 + Math.random() * (lane.len - 8); sampleLane(lane, s, o); const d = Math.hypot(o.x - q.pos.x, o.z - q.pos.z);
      if (Math.hypot(o.x - cx, o.z - cz) > C.spawnMax || d < C.spawnMin) continue; if (d < 340 && ((o.x - camera.position.x) * _c.x + (o.z - camera.position.z) * _c.z) / d > 0.35) continue;
      if (units.list.some((u) => Math.hypot(u.pos.x - o.x, u.pos.z - o.z) < 16)) continue; return { lane, s, x: o.x, z: o.z, yaw: Math.atan2(o.tx, o.tz) };
    }
    return null;
  }
  const _l = {};
  function drive(u, dt, q) {
    if (!u.lane) return; const d = q ? Math.hypot(q.pos.x - u.pos.x, q.pos.z - u.pos.z) : 1e9, reach = u.K.gun?.range || u.K.sam?.range || 300, halt = q && u.los && d < reach * (u.kind === 'sam' ? 0.8 : 0.45);
    let want = halt ? 0 : C.driveV * (u.kind === 'tank' ? 0.65 : 1); const s = Math.sin(u.yaw), c = Math.cos(u.yaw);
    const blocked = (x, z, r) => { const dx = x - u.pos.x, dz = z - u.pos.z, a = dx * s + dz * c; return a > 0 && a < r && Math.abs(dx * c - dz * s) < 2.4; };
    for (const o of units.list) if (o !== u && blocked(o.pos.x, o.pos.z, 13)) want = 0; for (const o of traffic.cars) if (blocked(o.pos.x, o.pos.z, 12)) want = Math.min(want, 0); { const p = ear(); if (controls.mode !== 'pilot' && blocked(p.x, p.z, 9)) want = 0; }
    u.v += clamp(want - u.v, -9 * dt, 3.5 * dt); if (u.v < 0.05) { u.v = 0; return; }
    u.s += u.v * dt; if (u.s >= u.lane.len) { const e = u.lane.exits[Math.random() * u.lane.exits.length | 0]; if (!e) { u.v = 0; u.s = u.lane.len; u.lane = null; return; } u.lane = graph.lanes[e.lane]; u.s = e.s || 0; }
    sampleLane(u.lane, u.s, _l); let dy = Math.atan2(_l.tx, _l.tz) - u.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); units.move(u, _l.x, _l.z, u.yaw + dy * Math.min(1, dt * 4), u.v * dt);
  }
  function fight(u, dt, q) {
    const K = u.K; if (!K || u.dead) return; u.samT -= dt; u.shellT -= dt; const reach = Math.max(K.gun?.range || 0, K.sam?.range || 0), d = q ? u.pos.distanceTo(q.pos) : 1e9;
    const ok = q && d < reach && st.t > plan().delay && !(u.home && st.level < 2 && K.sam) && !(u.home && st.hunt && !plan().ground.length) && !(K.sam && q.kind !== 'air'); if (!ok) { u.los = false; u.gunS.left = 0; return; } if (!u.mG) return;
    units.muzzle(u, u.gunS.k, _b); if ((u.losT -= dt) <= 0) { u.losT = 0.4; u.los = los(_b, q.pos); }
    const shell = K.shell && q.kind !== 'air' && d < K.shell.range; lead(_b, q, shell ? K.shell.v : K.gun?.v || C.samMissile.v * 1.4, shell ? 1 : 0, _c); const off = units.aim(u, _c, dt); if (!u.los) return;
    if (K.gun) { units.barrel(u, _d.set(0, 0, 0)); shoot(u.gunS, K.gun, _b, q, dt, d < K.gun.range && off < 0.07, _c.copy(_d)); }
    if (shell && u.shellT <= 0 && off < 0.04) { u.shellT = K.shell.reload * (0.8 + Math.random() * 0.5); units.muzzle(u, 0, _b); units.barrel(u, _d); ordnance.round(_b, spread(_d, K.shell.spread), K.shell.v, 0, 4, { shell: K.shell, skip: u.target }); puffs.blast(_b, 1.3, false); sound.boom(_b, ear(), 5); }
    if (K.sam && u.samT <= 0 && st.t > st.nextMsl && off < 0.4 && q.who && (controls.plane?.agl ?? 0) > 18 && ordnance.chasing(q.who, lost).length < 2) { st.nextMsl = st.t + C.missileGap; u.samT = K.sam.reload * (0.8 + Math.random() * 0.5); units.muzzle(u, u.gunS.k++, _b); ordnance.missile(_b, units.barrel(u, _d), 45, q, C.samMissile, { sam: true, skip: u.target }); for (let k = 0; k < 5; k++) puffs.smoke(_b, false, 1.4); }
  }

  // --- Interceptors: real flying aircraft with the same physics as yours --------------------------------------
  const pool = [], jets = [];
  function jetModel(livery) { return pool.pop() || buildAircraft('fighter', livery); }
  /** Highest ground along the way: from x, z in the direction dx, dz times len. */
  const ridge = (x, z, dx, dz, len) => { let g = -1e9; for (let k = 1; k <= 5; k++) g = Math.max(g, ground(x + dx * len * k / 5, z + dz * len * k / 5)); return g; };
  function launchJet() {
    const q = live || { pos: st.last, vel: _c.set(0, 0, 0) }, a = Math.atan2(-q.vel.x, -q.vel.z) + (Math.random() - 0.5) * 2.2, r = 1250 + Math.random() * 350, x = q.pos.x + Math.sin(a) * r, z = q.pos.z + Math.cos(a) * r, y = Math.max(ridge(x, z, (q.pos.x - x) / r, (q.pos.z - z) / r, 1000) + 170, q.pos.y + 60), m = jetModel(C.jetB);
    if (!m.group.parent) scene.add(m.group); const b = flight.adopt({ type: 'fighter', m, x, y, z, yaw: Math.atan2(q.pos.x - x, q.pos.z - z), v: 140, power: 0.8, gear: 0 }, (mm) => { scene.remove(mm.group); mm.stores?.forEach((s) => (s.visible = true)); pool.push(mm); });
    const j = { b, gunS: { t: 1, left: 0, k: 0 }, mslT: C.jetAi.missile.first, away: 0, look: 0, wall: 0, los: false, i: { pitch: 0, roll: 0, yaw: 0, power: 0.8, boost: false, airbrake: false, brake: 0, gear: 0, steer: 0, reverse: false }, left: 4 };
    Object.assign(b.target, { enemy: true, vel: b.vel, kind: 'jet', dead: () => b.dead, hit: (n, from, by) => { if (by !== 'army') b.damage(n); } }); b.ai = (h) => think(j, h); b.army = true; jets.push(j); return j;
  }
  // Will b and o pass too close within the next seconds? Then lean the wanted direction away from where they would meet.
  const _r = new THREE.Vector3(), _w = new THREE.Vector3();
  function keepClear(b, o, out) {
    const K = C.jetAi.clear; _r.subVectors(o.pos, b.pos); if (_r.lengthSq() > K.look * K.look) return; _w.subVectors(b.vel, o.vel); const t = clamp(_r.dot(_w) / Math.max(1, _w.lengthSq()), 0, K.sec); _r.addScaledVector(_w, -t); const miss = _r.length(); if (miss > K.miss) return;
    if (miss < 4) _r.set(0, b.pos.y >= o.pos.y ? -1 : 1, 0); else _r.divideScalar(miss); out.addScaledVector(_r, -K.push * (1.15 - miss / K.miss)); if (out.lengthSq() < 0.01) out.set(0, 1, 0); out.normalize();
  }
  function think(j, h) {
    const b = j.b, i = j.i, A = C.jetAi, q = seen(), leave = st.level === 0, agl = b.pos.y - ground(b.pos.x, b.pos.z); j.away -= h; let want = 150; b.forward(_b);
    if (leave) { _a.set(b.pos.x - st.last.x, 0, b.pos.z - st.last.z).normalize(); _a.y = b.pos.y < 420 ? 0.25 : 0; want = 200; }
    else if (!q) { const dx = b.pos.x - st.last.x, dz = b.pos.z - st.last.z, d = Math.hypot(dx, dz) || 1, out = clamp((d - 500) / 400, -1, 1); _a.set(-dz / d - dx / d * out, clamp((st.last.y + 200 - b.pos.y) * 0.006, -0.3, 0.3), dx / d - dz / d * out); } // circle the last place
    else {
      const d = b.pos.distanceTo(q.pos); lead(b.pos, q, A.gun.v + b.speed * 0.5, 0, _a); const low = q.kind !== 'air', closing = -_d.subVectors(b.vel, q.vel).dot(_c.subVectors(b.pos, q.pos).divideScalar(d || 1));
      if (j.away <= 0 && (d < (low ? 330 : Math.max(130, closing * 1.3)) // break off before the two meet
        || (low && agl < 80))) { j.away = low ? 5 : 3.2; j.side = Math.random() < 0.5 ? 1 : -1; } want = low ? 125 : clamp(q.vel.length() + (d - 260) * 0.25, 82, 232);
      if (j.away > 0) { _a.set(_b.x + _b.z * 0.9 * j.side, 0.32, _b.z - _b.x * 0.9 * j.side); want = 170; }
      else {
        const off = _b.angleTo(_a), reach = b.pos.distanceTo(q.pos); j.mslT -= h;
        if ((j.look -= h) <= 0) { j.look = 0.4; j.los = los(b.pos, q.pos); }
        if (st.t > plan().delay && j.los) {
          b.point(...b.cfg.guns[0], _c); if (reach < A.gun.range && off < 0.05) { _d.copy(_a); shoot(j.gunS, A.gun, _c.clone(), q, h, true, _d.clone()); } else j.gunS.t = Math.max(0.1, j.gunS.t - h);
          if (plan().jetMissiles && j.mslT <= 0 && st.t > st.nextMsl && j.left > 0 && q.kind === 'air' && reach < A.missile.range && reach > A.missile.min && _b.angleTo(_d.subVectors(q.pos, b.pos).normalize()) < A.missile.cone && ordnance.chasing(q.who, lost).length < 2) { st.nextMsl = st.t + C.missileGap; j.mslT = A.missile.reload * (0.8 + Math.random() * 0.5); const k = 4 - j.left--; b.point(...b.cfg.rails[k], _c); if (b.m.stores) b.m.stores[k].visible = false; ordnance.missile(_c, _b, b.speed + 20, q, C.missile, { skip: b.target }); }
        }
        lead(b.pos, q, A.gun.v + b.speed * 0.5, 0, _a);
      }
    }
    // Never into the aircraft they chase, nor into each other.
    _a.normalize(); if (q?.kind === 'air') keepClear(b, q.who, _a); for (const o of jets) if (o !== j && !o.b.dead) keepClear(b, o.b, _a);
    // Never into the ground, a hill or a tower.
    if ((j.wall -= h) <= 0) { j.wall = 0.15; const l = b.speed * 2.6, hit = W.castRay(new RAPIER.Ray(b.pos, _b), l, true, undefined, STATIC_ONLY), g = ridge(b.pos.x, b.pos.z, b.vel.x, b.vel.z, 3.6); j.up = !!hit || b.pos.y + b.vel.y * 1.6 - g < A.minAgl; }
    if (j.up) { _a.set(_b.x, 0, _b.z).normalize(); _a.y = 0.75; want = 200; } i.yaw = i.pitch = i.roll = 0; steer(b.quat, b.o, _a.normalize(), i, 1); const dv = want - b.speed; i.power = clamp(0.55 + dv / 40, 0, 1); i.boost = dv > 35; i.airbrake = dv < -25 && agl > 100; return i;
  }

  // --- The parked fighters ------------------------------------------------------------------------------------
  const parked = [...site.shelters, ...C.outside.map(([x, z, yaw], k) => ({ x, z, yaw, y: site.shelters[0].y, i: site.shelters.length + k }))].map((s) => ({ ...s, m: null, body: null, t: 0 }));
  function fill(p) {
    const m = (p.m = jetModel(C.jet)); if (!m.group.parent) scene.add(m.group); m.group.position.set(p.x, p.y, p.z); m.group.rotation.set(0, p.yaw, 0); m.gear.scale.y = 1; m.gear.visible = true; for (const l of [m.navL, m.navR, m.strobe, m.beacon]) l.visible = false; for (const g of m.glows) { g.material.opacity = 0; if (g.userData.flame) g.userData.flame.visible = false; }
    p.body = W.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(p.x, p.y, p.z).setRotation(_q.setFromAxisAngle(Y, p.yaw))); for (const [hx, hy, hz, y, z] of [[0.95, 0.8, 6.4, 1.95, 0.6], [4.8, 0.16, 1.9, 2.0, -1.9]]) physics.tag?.(W.createCollider(RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(0, y, z).setCollisionGroups(G_PARK), p.body), 'garrison', `jet-${p.i}`);
  }
  function takeJet(p) { const m = p.m; if (!m) return null; p.m = null; p.t = C.respawnJet; W.removeRigidBody(p.body); return flight.adopt({ type: 'fighter', m, x: p.x, y: p.y, z: p.z, yaw: p.yaw }, (mm) => { scene.remove(mm.group); mm.stores?.forEach((s) => (s.visible = true)); pool.push(mm); }); }
  parked.forEach(fill); if (C.jetsStealable) flight.sources.push(function* () { for (const p of parked) if (p.m) yield { type: 'fighter', x: p.x, y: p.y, z: p.z, yaw: p.yaw, fresh: true, take: () => takeJet(p) }; });

  const helis = createHelis({ scene, physics, world, pads: site.pads, booms, puffs, los, shoot, onHurt: () => raise(2) });
  const troops = createTroops({ scene, world, spots: site.soldiers, copGuns, los, ordnance, fx, audio, onHurt: () => raise(2) });

  // --- Raising the alarm, waves, standing down --------------------------------------------------------------
  const plan = () => (st.level > 1 ? C.army : st.hunt ? C.hunt[st.stage] : C.plane), inJet = () => controls.plane?.cfg.class === 'fighter';
  /** Something bad done from a fighter: the more of it, the more they send. */
  function offence(n) {
    if (!C.hostile || !n || !inJet() || st.level > 1) return; controls.plane.hot = true; if (!st.hunt) hunt(); st.heat += n; let s = st.stage; while (s + 1 < C.hunt.length && st.heat >= C.hunt[s + 1].at) s++;
    if (wanted.stars) wanted.raiseTo(Math.max(wanted.stars, C.hunt[s].stars)); if (s > st.stage) { st.stage = s; st.jetT = Math.min(st.jetT, 2.5); st.aware = 6; st.last.copy(ear()); hud.message(C.hunt[s].say, 4, '#ff8a7a'); }
  }
  function hunt() { Object.assign(st, { level: 1, hunt: true, stage: 0, heat: 0, t: 0, wave: 0, jetT: 0, aware: 6, nextMsl: C.kinds.sam.sam.first }); st.raised++; if (controls.plane) controls.plane.hot = true; st.last.copy(ear()); if (!wanted.stars) wanted.raiseTo(C.hunt[0].stars); hud.message(C.hunt[0].say, 5, '#ff8a7a'); }
  /** level 1 = an aeroplane was stolen, 2 = the whole army. From a fighter it is a hunt instead, unless `whole`. */
  function raise(level, whole = false) { if (!C.hostile) return; if (!whole && inJet()) { if (!st.hunt && st.level < 2) hunt(); if (level > 1 && st.t - st.armyT > C.offence.armyGap) { st.armyT = st.t; offence(C.offence.army); } return; } if (level <= st.level) return; st.hunt = false; st.level = level; st.t = 0; st.nextMsl = C.kinds.sam.sam.first; st.wave = 0; st.jetT = 0; st.aware = 6; st.raised++; st.last.copy(ear()); hud.message(level > 1 ? 'The army is after you' : 'The army has been called', 4, '#ff8a7a'); }
  function standDown() { st.level = 0; st.t = 0; st.hunt = false; st.stage = st.heat = st.armyT = 0; ordnance.clear(); }
  flight.onSteal((b) => (b.cfg.class === 'fighter' ? hunt() : raise(1))); combat.on('respawn', standDown);

  const warn = { t: 0 };
  const api = {
    st, units, helis, troops, jets, parked, ordnance, arms, wounds, raise, offence, standDown, site, prey: () => live, launchJet, config: C,
    /** Things on the road for the traffic to stop behind. */
    movers: () => units.list.filter((u) => !u.home).map((u) => ({ x: u.pos.x, z: u.pos.z, fx: Math.sin(u.yaw), fz: Math.cos(u.yaw), speed: u.v, len: u.L.box[2] * 2, w: u.L.box[0] * 2 })),
    update(dt, cars) {
      if (dt <= 0) return; const e = ear(); st.t += dt;
      if (st.level && st.t > 4 && !wanted.stars) standDown();
      look(); const P = plan(), R = world.radar; if (st.hunt && !P.radar && R) { R.seen = false; R.nearest = Infinity; } // no radar on you yet: get away from them and they lose you
      if (live) { // does anybody see it? Radar above the hills, eyes everywhere else.
        let eyes = !!R?.seen; if (!eyes) for (const u of units.list) if (!u.dead && u.los && u.pos.distanceTo(live.pos) < 450) eyes = true; for (const h of helis.list) if (h.state === 'fly' && !h.dead && h.los && (!st.hunt || h.pos.distanceTo(live.pos) < 520)) eyes = true; for (const j of jets) if (!j.b.dead && j.los && j.b.pos.distanceTo(live.pos) < 900) eyes = true; for (const o of troops.list) if (o.state === 'fight' && o.sees) eyes = true;
        st.aware = eyes ? 5 : st.aware - dt; if (st.aware > 0) st.last.copy(live.pos); if (eyes && R && !R.seen) { R.seen = true; R.nearest = 0; }
      }
      const q = seen();
      // Ground units near the target: fill up, replace, and let far ones go.
      if (st.level && live && st.t > 2) {
        const F = field(), alive = F.filter((u) => !u.dead); st.wave -= dt; for (const u of alive) if (u.pos.distanceTo(live.pos) > C.dropDist) units.remove(u);
        if (st.wave <= 0 && alive.length < P.ground.length && (live.kind === 'air' || st.level > 1)) { const kind = P.ground.find((k, n) => P.ground.slice(0, n + 1).filter((z) => z === k).length > alive.filter((u) => u.kind === k).length) || 'aa', s = pickSpot(live); st.wave = s ? (st.t < 25 ? 1.2 : C.replace * 0.5) : 0.4; if (s) { const u = units.spawn(kind, s); u.lane = s.lane; u.s = s.s; } }
      }
      for (const u of [...units.list]) {
        const far = u.pos.distanceTo(e); if (!u.dead) { if (!u.home) drive(u, dt, q); if (st.level) fight(u, dt, q); else if (Math.abs(u.ty) > 0.01 && u.K) units.aim(u, _a.set(Math.sin(u.yaw), 0.05, Math.cos(u.yaw)), dt); }
        if (u.dead ? u.deadT > 70 && far > 160 : !u.home && !st.level && far > 170) { units.remove(u); if (u.home) units.spawn(u.kind, { x: u.pos.x, z: u.pos.z, yaw: u.yaw, home: true }); } // a fresh one takes its place
      }
      units.update(dt, e);
      // In the air.
      const flyers = jets.filter((j) => !j.b.dead).length, call = st.level && live && (live.kind === 'air' || st.level > 1); st.jetT -= dt;
      if (call && st.t > P.jetAfter && flyers < P.jets && st.jetT <= 0) { st.jetT = 9; launchJet(); }
      for (const j of [...jets]) { const d = j.b.pos.distanceTo(e); if (!flight.bodies.includes(j.b)) jets.splice(jets.indexOf(j), 1); else if (!j.b.dead && !st.level && d > 1100) { flight.remove(j.b); jets.splice(jets.indexOf(j), 1); } else if (!j.b.dead && d > 4200) { flight.remove(j.b); jets.splice(jets.indexOf(j), 1); } }
      helis.update(dt, { want: call && st.t > P.heliAfter ? P.helis : 0, prey: q, last: st.level ? st.last : null, ear: e });
      const S = C.site, inside = e.x > S.x0 && e.x < S.x1 && e.z > S.z0 && e.z < S.z1; troops.update(dt, { ear: e, prey: st.level > 1 ? q : null, cars });
      ordnance.update(dt); wounds.update(dt);
      // Shelters fill up again; far ones are not drawn. Gates open for whoever is close.
      for (const p of parked) { const d = Math.hypot(p.x - e.x, p.z - e.z); if (p.m) p.m.group.visible = d < 900; else if ((p.t -= dt) <= 0 && d > 300) fill(p); }
      for (const g of site.booms) { let n = Math.hypot(e.x - g.x, e.z - g.z) < 16 ? 1 : 0; if (!n) for (const c of cars) if (Math.hypot(c.x - g.x, c.z - g.z) < 15) { n = 1; break; } g.near = n; }
      if (inside && controls.mode !== 'pilot' && !warn.on && !st.level) { warn.on = true; hud.message('Stoneleaf Garrison: restricted area', 3, '#f3d27a'); } else if (!inside) warn.on = false;
    },
  };
  return (world.army = api);
}
