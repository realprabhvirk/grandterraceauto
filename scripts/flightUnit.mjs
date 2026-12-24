// Flight physics in plain Node: each aircraft must take off, climb, turn, stall and lose control when broken.
// Usage: .\dev.cmd node scripts/flightUnit.mjs
import { FLY } from '../src/flight/flightConfig.js';
import { flightStep, rot } from '../src/flight/flightModel.js';
let bad = 0; const check = (n, ok, d = '') => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}  ${d}`); };
const H = 1 / 60;
function sim(type, { alt = 0, v = 0, dmg = {}, t = 20, input }) {
  const c = FLY[type], s = { q: { x: 0, y: 0, z: 0, w: 1 }, v: { x: 0, y: 0, z: v }, p: { x: 0, y: alt, z: 0 }, w: { x: 0, y: 0, z: 0 } }, o = { t: 0 }, log = { roll: 0, airAt: null, maxAlt: alt, minAlt: alt, stall: 0 };
  const d = { wingL: false, wingR: false, tail: false, engine: 1, ...dmg };
  for (let k = 0; k < t / H; k++) {
    o.t = k * H; const i = { pitch: 0, roll: 0, yaw: 0, power: 1, gear: 0, ...input(o.t, s, o) }, ground = s.p.y <= 0.001;
    flightStep(s, i, c, d, ground ? 3 : 0, o);
    s.v.x += o.ax * H; s.v.y += o.ay * H; s.v.z += o.az * H; if (ground && s.v.y < 0) s.v.y = 0;
    const k2 = Math.min(1, 5.5 * o.grip * H); for (const a of 'xyz') s.w[a] += (o['w' + a] - s.w[a]) * k2;
    const q = s.q, w = s.w, h = H / 2, n = { x: q.x + h * (w.x * q.w + w.y * q.z - w.z * q.y), y: q.y + h * (w.y * q.w + w.z * q.x - w.x * q.z), z: q.z + h * (w.z * q.w + w.x * q.y - w.y * q.x), w: q.w - h * (w.x * q.x + w.y * q.y + w.z * q.z) }, m = Math.hypot(n.x, n.y, n.z, n.w);
    for (const a of 'xyzw') q[a] = n[a] / m;
    for (const a of 'xyz') s.p[a] += s.v[a] * H; if (s.p.y < 0) s.p.y = 0;
    if (s.p.y > 1 && log.airAt == null) log.airAt = { t: o.t, z: s.p.z, v: o.speed };
    log.maxAlt = Math.max(log.maxAlt, s.p.y); if (alt) log.minAlt = Math.min(log.minAlt, s.p.y); if (o.stall) log.stall += H; log.roll += s.w.z * H;
    if (![s.p.x, s.p.y, s.v.x, q.w].every(Number.isFinite)) throw new Error('NaN');
  }
  return { s, o, log };
}
const head = (q) => { const f = rot(q, 0, 0, 1, {}); return Math.atan2(f.x, f.z); };
for (const [type, c] of Object.entries(FLY)) {
  let r = sim(type, { t: 30, input: (t, s, o) => ({ gear: 1, pitch: o.speed > c.vr && (o.pitchAng || 0) < 0.18 ? 0.7 : 0 }) });
  check(`${type} takes off`, r.log.airAt && r.log.airAt.z < 850 && r.log.maxAlt > 60, JSON.stringify(r.log.airAt && { run: +r.log.airAt.z.toFixed(0), v: +r.log.airAt.v.toFixed(0), alt: +r.log.maxAlt.toFixed(0) }));
  r = sim(type, { t: 20, input: () => ({ pitch: 0 }) });
  check(`${type} stays on the ground without pulling up`, r.log.maxAlt < 0.5, `alt ${r.log.maxAlt.toFixed(2)}`);
  r = sim(type, { alt: 300, v: c.vmax * 0.8, t: 40, input: () => ({}) });
  check(`${type} holds height and settles at top speed`, Math.abs(r.s.p.y - 300) < 25 && Math.abs(r.o.speed - c.vmax) < c.vmax * 0.06, `alt ${r.s.p.y.toFixed(0)} v ${r.o.speed.toFixed(0)}/${c.vmax}`);
  r = sim(type, { alt: 300, v: c.vmax * 0.7, t: 8, input: (t) => ({ roll: t < 0.8 / c.roll ? 1 : 0.0001 }) });
  check(`${type} turns right when banked right`, head(r.s.q) < -0.5 && r.s.p.y > 230, `heading ${head(r.s.q).toFixed(2)} alt ${r.s.p.y.toFixed(0)}`);
  r = sim(type, { alt: 400, v: c.vs * 1.3, t: 25, input: () => ({ power: 0, pitch: 0.5 }) });
  check(`${type} stalls and sinks with no power`, r.log.stall > 1 && r.s.p.y < 390, `stall ${r.log.stall.toFixed(1)} s alt ${r.s.p.y.toFixed(0)}`);
  r = sim(type, { alt: 400, v: c.vmax * 0.8, t: 5, dmg: { wingR: true }, input: () => ({}) });
  check(`${type} without its right wing rolls right and falls`, r.log.roll > 3 && r.s.p.y < 380, `roll ${r.log.roll.toFixed(1)} alt ${r.s.p.y.toFixed(0)}`);
  r = sim(type, { alt: 700, v: c.vmax * 0.7, t: 14, input: (t, s, o) => ({ pitch: 1 }) });
  check(`${type} can loop or climb hard without NaN`, Number.isFinite(r.s.p.y), `alt ${r.s.p.y.toFixed(0)}`);
}
console.log(bad ? `${bad} FAILED` : 'all passed'); process.exit(bad ? 1 : 0);
