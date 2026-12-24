// Soldiers of the garrison: standing guard, on parade, walking a beat or at the range; when the base is under attack they
// take aim and shoot. They go down like everybody else in the game and are back on duty later.
import * as THREE from 'three';
import { createCharacter } from '../player/character.js';
import { roleOutfit } from '../npc/outfits.js';
import { makeRng } from '../utils/rng.js';
import { ARMY as C } from './militaryConfig.js';

const S = C.soldier, SLEEP = 130, WALK = 1.5, RUN = 5.2, _m = new THREE.Vector3(), _d = new THREE.Vector3();
const turn = (o, want, dt, k = 8) => { let d = want - o.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); o.yaw += d * Math.min(1, dt * k); return Math.abs(d); };

export function createTroops({ scene, world, spots, copGuns, los, ordnance, fx, audio, onHurt }) {
  const rng = makeRng(C.seed + 5), outfits = [0, 1, 2, 3].map((i) => roleOutfit('soldier', rng.fork(i + 3)));
  const list = spots.map((sp, i) => {
    const ch = createCharacter(outfits[i % outfits.length], { name: `soldier-${i}` }), y = world.terrain.getHeight(sp.x, sp.z) + (sp.up || 0); scene.add(ch.root); ch.root.visible = false;
    return { id: i, sp, ch, pos: new THREE.Vector3(sp.x, y, sp.z), home: new THREE.Vector3(sp.x, y, sp.z), yaw: sp.yaw || 0, speed: 0, hp: S.hp, state: 'duty', t: rng.range(0, 6), action: null, gun: null, gunObj: null, aimT: 0, kick: 0, leg: 0, left: 0, shotT: rng.range(0.5, 2), sees: false, seeT: rng.next(), fadeMat: null };
  });
  const st = { shots: 0, down: 0 };
  function hurt(o, n) {
    if (o.state === 'dead') return false; o.hp -= n; onHurt?.(o); if (o.hp > 0) return false;
    o.state = 'dead'; o.t = 0; o.action = 'dead'; st.down++; if (o.gunObj) o.gunObj.group.visible = false; const P = world.playerAt?.(); if (world.dolls && P && o.ch.root.parent && o.ch.root.visible && !o.ch.limp) { const dx = o.pos.x - P.x, dz = o.pos.z - P.z, l = Math.hypot(dx, dz) || 1; world.dolls.fromBlow(o.ch, dx / l, dz / l, 2.4, 'soldier'); } return true;
  }
  function revive(o) { o.ch.limp?.drop(); o.state = 'duty'; o.hp = S.hp; o.action = null; o.t = 0; o.pos.copy(o.home); if (o.fadeMat) { o.ch.mesh.material = o.solid; o.fadeMat.dispose(); o.fadeMat = null; o.ch.mesh.castShadow = true; } }
  function walkTo(o, x, z, v, dt, stop = 0.4) { const dx = x - o.pos.x, dz = z - o.pos.z, d = Math.hypot(dx, dz); if (d <= stop) { o.speed = 0; return true; } const s = Math.min(d, v * dt); o.pos.x += dx / d * s; o.pos.z += dz / d * s; o.pos.y += (world.terrain.getHeight(o.pos.x, o.pos.z) - o.pos.y) * Math.min(1, dt * 10); o.speed = v; turn(o, Math.atan2(dx, dz), dt); return false; }

  return {
    list, st, hurt,
    get standing() { return list.filter((o) => o.state !== 'dead').length; },
    /** ear = where the player is, prey = what to shoot at (or null), cars = things that can run them over. */
    update(dt, { ear, prey, cars }) {
      for (const o of list) {
        const far = Math.hypot(o.pos.x - ear.x, o.pos.z - ear.z), near = far < SLEEP; o.ch.root.visible = near && !(o.state === 'dead' && o.t > 6.2);
        if (!near) { o.ch.limp?.drop(); if (o.gunObj) o.gunObj.group.visible = false; if (o.state === 'dead') { o.t += dt; if (o.t > 45) revive(o); } else if (o.state === 'fight') { o.state = 'duty'; o.pos.copy(o.home); } continue; }
        if (!o.gun) copGuns.arm(o, 'rifle'); o.t += dt; o.kick = Math.max(0, o.kick - dt * 9);
        if (o.state === 'dead') {
          o.speed = 0; if (o.t > 5) { if (!o.fadeMat) { o.solid = o.ch.mesh.material; o.fadeMat = o.solid.clone(); o.fadeMat.transparent = true; o.ch.mesh.material = o.fadeMat; o.ch.mesh.castShadow = false; } o.fadeMat.opacity = Math.max(0, 1 - (o.t - 5) / 1.2); }
        } else {
          for (const c of cars) if (Math.abs(c.speed) > 5 && Math.hypot(c.x - o.pos.x, c.z - o.pos.z) < c.len / 2 + 0.8 && !o.sp.up) { const a = (o.pos.x - c.x) * c.fz - (o.pos.z - c.z) * c.fx; if (Math.abs(a) < c.w / 2 + 0.4) { hurt(o, 999); break; } }
          const d = prey ? Math.hypot(prey.pos.x - o.pos.x, prey.pos.y - o.pos.y, prey.pos.z - o.pos.z) : 1e9;
          if (o.state !== 'dead' && prey && d < S.gun.range) {
            o.state = 'fight'; turn(o, Math.atan2(prey.pos.x - o.pos.x, prey.pos.z - o.pos.z), dt); _m.set(o.pos.x, o.pos.y + 1.45, o.pos.z);
            if ((o.seeT -= dt) <= 0) { o.seeT = 0.3 + rng.next() * 0.3; o.sees = los(_m, prey.pos); }
            const close = prey.kind === 'air' ? 1e9 : 38; if (d > close && !o.sp.up) walkTo(o, prey.pos.x, prey.pos.z, RUN, dt, close); else o.speed = 0;
            o.aimT = o.sees ? 0.6 : Math.max(0, o.aimT - dt);
            if (o.sees && (o.shotT -= dt) <= 0) {
              if (o.left <= 0) o.left = S.gun.burst; o.left--; o.shotT = o.left > 0 ? 1 / S.gun.rps : S.gun.pause * (0.7 + rng.next() * 0.7); const v = S.gun.v, t = d / v; _d.copy(prey.pos); if (prey.vel) _d.addScaledVector(prey.vel, t); _d.sub(_m).normalize();
              _m.addScaledVector(_d, 0.7); fx.muzzle(_m, _d, { light: false, scale: 0.8 }); audio.gunshot({ pitch: 0.9, body: 0.8, tail: 0.3 }, Math.pow(Math.max(0, 1 - far / 150), 1.5) * 0.7); const k = S.gun.spread * (prey.kind === 'foot' ? 1.2 : 1); _d.x += (rng.next() - 0.5) * k * 2; _d.y += (rng.next() - 0.5) * k * 2; _d.z += (rng.next() - 0.5) * k * 2; ordnance.round(_m, _d.normalize(), v, S.gun.dmg, 0.6); o.kick = 1; st.shots++;
            }
          } else if (o.state !== 'dead') {
            o.state = 'duty'; o.aimT = Math.max(0, o.aimT - dt); const w = o.sp.walk;
            if (w) { const g = w[o.leg]; if (walkTo(o, g[0], g[1], WALK, dt)) o.leg = 1 - o.leg; }
            else if (o.home.distanceTo(o.pos) > 0.5) walkTo(o, o.home.x, o.home.z, WALK, dt, 0.3); else { o.speed = 0; o.pos.copy(o.home); turn(o, o.sp.yaw || 0, dt); o.aimT = o.sp.range ? 0 : o.aimT; }
          }
        }
        o.ch.root.position.copy(o.pos); o.ch.root.rotation.set(0, o.yaw, 0); o.ch.animate({ dt, speed: o.speed, grounded: true, crouch: false, action: o.state === 'dead' ? 'dead' : null, steer: 0 }); if (o.state !== 'dead') o.afterAnimate?.(o, dt);
      }
    },
  };
}
