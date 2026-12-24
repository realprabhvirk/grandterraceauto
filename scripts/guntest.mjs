// The two big guns: sniper rifle (scope, zoom, sway, a long shot, bolt) and rocket launcher (flight, blast, reload, stars), in third and first person.
//   GTA_URL=http://127.0.0.1:5180/ node scripts/guntest.mjs [look] [sniper] [rocket]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const only = process.argv.slice(2), run = (n) => !only.length || only.includes(n), fails = []; mkdirSync('shots/guns', { recursive: true });
const check = (name, ok, info) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(info)}`); if (!ok) fails.push(name); };
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }), errs = [], p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', (e) => errs.push(e.message + (e.stack || '').split('\n')[1]));
await p.addInitScript(() => localStorage.removeItem('gta-weapons'));
await p.goto(`${process.env.GTA_URL || 'http://127.0.0.1:5173/'}?cam=player&shot=1`); await p.waitForFunction(() => window.__gta?.ready, null, { timeout: 60000 });
await p.evaluate(() => { const g = __gta; window.wait = (ms) => new Promise((r) => setTimeout(r, ms)); window.K = (k, on) => g.controls.input.setVirtual(k, on); window.tap = async (k) => { K(k, true); await wait(80); K(k, false); await wait(120); };
  // An open field, looking along it.
  window.stand = async (x, z, yaw, pitch = 0.05) => { g.debug.teleport(x, z, yaw); const s = g.controls.player.state; s.yaw = yaw; s.pitch = pitch; await wait(900); s.yaw = yaw; s.pitch = pitch; }; });
const shot = (n) => p.screenshot({ path: `shots/guns/${n}.jpg`, type: 'jpeg', quality: 88 });

if (run('look')) {
  for (const [id, key] of [['sniper', 'Digit5'], ['launcher', 'Digit6']]) {
    const r = await p.evaluate(async ([id, key]) => { const g = __gta, A = g.weapons.arsenal; if (!A.owns(id)) A.give(id, 5); await stand(-560, 120, 0.6); await tap(key); await wait(900); const ready = g.weapons.holdCheck(); if (id === 'launcher') { K('Mouse2', true); await wait(700); } return { cur: A.weapon.id, ready, aim: g.weapons.holdCheck() }; }, [id, key]); await shot(`${id}-third`);
    const s = await p.evaluate(async () => { const g = __gta, ch = g.controls.player.character.root.position, cam = g.camera, y = g.controls.player.state.facing, m = cam.updateMatrixWorld.bind(cam); window.free = () => { cam.updateMatrixWorld = m; }; cam.updateMatrixWorld = (x) => { cam.position.set(ch.x + Math.sin(y - 1.35) * 2.5, ch.y + 1.5, ch.z + Math.cos(y - 1.35) * 2.5); cam.lookAt(ch.x + Math.sin(y) * 0.25, ch.y + 1.3, ch.z + Math.cos(y) * 0.25); m(x); }; await wait(200); return true; }); await shot(`${id}-side`);
    await p.evaluate(async () => { window.free(); K('Mouse2', false); await wait(300); void 0; });
    check(`${id}: key, both hands on it`, s && r.cur === id && r.ready.gripToHand < 0.06 && r.ready.foreToHand < 0.09 && r.aim.foreToHand < 0.09 && r.ready.muzzleAhead > 0.2, r);
  }
}
if (run('sniper')) {
  const r = await p.evaluate(async () => {
    const g = __gta, A = g.weapons.arsenal, W = g.weapons, out = {}; if (!A.owns('sniper')) A.give('sniper', 10); A.select('sniper'); await stand(900, 100, -1.57, 0.02); out.fov0 = g.camera.fov; K('Mouse2', true); await wait(700); out.scoped = W.st.scoped; out.fov = Math.round(g.camera.fov); out.over = W.scope.on; out.hidden = !g.controls.player.character.mesh.visible;
    const a = []; for (let i = 0; i < 12; i++) { a.push(W.st.sway.x); await wait(100); } out.sway = +(Math.max(...a) - Math.min(...a)).toFixed(5); return out; }); await shot('scope');
  const s = await p.evaluate(async () => {
    const g = __gta, A = g.weapons.arsenal, W = g.weapons, out = {}, wheel = (d) => dispatchEvent(new WheelEvent('wheel', { deltaY: d })); for (let i = 0; i < 5; i++) { wheel(-100); await wait(60); } out.fovIn = Math.round(g.camera.fov * 10) / 10;
    const q = g.peds.peds.find((o) => !o.home && !o.dog && o.state === 'walk' && o.ch.root.visible) || g.peds.peds.find((o) => !o.home && !o.away), P = g.controls.player.position, y = g.controls.player.state.yaw, D = 80, x = P.x + Math.sin(y) * D, z = P.z + Math.cos(y) * D; // a volunteer far down the field
    q.pos.set(x, g.world.terrain.getHeight(x, z), z); q.state = 'pause'; q.timer = 1e9; q.event = true; q.away = false; await wait(300); g.physics.world.step?.call; const hold = setInterval(() => { q.pos.set(x, q.pos.y, z); }, 16); await wait(500); const s = g.controls.player.state; for (let i = 0; i < 40; i++) { const e = g.camera.position, tx = x - e.x, tz = z - e.z, ty = q.pos.y + 1.15 - e.y; s.yaw = Math.atan2(tx, tz) - W.st.sway.x; s.pitch = -Math.atan2(ty, Math.hypot(tx, tz)) - W.st.sway.y; await wait(16); }
    const m0 = A.ammo.mag, hp0 = q.hp; K('Mouse0', true); await wait(60); out.recoil = +W.st.recoil.toFixed(3); K('Mouse0', false); await wait(300); clearInterval(hold); out.used = m0 - A.ammo.mag; out.hit = W.st.lastHit; out.hp = [hp0, q.hp, q.state]; const f0 = W.st.fired; await tap('Mouse0'); out.bolt = W.st.fired - f0; await wait(900); K('Mouse2', false); await wait(500); out.after = { fov: Math.round(g.camera.fov), over: W.scope.on, body: g.controls.player.character.mesh.visible }; q.event = false; return out; });
  check('hold the right button: scope, wheel zooms, it sways a little', r.scoped && r.over && r.hidden && r.fov === 18 && r.fov0 > 50 && r.sway > 0.0004 && s.fovIn <= 7, { r, in: s.fovIn });
  check('one shot, 80 m, one hit; the bolt has to be worked before the next', s.used === 1 && s.hit?.kind === 'ped' && s.hit.dist > 70 && s.hp[1] < s.hp[0] && s.bolt === 0 && s.recoil > 0.02, s);
  check('letting go puts everything back', s.after.fov >= 58 && !s.after.over && s.after.body, s.after);
}
if (run('rocket')) {
  const r = await p.evaluate(async () => {
    const g = __gta, A = g.weapons.arsenal, W = g.weapons, out = {}; g.wanted.clear(true); g.combat.setHp(100); if (!A.owns('launcher')) A.give('launcher', 5); A.select('launcher'); await stand(-560, 120, 0.6, 0.06);
    const c = g.vehicles.cars.find((q) => !q.hero && !q.dead && q.type === 'sedan'), P = g.controls.player.position, D = 38, x = P.x + Math.sin(0.6) * D, z = P.z + Math.cos(0.6) * D; c.body.teleport(x, g.world.terrain.getHeight(x, z) + 0.5, z, 0); await wait(1200); K('Mouse2', true); await wait(500);
    const s = g.controls.player.state; for (let i = 0; i < 30; i++) { const e = g.camera.position, d = new e.constructor(); g.camera.getWorldDirection(d); const tx = x - e.x, tz = z - e.z, ty = c.position.y + 0.5 - e.y; s.yaw += Math.atan2(tx, tz) - Math.atan2(d.x, d.z); s.pitch -= Math.atan2(ty, Math.hypot(tx, tz)) - Math.asin(d.y); await wait(20); }
    out.car0 = c.health; window.C = c; const hp0 = g.combat.hp; K('Mouse0', true); await wait(70); K('Mouse0', false); await wait(160); out.flying = W.rockets.pool.filter((q) => q.life > 0).length; out.gone = +Math.max(...W.rockets.pool.map((q) => q.gone)).toFixed(1); out.empty = W.hand.launcher.empty; out.hp0 = hp0; return out; }); await shot('rocket-air');
  await p.waitForFunction(() => __gta.weapons.rockets.st.blasts > 0, null, { timeout: 8000, polling: 16 }).catch(() => {}); await p.waitForTimeout(90); await shot('rocket-blast');
  const e = await p.evaluate(async () => { const g = __gta, A = g.weapons.arsenal, W = g.weapons; await wait(1500); const out = { blasts: W.rockets.st.blasts, car: window.C.health, dead: !!window.C.dead, hp: g.combat.hp, stars: g.wanted.stars, mag: A.ammo.mag }; K('Mouse2', false); await wait(2600); out.reloaded = A.ammo.mag; out.empty = W.hand.launcher.empty; return out; });
  check('the rocket flies, then blows the car up', r.flying === 1 && r.gone > 1 && r.gone < 30 && e.blasts === 1 && (e.dead || e.car < r.car0 - 60), { r, e });
  check('38 m away does not hurt; the next rocket is loaded by itself', e.hp >= r.hp0 - 1 && e.reloaded === 1 && r.empty && !e.empty, { hp: [r.hp0, e.hp], e });
  const n = await p.evaluate(async () => { const g = __gta; g.combat.setHp(100); g.controls.player.state.pitch = 0.9; await wait(200); K('Mouse2', true); await wait(500); g.controls.player.state.pitch = 1.1; await wait(100); await tap('Mouse0'); await wait(900); K('Mouse2', false); return { hp: Math.round(g.combat.hp), ko: !!g.combat.ko, limp: !!g.controls.player.character.limp, blasts: g.weapons.rockets.st.blasts }; });
  check('fired at your own feet: a very bad idea', n.blasts === 2 && (n.hp < 60 || n.ko), n);
}
check('no page errors', !errs.length, errs.slice(0, 3)); await b.close();
console.log(fails.length ? `FAIL guntest: ${fails.join('; ')}` : 'PASS guntest'); process.exit(fails.length ? 1 : 0);
