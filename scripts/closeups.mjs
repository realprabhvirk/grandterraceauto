// Close-up pictures of moving things in the running game: machines, animals, apron vehicles, bikes, parked cars, traffic.
// Usage: .\dev.cmd node scripts/closeups.mjs <out folder under shots/> [name ...]    (default: everything; pictures from 3 sides; NIGHT=1: after dark)
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const [out = 'close', ...only] = process.argv.slice(2), dir = `shots/${out}`;
mkdirSync(dir, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist'] });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); }); page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(new URL('?cam=hero-34&shot=1', process.env.GTA_URL || 'http://127.0.0.1:5180/').href);
  await page.waitForFunction(() => window.__gta?.ready, null, { timeout: 120000 });
  // Subjects: a live pose (x, z, yaw) and how far to stand.
  await page.evaluate(() => {
    const g = __gta, S = window.SUBJECTS = {}, at = (o) => ({ x: o.x, z: o.z, yaw: o.yaw || 0 });
    for (const m of [...g.farmMachinery.machines, ...g.industryMachinery.machines]) S[m.id] = [() => at(m.pose), m.kind === 'harvester' ? 8 : m.kind === 'tractor' ? 5 : 4, 1.2];
    for (const kind of ['cow', 'sheep', 'dog']) { const a = g.world.rural.animals.list.find((q) => q.kind === kind); S[kind] = [() => at({ x: a.pos.x, z: a.pos.z, yaw: a.yaw }), kind === 'cow' ? 3 : kind === 'sheep' ? 1.9 : 1.5, kind === 'cow' ? 0.9 : 0.45]; }
    const seen = new Set(); for (const c of g.vehicles.cars) if (!seen.has(c.type)) { seen.add(c.type); S[`car-${c.type}`] = [() => { const p = c.renderPos, r = c.group.quaternion; return at({ x: p.x, z: p.z, yaw: Math.atan2(2 * (r.w * r.y + r.x * r.z), 1 - 2 * (r.y * r.y + r.x * r.x)) }); }, 4.6, 0.7]; }
  });
  // Traffic: bus, taxi, van, patrol car and one of each ordinary type.
  await page.evaluate((dusk) => { window.DUSK = dusk;
    const g = __gta, S = window.SUBJECTS, sv = g.traffic.service, add = (n, c, d, h) => { if (c) S[n] = [() => ({ x: c.pos.x, z: c.pos.z, yaw: Math.atan2(c.fwd.x, c.fwd.z) }), d, h]; };
    add('bus', sv.buses[0], 9.5, 1.7); add('taxi', sv.taxis[0], 4.6, 0.9); add('van', sv.vans[0], 5.4, 1.2);
    add('patrol', g.traffic.cars.find((c) => String(c.id).startsWith('patrol')), 4.6, 0.9);
    // One loop a frame keeps the camera on a moving subject.
    const tick = () => { const f = window.FOLLOW; if (f) { const [pose, d, h] = S[f[0]], p = pose(), t = p.yaw + f[1]; g.debug.view([p.x + Math.sin(t) * d, h * 1.7, p.z + Math.cos(t) * d, p.x, h * 0.85, p.z, window.DUSK]); } requestAnimationFrame(tick); }; tick();
  }, process.env.NIGHT === '1' ? 1 : 0);
  const names = await page.evaluate(() => Object.keys(window.SUBJECTS));
  for (const n of names.filter((q) => !only.length || only.includes(q))) for (const [k, ang] of [['f', 0.65], ['s', Math.PI / 2], ['r', Math.PI + 0.65]]) {
    await page.evaluate((f) => { window.FOLLOW = f; }, [n, ang]); await page.waitForTimeout(1000);
    await page.screenshot({ path: `${dir}/${n}-${k}${process.env.NIGHT === '1' ? 'n' : ''}.jpg`, type: 'jpeg', quality: 86 });
  }
  console.log(names.join(' '));
} finally { await browser.close(); }
if (errors.length) { console.error('ERRORS\n' + [...new Set(errors)].slice(0, 10).join('\n')); process.exitCode = 1; }
