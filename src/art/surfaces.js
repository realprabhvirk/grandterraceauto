// What every colour in the game is MADE of. Colours still come from palette.js; this file says which
// layer of the Blender-made texture set (tools/blender/textures.py) a colour wears, how big one tile is
// in metres, and how metallic it is. paint() looks the colour up here, so world code keeps passing plain
// hex colours. When one hex needs a different surface at one call site, write '#a8a196@brick'.
import { PALETTE } from './palette.js';

/** Same order as the strips in public/assets/surf_*.webp (scripts/assetstest.mjs checks it). */
export const LAYERS = ['plain', 'asphalt', 'concrete', 'grass', 'soil', 'sand', 'gravel', 'render', 'brick', 'weatherboard', 'rooftile', 'corrugated', 'timber', 'paintedmetal', 'steel', 'fabric', 'skin', 'foliage', 'bark', 'carpet', 'floortile', 'pavers', 'glass', 'carpaint', 'rubber', 'panel', 'leaflitter'];
export const LAYER = Object.fromEntries(LAYERS.map((n, i) => [n, i]));

// [tile width m, tile height m, metalness, normal strength, large-scale tone variation]
export const SPEC = {
  plain: [0.8, 0.8, 0, 0.6, 0.05],
  asphalt: [1.05, 1.05, 0, 0.6, 0.2],
  concrete: [2.4, 2.4, 0, 0.9, 0.16],
  grass: [1.5, 1.5, 0, 1.0, 0.3],
  soil: [1.6, 1.6, 0, 1.0, 0.25],
  sand: [1.8, 1.8, 0, 1.0, 0.16],
  gravel: [0.7, 0.7, 0, 1.0, 0.18],
  render: [1.6, 1.6, 0, 0.8, 0.07],
  brick: [0.96, 1.032, 0, 1.0, 0.14],
  weatherboard: [1.6, 1.6, 0, 1.0, 0.05],
  rooftile: [1.2, 1.36, 0, 1.0, 0.16],
  corrugated: [0.608, 0.608, 0.35, 1.0, 0.1],
  timber: [1.2, 1.2, 0, 1.0, 0.12],
  paintedmetal: [0.9, 0.9, 0.12, 0.8, 0.05],
  steel: [0.6, 0.6, 0.72, 0.8, 0.08],
  fabric: [0.12, 0.12, 0, 0.8, 0.05],
  skin: [0.35, 0.35, 0, 0.25, 0.02],
  foliage: [0.8, 0.8, 0, 1.0, 0.2],
  bark: [0.7, 0.7, 0, 1.0, 0.15],
  carpet: [0.35, 0.35, 0, 0.9, 0.05],
  floortile: [1.2, 1.2, 0, 0.9, 0.05],
  pavers: [1.6, 1.6, 0, 1.0, 0.16],
  glass: [3.0, 3.0, 0.55, 0.5, 0],
  carpaint: [0.5, 0.5, 0.18, 0.5, 0],
  rubber: [0.3, 0.3, 0, 0.8, 0.05],
  panel: [2.4, 2.4, 0, 0.9, 0.12],
  leaflitter: [1.0, 1.0, 0, 1.0, 0.2],
};

const map = new Map();
const put = (surface, ...colours) => { for (const c of colours.flat(3)) map.set(c.toLowerCase(), LAYER[surface]); };
const P = PALETTE, T = P.town, H = P.hero, I = P.interior;

// --- Ground ---------------------------------------------------------------------------------------
put('grass', P.ground.grass, P.ground.grassDry, P.ground.grassDark, P.ground.lawn, P.ground.verge, T.grassPark, H.lawn, H.lawnStripe, '#4f9a3a', '#5aa844', '#6f9a4a');
put('soil', P.ground.bank); // P.ground.soil shares its hex with a timber below: ask for on(P.ground.soil, 'soil')
put('leaflitter', P.ground.mulch, H.mulch);
put('sand', '#e6d3a3', '#bfa877');
put('gravel', T.gravel, H.driveway, '#7d7a72');
put('asphalt', P.road.asphalt, P.road.asphaltPatch, T.carpark, '#5c5d60', '#3a393e', '#46454b', '#4a484e', '#5a5a5e');
put('concrete', P.road.curb, P.road.footpath, P.road.driveway, T.pavingEdge, T.concrete, P.industry.concrete, H.edging, H.pit, H.base, P.house.base,
  '#c9c4b8', '#b8b2a6', '#bdb3a2', '#cfc3ab', '#7c7a7f', '#8a8890', '#9b9890', '#cfc8bb', '#b9ae99', '#8d8478', '#9a958b', I.garageFloor, '#a8a196');
