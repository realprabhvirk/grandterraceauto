// A car of the story in the real traffic: it is lent from the streets, drives a route past the given corners and stops at the end.
// Follow it or chase it. Given back to the traffic afterwards.
import { raceLane, racePace, realLane } from './races.js';
import { RACE } from './raceConfig.js';

const CARS = ['traffic-x0', 'traffic-x3', 'traffic-x2', 'traffic-0', 'traffic-3', 'traffic-1', 'traffic-2'];
export function createLeadCars({ nav, traffic }) {
  return {
    /** corners = [[x, z], ...]; top km/h; from = metres along the route where it starts. */
    start(corners, { top = 50, from = 12, v = 6 } = {}) {
      const c = CARS.map((id) => traffic.cars.find((q) => q.id === id)).find((q) => q && !q.busy && !q.suspended && !q.dead); if (!c) return null;
      const lane = raceLane(nav, corners.map(([x, z]) => ({ x, z }))), pace = racePace(lane, top / 3.6), end = lane.pts[lane.pts.length - 1], pre = lane.pts[lane.pts.length - 3], out = realLane(traffic.graph.lanes, end.x, end.z, end.x - pre.x, end.z - pre.z), keep = { cruise: c.cruise, noJack: c.noJack, health: c.health }; lane.exits = out ? [{ lane: out.L.id, s: out.s, prob: 1 }] : [];
      traffic.relocate(c, lane, from); c.v = v; c.busy = c.noJack = true; c.health = 100; c.race = { pace, go: true, k: 1, boost: 1, room: RACE.pass };
      const h = { c, lane, end, over: false, get pos() { return c.pos; }, get left() { return c.lane === lane ? lane.len - c.s : 0; }, get done() { return c.lane !== lane || lane.len - c.s < 7; }, stop() { h.over = true; if (c.race) c.race.go = false; c.extraTarget = () => 0; },
        release() { c.race = c.extraTarget = null; c.busy = false; Object.assign(c, keep); if (c.lane === lane) { const q = realLane(traffic.graph.lanes, c.pos.x, c.pos.z, c.fwd.x, c.fwd.z); if (q) { c.lane = q.L; c.s = q.s; } } } };
      return h;
    },
  };
}
