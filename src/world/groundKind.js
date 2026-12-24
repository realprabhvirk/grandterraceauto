// What the ground is made of at a point: 'road' (anything sealed), 'gravel', 'sand' or 'grass'. Tyres, dust and marks ask here.
import { ROAD } from './roadNetwork.js';
import { BEACH } from './terrain.js';
import { T, INDUSTRY } from '../town/townPlan.js';
import { airportAreas } from '../airport/airportPlan.js';
import { RESPRAY } from '../vehicles/respray.js';
import { HOOD } from '../districts/hoodlands.js';
import { DUBAI as D } from '../dubai/dubaiConfig.js';

const hit = (l, x, z) => l.some(([x0, x1, z0, z1]) => x > x0 && x < x1 && z > z0 && z < z1);

export function createGroundKind(world) {
  const { index, pads } = world.network, G = world.town?.gardens?.bounds;
  const sealed = [
    ...RESPRAY.places.map((p) => [p.x - 9.5, p.x + 9.5, p.z - 5, p.z + 5]),
    ...airportAreas().slice(1).map((a) => [a.x0, a.x1, a.z0, a.z1]), // (the first one is the grass)
    [HOOD.court.x0, HOOD.court.x1, HOOD.court.z0, HOOD.court.z1], [HOOD.x - HOOD.hw - 2, HOOD.x + HOOD.hw + 2, HOOD.z0, HOOD.court.z0],
    ...(world.town?.paved || []).map((p) => [p.x0, p.x1, p.z0, p.z1]),
  ];
  const plaza = world.town?.places.find((p) => p.label === 'City Plaza'); if (plaza) sealed.push([plaza.x - 44, plaza.x + 44, plaza.z - 62, plaza.z + 62]);
  const blocks = [[T.X[3], T.X.at(-1), T.Z[0], T.Z[2]], [INDUSTRY.X[0], INDUSTRY.X[3], INDUSTRY.Z[0], INDUSTRY.Z[2]]]; // yards between the towers and the sheds
  function dubai(u, v) {
    if (Math.abs(v - D.runway.v) < 27 && Math.abs(u) < 430) return 'road';
    if (hit(D.gardens, u, v)) return 'grass'; const s = D.souk.ground; if (hit([s], u, v)) return 'gravel';
    if (Math.abs(u) < 400 && v > -238 && v < 78 || u > -400 && u < 128 && v >= 78 && v < D.quay || u > -90 && u < 170 && v > -420 && v <= -238) return 'road';
    for (const [a, b, c, d, w] of D.roads) if (u > Math.min(a, c) - w / 2 && u < Math.max(a, c) + w / 2 && v > Math.min(b, d) - w / 2 && v < Math.max(b, d) + w / 2) return 'road';
    return 'sand';
  }
  return (x, z) => {
    if (x > 4000) return dubai(x - D.cx, z - D.cz);
    const r = index.nearest(x, z, ROAD.halfW + 0.6); if (r) return r.road?.rural ? 'gravel' : 'road';
    if (pads.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 0.6)) return 'road';
    if (x > BEACH.x0 && x < BEACH.x1 && z > BEACH.wall) return 'sand';
    if (hit(sealed, x, z)) return 'road'; if (G && x > G.x0 && x < G.x1 && z > G.z0 && z < G.z1) return 'grass'; return hit(blocks, x, z) ? 'road' : 'grass';
  };
}
