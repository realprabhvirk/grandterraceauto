// Line-up of characters in every pose, in the real game, to check joints, clothes and faces.
// Usage: .\dev.cmd node scripts/poses.mjs   ->  shots/poses/*.jpg
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
mkdirSync('shots/poses', { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 560 } });
  page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(new URL('?cam=street&shot=1', process.env.GTA_URL || 'http://127.0.0.1:5180/').href);
  await page.waitForFunction(() => window.__gta?.ready, null, { timeout: 120000 });
  const at = await page.evaluate(async () => {
    const g = __gta, { createCharacter } = await import('/src/player/character.js'), { roleOutfit } = await import('/src/npc/outfits.js'), { makeRng } = await import('/src/utils/rng.js');
    const rng = makeRng(77), L = g.world.layout.hero, x0 = L.x + 60, z0 = L.z - 60; // open grass
    const roles = [null, 'jogger', 'cop', 'office', 'worker', 'farmer', 'paramedic', 'teacher', 'lifeguard', 'cashier', 'cyclist', 'beach', 'guard', 'vendor'];
    const acts = [['idle', {}], ['run', { speed: 6 }], ['walk', { speed: 1.6 }], ['wave'], ['point'], ['phone'], ['dance'], ['bench'], ['cower'], ['grab'], ['seated'], ['collapse'], ['crouch', { crouch: true, speed: 1 }], ['cycle', { speed: 5 }]];
    window.__row = acts.map(([a, o = {}], i) => {
      const c = createCharacter(roles[i] ? roleOutfit(roles[i], rng.fork(i)) : undefined, { name: `pose-${a}`, idlePhase: i }), x = x0 + (i % 7) * 1.5, z = z0 + Math.floor(i / 7) * 5;
      c.root.position.set(x, g.world.terrain.getHeight(x, z), z); g.scene.add(c.root);
      return () => c.animate({ dt: 1 / 60, speed: 0, grounded: true, crouch: false, steer: 0, action: ['idle', 'run', 'walk', 'crouch'].includes(a) ? null : a, ...o });
    });
    const tick = () => { __row.forEach((f) => f()); requestAnimationFrame(tick); }; tick();
    return { x: x0, z: z0 };
  });
  const cams = { front: [4.5, 1.5, 4.4, 4.5, 0.9, 0], front2: [4.5, 1.7, 9.6, 4.5, 0.8, 5], left: [0.7, 1.55, 2.0, 1.4, 1.1, 0], right: [7.6, 1.55, 2.2, 8.2, 1.1, 0], seat: [4.4, 1.3, 7.4, 4.9, 0.7, 5], back: [4.5, 1.6, -4.2, 4.5, 0.9, 0] };
  for (const [n, c] of Object.entries(cams)) {
    await page.evaluate(([v, a]) => __gta.debug.view([a.x + v[0], v[1], a.z + v[2], a.x + v[3], v[4], a.z + v[5]]), [c, at]);
    await page.waitForTimeout(900);
    await page.screenshot({ path: `shots/poses/${n}.jpg`, type: 'jpeg', quality: 88 });
  }
} finally { await browser.close(); }
console.log(errors.length ? `ERRORS ${[...new Set(errors)].slice(0, 6).join(' | ')}` : 'poses OK');
