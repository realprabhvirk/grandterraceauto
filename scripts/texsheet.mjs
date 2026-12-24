// Contact sheet of the surface textures (lit with their own normal map). Usage: .\dev.cmd node scripts/texsheet.mjs
import { chromium } from 'playwright';
import { readFileSync, mkdirSync } from 'node:fs';
mkdirSync('shots/rebuild', { recursive: true });
const b64 = (f) => `data:image/webp;base64,${readFileSync(`public/assets/${f}.webp`).toString('base64')}`;
const names = JSON.parse(readFileSync('public/assets/surf_layers.json', 'utf8'));
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await browser.newPage({ viewport: { width: 1820, height: 1080 } });
await page.setContent('<body style="margin:0;background:#222;color:#fff;font:14px sans-serif"><canvas id=c></canvas></body>');
await page.evaluate(async ({ a, d, names }) => {
  const load = async (s) => { const i = new Image(); i.src = s; await i.decode(); return i; };
  const A = await load(a), D = await load(d), S = 512, P = 256, cols = 7, c = document.getElementById('c'), g = c.getContext('2d');
  c.width = cols * 260; c.height = Math.ceil(names.length / cols) * 270;
  const t = document.createElement('canvas'); t.width = t.height = P; const tg = t.getContext('2d', { willReadFrequently: true });
  names.forEach((n, k) => {
    const sy = A.height - (k + 1) * S;
    tg.drawImage(A, 0, sy, S, S, 0, 0, P, P); const x = tg.getImageData(0, 0, P, P);
    tg.drawImage(D, 0, sy, S, S, 0, 0, P, P); const y = tg.getImageData(0, 0, P, P).data;
    for (let i = 0; i < x.data.length; i += 4) {
      const nx = y[i] / 127.5 - 1, ny = y[i + 1] / 127.5 - 1, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const l = 0.45 + 0.85 * Math.max(0, nx * -0.5 + ny * 0.6 + nz * 0.62);
      for (let j = 0; j < 3; j++) x.data[i + j] = Math.min(255, x.data[i + j] * 1.35 * l);
    }
    tg.putImageData(x, 0, 0);
    const X = (k % cols) * 260, Y = Math.floor(k / cols) * 270; g.drawImage(t, X, Y); g.fillStyle = '#fff'; g.fillText(n, X + 4, Y + 267);
  });
}, { a: b64('surf_albedo'), d: b64('surf_detail'), names });
await page.locator('#c').screenshot({ path: 'shots/rebuild/textures.jpg', type: 'jpeg', quality: 88 });
await browser.close();
