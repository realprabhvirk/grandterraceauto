// Does the game start? Prints every console error, page error and failed request, and how long loading took.
// Usage: .\dev.cmd node scripts/loadcheck.mjs [query]
import { chromium } from 'playwright';
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
let bad = 0;
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  const say = (k, t) => { bad++; if (bad < 12) console.log(k, String(t).slice(0, 1500)); };
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') say(m.type(), m.text()); });
  page.on('pageerror', (e) => say('pageerror', e.stack || e.message));
  page.on('requestfailed', (r) => { if (!/music/.test(r.url())) say('failed', r.url()); });
  const t0 = Date.now();
  await page.goto(new URL(process.argv[2] || '?cam=player', process.env.GTA_URL || 'http://127.0.0.1:5180/').href);
  const ok = await page.waitForFunction(() => window.__gta?.ready, null, { timeout: 45000 }).then(() => true, () => false);
  await page.waitForTimeout(500);
  console.log(ok ? `READY in ${((Date.now() - t0) / 1000).toFixed(1)} s, ${bad} problems` : 'NOT READY after 45 s');
  if (!ok || bad) process.exitCode = 1;
} finally { await browser.close(); }
