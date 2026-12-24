// Street races against three others. A board stands at each start; drive up, E, three two one. The rivals are cars that are in traffic
// anyway, lent to the race: they follow the same lanes with a speed for every metre (corners, braking points) and pass whatever is slow.
import { RACE } from './raceConfig.js';
import { place } from '../world/scatter.js';

const PLACE = ['1st', '2nd', '3rd', '4th'];

/** A closed road for the race: one lane from the corners, with how fast each point can be taken. */
export function raceLane(nav, corners) {
  const raw = []; for (let i = 0; i + 1 < corners.length; i++) { const leg = nav.astar(corners[i], corners[i + 1]); leg.pop(); for (const p of leg) { const q = raw[raw.length - 1]; if (!q || Math.hypot(p.x - q.x, p.z - q.z) > 0.6) raw.push({ x: p.x, z: p.z }); } }
  // Even steps of 3 m, so that corners are measured the same way everywhere.
  const pts = [{ ...raw[0], s: 0 }]; let left = 3; for (let i = 1; i < raw.length; i++) { const a = raw[i - 1], b = raw[i], l = Math.hypot(b.x - a.x, b.z - a.z); let at = left; while (at <= l) { pts.push({ x: a.x + (b.x - a.x) * at / l, z: a.z + (b.z - a.z) * at / l, s: pts.length * 3 }); at += 3; } left = at - l; }
  for (let pass = 0; pass < 2; pass++) for (let i = 1; i + 1 < pts.length; i++) { pts[i].x = (pts[i - 1].x + pts[i].x * 2 + pts[i + 1].x) / 4; pts[i].z = (pts[i - 1].z + pts[i].z * 2 + pts[i + 1].z) / 4; }
  let s = 0; pts.forEach((p, i) => { if (i) s += Math.hypot(p.x - pts[i - 1].x, p.z - pts[i - 1].z); p.s = s; });
  return { name: 'race', pts, len: s, exits: [], branches: [] };
}
/** The ordinary lane at this place that runs the same way: { L, s }. */
export function realLane(lanes, x, z, tx, tz) {
  let b = null, bd = 1e9; const n = Math.hypot(tx, tz) || 1;
  for (const L of lanes) for (let i = 0; i + 1 < L.pts.length; i++) {
    const p = L.pts[i], d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d >= bd) continue;
    const q = L.pts[i + 1], l = Math.hypot(q.x - p.x, q.z - p.z) || 1; if (((q.x - p.x) * tx + (q.z - p.z) * tz) / l / n > 0.6) { bd = d; b = { L, s: p.s }; }
  }
  return b;
}
export function racePace(lane, top) {
  const P = lane.pts, v = P.map((p, i) => { const a = P[Math.max(0, i - 2)], b = P[Math.min(P.length - 1, i + 2)], u = Math.atan2(p.x - a.x, p.z - a.z), w = Math.atan2(b.x - p.x, b.z - p.z), k = Math.abs(Math.atan2(Math.sin(w - u), Math.cos(w - u))) / 6; return i < 2 || i > P.length - 3 ? top : Math.min(top, Math.max(7, Math.sqrt(RACE.side / Math.max(k, 1e-4)))); });
  for (let i = P.length - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * RACE.brake * (P[i + 1].s - P[i].s)));
  return v;
}

