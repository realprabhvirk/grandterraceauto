// People you put on the ground lose a few notes, officers lose a magazine. Walk over it to take it; it is gone after a minute.
import * as THREE from 'three';
import { MAT } from '../art/materials.js';
import { boxB, merge } from '../utils/geom.js';
import { WEAPONS } from '../weapons/weaponStats.js';

export const DROP = { cash: [5, 70], chance: 0.8, reach: 1.15, car: 0, stay: 60, pool: 12, ammo: { pistol: 12, smg: 30 }, blink: 8 }; // $; share of people who carry any; m; s

export function createDrops({ scene, world, peds, police, controls, wallet, arsenal, audio, hud }) {
  const C = DROP, st = { dropped: 0, taken: 0, cash: 0 }, geo = {}, seen = new WeakSet();
  const make = { cash: () => merge([boxB(0.19, 0.03, 0.09, 0, 0, 0, '#5f8a5c@plain'), boxB(0.04, 0.032, 0.092, 0, 0, 0, '#e9e3d6@plain'), boxB(0.18, 0.012, 0.085, 0.03, 0.03, 0.015, '#6f9a68@plain')]), ammo: () => merge([boxB(0.2, 0.12, 0.13, 0, 0, 0, '#4a5038@paintedmetal'), boxB(0.21, 0.03, 0.14, 0, 0.12, 0, '#3a3f2c@paintedmetal'), boxB(0.08, 0.015, 0.02, 0, 0.15, 0, '#8e9298@steel')]) };
  const pool = Array.from({ length: C.pool }, () => { const m = new THREE.Mesh(new THREE.BufferGeometry(), MAT.solid); m.visible = false; m.castShadow = true; m.name = 'drop'; scene.add(m); return { m, on: false, kind: null, n: 0, t: 0, x: 0, y: 0, z: 0 }; });
  function drop(p, kind, n) {
    const q = pool.find((o) => !o.on) || pool.reduce((a, b) => (a.t > b.t ? a : b)), a = Math.random() * 6.283, x = p.x + Math.sin(a) * 0.7, z = p.z + Math.cos(a) * 0.7; q.m.geometry = geo[kind] ??= make[kind](); Object.assign(q, { on: true, kind, n, t: 0, x, z, y: (world.terrain.driveHeight?.(x, z, p.y + 0.4) ?? world.terrain.getHeight(x, z)) + 0.07 }); q.m.position.set(x, q.y, z); q.m.visible = true; st.dropped++; return q;
  }
  const near = (p) => { const f = controls.focus(); return Math.hypot(p.x - f.x, p.z - f.z) < 45; };
  return {
    st, pool, drop, DROP,
    update(dt) {
      if (dt <= 0 || world.peaceful) return;
      for (const q of peds.peds) { const down = q.state === 'down' || q.state === 'dead'; if (!down) { seen.delete(q); continue; } if (seen.has(q)) continue; seen.add(q); if (!q.event && near(q.pos) && Math.random() < C.chance) drop(q.pos, 'cash', C.cash[0] + Math.round(Math.random() ** 2 * (C.cash[1] - C.cash[0]))); }
      for (const o of police.foot.officers) { if (o.state !== 'dead') { seen.delete(o); continue; } if (seen.has(o)) continue; seen.add(o); if (near(o.pos)) drop(o.pos, 'ammo', 1); }
      const p = controls.player.position, walk = controls.mode === 'walk' && !controls.player.character.limp;
      for (const q of pool) {
        if (!q.on) continue; q.t += dt; q.m.rotation.y += dt * 1.2; q.m.position.y = q.y + 0.05 + Math.sin(q.t * 2.4) * 0.03; if (q.t > C.stay - C.blink) q.m.visible = Math.floor(q.t * 5) % 2 === 0; if (q.t > C.stay) { q.on = q.m.visible = false; continue; }
        if (!walk || q.t < 0.5 || Math.hypot(q.x - p.x, q.z - p.z) > C.reach || Math.abs(q.y - p.y) > 1.6) continue;
        if (q.kind === 'cash') { wallet.add(q.n); st.cash += q.n; audio.ding?.(1180); } else { const id = arsenal.owns('smg') && Math.random() < 0.5 ? 'smg' : 'pistol', n = arsenal.owns(id) ? arsenal.addAmmo(id, C.ammo[id]) : 0; if (!n) continue; hud.note?.(`${n} rounds, ${WEAPONS[id].name}`, 2.2); audio.gunClick?.('mag', 0.7); }
        q.on = q.m.visible = false; st.taken++;
      }
    },
  };
}
