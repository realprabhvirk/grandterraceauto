// Every aircraft that physics moves: which ones can be taken, what happens when they hit something, wreckage, fire.
import * as THREE from 'three';
import { FLY, FLIGHT as F } from './flightConfig.js';
import { AircraftBody } from './aircraftBody.js';
import { createPilot } from './pilot.js';
import { createExplosions } from '../fx/explosions.js';
import { createFlightAudio } from '../audio/flightAudio.js';
import { damageCar } from '../combat/carDamage.js';
import { groups, GROUP } from '../physics/physicsWorld.js';
import { MAT } from '../art/materials.js';
import { lodMesh } from '../world/scatter.js';

const G_PART = groups(GROUP.AIR, GROUP.STATIC | GROUP.CAR);
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion();

export function createFlight(ctx) {
  const { scene, physics, world, controls, airport, vehicles, traffic, police, combat, crimes, audio, puffs, particles, camera, breakables, hud } = ctx;
  const { RAPIER } = physics, bodies = [], parts = [], sources = [], sound = createFlightAudio(audio);
  const st = { stolen: 0, blown: 0, lost: 0 };
  const pilot = createPilot({ camera, physics, world, scene, controls, sound, hud, combat });
  const booms = createExplosions({ ...ctx, sound });
  const mine = (b) => b === pilot.b;

  // --- What the physics bodies report back ------------------------------------------------------------
  const env = {
    groundAt: world.farLand.groundAt, waterAt: world.farLand.waterAt,
    onScrape(b, p, tag) { if (tag?.type === 'terrain') puffs.dust(p, 1.4); else particles.sparks(p, 6); },
    onSplash(b, v) { puffs.dust(b.pos, 4); if (mine(b) || b.pos.distanceTo(controls.focus()) < 400) sound.splash(Math.min(0.7, 0.1 + v / 60)); },
    onHit(b, dv, part, tag) {
      const d = b.pos.distanceTo(controls.focus()); if (d < 150) audio.crash(Math.min(1, dv / 16) * (1 - d / 160)); if (mine(b)) controls.shake(Math.min(1.5, dv / 9));
      if (b.hitAt) particles.sparks(b.hitAt, Math.min(24, 4 + dv | 0));
      if (tag?.type === 'aircraft' && b.hitCol) { const p = airport.planeOf(b.hitCol); if (p && dv > 5) { const o = adopt(airport.take(p), () => airport.giveBack(p.m)); o.power = 0; o.damage(dv * F.hpPerDv); } else for (const o of bodies) if (o !== b && o.cols.fus[0].parent()?.handle === b.hitCol.parent()?.handle) o.damage(dv * F.hpPerDv * 0.7); }
      if (/car|police|traffic/i.test(tag?.type || '')) for (const c of [...vehicles.cars, ...traffic.cars, ...police.cars]) { const q = c.position || c.pos; if (Math.hypot(q.x - b.pos.x, q.z - b.pos.z) < b.cfg.fus[5] + 5) damageCar(c, dv * 6); }
      if (b.dead && dv > 4) blow(b);
    },
    onWreck(b, why, dv) {
      st.lost++; b.onLost?.(why);
      if (why === 'water') { env.onSplash(b, dv); if (mine(b)) pilot.killed(); b.sunk = true; return; }
      if (why === 'impact' || why === 'ground' || why === 'damage' || b.wheels || b.contact || b.agl < 2) blow(b);
      else { puffs.blast(b.pos, 3.5, false); sound.boom(b.pos, controls.focus(), 7); if (mine(b)) controls.shake(1); }
    },
    /** A wing or tail that came off carries on by itself. */
    debris(b, geo, box) {
      if (parts.length >= F.maxParts) dropPart(parts[0]);
      const v = b.body.linvel(), t = b.body.translation(), r = b.body.rotation(), mat = b.dead ? MAT.wreck : MAT.torn;
      const rb = physics.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(t.x, t.y, t.z).setRotation(r).setLinvel(v.x + (Math.random() - 0.5) * 7, v.y + Math.random() * 5, v.z + (Math.random() - 0.5) * 7).setAngvel({ x: (Math.random() - 0.5) * 5, y: (Math.random() - 0.5) * 6, z: (Math.random() - 0.5) * 7 }).setAngularDamping(0.5).setLinearDamping(0.08));
      physics.tag?.(physics.world.createCollider(RAPIER.ColliderDesc.cuboid(box.hx, Math.max(0.12, box.hy), box.hz).setTranslation(box.x, box.y, box.z).setDensity(40).setFriction(0.7).setCollisionGroups(G_PART), rb), 'debris', b.id);
      const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = mesh.receiveShadow = true; mesh.position.copy(b.pos); mesh.quaternion.copy(b.quat); scene.add(mesh); parts.push({ rb, mesh, t: 0, geo });
    },
  };
  function dropPart(p) { const k = parts.indexOf(p); if (k < 0) return; parts.splice(k, 1); physics.world.removeRigidBody(p.rb); scene.remove(p.mesh); p.geo.dispose(); }

  /** The fireball. */
  function blow(b) {
    if (b.blown) return; b.blown = true; st.blown++;
    if (!b.dead) b.wreck('damage', 20);
    const [r, power] = F.blast[b.type]; _v.copy(b.pos).y += b.cfg.yC;
    for (const p of ['wingL', 'wingR', 'tail']) if (Math.random() < 0.7) b.breakOff(p);
    const hurt = mine(b); booms.blast(_v, r, power, 'crash', b.target); if (hurt) pilot.killed();
  }
  /** { type, m, x, y, z, yaw | q, v | vel } -> a flying body. release(m) gives the model back. */
  function adopt(a, release = null) {
    const vel = a.vel || (a.v ? { x: Math.sin(a.yaw) * a.v, y: 0, z: Math.cos(a.yaw) * a.v } : null);
    const b = new AircraftBody(physics, scene, a.m, { x: a.x, y: a.y, z: a.z, yaw: a.yaw, q: a.q, v: vel, power: a.power, gear: a.gear }, env);
    b.release = release; b.target = { pos: () => b.pos, r: b.cfg.fus[5] * 0.6, hit: (n) => b.damage(n) }; b.unhook = booms.add(b.target); bodies.push(b); return b;
  }
  function remove(b) { const k = bodies.indexOf(b); if (k < 0) return; bodies.splice(k, 1); b.unhook(); b.dispose(); if (b.release) b.release(b.m); else scene.remove(b.m.group); }

  // --- Taking one ----------------------------------------------------------------------------------------
  const doorOf = (type, x, y, z, yaw, o) => { const [dx, , dz] = FLY[type].door, s = Math.sin(yaw), c = Math.cos(yaw); return o.set(x + dx * c + dz * s, y, z - dx * s + dz * c); };
  sources.push(function* () { for (const p of airport.planes) if (p.alt < 0.3 && Math.abs(p.v) < 4) yield { type: p.type, x: p.pos.x, y: p.pos.y, z: p.pos.z, yaw: p.yaw, fresh: true, take: () => adopt(airport.take(p), (m) => airport.giveBack(m)) }; });
  sources.push(function* () { for (const b of bodies) if (!b.dead && !b.ai && !mine(b) && b.agl < 1.5 && Math.abs(b.speed) < F.leaveSpeed) yield { type: b.type, x: b.pos.x, y: b.pos.y, z: b.pos.z, yaw: b.yaw(), fresh: !b.taken, take: () => b }; });
  let best = null; const at = new THREE.Vector3(), try_ = new THREE.Vector3();
  function look() {
    best = null; if (controls.mode !== 'walk') return; const p = controls.player.position; let bd = F.boardRange;
    for (const s of sources) for (const a of s()) {
      const L = FLY[a.type]; if (Math.hypot(a.x - p.x, a.z - p.z) > L.fus[5] + 14) continue;
      for (const side of [1, -1]) { doorOf(a.type, a.x, a.y, a.z, a.yaw, try_); if (side < 0) { const [dx] = L.door; try_.x -= 2 * dx * Math.cos(a.yaw); try_.z += 2 * dx * Math.sin(a.yaw); } const d = Math.hypot(try_.x - p.x, try_.z - p.z); if (d < bd) { bd = d; best = a; at.copy(try_).y = p.y; } }
    }
  }
  controls.interact.register({
    id: 'aircraft', range: F.boardRange, position: () => at, enabled: () => !!best && controls.mode === 'walk' && !controls.player.state.action,
    label: () => (best.fresh ? `Hold F to steal the ${FLY[best.type].label.toLowerCase()}` : `Press F to fly the ${FLY[best.type].label.toLowerCase()}`),
    hold: () => !!best?.fresh, onHold: () => steal(best), action: () => { if (best) pilot.begin(best.take()); },
  });
  function steal(a) {
    const b = a.take(); if (!b) return; const first = !b.taken; b.taken = true; st.stolen++;
    pilot.begin(b); if (first) { listeners.forEach((f) => f(b)); }
    return b;
  }
  const listeners = [];
  // Taking an aircraft is always known: the tower saw it leave. Aeroplane = 4 stars, fighter jet = 5.
  listeners.push((b) => { const jet = b.cfg.class === 'fighter'; b.hot = true; crimes.report(jet ? 'theftJet' : 'theftPlane', b.pos, { alwaysKnown: true, minStars: jet ? F.stars.fighter : F.stars.plane }); });
  const radar = world.radar = { seen: false, nearest: Infinity };

  controls.setPilot(pilot);
  const canopy = lodMesh('chute', {}, MAT.solid, [60, 200]); canopy.visible = false; scene.add(canopy); let wasOpen = false;

  const api = world.aircraft = {
    bodies, parts, st, pilot, booms, sound, sources, adopt, remove, steal, blow, env,
    onSteal: (f) => listeners.push(f),
    get flying() { return controls.mode === 'pilot' ? pilot.b : null; },
    /** Every physics step, before the world steps. */
    fixedUpdate(h) { for (const b of bodies) b.fixedUpdate(h, mine(b) ? (controls.mode === 'pilot' ? pilot.fixed(h, controls.input) : null) : b.ai ? b.ai(h) : null); },
    /** Right after physics: poses for this frame. */
    sync(alpha, dt) { for (const b of bodies) b.sync(alpha, dt); for (const p of parts) { const t = p.rb.translation(), r = p.rb.rotation(); p.mesh.position.set(t.x, t.y, t.z); p.mesh.quaternion.set(r.x, r.y, r.z, r.w); } },
    update(dt) {
      if (dt <= 0) return; look();
      { const b = controls.mode === 'pilot' ? pilot.b : null; radar.seen = !!b && b.agl > F.radarAlt && !b.dead; radar.nearest = radar.seen ? 0 : Infinity; }
      const ear = controls.focus();
      for (const b of [...bodies]) {
        const c = b.cfg, far = b.pos.distanceTo(ear); b.fxT = (b.fxT || 0) - dt;
        if (b.wheels && !b.wasDown && b.speed > 14 && far < 300) { sound.chirp(0.12); b.point(0, 0.1, c.wheels[1][1], _v); puffs.dust(_v, 1.2); } b.wasDown = b.wheels > 0;
        if (b.fxT <= 0 && far < 1600 && !b.sunk) {
          b.fxT = 0.055; const nose = b.point(0, c.yC, c.fus[2] * 0.4, _v), k = c.r;
          if (b.dead) { b.wreckT += 0.055; if (b.wreckT < 34) { puffs.flame(nose, 1.3 + k); if (Math.random() < 0.6) puffs.smoke(nose, true, 1.5 + k); } else if (Math.random() < 0.15) puffs.smoke(nose, true, 1); }
          else if (b.hp < c.hp * 0.5 && Math.random() < 1.1 - b.hp / c.hp) { puffs.smoke(nose, b.hp < c.hp * 0.3, 0.8 + k * 0.5); if (b.hp < c.hp * 0.25) puffs.flame(nose, 0.7 + k * 0.4); }
          if (!b.dead && b.o.load > 4 && b.speed > 60) for (const s of [1, -1]) puffs.trail(b.point(s * c.wing.span, c.wing.y + c.wing.lift, c.wing.z, _w), 0.35, 0.9);
        } else if (b.dead) b.wreckT += dt;
        if (b.dead && !b.blown && b.wreckT > 25) blow(b);
        // Poles, signs and bins give way like they do for cars.
        if (b.agl < 9 && Math.abs(b.speed) > 3) { b.forward(_w); for (const it of breakables.hitTest({ x: b.pos.x, z: b.pos.z, fx: _w.x, fz: _w.z, speed: b.speed, halfLen: c.fus[5], halfW: b.agl < 5 ? c.wing.span : 1 })) { b.damage(it.set.carDamage * 0.35); audio.snap(); if (it.set.sparks) particles.sparks(_v.set(it.x, it.y + it.set.h * 0.85, it.z)); } }
        const gone = b.dead ? b.wreckT > F.wreckLife && far > 70 : !mine(b) && !b.ai && (far > 1700 || (far > 700 && !b.airborne)); if (gone && !mine(b)) remove(b);
      }
      for (const p of [...parts]) { p.t += dt; if (p.t > F.partLife) dropPart(p); }
      // Parachute.
      const s = controls.player.state, open = controls.mode === 'walk' && s.chute ? s.chute.open : 0; canopy.visible = open > 0.01;
      if (canopy.visible) { if (!wasOpen) sound.flap(); const p = controls.player.position; canopy.position.set(p.x, p.y + 1.35, p.z); canopy.rotation.set(0, s.facing, Math.sin(performance.now() * 0.0012) * 0.05); canopy.scale.set(0.15 + 0.85 * open, 0.35 + 0.65 * open, 0.3 + 0.7 * open); }
      wasOpen = canopy.visible;
      // Came down outside the map: walk back in. Knocked out there: lie where you are (there is no floor out there), the hospital comes next.
      if (controls.mode === 'walk') { const p = controls.player.position, g = world.farLand.inRegion(p.x, p.z) ? null : world.farLand.groundAt(p.x, p.z); if (g != null && combat.ko) { controls.player.character.limp?.drop(); if (p.y < g) controls.player.teleport({ x: p.x, y: g + 0.05, z: p.z }, s.facing); } else if (g != null && p.y < g + 0.3) { const M = world.farLand.inside(p.x, p.z); controls.player.teleport({ x: M.x, y: world.terrain.getHeight(M.x, M.z) + 0.1, z: M.z }, s.facing); s.chute = null; hud.message('You hiked back to town', 3); } }
      if (controls.mode !== 'pilot') pilot.idle(dt);
    },
    /** Aircraft rolling on the ground, for people to run from. */
    movers() { const o = []; for (const b of bodies) if (b.agl < 1.5 && Math.abs(b.speed) > 1) { b.forward(_w); o.push({ x: b.pos.x, z: b.pos.z, fx: _w.x, fz: _w.z, speed: b.speed, len: b.cfg.fus[5] * 2, w: b.cfg.r * 2 + 1.5, player: mine(b) }); } return o; },
  };
  void _q;
  return api;
}