export function createRaces({ world, controls, nav, traffic, wallet, hud, wanted, missions, stage, audio, save, police }) {
  const st = { on: null, won: 0, run: 0, last: null, asked: null, askT: 0 }, won = save.get('races', {}), lanes = traffic.graph.lanes, C = RACE, spot = (label) => { if (Array.isArray(label)) return { x: label[0], z: label[1] }; const p = (world.town?.places || []).find((q) => q.label === label) || world.places.find((q) => q.label === label); if (!p) throw Error(`[races] no place called ${label}`); return p; };
  const money = (n) => `$${n.toLocaleString('en-AU')}`, real = (x, z, tx, tz) => realLane(lanes, x, z, tx, tz);
  const races = C.list.map((r) => {
    const lane = raceLane(nav, r.corners.map(spot)), pace = racePace(lane, r.top / 3.6), a = lane.pts[0], b = lane.pts[2], l = Math.hypot(b.x - a.x, b.z - a.z), tx = (b.x - a.x) / l, tz = (b.z - a.z) / l, end = lane.pts[lane.pts.length - 1], pre = lane.pts[lane.pts.length - 3], el = Math.hypot(end.x - pre.x, end.z - pre.z) || 1, out = real(end.x, end.z, (end.x - pre.x) / el, (end.z - pre.z) / el);
    lane.exits = [{ lane: out.L.id, s: out.s, prob: 1 }]; const gates = []; for (let s = C.gate; s < lane.len - C.gate * 0.6; s += C.gate) gates.push(at(lane, s)); gates.push({ x: end.x, z: end.z, s: lane.len });
    const board = { x: a.x + tz * 4.1, z: a.z - tx * 4.1 }, y = world.terrain.getHeight(board.x, board.z) + 0.05; place('ex.race', board.x, y, board.z, { rot: Math.atan2(-tx, -tz) }); // on the kerb, facing whoever drives up
    (world.town?.places || world.places).push({ kind: 'race', x: a.x, z: a.z, label: r.name });
    const race = { ...r, lane, pace, a, yaw: Math.atan2(tx, tz), tx, tz, gates, y };
    controls.interact.register({ id: `race-${r.id}`, key: 'E', range: C.start, inCar: true, enabled: () => !st.on && !missions.active && !wanted.stars && controls.mode === 'drive' && ok(controls.car), position: () => ({ x: a.x, y: controls.car?.position.y ?? y, z: a.z }), label: () => `Press E to race ${r.name}  ${money(r.entry)}`, action: () => start(race) });
    return race;
  });
  function at(lane, s) { let i = 0; while (i + 1 < lane.pts.length && lane.pts[i + 1].s < s) i++; return { x: lane.pts[i].x, z: lane.pts[i].z, s }; }
  function ok(c) { return !!c && !c.dead && !c.cfg.air && !c.cfg.boat && !c.cfg.machine && !c.cfg.rig; }
  const beep = (f) => audio.ding?.(f);

  function start(race) {
    if (wallet.cash < race.entry) { hud.message(`The entry is ${money(race.entry)}`, 2.6, '#e5533d'); return false; }
    const lent = C.rivals.map((id) => traffic.cars.find((c) => c.id === id)).filter((c) => c && !c.busy && !c.suspended); if (!lent.length) { hud.message('Nobody turned up. Try again later', 2.6); return false; }
    wallet.add(-race.entry); const car = controls.car, grid = lent.length * C.grid; car.body.teleport(race.a.x, car.position.y + 0.15, race.a.z, race.yaw); st.run++;
    const rivals = lent.map((c, k) => { const keep = { cruise: c.cruise, noJack: c.noJack, pickExit: c.pickExit }; traffic.relocate(c, race.lane, grid - k * C.grid + 2); c.v = 0; c.busy = c.noJack = true; c.urgent = false; c.race = { pace: race.pace, go: false, k: C.skill[k], boost: 1, room: C.pass }; const mark = { kind: 'rival', x: c.pos.x, z: c.pos.z, label: C.names[k] }; world.places.push(mark); return { c, keep, mark, done: 0, name: C.names[k] }; });
    st.on = { race, car, rivals, t: -C.count - 0.6, s: 0, i: 0, said: 9, place: rivals.length + 1 }; world.racing = true;
    missions.add({ id: 'streetrace', quiet: true, name: race.name, reward: 0, steps: [{ text: () => (st.on ? `*${PLACE[st.on.place - 1]}* of ${st.on.rivals.length + 1}` : ''), r: C.ring, points: () => race.gates, each: (run, n) => { beep(n === race.gates.length ? 988 : 740); if (n === race.gates.length) finish(); } }], lost: () => lost(), end: (run, good) => { if (st.on && !good) over(); } });
    missions.start('streetrace', true); return true;
  }
  function lost() { const o = st.on; if (!o || o.t < 0) return null; if (controls.mode !== 'drive' || controls.car !== o.car) return o.t > 1 ? 'You left the car' : null; if (o.car.dead) return 'The car is wrecked'; if (o.off > C.lost) return 'You left the race'; return null; }
  function finish() {
    const o = st.on, n = 1 + o.rivals.filter((r) => r.done).length, r = o.race; st.last = { id: r.id, place: n, t: o.t }; const sec = `${Math.floor(o.t / 60)}:${String(Math.floor(o.t % 60)).padStart(2, '0')}`; over();
    if (n === 1) { st.won++; won[r.id] = (won[r.id] || 0) + 1; save.touch(); wallet.add(r.prize); stage.banner('Race won', `${r.name}   ${sec}   +${money(r.prize)}`); } else { if (n === 2) wallet.add(r.entry); stage.banner(`${PLACE[n - 1]} place`, n === 2 ? `${r.name}   ${sec}   Entry money back` : `${r.name}   ${sec}`, { good: false }); }
  }
  /** Hand the cars back to the traffic, wherever they are. */
  function over() {
    const o = st.on; if (!o) return; st.on = null; world.racing = false; for (const { c, keep, mark } of o.rivals) { const i = world.places.indexOf(mark); if (i >= 0) world.places.splice(i, 1); c.race = null; Object.assign(c, keep); c.busy = false; if (c.lane === o.race.lane) { const q = real(c.pos.x, c.pos.z, c.fwd.x, c.fwd.z); c.lane = q.L; c.s = q.s; } }
  }
  return {
    st, races, start, over, RACE,
    update(dt) {
      const o = st.on; if (!o) return; const { race, car } = o; if (missions.active !== 'streetrace') { over(); return; } o.t += dt;
      if (o.t < 0) { // on the grid
        const n = Math.ceil(-o.t); if (n !== o.said && n <= C.count) { o.said = n; hud.message(String(n), 0.85, '#e9b949'); beep(440); } const b = car.body.body; b.setLinvel({ x: 0, y: Math.min(0, b.linvel().y), z: 0 }, true); b.setAngvel({ x: 0, y: 0, z: 0 }, true); return;
      }
      if (o.said) { o.said = 0; hud.message('Go', 1, '#7fce86'); beep(880); for (const r of o.rivals) r.c.race.go = true; }
      // Where the player is on the road: the nearest point not far from the last one.
      const P = race.lane.pts, p = car.position; let bi = o.i, bd = 1e9; for (let i = Math.max(0, o.i - 20); i < Math.min(P.length, o.i + 60); i++) { const d = (P[i].x - p.x) ** 2 + (P[i].z - p.z) ** 2; if (d < bd) { bd = d; bi = i; } } o.i = bi; o.s = P[bi].s; o.off = Math.sqrt(bd);
      let n = 1; for (const r of o.rivals) { const c = r.c; if (c.dead) { r.mark.x = c.pos.x; r.mark.z = c.pos.z; continue; } if (!r.done && c.lane !== race.lane) r.done = o.t; const s = r.done ? 1e9 : c.s, gap = s - o.s; if (gap > 0) n++; if (c.race) c.race.boost = 1 + Math.max(C.catchUp.ahead, Math.min(C.catchUp.behind, -gap / C.catchUp.per * 0.2)); if (r.done && c.race) { c.race = null; c.cruise = r.keep.cruise; } r.mark.x = c.pos.x; r.mark.z = c.pos.z; } o.place = n;
      void police;
    },
  };
}
