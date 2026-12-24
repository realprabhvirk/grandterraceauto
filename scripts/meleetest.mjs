// Fist fighting and the weapon wheel: node scripts/meleetest.mjs
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }), fails = [], SHOT = process.env.SHOT;
const check = (name, ok, info = '') => { console.log(`${ok ? '✔' : '✘ FAIL'} ${name} ${JSON.stringify(info)}`); if (!ok) fails.push(name); };
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } }), errors = [];
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 300)));
  await page.goto(new URL('?cam=player&shot', process.env.GTA_URL || 'http://127.0.0.1:5173/').href); await page.waitForFunction(() => window.__gta?.ready, null, { timeout: 90000 });
  const shot = async (n) => { if (SHOT) { mkdirSync('shots/melee', { recursive: true }); await page.screenshot({ path: `shots/melee/${n}.jpg`, quality: 82, type: 'jpeg' }); } };
  await page.evaluate(() => {
    window.wait = (ms) => new Promise((r) => setTimeout(r, ms)); window.key = (k, on) => __gta.controls.input.setVirtual(k, on); window.tap = async (k, ms = 40) => { key(k, true); await wait(ms); key(k, false); };
    window.calm = () => { __gta.wanted.clear(true); __gta.police.reset(); __gta.combat.setHp(100); __gta.weapons.arsenal.holster(); };
    /** Stand in front of an ordinary pedestrian; fight = will they hit back. */
    window.face = async (skip = 0, fight = null) => { const g = __gta, o = g.peds.peds.filter((p) => p.role !== 'cop' && !p.home && !p.dog && p.state !== 'down' && p.state !== 'dead')[skip]; g.debug.teleport(o.pos.x + 6, o.pos.z, 0); await wait(400); o.flee = o.cower = 0; const n = o.rng.next.bind(o.rng); if (fight != null) o.rng.next = () => (fight ? 0.01 : 0.99); const yaw = o.yaw; g.debug.teleport(o.pos.x + Math.sin(yaw) * 1.25, o.pos.z + Math.cos(yaw) * 1.25, yaw + Math.PI); g.controls.player.state.yaw = yaw + Math.PI; window.foe = o; await wait(60); return o; };
  });
  // --- the wheel ---
  const w = await page.evaluate(async () => {
    const g = __gta, W = g.weapons.wheel, A = g.weapons.arsenal, out = {}; calm(); await tap('KeyQ', 60); await wait(150); out.tapDraws = A.armed; await tap('KeyQ', 60); await wait(150); out.tapHolsters = !A.armed;
    key('KeyQ', true); await wait(400); out.open = W.st.open; out.slow = W.timeScale; const y0 = g.controls.player.state.yaw, a = W.slots.indexOf('smg') / W.slots.length * Math.PI * 2; g.controls.input.wheelMouse.x = Math.sin(a) * 120; g.controls.input.wheelMouse.y = -Math.cos(a) * 120; await wait(150); out.pick = W.slots[W.st.pick]; return out; });
  await shot('wheel');
  Object.assign(w, await page.evaluate(async () => { const g = __gta, A = g.weapons.arsenal; key('KeyQ', false); await wait(250); const out = { gun: A.armed && A.weapon.id, closed: !g.weapons.wheel.st.open, speed: g.weapons.wheel.timeScale }; key('KeyQ', true); await wait(400); g.controls.input.wheelMouse.y = -150; await wait(120); key('KeyQ', false); await wait(200); out.fists = !A.armed; return out; }));
  check('quick tap of Q draws and puts away', w.tapDraws && w.tapHolsters, w); check('holding Q opens the wheel in slow motion, mouse picks, letting go equips', w.open && w.slow < 0.5 && w.pick === 'smg' && w.gun === 'smg' && w.closed && w.speed === 1, w); check('fists slot puts the gun away', w.fists, w);
  // --- a combo on somebody who runs ---
  const a = await page.evaluate(async () => { const g = __gta; calm(); const o = await face(0, false), hp0 = o.hp, L = g.melee.st.landed; const poses = []; for (let k = 0; k < 1; k++) { await tap('Mouse0'); await wait(110); poses.push(g.controls.player.state.strike?.pose); window.midPunch = true; } await wait(60); return { hp0, poses, L }; });
  await shot('jab');
  Object.assign(a, await page.evaluate(async (a) => { const g = __gta, o = foe; await wait(500); return { hp: o.hp, landed: g.melee.st.landed - a.L, state: o.state, flee: o.flee > 0 || o.stagger > 0 || o.runAfter, heat: g.wanted.heat ?? g.wanted.stars }; }, a));
  check('a punch lands and hurts', a.poses[0] === 'jab' && a.landed === 1 && a.hp < a.hp0, a); check('this one runs away', !!a.flee, a);
  // --- knock somebody out with the whole combo ---
  const b = await page.evaluate(async () => { const g = __gta; calm(); const o = await face(1, true), seen = new Set(); let n = 0; while (o.state !== 'down' && n++ < 26) { const p = g.controls.player, d = Math.hypot(o.pos.x - p.position.x, o.pos.z - p.position.z); if (d > 1.7) { const y = Math.atan2(o.pos.x - p.position.x, o.pos.z - p.position.z); g.debug.teleport(o.pos.x - Math.sin(y) * 1.2, o.pos.z - Math.cos(y) * 1.2, y); p.state.yaw = y; } g.combat.setHp(100); await tap('Mouse0'); await wait(120); if (p.state.strike) seen.add(p.state.strike.pose); await wait(300); if (n === 4) window.fought = o.state; } const out = { n, state: o.state, seen: [...seen], knocked: g.melee.st.knocked, fought: window.fought }; await wait(700); return out; });
  await shot('knockout');
  check('jab, cross, hook and kick chain together', ['jab', 'cross', 'hook', 'kick'].every((p) => b.seen.includes(p)), b); check('they go down, and nobody is killed', b.state === 'down' && b.knocked >= 1, b);
  const up = await page.evaluate(async () => { const o = foe; for (let k = 0; k < 60 && o.state === 'down'; k++) await wait(200); return { state: o.state, hp: o.hp }; }); check('they get up again', up.state !== 'down' && up.state !== 'dead' && up.hp > 50, up);
  // --- one who hits back; blocking ---
  const c = await page.evaluate(async () => { const g = __gta; calm(); const o = await face(2, true); await tap('Mouse0'); await wait(600); const hold = (ms, block) => new Promise(async (r) => { g.combat.setHp(100); if (block) key('Mouse2', true); const h = g.combat.hp; let t = 0; while (t < ms) { await wait(100); t += 100; if (o.fight) o.fight.t = 0; } const lost = h - g.combat.hp; if (block) key('Mouse2', false); r(lost); }); const open = await hold(4200, false), st = o.state; window.blk = hold(4200, true); await wait(1800); return { open, st, pose: g.controls.player.state.strike?.pose }; });
  await shot('block'); c.blocked = await page.evaluate(() => window.blk);
  check('some people hit back', c.st === 'fight' && c.open >= 5, c); check('blocking takes most of it', c.pose === 'block' && c.blocked < c.open * 0.6, c);
  check('no page errors', !errors.length, [...new Set(errors)].slice(0, 3));
} finally { await browser.close(); }
console.log(fails.length ? `FAIL meleetest: ${fails.length}` : 'PASS meleetest'); process.exitCode = fails.length ? 1 : 0;
