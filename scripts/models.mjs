// Photographs Blender models in the studio page (tools/preview) through the game's real shader.
// Usage: .\dev.cmd node scripts/models.mjs cars [out]   |   models.mjs show <file.json> '<cam json>[;<cam json>...]' out [pack]
//   models.mjs car suv '<cam>[;<cam>]'   (MODELS_OPTS='{"on":true,"lod":1}')
import { chromium } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
const [mode = 'cars', a, b, out, pack = 'cars'] = process.argv.slice(2), extra = process.env.MODELS_QUERY || ''; // e.g. MODELS_QUERY='&dusk=1'
const base = process.env.GTA_URL || 'http://127.0.0.1:5180/';
mkdirSync('shots/models', { recursive: true });
const CARS = { hatch: ['#c4473a', 2.5, 1.5, 0.31, 0.2, 'alloy'], sedan: ['#1f6e73', 2.8, 1.56, 0.33, 0.22, 'sport'], ute: ['#ece7dc', 3.05, 1.58, 0.36, 0.24, 'steel'], suv: ['#5f7f5a', 2.82, 1.62, 0.38, 0.26, 'alloy'], van: ['#eeeeea', 3.3, 1.72, 0.36, 0.24, 'steel'], bus: ['#c8322a', 6.2, 2.1, 0.5, 0.3, 'steel'] };
export const carShow = (t, o = {}) => { const [c, wb, tr, r, w, st] = CARS[t]; return { parts: [[`${t}.body`], [`${t}.glass`, 'glass'], [`${t}.head`, o.on ? 'headOn' : 'head'], [`${t}.tail`, o.on ? 'tailOn' : 'tail'], [`${t}.rev`, 'rev'], ...(o.band ? [[`${t}.band`]] : []), ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => [`wheel.${st}`, 'solid', [sx * tr / 2, r, sz * wb / 2], [w, r, r], sx < 0 ? Math.PI : 0])], colours: { paint: c, rim: '#b9bdbb', band: '#2d4f7c', band2: '#e2c25a' }, ...o }; };
const shots = mode === 'cars'
  ? Object.keys(CARS).filter((t) => !a || a === 'all' || a.split(',').includes(t)).flatMap((t) => { const k = t === 'bus' ? 2.1 : 1; return [[`${t}-front`, [carShow(t)], [4.6 * k, 1.7 * k, 5.6 * k, 0, 0.7 * k, 0]], [`${t}-rear`, [carShow(t, { on: true })], [-4.4 * k, 1.8 * k, -5.8 * k, 0, 0.7 * k, 0]], [`${t}-side`, [carShow(t, { lod: 0 })], [7.6 * k, 1.1 * k, 0.1, 0, 0.75 * k, 0]]]; })
  : mode === 'car' ? b.split(';').map((c, i) => [`${a}-c${i}`, [carShow(a, JSON.parse(process.env.MODELS_OPTS || '{}'))], JSON.parse(c)])
  : b.split(';').map((c, i) => [`${out || 'show'}-${i}`, JSON.parse(readFileSync(a, 'utf8')), JSON.parse(c)]);
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', (e) => errors.push(e.message));
  for (const [name, show, cam] of shots) {
    await page.goto(`${base}tools/preview/index.html?pack=${pack}&cam=${JSON.stringify(cam)}${extra}&show=${encodeURIComponent(JSON.stringify(show))}`);
    await page.waitForFunction(() => window.ready, null, { timeout: 40000 }).catch(() => errors.push(`${name}: never ready`));
    await page.screenshot({ path: `shots/models/${name}.jpg`, type: 'jpeg', quality: 88 });
  }
} finally { await browser.close(); }
console.log(`${shots.length} pictures in shots/models`, errors.length ? `ERRORS ${[...new Set(errors)].slice(0, 5).join(' | ')}` : '');
if (errors.length) process.exitCode = 1;
