// How the land between and around buildings is finished (grounds.js, meadow.js). Metres.
import { T, NORTH, INDUSTRY } from '../town/townPlan.js';
import { AP } from '../airport/airportPlan.js';
import { ARMY } from '../military/militaryConfig.js';

export const GROUNDS = {
  cell: 2.5,
  /** Blocks (grid, i, j) that already have a design of their own: gardens, plaza, school oval. */
  designed: ['town:1:1', 'town:4:1', 'north:1:0'],
  houses: ['north:0:0', 'north:2:0', 'north:0:1', 'north:1:1'],
  apron: 1.6, bed: 0.95,
  car: { w: 2.7, l: 5.2, aisle: 6.2, chance: 0.42 },
  meadow: { cell: 3.7, radius: 118, near: 13, mid: 38, step: 5, clearRoad: 10.5, flowers: 0.52 },
  /** Flower drifts: colours of the season, chosen by slow noise so each hillside has its own. */
  bloom: ['#e2543e', '#f2c531', '#f4f1e8', '#8a62c8', '#e88ab8', '#f08a2a', '#5a7fd8'],
  woods: { trees: 520, shrubs: 700, seed: 90210 },
};
/** Places where wild plants never grow (built, mown, farmed or paved). */
export const KEPT = [
  { x0: 300, x1: 324, z0: -215, z1: -200 }, { x0: 976, x1: 1000, z0: -410, z1: -395 }, // the two Spray N Pray garages (vehicles/respray.js)
  { x0: T.X[0] - 9, x1: T.X[T.X.length - 1] + 9, z0: T.Z[0] - 9, z1: 62 }, { x0: 600, x1: 1060, z0: 50, z1: 300 },
  { x0: NORTH.X[0] - 9, x1: NORTH.X[3] + 9, z0: NORTH.Z[0] - 9, z1: NORTH.Z[2] + 9 }, { x0: INDUSTRY.X[0] - 9, x1: INDUSTRY.X[3] + 9, z0: INDUSTRY.Z[0] - 9, z1: INDUSTRY.Z[2] + 9 },
  { x0: AP.rwy.x0 - 45, x1: AP.rwy.x1 + 45, z0: AP.rwy.z - 34, z1: AP.rwy.z + 34 }, { x0: AP.twy.x0 - 14, x1: AP.twy.x1 + 14, z0: AP.twy.z - 20, z1: AP.roadZ + 8 }, { x0: 235, x1: 310, z0: -615, z1: -585 },
  { x0: ARMY.site.x0 - 4, x1: ARMY.site.x1 + 4, z0: ARMY.site.z0 - 4, z1: ARMY.site.z1 + 4 }, { x0: -430, x1: -245, z0: -600, z1: -518 }, { x0: 398, x1: 502, z0: 70, z1: 154 }, { x0: 300, x1: 401, z0: 50, z1: 158 },
  { x0: 6, x1: 102, z0: 184, z1: 288 }, { x0: -282, x1: -110, z0: 184, z1: 290 }, // Bahrs Scrub and Windaroo (districts/southside.js)
];
