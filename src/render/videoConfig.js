// Picture quality levels and the automatic resolution rules (Settings menu, Esc).
export const VIDEO = {
  levels: {
    high: { label: 'High', post: true, mirror: true, samples: 4, ao: true, bloom: true, shadow: 2048, range: 150 },
    medium: { label: 'Medium', post: true, mirror: true, samples: 2, ao: true, bloom: true, shadow: 1536, range: 110 },
    low: { label: 'Low', post: false, samples: 0, ao: false, bloom: false, shadow: 1024, range: 80 },
  },
  defaultLevel: 'high',
  // Dynamic resolution: drop the 3D picture's scale when the frame rate sags, creep back up when it holds.
  auto: { low: 47, high: 57, dropAfter: 1.2, raiseAfter: 7, step: 0.1, minScale: 0.6, minPixels: 960 * 540, retry: 60 },
  ao: { radius: 0.75, strength: 1.25, maxDistance: 90 },
  bloom: { threshold: 1.05, knee: 0.5, strength: 0.16, nightStrength: 0.3 },
  grade: { saturation: 1.06, contrast: 1.05, vignette: 0.16 },
};
