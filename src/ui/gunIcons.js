// Side-on pictures of the real gun models, drawn once while loading: used by the shop, the weapon wheel and the ammo display.
import * as THREE from 'three';
import { createGun } from '../weapons/gunModels.js';
import { ORDER } from '../weapons/weaponStats.js';
export const GUN_ICON = {};
export function makeGunIcons(renderer) {
  const W = 384, H = 160, rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 }), px = new Uint8Array(W * H * 4), scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 10), old = renderer.getClearColor(new THREE.Color()), oa = renderer.getClearAlpha();
  const mat = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying vec3 n; void main(){ n = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec3 n; void main(){ float k = clamp(0.62 + 0.38 * n.y + 0.12 * n.z, 0.34, 1.0); gl_FragColor = vec4(vec3(0.953, 0.925, 0.863) * k, 1.0); }' });
  for (const id of ORDER) {
    const g = createGun(id, { shadow: false }); g.group.traverse((m) => { if (m.isMesh) m.material = mat; }); scene.add(g.group); const b = new THREE.Box3().setFromObject(g.group), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), h = Math.max(s.y * 0.54, s.z * 0.52 * H / W), w = h * W / H;
    Object.assign(cam, { left: -w, right: w, top: h, bottom: -h }); cam.position.set(c.x - 3, c.y, c.z); cam.lookAt(c); cam.updateProjectionMatrix(); renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(); renderer.render(scene, cam); renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); scene.remove(g.group);
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d'), im = x.createImageData(W, H); for (let y = 0; y < H; y++) im.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); x.putImageData(im, 0, 0); GUN_ICON[id] = cv.toDataURL();
  }
  renderer.setRenderTarget(null); renderer.setClearColor(old, oa); rt.dispose(); mat.dispose();
}
