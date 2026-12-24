// Every job opens with a short film: Harmz, the place, and what the job is done with. Black bars, three shots, Space skips.
import * as THREE from 'three';
import { modelGeometry } from '../art/assets.js';
import { MAT } from '../art/materials.js';
import { groups, GROUP } from '../physics/physicsWorld.js';
import { BANK } from '../town/fitOut.js';

const STATIC_ONLY = groups(GROUP.PLAYER, GROUP.STATIC);
export function createFilms({ scene, cinema, controls, people, physics, world, vehicles, jobs, pigeons, rides, machines, audio }) {
  const q = new URLSearchParams(location.search), off = q.has('cam') && !q.has('films'), P = controls.player, lerp = (a, b, k) => a + (b - a) * k, a = new THREE.Vector3(), d = new THREE.Vector3(), look = new THREE.Vector3();
  const clear = (from, to) => { d.subVectors(to, from); const l = d.length(); d.divideScalar(l); return !physics.world.castRay(new physics.RAPIER.Ray(from, d), l - 0.4, true, undefined, STATIC_ONLY); };
  /** The compass direction with the best view of a point, starting from `yaw`. */
  function openSide(x, y, z, r, h, yaw) { let best = yaw; for (let k = 0; k < 12; k++) { const b = yaw + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.52; let free = true; for (const [s, u] of [[0, 1], [0.35, 1], [0.35, 0.7]]) { a.set(x + Math.sin(b + s) * r * u, y + h * u, z + Math.cos(b + s) * r * u); if (!clear(look.set(x, y + 1.4, z), a)) { free = false; break; } } if (free) { best = b; break; } } return best; }
  const above = (x, y, z) => Math.max(y, Math.max(physics.groundAt(x, z), physics.waterAt?.(x, z) ?? -1e9) + 0.5);
  /** Circle something slowly while the camera closes in and comes down. */
  const orbit = (dur, fov, at, { r0, r1, h0, h1, turn = 0.35, yaw = 0, up = 1.3, enter = null, leave = null }) => { let b = yaw; return { dur, fov, enter() { enter?.(); const p = at(); b = openSide(p.x, p.y, p.z, r0, h0, yaw); }, leave, cam(k, t, c) { const p = at(), w = b + turn * k, r = lerp(r0, r1, k), x = p.x + Math.sin(w) * r, z = p.z + Math.cos(w) * r; c.position.set(x, above(x, p.y + lerp(h0, h1, k), z), z); c.lookAt(p.x, p.y + up, p.z); } }; };
  const him = () => { const p = controls.focus?.() || P.position; return { x: p.x, y: p.y ?? P.position.y, z: p.z }; }, onFoot = () => controls.mode === 'walk';
  const harmz = () => orbit(3, 34, him, onFoot() ? { r0: 2.7, r1: 1.75, h0: 1.35, h1: 1.62, up: 1.5, yaw: P.state.yaw + 0.5, turn: -0.4 } : { r0: 9, r1: 6.5, h0: 1.4, h1: 1.8, up: 0.9, yaw: 0.6 });
  const spot = (label) => { const s = jobs.spot(label); return { x: s.x, y: physics.groundAt(s.x, s.z), z: s.z }; }, place = (label, o = {}) => orbit(3.6, 46, () => spot(label), { r0: 34, r1: 21, h0: 17, h1: 6, up: 2.5, turn: 0.4, ...o });
  const thing = (get, o) => orbit(3.2, 38, () => { const p = get(); return { x: p.x, y: p.y, z: p.z }; }, { r0: 7.5, r1: 5.2, h0: 0.9, h1: 1.7, up: 0.8, turn: 0.7, ...o });
  const person = (id) => { const p = people.list.find((o) => o.id === id); return p ? orbit(3.2, 32, () => p.pos, { r0: 3.3, r1: 2.0, h0: 1.2, h1: 1.6, up: 1.48, yaw: p.yaw - 0.3, turn: 0.5 }) : null; };
  const boat = () => vehicles.cars.find((c) => c.type === 'jetski' && !c.impounded && c.position.x < 2000), combine = () => machines.find((m) => m.model.header) || null;
  let bird = null;
  const LIST = {
    pigeons: () => { const p = pigeons.list.find((o) => o.state !== 'gone' && o.root) || null; return [harmz(), p && orbit(3.4, 30, () => p.pos, { r0: 5, r1: 2.2, h0: 1.0, h1: 0.4, up: 0.15, turn: 0.6, enter() { bird ??= new THREE.Mesh(modelGeometry('robot.pigeon'), MAT.solid); if (!bird.parent) scene.add(bird); bird.position.copy(p.pos); bird.visible = true; }, leave() { if (bird) bird.visible = false; } }), place('Terrace Tower', { r0: 130, r1: 95, h0: 70, h1: 50, up: 20 })]; },
    cleaner: () => [harmz(), place('Quick Stop'), person('cleaner')],
    pizza: () => [place('Pizza Napoli', { r0: 24, r1: 13, h0: 8, h1: 2.6, up: 2.4 }), harmz(), place('City Plaza', { r0: 110, r1: 80, h0: 60, h1: 42, up: 10 })],
    lake: () => [place('Wattle Lake Jetty', { r0: 60, r1: 36, h0: 24, h1: 6 }), boat() && thing(() => boat().position, { r0: 6, r1: 4, up: 0.5 }), harmz()],
    harvest: () => [place('Redbank Fields', { r0: 90, r1: 55, h0: 34, h1: 11 }), combine() && thing(() => combine().pose, { r0: 13, r1: 9, h0: 1.2, h1: 2.6, up: 1.8 }), harmz()],
    race: () => [place('Terrace Stadium', { r0: 120, r1: 90, h0: 60, h1: 34, up: 8 }), rides?.saloon && thing(() => rides.saloon.position, { r0: 5.6, r1: 3.9, h0: 0.6, h1: 1.0, up: 0.6, turn: 1.1 }), harmz()],
    bank: () => {
      const b = world.town?.shops.find((s) => s.kind === 'bank'); if (!b) return [harmz()]; const V = BANK.vault, F = b.F, on = () => { b.film = true; }, walk = (x0, z0, x1, z1, h) => (k, t, c) => { const e = k * k * (3 - 2 * k), p = F.toW(lerp(x0, x1, e), lerp(z0, z1, e)), v = F.toW(lerp(0.6, V.x, Math.min(1, e * 1.5)), V.z); c.position.set(p.x, F.y + h, p.z); c.lookAt(v.x, F.y + 1.25, v.z); };
      return [place('Terrace Savings Bank', { r0: 27, r1: 14, h0: 5, h1: 1.9, up: 3.2, yaw: F.rot - 0.25, turn: 0.45 }), { dur: 4.2, fov: 40, enter: on, cam: walk(-6.5, -1.8, -5.5, -7.3, 1.5), leave() { b.film = false; } }, rides?.saloon && thing(() => rides.saloon.position, { r0: 5.6, r1: 4.2, h0: 0.7, h1: 1.1, up: 0.6, turn: 0.9 }), harmz()];
    },
    dubai: () => [harmz(), place('Airport', { r0: 120, r1: 80, h0: 40, h1: 22, up: 6 }), person('sunny')],
  };
  /** A drum hit on every cut. */
  function hit(i) { const c = audio.ctx, m = audio.master; if (!c || !m) return; const t = c.currentTime + 0.12, o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(i ? 74 : 98, t); o.frequency.exponentialRampToValueAtTime(34, t + 0.5); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.6, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.1); o.connect(g); g.connect(m); o.start(t); o.stop(t + 1.2); }
  return {
    LIST, get off() { return off; },
    /** Show the opening of a job, then call go(). False when there is none (or in tests). */
    open(m, go) { if (off || !LIST[m.id] || cinema.active) return false; const list = LIST[m.id]().filter(Boolean); list.forEach((s, i) => { const e = s.enter; s.enter = () => { e?.(); hit(i); }; }); cinema.play(list, go); return true; },
  };
}
