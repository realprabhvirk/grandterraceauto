// Lakes, the river and how things behave in water. Heights are world metres (sea level = WATER_Y in terrain.js).
export const WATER = {
  /** Low ground inside these boxes is filled to sea level. */
  lakes: [
    { id: 'wattle', label: 'Wattle Lake', x0: -30, x1: 305, z0: -246, z1: -118, x: 150, z: -190 },
    { id: 'gumleaf', label: 'Gumleaf Lake', x0: 85, x1: 305, z0: -512, z1: -258, x: 200, z: -470 },
    { id: 'pond', label: 'Terrace Waters', x0: 130, x1: 300, z0: -118, z1: 178, x: 182, z: 130 },
    { id: 'north', label: 'Stoneleaf Tarn', x0: -268, x1: -205, z0: -800, z1: -640, x: -238, z: -720 },
  ],
  /** Terrace River: [x, z, half width]. It is cut out of the land, straight through road corridors (bridges carry the roads). */
  river: { bed: -11.2, bank: 11, points: [[262, -300, 9], [268, -275, 8.5], [271, -252, 8], [264, -226, 8.5], [262, -195, 10], [266, -160, 9], [277, -128, 8.5], [285, -100, 8], [286, -82, 8], [281, -52, 8.5], [270, -8, 9], [273, 34, 9], [262, 74, 9.5], [235, 106, 10], [200, 124, 11]] },
  /** Jetties: x, z = the shore end, yaw = where they point, n = 8 m sections, from = metres out to the first berth; boats tie up along them. */
  jetties: [
    { x: 200, z: -128, yaw: Math.PI, n: 4, from: 14, boats: ['speedboat', 'tinny', 'jetski'], label: 'Wattle Lake Jetty' },
    { x: 200, z: -431, yaw: Math.PI, n: 2, from: 5, boats: ['tinny', 'speedboat'], label: 'Gumleaf Jetty' },
    { x: 227, z: 130, yaw: -Math.PI / 2, n: 3, from: 9, boats: ['tinny', 'jetski'], label: 'Terrace Waters Jetty' },
    { x: 700, z: 113, yaw: 0, n: 7, from: 31, boats: ['cruiser', 'speedboat', 'jetski', 'jetski'], label: 'Beach Marina', sea: true },
  ],
  deck: 0.95,                                                    // jetty deck above the water
  swim: { depth: 1.25, float: 1.36, speed: 2.4, fast: 3.9 },     // you swim where the water is deeper than this; float = feet below the surface
  car: { sink: 0.9, dead: 2.6, drag: 1.8 },                      // m under water before a car's engine floods, seconds until it dies
};
