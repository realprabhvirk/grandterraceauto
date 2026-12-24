// Loads what headless Blender made (tools/blender/*.py -> public/assets/) before the world is built.
import * as THREE from 'three';
import { LAYERS } from './surfaces.js';
import { SURF } from './surfaceMaterial.js';

const BASE = `${import.meta.env?.BASE_URL ?? '/'}assets/`;

/** Vertical strip (layer 0 at the bottom, as Blender wrote it) -> mipmapped texture array. */
async function strip(name, renderer) {
  const res = await fetch(BASE + name);
  if (!res.ok) throw new Error(`[gta] missing asset ${name} (${res.status})`);
  const bmp = await createImageBitmap(await res.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const S = bmp.width, n = LAYERS.length;
  if (bmp.height !== S * n) throw new Error(`[gta] ${name}: expected ${n} layers, got ${bmp.height / S}`);
  const cv = document.createElement('canvas');
  cv.width = S; cv.height = S;
  const ctx = cv.getContext('2d', { willReadFrequently: true });
  const data = new Uint8Array(S * S * 4 * n);
  // v must grow upward, so every layer is flipped on the way in.
  ctx.setTransform(1, 0, 0, -1, 0, S);
  for (let i = 0; i < n; i++) {
    ctx.drawImage(bmp, 0, (n - 1 - i) * S, S, S, 0, 0, S, S);
    data.set(ctx.getImageData(0, 0, S, S).data, i * S * S * 4);
  }
  bmp.close();
  const t = new THREE.DataArrayTexture(data, S, S, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  t.needsUpdate = true;
  t.onUpdate = () => { t.image.data = null; t.onUpdate = null; }; // the GPU has it: give 28 MB back
  return t;
}

export async function loadSurfaces(renderer) {
  const [a, d] = await Promise.all([strip('surf_albedo.webp', renderer), strip('surf_detail.webp', renderer)]);
  SURF.uAlbedo.value = a;
  SURF.uDetail.value = d;
}
