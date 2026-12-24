// The street lamp you stand under lights you: .\dev.cmd node scripts/lamptest.mjs
import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }), errs = []; let bad = 0;
const check = (name, ok, d) => { if (!ok) bad++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(d)}`); };
const p = await b.newPage({ viewport: { width: 640, height: 360 } }); p.on('pageerror', (e) => errs.push(e.message));
await p.goto(new URL('?cam=player&shot=1&story=1', process.env.GTA_URL || 'http://127.0.0.1:5173/').href); await p.waitForFunction(() => window.__gta?.ready, null, { timeout: 60000 });
const r = await p.evaluate(async () => {
  const g = __gta, L = g.lampLight, wait = (ms) => new Promise((q) => setTimeout(q, ms)), lights = []; g.scene.traverse((o) => o.isPointLight && lights.push(o)); if (!g.story.st.on) g.story.start();
  const lamp = () => lights.find((l) => L.st.lamp && Math.abs(l.position.x - L.st.lamp.x) < 0.01 && Math.abs(l.position.z - L.st.lamp.z) < 0.01), at = async (x, z, h) => { g.story.clock.set(h); g.debug.teleport(x, z, 0); await wait(1300); const l = lamp(); return l ? +l.intensity.toFixed(1) : 0; };
  const out = { count: L.st.count, night: await at(745, -34, 22), day: await at(745, -34, 13) }; out.again = await at(745, -34, 22);
  const first = L.st.lamp; for (const s of g.breakables.sets) for (const i of s.items) if (Math.hypot(i.x - first.x, i.z - first.z) < 3 && /amp|ight/.test(s.name)) g.breakables.breakItem(i, { x: 1, y: 0, z: 0, setY() { return this; } }); await wait(1500); out.moved = L.st.lamp !== first; out.shadows = []; g.scene.traverse((o) => o.isLight && o.castShadow && out.shadows.push(o.type)); return out;
}).catch((e) => ({ error: e.message }));
check('hundreds of lamps are known; at night the nearest one lights you, by day none does', r.count > 200 && r.night > 15 && r.day === 0 && r.again > 15, r);
check('a lamp that was knocked over stays dark; still one shadow light', r.moved && r.shadows?.length === 1, r);
check('no page errors', !errs.length, errs.slice(0, 3)); await b.close(); console.log(bad ? `${bad} FAILED` : 'PASS lamptest'); process.exit(bad ? 1 : 0);
