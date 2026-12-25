// Friends and enemies of the story: people who find their way round walls, take aim, shoot in bursts, use their fists, get hurt and go
// down. The crew (team 'crew') gets up again; the others (team 'foe') do not. The player's bullets, fists, cars and blasts reach them too.
import * as THREE from 'three';
import { createCharacter } from '../player/character.js';
import { createGun, animateGun } from '../weapons/gunModels.js';
import { WEAPONS } from '../weapons/weaponStats.js';
import { solveArm } from '../weapons/ik.js';
import { damageCar } from '../combat/carDamage.js';
import { groups, GROUP } from '../physics/physicsWorld.js';
import { FIGHT as F } from './crewConfig.js';

const WALLS = groups(GROUP.PLAYER, GROUP.STATIC), SOLID = groups(GROUP.PLAYER, GROUP.STATIC | GROUP.CAR), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const RIGHT = new THREE.Vector3(-0.7, -1, -0.35), LEFT = new THREE.Vector3(0.7, -1, -0.35), Y = new THREE.Vector3(0, 1, 0), TRY = [0, 0.45, -0.45, 0.95, -0.95, 1.5, -1.5, 2.2, -2.2];

export function createFighters({ scene, physics, world, controls, combat, melee, audio, fx, booms }) {
  const { RAPIER } = physics, W = physics.world, list = [], st = { shots: 0, hits: 0, downed: 0, made: 0 }, a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(), xA = new THREE.Vector3(), yA = new THREE.Vector3(), m4 = new THREE.Matrix4();
  const flat = (p, q) => Math.hypot(p.x - q.x, p.z - q.z), alive = (f) => f.state === 'on' && !f.away, P = controls.player;
  const ground = (x, z, y) => (world.farLand?.inRegion?.(x, z) ? physics.groundAt(x, z) : world.terrain.driveHeight?.(x, z, y + 0.6) ?? physics.groundAt(x, z));
  /** The player as something to shoot at. */
  const you = { you: true, get pos() { return controls.mode === 'walk' ? P.position : controls.at; }, get inCar() { return controls.mode !== 'walk' ? controls.car : null; } };

  function add({ id, team = 'foe', look, x, z, y = null, yaw = 0, hp = F.goon.hp, gun = null, aim = 1, fist = F.goon.fist, action = null, name = null, wake = 0, group = 0, boss = false }) {
    const f = { id, outfit: look, name, team, group, boss, ch: createCharacter(look, { name: `fighter-${id}` }), pos: new THREE.Vector3(x, y ?? physics.groundAt(x, z), z), yaw, fixedY: y, hp, max: hp, gun: null, weapon: null, aim, fist, action, wake, awake: team === 'crew', state: 'on', away: false, speed: 0, goal: null, face: null, target: null, look: 0, seeT: 0, sees: false,
      burst: { t: 0.5 + Math.random(), left: 0 }, aimT: 0, kick: 0, swing: null, cd: 0.6, side: Math.random() < 0.5 ? 1 : -1, sideT: 0, turnT: 0, off: 0, t: 0, car: null, hold: false, onDown: null };
    f.ch.root.position.copy(f.pos); f.ch.root.rotation.y = yaw; scene.add(f.ch.root); list.push(f); st.made++;
    f.boom = { pos: () => f.pos, r: 0.4, dead: () => !alive(f), hit: (k, p, by) => { if (alive(f) && !(team === 'crew' && by === 'player')) damage(f, k, p); } }; booms?.targets.push(f.boom); if (gun) arm(f, gun); return f;
  }
  function remove(f) { const i = list.indexOf(f); if (i < 0) return; list.splice(i, 1); f.ch.limp?.drop(); f.ch.root.parent?.remove(f.ch.root); if (f.obj) scene.remove(f.obj.group); f.fade?.dispose(); const k = booms?.targets.indexOf(f.boom); if (k >= 0) booms.targets.splice(k, 1); f.state = 'gone'; }
  function arm(f, id) { if (f.gun === id) return; if (f.obj) { scene.remove(f.obj.group); f.obj = null; } f.gun = id; if (id) { f.obj = createGun(id); f.obj.group.visible = false; scene.add(f.obj.group); } }

  /** Hurt somebody. from = where it came from. True when that was the end of it. */
  function damage(f, k, from = null, push = 2, by = null) {
    if (f.state !== 'on' || f.safe) return false; f.hp -= k; f.awake = true; f.hurtT = 0.28; if (f.team === 'foe') for (const o of list) if (o.team === 'foe' && o.group === f.group) o.awake = true;
    if (f.floor && f.hp < f.floor) f.hp = f.floor; if (f.hp > 0) return false;
    if (f.team === 'foe' && f.group !== 99) st.last = { look: f.outfit, x: f.pos.x, y: f.pos.y, z: f.pos.z, gun: f.gun, by: by || 'harmz', boss: f.boss };
    f.state = 'down'; f.t = 0; f.swing = null; f.goal = null; st.downed++; if (f.obj) f.obj.group.visible = false; const p = from || f.pos, l = flat(f.pos, p) || 1;
    if (!f.car && world.dolls && f.ch.root.visible && !f.ch.limp) world.dolls.fromBlow(f.ch, (f.pos.x - p.x) / l, (f.pos.z - p.z) / l, push, 'fighter'); f.onDown?.(f); return true;
  }
  /** Back on their feet (only the crew). */
  function rise(f) { const l = f.ch.limp; if (l?.phase === 'limp') { const h = l.hips, r = l.rise(ground(h.x, h.z, h.y) + 0.02); f.pos.set(r.x, r.y, r.z); f.yaw = r.yaw; } f.state = 'on'; f.hp = f.max; f.t = 0; }

  const clear = (p, q, h = 1.35) => { a.set(p.x, p.y + h, p.z); b.set(q.x, q.y + 1.2, q.z); d.subVectors(b, a); const l = d.length(); if (l < 0.6) return true; const t = W.castRay(new RAPIER.Ray(a, d.divideScalar(l)), l, true, undefined, WALLS); return !t || t.timeOfImpact > l - 0.5; };
  /** Walk towards a place, round whatever stands in the way. Returns the distance left. */
  function step(f, x, z, v, dt, stop = 0.3) {
    const dx = x - f.pos.x, dz = z - f.pos.z, l = Math.hypot(dx, dz); if (l <= stop) { f.speed = 0; f.off = 0; return l; }
    const want = Math.atan2(dx, dz);
    if ((f.turnT -= dt) <= 0) { // look where there is room, and keep going round the same side
      f.turnT = 0.1; const reach = Math.min(F.probe, l), s = f.off < 0 ? -1 : 1; let best = null;
      for (const o of TRY) { const w = want + o * s; a.set(f.pos.x, f.pos.y + 0.55, f.pos.z); d.set(Math.sin(w), 0, Math.cos(w)); const t = W.castRay(new RAPIER.Ray(a, d), reach, true, undefined, SOLID); if (!t || t.timeOfImpact > reach - 0.05) { if (ground(f.pos.x + d.x, f.pos.z + d.z, f.pos.y) - f.pos.y < 0.9) { best = o * s; break; } } }
      if (best === null) { // boxed in: take the longest way out for a moment, whatever direction that is; out of a wall if they got into one
        let bt = 0; for (let k = 0; k < 12; k++) { const w = k * 0.5236; a.set(f.pos.x, f.pos.y + 0.55, f.pos.z); d.set(Math.sin(w), 0, Math.cos(w)); const t = W.castRay(new RAPIER.Ray(a, d), 5, true, undefined, SOLID)?.timeOfImpact ?? 5; if (t > bt && ground(f.pos.x + d.x * Math.min(1, t), f.pos.z + d.z * Math.min(1, t), f.pos.y) - f.pos.y < 0.9) { bt = t; best = w; } }
        if (bt > 0.6) { f.off = wrap(best - want); f.shut = false; f.turnT = Math.min(0.9, (bt - 0.35) / v); }
        else { a.set(f.pos.x, f.pos.y + 0.55, f.pos.z); const h = W.projectPoint(a, false, undefined, SOLID); if (h) { const s = h.isInside ? 1 : -1, x = (h.point.x - a.x) * s, z = (h.point.z - a.z) * s, l2 = Math.hypot(x, z) || 1; f.pos.x += x / l2 * 0.12; f.pos.z += z / l2 * 0.12; } f.shut = true; }
      } else { f.off = best; f.shut = false; }
    }
    const w = want + f.off, s = f.shut ? 0 : Math.min(v * dt, Math.max(0, l - stop * 0.5)); f.pos.x += Math.sin(w) * s; f.pos.z += Math.cos(w) * s; f.speed = f.shut ? 0 : v; f.yaw += wrap(w - f.yaw) * Math.min(1, dt * F.turn); return l;
  }
  /** Two people do not stand in the same place. */
  function spread(f, dt) { for (const o of list) if (o !== f && o.state === 'on' && !o.car && !o.away) apart(f, o.pos, 0.75, dt); if (controls.mode === 'walk') apart(f, P.position, 0.7, dt); }
  function apart(f, q, r, dt) { const dx = f.pos.x - q.x, dz = f.pos.z - q.z, l = Math.hypot(dx, dz); if (l > r || Math.abs(f.pos.y - q.y) > 1.5) return; const k = (r - l) * Math.min(1, dt * 8); f.pos.x += (l > 0.01 ? dx / l : f.side) * k; f.pos.z += (l > 0.01 ? dz / l : 0.3) * k; }

  function pick(f) { // whoever is closest and can be seen
    let best = null, bs = 1e9; const near = (t, pos) => { const l = flat(f.pos, pos); if (l > F.see || Math.abs(pos.y - f.pos.y) > 9) return; const s = l + (clear(f.pos, pos) ? 0 : 22) + (t === f.target ? -4 : 0); if (s < bs) { bs = s; best = t; } };
    for (const o of list) if (o !== f && o.team !== f.team && alive(o) && (f.team === 'foe' || o.awake)) near(o, o.pos);
    if (f.team === 'foe' && !combat.ko && !world.cutscene?.active) near(you, you.pos);
    if (f.team === 'crew' && !best && (world.wanted?.stars || 0) >= 3) for (const o of world.police?.foot.officers || []) if (o.state !== 'dead') near(o, o.pos);
    return best;
  }
  function shoot(f, T) {
    const pos = T.pos, l = Math.max(1, f.pos.distanceTo(pos)); st.shots++;
    if (f.car) { const c = f.car, y = c.body.yaw(), s = Math.sign(f.seat[0]) || 1; a.set(c.position.x + Math.cos(y) * s * (c.cfg.W / 2 + 0.2), c.position.y + 1.15, c.position.z - Math.sin(y) * s * (c.cfg.W / 2 + 0.2)); }
    else { f.obj.group.updateMatrixWorld(true); a.set(...f.obj.spec.muzzle).applyMatrix4(f.obj.group.matrixWorld); }
    b.set(pos.x, pos.y + (T.you && T.inCar ? 0.8 : 1.15), pos.z); d.subVectors(b, a).normalize(); f.kick = 1; fx.muzzle(a, d, { light: false, scale: 0.9 });
    audio.gunshot(WEAPONS[f.gun].sound, Math.pow(Math.max(0, 1 - flat(f.pos, controls.focus()) / 140), 1.5) * 0.9);
    const v = T.you ? (T.inCar ? Math.abs(T.inCar.body?.state.speed || 0) : P.state.speed || 0) : T.speed || 0, chance = F.acc * f.aim * Math.min(1.35, Math.pow(10 / Math.max(5, l), 0.75)) / (1 + v / 9), dmg = F.dmg[f.gun];
    if (Math.random() < chance || T.vehicle) {
      st.hits++; if (Math.random() < 0.6) fx.tracer(a, b);
      if (T.vehicle) { damageCar(T.vehicle, dmg * 0.4); fx.impact(b, n.copy(d).negate(), 'car'); return; }
      if (T.you) { if (T.inCar) { damageCar(T.inCar, dmg * 0.5); fx.impact(b, n.copy(d).negate(), 'car'); } else combat.damagePlayer(dmg * F.toPlayer, 'bullet'); }
      else if (T.ch && T.team) { damage(T, dmg, f.pos, 2, f.id); fx.impact(b, n.copy(d).negate(), 'body'); } else if (T.ch) world.police.foot.damage(T, dmg); return;
    }
    b.x += (Math.random() - 0.5) * 2.6; b.z += (Math.random() - 0.5) * 2.6; b.y -= Math.random() * 1.2; d.subVectors(b, a).normalize(); const h = W.castRayAndGetNormal(new RAPIER.Ray(a, d), 80, true, undefined, WALLS);
    if (h) { b.copy(a).addScaledVector(d, h.timeOfImpact); fx.impact(b, n.set(h.normal.x, h.normal.y, h.normal.z), h.collider.shape.type === RAPIER.ShapeType.HeightField ? 'terrain' : 'wall'); if (Math.random() < 0.35) fx.tracer(a, b); }
  }
  /** Fight: with the gun if there is one, else up close. True while busy with it. */
  function fight(f, dt) {
    if ((f.look -= dt) <= 0) { f.look = 0.3 + Math.random() * 0.2; f.target = pick(f); if (f.target) f.sees = clear(f.pos, f.target.pos); } const T = f.target; if (!T || T !== you && T.state !== 'on' && T.state !== 'approach' && T.state !== 'hold' && T.state !== 'exit') { f.target = null; f.aimT = Math.max(0, f.aimT - dt); return false; }
    const l = flat(f.pos, T.pos), v = f.team === 'crew' ? 6.2 : F.goon.run, facing = () => { f.yaw += wrap(Math.atan2(T.pos.x - f.pos.x, T.pos.z - f.pos.z) - f.yaw) * Math.min(1, dt * F.turn); };
    if (f.gun && !f.fists) {
      const range = F.range[f.gun], can = f.sees && l < range && !f.quiet;
      if (!f.car) {
        if (l > range * 0.8 || !f.sees) { if (!f.hold) step(f, T.pos.x, T.pos.z, v, dt, f.sees ? 4 : 0.6); else f.speed = 0; }
        else { // keep moving sideways a little, not too close, not too far
          if ((f.sideT -= dt) <= 0) { f.sideT = 1.4 + Math.random() * 2; f.side = Math.random() < 0.4 ? 0 : Math.random() < 0.5 ? 1 : -1; } const k = l < F.keep[0] ? -1 : l > F.keep[1] ? 0.7 : 0, w = Math.atan2(T.pos.x - f.pos.x, T.pos.z - f.pos.z), x = Math.sin(w) * k + Math.cos(w) * f.side * 0.8, z = Math.cos(w) * k - Math.sin(w) * f.side * 0.8;
          if (!f.hold && (x || z)) step(f, f.pos.x + x * 3, f.pos.z + z * 3, F.goon.walk, dt); else f.speed = 0; facing();
        }
      }
      f.aimT = can ? 0.7 : Math.max(0, f.aimT - dt); if (can) { b.set(T.pos.x, T.pos.y + 1.15, T.pos.z); (f.at ??= new THREE.Vector3()).copy(b); }
      const [k, gap, rest] = F.burst[f.gun], B = f.burst; B.t -= dt; if (!can) B.left = 0; else if (B.t <= 0 && f.aimT > 0.2) { if (B.left <= 0) B.left = k; B.left--; B.t = B.left > 0 ? gap : rest * (0.75 + Math.random() * 0.6); shoot(f, T); } return true;
    }
    if (f.car) return false; f.cd -= dt; const R = F.punch.reach; facing();
    if (T.you && T.inCar) { f.speed = 0; if (l < 3.2 && f.cd <= 0) { f.cd = 1.1; damageCar(T.inCar, 1.5); audio.thud(0.4); } else if (l > 3) step(f, T.pos.x, T.pos.z, v, dt, 2.4); return true; }
    if (f.swing != null) { f.speed = 0; f.swing += dt / F.punch.wind; if (!f.landed && f.swing > 0.45) { f.landed = true; if (l < R + 0.4) { if (T.you) melee.takeHit(f.pos, f.fist); else if (T.team) { damage(T, f.fist, f.pos, 1.6, f.id); audio.thud(0.35 * Math.max(0, 1 - flat(f.pos, controls.focus()) / 30)); } else world.police.foot.damage(T, f.fist); } } if (f.swing >= 1) { f.swing = null; f.cd = F.punch.gap[0] + Math.random() * (F.punch.gap[1] - F.punch.gap[0]); } return true; }
    if (l > R) { step(f, T.pos.x, T.pos.z, v, dt, R * 0.8); return true; } f.speed = 0; if (f.cd <= 0) { f.swing = 0; f.landed = false; f.pose = ['jab', 'cross', 'hook'][Math.floor(Math.random() * 3)]; } return true;
  }
  /** The gun in their hands: up when aiming, down otherwise. */
  function carry(f) {
    const g = f.obj, B = f.ch.bones; if (!g) return; const show = f.state === 'on' && !f.car && !f.away && !f.fists && f.ch.root.visible && (f.aimT > 0 || f.target || f.drawn); g.group.visible = show; if (!show) return;
    const long = WEAPONS[f.gun].long, up = f.aimT > 0 && f.at; if (long) B.torso.rotation.y -= 0.45; f.ch.root.updateMatrixWorld(true);
    const p = long ? (up ? [-0.11, 0.54, 0.13] : [-0.12, 0.4, 0.12]) : (up ? [-0.07, 0.56, 0.44] : [-0.2, 0.26, 0.24]); a.set(...p); B.hips.localToWorld(a); if (up) d.subVectors(f.at, a).normalize(); else d.set(0, -Math.sin(long ? 0.35 : 0.75), Math.cos(long ? 0.35 : 0.75)).applyQuaternion(f.ch.root.quaternion);
    xA.crossVectors(Y, d).normalize(); yA.crossVectors(d, xA); g.group.quaternion.setFromRotationMatrix(m4.makeBasis(xA, yA, d)); g.group.position.copy(a); g.group.updateMatrixWorld(true); solveArm(B.rShoulder, B.rElbow, a, RIGHT);
    if (long) solveArm(B.lShoulder, B.lElbow, b.set(...g.spec.fore).applyMatrix4(g.group.matrixWorld), LEFT); else if (up) solveArm(B.lShoulder, B.lElbow, b.set(0.035, -0.02, 0.005).applyMatrix4(g.group.matrixWorld), LEFT); animateGun(g, { kick: f.kick });
  }

  return {
    list, st, add, remove, arm, /** One shot at something that is not a person: { pos, speed, vehicle }. */ shootAt(f, T) { if (f.state === 'on' && f.gun) shoot(f, T); }, damage, rise, step, clear, ground, you, alive,
    /** For the films: fire at a point without hurting anybody. */ flash(f, to) { if (!f.obj) return; f.aimT = 0.8; f.drawn = true; (f.at ??= new THREE.Vector3()).copy(to); if (!f.obj.group.visible) return; f.obj.group.updateMatrixWorld(true); a.set(...f.obj.spec.muzzle).applyMatrix4(f.obj.group.matrixWorld); b.copy(to).add(n.set((Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 1.6)); d.subVectors(b, a).normalize(); f.kick = 1; fx.muzzle(a, d, { light: true, scale: 1.2 }); if (Math.random() < 0.6) fx.tracer(a, b); audio.gunshot(WEAPONS[f.gun].sound, 0.8); },
    foes: (group = null) => list.filter((f) => f.team === 'foe' && f.state === 'on' && (group == null || f.group === group)),
    clearFoes() { for (const f of [...list]) if (f.team === 'foe') remove(f); },
    /** cars = what is driving about (they knock people over). think(f, dt) moves those of the crew who are not fighting. */
    update(dt, cars, think) {
      if (dt <= 0) return; const eye = controls.focus();
      for (const f of [...list]) {
        f.t += dt; f.kick = Math.max(0, f.kick - dt * 9); f.hurtT = Math.max(0, (f.hurtT || 0) - dt); const root = f.ch.root;
        if (f.state === 'down') {
          root.visible = !f.away && flat(f.pos, eye) < 170; if (f.obj) f.obj.group.visible = false; const l = f.ch.limp; f.ch.animate({ dt, speed: 0, grounded: true, crouch: false, action: 'dead', steer: 0 }); if (l?.phase === 'limp' && l.hips) { f.pos.x = l.hips.x; f.pos.z = l.hips.z; f.pos.y = ground(f.pos.x, f.pos.z, f.pos.y); } else { root.position.copy(f.pos); root.rotation.set(0, f.yaw, 0); }
          if (f.team === 'crew') { if (!f.stay && f.t > F.up && (!l || l.still || f.t > F.up + 3)) rise(f); } else if (f.t > F.lie) { if (!f.fade) { f.fade = f.ch.mesh.material.clone(); f.fade.transparent = true; f.ch.mesh.material = f.fade; f.ch.mesh.castShadow = false; } f.fade.opacity = Math.max(0, 1 - (f.t - F.lie) / F.fade); if (f.t > F.lie + F.fade) remove(f); } continue;
        }
        if (f.away) { root.visible = false; if (f.obj) f.obj.group.visible = false; f.target = null; think?.(f, dt); continue; }
        const far = flat(f.pos, eye); if (f.car) { const q = f.car.position; f.pos.set(q.x, q.y, q.z); }
        if (f.team === 'foe') {
          if (!f.awake && f.wake && (flat(f.pos, you.pos) < f.wake || list.some((o) => o.team === 'crew' && alive(o) && flat(o.pos, f.pos) < f.wake)) && clear(f.pos, you.pos)) for (const o of list) if (o.team === 'foe' && o.group === f.group) o.awake = true;
          for (const c of cars) if (Math.abs(c.speed) > 5 && Math.hypot(c.x - f.pos.x, c.z - f.pos.z) < c.len / 2 + 0.8 && Math.abs((f.pos.x - c.x) * c.fz - (f.pos.z - c.z) * c.fx) < c.w / 2 + 0.4) { damage(f, 999, { x: f.pos.x - c.fx * Math.sign(c.speed), z: f.pos.z - c.fz * Math.sign(c.speed) }, Math.min(9, Math.abs(c.speed) * 0.6)); break; } if (f.state !== 'on') continue;
        }
        const busy = f.awake && !f.calm && far < 220 && fight(f, dt); if (!busy) { f.swing = null; if (f.goal) { const l = step(f, f.goal.x, f.goal.z, f.goal.v || F.goon.walk, dt, f.goal.r || 0.4); if (l <= (f.goal.r || 0.4)) { const g = f.goal; f.goal = null; g.done?.(f); } } else if (think && f.team === 'crew') think(f, dt); else f.speed = 0; if (!f.goal && f.speed === 0 && f.face != null) f.yaw += wrap(f.face - f.yaw) * Math.min(1, dt * 6); }
        if (!f.car) { spread(f, dt); const g = f.fixedY ?? ground(f.pos.x, f.pos.z, f.pos.y); f.pos.y += (g - f.pos.y) * Math.min(1, dt * 14); root.position.copy(f.pos); root.rotation.set(0, f.yaw, 0); root.visible = far < 170; }
        const act = f.car ? 'seated' : f.hurtT > 0 && !f.gun ? 'hurt' : f.swing != null ? f.pose : f.gait ? null : busy && (!f.gun || f.fists) && f.speed < 0.2 ? 'guard' : f.speed > 0.2 ? null : f.action;
        if (root.visible) { f.ch.animate({ dt, speed: f.car ? 0 : f.gait || f.speed, grounded: true, crouch: false, action: act, steer: 0, k: f.swing != null ? Math.min(1, f.swing) : f.hurtT > 0 ? 1 - f.hurtT / 0.28 : null }); carry(f); } else if (f.obj) f.obj.group.visible = false;
      }
    },
  };
}
