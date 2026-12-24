// Where does the frame time go? Uncapped ms/frame for one view with parts of the renderer switched off.
// Usage: .\dev.cmd node scripts/costsplit.mjs [view as JSON array or preset]
import { chromium } from 'playwright';
const view = process.argv[2]?.startsWith('[') ? JSON.parse(process.argv[2]) : process.argv[2] || [470, 1.8, -88, 520, 2.5, -87];
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--disable-frame-rate-limit', '--disable-gpu-vsync'] });
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.goto(new URL('?cam=hero-34&shot=1', process.env.GTA_URL || 'http://127.0.0.1:5180/').href);
  await page.waitForFunction(() => window.__gta?.ready, null, { timeout: 60000 });
  await page.evaluate((v) => window.__gta.debug.view(v), view);
  await page.waitForTimeout(1500);
  const ms = () => page.evaluate(() => new Promise((r) => { const t0 = performance.now(); let k = 0; const f = () => (performance.now() - t0 > 1500 ? r((performance.now() - t0) / k) : (k++, requestAnimationFrame(f))); f(); }));
  const run = async (name, on, off) => { await page.evaluate(on); await page.waitForTimeout(500); const v = await ms(); if (off) { await page.evaluate(off); await page.waitForTimeout(200); } console.log(name.padEnd(26), v.toFixed(1), 'ms'); };
  await run('as is', '0');
  await run('no shadow pass', '__gta.renderer.shadowMap.autoUpdate=false', '__gta.renderer.shadowMap.autoUpdate=true');
  await run('no render at all', 'window.__r=__gta.renderer.render;__gta.renderer.render=()=>{}', '__gta.renderer.render=window.__r');
  await run('1/4 of the pixels', '__gta.renderer.setPixelRatio(0.5)', '__gta.renderer.setPixelRatio(1)');
  await run('4x the pixels', '__gta.renderer.setPixelRatio(2)', '__gta.renderer.setPixelRatio(1)');
  if (await page.evaluate('!!__gta.pipeline')) for (const q of ['low', 'medium', 'high']) await run(`quality ${q}`, `__gta.pipeline.setQuality('${q}')`);
  await run('terrain hidden', '__gta.world.terrain.mesh.visible=false', '__gta.world.terrain.mesh.visible=true');
  await run('people hidden', '__gta.scene.traverse(o=>{if(o.isSkinnedMesh){o.__v=o.visible;o.visible=false}})', '__gta.scene.traverse(o=>{if(o.isSkinnedMesh)o.visible=o.__v})');
} finally { await browser.close(); }
