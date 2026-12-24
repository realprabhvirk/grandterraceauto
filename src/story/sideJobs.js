// Work that comes with the vehicle, as in the old days: a stolen taxi takes fares, an ambulance collects patients, a patrol car goes after
// getaway cars. E at a standstill starts, the next one follows by itself, getting out ends it. Runs on the mission engine.
export const SIDE = {
  stop: 1.4, reach: 7, drop: 9, pause: 1.6,               // m/s that counts as stopped; m to the person, to the door; s before the next one
  fare: { near: [80, 230], far: [260, 950], base: 14, perMetre: 0.11, tip: 0.6, pace: 11.5, spare: 16, every: 5, bonus: 200 }, // m; $; share of the fare for being quick; m/s; s
  patient: { count: 3, near: [90, 330], each: 130, bonus: 150, pace: 11.5, spare: 40 },
  police: { pay: [320, 520] },
};

export function createSideJobs({ world, controls, peds, traffic, wallet, hud, wanted, missions, chases, audio, stage, save }) {
  const C = SIDE, career = save.get('career', { side: 0, jobs: 0 }), st = { kind: null, n: 0, earned: 0, again: 0, ped: null, list: [], to: null, idle: 0, last: null }, dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), pick = (a) => a[Math.floor(Math.random() * a.length)], me = () => controls.car?.position || controls.player.position;
  const kindOf = (c) => (!c || c.dead ? null : c.taxi ? 'taxi' : c.emergency?.kind === 'ambulance' ? 'ambulance' : c.emergency?.kind === 'police' ? 'police' : null), driving = () => (controls.mode === 'drive' ? controls.car : null), stopped = () => Math.abs(driving()?.body.state.speed ?? 9) < C.stop;
  const road = []; for (const l of traffic.graph.lanes) if (l.town && !l.slow && !l.road?.highway) for (let i = 1; i < l.pts.length; i += 5) road.push(l.pts[i]);
  const roadBy = (p) => { let b = null, bd = 1e9; for (const q of road) { const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2; if (d < bd) { bd = d; b = q; } } return { x: b.x, z: b.z, d: Math.sqrt(bd) }; };
  // Places on a footpath with a road beside them.
  const spots = []; peds.graph.lines.forEach((L, li) => { if (L.length > 3) for (let i = 1; i < L.length - 1; i += 3) { const r = roadBy(L[i]); if (r.d < 7.5) spots.push([li, i, L[i].x, L[i].z, r]); } });
  const doors = () => (world.town?.places || []).filter((q) => q.label && !['stunt', 'race', 'sale', 'owned', 'radar'].includes(q.kind) && q.x > 300 && q.x < 1010);
  function somebody(p, [a, b], action) { const s = pick(spots.filter((q) => { const d = Math.hypot(q[2] - p.x, q[3] - p.z); return d > a && d < b; })), q = s && peds.peds.find((o) => o.cohort === 'crowd' && !o.event && !o.dog && (o.away || dist(o.pos, p) > 110)); if (!q) return null; peds.place(q, s[0], s[1]); q.event = true; q.state = 'pause'; q.timer = 1e9; q.action = action; return { q, road: s[4], action }; }
  function free(o) { if (!o) return; o.q.event = false; if (o.q.state === 'pause') { o.q.action = null; o.q.timer = 1; } }
  const keep = (o) => { if (o && !o.in) { const q = o.q, p = me(); q.state = 'pause'; q.timer = 1e9; q.action = o.action; q.yaw = Math.atan2(p.x - q.pos.x, p.z - q.pos.z); } }, lift = (o) => { o.in = true; peds.sendAway(o.q); audio.snap?.(); };
  const lost = (r) => { const c = driving(); if (!c || c !== r.d.car) return r.t > 0.6 ? 'quit' : null; if (c.dead) return 'It is a wreck'; if (st.list.some((o) => !o.in && ['dead', 'down', 'fight'].includes(o.q.state))) return 'You were supposed to help'; return null; };
  const clear = () => { st.list.forEach((o) => free(o)); st.list = []; }, begin = (id) => { missions.start(id, true); if (missions.st.run) missions.st.run.d.car = driving(); }, time = (m, pace, spare) => Math.round(m / pace + spare);
  const paid = (n, text) => { wallet.add(n); st.earned += n; st.n++; career.side += n; career.jobs++; save.touch(); hud.message(text, 2.6, '#7fce86'); st.last = { kind: st.kind, n }; st.again = C.pause; }, over = (run, ok) => { clear(); if (!ok) { const n = st.n, e = st.earned; st.again = 0; if (n) hud.note?.(`${n} done, $${e.toLocaleString('en-AU')} earned`, 4); st.kind = null; st.n = st.earned = 0; } };

  missions.add({ id: 'side-taxi', quiet: true, name: 'Taxi', reward: 0, end: over, lost, steps: [
    { text: 'Pick up the *fare*', enter: () => { const o = somebody(me(), C.fare.near, 'wave'); if (o) st.list = [o]; }, at: () => ({ ...(st.list[0]?.road || me()), r: C.reach, label: 'Fare' }), until: (r) => { const o = st.list[0]; if (!o) return 'Nobody needs a taxi here'; keep(o); if (dist(me(), o.q.pos) < C.reach + 2 && stopped()) { lift(o); return true; } return r.t > 150 ? 'They took another one' : null; } },
    { text: () => `Take them to *${st.to?.label || ''}*`, enter: (r) => { const p = me(), all = doors(), ok = all.filter((q) => { const d = dist(q, p); return d > C.fare.far[0] && d < C.fare.far[1]; }); const q = pick(ok.length ? ok : all); st.to = { ...roadBy(q), label: q.label }; st.m = dist(st.to, p) * 1.3; st.pay = Math.round(C.fare.base + st.m * C.fare.perMetre); r.clock = time(st.m, C.fare.pace, C.fare.spare); }, late: 'They got out at a red light', at: () => ({ x: st.to.x, z: st.to.z, r: C.drop, label: st.to.label }), until: (r) => {
      if (dist(me(), st.to) > C.drop || !stopped()) return null; const all = time(st.m, C.fare.pace, C.fare.spare), tip = Math.round(st.pay * C.fare.tip * Math.max(0, r.clock / all)), o = st.list[0], s = spots.reduce((b, q) => { const d = Math.hypot(q[2] - st.to.x, q[3] - st.to.z); return d < b[0] ? [d, q] : b; }, [1e9, null])[1]; if (o && s) { peds.place(o.q, s[0], s[1]); o.in = false; }
      const bonus = (st.n + 1) % C.fare.every === 0 ? C.fare.bonus : 0; paid(st.pay + tip + bonus, `$${st.pay}${tip ? `  tip $${tip}` : ''}${bonus ? `  bonus $${bonus}` : ''}`); return true; } },
  ] });
  missions.add({ id: 'side-ambulance', quiet: true, name: 'Ambulance', reward: 0, end: over, lost, steps: [
    { text: () => `Pick up the *patients*  *${st.list.filter((o) => o.in).length} / ${st.list.length}*`, enter: (r) => { const p = me(); st.list = []; let m = 0, at = p; for (let k = 0; k < C.patient.count; k++) { const o = somebody(at, C.patient.near, 'bent'); if (!o) break; st.list.push(o); m += dist(at, o.road) * 1.35; at = o.road; } m += dist(at, hospital()) * 1.35; st.m = m; r.d.next = -1; r.clock = time(m, C.patient.pace, C.patient.spare); }, late: 'Too late for one of them', until: (r) => {
      if (!st.list.length) return 'A quiet day. Nobody is ill'; const k = st.list.findIndex((o) => !o.in); st.list.forEach(keep); if (k < 0) return true; const o = st.list[k]; if (r.d.next !== k) { r.d.next = k; missions.aim({ ...o.road, r: C.reach, label: 'Patient' }); } if (dist(me(), o.q.pos) < C.reach + 2 && stopped()) lift(o); return null; } },
    { text: 'Bring them to the *hospital*', keepTime: true, late: 'Too late for one of them', at: () => ({ ...hospital(), r: C.drop, label: 'Terrace Hospital' }), until: () => { if (dist(me(), hospital()) > C.drop || !stopped()) return null; const n = st.list.length; paid(n * C.patient.each + C.patient.bonus, `${n} patients  $${n * C.patient.each + C.patient.bonus}`); return true; } },
  ] });
  missions.add({ id: 'side-police', quiet: true, name: 'Vigilante', reward: 0, end: (run, ok) => { if (chases.st.on) chases.over(); over(run, ok); }, lost, steps: [
    { text: 'Stop the *getaway car*', enter: (r) => { r.d.n = chases.st.stopped; r.d.on = false; for (let k = 0; k < 6 && !r.d.on; k++) r.d.on = chases.start(me(), { alone: true }); }, follow: () => { const c = chases.st.on?.run.c; return c ? { x: c.pos.x, y: c.pos.y, z: c.pos.z } : null; }, at: () => { const c = chases.st.on?.run.c; return c ? { x: c.pos.x, z: c.pos.z, r: 3, label: 'Getaway car' } : { ...me(), r: 3 }; }, until: (r) => {
      if (!r.d.on) return 'Nothing on the radio'; if (chases.st.stopped > r.d.n) { const n = Math.round((C.police.pay[0] + Math.random() * (C.police.pay[1] - C.police.pay[0])) / 10) * 10; paid(n, `Stopped  $${n}`); return true; } if (!chases.st.on) return 'They got away'; const c = chases.st.on.run.c; if (r.t - (r.d.a || 0) > 2.5) { r.d.a = r.t; missions.aim({ x: c.pos.x, z: c.pos.z, r: 3, label: 'Getaway car' }); } return null; } },
  ] });
  const hosp = roadBy((world.town?.places || []).find((q) => q.label === 'Terrace Hospital') || { x: 562, z: -80 }); function hospital() { return { x: hosp.x, z: hosp.z }; }
  const NAME = { taxi: 'take fares', ambulance: 'collect patients', police: 'chase criminals' };
  controls.interact.register({ id: 'side-job', key: 'E', range: 3, inCar: true, enabled: () => { const c = driving(); return !!kindOf(c) && !missions.active && !world.racing && !wanted.stars && st.again <= 0 && Math.abs(c.body.state.speed) < 3 && me().x < 4000; }, position: () => { const p = me(); return { x: p.x + 2.6, y: p.y, z: p.z }; }, label: () => `Press E to ${NAME[kindOf(driving())]}`, action: () => { st.kind = kindOf(driving()); st.n = st.earned = 0; begin(`side-${st.kind}`); } });

  return {
    st, career, SIDE, spots, kindOf,
    update(dt) { if (st.again > 0 && dt > 0 && (st.again -= dt) <= 0) { st.again = 0; if (st.kind && kindOf(driving()) === st.kind && !missions.active && !wanted.stars) begin(`side-${st.kind}`); else if (st.kind) over(null, false); } void stage; },
  };
}
