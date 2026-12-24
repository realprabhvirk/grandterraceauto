// Spray N Pray: drive in, the roller door comes down, you roll out repaired, in a new colour and with nobody looking for you any more -
// unless the police saw you go in.
import * as THREE from 'three';
import { modelGeometry } from '../art/assets.js';
import { MAT } from '../art/materials.js';
import { PALETTE } from '../art/palette.js';
import { G_STATIC } from '../physics/physicsWorld.js';

export const RESPRAY = { places: [{ x: 312.6, z: -207.5, yaw: 1.5708 }, { x: 987.4, z: -402.5, yaw: -1.5708 }], price: 250, bay: [2.1, -4.6, 3.4], slow: 1.4, see: 60, door: 1.0, work: 2.6, lift: 3.72, again: 6 }; // bay: half width, from, to (m along the building)

export function createRespray({ scene, physics, world, controls, wanted, police, wallet, hud, audio, combat, tuning = null }) {
  const st = { phase: 'open', t: 0, wait: 0, done: 0, last: null }, W = physics.world, R = physics.RAPIER, shops = RESPRAY.places.map((p) => {
    const y = p.y ?? world.terrain.getHeight(p.x, p.z), c = Math.cos(p.yaw), s = Math.sin(p.yaw), door = new THREE.Mesh(modelGeometry('ex.spray.door'), MAT.solid), at = (u, v) => ({ x: p.x + c * u + s * v, z: p.z - s * u + c * v });
    const d = at(0, 5.86); door.position.set(d.x, y + 0.03 + RESPRAY.lift, d.z); door.rotation.y = p.yaw; door.castShadow = true; door.name = 'respray-door'; scene.add(door);
    const col = W.createCollider(R.ColliderDesc.cuboid(2.6, 1.95, 0.08).setTranslation(d.x, y + 1.98, d.z).setRotation({ x: 0, y: Math.sin(p.yaw / 2), z: 0, w: Math.cos(p.yaw / 2) }).setCollisionGroups(G_STATIC)); col.setEnabled(false); physics.tag?.(col, 'door', 'respray');
    return { ...p, y, c, s, door, col, base: y + 0.03, light: null };
  });
  const cost = () => (world.property?.owns('spray') ? 0 : RESPRAY.price); let shop = null, car = null, night = 0; const local = (q, p) => { const dx = p.x - q.x, dz = p.z - q.z; return [dx * q.c - dz * q.s, dx * q.s + dz * q.c]; };
  /** Hissing cans: a burst of shaped noise. */
  function hiss(sec) { const ctx = audio.ctx, m = audio.master; if (!ctx || !m) return; const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) { const t = i / ctx.sampleRate, on = (t % 0.62) < 0.44 ? 1 : 0.05; d[i] = (Math.random() * 2 - 1) * on; } const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = 5200; f.Q.value = 0.8; g.gain.value = 0.1; s.connect(f); f.connect(g); g.connect(m); s.start(); }
  const slide = (k) => { shop.door.position.y = shop.base + RESPRAY.lift * (1 - k); };
  const chased = () => wanted.stars > 0 && !wanted.searching && wanted.state.nearest < RESPRAY.see;

  return {
    st, shops, RESPRAY,
    update(dt) {
      st.wait = Math.max(0, st.wait - dt);
      if (st.phase === 'open') {
        const c = controls.mode === 'drive' ? controls.car : null; if (!c || c.cfg.air || c.cfg.boat || c.cfg.machine || !c.repaint) return; const p = c.position, q = shops.find((o) => Math.abs(o.x - p.x) < 9 && Math.abs(o.z - p.z) < 9); if (!q) { st.inside = false; return; }
        const [u, v] = local(q, p), [w, a, b] = RESPRAY.bay; if (Math.abs(u) > w || v < a || v > b) { st.inside = false; return; } if (st.inside || Math.abs(c.body.state.speed) > RESPRAY.slow) return; st.inside = true;
        if (tuning && !wanted.stars && tuning.openMenu(c, q)) return; if (chased()) { hud.message('Lose the police first', 2.6, '#e5533d'); return; } if (wallet.cash < cost()) { hud.message(`A respray is $${RESPRAY.price}`, 2.6, '#e5533d'); return; } if (st.wait > 0) return;
        shop = q; car = c; st.phase = 'closing'; st.t = 0; audio.snap?.(); return;
      }
      st.t += dt; if (car && controls.car === car) car.body.body.setLinvel({ x: 0, y: car.body.body.linvel().y, z: 0 }, true); // the handbrake is on while they work
      if (st.phase === 'closing') { slide(Math.min(1, st.t / RESPRAY.door)); if (st.t >= RESPRAY.door) { shop.col.setEnabled(true); st.phase = 'work'; st.t = 0; hud.fade(true); hiss(RESPRAY.work - 0.3); } }
      else if (st.phase === 'work') {
        if (st.t > RESPRAY.work * 0.5 && car && !st.painted) { st.painted = true; const had = wanted.stars, colours = PALETTE.cars.paints.filter((k) => k !== car.spawn.paint), paint = colours[Math.floor(Math.random() * colours.length)]; combat.repairCar(car); car.repaint(paint); wallet.add(-cost()); if (had) { wanted.clear(true); police.reset?.(); world.crimes?.clear?.(); } st.last = { paint, had }; st.done++; }
        if (st.t >= RESPRAY.work) { st.phase = 'opening'; st.t = 0; st.painted = false; shop.col.setEnabled(false); hud.fade(false); }
      } else if (st.phase === 'opening') { slide(1 - Math.min(1, st.t / RESPRAY.door)); if (st.t >= RESPRAY.door) { st.phase = 'open'; st.wait = RESPRAY.again; hud.message(st.last?.had ? 'New colour. The police are looking for another car' : 'Good as new', 3.2, '#7fce86'); hud.note?.(cost() ? `Repair and respray  $${cost()}` : 'On the house: you own the place', 3.2); shop = car = null; } }
      void night;
    },
  };
}
