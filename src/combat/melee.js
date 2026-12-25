// Fist fighting. Left click (nothing in hand): jab, cross, hook, kick, each click in time carries the combo on; right click blocks.
// Harmz turns to the nearest person in front of the camera and steps in. Some people run, some hit back until they have had enough.
// Nobody dies from fists: at zero they are knocked out, lie there a while, get up and walk off.
import * as THREE from 'three';
import { damageCar } from './carDamage.js';
import { MELEE as C } from './meleeConfig.js';

const _p = new THREE.Vector3(), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function createMelee({ controls, combat, peds, police, army, vehicles, traffic, world, audio, puffs, hud, arsenal }) {
  const player = controls.player, ps = player.state, input = controls.input;
  const st = { step: -1, move: null, t: 0, chainT: 0, done: false, blocking: false, thrown: 0, landed: 0, knocked: 0, taken: 0, target: null };
  const seen = (o) => o.ch?.root.visible && o.state !== 'dead' && o.state !== 'down' && !o.gone;
  /** Everybody who can be hit: { ref, pos, kind }. */
  function* people() {
    for (const o of peds.peds) if (seen(o)) yield { ref: o, pos: o.pos, kind: o.role === 'cop' ? 'cop' : 'ped' };
    for (const o of police.foot.officers) if (o.state !== 'dead') yield { ref: o, pos: o.pos, kind: 'officer' };
    for (const o of world.fighters?.list || []) if (o.team === 'foe' && o.state === 'on' && o.ch.root.visible) yield { ref: o, pos: o.pos, kind: 'fighter' };
    for (const o of army.troops.list) if (!o.dead && o.pos) yield { ref: o, pos: o.pos, kind: 'soldier' };
  }
  function nearest(range, arc, yaw) {
    let best = null, bs = 1e9; const p = player.position;
    for (const v of people()) { const dx = v.pos.x - p.x, dz = v.pos.z - p.z, d = Math.hypot(dx, dz); if (d > range || Math.abs(v.pos.y - p.y) > 1.4) continue; const off = Math.abs(wrap(Math.atan2(dx, dz) - yaw)); if (off > arc && d > 0.7) continue; const s = d + off * 1.3; if (s < bs) { bs = s; best = v; best.d = d; } }
    return best;
  }
  function start() {
    st.step = st.chainT > 0 ? (st.step + 1) % C.combo.length : 0; st.move = C.combo[st.step]; st.t = 0; st.done = false; st.thrown++; st.blocking = false;
    st.target = nearest(C.lockRange, 1.4, ps.yaw); const p = player.position; ps.action = null;
    if (st.target) ps.facing = Math.atan2(st.target.pos.x - p.x, st.target.pos.z - p.z); else ps.facing = ps.yaw;
    ps.lockT = st.move.t * 0.8; const go = st.target && st.target.d < 1.0 ? 0 : C.lunge; ps.vel.set(Math.sin(ps.facing) * go, 0, Math.cos(ps.facing) * go); audio.swish?.();
  }
  function land() {
    const m = st.move, p = player.position, v = nearest(m.reach, C.arc, ps.facing);
    if (v) {
      st.landed++; const fx = Math.sin(ps.facing), fz = Math.cos(ps.facing); audio.thud(0.35 + m.dmg / 60); controls.shake(0.12 + m.push * 0.05); puffs.dust(_p.set(v.pos.x - fx * 0.2, v.pos.y + 1.45, v.pos.z - fz * 0.2), 0.35);
      if (v.kind === 'fighter') { if (world.fighters.damage(v.ref, m.dmg * 1.5, p, 1.4 + m.push * 0.35)) { st.knocked++; hud.message('Knocked out', 1.2, '#f3d27a'); } return; }
      if (v.kind === 'officer') { const down = police.foot.damage(v.ref, m.dmg); world.crimes?.report('policeDamage', p, { alwaysKnown: true, minStars: 2 }); if (down) st.knocked++; return; }
      if (v.kind === 'soldier') { army.troops.hurt(v.ref, m.dmg); world.crimes?.report('policeDamage', p, { alwaysKnown: true, minStars: 3 }); return; }
      const out = peds.punch(v.ref, m.dmg, { x: p.x, y: p.y, z: p.z, fx, fz, push: m.push }, { down: C.down, stagger: C.stagger, fights: v.kind === 'cop' || v.ref.rng.next() < C.brawler, giveUp: C.npc.giveUp, tough: C.npc.tough });
      if (v.kind === 'cop') world.crimes?.report('policeDamage', p, { alwaysKnown: true, minStars: 2 }); else if (!v.ref.punched) { v.ref.punched = true; world.crimes?.report('pedHit', p, { victim: { ref: v.ref, alive: () => v.ref.state !== 'down' } }); }
      if (out) { st.knocked++; hud.message('Knocked out', 1.2, '#f3d27a'); } return;
    }
    // Nothing but a car in the way.
    for (const list of [vehicles.cars, traffic.cars, police.cars]) for (const c of list) {
      const q = c.position || c.pos; if (c.impounded || Math.hypot(q.x - p.x, q.z - p.z) > 6) continue; const yaw = c.body?.yaw ? c.body.yaw() : Math.atan2(c.fwd.x, c.fwd.z), x = p.x + Math.sin(ps.facing) * C.carReach - q.x, z = p.z + Math.cos(ps.facing) * C.carReach - q.z, s = Math.sin(yaw), k = Math.cos(yaw);
      if (Math.abs(x * k - z * s) < c.cfg.W / 2 + 0.2 && Math.abs(x * s + z * k) < c.cfg.L / 2 + 0.2) { damageCar(c, C.carDmg); st.landed++; audio.thud(0.5); controls.shake(0.1); return; }
    }
  }
  /** Somebody hits Harmz. */
  function takeHit(from, dmg) {
    const p = player.position, facing = Math.abs(wrap(Math.atan2(from.x - p.x, from.z - p.z) - ps.facing)) < 1.4, blocked = st.blocking && facing;
    combat.damagePlayer(dmg * (blocked ? C.block : 1), 'punch'); audio.thud(blocked ? 0.2 : 0.45); controls.shake(blocked ? 0.08 : 0.3); if (!blocked) { st.taken++; ps.strike = { pose: 'hurt', k: 0, t: 0.28 }; const d = Math.hypot(p.x - from.x, p.z - from.z) || 1; ps.vel.set((p.x - from.x) / d * 2, 0, (p.z - from.z) / d * 2); }
  }
  /** One frame of a person who hits back (pedestrians.js calls this while ped.state is 'fight'). Returns { speed, action, k }. */
  function brawl(o, dt, step) {
    const N = C.npc, f = o.fight; if (f.goal) { const gx = f.goal.x - o.pos.x, gz = f.goal.z - o.pos.z; f.t += dt; if (Math.hypot(gx, gz) < 0.95 || f.t > 18) { f.arrived = true; return { speed: 0, action: null }; } step(o, f.goal.x, f.goal.z, 3.6, dt); return { speed: o.cur, action: null }; } // an angry driver on the way back to his car (traffic/roadRage.js)
    const car = f.rage && controls.mode === 'drive' ? controls.car : null, reach = N.reach + (car ? car.cfg.W / 2 + 0.25 : 0), p = car ? car.position : player.position, dx = p.x - o.pos.x, dz = p.z - o.pos.z, d = Math.hypot(dx, dz) || 1; f.t += dt; f.cd -= dt;
    if (f.t > N.giveUp || d > (f.rage ? 26 : 16) || combat.ko || controls.mode !== 'walk' && !car) { f.over = true; return { speed: 0, action: null }; }
    let dy = Math.atan2(dx, dz) - o.yaw; o.yaw += wrap(dy) * Math.min(1, dt * 9);
    if (f.swing != null) { f.swing += dt; const k = f.swing / (N.windup / 0.45); if (!f.hit && k >= 0.45) { f.hit = true; if (d < reach + 0.35) { if (car) { damageCar(car, 1.2); audio.thud(0.45); controls.shake(0.12); } else takeHit(o.pos, N.dmg * (0.8 + o.rng.next() * 0.5)); } } if (k >= 1) { f.swing = null; f.cd = N.gap[0] + o.rng.next() * (N.gap[1] - N.gap[0]); } return { speed: 0, action: f.pose, k: Math.min(1, k) }; }
    if (d > reach) { step(o, p.x, p.z, N.speed, dt); return { speed: o.cur, action: null }; }
    o.cur = 0; if (d < 0.85 && !car) { o.pos.x -= dx / d * dt * 1.5; o.pos.z -= dz / d * dt * 1.5; } if (f.cd <= 0) { f.swing = 0; f.hit = false; f.pose = o.rng.pick(['jab', 'cross', 'hook']); } return { speed: 0, action: 'guard' };
  }
  peds.brawl = brawl;
  return {
    st, takeHit, nearest, people,
    /** Called before the weapons read their input. */
    update(dt) {
      const free = controls.mode === 'walk' && !combat.ko && !world.cutscene?.active && !ps.swim && !arsenal.armed && !ps.holding && !world.peaceful && !input.locked && (ps.action == null || ps.action === 'guard') && !ps.chute;
      if (ps.strike) { ps.strike.k += dt / ps.strike.t; if (ps.strike.k >= 1) ps.strike = null; }
      if (!free) { if (st.move || ps.strike?.pose === 'block') ps.strike = null; st.move = null; st.blocking = false; ps.guard = false; return; }
      if (st.move) { st.t += dt; const k = st.t / st.move.t; ps.strike = { pose: st.move.pose, k: Math.min(1, k), t: 1e9 }; if (!st.done && k >= st.move.hit) { st.done = true; land(); } if (k >= 1) { st.move = null; st.chainT = C.chain; ps.strike = null; } }
      else st.chainT -= dt;
      if (!st.move && ps.grounded && input.pressed('Mouse0') && !input.wheelOpen) start();
      st.blocking = !st.move && input.down('Mouse2'); if (st.blocking) { ps.strike = { pose: 'block', k: 1, t: 1e9 }; const v = nearest(C.lockRange, 3.2, ps.yaw); if (v) ps.facing += wrap(Math.atan2(v.pos.x - player.position.x, v.pos.z - player.position.z) - ps.facing) * Math.min(1, dt * 10); } else if (ps.strike?.pose === 'block') ps.strike = null;
      ps.guard = !st.move && !st.blocking && peds.peds.some((o) => o.state === 'fight' && Math.hypot(o.pos.x - player.position.x, o.pos.z - player.position.z) < 6);
    },
  };
}