put('pavers', T.paving, H.pavers, '#cfc6b4', '#d4cbbb');
put('paintedmetal', T.line, T.yellow);

// --- Walls and roofs ------------------------------------------------------------------------------
put('render', P.walls, T.shopWalls, H.render, H.renderBox, H.letterbox, H.letterboxCap, H.soffit, T.hospital, T.canopy, I.garageWall,
  '#d8d2c6', '#e6e2da', '#efe9dd', '#f1efe9', '#cfb48e', '#e6dccb', '#d8c49a', '#efe6d2', '#e8e4dc', '#d2bd92', '#e6dcc4', '#f2ead8', '#e8e2d4');
put('panel', T.office, P.industry.wall, '#b9c0c6', '#cfc6b6', '#9fa9b0', '#c4cbc4', '#d9d4c8');
put('weatherboard', H.cladding);
put('brick', T.brick, T.brickDark);
put('rooftile', P.roofs, H.roof, H.caps, '#7a3f31');
put('concrete', T.roofFlat);
put('corrugated', '#8f979e', '#b9b2a3', '#9aa49a', '#6c7177', '#c8553e', '#e2b33a', '#3a8a4a', '#d27a3c', '#5c6772', '#b8322a', '#7b8288', P.house.garage, P.house.garageDark, H.garage, H.garageLine, H.telecom);
put('rooftile', '#5c6772');

// --- Timber, metal, plastic -----------------------------------------------------------------------
put('timber', T.wood, H.fence, H.fencePost, P.house.door, I.timber, I.timberDark, I.stair, '#9a7650', '#86643f', '#8a6a48', '#a37b57', '#7a5b42', '#5a4636', '#a87a4a', '#a8743f', '#9a7752', '#5a4a3c');
put('paintedmetal', P.house.frame, P.house.frameLight, P.trims, H.trim, H.fascia, H.door, H.shutter, T.awnings, T.police, T.policeLight, T.hBlue, T.fuelRed, T.play, I.rail, I.appliance, I.tv, I.cabinet,
  '#2b2b2e', '#26282c', '#3a3a3c', '#3a3d42', '#e8e4d8', '#2f6fc0', '#c8322a', '#e2553e', '#3fb0c0', '#f2d23a', '#f4f1e8', '#e2c25a', '#2f6b5a', '#c4473a', '#262628', '#1a1a1e', '#f07a1a', '#3d5e45', '#b8443a', '#e0b03c', '#cfd3d6');
put('steel', P.industry.steel, P.industry.copper, P.road.signPole, H.antenna, H.clothesline, I.steel, '#8d9196', '#5c5f66', '#9aa0a6', '#8d8f8a', '#7a7c78', '#7d8186', '#8d969c', '#9a9a9e', '#a4a8aa', '#b8bcc0', '#5a5f64', '#e6e2d8');
put('glass', P.house.glass, '#5a7183', '#3f5a6e', '#4a6478', '#36505f', '#58707e', '#33434e', '#9fc4d6', '#cfe6ee', I.mirror, T.water, '#5fa3c4', '#6fb4d4', '#bfe6f6');
put('floortile', I.tile, I.wetTile, I.bath, '#cdbfa8', '#bdb6aa');
put('carpet', I.carpet, I.rug, I.rug2);
put('fabric', I.sofa, I.cushion, I.linen, I.duvet, '#8a2a2a', '#3d4f63');
put('plain', I.wall, I.wallWarm, I.ceiling, I.benchtop, I.wardrobe, H.pot, I.pot);

// --- Living things --------------------------------------------------------------------------------
put('foliage', P.tree.leaves, H.gumLeaf, H.cordyline, H.grass, H.flowers, I.plant, '#7a2532', '#5f8a45', '#6f9a52', '#5f8a4a', '#4f8a3e', '#5f9a48', '#6a8f3e');
put('bark', P.tree.trunk, P.tree.trunkPale, H.gumTrunk, '#6b5040');
put('rubber', P.cars.tyre, '#1d1d1d');

/** Colour string -> { hex, layer }. '#rrggbb@surface' overrides the table. Never throws. */
export function surfaceOf(color) {
  if (typeof color !== 'string') return { hex: color, layer: 0 };
  const at = color.indexOf('@');
  if (at > 0) return { hex: color.slice(0, at), layer: LAYER[color.slice(at + 1)] ?? 0 };
  return { hex: color, layer: map.get(color.toLowerCase()) ?? 0 };
}
/** Same colour, chosen surface: on(P.house.garage, 'timber'). */
export const on = (color, surface) => `${surfaceOf(color).hex}@${surface}`;
