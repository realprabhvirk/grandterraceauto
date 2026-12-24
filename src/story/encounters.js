// Things that just happen in the street. A bag snatcher runs past: catch him (fists, a car door, a bullet: the street does not ask), bring the
// bag back for a reward, or keep it for less. Only when nothing else is going on.
import * as THREE from 'three';
import { MAT } from '../art/materials.js';
import { boxB, merge } from '../utils/geom.js';

export const ENCOUNTER = {
  first: 100, every: [150, 280], from: 12, to: 42,     // s after the start, s between two, metres away from you
  run: 5.7, gone: 120, clock: 60, back: 100,            // thief m/s; m he needs to get away; s to catch him; s to bring the bag back
  reward: [120, 260], keep: [30, 90],                   // $ for bringing it back, for keeping it
  shouts: ['Stop! That is my bag!', 'Hey! Somebody stop that thief!', 'My bag! Thief! Thief!'], thanks: ['You are a legend. Here, take this.', 'My whole life is in there. Thank you!', 'I thought nobody would help. Thank you!'],
};

export function createEncounters({ scene, world, peds, controls, stage, hud, wallet, wanted, missions, life }) {
  const C = ENCOUNTER, st = { on: null, wait: C.first, started: 0, won: 0, lost: 0 }, mark = { kind: 'event', label: '', x: 0, z: 0 };
  let bagGeo = null; const bag = () => (bagGeo ??= merge([boxB(0.3, 0.22, 0.1, 0, -0.42, 0.02, '#a8323a'), boxB(0.02, 0.16, 0.02, -0.1, -0.24, 0.02, '#5a1c20'), boxB(0.02, 0.16, 0.02, 0.1, -0.24, 0.02, '#5a1c20')]));
  const pick = (a) => a[Math.floor(Math.random() * a.length)], between = ([a, b]) => Math.round((a + Math.random() * (b - a)) / 5) * 5, dist = (p, q) => Math.hypot(p.x - q.x, p.z - q.z);
  const show = (p, label) => { mark.x = p.x; mark.z = p.z; mark.label = label; if (!world.places.includes(mark)) world.places.push(mark); }, hide = () => { const i = world.places.indexOf(mark); if (i >= 0) world.places.splice(i, 1); };

  function start(focus) {
    const near = peds.peds.filter((q) => !q.home && !q.away && !q.dog && q.state === 'walk' && q.flee <= 0 && dist(q.pos, focus) > C.from && dist(q.pos, focus) < C.to), victim = pick(near); if (!victim) return false;
    const thief = peds.peds.find((q) => q.cohort === 'crowd' && q !== victim && !q.dog && (q.away || dist(q.pos, focus) > 60)); if (!thief) return false; const line = peds.graph.lines[victim.li], i = Math.max(1, Math.min(line.length - 2, victim.idx - victim.dir)); peds.place(thief, victim.li, i);
    thief.speed0 = thief.speed; thief.speed = C.run; thief.cur = C.run; thief.timer = 1e9; thief.event = victim.event = true; thief.dir = Math.random() < 0.5 ? 1 : -1; thief.bag ??= new THREE.Mesh(bag(), MAT.solid); thief.bag.castShadow = true; thief.ch.bones.rElbow.add(thief.bag); thief.bag.visible = true;
    victim.state = 'pause'; victim.timer = 1e9; victim.action = 'startled'; st.on = { thief, victim, t: 0, phase: 'chase' }; st.started++; stage.say('Passer-by', pick(C.shouts)); hud.message('Bag snatcher! After them', 3, '#e9b949'); return true;
  }
  function end(won) {
    const e = st.on; if (!e) return; st.on = null; hide(); const { thief, victim } = e; thief.speed = thief.speed0 ?? thief.speed; thief.event = victim.event = false; if (thief.bag) thief.bag.visible = false; if (e.drop) scene.remove(e.drop); if (victim.state === 'pause') { victim.action = null; victim.timer = 2; } thief.timer = 8; if (won) st.won++; else st.lost++; st.wait = between([C.every[0], C.every[1]]);
  }
  return {
    st, start, end, ENCOUNTER,
    update(dt) {
      const focus = controls.focus(); if (!st.on) { if (!life.st.on || focus.x > 4000 || wanted.stars || missions.active || stage.talking) return; if ((st.wait -= dt) <= 0) { if (!start(focus)) st.wait = 12; } return; }
      const e = st.on, { thief, victim } = e; e.t += dt;
      if (victim.state === 'dead' || victim.state === 'down' || victim.away || thief.away && e.phase === 'chase') { end(false); return; } victim.state = 'pause'; victim.timer = 1e9; victim.yaw = Math.atan2(focus.x - victim.pos.x, focus.z - victim.pos.z);
      if (e.phase === 'chase') {
        show(thief.pos, 'Bag snatcher'); if (e.t > 4) victim.action = 'wave';
        if (thief.state === 'down' || thief.state === 'dead' || thief.state === 'fight' && e.t > 45) { const h = thief.doll?.hips || thief.pos; e.phase = 'bag'; e.t = 0; e.at = { x: h.x, z: h.z }; if (thief.bag) thief.bag.visible = false; e.drop = new THREE.Mesh(bag(), MAT.solid); e.drop.position.set(h.x, world.terrain.getHeight(h.x, h.z) + 0.62, h.z); e.drop.castShadow = true; scene.add(e.drop); hud.message('Pick up the bag', 3); return; }
        if (thief.state !== 'fight') { thief.flee = thief.cower = 0; thief.state = 'walk'; thief.timer = 1e9; thief.speed = C.run; } if (dist(thief.pos, focus) > C.gone || e.t > C.clock) { hud.message('They got away', 2.6, '#e5533d'); end(false); } return;
      }
      if (e.phase === 'bag') { show(e.at, 'The bag'); e.drop.rotation.y += dt * 1.6; if (dist(e.at, focus) < 2.6 && controls.mode === 'walk') { scene.remove(e.drop); e.drop = null; e.phase = 'return'; e.t = 0; hud.message('Bring the bag back', 3); hud.note?.('Or keep walking and keep it', 3); } else if (e.t > C.back || dist(e.at, focus) > 160) end(false); return; }
      show(victim.pos, 'The owner'); victim.action = 'wave'; if (dist(victim.pos, focus) < 3 && controls.mode === 'walk') { const n = between(C.reward); wallet.add(n); victim.action = null; stage.say('Passer-by', pick(C.thanks)); hud.message(`Bag returned  $${n}`, 3.4, '#7fce86'); end(true); }
      else if (e.t > C.back || dist(victim.pos, focus) > 170) { const n = between(C.keep); wallet.add(n); hud.message(`You kept the bag  $${n}`, 3); end(false); }
    },
  };
}
