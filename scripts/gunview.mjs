// Pictures of every weapon in the hand: first person (hip, aimed, empty hands) and third person aimed.
// Usage: .\dev.cmd node scripts/gunview.mjs   ->  shots/guns/*.jpg
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
mkdirSync('shots/guns', { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(new URL('?cam=player', process.env.GTA_URL || 'http://127.0.0.1:5180/').href);
  await page.waitForFunction(() => window.__gta?.ready, null, { timeout: 120000 });
  await page.mouse.click(480, 270);
  const shot = async (n) => { await page.waitForTimeout(700); await page.screenshot({ path: `shots/guns/${n}.jpg`, type: 'jpeg', quality: 88 }); };
  await shot('third-idle');
  await page.keyboard.press('KeyC'); await shot('empty');
  for (const id of ['pistol', 'smg', 'shotgun', 'rifle']) {
    await page.evaluate((w) => { const a = __gta.weapons.arsenal; if (!a.owns(w)) a.give(w, 60); a.select(w); }, id);
    await page.waitForTimeout(600); await shot(`${id}-hip`);
    await page.mouse.down({ button: 'right' }); await shot(`${id}-aim`);
    if (id === 'rifle' || id === 'pistol') {
      await page.keyboard.press('KeyC'); await shot(`${id}-third`); await page.keyboard.press('KeyC');
    }
    await page.mouse.up({ button: 'right' });
  }
} finally { await browser.close(); }
console.log(errors.length ? `ERRORS ${[...new Set(errors)].slice(0, 6).join(' | ')}` : 'gunview OK');
