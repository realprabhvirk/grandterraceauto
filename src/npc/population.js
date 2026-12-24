// Keeps the streets around you alive: walkers and cars you have left behind are quietly moved to footpaths and lanes near you, always
// out of sight. How many there should be depends on the district, the hour and the weather. Fixed people (shops, benches, jobs), buses,
// taxis, patrols and farm utes are never touched.
import * as THREE from 'three';
import { sampleLane } from '../traffic/laneGraph.js';
import { groups, GROUP } from '../physics/physicsWorld.js';

const STATIC = groups(GROUP.PLAYER, GROUP.STATIC);

export const LIFE = {
  // First match wins: [x0, x1, z0, z1, walkers, cars] within the radii below.
  zones: [[600, 1000, -245, 100, 44, 14], [300, 612, -245, 75, 44, 14], [300, 640, -505, -240, 20, 9], [640, 1010, -505, -240, 11, 10], [300, 405, 50, 160, 8, 3], [-280, 300, -240, 240, 13, 7]], other: [1, 3],
  hours: [[0, 0.25], [5, 0.3], [7, 0.8], [9, 1], [18, 1], [21, 0.75], [23, 0.4], [24, 0.25]], rain: 0.55, // share of the walkers by hour, and in the rain
  carHours: [[0, 0.35], [5, 0.4], [7, 1], [20, 1], [23, 0.5], [24, 0.35]],
  walkers: { near: 24, far: 80, lost: 100, shown: 56 }, cars: { near: 80, far: 165, lost: 200, gap: 15, shown: 125 }, every: 0.22, ahead: 0.6, // metres; shown: from here they may appear in plain sight; every: seconds between looks; ahead: share put where you are looking
  jump: 60, first: { walkers: 7, cars: 26 }, // after a jump this far (respawn, taxi, start) the street is filled at once, from these distances
};
const at = (table, h) => { for (let i = 1; i < table.length; i++) if (h <= table[i][0]) { const [a, va] = table[i - 1], [b, vb] = table[i]; return va + (vb - va) * (h - a) / (b - a); } return 1; };

