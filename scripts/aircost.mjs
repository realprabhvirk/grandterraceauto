// Frame cost from the air: flies to a few spots and reports ms per frame, draw calls and triangles.
//   .\dev.cmd node scripts/aircost.mjs
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
mkdirSync('shots/air', { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--disable-frame-rate-limit', '--disable-gpu-vsync'] });
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  await page.goto(new URL('?cam=player&shot=1', process.env.GTA_URL || 'http://127.0.0.1:5173/').href); await page.waitForFunction(() => window.__gta?.ready, null, { timeout: 120000 });
  await page.evaluate(async () => { const g = __gta, m = (await import('/src/airport/aircraftModels.js')).buildAircraft('prop', 1); g.scene.add(m.group); g.flight.pilot.begin(g.flight.adopt({ type: 'prop', m, x: 460, y: -4.4, z: -705, yaw: 0 })); await new Promise((r) => setTimeout(r, 1500)); });
  for (const [n, x, y, z, yaw, dusk] of [['city-150', 500, 150, -450, 0, 0], ['city-70', 700, 70, -350, 0, 0], ['farm-120', -300, 120, -100, -Math.PI / 2, 0], ['west-200', 200, 200, 100, -Math.PI / 2, 0], ['sea', 700, 90, 250, Math.PI, 0], ['city-night', 500, 150, -450, 0, 1]]) {
    const r = await page.evaluate(async ([x, y, z, yaw, dusk]) => {
      const g = __gta; g.lighting.setDusk(dusk); g.flight.air = 1; const b = g.flight.pilot.b, q = { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) }; const set = () => { b.body.setTranslation({ x, y, z }, true); b.body.setRotation(q, true); const u = { x: Math.sin(yaw) * 45, y: 0, z: Math.cos(yaw) * 45 }; b.body.setLinvel(u, true); b.body.setAngvel({ x: 0, y: 0, z: 0 }, true); Object.assign(b.pred, u); };
      set(); await new Promise((r) => setTimeout(r, 3500)); set(); await new Promise((r) => setTimeout(r, 200)); let n = 0; const t0 = performance.now(); await new Promise((r) => { const f = () => { n++; if (performance.now() - t0 > 2500) r(); else requestAnimationFrame(f); }; f(); });
      return { ms: +((performance.now() - t0) / n).toFixed(1), calls: g.renderer.info.render.calls, tris: +(g.renderer.info.render.triangles / 1e6).toFixed(2) };
    }, [x, y, z, yaw, dusk]);
    await page.screenshot({ path: `shots/air/${n}.jpg`, type: 'jpeg', quality: 86 }); console.log(n.padEnd(12), JSON.stringify(r));
  }
} finally { await browser.close(); }
