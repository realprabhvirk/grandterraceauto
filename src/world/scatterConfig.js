// How far away each kind of scattered model keeps its detail (metres at a 60 degree view).
// near: full model, mid: light model, beyond that the lightest one, far: not drawn.
export const SCATTER = {
  shadowKeep: 34, // things behind the camera are still drawn this close, so their shadows do not pop
  default: { near: 14, mid: 45, far: 190 },
  tree: { near: 24, mid: 75, far: 620 },
  shrub: { near: 9, mid: 28, far: 130 },
  cordyline: { near: 9, mid: 26, far: 110 },
  crop: { near: 9, mid: 26, far: 120 },
  lomandra: { near: 8, mid: 24, far: 110 },
};
