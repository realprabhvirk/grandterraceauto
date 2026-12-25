// Stoneleaf Garrison, the fighter jet and the army, in the real game.
//   .\dev.cmd node scripts/armytest.mjs [part ...]     parts: base steal guns flares hunt bomb walls keys lost war pilots plane foot (default: all)
//   real = how long an aircraft lasts circling over town, only when asked for
//   ARMY_SHOTS=dir also saves pictures to shots/<dir>.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const only = process.argv.slice(2), run = (n) => !only.length || only.includes(n), shots = process.env.ARMY_SHOTS;
if (shots) mkdirSync(`shots/${shots}`, { recursive: true });
let failed = 0, passed = 0; const errors = [];
const ok = (c, name, extra = '') => { c ? passed++ : failed++; console.log(`${c ? 'PASS' : 'FAIL'}  ${name}${extra !== '' ? '  ' + (typeof extra === 'string' ? extra : JSON.stringify(extra)) : ''}`); };
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => errors.push(e.stack || e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(new URL('?cam=player&shot=1', process.env.GTA_URL || 'http://127.0.0.1:5173/').href);
  await page.waitForFunction(() => window.__gta?.ready, null, { timeout: 120000 });
  await page.evaluate(async () => {
    const g = window.__gta, F = g.flight, I = g.controls.input, A = g.army, { steer } = await import('/src/flight/steer.js'), V = g.camera.position.constructor, fixed = F.pilot.fixed.bind(F.pilot);
    let path = null; // test pilot: path(b, out) gives the direction to fly
    F.pilot.fixed = (h, input) => { const i = fixed(h, input), b = F.pilot.b; if (path && b && !b.dead) { i.pitch = i.roll = i.yaw = 0; steer(b.quat, b.o, path(b, new V()).normalize(), i, 1); i.power = T.speed ? (b.speed < T.speed ? 1 : 0.25) : T.power; i.airbrake = false; i.boost = T.power > 1; i.gear = 0; } return i; };
    window.T = {
      power: 0.6, speed: 0, V, fly: (f, v = 0) => { path = f; T.speed = v; }, // v = speed to hold, or T.power
      wait: (s) => new Promise((r) => { const t0 = performance.now(); const f = () => (performance.now() - t0 >= s * 1000 ? r() : requestAnimationFrame(f)); f(); }),
      until: (fn, s) => new Promise((r) => { const t0 = performance.now(); const f = () => { const v = fn(); if (v || performance.now() - t0 > s * 1000) r(!!v); else requestAnimationFrame(f); }; f(); }),
      key: (k, on = true) => I.setVirtual(k, on), tap: async (k) => { I.setVirtual(k, true); await T.wait(0.08); I.setVirtual(k, false); await T.wait(0.05); }, launch: async () => { await T.tap('Digit2'); await T.tap('Mouse0'); await T.tap('Digit1'); }, clear: () => I.clearVirtual(),
      info: () => { const b = F.pilot.b; return b && { type: b.type, x: +b.pos.x.toFixed(0), y: +b.pos.y.toFixed(1), z: +b.pos.z.toFixed(0), agl: +b.agl.toFixed(0), v: +b.speed.toFixed(0), hp: +b.hp.toFixed(0), dead: b.dead, wheels: b.wheels }; },
      army: () => ({ level: A.st.level, shots: A.st.shots, hits: A.ordnance.st.hits, missiles: A.ordnance.st.missiles, struck: A.ordnance.st.struck, fooled: A.ordnance.st.fooled, field: A.units.list.filter((u) => !u.home).map((u) => u.kind + (u.dead ? '!' : '')).join(), jets: A.jets.length, helis: A.helis.up, aware: +A.st.aware.toFixed(1) }),
      air(x, y, z, yaw, v) { const b = F.pilot.b, q = { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }; b.body.setTranslation({ x, y, z }, true); b.body.setRotation(q, true); const u = { x: Math.sin(yaw) * v, y: 0, z: Math.cos(yaw) * v }; b.body.setLinvel(u, true); b.body.setAngvel({ x: 0, y: 0, z: 0 }, true); Object.assign(b.pred, u); b.gear = b.gearWant = 0; F.pilot.st.gear = 0; b.power = b.spool = F.pilot.st.power = 0.6; },
      /** Clean slate in a new aircraft. */
      async fresh(type) {
        T.clear(); T.fly(null); await T.until(() => !g.combat.ko && !I.locked, 16); g.wanted.clear(true); g.police.reset(); A.standDown(); await T.wait(0.3);
        if (g.controls.mode === 'pilot') { const o = F.pilot.b; F.pilot.leave(true); g.controls.player.state.chute = null; F.remove(o); }
        const m = (await import('/src/airport/aircraftModels.js')).buildAircraft(type, type === 'fighter' ? A.config.jet : 1); g.scene.add(m.group); g.controls.player.teleport({ x: -565, y: -4.3, z: -700 }, 0); await T.wait(0.2);
        const b = F.adopt({ type, m, x: -570, y: -4.4, z: -705, yaw: -Math.PI / 2 }); b.taken = true; F.pilot.begin(b); await T.until(() => g.controls.mode === 'pilot', 4); return g.controls.mode;
      },
      circle: (x, z, r, y) => (b, o) => { const dx = b.pos.x - x, dz = b.pos.z - z, d = Math.hypot(dx, dz) || 1, k = Math.max(-1, Math.min(1, (d - r) / 150)); return o.set(-dz / d - dx / d * k, Math.max(-0.3, Math.min(0.3, (y - b.pos.y) * 0.01)), dx / d - dz / d * k); },
      at: (p, up = 0) => (b, o) => o.set(p().x - b.pos.x, p().y + up - b.pos.y, p().z - b.pos.z),
    };
  });
  const E = (fn, a) => page.evaluate(fn, a), snap = async (n) => { if (shots) await page.screenshot({ path: `shots/${shots}/${n}.jpg`, type: 'jpeg', quality: 86 }); };

  if (run('base')) {
    const b = await E(() => { const s = __gta.world.garrison, A = __gta.army; return { units: A.units.list.length, jets: A.parked.filter((p) => p.m).length, helis: A.helis.list.length, soldiers: A.troops.list.length, kinds: [...new Set(s.features.map((f) => f.kind))].length }; });
    ok(b.units >= 20 && b.jets === 8 && b.helis === 2 && b.soldiers > 25 && b.kinds > 15, 'the garrison is staffed and equipped', b);
    const w = await E(() => { const T = __gta.world.terrain, bad = []; for (const u of __gta.army.units.list) if (Math.abs(u.pos.y + 4.4) > 0.4) bad.push([u.kind, +u.pos.y.toFixed(1)]); for (const o of __gta.army.troops.list) if (!o.sp.up && Math.abs(o.pos.y - T.getHeight(o.pos.x, o.pos.z)) > 0.1) bad.push(['soldier', o.id]); return bad; }); ok(!w.length, 'everything stands on the ground', w);
    const g = await E(async () => { const c = __gta.controls, p = c.player, b = __gta.world.garrison.booms[0]; p.teleport({ x: -474, y: -4.3, z: -252 }, -Math.PI / 2); await T.wait(0.3); const shut = b.open; await T.wait(1.8); return { shut: +shut.toFixed(2), open: +b.open.toFixed(2) }; }); ok(g.open > 0.8, 'the boom lifts for you', g);
    const s = await E(async () => { const A = __gta.army; __gta.controls.player.teleport({ x: -575, y: -4.3, z: -215 }, -Math.PI / 2); await T.wait(1); return { near: A.troops.list.filter((o) => o.ch.root.visible).length, stars: __gta.wanted.stars, level: A.st.level }; }); ok(s.near > 8 && s.level === 0 && s.stars === 0, 'soldiers on duty leave a visitor alone', s); await snap('a1-parade');
  }
  if (run('steal')) {
    const r = await E(async () => {
      const g = __gta, p = g.army.parked[1], d = (await import('/src/flight/flightConfig.js')).FLY.fighter.door, c = Math.cos(p.yaw), s = Math.sin(p.yaw); g.wanted.clear(true); g.controls.player.teleport({ x: p.x + (d[0] + 0.4) * c + d[2] * s, y: p.y + 0.05, z: p.z - (d[0] + 0.4) * s + d[2] * c }, 0); await T.wait(0.5);
      const label = g.controls.interact.current?.id; T.key('KeyF'); await T.until(() => g.controls.mode === 'pilot', 6); T.key('KeyF', false); await T.wait(0.3); return { label, mode: g.controls.mode, type: g.flight.pilot.b?.type, stars: g.wanted.stars, level: g.army.st.level, hunt: g.army.st.hunt, stage: g.army.st.stage };
    }); ok(r.mode === 'pilot' && r.type === 'fighter', 'hold F at the ladder steals a fighter', r); ok(r.stars === 3 && r.level === 1 && r.hunt && r.stage === 0, 'that is 3 stars and a hunt that starts small', r);
    const t = await E(async () => { const h = __gta.flight.pilot.b.hp = 1e5, z0 = T.info().z; T.key('KeyW'); await T.wait(2.2); T.key('KeyW', false); await T.until(() => T.info().z < z0 - 24, 6); const p = document.querySelector('.gta-prompt')?.textContent || ''; void h; return { ...T.info(), z0, prompt: p }; }); ok(t.z < t.z0 - 20 && !t.dead, 'it taxies out of the shelter', t); await snap('a2-out');
  }
  if (run('guns')) {
    await E(() => T.fresh('fighter')); const a = await E(async () => {
      const A = __gta.army, F = __gta.flight, u = A.units.list.find((q) => q.kind === 'sam' && !q.dead && q.pos.x < -920); F.pilot.b.hp = 1e6; T.air(u.pos.x + 700, 150, u.pos.z, -Math.PI / 2, 120); T.power = 0.4; T.fly(T.at(() => u.target.pos()));
      const lock = await T.until(() => A.arms.st.locked && A.arms.st.target === u.target, 4); const d0 = u.pos.distanceTo(F.pilot.b.pos); await T.launch(); T.fly((b, o) => o.set(-1, 0.25, 0)); const dead = await T.until(() => u.dead, 7); return { lock, d0: +d0.toFixed(0), dead, left: F.pilot.b.arms.missiles, stores: F.pilot.b.m.stores.filter((s) => s.visible).length };
    }); ok(a.lock, 'the missile locks on a target in front', a); ok(a.dead && a.left === 11 && a.stores === 11, 'a missile destroys it, and has left the wing'); await snap('a3-missile');
    const c = await E(async () => {
      const A = __gta.army, F = __gta.flight, u = A.units.list.find((q) => q.kind === 'aa' && !q.dead && q.home); F.pilot.b.hp = 1e6; T.air(u.pos.x + 620, 120, u.pos.z, -Math.PI / 2, 110); T.power = 0.2; T.fly(T.at(() => u.target.pos())); await T.until(() => F.pilot.b.pos.distanceTo(u.pos) < 480, 5); const n = F.pilot.b.arms.rounds; T.key('Space'); const dead = await T.until(() => u.dead || F.pilot.b.pos.distanceTo(u.pos) < 90, 5); T.key('Space', false); T.fly((b, o) => o.set(-1, 0.5, 0)); await T.wait(0.6); return { dead: u.dead, hp: +u.hp.toFixed(0), used: n - F.pilot.b.arms.rounds, me: T.info(), dead2: dead };
    }); ok(c.dead && c.used > 5, 'the cannon destroys a gun carrier in one pass', c);
    const e = await E(async () => { const A = __gta.army; T.clear(); return { level: A.st.level, hunt: A.st.hunt, heat: A.st.heat }; }); ok(e.level === 1 && e.hunt && e.heat > 0, 'attacking the army from a fighter counts as an offence', e);
  }
  if (run('flares')) {
    const f = await E(async () => {
      await T.fresh('fighter'); const A = __gta.army, F = __gta.flight, b = F.pilot.b, O = A.ordnance; b.hp = 1e6; T.air(-300, 260, 0, 0, 160); T.power = 0.8; T.fly((q, o) => o.set(0, 0, 1)); await T.wait(0.4); let hit = 0, saved = 0; const n = 8;
      const tgt = { pos: b.pos, vel: b.vel, r: 1.5, who: b, hit() {} }, shot = (k) => O.missile(new T.V(b.pos.x + 500, 120 + k * 5, b.pos.z - 250), new T.V(-0.8, 0.3, 0.5), 80, tgt, A.config.samMissile, { sam: true });
      for (let k = 0; k < n; k++) { b.arms && (b.arms.flares = 24); const m = shot(k), s0 = O.st.struck; await T.until(() => m.life <= 0, 13); if (O.st.struck > s0) hit++; }
      for (let k = 0; k < n; k++) { b.arms.flares = 24; const m = shot(k), s0 = O.st.struck; let warned = 0; await T.until(() => { const l = O.chasing(b); warned = Math.max(warned, l.length); return m.life <= 0 || m.p.distanceTo(b.pos) < 330; }, 9); for (let j = 0; j < 3 && m.life > 0 && !m.fooled; j++) { await T.tap('KeyX'); await T.wait(0.45); } await T.until(() => m.life <= 0, 8); if (O.st.struck === s0) saved++; }
      return { hit, saved, n, hp: b.hp < 1e6 };
    }); ok(f.hit >= 5, 'a missile hits an aircraft that does nothing', f); ok(f.saved >= 5, 'flares throw most of them off', f);
  }
  if (run('hunt')) { // stolen fighter, nothing else done: two helicopters that you can outrun
    const h = await E(async () => { await T.fresh('fighter'); const g = __gta, A = g.army; T.air(-500, 140, -300, Math.PI / 2, 110); T.fly(T.circle(-400, -300, 260, 150), 95); A.raise(1); await T.wait(16); const mid = { ...T.army(), stage: A.st.stage, stars: g.wanted.stars, hp: g.flight.pilot.b.hp }; T.fly((q, o) => o.set(0.98, (170 - q.pos.y) * 0.01, 0.15), 130); const t0 = performance.now(); T.air(-300, 170, -100, Math.PI / 2, 130); await T.wait(9); T.fly(T.circle(700, 100, 300, 170), 120); const lost = await T.until(() => !A.st.level, 55); return { mid, lost, s: +((performance.now() - t0) / 1000).toFixed(0), stars: g.wanted.stars, hp: g.flight.pilot.b?.hp, jets: A.jets.length }; });
    ok(h.mid.level === 1 && h.mid.helis >= 1 && h.mid.helis <= 2 && !h.mid.jets && !h.mid.field && h.mid.stars === 3, 'only the two helicopters come', h.mid); ok(h.lost && !h.stars && h.hp > 0, 'fly off and they lose you', h);
  }
  if (run('bomb')) { // hitting the city brings more and more fighters
    const h = await E(async () => { await T.fresh('fighter'); const g = __gta, A = g.army, F = g.flight; A.raise(1); const b = F.pilot.b; b.hp = 1e6; const at = g.world.places.find((p) => p.label === 'Terrace Tower'), log = [], stage = []; for (let k = 0; k < 5; k++) { T.air(at.x, 45, at.z + 420, Math.PI, 110); T.fly((q, o) => o.set(at.x - q.pos.x, 32 - q.pos.y, at.z - q.pos.z)); await T.wait(0.35); await T.launch(); await T.wait(0.7); await T.launch(); T.fly((q, o) => o.set(0.4, 1, -0.2)); await T.wait(1.6); stage.push(A.st.stage); b.arms.missiles = 6; if (k === 0) window.seeBurn = [at.x, at.z]; T.fly(T.circle(at.x, at.z, 420, 190), 120); await T.wait(4.5); log.push([+A.st.heat.toFixed(1), A.jets.filter((j) => !j.b.dead).length]); } await T.until(() => A.jets.filter((j) => !j.b.dead).length >= 3, 14); return { stage, log, jets: A.jets.filter((j) => !j.b.dead).length, marks: A.wounds.list.length, stars: g.wanted.stars }; });
    ok(h.log[0][0] > 0 && h.stage.at(-1) >= 3 && h.stage.every((q, k) => !k || q >= h.stage[k - 1]) && h.marks >= 5, 'missiles into a tower are offences, each step brings more', h); ok(h.jets >= 3 && h.stars === 5, 'more and more fighters come', h);
    await E(async () => { const [x, z] = seeBurn, w = __gta.army.wounds.list[0], c = __gta.camera, f = c.updateMatrixWorld.bind(c); c.updateMatrixWorld = (q) => { c.position.set(w.p.x + w.n.x * 38 + 14, w.p.y + 7, w.p.z + w.n.z * 38 + 8); c.up.set(0, 1, 0); c.lookAt(w.p.x, w.p.y, w.p.z); f(q); }; void x; void z; await T.wait(0.6); }); await page.screenshot({ path: 'shots/jet/burn.jpg', type: 'jpeg', quality: 86 });
  }
  if (run('walls')) { // every kind of building takes a missile: houses, shops, farms, the power station, the garrison, the TV tower
    const h = await E(async () => {
      const g = __gta, A = g.army, W = g.physics.world, kinds = {}, out = {}, miss = []; await T.until(() => !g.combat.ko, 5); W.forEachCollider((c) => { const t = g.physics.tagOf(c.handle).type, e = c.shape.halfExtents, o = c.translation(); if (e && e.y > 0.9 && Math.max(e.x, e.z) > 0.7 && o.x < 4000 && o.y > g.world.terrain.getHeight(o.x, o.z) + 0.3 /* not a foundation in the ground */ && ['building', 'landmark', 'farm', 'farm shop', 'power station', 'garrison'].includes(t)) (kinds[t] ||= []).push([o.x, o.y, o.z]); });
      const tower = kinds.landmark.reduce((a, b) => (b[1] > a[1] ? b : a)), shots = [['tv tower', tower]]; for (const [t, list] of Object.entries(kinds)) { const n = t === 'building' ? 30 : 6, step = Math.max(1, Math.floor(list.length / n)); for (let k = 0; k < n && k * step < list.length; k++) shots.push([t, list[k * step]]); }
      const add = A.wounds.add, marks = []; A.wounds.add = (p, n, room) => { marks.push([p.x, p.y, p.z, room]); add(p, n, room); }; const v = new T.V(), d = new T.V();
      for (let i = 0; i < shots.length; i += 8) { const lot = shots.slice(i, i + 8); for (const [t, at] of lot) { /* from the corner with a clear view of it */ for (const [sx, sz] of [[26, 26], [-26, 26], [26, -26], [-26, -26]]) { v.set(at[0] + sx, at[1] + 34, at[2] + sz); d.set(at[0] - v.x, at[1] - v.y, at[2] - v.z); const l = d.length(); d.divideScalar(l); const h = W.castRay(new g.physics.RAPIER.Ray(v, d), l + 5, false); if (h && h.timeOfImpact > l - 14) break; } A.ordnance.missile(v, d, 200, null, A.config.jetMissile, { mine: true }); } const n0 = marks.length; await T.wait(1.1); for (const [t, at] of lot) { const m = marks.slice(n0).some((q) => Math.hypot(q[0] - at[0], q[1] - at[1], q[2] - at[2]) < 32); (out[t] ||= [0, 0])[m ? 0 : 1]++; if (!m) miss.push([t, ...at.map(Math.round)]); } g.combat.state.hp = 100; g.wanted.clear(true); }
      A.wounds.add = add; const heat = A.st.heat; A.standDown(); return { out, miss, sizes: [Math.min(...marks.map((m) => m[3])), Math.max(...marks.map((m) => m[3]))].map((x) => +x.toFixed(1)), heat };
    }); ok(Object.values(h.out).every(([a, b]) => a >= (a + b) * 0.8) && h.out['tv tower'][0] === 1, 'missiles leave their mark on every kind of building', h); ok(h.sizes[0] < 6 && h.sizes[1] > 9, 'small marks on small walls, big ones on towers', h.sizes);
  }
  if (run('keys')) { // 1 and 2 pick, the left button fires, X is for flares
    const k = await E(async () => { await T.fresh('fighter'); const g = __gta, b = g.flight.pilot.b, out = {}; b.hp = 1e6; T.air(-900, 260, -300, Math.PI / 2, 130); T.fly((q, o) => o.set(1, 0, 0)); await T.wait(0.3); const a = b.arms, n = () => [a.rounds, a.missiles, a.flares], at = n();
      await T.tap('Digit1'); await T.tap('Mouse0'); await T.wait(0.2); out.one = n(); await T.tap('Digit2'); T.key('Mouse0'); await T.wait(0.9); T.key('Mouse0', false); out.two = n(); await T.tap('Mouse2'); await T.wait(0.1); out.right = n(); await T.tap('KeyX'); await T.wait(0.1); out.x = n(); out.gun = g.weapons.arsenal.weapon?.id || null; out.at = at; return out; });
    ok(k.one[0] < k.at[0] && k.one[1] === k.at[1], '1 and left click: the cannon', k); ok(k.two[0] === k.one[0] && k.two[1] === k.one[1] - 1, '2 and left click: one missile a click'); ok(k.right.join() === k.two.join() && k.x[2] === k.two[2] - 3 && k.x[1] === k.two[1], 'right click does nothing, X drops flares'); await snap('a8-keys');
  }
  if (run('lost')) { // dying outside the map: the hospital, no hike
    const l = await E(async () => { await T.fresh('fighter'); const g = __gta, b = g.flight.pilot.b, said = [], say = g.hud?.message, M = (await import('/src/world/terrain.js')).MAP; const see = new MutationObserver(() => { const t = document.body.innerText; if (/hiked/i.test(t)) said.push('hiked'); }); see.observe(document.body, { childList: true, subtree: true, characterData: true }); void say;
      T.air(M.x0 - 260, 60, -300, Math.PI, 120); T.fly((q, o) => o.set(0, -1, 0.3)); const ko = await T.until(() => g.combat.ko, 14), P = g.controls.player.position, there = [Math.round(P.x), Math.round(P.y)]; await T.until(() => !g.combat.ko, 14); await T.wait(0.4); see.disconnect(); const h = g.world.town.spawns.hospital.position; return { ko, there, said, mode: g.controls.mode, from: Math.round(P.distanceTo(h)) }; });
    ok(l.ko && !l.said.length && l.mode === 'walk' && l.from < 12, 'killed outside the map: straight to the hospital in town', l);
  }
  if (run('war')) {
    const w = await E(async () => {
      await T.fresh('fighter'); const g = __gta, A = g.army, F = g.flight, b = F.pilot.b; b.hp = 1e6; T.air(560, 170, -100, 0, 120); T.fly(T.circle(520, -100, 420, 150), 135); g.wanted.raiseTo(5); A.raise(2, true); const s0 = T.army(), log = []; b.onLost = (why) => (b.why = [why, b.contact, b.hitAt && b.hitAt.toArray().map(Math.round), T.info(), A.jets.map((j) => Math.round(j.b.pos.distanceTo(b.pos)))]); let worst = 0, last = performance.now(), n = 0, slow = 0, jets = 0, helis = 0, field = 0;
      await T.until(() => { const t = performance.now(); if (n++ > 5) { worst = Math.max(worst, t - last); if (t - last > 60) slow++; } last = t; const q = T.army(); jets = Math.max(jets, q.jets); helis = Math.max(helis, q.helis); field = Math.max(field, q.field ? q.field.split(',').length : 0); if (n % 300 === 0) log.push(q); return b.dead; }, 60);
      const q = T.army(); return { taken: +(1e6 - b.hp).toFixed(0), jets, helis, field, shots: q.shots - s0.shots, hits: q.hits - s0.hits, missiles: q.missiles - s0.missiles, struck: q.struck - s0.struck, worst: +worst.toFixed(0), slow, n, dead: b.dead, why: b.why, now: q };
    }); ok(w.field >= 5, 'gun carriers, missile carriers and tanks drive up', w); ok(w.jets >= 2 && w.helis >= 1, 'interceptors and helicopters join in'); ok(w.shots > 300 && w.missiles >= 3, 'they shoot and launch missiles'); ok(w.hits > 3 && w.taken > 60, 'and they do hit', w.taken); await snap('a4-war');
    const d = await E(async () => { // drop in behind one, let the missile lock, fire
      const g = __gta, A = g.army, b = g.flight.pilot.b; let tries = 0, locks = 0, won = false; b.arms.missiles = 6;
      while (tries++ < 6 && !won) {
        const j = A.jets.find((q) => !q.b.dead && q.b.agl > 90); if (!j) { await T.wait(3); continue; } const o = j.b, y = o.yaw(), p = o.pos; T.air(p.x - Math.sin(y) * 420, p.y + 15, p.z - Math.cos(y) * 420, y, Math.max(110, o.speed)); T.fly((q, u) => u.subVectors(o.pos, q.pos), 170);
        if (await T.until(() => o.dead || (A.arms.st.locked && A.arms.st.target.kind === 'jet'), 4) && !o.dead) { locks++; const t = A.arms.st.target; await T.launch(); won = await T.until(() => t.dead(), 6); }
      }
      return { won, tries, locks, left: b.arms.missiles, me: T.info() };
    }); ok(d.won && d.locks > 0 && !d.me?.dead, 'an interceptor can be locked and shot down', d); await snap('a5-dogfight');
    const z = await E(async () => { __gta.wanted.clear(true); __gta.police.reset(); await T.until(() => !__gta.army.st.level, 6); T.fly(T.circle(900, 300, 400, 200), 140); await T.wait(14); return T.army(); }); ok(z.level === 0 && !z.field && z.helis === 0, 'no stars left: the army goes home', z);
  }
  if (only.includes('real')) { // no cheating: how long does somebody last who just flies round over town?
    for (const type of ['fighter', 'prop', 'regional']) for (let k = 0; k < 2; k++) { const s = await E(async (type) => { await T.fresh(type); const g = __gta, A = g.army, b = g.flight.pilot.b, v = type === 'fighter' ? 140 : 50; b.hot = true; T.air(560, 150, -100, 0, v); T.fly(T.circle(520, -100, 400, 140), v); g.wanted.raiseTo(type === 'fighter' ? 5 : 4); A.raise(type === 'fighter' ? 2 : 1, true); const t0 = performance.now(); await T.until(() => b.dead, 120); return { s: +((performance.now() - t0) / 1000).toFixed(0), hp: +b.hp.toFixed(0), ...T.army() }; }, type); console.log(`INFO  ${type} circling over town`, JSON.stringify(s)); }
  }
  if (run('plane')) {
    const p = await E(async () => {
      await T.fresh('prop'); const g = __gta, A = g.army, F = g.flight, b = F.pilot.b; b.hot = true; b.hp = 1e6; let why = null; b.onLost = (w) => { why = [w, b.lastTag, T.info(), A.jets.map((j) => Math.round(j.b.pos.distanceTo(b.pos)))]; }; T.air(560, 130, -100, 0, 50); T.fly(T.circle(520, -100, 260, 120), 52); g.wanted.raiseTo(4); A.raise(1); const s0 = T.army(); let jets = 0, sam = 0; let first = 0; const t0 = performance.now(); await T.until(() => { const q = T.army(); jets = Math.max(jets, q.jets); if (q.field.includes('sam') || q.field.includes('tank')) sam++; if (!first && q.shots > s0.shots) first = (performance.now() - t0) / 1000; return false; }, 48); const q = T.army(); return { level: A.st.level, why, first: +first.toFixed(1), jets, sam, shots: q.shots - s0.shots, hits: q.hits - s0.hits, missiles: q.missiles - s0.missiles, taken: +(1e6 - b.hp).toFixed(0), now: q };
    }); ok(p.level === 1 && p.shots > 60 && p.hits > 0, 'a stolen aeroplane is fired at by the army', p); ok(p.jets >= 1, 'an interceptor comes after it'); ok(!p.sam && !p.missiles, 'but no missiles or tanks'); await snap('a6-plane');
  }
  if (run('foot')) {
    const f = await E(async () => {
      T.clear(); T.fly(null); const g = __gta, A = g.army; if (g.controls.mode === 'pilot') { F = g.flight.pilot.b; g.flight.pilot.leave(true); g.flight.remove(F); g.controls.player.state.chute = null; } await T.until(() => !g.combat.ko && !g.controls.input.locked, 14); g.wanted.clear(true); g.police.reset(); A.standDown(); g.combat.setHp(100);
      g.controls.player.teleport({ x: -590, y: -4.3, z: -226 }, Math.PI); await T.wait(1); const o = A.troops.list.find((q) => q.sp.drill && q.state === 'duty'); g.weapons.arsenal.give?.('rifle'); const from = new T.V(o.pos.x, o.pos.y + 1.5, o.pos.z - 9), hit = g.weapons.debugShot(from, { x: 0, y: -0.02, z: 1 }, 'rifle').kind; for (let k = 0; k < 8 && o.state !== 'dead'; k++) g.weapons.debugShot(from, { x: 0, y: -0.02, z: 1 }, 'rifle'); const dead = o.state === 'dead' && hit === 'soldier'; const s0 = A.troops.st.shots; await T.until(() => g.combat.hp < 100, 14); const hp = g.combat.hp; await T.until(() => g.combat.ko, 40);
      return { dead, stars: g.wanted.stars, level: A.st.level, shots: A.troops.st.shots - s0, hp: +hp.toFixed(0), ko: g.combat.ko, fighting: A.troops.list.filter((q) => q.state === 'fight').length };
    }); ok(f.dead && f.level === 2, 'attacking a soldier turns the base against you', f); ok(f.shots > 3 && f.hp < 100, 'soldiers shoot back'); await snap('a7-foot');
    const r = await E(async () => { await T.until(() => !__gta.combat.ko && !__gta.controls.input.locked, 16); await T.wait(0.5); return { level: __gta.army.st.level, stars: __gta.wanted.stars, hp: __gta.combat.hp }; }); ok(r.level === 0 && r.stars === 0 && r.hp === 100, 'after a knock-out it is over', r);
  }
  if (run('pilots')) { // do the army's own pilots keep out of the ground?
    const p = await E(async () => { await T.fresh('fighter'); const g = __gta, A = g.army, F = g.flight, b = F.pilot.b, lost = []; b.hp = 1e7; T.air(560, 150, -100, 0, 135); g.wanted.raiseTo(5); A.raise(2, true); let k = 0, seen = 0; const known = new Set(); const t0 = performance.now(); let low = 0;
      await T.until(() => { const t = (performance.now() - t0) / 1000; if (k === 0) { k = 1; T.fly(T.circle(520, -100, 420, 150), 135); } else if (k === 1 && t > 40) { k = 2; T.fly(T.circle(-300, -300, 500, 75), 130); } b.arms && (b.arms.flares = 24); for (const j of A.jets) if (!known.has(j)) { known.add(j); seen++; j.b.onLost = (why) => lost.push([why, +t.toFixed(0), +((performance.now() - t0) / 1000).toFixed(0), Math.round(j.b.pos.x), Math.round(j.b.agl), Math.round(j.b.pos.z), Math.round(j.b.speed)]); } return b.dead; }, 110); return { seen, lost, dead: b.dead, me: T.info() }; }); ok(p.lost.length <= 2, 'the army pilots keep out of the ground', p);
  }
  const nan = await E(() => { const A = __gta.army, bad = []; for (const u of A.units.list) if (!Number.isFinite(u.pos.x + u.pos.y + u.yaw + u.ty + u.tp)) bad.push(u.kind); for (const h of A.helis.list) if (!Number.isFinite(h.pos.x + h.pos.y + h.yaw)) bad.push('heli'); for (const b of __gta.flight.bodies) if (!Number.isFinite(b.pos.x + b.quat.w)) bad.push(b.type); return bad; }); ok(!nan.length, 'no broken numbers', nan);
  ok(!errors.length, 'no page errors', [...new Set(errors)].slice(0, 4).join('\n'));
} finally { await browser.close(); }
console.log(`${passed} passed, ${failed} failed`); if (failed) process.exitCode = 1;
