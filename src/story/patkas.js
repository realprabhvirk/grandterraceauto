// Ten golden patkas are hidden around Terrace. Each is worth something, all ten are worth a lot and a golden patka to wear. They hum quietly
// when you are close. What has been found is kept with the story.
import * as THREE from 'three';
import { MAT } from '../art/materials.js';
import { modelGeometry } from '../art/assets.js';
import { groups, GROUP } from '../physics/physicsWorld.js';

export const PATKAS = {
  each: 500, all: 10000, reach: 1.5, show: 130, hum: 26, gold: { patka: '#e8b12c', patkaTie: '#fff2c4' }, // $; m to take it (by car a little more), to be drawn, to be heard
  // A label of the map and how far from it (x, z), or a place of its own.
  spots: [['Terrace Pier', 0, 26], ['Water Tower', 7, 6], ['Gantry Crane', 0, 13], ['Terrace Stadium', 0, -14], [null, -24, -690], ['Westbank Ridge Wind Farm', 9, -6], ['Stoneleaf Tarn', 40, 8], ['Gumleaf Jetty', 6, 10], [null, 312, 150], ['Redbank Fields', 16, -12]],
};
const STATIC = groups(GROUP.PLAYER, GROUP.STATIC);

export function createPatkas({ scene, world, physics, controls, wallet, stage, hud, audio, save, wear }) {
  const C = PATKAS, own = save.get('patkas', { got: [] }), st = { list: [], ready: false, near: null, t: 0 }, W = physics.world, R = physics.RAPIER, places = () => [...(world.town?.places || []), ...world.places];
  /** The nearest dry, open bit of ground. */
  function settle(x, z) {
    for (let k = 0; k < 60; k++) {
      const a = k * 2.4, r = k * 0.55, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r, g = physics.groundAt(px, pz), w = physics.waterAt?.(px, pz); const hit = W.castRay(new R.Ray({ x: px, y: g + 9, z: pz }, { x: 0, y: -1, z: 0 }), 14, true, undefined, STATIC), y = hit ? g + 9 - hit.timeOfImpact : g; // a jetty or a pier counts as ground
      if (w != null && y < w + 0.3 || y > g + 7) continue; let free = true; for (let d = 0; d < 4 && free; d++) if (W.castRay(new R.Ray({ x: px, y: y + 0.7, z: pz }, { x: Math.sin(d * 1.571), y: 0, z: Math.cos(d * 1.571) }), 0.9, true, undefined, STATIC)) free = false; if (free) return { x: px, y, z: pz };
    }
    return { x, y: physics.groundAt(x, z), z };
  }
  function build() {
    const all = places(); C.spots.forEach(([label, dx, dz], i) => { const p = label ? all.find((q) => q.label === label) : { x: 0, z: 0 }; if (!p) throw Error(`[patkas] no place called ${label}`); const at = settle(p.x + dx, p.z + dz), m = new THREE.Mesh(modelGeometry('ex.patka'), MAT.solid); m.position.set(at.x, at.y + 0.75, at.z); m.castShadow = true; m.name = 'golden-patka'; m.visible = false; scene.add(m); st.list.push({ i, m, ...at, got: own.got.includes(i) }); }); st.ready = true;
  }
  let hum = null; function sing(v) { const c = audio.ctx, m = audio.master; if (!c || !m) return; if (!hum) { if (v <= 0) return; const g = c.createGain(); g.gain.value = 0; for (const f of [659, 988]) { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f; const a = c.createGain(); a.gain.value = 0.5; o.connect(a); a.connect(g); o.start(); } g.connect(m); hum = g; } hum.gain.setTargetAtTime(v * 0.035 * (0.7 + 0.3 * Math.sin(st.t * 5)), c.currentTime, 0.08); }
  function take(q) {
    q.got = true; q.m.visible = false; own.got.push(q.i); save.touch(); wallet.add(C.each); const n = own.got.length, all = C.spots.length; audio.ding?.(988); setTimeout(() => audio.ding?.(1319), 130);
    if (n < all) stage.banner('Golden patka', `${n} of ${all}   +$${C.each}`, { sec: 3 }); else { wallet.add(C.all); wear(C.gold); stage.banner('Heavy is the head', `All ${all} golden patkas   +$${C.all.toLocaleString('en-AU')}`); }
  }
  void hud;
  return {
    st, own, PATKAS, take, get found() { return own.got.length; },
    update(dt) {
      if (!st.ready) { if (physics.world.colliders.len() > 100) build(); return; } if (dt <= 0) return; st.t += dt; const p = controls.focus(), car = controls.mode === 'drive'; let best = 1e9;
      for (const q of st.list) {
        if (q.got) { q.m.visible = false; continue; } const d = Math.hypot(q.x - p.x, q.z - p.z); q.m.visible = d < C.show; if (!q.m.visible) continue; q.m.rotation.y = st.t * 1.3 + q.i; q.m.position.y = q.y + 0.75 + Math.sin(st.t * 2 + q.i) * 0.07; best = Math.min(best, d);
        if (d < C.reach + (car ? 1.3 : 0) && Math.abs(q.y - p.y) < 2.6) take(q);
      }
      sing(best < C.hum ? 1 - best / C.hum : 0);
    },
  };
}
