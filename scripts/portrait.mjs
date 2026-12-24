// Photographs of Harmz in the real game: node scripts/portrait.mjs  ->  shots/harmz/*.jpg
import { chromium } from 'playwright'; import { mkdirSync } from 'node:fs'; mkdirSync('shots/harmz', { recursive: true });
const b = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
try {
  const p = await b.newPage({ viewport: { width: 720, height: 900 } }); await p.goto(new URL('?cam=street&shot=1', process.env.GTA_URL || 'http://127.0.0.1:5180/').href); await p.waitForFunction(() => window.__gta?.ready, null, { timeout: 90000 });
  await p.evaluate(async () => { const g = __gta, { createCharacter } = await import('/src/player/character.js'), c = createCharacter(undefined, { name: 'portrait' }), L = g.world.layout.hero, x = L.x + 60, z = L.z - 60, y = g.world.terrain.getHeight(x, z); c.root.position.set(x, y, z); c.root.rotation.y = -2.0; g.scene.add(c.root); window.me = { x, y, z, a: null }; const t = () => { c.animate({ dt: 1 / 60, speed: 0, grounded: true, crouch: false, steer: 0, action: me.a, k: me.a && me.a !== 'guard' ? 0.45 : null }); requestAnimationFrame(t); }; t(); document.querySelectorAll('.gta-panel').forEach((e) => (e.style.display = 'none')); });
  for (const [n, d, h, th, a, act] of [['front', 2.6, 1.25, 0.98, 0.25], ['face', 0.78, 1.74, 1.70, 0.35], ['side', 2.5, 1.35, 1.0, 1.55], ['back', 2.5, 1.45, 1.05, 2.8], ['fists', 2.3, 1.45, 1.1, 0.5, 'guard']]) {
    await p.evaluate(([d, h, th, a, act]) => { me.a = act || null; const w = -2.0 + a; __gta.debug.view([me.x + Math.sin(w) * d, h, me.z + Math.cos(w) * d, me.x, th, me.z]); }, [d, h, th, a, act]); await p.waitForTimeout(900); await p.screenshot({ path: `shots/harmz/${n}.jpg`, type: 'jpeg', quality: 90 });
  }
} finally { await b.close(); }
