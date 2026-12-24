// Contact sheet of a views.mjs folder (or two, side by side) so results can be reviewed in one image.
// Usage: .\dev.cmd node scripts/sheet.mjs <folder> [compareFolder] [--only a,b,c]
import { chromium } from 'playwright';
import { readdirSync, readFileSync } from 'node:fs';
const argv = process.argv.slice(2), k = argv.indexOf('--only'), only = k >= 0 ? argv.splice(k, 2)[1].split(',') : null;
const [a, b] = argv, src = (d, f) => `data:image/jpeg;base64,${readFileSync(`shots/${d}/${f}`).toString('base64')}`;
const files = readdirSync(`shots/${a}`).filter((f) => f.endsWith('.jpg') && f !== 'sheet.jpg' && (!only || only.includes(f.slice(0, -4))));
const cols = b ? 2 : 3, cells = files.flatMap((f) => (b ? [[a, f], [b, f]] : [[a, f]]));
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1800, height: 400 } });
await page.setContent(`<body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(${cols},1fr);gap:4px;font:16px sans-serif;color:#fff">${cells.map(([d, f]) => `<div style="position:relative"><img style="width:100%;display:block" src="${src(d, f)}"><b style="position:absolute;left:6px;top:4px;text-shadow:0 0 4px #000">${d} / ${f}</b></div>`).join('')}</body>`);
await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {})))); await page.waitForTimeout(300); await page.screenshot({ path: `shots/${b || a}/sheet.jpg`, type: 'jpeg', quality: 82, fullPage: true });
await browser.close();
console.log(`shots/${b || a}/sheet.jpg (${files.length} views)`);
