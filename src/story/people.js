// People with a part to play: they stand somewhere, talk when spoken to (E), and can leg it along a route.
import * as THREE from 'three';
import { createCharacter } from '../player/character.js';
import { randomOutfit } from '../npc/outfits.js';
import { makeRng } from '../utils/rng.js';
export const LOOKS = {
  cleaner: { shirt: '#2f8a6a', shirtTrim: '#f3ecdc', shorts: '#26282c', legs: '#26282c', skin: '#a9744f', skinShade: '#a9744f', hair: '#16130f', hairStyle: 'short', shoes: '#f4f4f4', top: 'polo' },
  sunny: { shirt: '#f4f1e8', shirtTrim: '#d8a33a', shorts: '#c9b48c', legs: '#c9b48c', skin: '#c08a62', skinShade: '#c08a62', hair: '#1d1712', hairStyle: 'short', shoes: '#6b4427', top: 'shirt' },
  concierge: { shirt: '#26262a', shirtTrim: '#e9b949', shorts: '#26262a', legs: '#26262a', skin: '#b9825a', skinShade: '#b9825a', hair: '#16130f', hairStyle: 'short', shoes: '#17191b', top: 'shirt' },
};
export function createStoryPeople({ scene, physics, controls, peds }) {
  const list = [], rng = makeRng(777), tmp = new THREE.Vector3();
  return {
    list,
    add({ id, look, x, z, yaw = 0, action = null, label, onTalk, y = null, range = 2.6 }) {
      const ch = createCharacter({ ...randomOutfit(rng.fork(list.length + 1)), ...(typeof look === 'object' ? look : LOOKS[look] || {}) }, { name: `story-${id}` }), p = { look: typeof look === 'object' ? look : LOOKS[look], id, ch, pos: new THREE.Vector3(x, y ?? physics.groundAt(x, z), z), yaw, action, on: true, speed: 0, path: null, i: 0, fixedY: y, label, onTalk, done: null }; ch.root.position.copy(p.pos); ch.root.rotation.y = yaw; scene.add(ch.root); list.push(p);
      controls.interact.register({ id: `talk-${id}`, key: 'E', range, position: () => p.pos, enabled: () => p.on && !p.path && !!p.onTalk && ch.root.visible, label: () => `Press E to ${typeof p.label === 'function' ? p.label() : p.label}`, action: () => { p.yaw = Math.atan2(controls.player.position.x - p.pos.x, controls.player.position.z - p.pos.z); p.onTalk(p); } });
      p.run = (path, speed, done) => { p.path = path; p.i = 0; p.speed = speed; p.done = done; }; p.stop = () => { p.path = null; p.v = 0; }; p.show = (on) => { p.on = on; }; p.moveTo = (nx, nz, ny = null) => { p.fixedY = ny; p.pos.set(nx, ny ?? physics.groundAt(nx, nz), nz); }; return p;
    },
    update(dt, focus) {
      for (const p of list) {
        const d = Math.hypot(focus.x - p.pos.x, focus.z - p.pos.z), vis = p.on && d < 170; p.ch.root.visible = vis; if (!vis && !p.path) continue; let v = 0;
        if (p.path) { const t = p.path[p.i]; tmp.set(t[0] - p.pos.x, 0, t[1] - p.pos.z); const l = tmp.length(); if (l < 0.5) { if (++p.i >= p.path.length) { p.path = null; p.done?.(p); } } else { v = Math.min(p.speed * (p.tired ? 0.35 : 1), l / Math.max(dt, 1e-3)); p.pos.addScaledVector(tmp.divideScalar(l), v * dt); const w = Math.atan2(tmp.x, tmp.z); p.yaw += Math.atan2(Math.sin(w - p.yaw), Math.cos(w - p.yaw)) * Math.min(1, dt * 9); } p.pos.y = p.fixedY ?? physics.groundAt(p.pos.x, p.pos.z); }
        p.ch.root.position.copy(p.pos); const e = p.yaw - p.ch.root.rotation.y; p.ch.root.rotation.y += Math.atan2(Math.sin(e), Math.cos(e)) * Math.min(1, dt * 8); if (vis) p.ch.animate({ dt, speed: v, grounded: true, crouch: false, steer: 0, action: v > 0.2 ? null : p.action, k: null });
      }
      void peds;
    },
  };
}
