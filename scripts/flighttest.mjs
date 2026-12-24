// Stealing, flying, crashing and leaving aircraft, in the real game with the real keys.
//   .\dev.cmd node scripts/flighttest.mjs [part ...]     parts: dubai steal fly bail crash wing land edge (default: all)
//   FLIGHT_SHOTS=dir also saves pictures to shots/<dir>.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const only = process.argv.slice(2), run = (n) => !only.length || only.includes(n), shots = process.env.FLIGHT_SHOTS;
if (shots) mkdirSync(`shots/${shots}`, { recursive: true });
let failed = 0, passed = 0; const errors = [];
const ok = (c, name, extra = '') => { c ? passed++ : failed++; console.log(`${c ? 'PASS' : 'FAIL'}  ${name}${extra !== '' ? '  ' + extra : ''}`); };
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(new URL('?cam=player&shot=1', process.env.GTA_URL || 'http://127.0.0.1:5173/').href);
  await page.waitForFunction(() => window.__gta?.ready, null, { timeout: 120000 });
  await page.evaluate(() => {
    const g = window.__gta, F = g.flight, I = g.controls.input;
    window.T = {
      wait: (s) => new Promise((r) => { const t0 = performance.now(); const f = () => (performance.now() - t0 >= s * 1000 ? r() : requestAnimationFrame(f)); f(); }),
      until: (fn, s) => new Promise((r) => { const t0 = performance.now(); const f = () => { const v = fn(); if (v || performance.now() - t0 > s * 1000) r(!!v); else requestAnimationFrame(f); }; f(); }),
      key: (k, on = true) => I.setVirtual(k, on), tap: async (k) => { I.setVirtual(k, true); await T.wait(0.08); I.setVirtual(k, false); }, clear: () => I.clearVirtual(),
      info: () => { const b = F.pilot.b; return b && { type: b.type, x: +b.pos.x.toFixed(1), y: +b.pos.y.toFixed(1), z: +b.pos.z.toFixed(1), agl: +b.agl.toFixed(1), v: +b.speed.toFixed(1), hp: +b.hp.toFixed(0), wheels: b.wheels, gear: +b.gear.toFixed(2), dead: b.dead, pitch: +b.o.pitchAng.toFixed(2), bank: +b.o.bank.toFixed(2) }; },
      /** Get in the first aircraft of a type the way a player does: stand at the door, hold F. */
      async steal(type) {
        const p = g.airport.planes.find((q) => q.type === type && q.state === 'parked'); if (!p) return 'none parked'; p.timer = 999;
        const d = (await import('/src/flight/flightConfig.js')).FLY[type].door; g.controls.player.teleport({ x: p.pos.x + d[0] + 0.6, y: p.pos.y + 0.05, z: p.pos.z + d[2] }, 0); await T.wait(0.4);
        T.key('KeyF'); const got = await T.until(() => g.controls.mode === 'board' || g.controls.mode === 'pilot', 4); T.key('KeyF', false); if (!got) return `prompt: ${g.controls.interact.current?.id}`; await T.until(() => g.controls.mode === 'pilot', 4); return g.controls.mode;
      },
      /** Put the plane somewhere flying level. */
      air(x, y, z, yaw, v) { const b = F.pilot.b, q = { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }; b.body.setTranslation({ x, y, z }, true); b.body.setRotation(q, true); const u = { x: Math.sin(yaw) * v, y: 0, z: Math.cos(yaw) * v }; b.body.setLinvel(u, true); b.body.setAngvel({ x: 0, y: 0, z: 0 }, true); Object.assign(b.pred, u); b.wasWheels = false; F.pilot.st.power = 0.8; },
      async fresh(type) { await T.until(() => !g.combat.ko && !I.locked, 14); g.wanted.clear(true); g.police.reset(); if (g.controls.mode !== 'pilot') { const p = g.airport; const m = (await import('/src/airport/aircraftModels.js')).buildAircraft(type, 1); g.scene.add(m.group); const b = F.adopt({ type, m, x: 460, y: -4.4, z: -705, yaw: -Math.PI / 2 }); b.taken = true; F.pilot.begin(b); await T.until(() => g.controls.mode === 'pilot', 4); void p; } },
    };
  });
  const E = (fn, a) => page.evaluate(fn, a), snap = async (n) => { if (shots) await page.screenshot({ path: `shots/${shots}/${n}.jpg`, type: 'jpeg', quality: 86 }); };

  if (run('steal')) {
    ok((await E(() => T.steal('prop'))) === 'pilot', 'hold F at the door steals the light plane', JSON.stringify(await E(() => T.info())));
    ok((await E(() => __gta.wanted.stars)) === 4, 'taking an aeroplane is 4 stars');
    await E(() => T.wait(1)); await snap('01-seated'); const a = await E(() => T.info()); ok(a.wheels === 3 && Math.abs(a.agl) < 0.35 && a.v < 0.4 && a.hp === 100, 'it stands still on three wheels', JSON.stringify(a));
    for (const c of ['cockpit', 'flyby']) { await E(() => T.tap('KeyC')); await E(() => T.wait(0.6)); await snap(`02-${c}`); ok((await E(() => __gta.flight.pilot.cam)) === c, `camera ${c}`); } await E(() => T.tap('KeyC'));
    await E(async () => { T.key('KeyS'); await T.wait(3); }); const r = await E(() => T.info()); ok(r.z < a.z - 3 && r.v < 0, 'S at a standstill rolls backwards out of the gate', JSON.stringify(r)); await E(() => T.clear());
  }
  if (run('fly')) {
    await E(() => T.fresh('prop')); await E(() => { const b = __gta.flight.pilot.b; b.body.setTranslation({ x: 900, y: -4.35, z: -705 }, true); b.body.setRotation({ x: 0, y: Math.sin(-Math.PI / 4), z: 0, w: Math.cos(-Math.PI / 4) }, true); b.body.setLinvel({ x: 0, y: 0, z: 0 }, true); Object.assign(b.pred, { x: 0, y: 0, z: 0 }); __gta.flight.pilot.st.power = 0; });
    await E(async () => { await T.wait(0.8); T.key('KeyW'); await T.until(() => T.info().v > 30, 14); }); const r = await E(() => T.info()); ok(r.v > 27 && Math.abs(r.z + 705) < 6, 'runs straight down the runway', JSON.stringify(r)); await snap('03-roll');
    await E(async () => { T.key('ArrowUp'); await T.until(() => T.info().agl > 25, 10); T.key('ArrowUp', false); }); const u = await E(() => T.info()); ok(u.agl > 20 && !u.dead, 'pulls up and flies', JSON.stringify(u)); await snap('04-climb');
    await E(() => T.wait(5)); const h = await E(() => T.info()); ok(!h.dead && Math.abs(h.bank) < 0.1 && h.v > 30, 'hands off: wings level, still flying', JSON.stringify(h));
    const y0 = await E(() => __gta.flight.pilot.b.yaw()); await E(async () => { T.key('KeyD'); await T.wait(1.1); }); await snap('05-turn'); await E(async () => { await T.wait(1.4); T.key('KeyD', false); await T.wait(0.5); });
    const turn = await E((y) => { const d = y - __gta.flight.pilot.b.yaw(); return Math.atan2(Math.sin(d), Math.cos(d)); }, y0); ok(turn > 0.25, 'D banks and turns right', turn.toFixed(2));
    await E(async () => { T.clear(); __gta.flight.pilot.st.power = 0.9; await T.wait(3); }); await snap('06-air'); await E(() => T.tap('KeyC')); await E(() => T.wait(0.5)); await snap('07-cockpit'); await E(() => T.tap('KeyC')); await E(() => T.wait(0.5)); await snap('08-flyby'); await E(() => T.tap('KeyC'));
  }
  if (run('bail')) {
    await E(() => T.fresh('prop')); await E(() => T.air(520, 120, -300, 0, 45)); await E(() => T.wait(0.5)); await E(() => T.tap('KeyF'));
    const m = await E(() => __gta.controls.mode); ok(m === 'walk', 'F in the air jumps out'); await E(() => T.wait(3.2)); await snap('09-chute');
    const s = await E(() => { const s = __gta.controls.player.state; return { vy: s.vy, open: s.chute?.open, y: __gta.controls.player.position.y }; }); ok(s.open === 1 && s.vy > -9, 'the parachute is open and slows the fall', JSON.stringify(s));
    const l = await E(async () => { await T.until(() => __gta.controls.player.state.grounded, 45); await T.wait(0.2); const p = __gta.controls.player.position; return { hp: __gta.combat.hp, y: p.y, g: __gta.world.terrain.getHeight(p.x, p.z), chute: __gta.controls.player.state.chute, grounded: __gta.controls.player.state.grounded }; }); ok(l.grounded && l.hp === 100 && !l.chute, 'lands on foot unhurt', JSON.stringify(l)); await snap('10-landed');
  }
  if (run('land')) {
    await E(() => T.fresh('prop')); await E(() => T.air(1010, 14, -705, -Math.PI / 2, 40)); await E(async () => { __gta.flight.pilot.st.power = 0.25; await T.wait(0.3); });
    const l = await E(async () => { const st = __gta.flight.pilot.st; let hard = 0; const t0 = performance.now(); while (performance.now() - t0 < 26000) { const i = T.info(); if (!i) break; const b = __gta.flight.pilot.b; hard = Math.max(hard, i.wheels && !st.down ? -b.pred.y : 0); if (i.wheels) st.down = 1; if (!i.wheels) { const want = i.agl > 6 ? -3 : -0.9; st.my = Math.max(-0.5, Math.min(0.6, (Math.atan2(want, 34) + (i.agl < 2 ? 0.05 : 0) - i.pitch) * 2.5 + (want - b.vel.y) * 0.12)); } if (i.wheels) { st.power = 0; T.key('KeyS'); if (i.v < 1) break; } else st.power = i.v < 31 ? 0.6 : 0.15; (window.log ??= []).push([i.agl, i.v, +b.vel.y.toFixed(1), i.wheels, i.pitch, i.hp]); await T.wait(0.02); } T.clear(); return T.info(); }); if (process.env.V) console.log(JSON.stringify(await E(() => window.log.filter((_, k) => k % 8 === 0)))); ok(l && !l.dead && l.wheels === 3 && l.v < 1.5 && l.hp > 90, 'lands on the runway and stops', JSON.stringify(l)); await snap('11-landed');
    await E(() => T.tap('KeyF')); await E(() => T.wait(0.4)); const w = await E(() => ({ m: __gta.controls.mode, d: __gta.flight.bodies.at(-1)?.pos.distanceTo(__gta.controls.player.position), hp: __gta.combat.hp })); ok(w.m === 'walk' && w.d < 8 && w.hp === 100, 'F gets out beside it', JSON.stringify(w)); await snap('12-out');
  }
  if (run('wing')) {
    await E(() => T.fresh('prop')); await E(() => { const t = __gta.world.town.plan; void t; T.air(700, 60, -300, 0, 50); __gta.flight.pilot.b.breakOff('wingR'); }); await E(() => T.wait(0.7)); await snap('13-wing'); 
    const w = await E(async () => { const b = __gta.flight.pilot.b; await T.wait(0.6); return { bank: b?.o.bank, parts: __gta.flight.parts.length, dead: b?.dead }; }); ok(w.parts >= 1 && Math.abs(w.bank) > 0.5, 'without a wing it rolls over; the wing falls on its own', JSON.stringify(w));
    await E(async () => { window.n0 = __gta.flight.st.blown; await T.until(() => __gta.flight.st.blown > n0, 15); await T.wait(0.35); }); await snap('14-crash'); const e = await E(async () => { const n = window.n0; return { blown: __gta.flight.st.blown - n, mode: __gta.controls.mode, ko: await T.until(() => __gta.combat.ko, 4), last: __gta.flight.booms.st.last }; }); ok(e.blown === 1 && e.ko, 'hits the ground, explodes, pilot knocked out', JSON.stringify(e));
    const b = await E(async () => { await T.until(() => !__gta.combat.ko && !__gta.controls.input.locked, 12); return { hp: __gta.combat.hp, mode: __gta.controls.mode, near: __gta.controls.focus().distanceTo(__gta.spawns.hospital().position) }; }); ok(b.hp === 100 && b.mode === 'walk' && b.near < 5, 'wakes up at the hospital', JSON.stringify(b));
  }
  if (run('hide')) {
    await E(() => T.fresh('prop')); await E(async () => { __gta.wanted.raiseTo(4); __gta.wanted.fastForward(30); T.air(300, 120, -500, -Math.PI / 2, 45); await T.wait(1.5); }); const hi = await E(() => ({ ...__gta.world.radar, stars: __gta.wanted.stars, phase: __gta.wanted.phase })); ok(hi.seen && hi.phase === 'solid', 'high up, radar keeps the stars', JSON.stringify(hi));
    await E(async () => { T.air(0, 15, -560, -Math.PI / 2, 45); await T.wait(0.6); }); const lo = await E(() => ({ seen: __gta.world.radar.seen, agl: T.info()?.agl })); ok(!lo.seen, 'below 25 m radar loses you', JSON.stringify(lo));
    await E(async () => { __gta.wanted.clear(true); __gta.police.reset(); __gta.controls.respawnAt(__gta.spawns.hospital().position, 0); await T.wait(0.3); });
  }
  if (run('bust')) {
    await E(() => T.fresh('prop')); await E(async () => { const g = __gta, b = g.flight.pilot.b; g.wanted.raiseTo(4); await T.until(() => { if (!g.police.cars.length) g.police.spawnOne(b.pos); return g.police.cars.length; }, 5); await T.wait(0.2); const c = g.police.cars[0]; if (c) { c.pos.set(b.pos.x + 6, b.pos.y, b.pos.z + 6); c.v = 0; } });
    const r = await E(async () => { const g = __gta, id = setInterval(() => { const b = g.flight.pilot.b, c = g.police.cars[0]; if (b && c) { c.pos.set(b.pos.x + 6, b.pos.y, b.pos.z + 6); c.v = 0; } }, 30); await T.until(() => g.police.st.busted, 8); clearInterval(id); const c0 = g.police.cars[0]; return { busted: g.police.st.busted, mode: g.controls.mode, cars: g.police.cars.length, bustT: g.police.st.bustT, stars: g.wanted.stars, seen: g.police.st.seen, d: c0 && g.flight.pilot.b && +c0.pos.distanceTo(g.flight.pilot.b.pos).toFixed(1), me: T.info() }; }); ok(r.busted, 'police pull you out of a stopped plane', JSON.stringify(r)); await E(() => T.until(() => !__gta.police.st.busted, 12)); ok((await E(() => __gta.wanted.stars)) === 0, 'and the stars are gone after the arrest');
  }
  if (run('crash')) {
    for (const [type, x, y, z, yaw, v] of [['airliner', 700, 30, -250, Math.PI, 90], ['regional', 520, 40, -420, 0, 80]]) {
      await E((t) => T.fresh(t), type); await E((a) => { window.blown0 = __gta.flight.st.blown; T.air(...a); }, [x, y, z, yaw, v]); /* counted from before the dive: it can hit within the half second below */ await E(() => T.key('ArrowDown')); await E(() => T.wait(0.5)); await snap(`15-${type}`);
      const e = await E(async () => { const n = window.blown0; await T.until(() => __gta.flight.st.blown > n, 12); await T.wait(0.3); return { blown: __gta.flight.st.blown - n, parts: __gta.flight.parts.length }; }); await snap(`16-${type}-blast`); e.ko = await E(() => T.until(() => __gta.combat.ko, 4)); ok(e.blown >= 1 && e.ko, `${type} nose-dive explodes`, JSON.stringify(e));
      await E(async () => { T.clear(); await T.until(() => !__gta.combat.ko && !__gta.controls.input.locked, 14); });
    }
  }
  if (run('edge')) {
    await E(() => T.fresh('prop')); await E(() => T.air(-200, 150, -1500, Math.PI, 60)); await E(() => T.wait(0.4)); await snap('17-edge');
    const r = await E(async () => { const p = __gta.flight.pilot; await T.until(() => p.st.turned, 14); const z0 = p.b.pos.z; await T.until(() => p.b && p.b.pos.z > z0 + 120, 25); return { turned: p.b?.pos.z > z0 + 120, i: T.info() }; }); ok(r.turned && !r.i.dead, 'the aeroplane turns back beyond the edge of the map', JSON.stringify(r));
    await E(() => T.air(800, 60, 500, 0, 40)); await E(() => T.wait(0.4)); await snap('18-sea');
  }
  if (run('dubai')) { // last, because it ends in the air: after the Dubai job you can fly there and back yourself
    const r = await E(async () => { const g = __gta, S = g.story, { MAP } = await import('/src/world/terrain.js'), out = {}; await T.fresh('regional'); T.air(MAP.x1 + 720, 260, 100, Math.PI / 2, 95); await T.wait(1.2); out.before = [S.st.place, F0().dead]; S.missions.done.dubai = 1; T.air(MAP.x1 + 780, 260, 100, Math.PI / 2, 95); out.there = await T.until(() => S.st.place === 'dubai', 8); await T.wait(1.5); out.a = T.info(); out.stars = g.wanted.stars; out.built = S.trip.world.st.on; T.air(6000 - 860, 220, 0, -Math.PI / 2, 95); out.back = await T.until(() => S.st.place === 'terrace', 8); await T.wait(1); out.b = T.info(); delete S.missions.done.dubai; T.clear(); return out; function F0() { return g.flight.pilot.b; } });
    ok(r.before[0] === 'terrace' && !r.before[1], 'the way east stays shut until the Dubai job is done', JSON.stringify(r.before)); ok(r.there && r.built && r.a && !r.a.dead && r.a.x > 5000 && r.a.agl > 60 && r.stars === 0, 'flying east brings you to Dubai in the air, no stars', JSON.stringify(r)); ok(r.back && r.b && !r.b.dead && r.b.x < 3000, 'and west brings you home', JSON.stringify(r.b)); await snap('00-dubai');
  }
  const bad = await E(() => ({ nan: __gta.flight.bodies.some((b) => !Number.isFinite(b.pos.x + b.pos.y + b.pos.z)), bodies: __gta.flight.bodies.length })); ok(!bad.nan, 'no broken numbers', JSON.stringify(bad));
  ok(!errors.length, 'no page errors', [...new Set(errors)].slice(0, 6).join(' | '));
} catch (e) { failed++; console.log('FAIL  test crashed:', e.message, [...new Set(errors)].slice(0, 6).join(' | ')); } finally { await browser.close(); }
console.log(`\n${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
