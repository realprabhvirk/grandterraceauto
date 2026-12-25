// Profile pictures for the phone: the person as they look in the game, photographed once from the shoulders up.
import * as THREE from 'three';
import { createCharacter } from '../player/character.js';
import { setLod } from '../art/assets.js';
import { SURF } from '../art/surfaceMaterial.js';

let R = null; const S = 256, LUT = new Uint8Array(256).map((_, i) => { const l = i / 255, v = l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055; return Math.round(v * 255); });
export function setPortraitRenderer(renderer) { R = renderer; }
/** Data URL of somebody in this outfit in front of a plain colour, or null. */
export function portrait(outfit, { back = '#d8a33a', turn = 0.42, tilt = 0 } = {}) {
  if (!R) return null; const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(16.5, 1, 0.05, 10), rt = new THREE.WebGLRenderTarget(S, S, { samples: 4 }), ch = createCharacter(outfit, { name: 'portrait', shadow: false, idlePhase: 0 });
  scene.add(new THREE.HemisphereLight('#fff2e2', '#6f6458', 1.25)); for (const [c, i, x, y, z] of [['#fff0dc', 2.9, 1.4, 2.6, 2.2], ['#bcd4ff', 1.1, -2.4, 1.8, -0.6]]) { const l = new THREE.DirectionalLight(c, i); l.position.set(x, y, z); scene.add(l); }
  ch.root.rotation.y = turn; scene.add(ch.root); for (let k = 0; k < 3; k++) ch.animate({ dt: 0.4, speed: 0, grounded: true, crouch: false, action: null, steer: 0 }); ch.bones.head.rotation.y = -turn * 0.55; ch.bones.head.rotation.x = tilt; ch.root.updateMatrixWorld(true); setLod(ch.mesh.geometry, 0); ch.mesh.frustumCulled = false;
  cam.position.set(0, 1.70, 1.95); cam.lookAt(0, 1.665, 0); cam.updateMatrixWorld();
  const col = R.getClearColor(new THREE.Color()), a = R.getClearAlpha(), fog = SURF.uSunFog?.value?.clone?.(), px = new Uint8Array(S * S * 4), auto = R.shadowMap.autoUpdate; R.shadowMap.autoUpdate = false; R.setRenderTarget(rt); R.setClearColor(0, 0); R.clear(); R.render(scene, cam); R.readRenderTargetPixels(rt, 0, 0, S, S, px); R.setRenderTarget(null); R.setClearColor(col, a); R.shadowMap.autoUpdate = auto; if (fog) SURF.uSunFog.value.copy(fog); rt.dispose(); ch.mesh.skeleton.dispose();
  const cv = document.createElement('canvas'), top = document.createElement('canvas'); cv.width = cv.height = top.width = top.height = S; const x = cv.getContext('2d'), t = top.getContext('2d'), im = t.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let i = 0; i < S; i++) { const o = ((S - 1 - y) * S + i) * 4, d = (y * S + i) * 4, k = px[o + 3] / 255 || 1; for (let j = 0; j < 3; j++) im.data[d + j] = LUT[Math.min(255, Math.round(px[o + j] / k))]; im.data[d + 3] = px[o + 3]; } t.putImageData(im, 0, 0);
  const g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, back); g.addColorStop(1, '#22242a'); x.fillStyle = g; x.fillRect(0, 0, S, S); x.drawImage(top, 0, 0); return cv.toDataURL('image/jpeg', 0.9);
}
