// How far away each kind of scattered model keeps its detail (metres at a 60 degree view).
// shade: how many of the three detail levels cast shadows (2 unless given).
// near: full model, mid: light model, beyond that the lightest one, far: not drawn.
export const SCATTER = {
  shadowKeep: 34, // things behind the camera are still drawn this close, so their shadows do not pop
  default: { near: 14, mid: 45, far: 190 },
  tree: { near: 24, mid: 75, far: 620, shade: 3 },
  house: { near: 45, mid: 120, far: 1100, shade: 3 },
  shop: { near: 28, mid: 80, far: 420 },
  win: { near: 16, mid: 48, far: 330 },
  lobby: { near: 26, mid: 70, far: 330, shade: 3 },
  roof: { near: 40, mid: 110, far: 420, shade: 3 },
  dock: { near: 26, mid: 70, far: 330 },
  container: { near: 30, mid: 80, far: 420, shade: 3 },
  fence: { near: 12, mid: 40, far: 220, shade: 1 },
  dubai: { near: 130, mid: 480, far: 1900, shade: 3, tall: true }, // towers: the skyline is the point
  'dubai.lounger': { near: 12, mid: 40, far: 170, shade: 1 }, 'dubai.parasol': { near: 20, mid: 60, far: 320 }, 'dubai.dining': { near: 12, mid: 40, far: 150 }, 'dubai.gold': { near: 14, mid: 40, far: 120 }, 'dubai.lamp': { near: 22, mid: 70, far: 420 }, 'dubai.quay': { near: 24, mid: 80, far: 420, shade: 1 }, 'dubai.pontoon': { near: 24, mid: 70, far: 420, shade: 1 }, 'dubai.roof': { near: 60, mid: 160, far: 420 }, 'dubai.mall': { near: 90, mid: 260, far: 900 }, 'dubai.sign': { near: 40, mid: 140, far: 600 },
  dxb: { near: 45, mid: 150, far: 1300, shade: 3, tall: true }, 'dxb.stall0': { near: 14, mid: 45, far: 150 }, 'dxb.stall1': { near: 14, mid: 45, far: 150 }, 'dxb.stall2': { near: 14, mid: 45, far: 150 }, 'dxb.bench': { near: 12, mid: 40, far: 170, shade: 1 }, 'dxb.kiosk': { near: 20, mid: 60, far: 320 }, 'dxb.valet': { near: 14, mid: 45, far: 200 }, 'dxb.pylon': { near: 16, mid: 50, far: 260, shade: 1 }, 'dxb.windhouse': { near: 26, mid: 80, far: 700, shade: 3 }, 'dxb.pool': { near: 24, mid: 70, far: 500, shade: 1 }, 'dxb.club': { near: 26, mid: 80, far: 600 },
  ex: { near: 20, mid: 60, far: 260 }, 'ex.race': { near: 16, mid: 55, far: 240 }, 'ex.forsale': { near: 14, mid: 45, far: 190 }, 'ex.sold': { near: 14, mid: 45, far: 190 }, 'ex.spray': { near: 40, mid: 130, far: 700, shade: 3 }, 'ex.rail': { near: 16, mid: 55, far: 230, shade: 1 }, 'ex.roll': { near: 18, mid: 60, far: 380 }, 'ex.rock0': { near: 18, mid: 60, far: 300 }, 'ex.rock1': { near: 14, mid: 45, far: 200 }, 'ex.rock2': { near: 24, mid: 80, far: 420 },
  'ex.flag': { near: 30, mid: 90, far: 480 }, 'ex.sculpture': { near: 40, mid: 120, far: 520 }, 'ex.castle': { near: 9, mid: 26, far: 90, shade: 1 }, 'ex.towels': { near: 12, mid: 40, far: 170, shade: 1 },
  'dxb.palmlights': { near: 18, mid: 60, far: 420, shade: 1 }, 'dxb.garland': { near: 16, mid: 50, far: 240, shade: 1 }, 'dxb.garland.wire': { near: 14, mid: 40, far: 120, shade: 1 },
  civic: { near: 90, mid: 260, far: 1900, shade: 3, tall: true },
  'civic.jetty': { near: 22, mid: 70, far: 320 },
  'civic.seats': { near: 9, mid: 26, far: 60 },
  'civic.goal': { near: 24, mid: 70, far: 260 },
  airport: { near: 60, mid: 190, far: 1300, shade: 3 },
  farm: { near: 40, mid: 120, far: 760, shade: 3 },
  works: { near: 40, mid: 130, far: 900, shade: 3 },
  hedge: { near: 9, mid: 30, far: 150, shade: 1 },
  yard: { near: 9, mid: 28, far: 110, shade: 1 },
  shrub: { near: 9, mid: 28, far: 130, shade: 1 },
  cordyline: { near: 9, mid: 26, far: 110, shade: 1 },
  crop: { near: 9, mid: 26, far: 120, shade: 1 },
  army: { near: 30, mid: 100, far: 900, shade: 3 },
  base: { near: 45, mid: 130, far: 950, shade: 3 },
  missile: { near: 40, mid: 140, far: 1600, shade: 3 },
  razor: { near: 9, mid: 30, far: 90, shade: 1 },
  lomandra: { near: 8, mid: 24, far: 110, shade: 1 },
};
