// Hit somebody's car and now and then the driver has had enough: they stop, get out, shout, and come for you, in the car or out of it. When it is
// over they get back in and drive on. Knock them out and the car stays where it is, empty.
export const RAGE = { chance: 0.45, speed: [2.5, 15], health: 35, again: 38, out: 0.7, leave: 30, back: 16 }; // share of hits; m/s of the hit that make people angry rather than hurt; health the car still needs; s between two; s until the door opens; m they follow; s they may take to walk back

export function createRoadRage({ traffic, peds, combat, controls, wanted, missions, world, audio, chatter }) {
  const st = { on: null, wait: 0, count: 0, forced: false }, C = RAGE;
  combat.on('carHit', (e) => {
    const t = e.car; if (st.on || !traffic.cars.includes(t) || t.busy || t.dead || t.isPolice || t.service === 'bus' || t.cfg.two || t.id === 'traffic-x6') return;
    if (!st.forced && (st.wait > 0 || wanted.stars || world.racing || missions.active === 'streetrace' || Math.random() > C.chance)) return; if (e.speed < C.speed[0] || e.speed > C.speed[1] || (t.health ?? 100) < C.health) return;
    st.forced = false; st.on = { t, q: null, k: 0, phase: 'stop' }; t.busy = t.noJack = true; t.keepJack = t.service ? !['sedan', 'van'].includes(t.service) : false; t.extraTarget = () => 0; st.count++;
  });
  const door = (t) => { const f = t.fwd, s = t.cfg.W / 2 + 0.75, z = t.cfg.seat[2]; return { x: t.pos.x - f.z * s + f.x * z, y: t.pos.y, z: t.pos.z + f.x * s + f.z * z }; }; // the driver sits on the right
  function free(t) { t.busy = false; t.noJack = t.keepJack; t.extraTarget = null; t.noDriver = false; }
  function getOut(o) {
    const q = peds.peds.find((p) => p.cohort === 'crowd' && !p.event && !p.dog && p.away) || peds.peds.find((p) => p.cohort === 'crowd' && !p.event && !p.dog && Math.hypot(p.pos.x - o.t.pos.x, p.pos.z - o.t.pos.z) > 70); if (!q) return false;
    const p = door(o.t); let li = 0, idx = 1, bd = 1e9; peds.graph.lines.forEach((L, a) => L.forEach((v, b) => { if (!b || b >= L.length - 1) return; const d = (v.x - p.x) ** 2 + (v.z - p.z) ** 2; if (d < bd) { bd = d; li = a; idx = b; } })); peds.place(q, li, idx);
    q.pos.set(p.x, world.terrain.driveHeight?.(p.x, p.z, p.y + 0.5) ?? p.y, p.z); q.event = true; q.state = 'fight'; q.fight = { t: 0, cd: 1.1, swing: null, back: 'walk', rage: true }; o.q = q; o.t.noDriver = true; audio.snap?.(); chatter.say(q, 'hit', true); return true;
  }
  return {
    st, RAGE,
    update(dt) {
      st.wait -= dt; const o = st.on; if (!o || dt <= 0) return; o.k += dt; const { t, q } = o, p = controls.focus();
      if (t.dead || !traffic.cars.includes(t)) { if (q) q.event = false; t.busy = false; t.extraTarget = null; st.on = null; st.wait = C.again; return; }
      if (o.phase === 'stop') { if (t.v < 0.5 && o.k > C.out) { if (getOut(o)) { o.phase = 'angry'; o.k = 0; } else { free(t); st.on = null; st.wait = C.again; } } return; }
      if (q.state === 'dead' || q.state === 'down') { q.event = false; o.k = 0; if (o.phase !== 'out') { o.phase = 'out'; t.noJack = t.keepJack; } // nobody in it: help yourself
        if (Math.hypot(t.pos.x - p.x, t.pos.z - p.z) > 90) { free(t); st.on = null; } st.wait = C.again; return; }
      if (o.phase === 'out') { free(t); st.on = null; return; }
      if (o.phase === 'angry' && (q.state !== 'fight' || Math.hypot(q.pos.x - t.pos.x, q.pos.z - t.pos.z) > C.leave)) { q.state = 'fight'; q.fight = { t: 0, cd: 9, swing: null, back: 'walk', rage: true, goal: door(t) }; o.phase = 'back'; o.k = 0; return; }
      if (o.phase === 'back' && (q.fight?.arrived || q.state !== 'fight' || o.k > C.back)) { q.event = false; q.fight = null; q.state = 'walk'; peds.sendAway(q); audio.snap?.(); free(t); st.on = null; st.wait = C.again; }
    },
  };
}
