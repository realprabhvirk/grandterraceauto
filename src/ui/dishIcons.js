// Pictures for the menus: each dish model photographed once (lit, with its own soft shadow) the first time its shop opens.
import * as THREE from 'three';
import { modelGeometry, hasModel } from '../art/assets.js';
import { MAT } from '../art/materials.js';
import { SURF } from '../art/surfaceMaterial.js';
const cache = new Map(); let R = null, scene = null, cam = null, rt = null, shade = null; const W = 256, LUT = new Uint8Array(256).map((_, i) => { const l = Math.min(1, i / 255), v = l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055; return Math.round(v * 255); });
export const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export function setDishRenderer(renderer, world) { R = renderer; scene = new THREE.Scene(); scene.userData.world = world; }
/** Data URL of a model photographed from above the front edge of the table, or null. */
export function dishIcon(id, { yaw = 0.35, pitch = 0.72 } = {}) {
  if (cache.has(id)) return cache.get(id); if (!R || !hasModel(id)) return null;
  if (!cam) {
    cam = new THREE.PerspectiveCamera(24, 1, 0.05, 10); rt = new THREE.WebGLRenderTarget(W, W, { samples: 4 }); scene.add(new THREE.HemisphereLight('#fff4e4', '#8a7a68', 1.35)); for (const [c, i, x, y, z] of [['#fff1dc', 2.6, 1, 2.2, 1.2], ['#cfe0ff', 0.7, -2, 1, 0.4]]) { const l = new THREE.DirectionalLight(c, i); l.position.set(x, y, z); scene.add(l); }
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 4, 32, 32, 32); q.addColorStop(0, 'rgba(0,0,0,.5)'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); shade = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })); scene.add(shade);
  }
  const m = new THREE.Mesh(modelGeometry(id), MAT.solid), b = m.geometry.boundingBox, c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), r = s.length() / 2; scene.add(m); shade.position.set(c.x, 0.0005, c.z); shade.scale.set(s.x * 1.5, 1, s.z * 1.5);
  cam.position.set(c.x + Math.sin(yaw) * Math.cos(pitch), c.y + Math.sin(pitch), c.z + Math.cos(yaw) * Math.cos(pitch)).sub(c).multiplyScalar(r / Math.sin(0.21) * 0.84).add(c); cam.lookAt(c); cam.updateProjectionMatrix();
  const col = R.getClearColor(new THREE.Color()), a = R.getClearAlpha(), fog = SURF.uSunFog?.value?.clone(), px = new Uint8Array(W * W * 4), auto = R.shadowMap.autoUpdate, tone = R.toneMapping; R.shadowMap.autoUpdate = false; R.setRenderTarget(rt); R.setClearColor(0, 0); R.clear(); R.render(scene, cam); R.readRenderTargetPixels(rt, 0, 0, W, W, px); R.setRenderTarget(null); R.setClearColor(col, a); R.shadowMap.autoUpdate = auto; R.toneMapping = tone; if (fog) SURF.uSunFog.value.copy(fog); scene.remove(m);
  const cv = document.createElement('canvas'); cv.width = cv.height = W; const x = cv.getContext('2d'), im = x.createImageData(W, W); for (let y = 0; y < W; y++) for (let i = 0; i < W; i++) { const o = ((W - 1 - y) * W + i) * 4, d = (y * W + i) * 4, k = px[o + 3] / 255 || 1; for (let j = 0; j < 3; j++) im.data[d + j] = LUT[Math.min(255, Math.round(px[o + j] / k))]; im.data[d + 3] = px[o + 3]; } x.putImageData(im, 0, 0);
  const url = cv.toDataURL(); cache.set(id, url); return url;
}
