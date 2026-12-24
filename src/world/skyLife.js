// Sky life (cheap): drives the drift of the clouds drawn by the sky shader (world/sky.js) and two small
// flocks of birds by day (boids, one InstancedMesh).
import * as THREE from 'three';
import { paint, merge } from '../utils/geom.js';
import { SurfaceMaterial } from '../art/surfaceMaterial.js';
import { makeRng } from '../utils/rng.js';

const CLOUD_SPEED = 2.6; // m/s, eastward

export function createSkyLife(scene, sky) {
  const rng = makeRng(2468);
  // ---- Birds (two flocks) ---------------------------------------------------------------------
  const bird = merge([
    paint(new THREE.BoxGeometry(0.1, 0.08, 0.32), '#2f2a26', 0.03),
    paint(new THREE.BoxGeometry(0.42, 0.02, 0.14).translate(0.22, 0.02, 0).rotateZ(0.3), '#3a332e', 0.03),
    paint(new THREE.BoxGeometry(0.42, 0.02, 0.14).translate(-0.22, 0.02, 0).rotateZ(-0.3), '#3a332e', 0.03),
  ]);
  const flocks = [{ c: new THREE.Vector3(0, 30, 0), home: [0, 0] }, { c: new THREE.Vector3(470, 28, -100), home: [470, -100] }];
  const per = 8;
  const birds = new THREE.InstancedMesh(bird, new SurfaceMaterial(), flocks.length * per);
  birds.name = 'birds';
  birds.frustumCulled = false;
  scene.add(birds);
  const B = [];
  flocks.forEach((f, fi) => { for (let k = 0; k < per; k++) B.push({ f, p: new THREE.Vector3(f.home[0] + rng.range(-20, 20), 28 + rng.range(-4, 4), f.home[1] + rng.range(-20, 20)), v: new THREE.Vector3(rng.range(-4, 4), 0, rng.range(-4, 4)), ph: fi * 10 + k }); });
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), acc = new THREE.Vector3(), tmp = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);
  let t = 0;
  const st = { cloudX0: 0, birdsVisible: true };
  return {
    birds, state: st,
    update(dt, { dusk = 0 } = {}) {
      t += dt;
      st.cloudX0 += dt * CLOUD_SPEED;
      sky.uTime.value = st.cloudX0;
      // Birds by day only.
      birds.visible = st.birdsVisible = dusk < 0.6;
      if (!birds.visible) return;
      for (const f of flocks) f.c.set(f.home[0] + Math.sin(t * 0.05 + f.home[0]) * 120, 28 + Math.sin(t * 0.2) * 4, f.home[1] + Math.cos(t * 0.04) * 110);
      B.forEach((b, i) => {
        acc.subVectors(b.f.c, b.p).multiplyScalar(0.12);
        for (const o of B) { if (o === b || o.f !== b.f) continue; tmp.subVectors(b.p, o.p); const d2 = tmp.lengthSq(); if (d2 < 6) acc.addScaledVector(tmp, 1.5 / (d2 + 0.1)); }
        b.v.addScaledVector(acc, dt);
        const sp = b.v.length(); if (sp > 11) b.v.multiplyScalar(11 / sp); if (sp < 6) b.v.multiplyScalar(6 / Math.max(0.01, sp));
        b.v.y *= 0.96;
        b.p.addScaledVector(b.v, dt);
        q.setFromUnitVectors(Z, tmp.copy(b.v).setY(0).normalize());
        m.compose(b.p, q, s.set(1, 1 + Math.sin(t * 11 + b.ph) * 0.9, 1));
        birds.setMatrixAt(i, m);
      });
      birds.instanceMatrix.needsUpdate = true;
    },
  };
}
