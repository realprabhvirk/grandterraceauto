// The GPS: routes between random places on the road, against a separate search for the shortest way over the same roads.
//   .\dev.cmd node scripts/gpstest.mjs
import { chromium } from 'playwright';

let failed = 0; const ok = (c, name, extra) => { if (!c) failed++; console.log(`${c ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(extra)}`); };
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11'] });
try {
  const p = await browser.newPage({ viewport: { width: 960, height: 540 } }), errors = []; p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(new URL('?cam=player&shot', process.env.GTA_URL || 'http://127.0.0.1:5173/').href, { waitUntil: 'commit' }); await p.waitForFunction(() => window.__gta?.ready, null, { timeout: 90000 });
  const r = await p.evaluate(async () => {
    const g = __gta, lanes = g.traffic.graph.lanes, { findRoute } = await import('/src/ui/routeFinder.js'), { MAP } = await import('/src/world/terrain.js');
    // Everything that is road as 3 m squares, open in both directions (the motorway is left out: it has a barrier).
    const C = 3, x0 = MAP.x0, z0 = MAP.z0, W = Math.ceil((MAP.x1 - x0) / C) + 4, H = Math.ceil((MAP.z1 - z0) / C) + 4, road = new Uint8Array(W * H), cell = (q) => Math.round((q.z - z0) / C) * W + Math.round((q.x - x0) / C);
    for (const L of lanes) if (!L.road?.highway) for (const q of L.pts) for (const a of [-1, 0, 1]) for (const b of [-W, 0, W]) road[cell(q) + a + b] = 1;
    const field = (q) => { const D = new Float32Array(W * H).fill(1e9), B = [[cell(q)]]; D[cell(q)] = 0; for (let b = 0; b < B.length; b++) for (const k of B[b] || []) { if (Math.floor(D[k] / 3) !== b) continue; for (const [o, l] of [[1, 3], [-1, 3], [W, 3], [-W, 3], [W + 1, 4.24], [W - 1, 4.24], [1 - W, 4.24], [-W - 1, 4.24]]) { const n = k + o, d = D[k] + l; if (road[n] && d < D[n] - 0.01) { D[n] = d; (B[Math.floor(d / 3)] ||= []).push(n); } } } return D; };
    const len = (q) => { let s = 0; for (let i = 1; i < q.length - 1; i++) s += Math.hypot(q[i].x - q[i - 1].x, q[i].z - q[i - 1].z); return s; };
    let seed = 62; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = lanes.filter((l) => l.road && !l.road.highway), spot = () => { const L = pick[Math.floor(rnd() * pick.length)]; return { L, q: L.pts[Math.floor(rnd() * L.pts.length)] }; };
    let trips = 0, sum = 0, ref = 0, ms = 0; const long = [], broken = [], none = [];
    for (let i = 0; i < 30; i++) { const a = spot(), D = field(a.q); for (let j = 0; j < 30; j++) { const b = spot(), best = D[cell(b.q)]; if (best > 1e8 || best < 60) continue; const t = performance.now(), way = findRoute(lanes, a.q, b.q); ms += performance.now() - t; const m = len(way), name = `${a.L.name} to ${b.L.name}`; trips++; sum += m; ref += best; if (way.length < 2) none.push(name); if (m > best * 1.1 + 60) long.push([name, Math.round(m), Math.round(best)]); for (let k = 1; k < way.length - 1; k++) if (Math.hypot(way[k].x - way[k - 1].x, way[k].z - way[k - 1].z) > 12) { broken.push(name); break; } } }
    // The pin on the map and the line that belongs to it.
    const P = g.controls.player.position, pin = g.world.places.find((q) => q.label === 'Police Station'); g.nav.set(pin.x, pin.z, pin.label, P); const live = { points: g.nav.route.length, metres: Math.round(g.nav.cum.at(-1)) }; g.nav.clear();
    return { trips, ratio: +(sum / ref).toFixed(3), ms: +(ms / trips).toFixed(1), long: long.slice(0, 5), broken: broken.slice(0, 5), none: none.slice(0, 5), live };
  });
  ok(r.trips > 500 && r.ratio < 1.06 && !r.long.length, 'routes are as short as the roads allow', r); ok(!r.none.length && !r.broken.length, 'there is always a way, without gaps', [r.none, r.broken]); ok(r.live.points > 50 && r.live.metres < 700, 'home to the police station: straight down Grand Terrace', r.live); ok(!errors.length, 'no errors', errors);
} finally { await browser.close(); }
process.exit(failed ? 1 : 0);
