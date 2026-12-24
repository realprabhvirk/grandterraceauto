// Drives every stunt ramp with the real car and keys: .\dev.cmd node scripts/stunttest.mjs [jump numbers...]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
mkdirSync('shots/stunt', { recursive: true });
const only = process.argv.slice(2).map(Number), b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }), errs = []; let bad = 0;
const check = (name, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(d)}`); };
const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
await p.goto(new URL('?cam=player&shot=1', process.env.GTA_URL || 'http://127.0.0.1:5173/').href); await p.waitForFunction(() => window.__gta?.ready, null, { timeout: 60000 });
const n = await p.evaluate(async () => { const g = __gta; localStorage.removeItem('gta-stunts'); g.stunts.reset(); g.debug.enter(); await new Promise((q) => setTimeout(q, 600)); return g.stunts.jumps.length; });
check('there are ten ramps', n === 10, n);
for (let i = 0; i < n; i++) {
  if (only.length && !only.includes(i)) continue;
  const go = p.evaluate(async (i) => {
    const g = __gta, S = g.stunts, j = S.jumps[i], c = g.controls.car, wait = (ms) => new Promise((q) => setTimeout(q, ms)), cash = g.wallet.cash, back = 80, x = j.x - j.s * back, z = j.z - j.c * back;
    for (const t of [...g.traffic.cars]) if (Math.hypot(t.x - j.x, t.z - j.z) < 200) g.traffic.removeCar(t);
    c.health = 100; c.dead = false; S.st.last = null; c.body.teleport(x, g.world.terrain.getHeight(x, z), z, j.yaw); await wait(500); c.body.body.setLinvel({ x: j.s * 14, y: 0, z: j.c * 14 }, true); c.body.lastVel = { x: j.s * 14, y: 0, z: j.c * 14 };
    const input = g.controls.input; let slow = 1, t = performance.now(), top = 0;
    while (performance.now() - t < 14000 && !S.st.last) { // hold the throttle and steer along the line of the ramp
      const q = c.position, across = (q.x - j.x) * j.c - (q.z - j.z) * j.s, yaw = c.body.yaw(); let e = j.yaw - yaw - Math.atan(across * 0.08); e = Math.atan2(Math.sin(e), Math.cos(e)); const air = !!S.st.air; top = Math.max(top, c.body.state.speed); if (air) window.__inAir = i;
      input.setVirtual('KeyW', !air); input.setVirtual('KeyA', !air && e > 0.03); input.setVirtual('KeyD', !air && e < -0.03); slow = Math.min(slow, S.timeScale); await wait(16);
    }
    for (const k of ['KeyW', 'KeyA', 'KeyD']) input.setVirtual(k, false); input.setVirtual('Space', true); await wait(500); input.setVirtual('Space', false); return { ...S.st.last, kmh: Math.round(top * 3.6), slow, paid: g.wallet.cash - cash, health: Math.round(c.health), timeScale: S.timeScale };
  }, i);
  if (process.env.SHOTS) { await p.waitForFunction((i) => window.__inAir === i, i, { timeout: 14000 }).catch(() => {}); await p.waitForTimeout(650); await p.screenshot({ path: `shots/stunt/${i}.jpg`, type: 'jpeg', quality: 82 }); }
  const r = await go; check(`jump ${i}: flies, slow motion, lands on the wheels, pays`, r.ok && r.slow < 0.6 && r.paid >= 500 && r.timeScale === 1 && r.health > 60, r);
}
check('no page errors', !errs.length, [...new Set(errs)].slice(0, 3)); await b.close(); console.log(bad ? `${bad} FAILED` : 'PASS stunttest'); process.exit(bad ? 1 : 0);
