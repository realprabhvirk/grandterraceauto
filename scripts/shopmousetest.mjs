// Every row of the gun shop bought with the mouse, the way a player does it: hover, wait, click. The row under the pointer has to stay the
// selected one (a list that changes height under the mouse jumps to and fro and cannot be clicked). Several window sizes.
import { chromium } from 'playwright';
const fails = [], check = (n, ok, i = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}  ${JSON.stringify(i)}`); if (!ok) fails.push(n); };
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 1280, height: 720 } }), errs = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(`${process.env.GTA_URL || 'http://127.0.0.1:5173/'}?cam=player&shot`, { waitUntil: 'commit', timeout: 60000 }); await p.waitForFunction(() => window.__gta?.ready, null, { timeout: 90000 });
await p.evaluate(() => { const g = __gta; g.wallet.set(200000); window.G = g.gunShop; });
for (const [w, h] of [[1280, 720], [1536, 730], [1920, 1080], [1100, 560]]) {
  await p.setViewportSize({ width: w, height: h }); await p.evaluate(() => { G.close(); G.openMenu(); }); await p.waitForTimeout(300); const bad = [], n = await p.locator('.gm-row').count();
  for (let k = 0; k < n; k++) {
    const row = p.locator('.gm-row').nth(k); await row.scrollIntoViewIfNeeded(); await p.waitForTimeout(20); const at = await row.boundingBox(); let flips = 0; const key = await row.getAttribute('data-k');
    for (const f of [0.15, 0.85]) { await p.mouse.move(at.x + at.width * 0.4, at.y + at.height * f); const seen = await p.evaluate(async ([x, y, key]) => { const out = []; for (let i = 0; i < 4; i++) { await new Promise((r) => requestAnimationFrame(r)); out.push(document.querySelector('.gm-row[aria-selected=true]').dataset.k === key && document.elementFromPoint(x, y)?.closest('.gm-row')?.dataset.k === key); } return out.filter((q) => !q).length; }, [at.x + at.width * 0.4, at.y + at.height * f, key]); flips += seen; }
    if (flips) bad.push([key, flips]);
  }
  check(`${w} x ${h}: the row under the mouse stays put and selected`, n >= 11 && !bad.length, bad);
}
await p.setViewportSize({ width: 1280, height: 720 }); await p.evaluate(() => { __gta.combat.setArmour(0); __gta.wallet.set(5000); G.close(); G.openMenu(); }); await p.waitForTimeout(300);
const arm = p.locator('.gm-row[data-k="armour"]'); await arm.scrollIntoViewIfNeeded(); const q = await arm.boundingBox(); await p.mouse.move(q.x + 60, q.y + q.height / 2); await p.waitForTimeout(250); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(150);
const r = await p.evaluate(() => ({ armour: __gta.combat.armour, cash: __gta.wallet.cash, bought: G.state.bought, showing: G.showing })); check('body armour bought with a click', r.armour === 100 && r.cash === 4600, r);
if (process.env.SHOT) await p.screenshot({ path: 'shots/gunshop-armour.jpg', type: 'jpeg', quality: 86 });
check('no page errors', !errs.length, errs); await b.close(); console.log(fails.length ? `${fails.length} FAILED` : 'PASS shopmousetest'); process.exit(fails.length ? 1 : 0);
