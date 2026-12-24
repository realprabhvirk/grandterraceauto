// Dubai: where everything stands. Local metres: u = east, v = south; the sea is south. World = CENTRE + (u, v).
export const DUBAI = {
  cx: 6000, cz: 0, reach: 1000, ground: -6, quay: 120, beach: { u0: 130, u1: 430, v0: 84, slope: 150 }, half: 430, north: -540,
  runway: { v: -440, u0: -420, u1: 420, w: 32 }, terminal: [30, -352], jets: [[-22, -398], [22, -398], [66, -398]], arrive: [31, -392, Math.PI * 0.9],
  roads: [ // [u0, v0, u1, v1, width]
    [-400, 50, 400, 50, 15], [-338, -225, 338, -225, 15], [-330, -225, -330, 50, 13], [330, -225, 330, 50, 13], [-150, -225, -150, 50, 13], [150, -225, 150, 50, 13], [30, -330, 30, -225, 12],
    [-410, -345, -110, -345, 8], [-280, -345, -280, -225, 9], [185, -345, 410, -345, 8], [269, -345, 269, -225, 9], [-270, 50, -270, 318, 8],
  ],
  /** Street names in the order of `roads`. */
  streets: ['Skyline Boulevard', 'Needle Road', 'Palm Avenue', 'Falcon Avenue', 'Souk Street', 'Mirage Street', 'Jet Way', 'Villa Lane West', 'Dune Street', 'Villa Lane East', 'Pearl Street', 'Eye Causeway'],
  /** The big wheel on its own island, reached by a causeway: centre, causeway half width, its radius and turning speed (rad/s). */
  eye: { u: -270, v: 330, hub: 70, r: 62, cabins: 18, speed: 0.035 }, islands: [[150, 446], [-270, 336]], causeway: { u: -270, half: 10, v1: 300 },
  /** Shops under the towers: half size per unit of tower scale. */
  podium: { grow: 6.5 }, tones: ['#d9c3a0', '#e9dfcb', '#c9b08a', '#cfd3d2', '#d8b48c'],
  /** [model, u, v, yaw, tone] */
  blocks: [
    ['midrise', -118, -92, -Math.PI / 2, 0], ['midrise', 118, -92, Math.PI / 2, 1], ['midrise', -80, -86, 0, 1], ['midrise', 80, -86, 0, 4], ['arcade', -28, -202, Math.PI, 1], ['arcade', 28, -202, Math.PI, 1],
    ['office', 222, -72, 0, 3], ['office', 254, -72, 0, 3], ['arcade', -175, -252, 0, 0], ['arcade', 169, -252, 0, 4], ['midrise', -355, -262, 0, 2], ['midrise', 349, -262, 0, 0], ['midrise', -371, -62, Math.PI / 2, 4], ['midrise', 367, -190, -Math.PI / 2, 2],
  ],
  /** The old quarter behind the mall: rows of wind tower houses [v, yaw], along u0..u1; stalls stand in the lanes. */
  souk: { u0: -274, u1: -204, step: 14, rows: [[-104, 0], [-84, Math.PI], [-73, 0], [-53, Math.PI]], lanes: [-94, -63], ground: [-286, -190, -110, -46] },
  villas: { v: -372, pool: -359.4, west: [-392, -117, 25], east: [197, 397, 25] },
  metro: { v: -240, from: -420, to: 420, stops: [-90, 200], pillar: 30, cars: 3, speed: 24, wait: 6 },
  club: [143, 101], benches: { v: 87, from: -380, to: 118, step: 26 }, kiosks: [[-352, 108], [-196, 108], [-66, 108], [60, 108]],
  /** Valets bring the limousine: [name, u, v (desk), car u, car v, car yaw]. */
  valets: [['Airport', 54.5, -374, 50, -379, 0.45], ['The Mirage', 214, 13, 209, 26, Math.PI / 2], ['Souk Al Flex', -250, 30, -246, 40, Math.PI / 2], ['Marina', -40, 66, -46, 61, Math.PI / 2]],
  parked: [['royale', -128, 39.5, 1.57, '#17191d'], ['saloon', -100, 39.5, 1.57, '#e9e6de'], ['suv', 60, 39.5, 1.57, '#17191d'], ['saloon', 110, 39.5, -1.57, '#1f3a5a'], ['suv', -60, -214, 1.57, '#e9e6de'], ['supercar', 96, -214, 1.57, '#e2711d'], ['royale', 300, 39.5, 1.57, '#e9e6de'], ['hypercar', -300, -214, 1.57, '#f0b51e']],
  needle: [0, -118], fountain: [0, -22, 74, 46], hotel: [236, -8], mall: [-236, 24], fin: [150, 440],
  towers: [['twist', -92, -168, 1, 0.3], ['sail', 92, -168, 1, 0], ['step', -240, -140, 1, 0], ['grid', 236, -140, 1, 0], ['sail', -236, -292, 1.15, 0.2], ['grid', -120, -286, 1.25, 0], ['twist', 118, -290, 1.1, 1], ['step', 226, -296, 1.3, 0], ['twist', 388, -120, 0.9, 0.6], ['grid', -390, -110, 0.9, 0], ['step', 392, -262, 1, 0], ['sail', -396, -262, 0.95, 1.2], ['step', -390, -14, 0.46, 0], ['twist', -390, -176, 0.6, 0.4], ['grid', 386, 8, 0.5, 0], ['sail', 386, -52, 0.62, 0.5], ['step', -30, -290, 0.85, 0], ['sail', -316, -304, 0.8, 0.9], ['step', 304, -304, 0.9, 0], ['grid', 80, -286, 0.62, 0]],
  /** Gardens: [u0, u1, v0, v1]. */
  gardens: [[-318, -290, -200, 34], [-182, -162, -200, 34], [-280, -200, -206, -182], [-136, -100, -56, 34], [-88, -54, -28, 34], [54, 88, -28, 34], [100, 136, -56, 34], [164, 198, -200, 14], [274, 318, -200, 22], [206, 264, -206, -180], [-60, 14, -262, -244], [46, 130, -262, -244]],
  planters: { v: 93, from: -388, to: -40, step: 29 },
  sign: [0, 86], dining: { u0: 62, v0: 80, nu: 4, nv: 2, du: 8, dv: 12 }, pontoons: [[-320, 2], [-220, 2], [-120, 2], [44, 1]],
  yachts: [[-314.6, 147], [-214.6, 147], [-114.6, 147]], jetskis: [[38, 124], [38, 128], [38, 132], [50, 124], [50, 128], [50, 132]], speedboats: [[-322.8, 131], [-222.8, 131], [-122.8, 131]],
  /** [u, v, yaw, kind, paint] */
  /** No lamp or palm here, so the cars on show can drive straight out: [u, v, radius]. */
  clear: [[214, 41, 10], [258, 41, 10], [-259, 41, 8], [-211, 41, 8]],
  supercars: [[208, 36, 0, 'super', '#d8271c'], [214, 36, 0, 'hyper', '#101216'], [220, 36, 0, 'super', '#f0b51e'], [252, 36, 0, 'hyper', '#e9e6de'], [258, 36, 0, 'super', '#2456c8'], [264, 36, 0, 'hyper', '#7a2fb0'], [-262, 37, 0, 'super', '#1f9a5a'], [-256, 37, 0, 'hyper', '#d8a742'], [-214, 37, 0, 'super', '#e8e8ea'], [-208, 37, 0, 'hyper', '#c8322a'], [12, -338, 1.57, 'super', '#101216']],
  /** The designer shop in the mall (left side): what it sells, at mall prices. */
  boutique: [['White silk shirt', 640, { shirt: '#f4f0e6', top: 'shirt' }], ['Black silk shirt', 640, { shirt: '#17181b', top: 'shirt' }], ['Emerald polo', 420, { shirt: '#1f6b4f', top: 'polo' }], ['Wine polo', 420, { shirt: '#6e1f2f', top: 'polo' }], ['Gold patka', 900, { patka: '#d9a62e', patkaTie: null }], ['White patka', 350, { patka: '#f4f0e6', patkaTie: null }], ['Royal blue patka', 350, { patka: '#1f3fa0', patkaTie: null }]],
  roof: 78, deck: 299, cabin: { v: -760, y: 320 }, loop: [[-326.5, -221.5], [326.5, -221.5], [326.5, 46.5], [-326.5, 46.5]], traffic: 9, crowd: 34,
  /** The second ring runs the other way round the middle. */
  loop2: [[-153.5, 53.5], [153.5, 53.5], [153.5, -228.5], [-153.5, -228.5]], traffic2: 6,
  larp: { goal: 80, reward: 3000 },
};
