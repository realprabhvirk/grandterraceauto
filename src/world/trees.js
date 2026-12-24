// Yard and bushland trees: gums, broad shade trees (some are flowering jacarandas) and Norfolk pines,
// all instances of the Blender plants (tools/blender/plants.py) drawn by scatter.js.
import { PALETTE } from '../art/palette.js';
import { makeRng } from '../utils/rng.js';
import { plantTree } from './plants.js';

/**
 * Trees at the given spots.
 * @returns { trunks: [{x, y, z, r, h}] } trunks feed the physics colliders.
 */
export function buildTrees(spots, terrain) {
  const rng = makeRng(2020), trunks = [], T = PALETTE.tree;
  const buckets = [[], []];
  for (const s of spots) buckets[rng.chance(s.bush ? 0.8 : 0.68) ? 0 : 1].push({ ...s, scale: s.bush ? rng.range(1.15, 1.9) : rng.range(0.85, 1.3), rot: rng.range(0, Math.PI * 2), leaf: rng.int(0, 99), trunkPale: rng.chance(s.bush ? 0.6 : 0.35) });
  buckets.forEach((list, k) => {
    for (const t of list) {
      const y = terrain.getHeight(t.x, t.z) - 0.05;
      const gum = k === 0 && (t.bush ? t.leaf % 4 !== 0 : t.trunkPale);
      const kind = k ? 'pine' : gum ? 'gum' : 'shade';
      const tint = k ? T.pine[t.leaf % T.pine.length] : !gum && !t.bush && t.leaf % 5 === 0 ? T.jacaranda : T.leaves[t.leaf % T.leaves.length];
      // Gums are tall to begin with; in a yard they stay clear of the roof.
      const scale = t.scale * (gum ? (t.bush ? 0.8 : 0.72) : 1);
      plantTree(kind, t.x, y, t.z, { scale, rot: t.rot, tint });
      trunks.push({ x: t.x, y, z: t.z, r: 0.25 * t.scale, h: 2.5 * t.scale });
    }
  });
  return { trunks };
}