export function createPopulation({ peds, traffic, camera, world, weather, physics }) {
  const S = 24, key = (x, z) => `${Math.floor(x / S)},${Math.floor(z / S)}`, paths = new Map(), lanes = new Map(), st = { on: false, t: 0, moved: 0, movedCars: 0, want: [0, 0], have: [0, 0], last: null, fills: 0 };
  const put = (m, x, z, v) => { const k = key(x, z); if (!m.has(k)) m.set(k, []); m.get(k).push(v); };
  peds.graph.lines.forEach((line, li) => { if (line.length > 3) for (let i = 1; i < line.length - 1; i++) put(paths, line[i].x, line[i].z, [li, i, line[i].x, line[i].z]); });
  traffic.graph.lanes.forEach((lane, li) => { if (lane.len < 12) return; const p = {}; for (let s = 5; s < lane.len - 6; s += 9) { sampleLane(lane, s, p); put(lanes, p.x, p.z, [li, s, p.x, p.z]); } });
  const frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), ball = new THREE.Sphere(), cam = new THREE.Vector3();
  let look = 0; const seen = (x, z, r) => { ball.center.set(x, world.terrain.getHeight(x, z) + 1, z); ball.radius = r; return frustum.intersectsSphere(ball); };
  /** Nothing solid between the player and this spot? (Then it is on a street you can look down, not behind a building.) */
  const ray = physics && new physics.RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 }); function open(p, q, d) { if (!ray) return true; const y = world.terrain.getHeight(p.x, p.z) + 2.2, h = world.terrain.getHeight(q[2], q[3]) + 1.9; ray.origin.x = p.x; ray.origin.y = y; ray.origin.z = p.z; ray.dir.x = (q[2] - p.x) / d; ray.dir.y = (h - y) / d; ray.dir.z = (q[3] - p.z) / d; return !physics.world.castRay(ray, d - 0.5, true, undefined, STATIC); }
  /** A random spot from a grid between two distances of p. */
  function spot(grid, p, near, far, ok) { for (let n = 0; n < 26; n++) { const ahead = Math.random() < LIFE.ahead, a = ahead ? look + (Math.random() - 0.5) * 1.9 : Math.random() * 6.283, d = near + Math.random() * (far - near), list = grid.get(key(p.x + Math.sin(a) * d, p.z + Math.cos(a) * d)); if (!list) continue; const q = list[(Math.random() * list.length) | 0], e = Math.hypot(q[2] - p.x, q[3] - p.z); if (e > near && e < far && ok(q, e) && (!ahead || grid !== paths || n > 18 || open(p, q, e))) return q; } return null; }
  const movable = (c) => !c.isPolice && !c.farm && !c.suspended && !c.busy && /^(traffic|taxi|van)-/.test(c.id);

  return {
    st, LIFE,
    zone(p) { for (const [x0, x1, z0, z1, w, c] of LIFE.zones) if (p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1) return [w, c]; return LIFE.other; },
    update(dt, { focus, hour = 13 }) {
      if (!st.on || focus.x > 4000) return; const jumped = !st.last || Math.hypot(focus.x - st.last.x, focus.z - st.last.z) > LIFE.jump; st.last ??= { x: 0, z: 0 }; st.last.x = focus.x; st.last.z = focus.z;
      if (jumped) { st.fills++; for (let n = 0; n < 60; n++) if (!this.look(focus, hour, true)) break; }
      if ((st.t -= dt) > 0) return; st.t = LIFE.every; this.look(focus, hour, false);
    },
    /** One look around: at most one walker and one car are moved. fill: right after a jump nothing was on screen yet. Returns true if something moved. */
    look(focus, hour, fill) {
      let did = false; camera.getWorldPosition(cam); frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); { const e = camera.matrixWorld.elements; look = Math.atan2(-e[8], -e[10]); }
      const [w0, c0] = this.zone(focus), wet = weather ? 1 - (1 - LIFE.rain) * weather.st.rain : 1, W = LIFE.walkers, C = LIFE.cars, want = Math.round(w0 * at(LIFE.hours, hour) * wet), wantCars = Math.round(c0 * at(LIFE.carHours, hour));
      let have = 0, spare = null, extra = null; for (const q of peds.peds) { if (q.home || q.event || q.area === 'park' || q.state === 'dead' || q.state === 'down' || q.state === 'fight') continue; const d = q.away ? 1e9 : Math.hypot(q.pos.x - focus.x, q.pos.z - focus.z); if (d < W.lost) { have++; if (!extra && d > W.near && !seen(q.pos.x, q.pos.z, 1.5)) extra = q; } else if (!spare) spare = q; }
      if (have < want && spare) { const s = spot(paths, focus, fill ? LIFE.first.walkers : W.near, W.far, (q, e) => (fill || e > W.shown || !seen(q[2], q[3], 1.5)) && !peds.peds.some((o) => !o.away && Math.abs(o.pos.x - q[2]) < 2.5 && Math.abs(o.pos.z - q[3]) < 2.5)); if (s) { peds.place(spare, s[0], s[1]); st.moved++; did = true; } }
      else if (have > want + 2 && extra) peds.sendAway(extra);
      let cars = 0, far = null; for (const c of traffic.cars) { if (!movable(c)) continue; const d = Math.hypot(c.pos.x - focus.x, c.pos.z - focus.z); if (d < C.lost) cars++; else if (!far) far = c; }
      if (cars < wantCars && far) { const s = spot(lanes, focus, fill ? LIFE.first.cars : C.near, C.far, (q, e) => (fill || e > C.shown || !seen(q[2], q[3], 4)) && !traffic.cars.some((o) => Math.hypot(o.pos.x - q[2], o.pos.z - q[3]) < C.gap)); if (s) { traffic.relocate(far, traffic.graph.lanes[s[0]], s[1]); st.movedCars++; did = true; } }
      st.want[0] = want; st.want[1] = wantCars; st.have[0] = have; st.have[1] = cars; return did;
    },
  };
}
