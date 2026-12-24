// Planting helpers: which Blender plant stands where, in which green. Everything goes through scatter.js.
import { PALETTE } from '../art/palette.js';
import { place } from './scatter.js';

const T = PALETTE.tree;
// The tint is the leaf colour; `paint` leaves sit a little darker than `paintb` ones.
const LEAF = { paint: '#dfe6d6', paintb: '#ffffff' };
const COLOURS = {
  'tree.gum': { ...LEAF, trunk: T.trunkPale }, 'tree.palm': { ...LEAF, trunk: T.palmTrunk },
  'tree.fruit': { ...LEAF, trunk: T.trunk, fruit: PALETTE.town.fuelRed },
};
const DEFAULT = { ...LEAF, trunk: T.trunk };
export const treeColours = (id) => COLOURS[id] || DEFAULT;

/** A tree of one species: 'gum' | 'shade' | 'pine' | 'palm' | 'fruit'. */
export function plantTree(kind, x, y, z, { scale = 1, rot = 0, tint = T.leaves[0], group = null } = {}) {
  const id = `tree.${kind}`;
  return place(id, x, y, z, { scale, rot, tint, colours: treeColours(id), group });
}
/** Garden plants: 'shrub' | 'shrub.bloom' | 'cordyline' | 'lomandra'. Shrubs are about 1 m across at scale .5. */
export function plantSmall(id, x, y, z, { scale = 1, rot = 0, tint = T.leaves[0], bloom = T.bloom[0] } = {}) {
  return place(id, x, y, z, { scale, rot, tint, colours: id === 'shrub.bloom' ? { ...LEAF, bloom } : LEAF });
}
