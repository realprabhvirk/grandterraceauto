import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11'] }), p = await b.newPage({ viewport: { width: 960, height: 540 } });
await p.goto(process.env.GTA_URL + '?cam=player&shot'); await p.waitForFunction(() => window.__gta?.ready, null, { timeout: 90000 });
console.log(await p.evaluate(() => { const g = __gta, T = g.world.terrain, out = []; const W = -8;
  for (const [n, cx, cz] of [['wattle', 200, -185], ['wattle2', 90, -215], ['gumleaf', 200, -470], ['gum2', 255, -380], ['pond', 182, 130], ['sea', 720, 150], ['north', -238, -740]]) for (let a = 0; a < 8; a++) { const s = Math.sin(a * Math.PI / 4), c = Math.cos(a * Math.PI / 4); let d = 0; while (d < 140 && T.bedHeight(cx + s * d, cz + c * d) < W) d++; const at = (q) => +(T.bedHeight(cx + s * (d + q), cz + c * (d + q)) - W).toFixed(1); const r = g.world.network.index.nearest(cx + s * (d + 6), cz + c * (d + 6), 80); out.push(`${n} dir ${a * 45} shore ${(cx + s * d).toFixed(0)},${(cz + c * d).toFixed(0)} in20 ${at(-20)} in10 ${at(-10)} in5 ${at(-5)} out3 ${at(3)} out8 ${at(8)} out15 ${at(15)} road ${r ? r.d?.toFixed(0) ?? r.dist?.toFixed(0) : '-'}`); }
  return out.join('\n'); }));
await b.close();
