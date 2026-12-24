import { chromium } from 'playwright';
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11'] }), p = await b.newPage({ viewport: { width: 960, height: 540 } });
await p.goto(process.env.GTA_URL + '?cam=player&shot'); await p.waitForFunction(() => window.__gta?.ready, null, { timeout: 90000 });
for (const [n, x, z, yaw] of [['hero', null], ['town', 470, -92, 0]]) console.log(n, await p.evaluate(async ([n, x, z, yaw]) => {
  const g = __gta, wait = (ms) => new Promise((r) => setTimeout(r, ms)); if (x != null) g.debug.teleport(x, z, yaw); await wait(1800); const by = {}, THREE = g.scene.constructor; let tot = 0, sh = 0; const seen = [];
  g.scene.traverse((o) => { if (!(o.isMesh || o.isPoints || o.isLine)) return; let v = true; for (let q = o; q; q = q.parent) if (!q.visible) v = false; if (!v || (o.isInstancedMesh && !o.count) || o.material?.visible === false) return; const f = o.onAfterRender; seen.push([o, f, 0]); });
  for (const s of seen) { const [o] = s; o.onAfterRender = () => { s[2]++; }; o.onAfterShadow = () => { s[3] = (s[3] || 0) + 1; }; } await wait(200); const frames0 = g.renderer.info.render.frame; for (const s of seen) { s[2] = 0; s[3] = 0; } await wait(500); const fr = g.renderer.info.render.frame - frames0;
  for (const s of seen) { const [o, , c] = s, k = (o.name || o.parent?.name || o.parent?.parent?.name || o.type).replace(/-?\d+/g, '#'), e = (by[k] ??= [0, 0]); e[0] += c / Math.max(1, fr); e[1] += (s[3] || 0) / Math.max(1, fr); }
  return JSON.stringify({ calls: g.renderer.info.render.calls, fr, top: Object.entries(by).map(([k, [a, s]]) => [k, +a.toFixed(1), +s.toFixed(1)]).filter((e) => e[1] + e[2] > 0.4).sort((a, b) => b[1] + b[2] - a[1] - a[2]).slice(0, 46) }); }, [n, x, z, yaw]));
await b.close();
