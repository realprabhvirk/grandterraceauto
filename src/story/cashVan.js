// The cash van: one armoured van among the traffic ($ on the map when it is near). Shoot, ram or blow the back open and three bags of money
// land on the road. That is worth three stars. Once it has been out of your sight it is as good as new and carries money again.
import * as THREE from 'three';
import { MAT } from '../art/materials.js';
import { modelGeometry } from '../art/assets.js';

export const CASH = {
  armour: 0.35, breaks: 66,                 // share of any damage that gets through; the back gives way below this health
  bags: 3, bag: [350, 950], reach: [1.7, 3], // $ each; m to pick one up on foot, by car
  seen: 230, tip: 45, stay: 150, flee: 14,   // m the map shows it; m for the hint; s the bags lie there; m/s when it runs
};

export function createCashVan({ scene, world, controls, traffic, wallet, hud, particles, audio, puffs }) {
  const van = traffic.cars.find((c) => c.id === 'traffic-x6'), C = CASH, st = { open: false, told: false, opened: 0, got: 0, t: 0 }, mark = { kind: 'cash', label: 'Cash van', x: 0, z: 0 };
  if (!van) return { st, van: null, bags: [], CASH, update() {} };
  van.cfg = { ...van.cfg, armour: C.armour, label: 'Cash van' }; van.noJack = true; const kit = new THREE.Mesh(modelGeometry('ex.cashkit'), MAT.solid); kit.name = 'cash-kit'; kit.castShadow = true; kit.receiveShadow = true; van.model.add(kit);
  const bags = Array.from({ length: C.bags }, () => { const m = new THREE.Mesh(modelGeometry('ex.moneybag'), MAT.solid); m.castShadow = true; m.visible = false; m.name = 'money-bag'; scene.add(m); return { m, on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), n: 0, rest: true, spin: 0 }; });
  const show = (on) => { const i = world.places.indexOf(mark); if (on && i < 0) world.places.push(mark); else if (!on && i >= 0) world.places.splice(i, 1); };

  function burst() {
    st.open = true; st.opened++; st.t = 0; const f = van.fwd, back = van.cfg.L - van.cfg.wheelBase / 2 - van.cfg.frontOverhang, x = van.pos.x - f.x * back, z = van.pos.z - f.z * back, y = van.pos.y + 1.1;
    bags.forEach((b, k) => { const s = k - 1; b.on = true; b.rest = false; b.n = Math.round((C.bag[0] + Math.random() * (C.bag[1] - C.bag[0])) / 10) * 10; b.p.set(x, y, z); b.v.set(-f.x * (2.2 + Math.random() * 1.6) + f.z * s * 1.7, 2.6 + Math.random(), -f.z * (2.2 + Math.random() * 1.6) - f.x * s * 1.7); b.spin = 2 + Math.random() * 3; b.m.visible = true; });
    particles.sparks(new THREE.Vector3(x, y, z), 14); puffs.smoke?.(new THREE.Vector3(x, y, z), true, 0.8); audio.snap?.(); van.panicT = 14; van.urgent = true; hud.message('The van is open. Grab the money', 3, '#7fce86');
    world.crimes?.report('cashVan', van.pos, { alwaysKnown: true, minStars: 3 });
  }
  return {
    st, van, bags, CASH, burst,
    update(dt) {
      const p = controls.focus(), d = van.dead ? 1e9 : Math.hypot(van.pos.x - p.x, van.pos.z - p.z);
      if (!traffic.cars.includes(van)) { show(false); return; }
      if (d < C.seen && !st.open) { mark.x = van.pos.x; mark.z = van.pos.z; show(true); if (d < C.tip && !st.told && !world.racing) { st.told = true; hud.note?.('Cash van. The back gives way if you hit it hard enough', 5); } } else show(false);
      if (!st.open && (van.health ?? 100) < C.breaks) burst();
      if (!st.open) return; st.t += dt; let left = 0;
      for (const b of bags) {
        if (!b.on) continue; left++;
        if (!b.rest) { b.v.y -= 9.8 * dt; b.p.addScaledVector(b.v, dt); const g = (world.terrain.driveHeight?.(b.p.x, b.p.z, b.p.y) ?? world.terrain.getHeight(b.p.x, b.p.z)) + 0.03; if (b.p.y <= g) { b.p.y = g; if (b.v.y < -1.6) { b.v.y *= -0.28; b.v.x *= 0.5; b.v.z *= 0.5; } else { b.rest = true; b.m.rotation.set(0, b.m.rotation.y, 0); } } else b.m.rotation.x += b.spin * dt * 0.4; b.m.rotation.y += b.spin * dt; } else b.m.rotation.y += dt * 0.9;
        b.m.position.copy(b.p); const car = controls.mode === 'drive', r = C.reach[car ? 1 : 0];
        if ((car || controls.mode === 'walk') && b.rest && Math.hypot(b.p.x - p.x, b.p.z - p.z) < r && Math.abs(b.p.y - p.y) < 3) { b.on = b.m.visible = false; wallet.add(b.n); st.got += b.n; audio.ding?.(880); hud.message(`$${b.n.toLocaleString('en-AU')}`, 1.6, '#7fce86'); }
        else if (st.t > C.stay) { b.on = b.m.visible = false; }
      }
      // Repaired and moved somewhere else (traffic.relocate): it carries money again.
      if (!left && !van.dead && (van.health ?? 100) >= 100) { st.open = false; st.t = 0; }
    },
  };
}
