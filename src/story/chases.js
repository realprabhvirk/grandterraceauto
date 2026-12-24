// Every few minutes the police are after somebody else: a getaway car tears past with two patrol cars behind it. Stop it (ram it, shoot
// it, block the road) and they pay. The cars are borrowed from the traffic, like the rivals of a street race.
import { raceLane, racePace, realLane } from './races.js';
import { RACE } from './raceConfig.js';

export const CHASE = {
  first: 210, every: [200, 340], from: 170, to: 300, past: 32, // s; m away where it starts and ends; how close to you it has to pass
  top: 104, cops: [15, 29], reward: [350, 650], stop: 45,      // km/h; m behind; $; health at which it gives up
  cars: ['traffic-x0', 'traffic-x3', 'traffic-x2', 'traffic-0', 'traffic-3'],
};

export function createChases({ world, controls, nav, traffic, wallet, hud, wanted, missions, audio, life }) {
  const C = CHASE, lanes = traffic.graph.lanes, st = { on: null, wait: C.first, seen: 0, stopped: 0, told: false, siren: 0 };
  const mark = { kind: 'event', label: 'Police chase', x: 0, z: 0 }, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const show = (on) => { const i = world.places.indexOf(mark); if (on && i < 0) world.places.push(mark); else if (!on && i >= 0) world.places.splice(i, 1); };
  const free = (c) => c && !c.busy && !c.suspended && !c.dead && traffic.cars.includes(c);
  const pts = lanes.filter((l) => l.town && l.len > 40).flatMap((l) => l.pts.filter((_, i) => i % 6 === 2).map((p) => ({ x: p.x, z: p.z })));

  /** A way through the streets that comes past p. */
  function route(p) {
    const ring = pts.filter((q) => { const d = dist(q, p); return d > C.from && d < C.to; });
    if (ring.length < 8) return null;
    for (let n = 0; n < 7; n++) {
      const a = ring[Math.floor(Math.random() * ring.length)], b = ring.filter((q) => (q.x - p.x) * (a.x - p.x) + (q.z - p.z) * (a.z - p.z) < 0);
      if (!b.length) continue;
      const lane = raceLane(nav, [a, { x: p.x, z: p.z }, b[Math.floor(Math.random() * b.length)]]);
      if (lane.len > 320 && lane.len < 1500 && Math.min(...lane.pts.map((q) => dist(q, p))) < C.past) return lane;
    }
    return null;
  }
  /** A long way round for a car that is chased by you alone: starts close by, five random corners. */
  function longRoute(p) {
    const a = pts.filter((q) => { const d = dist(q, p); return d > 45 && d < 95; }); if (!a.length) return null;
    for (let n = 0; n < 6; n++) { const from = a[Math.floor(Math.random() * a.length)], corners = [from]; for (let k = 0; k < 5; k++) corners.push(pts[Math.floor(Math.random() * pts.length)]); const lane = raceLane(nav, corners); if (lane.len > 1200) return lane; }
    return null;
  }
  function start(p = controls.focus(), { alone = false } = {}) {
    const run = C.cars.map((id) => traffic.cars.find((c) => c.id === id)).find((c) => free(c) && (alone || dist(c.pos, p) > 110));
    const cops = alone ? [] : traffic.cars.filter((c) => c.trafficCop && free(c) && dist(c.pos, p) > 110);
    if (!run || !alone && !cops.length) return false;
    const lane = alone ? longRoute(p) : route(p); if (!lane) return false;
    const pace = racePace(lane, C.top / 3.6), end = lane.pts[lane.pts.length - 1], pre = lane.pts[lane.pts.length - 3], out = realLane(lanes, end.x, end.z, end.x - pre.x, end.z - pre.z);
    if (!out) return false;
    lane.exits = [{ lane: out.L.id, s: out.s, prob: 1 }];
    const lend = (c, s) => { const keep = { cruise: c.cruise, noJack: c.noJack }; traffic.relocate(c, lane, s); c.v = 16; c.busy = c.noJack = true; c.race = { pace, go: true, k: 1, boost: 1, room: RACE.pass }; return { c, keep }; };
    st.on = { lane, run: lend(run, 44), cops: cops.map((c, k) => lend(c, 44 - C.cops[k])), t: 0, still: 0, end: 0, pay: 0, alone }; st.seen++;
    return true;
  }
  function over() {
    const o = st.on; if (!o) return;
    st.on = null; st.siren = world.chaseSiren = 0; show(false); st.wait = C.every[0] + Math.random() * (C.every[1] - C.every[0]);
    for (const { c, keep } of [o.run, ...o.cops]) {
      c.race = c.extraTarget = null; c.busy = false; c.copFlashT = 0; Object.assign(c, keep);
      if (c.lane === o.lane) { const q = realLane(lanes, c.pos.x, c.pos.z, c.fwd.x, c.fwd.z); if (q) { c.lane = q.L; c.s = q.s; } }
    }
  }
  return {
    st, start, over, CHASE,
    update(dt) {
      const p = controls.focus(), o = st.on;
      if (!o) { if (!life.st.on || p.x > 4000 || wanted.stars || missions.active || world.racing) return; if ((st.wait -= dt) <= 0 && !start(p)) st.wait = 15; return; }
      if (dt <= 0) return;
      o.t += dt; const r = o.run.c, d = dist(r.pos, p); mark.x = r.pos.x; mark.z = r.pos.z; show(d < 260 && !o.end);
      o.cops.forEach(({ c }, k) => { c.copFlashT = 1; if (!c.race) return; const gap = (r.lane === c.lane ? r.s - c.s : 60) - C.cops[k]; c.race.boost = Math.max(0.55, Math.min(1.3, 1 + gap / 40)); });
      st.siren = o.alone ? 0 : Math.max(0, 1 - Math.min(...o.cops.map(({ c }) => dist(c.pos, p))) / 170); world.chaseSiren = st.siren;
      if (d < 90 && !st.told && !o.alone) { st.told = true; hud.note?.('Police chase. Stop the car in front and they pay you', 4.5); }
      if (!o.end) {
        o.still = r.v < 0.8 ? o.still + dt : 0;
        if (r.dead || (r.health ?? 100) < C.stop || o.still > 3.5) { // that is it for them
          o.end = 0.01; r.race = null; r.extraTarget = () => 0;
          if (o.alone) st.stopped++; else if (d < 75) { o.pay = Math.round((C.reward[0] + Math.random() * (C.reward[1] - C.reward[0])) / 10) * 10; st.stopped++; }
          o.cops.forEach(({ c }, k) => { c.race = null; const at = r.s - 9 - k * 7; c.extraTarget = () => (c.lane === r.lane ? Math.sqrt(10 * Math.max(0, at - c.s)) : Infinity); });
        } else if (r.lane !== o.lane || o.t > (o.alone ? 240 : 120)) over();
        return;
      }
      o.end += dt;
      if (o.pay && o.end > 1.4) { wallet.add(o.pay); hud.message(`Getaway car stopped  $${o.pay}`, 3.4, '#7fce86'); o.pay = 0; audio.ding?.(990); }
      if (o.end > 14) over();
    },
  };
}
