// Ambient pedestrians: seeded outfits/heights, walking the footpath graph, pausing to look
// around / check a phone / wave at the player, occasional driveway detours, stepping back
// toward the verge when a car comes fast. Arcade-simple: no navmesh, no ragdolls.
// Far NPCs (>120 m) sleep; mid-distance ones animate at a reduced rate.
import * as THREE from 'three';
import { createCharacter } from '../player/character.js';
import { buildFootpaths } from './footpaths.js';
import { randomOutfit, roleOutfit } from './outfits.js';
import { buildDog } from './dog.js';
import { MAT } from '../art/materials.js';
import { PALETTE } from '../art/palette.js';
import { boxB, merge, paint } from '../utils/geom.js';
import { G_NPC, groups, GROUP } from '../physics/physicsWorld.js';
import { makeRng } from '../utils/rng.js';

const COUNT = 9, SLEEP_DIST = 120, NEAR_DIST = 45; // Phase 5: ~60 people in total across all districts
const DEAD_FADE = 5, DEAD_RESPAWN = 30; // shot: lie ~5 s, fade 1.2 s, back ~30 s later (out of sight)
const RADIUS = 0.28, HALF = 0.55;
// Roles: walker, jogger, dogWalker, shopper (bags) walk lines; sitter, picnic, cop, worker,
// paramedic, shopkeeper stay at a spot (and walk back to it after being knocked down).
const UNIFORM = new Set(['cop', 'worker', 'paramedic', 'shopkeeper', 'jogger', 'office', 'vendor', 'lifeguard', 'beach', 'teacher', 'farmer']);
const BROLLY = ['#1d1f24', '#1d1f24', '#a8323a', '#2f5c8a', '#e2b33a', '#2f6b5a'];
const BAG_COLORS = ['#f4f1e8', '#c8553e', '#3d5f8a', '#e2c25a', '#4f9a55'];
let hoeGeometry = null, wrenchGeometry = null;

// Sleeping/gone people do not animate. Avoid visiting their bone trees on every world/mirror pass.
// Explicit getWorldPosition/updateWorldMatrix queries retain Three's normal behavior.
function updateVisibleMatrices(force) {
  if (this.visible) THREE.Object3D.prototype.updateMatrixWorld.call(this, force);
}

