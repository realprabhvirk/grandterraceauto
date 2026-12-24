// Small things that fill the map (src/world/extras.js, models tools/blender/extras.py).
export const EXTRAS = {
  seed: 5150,
  // Post and rail fences along the country roads: runs of panels with gaps between them.
  fence: { step: 3, off: 3.4, run: [8, 26], gap: [2, 9], maxStep: 0.55, box: [1.5, 0.09], h: 1.25, r: 1.5, toughness: 4, carDamage: 4 },
  // How many of each are tried on open land. slope: metres of fall over 3 m.
  hay: { count: 46, group: [2, 5], slope: 0.35, near: [[-600, 60], [-820, 90], [-120, 120], [60, 235], [430, 215], [-60, -480], [-900, 240], [180, 130], [-300, 230], [-1080, 235]], spread: 34 },
  rocks: { count: 210, slope: 9 },
  logs: { count: 46, slope: 0.7 },
  stands: [[-94, -248.2, Math.PI], [-690, 186, 0], [250, 186, 0]], // honesty stalls by the road, facing it
  barbecues: [[690, 60, 0], [905, 60, 0], [38, -150, 0.4], [-160, 210, 0]],
  surf: [[722, 79, 0], [900, 79, 0]],
  towels: { count: 16, x: [650, 985], z: [82, 98] },
  castles: { count: 7, x: [650, 985], z: [92, 101] },
  skips: [[716, -402, 0.1], [806, -316, 1.5], [896, -402, 0], [962, -316, 1.6]],
  racks: [[455, -78, 0], [540, -31, Math.PI / 2], [600, -285, 0], [712, 60.5, 0]],
  // Lamps on foot paths and squares: [x, z, turn]; the arm and its pool of light point along the turn.
  lamps: [[466, -62, 1.57], [474, -44, -1.57], [466, -30, 1.57], [474, 4, -1.57], [466, 22, 1.57], [440, -9, 0], [500, -17, Math.PI], [420, -17, Math.PI], [520, -9, 0],
    ...[640, 672, 704, 736, 768, 832, 864, 896, 928, 960, 990].map((x) => [x, 63.6, Math.PI])],
  plazaLamps: [[-17.8, -17.8, 0.785], [17.8, -17.8, -0.785], [-17.8, 17.8, 2.356], [17.8, 17.8, -2.356], [-4.2, -44, 1.57], [4.2, -30, -1.57], [4.2, 44, -1.57], [-4.2, 30, 1.57], [-36, 0, 1.57], [36, 0, -1.57], [-34, -46, 0.785], [34, -46, -0.785], [-36, 40, 1.57], [36, 40, -1.57]],
  // City Plaza, from the middle of the square (x, z, turn).
  plaza: {
    sculpture: [0, 34], cafes: [[-20, 22], [-26, 28], [-15, 29], [-21, 35], [19, -26], [24, -32], [14, -33], [19, -39]],
    planters: [[-31, -20, 1], [-31, 20, 1], [31, -20, 1], [31, 20, 1], [-31, 32, 1], [14, 44, 0], [-14, 44, 0]],
    flags: [[-9, 41], [-3, 43], [3, 43], [9, 41]], carts: [[-20, 8, 0.6], [22, 6, -0.7]], racks: [[30, -46, 0], [-30, 46, 0]],
  },
};
