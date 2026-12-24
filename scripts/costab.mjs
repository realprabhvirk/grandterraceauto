// Frame cost A/B inside one page load (laptop clocks drift, so separate runs cannot be compared).
// Usage: .\dev.cmd node scripts/costab.mjs '<js that switches B on>' '<js that switches back>' [view ...]   ($AB_ON / $AB_OFF instead of the arguments)
import { chromium } from 'playwright';
const views = process.argv.slice(2);
const VIEWS = { hero: 'hero-34', town: [462, 4, -84, 500, 2.5, -90], tower: [700, 1.8, -84, 640, 14, -105], northgate: [545, 3, -371, 480, 2.5, -345], street: 'street' };
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--disable-frame-rate-limit', '--disable-gpu-vsync'] });
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  await page.goto(new URL('?cam=hero-34&shot=1', process.env.GTA_URL || 'http://127.0.0.1:5180/').href);
  await page.waitForFunction(() => window.__gta?.ready, null, { timeout: 120000 });
  const cost = () => page.evaluate(() => new Promise((r) => { const t0 = performance.now(); let k = 0; const f = () => (performance.now() - t0 > 1500 ? r((performance.now() - t0) / k) : (k++, requestAnimationFrame(f))); f(); }));
  for (const v of views.length ? views : ['hero', 'town', 'tower']) {
    await page.evaluate((x) => __gta.debug.view(x), VIEWS[v]);
    const a = [], b = [];
    for (let i = 0; i < 3; i++) {
      await page.evaluate(process.env.AB_OFF || '0'); await page.waitForTimeout(i ? 700 : 2500); a.push(await cost());
      await page.evaluate(process.env.AB_ON || '0'); await page.waitForTimeout(i ? 700 : 2500); b.push(await cost());
    }
    const med = (l) => l.sort((x, y) => x - y)[1].toFixed(1);
    console.log(`${v.padEnd(10)} off ${med(a)} ms   on ${med(b)} ms`);
  }
} finally { await browser.close(); }
