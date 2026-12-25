// Can you really drive everything? node scripts/vehicletest.mjs [drive] [take] [arms] [types=tractor,bus]
// drive: every type settles, pulls away, steers, stays upright, stops and lets you out on the airport runway.
// take: F on the working machines, airport vehicles, garrison vehicles, a bus and a bicycle. arms: tank, jeep, helicopter, harvester, forklift.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const args = process.argv.slice(2), only = args.find((a) => a.startsWith('types='))?.slice(6).split(','), run = (n) => !args.filter((a) => !a.includes('=')).length || args.includes(n), SHOT = process.env.SHOT;
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }), fails = [];
const check = (name, ok, info = '') => { console.log(`${ok ? '✔' : '✘ FAIL'} ${name} ${typeof info === 'string' ? info : JSON.stringify(info)}`); if (!ok) fails.push(name); };
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } }), errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
  await page.goto(new URL('?cam=player&shot', process.env.GTA_URL || 'http://127.0.0.1:5173/').href);
  await page.waitForFunction(() => window.__gta?.ready, null, { timeout: 90000 });
  await page.evaluate(() => { window.wait = (ms) => new Promise((r) => setTimeout(r, ms)); window.key = (k, on) => __gta.controls.input.setVirtual(k, on); window.calm = () => { __gta.wanted.clear(true); __gta.police.reset(); __gta.army.standDown(); __gta.combat.setHp(100); }; });
  const shot = async (n) => { if (SHOT) { mkdirSync('shots/drive', { recursive: true }); await page.screenshot({ path: `shots/drive/${n}.jpg`, quality: 80, type: 'jpeg' }); } };
  const types = await page.evaluate(() => [...Object.entries(__gta.VEHICLE_TYPES).filter(([, c]) => !c.boat).map(([k]) => k), 'sedan']); // this course is a runway: boats are driven in watertest.mjs
  if (run('drive')) for (const type of types.filter((t) => !only || only.includes(t))) {
    const a = await page.evaluate(async (type) => {
      const g = __gta, cfg = g.VEHICLE_TYPES[type] || (await import('/src/vehicles/carTypes.js')).CAR_TYPES[type], x = 250, z = -705; calm(); g.debug.teleport(x + 8, z + 8, 0);
      const c = g.vehicles.spawn({ type, cfg, paint: '#3f7fc0', x, z, yaw: Math.PI / 2 }); if (!c) return { fail: 'no slot' }; await wait(700);
      const rest = { y: c.position.y - g.physics.groundAt(c.position.x, c.position.z), up: c.body.up().y }; g.controls.debugEnter(c); await wait(500); const p0 = { ...c.body.position }, mode = g.controls.mode;
      if (cfg.air) { key('Space', true); await wait(5200); key('Space', false); }
      const high = c.position.y - g.physics.groundAt(c.position.x, c.position.z); key('KeyW', true); await wait(3400); window.veh = c;
      return { rest, mode, high, speed: c.body.state.speed, dist: Math.hypot(c.body.position.x - p0.x, c.body.position.z - p0.z), up: c.body.up().y, hp: c.health, seated: g.controls.player.character.root.parent === c.model };
    }, type);
    await shot(type);
    const b = await page.evaluate(async () => {
      const g = __gta, c = window.veh, y0 = c.body.yaw(); key('KeyA', true); await wait(1100); key('KeyA', false); key('KeyW', false); let turn = c.body.yaw() - y0; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); const up = c.body.up().y;
      if (c.cfg.air) { key('KeyS', true); await wait(900); key('KeyS', false); await wait(1500); key('ShiftLeft', true); for (let k = 0; k < 60 && c.body.state.agl > 0.5; k++) await wait(200); key('ShiftLeft', false); await wait(400); } else { key(c.cfg.body ? 'Space' : 'KeyS', true); for (let k = 0; k < 50 && c.body.state.speed > 0.6; k++) await wait(100); /* signed: a hard brake can pass through zero between two looks and go on in reverse */ key(c.cfg.body ? 'Space' : 'KeyS', false); }
      const v = c.body.state.speed; g.controls.debugExit(); await wait(1200); const p = g.controls.player.position; const out = { turn, up, v, mode: g.controls.mode, gap: Math.hypot(p.x - c.position.x, p.z - c.position.z), feet: p.y - g.physics.groundAt(p.x, p.z), hp: c.health }; g.vehicles.impound(c); return out;
    });
    const slow = ['bike', 'forklift', 'tug', 'harvester', 'tractor'].includes(type), ok = !a.fail && a.mode === 'drive' && a.seated && a.dist > (slow ? 5 : 8) && a.up > 0.85 && a.rest.up > 0.98 && Math.abs(a.rest.y) < 0.35 && a.hp > 97 && b.turn > 0.12 && b.up > 0.8 && b.mode === 'walk' && b.gap < 9 && b.feet < 0.5;
    check(`drive ${type}`, ok, ok ? `${(a.speed * 3.6).toFixed(0)} km/h after 3.4 s, turned ${(b.turn * 57.3).toFixed(0)} deg` : { a, b });
  }
  if (run('take')) {
    for (const [name, src, want] of [['tractor', 'machines', 'tractor'], ['harvester', 'machines', 'harvester'], ['forklift', 'machines', 'forklift'], ['tug', 'machines', 'tug'], ['fuel truck', 'machines', 'fueltruck'], ['jeep', 'garrison', 'jeep'], ['tank', 'garrison', 'tank'], ['helicopter', 'garrison', 'heli'], ['bicycle', 'bikes', 'bike']]) {
      const r = await page.evaluate(async ({ src, want }) => {
        const g = __gta, T = g.takeAnything, near = { tractor: () => g.farmMachinery.machines[0].pose, harvester: () => g.farmMachinery.machines[2].pose, forklift: () => g.industryMachinery.machines[0].pose, tug: () => ({ x: 520, z: -585 }), fueltruck: () => ({ x: 680, z: -600 }), jeep: () => g.army.units.list.find((u) => u.kind === 'jeep').pos, tank: () => g.army.units.list.find((u) => u.kind === 'tank').pos, heli: () => g.army.helis.list[0].pos, bike: () => g.cyclists.riders.find((c) => !c.taken).pos }[want](); calm(); if (g.controls.mode === 'drive') { g.controls.car.body.teleport(g.controls.car.position.x, g.controls.car.position.y, g.controls.car.position.z, 0); g.controls.debugExit(); await wait(1200); }
        g.debug.teleport(near.x + 9, near.z + 9, 0); await wait(900); const o = [...T.sources[src]()].filter((q) => q.type === want).sort((a, b) => Math.hypot(a.x - near.x, a.z - near.z) - Math.hypot(b.x - near.x, b.z - near.z))[0]; if (!o) return { fail: 'nothing offered' };
        const V = g.VEHICLE_TYPES[want], s = Math.sin(o.yaw), k = Math.cos(o.yaw), lx = -V.W / 2 - 0.9, lz = V.seat[2]; g.debug.teleport(o.x + k * lx + s * lz, o.z - s * lx + k * lz, o.yaw); await wait(120); const prompt = g.debug.state().prompt; const n0 = T.st.taken;
        key('KeyF', true); await wait(o.hold ? 1700 : 150); key('KeyF', false); await wait(1700); const c = g.controls.car; const out = { prompt, taken: T.st.taken - n0, mode: g.controls.mode, type: c?.type, stars: g.wanted.stars, gone: ![...T.sources[src]()].some((q) => q.type === want && Math.hypot(q.x - o.x, q.z - o.z) < 1) }; return out;
      }, { src, want });
      check(`take ${name}`, !r.fail && r.taken === 1 && r.mode === 'drive' && r.type === want && r.gone && /F to take/.test(r.prompt || '') && (src !== 'garrison' || r.stars >= 4), r); await shot(`take-${want}`);
    }
    const bus = await page.evaluate(async () => { const g = __gta; calm(); g.controls.debugExit(); await wait(1200); const t = g.traffic.service.buses[0]; g.debug.teleport(t.pos.x + 12, t.pos.z + 12, 0); await wait(500); t.v = 0; t.extraTarget = () => 0; await wait(100); g.controls.hooks.onCarjack(t); await wait(1700); return { mode: g.controls.mode, type: g.controls.car?.type, mass: g.controls.car?.cfg.mass, left: g.traffic.cars.includes(t) }; });
    check('carjack a bus', bus.mode === 'drive' && bus.type === 'bus' && bus.mass === 9000 && !bus.left, bus);
  }
  if (run('arms')) {
    const r = await page.evaluate(async () => {
      const g = __gta, out = {}, V = g.VEHICLE_TYPES; calm(); if (g.controls.mode === 'drive') { g.controls.debugExit(); await wait(1200); }
      const get = async (type, x, z, yaw = Math.PI / 2) => { g.debug.teleport(x + 7, z + 7, 0); await wait(300); const c = g.vehicles.spawn({ type, cfg: V[type], paint: '#e2b33a', x, z, yaw }); await wait(400); g.controls.debugEnter(c); await wait(500); return c; };
      let c = await get('tank', 300, -705), n = g.army.ordnance.st.rounds; key('Mouse0', true); await wait(3200); key('Mouse0', false); out.tank = { fired: c.rig.st.fired, rounds: g.army.ordnance.st.rounds - n, hp: c.health }; g.controls.debugExit(); await wait(1200); g.vehicles.impound(c); calm();
      c = await get('jeep', 330, -705); n = g.army.ordnance.st.rounds; key('Mouse0', true); await wait(900); key('Mouse0', false); out.jeep = { rounds: g.army.ordnance.st.rounds - n, hp: c.health }; g.controls.debugExit(); await wait(1200); g.vehicles.impound(c); calm();
      const f = g.world.rural.farms[1].fields[0]; g.debug.teleport(f.bounds.x0 + 30, f.bounds.z0 + 14, 0); await wait(600); const cash = g.wallet.cash; c = await get('harvester', f.bounds.x0 + 20, (f.bounds.z0 + f.bounds.z1) / 2); key('KeyW', true); await wait(7000); key('KeyW', false); out.harvest = { cut: c.rig.st.cut, paid: g.wallet.cash - cash, speed: c.body.state.speed }; window.veh = c; return out;
    });
    await shot('harvesting');
    const s = await page.evaluate(async () => { const g = __gta, V = g.VEHICLE_TYPES, out = {}; g.controls.debugExit(); await wait(1200); g.vehicles.impound(window.veh); g.debug.teleport(307, -698, 0); await wait(300); const c = g.vehicles.spawn({ type: 'forklift', cfg: V.forklift, paint: '#e2b33a', x: 300, z: -705, yaw: 0 }); await wait(400); g.controls.debugEnter(c); await wait(500); key('KeyQ', true); await wait(1500); key('KeyQ', false); out.lift = c.rig.st.h; return out; });
    check('tank fires shells and shrugs them off', r.tank.fired >= 2 && r.tank.rounds >= 2 && r.tank.hp > 97, r.tank); check('jeep gun fires', r.jeep.rounds >= 5 && r.jeep.hp > 97, r.jeep); check('harvester cuts the crop and pays', r.harvest.cut > 40 && r.harvest.paid > 0, r.harvest); check('forklift lifts', s.lift > 0.8, s);
  }
  check('no page errors', errors.length === 0, [...new Set(errors)].slice(0, 4));
} finally { await browser.close(); }
console.log(fails.length ? `FAIL vehicletest: ${fails.length}: ${fails.join(', ')}` : 'PASS vehicletest'); process.exitCode = fails.length ? 1 : 0;
