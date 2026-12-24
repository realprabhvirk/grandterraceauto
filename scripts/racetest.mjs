// Street races: the boards, the grid, rivals that drive the road, overtaking, winning, losing, leaving, and the cars going back to traffic.
//   GTA_URL=http://127.0.0.1:5180/ node scripts/racetest.mjs [grid] [rivals] [win] [leave] [lap [dash] [north] [long]]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const only = process.argv.slice(2), run = (n) => !only.length || only.includes(n), fails = []; mkdirSync('shots/race', { recursive: true });
const check = (name, ok, info) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(info)}`); if (!ok) fails.push(name); };
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }), errs = [], p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', (e) => errs.push(e.message + (e.stack || '').split('\n')[1]));
await p.goto(`${process.env.GTA_URL || 'http://127.0.0.1:5173/'}?cam=player&shot=1&story=1&newgame`); await p.waitForFunction(() => window.__gta?.ready, null, { timeout: 60000 });
await p.evaluate(() => { const g = __gta; if (!g.story.st.on) g.story.start(); g.story.clock.set(13); window.wait = (ms) => new Promise((r) => setTimeout(r, ms));
  // Sit in a fast car at the start of a race.
  window.atStart = async (id) => { const r = g.races.races.find((q) => q.id === id), c = window.mine ??= g.vehicles.cars.find((q) => !q.hero && !q.dead && q.type === 'sedan'); if (g.controls.mode !== 'drive') { g.debug.enter(g.vehicles.cars.indexOf(c)); await wait(300); } g.controls.car.body.teleport(r.a.x, g.world.terrain.getHeight(r.a.x, r.a.z) + 0.6, r.a.z, r.yaw + 0.4); await wait(1200); return r; }; });
const shot = (n) => p.screenshot({ path: `shots/race/${n}.jpg`, type: 'jpeg', quality: 86 });

if (run('grid')) {
  const r = await p.evaluate(() => __gta.races.races.map((q) => ({ id: q.id, len: Math.round(q.lane.len), gates: q.gates.length, slow: Math.round(Math.min(...q.pace) * 3.6), lap: Math.round(q.lane.pts.reduce((t, s, i, P) => t + (i ? (s.s - P[i - 1].s) / q.pace[i] : 0), 0)), kink: +Math.max(...q.lane.pts.map((s, i, P) => { if (!i || i > P.length - 2) return 0; const a = Math.atan2(s.x - P[i - 1].x, s.z - P[i - 1].z), c = Math.atan2(P[i + 1].x - s.x, P[i + 1].z - s.z); return Math.abs(Math.atan2(Math.sin(c - a), Math.cos(c - a))); })).toFixed(2) })));
  check('three routes on the road network, no hairpin kinks', r.length === 3 && r.every((q) => q.len > 1200 && q.gates > 6 && q.kink < 0.9), r);
}
if (run('rivals')) {
  const s = await p.evaluate(async () => { const g = __gta, r = await atStart('dash'), c = g.controls.interact.current, cash = g.wallet.cash; const label = c && (typeof c.label === 'function' ? c.label() : c.label); if (g.controls.mode === 'drive') g.races.start(r); await wait(300); return { mode: g.controls.mode, label, paid: cash - g.wallet.cash, rivals: g.races.st.on?.rivals.map((q) => [q.c.id, q.c.type, Math.round(q.c.s)]) }; }); await shot('grid');
  const m = await p.evaluate(async () => { const g = __gta, o = g.races.st.on, out = { held: 0, v: [], place: 0 }; await wait(1500); out.held = Math.abs(o.car.body.state.speed); await wait(2400); out.t = o.t; const s0 = o.rivals.map((q) => q.c.s); let top = 0, off = 0; for (let i = 0; i < 100; i++) { await wait(100); top = Math.max(top, ...o.rivals.map((q) => q.c.v * 3.6)); off = Math.max(off, ...o.rivals.map((q) => Math.abs(q.c.latOff))); } out.moved = o.rivals.map((q, k) => Math.round(q.c.s - s0[k])); out.top = Math.round(top); out.off = +off.toFixed(1); out.place = o.place; out.text = [...document.querySelectorAll('.gta-hud')].map((e) => e.textContent).find((t) => /of 4/.test(t)); return out; }); await shot('racing');
  check('rivals line up in front, wait for the count, then go hard', s.mode === 'drive' && /race Downtown Dash/.test(s.label || '') && s.paid === 100 && s.rivals?.length === 3 && m.held < 1 && m.moved.every((d) => d > 90) && m.top > 60 && m.place === 4 && !!m.text, { s, m });
  const l = await p.evaluate(async () => { const g = __gta, o = g.races.st.on, ids = o.rivals.map((q) => q.c); g.story.missions.fail('test'); await wait(400); return { on: !!g.races.st.on, racing: !!g.world.racing, back: ids.map((c) => [c.lane.name === 'race', !!c.race, !!c.busy, Math.round(c.cruise * 3.6)]), marks: g.world.places.filter((q) => q.kind === 'rival').length }; });
  check('afterwards they are ordinary traffic again', !l.on && !l.racing && l.back.every((q) => !q[0] && !q[1] && !q[2] && q[3] < 60) && !l.marks, l);
}
if (only.includes('lap')) for (const id of ['dash', 'north', 'long'].filter((q) => !only.some((o) => /^(dash|north|long)$/.test(o)) || only.includes(q))) { // slow: every rival drives a whole race through the traffic
  await p.evaluate(async (id) => { const g = __gta, r = await atStart(id); g.races.start(r); window.R = r; await wait(4200); const o = g.races.st.on; o.car.body.teleport(r.a.x + r.tz * 9, g.world.terrain.getHeight(r.a.x, r.a.z) + 0.6, r.a.z - r.tx * 9, 0); window.stuck = 0; }, id); const t0 = Date.now(), limit = 1000 * await p.evaluate(() => 30 + 1.75 * R.lane.pts.reduce((t, q, i, P) => t + (i ? (q.s - P[i - 1].s) / R.pace[i] : 0), 0)); let s; // the parked player makes them ease off
  do { await p.waitForTimeout(1000); s = await p.evaluate(() => { const o = __gta.races.st.on; if (!o) return null; o.off = 0; if (o.rivals.some((q) => !q.done && q.c.v < 1)) window.stuck++; return { t: Math.round(o.t), done: o.rivals.map((q) => Math.round(q.done)), at: o.rivals.map((q) => Math.round(q.c.s)), stuck: window.stuck }; }); } while (s && s.done.some((d) => !d) && Date.now() - t0 < limit);
  check(`${id}: all three finish`, !!s && s.done.every((d) => d > 0) && s.stuck < 12, s); await p.evaluate(async () => { __gta.story.missions.fail('test'); await wait(500); });
}
if (run('win')) {
  const w = await p.evaluate(async () => { const g = __gta, r = await atStart('dash'), cash = g.wallet.cash; g.races.start(r); await wait(4200); const car = g.controls.car, n = r.gates.length; for (let i = 0; i < n; i++) { const q = r.gates[i]; car.body.teleport(q.x, g.world.terrain.getHeight(q.x, q.z) + 0.6, q.z, 0); await wait(260); } await wait(700); return { last: g.races.st.last, won: g.races.st.won, gain: g.wallet.cash - cash, banner: g.story.stage.last, on: !!g.races.st.on }; });
  check('first over the line wins the prize', w.won === 1 && w.last?.place === 1 && w.gain === 500 && !w.on && /won/i.test(w.banner || ''), w); await shot('won');
  const q = await p.evaluate(async () => { const g = __gta, r = await atStart('dash'), cash = g.wallet.cash; g.races.start(r); await wait(4200); const o = g.races.st.on; o.rivals.slice(0, 2).forEach((k) => { k.c.s = r.lane.len - 3; }); await wait(1500); const car = g.controls.car; for (const q of r.gates) { car.body.teleport(q.x, g.world.terrain.getHeight(q.x, q.z) + 0.6, q.z, 0); await wait(260); } await wait(500); return { last: g.races.st.last, gain: g.wallet.cash - cash, on: !!g.races.st.on }; });
  check('two rivals in before you: third, and the entry is gone', q.last?.place === 3 && q.gain === -100 && !q.on, q);
}
if (run('leave')) {
  const w = await p.evaluate(async () => { const g = __gta, r = await atStart('north'); g.races.start(r); await wait(4300); const over0 = g.speeding ? null : 0; g.debug.teleport(-12, 48, 0); if (g.controls.mode === 'drive') g.controls.car.body.teleport(-900, 5, 200, 0); await wait(900); return { on: !!g.races.st.on, racing: !!g.world.racing, over0 }; });
  check('drive off somewhere else and the race is over', !w.on && !w.racing, w);
}
check('no page errors', !errs.length, errs.slice(0, 3)); await b.close();
console.log(fails.length ? `FAIL racetest: ${fails.join('; ')}` : 'PASS racetest'); process.exit(fails.length ? 1 : 0);
