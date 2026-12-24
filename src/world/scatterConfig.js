// How far away each kind of scattered model keeps its detail (metres at a 60 degree view).
// near: full model, mid: light model, beyond that the lightest one, far: not drawn.
export const SCATTER = {
  shadowKeep: 34, // things behind the camera are still drawn this close, so their shadows do not pop
  default: { near: 14, mid: 45, far: 190 },
  tree: { near: 24, mid: 75, far: 620 },
  house: { near: 45, mid: 120, far: 1100 },
  shop: { near: 28, mid: 80, far: 420 },
  win: { near: 16, mid: 48, far: 330 },
  lobby: { near: 26, mid: 70, far: 330 },
  roof: { near: 40, mid: 110, far: 420 },
  dock: { near: 26, mid: 70, far: 330 },
  container: { near: 30, mid: 80, far: 420 },
  fence: { near: 12, mid: 40, far: 220 },
  civic: { near: 90, mid: 260, far: 1900 },
  'civic.seats': { near: 9, mid: 26, far: 60 },
  'civic.goal': { near: 24, mid: 70, far: 260 },
  airport: { near: 60, mid: 190, far: 1300 },
  farm: { near: 40, mid: 120, far: 760 },
  works: { near: 40, mid: 130, far: 900 },
  shrub: { near: 9, mid: 28, far: 130 },
  cordyline: { near: 9, mid: 26, far: 110 },
  crop: { near: 9, mid: 26, far: 120 },
  army: { near: 30, mid: 100, far: 900 },
  base: { near: 45, mid: 130, far: 950 },
  missile: { near: 40, mid: 140, far: 1600 },
  razor: { near: 9, mid: 30, far: 90 },
  lomandra: { near: 8, mid: 24, far: 110 },
};