export function createPedestrians({ scene, physics, world, count = COUNT, townCount = 6, downtownCount = 7, crowd = 0, dolls = null }) {
  const rng = makeRng(3131);
  const parkLines = world.town?.parkLines || [];
  const graph = buildFootpaths(world.network, world.layout, world.terrain, [...(world.town?.pedLines || []), ...parkLines]);
  const parkStart = graph.lines.length - parkLines.length;
  const townRng = makeRng(3232);
  const { world: phys, RAPIER } = physics;
  const peds = [];

  const specs = [];
  for (let i = 0; i < count; i++) specs.push({ role: i >= count - 3 ? 'jogger' : i >= count - 6 ? 'dogWalker' : 'walker', area: 'suburb' });
  const townRoles = ['shopper', 'shopper', 'walker', 'shopper', 'shopper', 'walker', 'shopper', 'walker', 'jogger'];
  if (parkStart > graph.suburbLines) for (let i = 0; i < townCount; i++) specs.push({ role: townRoles[i % townRoles.length], area: 'town' });
  if (parkLines.length) specs.push({ role: 'jogger', area: 'park' }, { role: 'dogWalker', area: 'park' });
  // Old town centre lines only for the town shoppers (the grid now also covers downtown / Northgate).
  const oldTown = [];
  for (let k = graph.suburbLines; k < parkStart; k++) { const p = graph.lines[k][0]; if (!graph.lines[k].rural && p.x > 320 && p.x < 612 && p.z > -225 && p.z < 52) oldTown.push(k); }
  // Downtown crowds: office workers with briefcases (lines whose start is east of Station St).
  const dtLines = [];
  for (let k = graph.suburbLines; k < parkStart; k++) if (!graph.lines[k].rural && graph.lines[k][0].x > 612 && graph.lines[k][0].x < 1000) dtLines.push(k);
  if (dtLines.length) for (let i = 0; i < downtownCount; i++) specs.push({ role: i % 4 === 3 ? 'walker' : 'office', area: 'downtown' });
  // Promenade walkers (the beach line runs along z ~60, x > 620).
  const beachLines = [];
  for (let k = graph.suburbLines; k < parkStart; k++) if (!graph.lines[k].rural && graph.lines[k][0].z > 55 && graph.lines[k][0].x > 620) beachLines.push(k);
  // Northgate residents (block loops north of the ring road).
  const ngLines = [];
  for (let k = graph.suburbLines; k < parkStart; k++) if (!graph.lines[k].rural && graph.lines[k][0].z < -250) ngLines.push(k);
  if (ngLines.length) specs.push({ role: 'walker', area: 'north' }, { role: 'dogWalker', area: 'north' }, { role: 'jogger', area: 'north' }, { role: 'shopper', area: 'north' });
  if (beachLines.length) specs.push({ role: 'beach', area: 'beach' }, { role: 'jogger', area: 'beach' });
  for (const sp of world.town?.npcSpots || []) specs.push({ role: sp.role, spot: sp });
  // Append farm workers after the original roster, preserving its seeded outfit/spawn stream.
  const originalCount = specs.length;
  for (const sp of world.rural?.npcSpots || []) specs.push({ role: sp.role, spot: sp });
  // Extra walkers for the population director (npc/population.js): put away until it needs them.
  const crowdFrom = specs.length, crowdRng = makeRng(9191); for (let i = 0; i < crowd; i++) specs.push({ role: ['walker', 'shopper', 'walker', 'office', 'walker', 'jogger', 'shopper', 'office'][i % 8], area: 'crowd' });
  const bagGeo = merge([boxB(0.3, 0.32, 0.12, 0, -0.36, 0, '#ffffff'), boxB(0.02, 0.12, 0.02, 0, -0.06, 0, '#3a3a3c')]);

  specs.forEach((spec, i) => {
    const r = spec.area === 'crowd' ? crowdRng : spec.area === 'suburb' ? rng : townRng;
    let li = -1, idx = 0, p = spec.spot;
    if (!p) {
      li = spec.area === 'crowd' ? crowdRng.int(0, graph.lines.length - 1) : spec.area === 'suburb' ? rng.int(0, graph.suburbLines - 1) : spec.area === 'town' ? (oldTown.length ? oldTown[townRng.int(0, oldTown.length - 1)] : townRng.int(graph.suburbLines, parkStart - 1)) : spec.area === 'downtown' ? dtLines[townRng.int(0, dtLines.length - 1)] : spec.area === 'beach' ? beachLines[townRng.int(0, beachLines.length - 1)] : spec.area === 'north' ? ngLines[townRng.int(0, ngLines.length - 1)] : townRng.int(parkStart, graph.lines.length - 1);
      const line = graph.lines[li];
      idx = r.int(1, Math.max(1, line.length - 2));
      p = line[idx];
    }
    const outfit = UNIFORM.has(spec.role) ? roleOutfit(spec.role, r) : randomOutfit(r); if (!spec.spot) outfit.crowd = true; // walkers only: a skirt cannot sit down
    const ch = createCharacter(outfit, { name: `ped-${i}`, idlePhase: spec.spot?.idlePhase });
    ch.root.updateMatrixWorld = updateVisibleMatrices;
    const scale = r.range(0.92, 1.08);
    ch.root.scale.setScalar(scale);
    scene.add(ch.root);
    const body = phys.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(p.x, p.y + HALF + RADIUS, p.z));
    const collider = phys.createCollider(RAPIER.ColliderDesc.capsule(HALF * scale, RADIUS).setCollisionGroups(G_NPC), body);
    physics.tag?.(collider, 'ped', `ped-${i}`);
    const jog = spec.role === 'jogger';
    const ped = {
      id: `ped-${i}`, role: spec.role, cohort: i < originalCount ? 'original' : i < crowdFrom ? 'added' : 'crowd', area: spec.area || spec.spot?.area || 'spot', home: spec.spot || null, ch, body, collider, scale, flee: 0,
      li, idx, dir: r.chance(0.5) ? 1 : -1,
      pos: new THREE.Vector3(p.x, p.y, p.z), yaw: spec.spot ? spec.spot.yaw : 0,
      speed: jog ? r.range(4.6, 5.3) : r.range(1.05, 1.45), cur: 0,
      state: spec.spot ? 'home' : 'walk', timer: jog ? 1e9 : r.range(4, 12), action: null,
      detour: null, dodge: null, waved: 0, animAcc: 0, hair: outfit.hairStyle, frame: i, hp: 100, cower: 0, gone: false,
      rng: r.fork(i + 1),
    };
    if (spec.role === 'farmer') {
      if (!hoeGeometry) hoeGeometry = merge([boxB(.045, 1.2, .045, 0, -1.05, 0, PALETTE.town.wood), boxB(.4, .1, .18, 0, -1.08, .06, PALETTE.cars.chrome)]);
      ped.workTool = new THREE.Mesh(hoeGeometry, MAT.solid); ped.workTool.name = 'farm-hoe'; ped.workTool.castShadow = true; ped.workTool.visible = false;
      ch.bones.rElbow.add(ped.workTool); ped.jobIndex = 0; ped.workT = 0;
    }
    if (spec.spot?.workAction === 'maintenance') {
      if (!wrenchGeometry) wrenchGeometry = merge([boxB(.045,.4,.045,0,-.55,0,PALETTE.cars.chrome),boxB(.16,.12,.055,0,-.62,0,PALETTE.cars.chrome),boxB(.055,.1,.055,-.065,-.66,0,PALETTE.cars.chrome),boxB(.055,.1,.055,.065,-.66,0,PALETTE.cars.chrome)]);
      ped.workTool = new THREE.Mesh(wrenchGeometry, MAT.solid); ped.workTool.name = 'maintenance-wrench'; ped.workTool.castShadow = true; ped.workTool.visible = false;
      ch.bones.rElbow.add(ped.workTool); ped.jobIndex = 0; ped.workT = 0;
    }
    if (spec.role === 'shopper') {
      for (const [bone, k] of [['rElbow', 0], ['lElbow', 1]]) {
        if (k && !r.chance(0.6)) continue;
        const bag = new THREE.Mesh(paint(bagGeo.clone(), r.pick(BAG_COLORS), 0.04), MAT.solid);
        ch.bones[bone].add(bag);
      }
    }
    if (spec.role === 'office') {
      const bc = new THREE.Mesh(paint(new THREE.BoxGeometry(0.36, 0.26, 0.09).translate(0, -0.42, 0.02), r.pick(['#3a2a20', '#1f1f22', '#5a3a28']), 0.04), MAT.solid);
      ch.bones.rElbow.add(bc);
    }
    if (spec.role === 'dogWalker') { ped.dog = buildDog(r); scene.add(ped.dog.group, ped.dog.leash); ped.speed *= 0.9; }
    if (spec.area === 'crowd') { ped.away = true; ch.root.visible = false; collider.setEnabled(false); }
    peds.push(ped);
  });
  const target = new THREE.Vector3();
  function lineAt(ped, idx) { return graph.lines[ped.li][idx]; }

  /** At a polyline end: hop onto a linked footpath (crossing the side road) or turn round. */
  function atEnd(ped) {
    const line = graph.lines[ped.li];
    const endName = ped.idx <= 0 ? 'start' : 'end';
    const opts = graph.links[ped.li][endName];
    if (opts.length && ped.rng.chance(0.75)) {
      const o = ped.rng.pick(opts);
      ped.li = o.line;
      ped.idx = o.index;
      const L = graph.lines[o.line].length;
      ped.dir = o.index <= 1 ? 1 : o.index >= L - 2 ? -1 : (ped.rng.chance(0.5) ? 1 : -1);
    } else {
      ped.dir = -ped.dir;
      ped.idx = Math.max(0, Math.min(line.length - 1, ped.idx));
    }
  }

  function stepToward(ped, tx, ty, tz, speed, dt) {
    const dx = tx - ped.pos.x, dz = tz - ped.pos.z;
    const d = Math.hypot(dx, dz);
    ped.cur += (speed - ped.cur) * Math.min(1, dt * 4);
    if (d > 0.05) {
      const step = Math.min(d, ped.cur * dt);
      ped.pos.x += (dx / d) * step;
      ped.pos.z += (dz / d) * step;
      const want = Math.atan2(dx, dz);
      let dy = want - ped.yaw;
      dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      ped.yaw += dy * Math.min(1, dt * 8);
    }
    ped.pos.y += (ty - ped.pos.y) * Math.min(1, dt * 10);
    return d;
  }

  function faceToward(ped, x, z, dt) {
    const want = Math.atan2(x - ped.pos.x, z - ped.pos.z);
    let dy = want - ped.yaw;
    dy = Math.atan2(Math.sin(dy), Math.cos(dy));
    ped.yaw += dy * Math.min(1, dt * 5);
  }

  /** Put a walker on a footpath (somewhere nobody is looking) or away altogether. */
  function place(ped, li, idx) {
    letGo(ped); const p = graph.lines[li][idx]; ped.li = li; ped.idx = idx; ped.dir = ped.rng.chance(0.5) ? 1 : -1; ped.pos.set(p.x, p.y, p.z); ped.away = false; if (ped.gone || ped.hp < 100) revive2(ped); ped.state = 'walk'; ped.detour = ped.dodge = ped.action = null; ped.flee = ped.cower = 0; ped.cur = ped.speed;
    const q = graph.lines[li][Math.max(0, Math.min(graph.lines[li].length - 1, idx + ped.dir))]; ped.yaw = Math.atan2(q.x - p.x, q.z - p.z); ped.body.setTranslation({ x: p.x, y: p.y + (HALF + RADIUS) * ped.scale, z: p.z }, false); ped.collider.setEnabled(true);
  }
  const revive2 = (ped) => { const li = ped.li, idx = ped.idx, p = ped.pos.clone(); revive(ped); ped.li = li; ped.idx = idx; ped.pos.copy(p); };
  const letGo = (ped) => { if (ped.doll) { ped.doll.drop(); ped.doll = null; } };
  function sendAway(ped) { letGo(ped); ped.away = true; ped.ch.root.visible = false; ped.collider.setEnabled(false); if (ped.dog) ped.dog.group.visible = ped.dog.leash.visible = false; }

  const hitListeners = [], scareListeners = [];
  /** Run away from a point (walkers pick the line direction away from it). */
  function fleeFrom(o, from, sec = 8) {
    o.flee = sec; o.action = null; o.fleeFrom = from.clone ? from.clone() : new THREE.Vector3(from.x, from.y || 0, from.z);
    if (o.home) { o.flee = Math.min(sec, 5); o.state = 'home'; if (o.home.route) o.workT = 0; return; }
    o.state = 'walk';
    const L = graph.lines[o.li], a = L[Math.min(L.length - 1, o.idx + 1)], b = L[Math.max(0, o.idx - 1)];
    o.dir = Math.hypot(a.x - from.x, a.z - from.z) > Math.hypot(b.x - from.x, b.z - from.z) ? 1 : -1;
  }
  /** One person has reason to be afraid: some duck, most run. */
  function frighten(o, from) {
    if (o.rng.next() < 0.3) { o.cower = 3 + o.rng.next() * 2; o.action = null; if (o.home?.route) o.workT = 0; } else fleeFrom(o, from);
  }
  /** Gunfire nearby: people within radius cower (some) or run (most). */
  function alarm(pos, radius = 40) {
    for (const o of peds) {
      if (o.state === 'dead' || o.state === 'down' || o.state === 'fight' || o.gone) continue;
      if (Math.hypot(o.pos.x - pos.x, o.pos.z - pos.z) > radius) continue;
      if (o.flee > 2 || o.cower > 0) continue;
      frighten(o, pos);
    }
  }
  /** Shot by the player: hp down; at 0 they drop (no gore) and fade out later. Returns true if killed. */
  function shoot(ped, dmg, from) {
    if (ped.state === 'dead') return false;
    ped.hp -= dmg;
    if (ped.hp > 0) { ped.cower = 0; fleeFrom(ped, from); alarm(ped.pos, 25); return false; }
    ped.state = 'dead'; ped.downT = 0; ped.dodge = null; ped.action = null; ped.cower = 0; ped.flee = 0;
    if (dolls && ped.ch.root.visible) { const dx = ped.pos.x - from.x, dz = ped.pos.z - from.z, l = Math.hypot(dx, dz) || 1; ped.doll = dolls.fromBlow(ped.ch, dx / l, dz / l, 1.6 + Math.min(2.4, dmg / 30), ped.id); }
    ped.collider.setEnabled(false);
    alarm(ped.pos, 30);
    return true;
  }
  /**
   * Punched by the player: hp down, knocked back. They fight back or run; at zero they are out cold for a while and then get up.
   * from = { x, y, z, fx, fz, push }. Returns true when this blow knocked them out.
   */
  function punch(ped, dmg, from, { down = 9, stagger = 0.4, fights = false, giveUp = 14, tough = 1 } = {}) {
    if (ped.state === 'dead' || ped.state === 'down') return false;
    ped.hp -= dmg / (ped.fight ? tough : 1); ped.yaw = Math.atan2(from.x - ped.pos.x, from.z - ped.pos.z); ped.cower = ped.startled = 0; ped.dodge = null;
    const k = from.push * 0.16, x = ped.pos.x + from.fx * k, z = ped.pos.z + from.fz * k; if (!blockedAt(ped, x, z)) { ped.pos.x = x; ped.pos.z = z; }
    if (ped.hp <= 0) { ped.hp = 100; ped.fight = null; ped.outFor = down; knockDown(ped, { fx: from.fx, fz: from.fz, speed: 1 }, false); return true; }
    ped.stagger = stagger; if (!ped.fight && fights) { ped.fight = { t: 0, cd: 0.7, swing: null, back: ped.state === 'home' ? 'home' : 'walk' }; ped.state = 'fight'; } else if (ped.fight) { ped.fight.t = Math.min(ped.fight.t, giveUp * 0.4); ped.fight.swing = null; ped.fight.cd = Math.max(ped.fight.cd, 0.45); } else ped.runAfter = true;
    if (ped.workTool) ped.workTool.visible = false; alarm(ped.pos, 14); return false;
  }
  /** A wall between the person and where a blow would send them. */
  function blockedAt(ped, x, z) { const dx = x - ped.pos.x, dz = z - ped.pos.z, d = Math.hypot(dx, dz); if (d < 1e-4) return true; return !!physics.world.castRay(new physics.RAPIER.Ray({ x: ped.pos.x, y: ped.pos.y + 1, z: ped.pos.z }, { x: dx / d, y: 0, z: dz / d }), d + 0.35, true, undefined, groups(GROUP.PLAYER, GROUP.STATIC)); }
  function endFight(ped) { const b = ped.fight?.back || 'walk'; ped.fight = null; ped.state = b; if (b === 'walk') { ped.detour = null; } }
  function revive(ped) {
    letGo(ped); ped.hp = 100; ped.gone = false; ped.state = ped.home ? 'home' : 'walk'; ped.downT = 0;
    if (ped.fadeMat) { ped.ch.mesh.material = MAT.skinned; ped.fadeMat.dispose(); ped.fadeMat = null; ped.ch.mesh.castShadow = true; }
    if (ped.home) ped.pos.set(ped.home.x, ped.home.y, ped.home.z);
    else { const L = graph.lines[ped.li]; ped.idx = ped.rng.int(1, L.length - 2); const p = L[ped.idx]; ped.pos.set(p.x, p.y, p.z); }
    ped.collider.setEnabled(true);
    ped.ch.root.rotation.set(0, ped.yaw, 0);
    if (ped.home?.route) { ped.jobIndex = 0; ped.workT = 0; }
  }
  /** Thrown by a blast at p; k 0..1 = how close. */
  function blow(ped, p, k) {
    if (ped.state === 'dead' || ped.state === 'down') return; const dx = ped.pos.x - p.x, dz = ped.pos.z - p.z, l = Math.hypot(dx, dz) || 1; ped.state = 'down'; ped.downT = 0; ped.dodge = ped.action = null; ped.collider.setEnabled(false); if (ped.workTool) ped.workTool.visible = false; if (ped.home?.route) ped.workT = 0;
    if (dolls && ped.ch.root.visible) { ped.outFor = 4 + ped.rng.next() * 2; ped.doll = dolls.start(ped.ch, { vel: { x: dx / l * 9 * k, y: 2.5 + 5 * k, z: dz / l * 9 * k }, spin: { x: dz / l * 7 * k, y: (ped.rng.next() - 0.5) * 5, z: -dx / l * 7 * k }, tag: ped.id }); }
  }
  function knockDown(ped, car, report = true) {
    ped.state = 'down'; ped.downT = 0; ped.dodge = null; ped.action = null;
    if (ped.workTool) ped.workTool.visible = false;
    if (ped.home?.route) ped.workT = 0;
    ped.collider.setEnabled(false);
    if (dolls && ped.ch.root.visible) ped.doll = car.speed === 1 ? dolls.fromBlow(ped.ch, car.fx, car.fz, 2.6, ped.id) : dolls.fromCar(ped.ch, car, ped.id); // over the bonnet
    else {
    ped.yaw = Math.atan2(-car.fx * Math.sign(car.speed), -car.fz * Math.sign(car.speed)); // falls away from the car
    ped.pos.x += car.fx * Math.sign(car.speed) * 1.2; ped.pos.z += car.fz * Math.sign(car.speed) * 1.2; }
    // Everyone nearby runs off for ~8 s.
    for (const o of peds) if (o !== ped && o.state !== 'down' && o.state !== 'dead' && o.state !== 'fight' && o.pos.distanceTo(ped.pos) < 25) { o.flee = 8; o.action = null; o.fleeFrom = ped.pos.clone();
      if (o.home) { o.flee = 5; o.state = 'home'; if (o.home.route) o.workT = 0; continue; }
      o.state = 'walk';
      const L = graph.lines[o.li], a = L[Math.min(L.length - 1, o.idx + 1)], b = L[Math.max(0, o.idx - 1)];
      o.dir = Math.hypot(a.x - ped.pos.x, a.z - ped.pos.z) > Math.hypot(b.x - ped.pos.x, b.z - ped.pos.z) ? 1 : -1; }
    if (report) hitListeners.forEach((f) => f({ ped, car }));
  }

  /** Something is going on around the player: some people stop and film it. */
  function film(ped, dt, d) {
    if (ped.filmed > 0) { ped.filmed -= dt; return; } if (d < 5 || d > 24 || ped.flee > 0 || !ped.rng.chance(Math.min(1, dt * 0.35))) return;
    ped.state = 'pause'; ped.detour = null; ped.action = 'film'; ped.timer = ped.rng.range(4, 8); ped.filmed = 25; if (!ped.lens) { ped.lens = new THREE.Mesh(phoneGeo ??= paint(new THREE.BoxGeometry(0.075, 0.15, 0.012).translate(0, -0.33, 0.045), '#17191b@carpaint', 0), MAT.solid); ped.ch.bones.rElbow.add(ped.lens); }
  }
  let phoneGeo = null; const brollies = [];
  /** An umbrella for some people when it rains (hung from the forearm, which points up). */
  function umbrella(ped, on) {
    if (on && !ped.brolly) {
      const k = ped.rng.int(0, BROLLY.length - 1); if (!brollies[k]) { const c = BROLLY[k], dome = new THREE.SphereGeometry(0.62, 16, 5, 0, 6.2832, 0, 1.15).scale(1, 0.62, 1).rotateX(Math.PI).translate(0, -0.92, 0), under = dome.clone(); under.index.array.reverse(); under.computeVertexNormals(); brollies[k] = merge([paint(dome, `${c}@fabric`, 0), paint(under, `${c}@fabric`, 0), paint(new THREE.CylinderGeometry(0.011, 0.011, 1.02, 6).translate(0, -0.81, 0), '#26282c@paintedmetal', 0)]); }
      ped.brolly = new THREE.Mesh(brollies[k], MAT.solid); ped.brolly.castShadow = true; ped.ch.bones.lElbow.add(ped.brolly);
    }
    if (ped.brolly) ped.brolly.visible = on;
  }
  function update(dt, { focus, player, cars, drama = false, rain = 0 }) {
    for (const ped of peds) {
      if (ped.away) continue;
      const dist = Math.hypot(ped.pos.x - focus.x, ped.pos.z - focus.z);
      const Q = world.quiet, asleep = dist > SLEEP_DIST || (!!Q && Math.hypot(ped.pos.x - Q.x, ped.pos.z - Q.z) < Q.r); // world.quiet: the story has cleared this place
      if (rain > 0.3 !== !!ped.wet && !asleep) { ped.wet = rain > 0.3; ped.hasBrolly ??= ped.role !== 'jogger' && !ped.dog && !ped.workTool && !ped.ch.bones.lElbow.children.length && ped.rng.chance(0.62); }
      ped.ch.root.visible = !asleep && !ped.gone;
      if (ped.dog) ped.dog.group.visible = ped.dog.leash.visible = !asleep;
      if (asleep) { if (ped.doll) { letGo(ped); if (ped.state === 'down') { ped.state = ped.home ? 'home' : 'walk'; ped.outFor = 0; ped.collider.setEnabled(true); } } continue; }

      // --- Shot: drop, lie still ~5 s, fade out; back (somewhere) ~30 s later ----------------
      if (ped.state === 'dead') {
        ped.downT += dt;
        if (ped.downT > DEAD_FADE && !ped.gone) {
          if (!ped.fadeMat) { ped.fadeMat = ped.ch.mesh.material.clone(); ped.fadeMat.transparent = true; ped.ch.mesh.material = ped.fadeMat; ped.ch.mesh.castShadow = false; }
          ped.fadeMat.opacity = Math.max(0, 1 - (ped.downT - DEAD_FADE) / 1.2);
          if (ped.downT > DEAD_FADE + 1.2) { ped.gone = true; ped.ch.root.visible = false; if (ped.dog) ped.dog.group.visible = ped.dog.leash.visible = false; }
        }
        if (ped.gone && ped.downT > DEAD_RESPAWN && dist > 50) revive(ped);
        if (ped.gone && ped.doll) letGo(ped); if (!ped.gone && ped.doll) { ped.ch.animate({ dt, speed: 0, grounded: true, crouch: false, action: null, steer: 0 }); const h = ped.doll.hips; if (h) { ped.pos.x = h.x; ped.pos.z = h.z; } } else if (!ped.gone) finishPed(ped, dt, dist, 0, 'dead');
        continue;
      }
      if (ped.cower > 0) { ped.cower -= dt; finishPed(ped, dt, dist, 0, 'cower'); continue; }
      if (ped.startled > 0) { ped.startled -= dt; finishPed(ped, dt, dist, 0, 'startled'); continue; } // just saw a crime
      // --- Knocked down by a car: tumble, lie still, stand back up after ~4 s ---------------
      if (ped.state !== 'down') {
        for (const c of cars) {
          if (Math.abs(c.speed) < 3) continue;
          const dx = ped.pos.x - c.x, dz = ped.pos.z - c.z;
          const ahead = Math.abs(dx * c.fx + dz * c.fz), lat = Math.abs(dx * c.fz - dz * c.fx);
          if (ahead < (c.len || 4.5) / 2 + 0.4 + Math.abs(c.speed) * 0.06 && lat < (c.w || 1.8) / 2 + 0.3) { knockDown(ped, c); break; } // look ahead ~1 frame so the capsule can't stop the car first
        }
      }
      if (ped.state === 'down') {
        ped.downT += dt;
        if (ped.doll) { // tumbling, lying there, then getting up from wherever they ended
          const d = ped.doll, wait = ped.outFor || 3.2; ped.ch.root.visible = true;
          if (d.phase === 'limp') { ped.ch.animate({ dt, speed: 0, grounded: true, crouch: false, action: null, steer: 0 }); const h = d.hips; ped.pos.x = h.x; ped.pos.z = h.z; if (ped.downT > wait && (d.still || ped.downT > wait + 3)) { const g = world.terrain.driveHeight ? world.terrain.driveHeight(h.x, h.z, h.y) : world.terrain.getHeight(h.x, h.z), r = d.rise(g + 0.05); ped.pos.y = r.y; ped.yaw = r.yaw; } continue; }
          ped.ch.root.position.copy(ped.pos); ped.ch.root.rotation.set(0, ped.yaw, 0); ped.ch.animate({ dt, speed: 0, grounded: true, crouch: false, action: null, steer: 0 });
          if (!ped.ch.limp) { ped.doll = null; ped.outFor = 0; ped.punched = false; ped.state = ped.home ? 'home' : 'walk'; ped.collider.setEnabled(true); } continue;
        }
        const lie = ped.outFor || 4, k = ped.downT < 0.35 ? ped.downT / 0.35 : ped.downT < lie ? 1 : Math.max(0, 1 - (ped.downT - lie) / 0.6);
        ped.ch.root.position.copy(ped.pos);
        ped.ch.root.rotation.set(-k * 1.45, ped.yaw, 0);
        ped.ch.root.visible = ped.downT > 0.6 || Math.floor(ped.downT * 12) % 2 === 0; // hurt flash
        ped.ch.animate({ dt, speed: 0, grounded: true, crouch: false, action: null, steer: 0 });
        if (ped.downT > lie + 0.6) { ped.outFor = 0; ped.punched = false; ped.state = ped.home ? 'home' : 'walk'; ped.ch.root.rotation.set(0, ped.yaw, 0); ped.collider.setEnabled(true); }
        continue;
      }
      if (ped.flee > 0) ped.flee -= dt;
      // --- Fists: reel from a blow, then hit back or run --------------------------------------
      if (ped.stagger > 0) { ped.stagger -= dt; finishPed(ped, dt, dist, 0, 'hurt', 1 - ped.stagger / 0.42); if (ped.stagger <= 0 && ped.runAfter) { ped.runAfter = false; if (player) fleeFrom(ped, player); } continue; }
      if (ped.state === 'fight') {
        const b = api.brawl?.(ped, dt, (o, x, z, v, h) => stepToward(o, x, world.terrain.getHeight(x, z) + 0.05, z, v, h));
        if (!b || ped.fight.over) { endFight(ped); if (player) fleeFrom(ped, player, 6); } else { finishPed(ped, dt, dist, b.speed, b.action, b.k); continue; }
      }

      // --- Home roles: hold a spot or follow a work route; react first, then return.
      if (ped.home) {
        const h = ped.home;
        let speed = 0, action = null;
        if (ped.flee > 0 && h.shopId) { finishPed(ped, dt, dist, 0, 'cower'); continue; } // behind a counter there is nowhere to run (they used to go through the back wall)
        if (ped.flee > 0 && ped.fleeFrom) {
          const ax = ped.pos.x - ped.fleeFrom.x, az = ped.pos.z - ped.fleeFrom.z, al = Math.hypot(ax, az) || 1;
          const tx = ped.pos.x + (ax / al) * 3, tz = ped.pos.z + (az / al) * 3;
          stepToward(ped, tx, world.terrain.getHeight(tx, tz) + 0.05, tz, 3.4, dt);
          speed = ped.cur;
        } else if (h.route) {
          const index = ped.jobIndex || 0, target = h.route[index];
          if (ped.workT > 0) {
            ped.workT = Math.max(0, ped.workT - dt); ped.cur = 0; action = h.workAction;
            if (h.workYaw !== undefined) faceToward(ped, ped.pos.x + Math.sin(h.workYaw), ped.pos.z + Math.cos(h.workYaw), dt);
            if (ped.workT === 0) ped.jobIndex = (index + 1) % h.route.length;
          } else {
            const d = stepToward(ped, target.x, target.y, target.z, h.speed, dt); speed = ped.cur;
            if (d < .2) { ped.pos.set(target.x, target.y, target.z); ped.cur = 0; speed = 0; ped.workT = h.workTime; action = h.workAction; }
          }
        } else {
          const d = stepToward(ped, h.x, h.y, h.z, 1.3, dt);
          if (d < 0.2) {
            ped.cur = 0; ped.pos.set(h.x, h.y, h.z);
            let dy = h.yaw - ped.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); ped.yaw += dy * Math.min(1, dt * 5);
            action = h.action;
          } else speed = ped.cur;
        }
        finishPed(ped, dt, dist, speed, action);
        continue;
      }

      // --- React to fast cars: step back toward the verge (away from the road) ---------
      const here = lineAt(ped, Math.max(0, Math.min(graph.lines[ped.li].length - 1, ped.idx)));
      if (!ped.dodge) {
        for (const c of cars) {
          const v = c.speed;
          if (Math.abs(v) < 4) continue;
          const dx = ped.pos.x - c.x, dz = ped.pos.z - c.z, d = Math.hypot(dx, dz);
          if (d > 8) continue;
          const closing = (dx * c.fx + dz * c.fz) * Math.sign(v) > 0;
          if (closing) {
            ped.dodge = { x: ped.pos.x + here.ox * 1.7, z: ped.pos.z + here.oz * 1.7, back: { x: ped.pos.x, z: ped.pos.z }, t: 2.2 };
            scareListeners.forEach((f) => f({ ped, car: c }));
            ped.action = null;
            break;
          }
        }
      }

      let speed = 0;
      if (ped.dodge) {
        ped.dodge.t -= dt;
        const tgt = ped.dodge.t > 0.8 ? ped.dodge : ped.dodge.back;
        stepToward(ped, tgt.x, world.terrain.getHeight(tgt.x, tgt.z) + 0.05, tgt.z, 3.2, dt);
        speed = ped.cur;
        if (ped.dodge.t <= 0) ped.dodge = null;
      } else if (ped.state === 'pause') {
        ped.timer -= dt;
        ped.cur += (0 - ped.cur) * Math.min(1, dt * 6);
        // Wave at the player if they're close (once per encounter).
        const pd = player ? Math.hypot(player.x - ped.pos.x, player.z - ped.pos.z) : 99;
        if (pd < 6 && ped.waved <= 0) { ped.action = 'wave'; ped.waved = 12; ped.timer = Math.max(ped.timer, 2.2); }
        if ((ped.action === 'wave' || ped.action === 'film') && player) faceToward(ped, player.x, player.z, dt); if (ped.lens) ped.lens.visible = ped.action === 'film';
        if (ped.timer <= 0) { ped.state = ped.detour === 'there' ? 'return' : 'walk'; ped.action = null; ped.timer = ped.rng.range(6, 16); }
      } else if (ped.state === 'detour' || ped.state === 'return') {
        const tgt = ped.state === 'detour' ? ped.detourTarget : lineAt(ped, ped.idx);
        const d = stepToward(ped, tgt.x, tgt.y, tgt.z, ped.speed * 0.9, dt);
        speed = ped.cur;
        if (d < 0.3) {
          if (ped.state === 'detour') { ped.state = 'pause'; ped.detour = 'there'; ped.action = 'look'; ped.timer = ped.rng.range(1.5, 3); }
          else { ped.state = 'walk'; ped.detour = null; }
        }
      } else {
        if (drama && ped.state === 'walk') film(ped, dt, dist);
        // --- Walk the polyline -----------------------------------------------------------
        const line = graph.lines[ped.li];
        const nextI = ped.idx + ped.dir;
        if (nextI < 0 || nextI >= line.length) { atEnd(ped); continue; }
        const tgt = line[nextI];
        const d = stepToward(ped, tgt.x, tgt.y, tgt.z, ped.flee > 0 ? 3.4 : ped.speed * (ped.wet && !ped.hasBrolly && !ped.event ? 1.7 : 1), dt); // no umbrella: hurry
        speed = ped.cur;
        if (d < 0.25) {
          ped.idx = nextI;
          if (tgt.detour && ped.rng.chance(0.12)) { ped.state = 'detour'; ped.detourTarget = tgt.detour; }
        }
        ped.timer -= dt;
        if (ped.timer <= 0 && ped.state === 'walk') {
          ped.state = 'pause';
          ped.timer = ped.rng.range(1.5, 4);
          ped.action = ped.rng.pick(['look', 'phone', null, 'look']);
        }
      }
      ped.waved -= dt;

      finishPed(ped, dt, dist, speed, ped.state === 'pause' ? ped.action : null);
    }
  }

  /** Visuals + collider (+ the dog). Animate every frame up close, every 3rd frame further out. */
  function finishPed(ped, dt, dist, speed, action, k = null) {
    if (ped.home?.route) ped.jobAction = action;
    if (ped.workTool) ped.workTool.visible = action === 'farmWork' || action === 'maintenance';
    ped.ch.root.position.copy(ped.pos);
    ped.ch.root.rotation.y = ped.yaw;
    ped.body.setNextKinematicTranslation({ x: ped.pos.x, y: ped.pos.y + (HALF + RADIUS) * ped.scale, z: ped.pos.z });
    ped.animAcc += dt;
    ped.frame++;
    if (dist < NEAR_DIST || ped.frame % 3 === 0) {
      const up = !!ped.wet && !!ped.hasBrolly && !ped.event && !ped.doll && ped.state !== 'fight' && ped.flee <= 0 && (!action || action === 'look' || action === 'bench'); if (up || ped.brolly) umbrella(ped, up);
      ped.ch.animate({ dt: ped.animAcc, speed, grounded: true, crouch: false, action, k, steer: 0, brolly: up });
      ped.animAcc = 0;
    }
    ped.dog?.update(dt, { x: ped.pos.x, y: ped.pos.y, z: ped.pos.z, yaw: ped.yaw, speed, hand: ped.ch.bones.rElbow, visible: true, near: dist < 18 });
  }

  const api = {
    peds,
    graph,
    update,
    /** Debug: count awake / waving etc. */
    onHit(f) { hitListeners.push(f); },
    shoot, punch, alarm, frighten, revive, place, sendAway, blow, brawl: null,
    onScare(f) { scareListeners.push(f); },
    stats() {
      const roles = {}; let original = 0;
      for (const p of peds) { roles[p.role] = (roles[p.role] || 0) + 1; if (p.cohort === 'original') original++; }
      return { roles, original, total: peds.length, awake: peds.filter((p) => p.ch.root.visible).length, paused: peds.filter((p) => p.state === 'pause').length, down: peds.filter((p) => p.state === 'down').length, fleeing: peds.filter((p) => p.flee > 0).length };
    },
  };
  return api;
}
