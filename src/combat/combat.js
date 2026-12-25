// Combat/damage orchestrator: player health (car impacts, falls, being hit by cars, regen,
// knock-out -> hospital respawn -$200), car damage for every car, breakable props, people
// knocked down by cars. Emits events (pedHit, propBroken, policeDamaged) for the wanted system.
import * as THREE from 'three';
import { dentCar } from '../vehicles/dents.js';
import { damageCar, repairCar, updateCarDamage, BURN_TIME } from './carDamage.js';
import { DAMAGE, WRECK, THROW, impactDamage, propDamage } from './damageConfig.js';

const REGEN_DELAY = 20, REGEN_RATE = 0.5;

export const KO_TIME = 4.5;

export function createCombat({ dolls = null, controls, vehicles, traffic, peds, breakables, particles, audio, wallet, hud, spawns, world, cutscene = null }) {
  const st = { armour: 0, hp: 100, lastHit: -999, t: 0, ko: false, koT: 0, airTop: null, hitCd: 0, burn: null, blocked: 0 };
  /** In (or getting into / out of) any vehicle: the car soaks all damage, never the player. */
  const inVehicle = () => controls.mode === 'drive' || controls.mode === 'enter' || controls.mode === 'exit' || controls.mode === 'pilot' || controls.mode === 'board';
  const listeners = {};
  const emit = (e, d) => (listeners[e] || []).forEach((f) => f(d));
  const allCars = () => [...vehicles.cars, ...traffic.cars, ...(world.police ? world.police.cars : [])];
  const heroCar = () => vehicles.cars.find((c) => c.hero);
  // Damage log (debug API + F3): the last 30 crash events, and the last 30 velocity jumps that were
  // NOT treated as crashes (no solid contact / ground / upward normal) for diagnosing phantom hits.
  const damageLog = [], ignoredLog = [];
  const ring = (arr, e) => { arr.push(e); if (arr.length > 30) arr.shift(); };
  const physics = world.physics;
  /** Best solid, non-ground contact of car c right now: { other, tag, normal } or a reason string. */
  function solidContact(c) {
    if (!physics) return { tag: 'n/a', normal: [0, 0, 0] };
    let best = null, reason = 'no contact';
    for (const col of c.body.colliders) {
      physics.world.contactPairsWith(col, (other) => {
        const t = physics.tagOf(other.handle);
        physics.world.contactPair(col, other, (m, flipped) => {
          if (!m.numContacts()) return;
          const n = m.normal(), s = flipped ? -1 : 1, nx = n.x * s, ny = n.y * s, nz = n.z * s;
          if (t.type === 'terrain' || t.type === 'road' || t.type === 'curb') { reason = 'ground'; return; }
          if (Math.abs(ny) > 0.6) { reason = `upward normal (${t.type})`; return; }
          if (!best) best = { other, tag: `${t.type}:${t.owner}`, normal: [+nx.toFixed(2), +ny.toFixed(2), +nz.toFixed(2)], at: m.numSolverContacts() ? m.solverContactPoint(0) : null };
        });
      });
    }
    return best || reason;
  }

  function damagePlayer(n, why = '') {
    if (st.ko || n <= 0) return;
    if (inVehicle()) { st.blocked += n; return; }
    if (st.armour > 0 && why !== 'fall') { const a = Math.min(st.armour, n * DAMAGE.armour.share); st.armour -= a; n -= a; }
    st.hp = Math.max(0, st.hp - n);
    st.lastHit = st.t;
    if (st.hp <= 0) knockOut(why);
  }

  /** Nothing holds you on a bike: a hard crash sends you over the bars at the speed you had. */
  function throwRider(c, v, speed) {
    const p = c.position, yaw = c.body.yaw(), l = Math.hypot(v.x, v.z) || 1, ch = controls.player.character; controls.respawnAt({ x: p.x + v.x / l * 0.5, y: p.y + 0.55, z: p.z + v.z / l * 0.5 }, yaw); ch.root.visible = true;
    dolls.start(ch, { vel: { x: v.x * 0.8, y: 2.6 + speed * 0.09, z: v.z * 0.8 }, spin: { x: v.z / l * 5, y: (Math.random() - 0.5) * 3, z: -v.x / l * 5 }, tag: 'player' }); st.tumble = { t: 0 }; damagePlayer(Math.min(THROW.most, (speed - THROW.from) * THROW.hurt + 6), 'fall');
  }

  function knockOut() {
    st.ko = true; st.koT = 0;
    if (!cutscene) { hud.fade(true); return; }
    // Slow-mo collapse, camera rises + orbits, desaturated: KNOCKED OUT -> hospital.
    const ps = controls.player.state;
    ps.action = 'collapse'; ps.lockT = 99;
    if (dolls && controls.player.character.root.visible) { const v = ps.vel || { x: 0, z: 0 }, l = Math.hypot(v.x, v.z), f = l > 0.5 ? [v.x / l, v.z / l] : [-Math.sin(ps.facing), -Math.cos(ps.facing)]; dolls.fromBlow(controls.player.character, f[0], f[1], Math.min(9, 2 + l), 'player'); }
    cutscene.play('ko', { dur: KO_TIME, timeScale: 0.22, title: 'WASTED', sub: 'Hospital bill  -$200', color: '#c9302a', desat: true, focus: () => { const h = controls.player.character.limp?.hips; return h ? new THREE.Vector3(h.x, h.y - 0.6, h.z) : controls.player.position; }, startAngle: ps.facing + 2.4, onEnd: respawn });
  }

  function respawn() {
    controls.player.character.limp?.drop(); const sp = spawns.hospital();
    controls.respawnAt(sp.position, sp.yaw);
    wallet.add(-200);
    st.hp = 100; st.armour = 0; st.ko = false; st.lastHit = st.t;
    controls.player.state.action = null; controls.player.state.lockT = 0;
    hud.fade(false);
    if (!cutscene) hud.message('KNOCKED OUT  -$200', 3);
    restoreHeroCar();
    emit('respawn', { reason: 'ko' });
  }

  /** Wrecked hero car comes back in 62's driveway at the next respawn. */
  function restoreHeroCar() {
    const h = heroCar();
    if (!h || !h.dead) return;
    repairCar(h);
    const s = h.spawn;
    h.body.teleport(s.x, world.terrain.getHeight(s.x, s.z), s.z, s.yaw);
  }

  return {
    get hp() { return st.hp; },
    get ko() { return st.ko; },
    get burning() { return st.burn; },
    damageLog, ignoredLog,
    /** F3 line for the last damage event. */
    lastDamageText() { const e = damageLog[damageLog.length - 1]; return e ? `DMG ${e.dmg}% ${e.tag} n=(${e.normal.join(',')}) at ${e.kmh} km/h` : 'DMG none'; },
    get state() { return st; },
    /** Off your feet (a blast): d = away from it, k 0..1. */
    thrown(d, k) { const ch = controls.player.character; if (!dolls || st.ko || st.tumble || !ch.root.visible) return; const l = Math.hypot(d.x, d.z) || 1; dolls.start(ch, { vel: { x: d.x / l * 8 * k, y: 2.5 + 4 * k, z: d.z / l * 8 * k }, spin: { x: d.z / l * 6 * k, y: 0, z: -d.x / l * 6 * k }, tag: 'player' }); st.tumble = { t: 0 }; },
    damagePlayer, respawn, restoreHeroCar, damageCar, repairCar,
    /** Out cold whatever the health was (plane crash). */
    knockOut() { if (!st.ko) { st.hp = 0; st.lastHit = st.t; knockOut(); } },
    on(e, f) { (listeners[e] = listeners[e] || []).push(f); },
    emit,
    setHp(v) { st.hp = v; },
    get armour() { return st.armour; },
    setArmour(v) { st.armour = Math.max(0, Math.min(DAMAGE.armour.max, v)); },

    update(dt) {
      st.t += dt;
      st.hitCd -= dt;
      if (st.ko) { st.koT += dt; if (!cutscene && st.koT > 1.1) respawn(); return; }
      const mode = controls.mode, active = mode === 'drive' ? controls.car : null;

      // --- Destroyed car: burns ~5 s; F gets out any time, else ejected with a stumble ---------
      if (active && active.dead && (!st.burn || st.burn.car !== active)) {
        st.burn = { car: active, t: active.dmg?.burnT || 0 };
        hud.message('Car on fire - get out!', BURN_TIME, '#ff8a3a');
        emit('carOnFire', { car: active });
      }
      if (st.burn) {
        st.burn.t += dt;
        if (mode !== 'drive' || controls.car !== st.burn.car) st.burn = null;
        else if (st.burn.t >= BURN_TIME) { controls.eject?.(); st.burn = null; }
      }

      // --- Car impacts: every Rapier car (player, parked) -----------------------------------
      // One damage event per collision: open a short window at the first hard impact, take
      // the peak impact speed over it, apply once, then a cooldown (see damageConfig.js).
      for (const c of vehicles.cars) {
        const dv = c.body.impactDv || 0;
        c.body.impactDv = 0;
        const k = c.crash || (c.crash = { open: false, t: 0, peak: 0, cd: 0, events: 0, last: 0, other: null, rel: 0, prev: { x: 0, y: 0, z: 0 } });
        k.cd -= dt;
        if (k.cd > 0 && dv >= DAMAGE.minSpeed * 0.5) k.cd = DAMAGE.cooldown; // still grinding along: same collision
        if (!k.open && k.cd <= 0 && dv >= DAMAGE.minSpeed) {
          k.open = true; k.t = 0; k.v0 = { ...k.prev }; k.peak = 0; k.contact = null; k.reason = 'no contact';
          // Another car right here? Then it's car-vs-car: relative speed, half damage.
          const p = c.position;
          k.other = null; let bd = DAMAGE.carNear;
          for (const o of allCars()) {
            if (o === c || o.impounded) continue;
            const q = o.position || o.pos, d = Math.hypot(q.x - p.x, q.z - p.z);
            if (d < bd) { bd = d; k.other = o; }
          }
          if (k.other) {
            const o = k.other, ov = o.crash?.prev || (o.body?.body ? o.body.body.linvel() : { x: o.fwd.x * o.v, y: 0, z: o.fwd.z * o.v }); // pre-impact velocity of the other car
            k.rel = Math.hypot(k.prev.x - ov.x, k.prev.z - ov.z);
          }
        }
        if (k.open) {
          k.peak = Math.max(k.peak, dv);
          k.t += dt;
          if (!k.contact) { const sc = solidContact(c); if (typeof sc === 'string') k.reason = sc; else k.contact = sc; }
          if (k.t >= DAMAGE.window && !k.contact) {
            // A velocity jump with no solid side contact (ground, landing, boost cut...): never a crash.
            k.open = false;
            ring(ignoredLog, { t: +st.t.toFixed(2), car: c.type, dv: +k.peak.toFixed(2), kmh: +(Math.abs(c.body.state.speed) * 3.6).toFixed(0), reason: k.reason, pos: [c.position.x, c.position.y, c.position.z].map((q) => +q.toFixed(1)) });
          }
          if (k.t >= DAMAGE.window && k.open) {
            k.open = false; k.cd = DAMAGE.cooldown; k.events++;
            const carHit = !!k.other, speed = carHit ? Math.max(DAMAGE.minSpeed, Math.min(k.rel || k.peak, k.peak * 2)) : k.peak;
            const dmg = impactDamage(speed, carHit ? DAMAGE.carVsCar : 1);
            k.last = dmg;
            damageCar(c, dmg); { const N = k.contact.normal, hard = Math.min(1, Math.max(0, (speed - 4) / 20)); dentCar(c, { x: -N[0], y: 0, z: -N[2] }, k.contact.at, hard, !carHit); if (carHit) dentCar(k.other, { x: N[0], y: 0, z: N[2] }, k.contact.at, hard); }
            ring(damageLog, { t: +st.t.toFixed(2), car: c.type, player: c === active, dmg: +dmg.toFixed(2), speed: +speed.toFixed(1), dv: +k.peak.toFixed(2), kmh: +(Math.abs(c.body.state.speed) * 3.6).toFixed(0), normal: k.contact.normal, tag: k.contact.tag, pos: [c.position.x, c.position.y, c.position.z].map((q) => +q.toFixed(1)) });
            if (carHit && c === active) emit('carHit', { car: k.other, speed });
            if (carHit && !k.other.body?.body) { damageCar(k.other, dmg); if (k.other.isPolice && c === active) emit('policeDamaged', { car: k.other }); }
            if (c === active && c.cfg.pose === 'moto' && speed > THROW.from && dolls && controls.mode === 'drive') throwRider(c, k.v0, speed);
            if (c === active) { audio.crash(Math.min(1, (speed - 3) / 18)); c.crashShake = Math.min(1, 0.25 + dmg / 8); controls.chase.shake?.(Math.min(0.8, dmg / 10)); }
          }
        }
        const v = c.body.body.linvel(); k.prev.x = v.x; k.prev.y = v.y; k.prev.z = v.z;
      }

      // --- Breakables: the driven car (and anything else fast) ------------------------------
      for (const c of [...vehicles.cars.filter((v) => Math.abs(v.body.state.speed) > 2)]) {
        const p = c.position, f = c.body.forward();
        const broken = breakables.hitTest({ x: p.x, z: p.z, fx: f.x, fz: f.z, speed: c.body.state.speed, halfLen: c.cfg.L / 2, halfW: c.cfg.W / 2 });
        for (const it of broken) {
          const v = c.body.body.linvel();
          c.body.body.setLinvel({ x: v.x * 0.82, y: v.y, z: v.z * 0.82 }, true); // lose some speed ploughing through
          { const pd = propDamage(it.set, c.body.state.speed); damageCar(c, pd); const sg = Math.sign(c.body.state.speed) || 1; dentCar(c, { x: -f.x * sg, y: 0, z: -f.z * sg }, { x: it.x, y: it.y + 0.5, z: it.z }, Math.min(0.5, 0.08 + it.set.carDamage / 60)); ring(damageLog, { t: +st.t.toFixed(2), car: c.type, player: c === active, dmg: +pd.toFixed(2), speed: +Math.abs(c.body.state.speed).toFixed(1), dv: 0, kmh: +(Math.abs(c.body.state.speed) * 3.6).toFixed(0), normal: [0, 0, 0], tag: `breakable:${it.set.name}`, pos: [it.x, it.y, it.z].map((q) => +q.toFixed(1)) }); }
          if (it.set.sparks) particles.sparks(new THREE.Vector3(it.x, it.y + it.set.h * 0.85, it.z));
          audio.snap();
          if (c === active) {
            audio.crash(Math.min(1, it.set.carDamage / 30));
          }
          emit('propBroken', { item: it, byPlayer: c === active, x: it.x, z: it.z });
        }
      }

      // --- Tumbling after a car hit you: the walker follows the body, then gets up where it lies -------
      if (st.tumble) {
        const pl = controls.player, d = pl.character.limp, T = st.tumble; T.t += dt; pl.state.lockT = Math.max(pl.state.lockT, 0.15);
        const moved = T.at && Math.hypot(pl.position.x - T.at.x, pl.position.z - T.at.z) > 2.5; // somebody put him elsewhere (a mission, a respawn): that wins
        if (!d || st.ko || controls.mode !== 'walk' || moved) { if (d && !st.ko) d.drop(); st.tumble = null; }
        else if (d.phase === 'limp') { const h = d.hips, g = world.physics.groundAt(h.x, h.z), y = Math.max(g, h.y - 0.9), yaw = pl.state.yaw; pl.teleport({ x: h.x, y: Math.abs(h.y - g) < 1.6 ? g : y, z: h.z }, yaw); if (T.t > 1.1 && (d.still || T.t > 3.6)) { const r = d.rise(pl.position.y + 0.02), keep = pl.state.yaw; pl.teleport({ x: r.x, y: pl.position.y, z: r.z }, r.yaw); pl.state.yaw = keep; } T.at = { x: pl.position.x, z: pl.position.z }; }
        st.airTop = null;
      }
      // --- The car you drive runs into officers on foot ---------------------------------------------
      if (active && Math.abs(active.body.state.speed) > 6) for (const o of [...(world.police?.foot.officers || [])]) {
        if (o.state === 'dead' || o.cutscene) continue; const p = active.position, f = active.body.forward(), dx = o.pos.x - p.x, dz = o.pos.z - p.z, ahead = Math.abs(dx * f.x + dz * f.z), lat = Math.abs(dx * f.z - dz * f.x), v = active.body.state.speed;
        if (ahead < active.cfg.L / 2 + 0.4 + Math.abs(v) * 0.06 && lat < active.cfg.W / 2 + 0.3) { dolls?.fromCar(o.ch, { fx: f.x, fz: f.z, speed: v }, 'officer'); world.police.foot.damage(o, 999); audio.crash(0.35); world.crimes?.report('policeDamage', o.pos, { alwaysKnown: true, minStars: 3 }); }
      }

      // --- On foot: falls and being hit by moving cars -----------------------------------------
      if (mode === 'walk' && !controls.player.state.riding) { // (a taxi passenger is safe)
        const pl = controls.player, ps = pl.state, pos = pl.position;
        if (ps.moved) { ps.moved = false; st.airTop = null; }
        if (!ps.grounded && ps.chute?.open > 0.5) st.airTop = pos.y; // hanging under a parachute
        else if (!ps.grounded) st.airTop = Math.max(st.airTop ?? pos.y, pos.y);
        else if (st.airTop != null) { const drop = st.airTop - pos.y; st.airTop = null; if (drop > 4) damagePlayer((drop - 4) * 12, 'fall'); }
        if (st.hitCd <= 0) {
          for (const c of allCars()) {
            const p = c.position, v = c.body?.state ? c.body.state.speed : c.v;
            if (Math.abs(v) < 4) continue;
            const f = c.body?.state ? c.body.forward() : c.fwd;
            const dx = pos.x - p.x, dz = pos.z - p.z;
            const ahead = Math.abs(dx * f.x + dz * f.z), lat = Math.abs(dx * f.z - dz * f.x);
            if (ahead < c.cfg.L / 2 + 0.45 && lat < c.cfg.W / 2 + 0.4 && Math.abs(pos.y - p.y) < 2) {
              damagePlayer(Math.abs(v) * 2.2, 'hit');
              if (dolls && !st.ko && !st.tumble && Math.abs(v) > 5.5 && pl.character.root.visible) { dolls.fromCar(pl.character, { fx: f.x, fz: f.z, speed: v }, 'player'); st.tumble = { t: 0, up: false }; } // over the bonnet, then back on your feet
              ps.vel.set(f.x * Math.sign(v) * 6, 0, f.z * Math.sign(v) * 6); // knocked back
              st.hitCd = 1;
              audio.crash(0.4);
              break;
            }
          }
        }
      }

      // --- Regen + damage visuals ---------------------------------------------------------------
      if (st.t - st.lastHit > REGEN_DELAY) st.hp = Math.min(100, st.hp + REGEN_RATE * dt);
      for (const c of allCars()) { updateCarDamage(c, dt, particles); if (c.dead && !c.blown && c.dmg?.burnT > WRECK.fuse && c.group.visible && world.blast) { c.blown = true; const q = c.position || c.pos; world.blast(new THREE.Vector3(q.x, q.y + 0.6, q.z), WRECK.reach, WRECK.power); emit('carBlown', { car: c }); } }
      // Non-hero wrecks are towed away (hidden) after 3 minutes.
      for (const c of allCars()) {
        if (c.dead && !c.hero && c.dmg && c.dmg.wreckT > 180 && c.group.visible) {
          c.group.visible = false; c.hideWheels?.();
          if (c.body?.colliders) c.body.colliders.forEach((k) => k.setEnabled(false));
        }
      }
    },
  };
}
