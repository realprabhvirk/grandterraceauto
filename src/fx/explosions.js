// Everything a blast does besides looking like one: sound, camera shake, and damage that fades with distance to cars,
// people, aircraft and whatever else registered itself. No gore: people go down exactly as they do for any other hit.
import * as THREE from 'three';
import { damageCar } from '../combat/carDamage.js';
import { FLIGHT } from '../flight/flightConfig.js';

const d3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export function createExplosions({ puffs, vehicles, traffic, police, peds, combat, controls, world, breakables, sound }) {
  const targets = []; // { pos: () => Vector3, r, hit(damage, from, by) }
  const st = { count: 0, last: null }, up = new THREE.Vector3();
  const cars = () => [...vehicles.cars, ...traffic.cars, ...police.cars];
  return {
    st, targets,
    /** Register something that can be blown up. Returns a function that removes it. */
    add(t) { targets.push(t); return () => { const i = targets.indexOf(t); if (i >= 0) targets.splice(i, 1); }; },
    /** r = reach in metres, power = damage at the centre, by = 'player' | 'army' | 'crash'. */
    blast(p, r, power, by = 'crash', skip = null) {
      st.count++; st.last = { x: p.x, y: p.y, z: p.z, r, by };
      const ground = p.y - world.terrain.getHeight(p.x, p.z) < r * 0.8;
      if (FLIGHT.explosions) puffs.blast(p, r * 0.8, ground); else for (let i = 0; i < 6; i++) puffs.smoke(p, true, r * 0.3);
      const ear = controls.focus(), dist = d3(p, ear);
      sound.boom(p, ear, r); controls.shake(Math.max(0, 1.4 - dist / (r * 9)) * Math.min(1, r / 12));
      const near = (q, pad = 0) => Math.max(0, 1 - Math.max(0, d3(p, q) - pad) / r);
      for (const c of cars()) {
        if (c.impounded || c.suspended) continue;
        const q = c.position || c.pos, k = near(q, 2); if (!k) continue;
        damageCar(c, power * k);
        if (c.body?.body) { const m = c.body.body.mass(), l = Math.max(1, d3(p, q)); c.body.body.applyImpulse({ x: (q.x - p.x) / l * m * 7 * k, y: m * 5 * k, z: (q.z - p.z) / l * m * 7 * k }, true); }
      }
      for (const o of peds.peds) { if (o.gone || o.state === 'dead' || !o.ch.root.visible) continue; const k = near(o.pos); if (k > 0 && !(power * k >= o.hp && peds.shoot(o, power * k, p)) && k > 0.08) peds.blow(o, p, Math.min(1, k * 1.3)); }
      peds.alarm(p, 90); traffic.panic?.(p, 90); world.rural?.animals?.alarm?.(p);
      for (const o of police.foot.officers) { const k = near(o.pos); if (k > 0) police.foot.damage(o, power * k); }
      if (controls.mode === 'walk' && !combat.ko) {
        const q = controls.player.position, k = near(q, 0.5);
        if (k > 0) { combat.damagePlayer(power * k * 0.8, 'blast'); if (k > 0.2) combat.thrown?.({ x: q.x - p.x, z: q.z - p.z }, k); up.set(q.x - p.x, 0, q.z - p.z).normalize(); controls.player.state.vel.addScaledVector(up, 9 * k); }
      }
      for (const t of [...targets]) { if (t === skip) continue; const k = near(t.pos(), t.r || 0); if (k > 0) t.hit(power * k, p, by); }
      for (const s of breakables.sets) for (const it of s.items) if (!it.broken && Math.hypot(it.x - p.x, it.z - p.z) < r * 0.7 && Math.abs(it.y - p.y) < r) breakables.breakItem(it, up.set(it.x - p.x, 0, it.z - p.z));
    },
  };
}
