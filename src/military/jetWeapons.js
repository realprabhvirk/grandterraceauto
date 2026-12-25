// The player's side of an armed aircraft: cannon, missiles that lock on, flares, and what the head-up display shows of them.
// Unarmed aircraft use the same code for the missile warning only.
import * as THREE from 'three';
import { ARMY as C } from './militaryConfig.js';

const PICK = [['Digit1', 'cannon'], ['Digit2', 'missile']], W = C.fighter, _d = new THREE.Vector3(), _f = new THREE.Vector3(), _p = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3();

export function createJetWeapons({ flight, ordnance, booms, controls, sound, world, onFire }) {
  const pilot = flight.pilot, input = controls.input, st = { gunT: 0, gapT: 0, flareT: 0, lockT: 0, target: null, locked: false, fired: 0, launched: 0, rearmT: 0, pick: 'cannon' };
  const inc = [], incoming = [], shown = [], aim = new THREE.Vector3();
  const armsOf = (b) => (b.arms ??= { rounds: W.rounds, missiles: W.missiles, flares: W.flares });
  /** How good a target is: in front, close to the nose, in range. Lower is better, Infinity = no. */
  function score(b, t) {
    if (t.dead?.() || t === b.target) return Infinity; _d.subVectors(t.pos(), b.pos); const l = _d.length(); if (l > W.lockRange || l < 40) return Infinity;
    const off = _d.divideScalar(l).angleTo(b.forward(_f)); return off > W.lockCone ? Infinity : off * 2 + l / W.lockRange - (t === st.target ? 0.15 : 0) - (t.kind === 'jet' || t.kind === 'heli' ? W.airFirst : 0); // what flies comes first
  }
  pilot.extra = (s, dt) => {
    const b = pilot.b;
    // Missiles on the way: an arrow for each, angle measured on screen from straight ahead.
    ordnance.chasing(b, inc); incoming.length = 0; b.forward(_f); _r.set(-1, 0, 0).applyQuaternion(b.quat); _u.set(0, 1, 0).applyQuaternion(b.quat); let close = 1e9;
    for (const m of inc) { _d.subVectors(m.p, b.pos); close = Math.min(close, _d.length()); incoming.push({ angle: Math.atan2(_d.dot(_r), _d.dot(_f) + _d.dot(_u) * 0.3) }); }
    s.incoming = incoming; s.warn.missile = close < 1e9 ? Math.max(1, close) : 0; // metres to the nearest one
    if (b.cfg.class !== 'fighter' || b.dead) { s.arms = null; return; }
    const a = armsOf(b); st.gunT -= dt; st.gapT -= dt; st.flareT -= dt;

    // 1 the cannon, 2 the missiles; the left button fires what is picked.
    const free = !input.locked && !world.cutscene?.active; if (free) for (const [key, id] of PICK) if (input.pressed(key) && st.pick !== id) { st.pick = id; pilot.say(id === 'cannon' ? 'CANNON' : 'MISSILES', 1); }

    // Pick what to lock: whatever sits nearest to the nose; hold it there for a moment.
    let best = null, bs = Infinity; shown.length = 0;
    for (const t of booms.targets) { if (!t.enemy || t.dead?.()) continue; if (t.pos().distanceTo(b.pos) < W.lockRange * 1.3) shown.push(t); const k = score(b, t); if (k < bs) { bs = k; best = t; } }
    if (best !== st.target) { st.target = best; st.lockT = 0; } else if (best) st.lockT = Math.min(W.lockTime, st.lockT + dt); st.locked = !!best && st.lockT >= W.lockTime;

    // Where the rounds will go; with a target in front, where to aim to hit it.
    _p.copy(b.pos).addScaledVector(_u, b.cfg.yC); const T = st.target, dist = T ? T.pos().distanceTo(_p) : 500, eta = dist / (W.roundV + b.speed);
    if (T && dist < 1100 && st.pick === 'cannon') { aim.copy(T.pos()); if (T.vel) aim.addScaledVector(T.vel, eta); } else aim.copy(_p).addScaledVector(_f, 500);

    if (free && st.pick === 'cannon' && (input.down('Mouse0') || input.down('Space')) && a.rounds > 0) {
      while (st.gunT <= 0) {
        st.gunT += 1 / W.rps; a.rounds--; st.fired++; b.point(...b.cfg.guns[0], _p); _d.copy(_f);
        const to = _u.subVectors(aim, _p).normalize(); if (T && to.angleTo(_f) < W.aimAssist) _d.copy(to); // a small nudge onto the target
        _d.x += (Math.random() - 0.5) * W.spread * 2; _d.y += (Math.random() - 0.5) * W.spread * 2; _d.z += (Math.random() - 0.5) * W.spread * 2; ordnance.round(_p, _d.normalize(), W.roundV, W.dmg, 1.7, { mine: true, skip: b.target }); if (a.rounds <= 0) break;
      }
      if ((st.soundT = (st.soundT || 0) - dt) <= 0) { st.soundT = 0.06; sound.cannon(_p, b.pos, 1.3); } controls.shake(0.12); onFire?.('cannon');
    } else st.gunT = Math.max(0, st.gunT);

    if (free && st.pick === 'missile' && (input.pressed('Mouse0') || input.pressed('Space')) && st.gapT <= 0) {
      if (!a.missiles) pilot.say('NO MISSILES LEFT', 1.4);
      else {
        st.gapT = W.missileGap; const k = b.cfg.rails.length - a.missiles; a.missiles--; st.launched++; b.point(...b.cfg.rails[k % b.cfg.rails.length], _p); if (b.m.stores?.[k]) b.m.stores[k].visible = false;
        const t = st.locked ? st.target : null; ordnance.missile(_p, _f, Math.max(60, b.speed + 20), t && { pos: t.pos(), vel: t.vel, r: t.r, who: t }, C.jetMissile, { mine: true, skip: b.target }); if (!t) pilot.say('FIRED WITHOUT A LOCK', 1.2); onFire?.('missile');
      }
    }
    if (free && input.pressed('KeyX') && st.flareT <= 0) {
      if (!a.flares) pilot.say('NO FLARES LEFT', 1.4);
      else { st.flareT = W.flareGap; for (let k = 0; k < W.flareSet && a.flares > 0; k++) { a.flares--; b.point((k - 1) * 0.8, 1.3, -5, _p); _d.copy(b.vel).multiplyScalar(0.72); _d.x += (Math.random() - 0.5) * 14; _d.y -= 8 + Math.random() * 6; _d.z += (Math.random() - 0.5) * 14; ordnance.flare(_p, _d, b); } sound.flare(); }
    }
    // Standing still at the garrison: the ground crew reloads and patches it up.
    const S = C.site, home = !world.army?.st.level && b.wheels && Math.abs(b.speed) < 1 && b.pos.x > S.x0 && b.pos.x < S.x1 && b.pos.z > S.z0 && b.pos.z < S.z1;
    if (home && (a.rounds < W.rounds || a.missiles < W.missiles || a.flares < W.flares || b.hp < b.cfg.hp)) {
      st.rearmT += dt; pilot.say('REARMING', 0.4); if (st.rearmT > W.rearm) { st.rearmT = 0; a.rounds = Math.min(W.rounds, a.rounds + 100); a.flares = Math.min(W.flares, a.flares + 6); b.hp = Math.min(b.cfg.hp, b.hp + 25); if (a.missiles < W.missiles) { a.missiles++; const k = b.cfg.rails.length - a.missiles; if (b.m.stores?.[k]) b.m.stores[k].visible = true; } }
    } else st.rearmT = 0;
    s.arms = a; s.pick = st.pick; s.targets = shown; s.target = st.target; s.locked = st.locked; s.lockT = st.lockT; s.aim = aim;
  };
  return { st, armsOf };
}
