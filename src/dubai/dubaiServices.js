// Getting around in Dubai: a chauffeur meets Harmz with a limousine when he lands, valets bring it to him anywhere, and the big wheel takes riders.
import * as THREE from 'three';
import { DUBAI as D } from './dubaiConfig.js';
import { typeOf } from '../vehicles/vehicleTypes.js';

export function createDubaiServices({ controls, vehicles, people, stage, hud, dxb, spot, ground, physics, input, camera, isHere, later }) {
  const G = D.ground, W = (u, v) => ({ x: D.cx + u, z: D.cz + v }), P = controls.player, st = { limo: null, brought: 0, ride: null, crew: [] }, eye = new THREE.Vector3(), v = new THREE.Vector3();
  /** The limousine, at a valet's kerb: new, clean, unlocked. */
  function bring(k) {
    const [, , , cu, cv, yaw] = D.valets[k], p = W(cu, cv), lost = !st.limo || st.limo.impounded || st.limo.dead || st.limo.body.dead; if (st.limo && controls.car === st.limo) return st.limo;
    if (lost) { if (st.limo && !st.limo.impounded) vehicles.impound(st.limo); st.limo = vehicles.spawn({ type: 'royale', cfg: typeOf('royale'), paint: '#2a1118', x: p.x, z: p.z, yaw }); }
    const c = st.limo; if (!c) return null; c.unlocked = true; c.free = true; c.health = 100; c.body.teleport(p.x, ground(p.x, p.z) + 0.05, p.z, yaw); st.brought++; return c;
  }
  const crew = () => { if (st.crew.length) return; D.valets.forEach(([name, u, vv], k) => { const p = W(u + 1.1, vv + 0.4); st.crew.push(people.add({ id: `valet-${k}`, look: 'concierge', x: p.x, z: p.z, y: G + 0.02, yaw: k ? 0 : -2.4, action: k ? 'look' : 'wave', label: () => (k ? 'have your car brought here' : 'ask about your car'), onTalk() { const c = st.limo, q = W(D.valets[k][3], D.valets[k][4]), near = c && !c.dead && Math.hypot(c.position.x - q.x, c.position.z - q.z) < 14; if (near) { stage.say('Chauffeur', 'She is right there, sir. The keys are in.'); return; } hud.fade?.(true); setTimeout(() => { bring(k); hud.fade?.(false); stage.say('Chauffeur', 'Your Monarch, sir.'); }, 420); void name; } })); }); };
  // ---- the wheel ----------------------------------------------------------------------------------------------------------------------
  const E = D.eye, base = W(E.u, E.v), seat = { x: base.x, y: -6.3 + 3.4, z: base.z + 3 };
  spot('eye', E.u, E.v + 5.2, 'Press E to ride The Eye', () => { let best = 0, low = 1e9; dxb.fill.cabins.forEach((c, i) => { if (c.position.y < low) { low = c.position.y; best = i; } }); st.ride = { k: best, t: 0, first: P.state.firstPerson }; P.state.action = 'bench'; P.state.yaw = Math.PI; if (!P.state.firstPerson) P.setFirstPerson(true); hud.message('The Eye. E to get off at the bottom, C for the view.', 4); }, { y: seat.y, range: 5 });
  return {
    st, bring, seat, get riding() { return !!st.ride; },
    /** Harmz has landed: the car is waiting beside the terminal. */
    welcome() { crew(); bring(0); st.crew.forEach((p) => p.show(true)); later(3.2, () => { if (isHere()) stage.say('Chauffeur', 'Mr Harmz? Your car is right here. The city is yours.'); }); later(9, () => { if (isHere()) hud.message('The limousine by the terminal is yours. Valets on the map bring it to you.', 6); }); },
    show(on) { if (on) crew(); for (const p of st.crew) p.show(on); if (!on) st.ride = null; },
    update(dt) {
      const r = st.ride; if (!r) return; r.t += dt; const c = dxb.fill.cabin(r.k, v), low = c.y < -6.3 + 12; if (controls.mode !== 'walk' || !isHere()) { st.ride = null; return; }
      P.teleport({ x: c.x, y: c.y + 0.02, z: c.z }, P.state.yaw); P.state.action = 'bench'; P.state.vy = 0; if (r.t > 1 && input.pressed('KeyE')) { if (low) { if (!r.first) P.setFirstPerson(false); st.ride = null; P.state.action = null; controls.respawnAt({ x: base.x, y: seat.y + 0.1, z: base.z + 6 }, 0); } else hud.message('It is a long way down. Wait for the bottom.', 2); } void camera; void eye; void physics;
    },
  };
}
