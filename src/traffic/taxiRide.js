// Taxis take you places: whistle for one (B on foot) or walk up to one that has stopped, set a waypoint on the map, get in (E). Watch the
// city go by, or press E again to skip to the end. The fare goes by the metre.
import { sampleLane } from './laneGraph.js';

export const TAXI = { base: 8, perMetre: 0.035, cruise: 58 / 3.6, hailRange: 150, stopFar: 4.5, wait: 25, camera: 8.2, minTrip: 45, skipFade: 0.7, spawn: [48, 85] }; // $; $ per metre; m/s; m; m; s a hailed taxi waits

export function createTaxiRide({ world, controls, traffic, police, nav, wallet, hud, wanted, clock, audio, combat }) {
  const P = controls.player, input = controls.input, taxis = traffic.service.taxis || [], lanes = traffic.graph.lanes, st = { ride: null, hail: null, trips: 0, last: null }, _p = {};
  const pos = (t) => t.pos, free = (t) => traffic.cars.includes(t) && !t.dead && !t.suspended, fare = (m) => (world.property?.owns('taxi') ? 0 : Math.round(TAXI.base + m * TAXI.perMetre));
  const release = (t) => { if (!t) return; t.pickExit = t.pickBranch = t.extraTarget = null; t.cruise = t.cruise0 ?? t.cruise; t.busy = false; };
  /** Brake to stand still `left` metres on. */
  const stopIn = (left) => (left < 0.6 ? 0 : Math.sqrt(2 * 2.4 * Math.max(0, left - 0.4)));
  function follow(t, dest) {
    const route = police.routeTo(t.lane, dest.lane); if (t.lane !== dest.lane && !route.length || t.lane === dest.lane && t.s > dest.s - 6) { const e = t.lane.exits[0]; if (!e) return false; const rest = police.routeTo(lanes[e.lane], dest.lane); if (!rest.length && lanes[e.lane] !== dest.lane) return false; route.splice(0, route.length, e.lane, ...rest); }
    let k = 0; const next = (list) => { for (const e of list) { const i = route.indexOf(e.lane, k); if (i >= 0 && i <= k + 1) { k = i + 1; return e; } } return null; };
    t.pickExit = (exits) => next(exits) || exits.find((e) => route.includes(e.lane)) || null; t.pickBranch = (b) => { const i = route.indexOf(b.lane, k); if (i === k) { k++; return true; } return false; }; t.route = route; return true;
  }
  const length = (t, dest) => { if (t.lane === dest.lane && dest.s > t.s) return dest.s - t.s; let m = t.lane.len - t.s; for (const id of t.route || []) m += lanes[id] === dest.lane ? 0 : lanes[id].len; return m + dest.s; };

  function hail() {
    const p = P.position; if (st.ride) return; if (wanted.stars) { hud.message('No taxi stops with the police about', 2.6, '#e5533d'); return; } whistle();
    const lp = police.nearestLanePoint(p.x, p.z, (q) => !q.lane.road?.highway && !q.lane.road?.rural); if (!lp || Math.hypot(lp.x - p.x, lp.z - p.z) > 30) { hud.message('Go to a street first', 2.4); return; }
    let t = null, bd = TAXI.hailRange; for (const q of taxis) { if (!free(q) || q.busy) continue; const d = Math.hypot(q.pos.x - p.x, q.pos.z - p.z); if (d < bd) { bd = d; t = q; } }
    const dest = { lane: lp.lane, s: Math.max(2, Math.min(lp.lane.len - 3, lp.s ?? 0)) };
    if (!t || !(t.busy = follow(t, dest)) || length(t, dest) > 260) { // none on its way here: one turns the corner
      release(t); t = taxis.filter((q) => free(q) && !q.busy).sort((a, b) => Math.hypot(b.pos.x - p.x, b.pos.z - p.z) - Math.hypot(a.pos.x - p.x, a.pos.z - p.z))[0]; if (!t) { hud.message('No taxi in town right now', 2.4); return; }
      let lane = dest.lane, s = dest.s - TAXI.spawn[0]; if (s < 2) { const back = lanes.find((l) => l.len > 20 && l.exits.some((e) => lanes[e.lane] === dest.lane)); if (back) { lane = back; s = Math.max(1, back.len + s); const more = lanes.find((l) => l.len > 40 && l.exits.some((e) => lanes[e.lane] === back)); if (s < 2 && more) { lane = more; s = more.len - 30; } } else s = 1; } traffic.relocate(t, lane, s); follow(t, dest);
    }
    t.busy = true; t.cruise0 ??= t.cruise; t.cruise = TAXI.cruise; st.hail = { t, dest, wait: 0, age: 0 }; t.extraTarget = () => { const left = t.lane === dest.lane ? dest.s - t.s : 1e9; return left < -1 ? Infinity : left > 60 ? Infinity : stopIn(left); }; hud.message('Taxi coming', 1.8);
  }
  function whistle() { const ctx = audio.ctx, m = audio.master; if (!ctx || !m) return; const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime; o.type = 'sine'; o.frequency.setValueAtTime(1500, t); o.frequency.linearRampToValueAtTime(2700, t + 0.16); o.frequency.setValueAtTime(1900, t + 0.24); o.frequency.linearRampToValueAtTime(3000, t + 0.42); o.frequency.linearRampToValueAtTime(1700, t + 0.6); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.07, t + 0.03); g.gain.setValueAtTime(0.0, t + 0.19); g.gain.linearRampToValueAtTime(0.08, t + 0.27); g.gain.linearRampToValueAtTime(0, t + 0.62); o.connect(g); g.connect(m); o.start(t); o.stop(t + 0.65); }

  function board(t) {
    if (wanted.stars) { hud.message('Lose the police first', 2.4, '#e5533d'); return; } const wp = nav.waypoint; if (!wp) { hud.message('Set a waypoint on the map first', 3); hud.note?.('Tab opens the map', 3); return; }
    const lp = police.nearestLanePoint(wp.x, wp.z, (q) => !q.lane.road?.highway && q.lane.exits.length > 0), dest = { lane: lp.lane, s: Math.max(3, Math.min(lp.lane.len - 2, lp.s ?? 0)) }; if (!follow(t, dest)) { hud.message('The driver does not know the way', 2.6); return; }
    const m = length(t, dest); if (Math.hypot(wp.x - P.position.x, wp.z - P.position.z) < TAXI.minTrip) { release(t); hud.message('You can walk that', 2.4); return; } const cost = fare(m); if (wallet.cash < cost) { release(t); hud.message(`The fare is $${cost}`, 2.6, '#e5533d'); return; }
    st.hail = null; t.busy = true; t.cruise0 ??= t.cruise; t.cruise = TAXI.cruise; st.ride = { t, dest, cost, m, t0: 0, dist: P.state.dist, first: P.state.firstPerson, skip: 0, start: clock?.hour }; if (P.state.firstPerson) P.setFirstPerson(false);
    P.state.riding = true; P.character.root.visible = false; P.state.dist = TAXI.camera; P.state.yaw = Math.atan2(t.fwd.x, t.fwd.z); P.state.pitch = 0.22; t.extraTarget = () => { const r = st.ride; if (!r || r.t !== t) return Infinity; if (r.t0 < 0.9) return 0; const left = t.lane === dest.lane ? dest.s - t.s : 1e9; return left > 60 ? Infinity : stopIn(Math.max(0, left)); };
    hud.message(wp.label ? `To ${wp.label}` : 'On the way', 2.6); hud.note?.(`Fare $${cost}  \u00b7  E skip the ride  \u00b7  F get out`, 5);
  }
  function alight(full) {
    const r = st.ride; if (!r) return; const t = r.t, p = t.pos, f = t.fwd; st.ride = null; const share = full ? 1 : Math.min(1, Math.max(0.25, r.done / r.m || 0)), pay = r.cost ? Math.max(TAXI.base, Math.round(r.cost * share)) : 0; wallet.add(-pay); st.trips++; st.last = { pay, full };
    P.state.riding = false; P.character.root.visible = true; P.state.dist = Math.min(r.dist, 5); controls.respawnAt({ x: p.x + f.z * 2.7, y: p.y + 0.1, z: p.z - f.x * 2.7 }, Math.atan2(f.x, f.z)); if (r.first) P.setFirstPerson(true); if (full) nav.clear?.(); hud.message(pay ? `$${pay} for the taxi` : 'Your own taxi', 2.4); t.extraTarget = () => (r.gone > 2 ? Infinity : 0); r.gone = 0; st.off = r;
  }
  for (const t of taxis) controls.interact.register({ id: `${t.id}-ride`, key: 'E', range: 4.2, enabled: () => !st.ride && free(t) && t.v < 1.2 && !wanted.stars && P.position.x < 4000, position: () => pos(t), label: () => (nav.waypoint ? 'Press E to take the taxi' : 'Press E to take a taxi (set a waypoint first)'), action: () => board(t) });

  return {
    st, TAXI, hail, board, get riding() { return !!st.ride; },
    update(dt, real) {
      if (st.off) { st.off.gone += dt; if (st.off.gone > 3) { release(st.off.t); st.off = null; } }
      const h = st.hail; if (h) { h.age += dt; const near = Math.hypot(h.t.pos.x - P.position.x, h.t.pos.z - P.position.z); if (h.t.v < 0.4 && near < 40) h.wait += dt; if (!free(h.t) || h.wait > TAXI.wait || h.age > 60 || controls.mode !== 'walk') { release(h.t); st.hail = null; } }
      const r = st.ride; if (!r) { if (controls.mode === 'walk' && !P.state.swim && P.position.x < 4000 && input.pressed('KeyB')) hail(); return; }
      const t = r.t; if (!free(t) || combat.ko || controls.mode !== 'walk') { st.ride = null; P.state.riding = false; P.character.root.visible = true; release(t); return; }
      r.t0 += dt; r.done = r.m - Math.max(0, length(t, r.dest)); P.teleport({ x: t.pos.x, y: t.pos.y + 0.35, z: t.pos.z }, P.state.yaw, true); P.state.vy = 0; P.character.root.visible = false;
      if (r.skip > 0) { r.skip += real; if (r.skip > TAXI.skipFade + 0.35 && !r.moved) { r.moved = true; const min = r.m / 11 / 60; traffic.relocate(t, r.dest.lane, Math.max(1, r.dest.s - 1.2)); t.v = 0; if (clock?.running) clock.set((clock.hour + min / 60 * 6) % 24); } if (r.skip > TAXI.skipFade + 0.8) { hud.fade(false); alight(true); } return; }
      if (r.t0 > 1.2 && input.pressed('KeyE')) { r.skip = 1e-3; hud.fade(true); return; } if (r.t0 > 1 && input.pressed('KeyF')) { alight(false); return; }
      if (t.lane === r.dest.lane && r.dest.s - t.s < 1.6 && t.v < 0.5) alight(true); void sampleLane; void _p;
    },
  };
}
