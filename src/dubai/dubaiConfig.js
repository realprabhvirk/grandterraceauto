// Dubai: where everything stands. Local metres: u = east, v = south; the sea is south. World = CENTRE + (u, v).
export const DUBAI = {
  cx: 6000, cz: 0, reach: 1000, ground: -6, quay: 120, beach: { u0: 130, u1: 430, v0: 84, slope: 150 }, half: 430, north: -540,
  runway: { v: -440, u0: -420, u1: 420, w: 32 }, terminal: [30, -352], jets: [[-22, -398], [22, -398], [66, -398]], arrive: [31, -392, Math.PI * 0.9],
  roads: [ // [u0, v0, u1, v1, width]
    [-400, 50, 400, 50, 15], [-338, -225, 338, -225, 15], [-330, -225, -330, 50, 13], [330, -225, 330, 50, 13], [-150, -225, -150, 50, 13], [150, -225, 150, 50, 13], [30, -330, 30, -225, 12],
  ],
  needle: [0, -118], fountain: [0, -22, 74, 46], hotel: [236, -8], mall: [-236, 24], fin: [150, 440],
  towers: [['twist', -92, -168, 1, 0.3], ['sail', 92, -168, 1, 0], ['step', -240, -140, 1, 0], ['grid', 236, -140, 1, 0], ['sail', -236, -292, 1.15, 0.2], ['grid', -120, -286, 1.25, 0], ['twist', 118, -290, 1.1, 1], ['step', 226, -296, 1.3, 0], ['twist', 388, -120, 0.9, 0.6], ['grid', -390, -110, 0.9, 0], ['step', 392, -262, 1, 0], ['sail', -396, -262, 0.95, 1.2], ['step', -390, -14, 0.46, 0], ['twist', -390, -176, 0.6, 0.4], ['grid', 386, 8, 0.5, 0], ['sail', 386, -52, 0.62, 0.5], ['step', -30, -290, 0.85, 0], ['sail', -316, -304, 0.8, 0.9], ['step', 304, -304, 0.9, 0], ['grid', 80, -286, 0.62, 0]],
  /** Gardens: [u0, u1, v0, v1]. */
  gardens: [[-318, -290, -200, 34], [-182, -162, -200, 34], [-280, -200, -206, -182], [-136, -100, -56, 34], [-88, -54, -28, 34], [54, 88, -28, 34], [100, 136, -56, 34], [164, 198, -200, 14], [274, 318, -200, 22], [206, 264, -206, -180], [-60, 14, -262, -244], [46, 130, -262, -244]],
  planters: { v: 93, from: -388, to: -40, step: 29 },
  sign: [0, 86], dining: { u0: 62, v0: 80, nu: 4, nv: 2, du: 8, dv: 12 }, pontoons: [[-320, 2], [-220, 2], [-120, 2], [44, 1]],
  yachts: [[-314.6, 147], [-214.6, 147], [-114.6, 147]], jetskis: [[38, 124], [38, 128], [38, 132], [50, 124], [50, 128], [50, 132]], speedboats: [[-322.8, 131], [-222.8, 131], [-122.8, 131]],
  /** [u, v, yaw, kind, paint] */
  supercars: [[208, 36, 0, 'super', '#d8271c'], [214, 36, 0, 'hyper', '#101216'], [220, 36, 0, 'super', '#f0b51e'], [252, 36, 0, 'hyper', '#e9e6de'], [258, 36, 0, 'super', '#2456c8'], [264, 36, 0, 'hyper', '#7a2fb0'], [-262, 37, 0, 'super', '#1f9a5a'], [-256, 37, 0, 'hyper', '#d8a742'], [-214, 37, 0, 'super', '#e8e8ea'], [-208, 37, 0, 'hyper', '#c8322a'], [12, -338, 1.57, 'super', '#101216']],
  /** The designer shop in the mall (left side): what it sells, at mall prices. */
  boutique: [['White silk shirt', 640, { shirt: '#f4f0e6', top: 'shirt' }], ['Black silk shirt', 640, { shirt: '#17181b', top: 'shirt' }], ['Emerald polo', 420, { shirt: '#1f6b4f', top: 'polo' }], ['Wine polo', 420, { shirt: '#6e1f2f', top: 'polo' }], ['Gold patka', 900, { patka: '#d9a62e', patkaTie: null }], ['White patka', 350, { patka: '#f4f0e6', patkaTie: null }], ['Royal blue patka', 350, { patka: '#1f3fa0', patkaTie: null }]],
  roof: 78, deck: 299, cabin: { v: -760, y: 320 }, loop: [[-326.5, -221.5], [326.5, -221.5], [326.5, 46.5], [-326.5, 46.5]], traffic: 7, crowd: 18,
  larp: { goal: 80, reward: 3000 },
};
