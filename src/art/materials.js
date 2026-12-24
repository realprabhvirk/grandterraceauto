// Shared materials. Everything static uses one physically based, vertex-coloured, textured
// material (surfaceMaterial.js); glass and lamps get emissive variants whose glow is driven by
// the time-of-day "dusk" factor.
import * as THREE from 'three';
import { SurfaceMaterial } from './surfaceMaterial.js';
import { waterMaterial } from './waterMaterial.js';
import { PALETTE } from './palette.js';

/** Only for window panes: the room shader is big enough to slow every pixel of a shared material down.
 * Surfaces that may carry panes with rooms behind them (surf.w = 1 home, 2 office, 3 shop). */
const rooms = (extra = {}, params = {}) => new SurfaceMaterial({ defines: { STANDARD: '', ROOMS: '', ...extra }, ...params });

export const MAT = {
  // Generic textured surface.
  solid: new SurfaceMaterial(),

  // Same, but pushed toward the camera in depth so road/footpath ribbons never z-fight
  // with the terrain underneath.
  decal: new SurfaceMaterial({
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  }),

  // Window glass: dark blue-grey by day, warm glow at dusk.
  glass: rooms({}, {
    emissive: new THREE.Color(PALETTE.house.glow),
    emissiveIntensity: 0,
  }),

  // Exterior wall lights.
  lamp: new THREE.MeshStandardMaterial({
    color: PALETTE.house.lamp,
    emissive: new THREE.Color(PALETTE.house.lamp),
    emissiveIntensity: 0.15,
  }),
};

// Three caches object-type shader flags per material. Keep each render path stable
// while sharing identical appearance and the same compiled shader families.
MAT.skinned = new SurfaceMaterial();
MAT.instanced = new SurfaceMaterial();
MAT.instancedColor = new SurfaceMaterial();
MAT.instancedGlass = MAT.glass.clone();
// Instanced models whose instance colour only tints painted panels (surf.w mask).
MAT.instancedPaint = new SurfaceMaterial({ defines: { STANDARD: '', TINT_MASK: '' } });
// The same with a second tint (roof) for surf.w = 150. The panes of a model go through `rooms`.
MAT.instancedHouse = new SurfaceMaterial({ defines: { STANDARD: '', TINT_MASK: '', TWO_TINTS: '' } });
MAT.instancedPaint.userData.rooms = rooms({ TINT_MASK: '' });
MAT.instancedHouse.userData.rooms = rooms({ TINT_MASK: '', TWO_TINTS: '' });
MAT.sea = waterMaterial({ shallow: '#5fc4bd', deep: '#1c6a8e', clear: 0.62 });
MAT.water = waterMaterial({ shallow: '#7fa98a', deep: '#1f5a62', clear: 0.5, calm: 0.55 });
// Broken aircraft are open shells: both sides show, and a burnt one is dark.
MAT.torn = new SurfaceMaterial({ side: THREE.DoubleSide });
MAT.wreck = new SurfaceMaterial({ side: THREE.DoubleSide, color: '#4a4540' });
// The first-person pass has its own fog/light state; sharing its cache with the world thrashes it.
MAT.viewSolid = new SurfaceMaterial();
// Ground: grass blended into soil or sand by per-vertex weights (terrain.js).
MAT.terrain = new SurfaceMaterial({ defines: { STANDARD: '', TERRAIN: '' } });
MAT.coolingWater = new THREE.MeshStandardMaterial({ color:PALETTE.town.water,transparent:true,opacity:.8,depthWrite:false,side:THREE.DoubleSide });
MAT.steam = new THREE.MeshStandardMaterial({ color:PALETTE.house.frameLight,transparent:true,opacity:.2,depthWrite:false });

// Shop fittings: clear panes, and everything that shines whatever the time of day.
MAT.clear = new THREE.MeshStandardMaterial({ color: '#dfeeee', transparent: true, opacity: 0.16, roughness: 0.06, metalness: 0, depthWrite: false, envMapIntensity: 1.6 });
MAT.glow = new THREE.MeshBasicMaterial({ vertexColors: true }); MAT.instancedGlow = MAT.glow.clone();
// Lit windows and edge lights of far towers: nothing by day (setGlow).
MAT.instancedNight = new THREE.MeshBasicMaterial({ vertexColors: true }); MAT.instancedNight.visible = false;

// Street light heads and the soft additive pools they throw on the road.
MAT.streetHead = new THREE.MeshStandardMaterial({ color: '#e9e2cf', emissive: new THREE.Color('#ffd9a0'), emissiveIntensity: 0 });
MAT.pool = new THREE.MeshBasicMaterial({
  color: '#f4d2a6', transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
  depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, fog: true,
});

// 62 has its own window glass (its glow follows the interior lights, not just the clock),
// interior lamp shades, and unlit "view out" panes on the inside of its windows.
MAT.heroGlass = MAT.glass.clone();
MAT.interiorLamp = new THREE.MeshStandardMaterial({ color: '#f3e6c8', emissive: new THREE.Color('#ffd9a0'), emissiveIntensity: 0 });
MAT.innerPane = new THREE.MeshBasicMaterial({ color: '#cfe0ea' });
/** What the windows of 62 look out on: sky, a cloud or two, trees and a hedge, soft as through net curtains. Only made in a browser. */
if (globalThis.document?.createElement) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const g = c.getContext('2d'), sky = g.createLinearGradient(0, 0, 0, 200); sky.addColorStop(0, '#9fc9ec'); sky.addColorStop(1, '#f4f6ee'); g.fillStyle = sky; g.fillRect(0, 0, 512, 256); g.filter = 'blur(5px)';
  const blob = (col, y, r, n, seed) => { g.fillStyle = col; for (let i = 0; i < n; i++) { const a = Math.sin(i * 12.9 + seed) * 43758.5, b = a - Math.floor(a); g.beginPath(); g.ellipse((i + b) / n * 540 - 14, y + b * r * 0.7, r * (0.7 + b * 0.6), r * (0.55 + b * 0.4), 0, 0, 7); g.fill(); } };
  blob('rgba(255,255,255,.75)', 52, 26, 7, 1); blob('#8fb07a', 176, 34, 11, 2); blob('#5f8d4c', 204, 30, 15, 3); blob('#47733c', 236, 26, 22, 4); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; MAT.innerPane.map = t;
}

/** 0 = afternoon, 1 = dusk/night. Drives window, lamp and street-light glow. */
export function setGlow(dusk) {
  const d = Math.min(1, Math.max(0, dusk));
  MAT.glass.emissiveIntensity = d * d * 1.25;
  MAT.instancedGlass.emissiveIntensity = MAT.glass.emissiveIntensity;
  MAT.lamp.emissiveIntensity = 0.15 + d * 1.6;
  const s = Math.max(0, (d - 0.35) / 0.65); // street lights come on a little after sunset
  MAT.streetHead.emissiveIntensity = s * 2.4;
  MAT.instancedNight.visible = d > 0.12; MAT.instancedNight.color.setScalar(Math.min(1, d * 1.15));
  MAT.pool.opacity = s * 0.62;
  MAT.pool.visible = s > 0.01;
}
