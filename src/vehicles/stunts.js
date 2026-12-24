// Unique stunt jumps: hit a ramp fast, fly in slow motion, land on the wheels. Pays well the first time and a little every time after.
import { STUNT as C } from './stuntConfig.js';

export function createStunts({ world, controls, wallet, hud }) {
  const st = { armed: null, air: null, slow: 1, last: null, car: null };
  const jumps = C.jumps.map((j, i) => ({ ...j, i, c: Math.cos(j.yaw), s: Math.sin(j.yaw) }));
  let done = new Set();
  try { done = new Set(JSON.parse(localStorage.getItem(C.key) || '[]')); } catch { /* a private window: this visit only */ }
  const keep = () => { try { localStorage.setItem(C.key, JSON.stringify([...done])); } catch { /* same */ } };
  const upright = (q) => 1 - 2 * (q.x * q.x + q.z * q.z);
  /** Where a point is on a ramp: along the jump and across it. */
  const on = (j, p) => { const dx = p.x - j.x, dz = p.z - j.z; return { along: dx * j.s + dz * j.c, across: dx * j.c - dz * j.s }; };
  const drop = () => { if (st.car) st.car.body.liftCap = null; st.armed = null; st.air = null; st.slow = 1; };

  function finish(landed, car) {
    const a = st.air, p = car.position; drop();
    const far = Math.hypot(p.x - a.x, p.z - a.z), ok = landed && far >= C.need, spin = Math.round(Math.abs(a.spin) * 57.3 / 90) * 90, first = ok && !done.has(a.j.i);
    st.last = { jump: a.j.i, ok, distance: +far.toFixed(1), height: +a.high.toFixed(1), air: +a.t.toFixed(2), spin };
    if (!ok) { if (a.t > C.minAir) hud.message('Stunt failed', 2.2, '#e5533d'); return; }
    if (first) { done.add(a.j.i); keep(); }
    const all = first && done.size === jumps.length, pay = first ? C.first : C.again;
    wallet.add(pay + (all ? C.all : 0));
    hud.message(all ? `Every stunt jump done  $${pay + C.all}` : `${first ? 'Unique stunt bonus' : 'Stunt jump'}  $${pay}`, 4, '#7fce86');
    hud.note?.([`${far.toFixed(0)} m far`, `${a.high.toFixed(1)} m high`, spin && `${spin}\u00b0 spin`, `jump ${done.size} of ${jumps.length}`].filter(Boolean).join('  \u00b7  '), 4);
  }

  return {
    st, jumps,
    get done() { return done; },
    reset() { done = new Set(); keep(); },
    get timeScale() { return st.slow; },
    /** dt: game time, real: wall clock. */
    update(dt, real) {
      const c = controls.mode === 'drive' ? controls.car : null, car = c && !c.cfg.air && !c.cfg.water && !c.dead ? c : null, b = car?.body;
      if (!b?.body || (st.car && st.car !== car)) { if (st.air || st.armed) drop(); st.car = car; return; }
      st.car = car;
      const p = car.position, v = b.body.linvel(), grounded = b.state.grounded || 0;
      if (st.air) {
        const a = st.air; a.t += dt; a.real += real; a.high = Math.max(a.high, p.y - a.y); a.spin += b.body.angvel().y * dt;
        st.slow = a.t > C.slowAfter && a.real < C.slowMax && !a.down ? C.slow : 1;
        if (grounded >= 2) { b.liftCap = null; a.down += dt; if (a.down > C.settle) finish(upright(b.body.rotation()) > 0.6 && a.t - a.down > C.minAir, car); }
        else { a.down = 0; if (a.t > 9) finish(false, car); }
        return;
      }
      if (st.armed) {
        const o = on(st.armed, p);
        if (o.along > C.ramp.l / 2 - 1.5 && grounded < 2 && v.y > 0.5) st.air = { j: st.armed, x: p.x, y: p.y, z: p.z, t: 0, real: 0, high: 0, spin: 0, down: 0 };
        else if (Math.abs(o.along) > C.ramp.l || Math.abs(o.across) > C.ramp.w) drop();
        return;
      }
      for (const j of jumps) {
        if (Math.abs(p.x - j.x) > 12 || Math.abs(p.z - j.z) > 12) continue;
        const o = on(j, p);
        if (Math.abs(o.across) < C.ramp.w / 2 + 0.3 && o.along > -C.ramp.l / 2 - 1 && o.along < C.ramp.l / 2 && v.x * j.s + v.z * j.c > C.minSpeed) { st.armed = j; b.liftCap = C.lift; break; }
      }
    },
  };
}
