// What a missile leaves on a building: a black burn with a hole in the middle, broken pieces coming down, and a fire that smokes for a while.
import * as THREE from 'three';
import { ARMY as C } from './militaryConfig.js';
import { makeRng } from '../utils/rng.js';

const Z = new THREE.Vector3(0, 0, 1), HIDE = new THREE.Matrix4().makeScale(0, 0, 0), BITS = 14;
function burnTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), rng = makeRng(6201);
  for (let k = 0; k < 90; k++) { const a = rng.range(0, 6.283), l = rng.range(50, 124), w = rng.range(6, 22); g.save(); g.translate(128, 128); g.rotate(a); const s = g.createLinearGradient(0, 0, l, 0); s.addColorStop(0, 'rgba(14,12,11,.5)'); s.addColorStop(1, 'rgba(14,12,11,0)'); g.fillStyle = s; g.beginPath(); g.moveTo(0, -w); g.quadraticCurveTo(l * 0.6, -w * 0.5, l, 0); g.quadraticCurveTo(l * 0.6, w * 0.5, 0, w); g.fill(); g.restore(); }
  g.fillStyle = '#0a0908'; g.beginPath(); for (let k = 0; k <= 22; k++) { const a = (k / 22) * 6.283, r = 40 + rng.range(-9, 13); g[k ? 'lineTo' : 'moveTo'](128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } g.fill(); g.strokeStyle = 'rgba(96,84,74,.9)'; g.lineWidth = 3; g.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function createWounds({ scene, puffs, ear }) {
  const W = C.wounds, rng = makeRng(77), list = [], _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), spin = new THREE.Quaternion(); let marks = null, bits = null, next = 0, bn = 0; const B = [];
  function init() {
    marks = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: burnTexture(), transparent: true, depthWrite: false, roughness: 1, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), W.max); marks.frustumCulled = false; marks.renderOrder = 3; marks.name = 'burn-marks';
    bits = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.7, 0.5), new THREE.MeshStandardMaterial({ color: '#8d867b', roughness: 0.95 }), 6 * BITS); bits.frustumCulled = false; bits.castShadow = true; bits.name = 'rubble'; for (let k = 0; k < W.max; k++) marks.setMatrixAt(k, HIDE); for (let k = 0; k < 6 * BITS; k++) { bits.setMatrixAt(k, HIDE); B.push({ t: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), s: 1, floor: 0 }); } scene.add(marks, bits);
  }
  return {
    list,
    /** room = how wide the wall is there (m). */
    add(p, n, room = W.size[1]) {
      if (!marks) init(); const size = Math.min(room, rng.range(...W.size)), small = Math.min(1, size / W.size[0]), w = (list[next] ??= { p: new THREE.Vector3(), n: new THREE.Vector3(), t: 0, e: 0 }); w.p.copy(p); w.n.set(n.x, n.y, n.z); w.t = W.burn; w.e = 0; w.k = 0.45 + 0.55 * small;
      _q.setFromUnitVectors(Z, w.n); spin.setFromAxisAngle(Z, rng.range(0, 6.28)); marks.setMatrixAt(next, _m.compose(_p.copy(p).addScaledVector(w.n, 0.1 + 0.45 * small), _q.multiply(spin), _s.set(size, size, 1))); marks.instanceMatrix.needsUpdate = true; next = (next + 1) % W.max;
      for (let k = 0; k < BITS; k++) { const b = B[bn]; bn = (bn + 1) % B.length; b.t = 9; b.p.copy(p).addScaledVector(w.n, 0.6); b.v.set(w.n.x * rng.range(3, 14) + rng.range(-6, 6), rng.range(1, 11), w.n.z * rng.range(3, 14) + rng.range(-6, 6)); b.r.set(rng.range(0, 6), rng.range(0, 6), 0); b.s = rng.range(0.25, 1.1) * (0.5 + 0.5 * small); b.floor = null; }
    },
    update(dt) {
      if (!marks) return; const e = ear(); let moving = false;
      for (const w of list) if (w && w.t > 0) { w.t -= dt; if ((w.e -= dt) > 0 || w.p.distanceTo(e) > 1100) continue; w.e = 0.09 + (1 - w.t / W.burn) * 0.18; _p.copy(w.p).addScaledVector(w.n, 0.7); _p.x += rng.range(-1.3, 1.3) * w.k; _p.y += rng.range(-1, 1) * w.k; _p.z += rng.range(-1.3, 1.3) * w.k; puffs.smoke(_p, true, 1.9 * w.k); if (w.t > W.burn * 0.35) puffs.flame(_p, 1.3 * w.k); }
      for (let k = 0; k < B.length; k++) { const b = B[k]; if (b.t <= 0) continue; moving = true; b.t -= dt; if (b.floor === null) b.floor = this.ground(b.p.x, b.p.z); if (b.p.y > b.floor + b.s * 0.3) { b.v.y -= 9.8 * dt; b.p.addScaledVector(b.v, dt); b.r.x += b.v.x * dt * 0.5; b.r.y += b.v.z * dt * 0.5; if (b.p.y <= b.floor + b.s * 0.3) { b.p.y = b.floor + b.s * 0.3; b.v.set(0, 0, 0); } } _q.setFromEuler(b.r); bits.setMatrixAt(k, b.t > 0 ? _m.compose(b.p, _q, _s.setScalar(b.s * Math.min(1, b.t))) : HIDE); }
      if (moving) bits.instanceMatrix.needsUpdate = true;
    },
    ground: () => 0,
  };
}
