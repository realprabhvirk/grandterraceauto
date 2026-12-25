// Rockets from the launcher: they fly, leave a trail and go off on whatever they meet. The blast itself is world.blast (fx/explosions.js).
import * as THREE from 'three';
import { modelGeometry } from '../art/assets.js';
import { MAT } from '../art/materials.js';

const Z = new THREE.Vector3(0, 0, 1);

export function createRockets({ scene, hitscan, world, onHit }) {
  const pool = Array.from({ length: 4 }, () => ({ life: 0, p: new THREE.Vector3(), d: new THREE.Vector3(), cfg: null, gone: 0, smoke: 0, mesh: null })), st = { fired: 0, blasts: 0, last: null };
  function launch(cfg, from, dir) {
    const r = pool.find((q) => q.life <= 0); if (!r) return null; if (!r.mesh) { r.mesh = new THREE.Mesh(modelGeometry('missile'), MAT.solid); r.mesh.scale.setScalar(0.32); r.mesh.castShadow = true; r.mesh.name = 'rocket'; scene.add(r.mesh); }
    r.cfg = cfg; r.life = cfg.life; r.gone = 0; r.p.copy(from); r.d.copy(dir).normalize(); r.mesh.quaternion.setFromUnitVectors(Z, r.d); r.mesh.visible = true; st.fired++; return r;
  }
  function burst(r, at, wall = null) { r.life = 0; r.mesh.visible = false; st.blasts++; st.last = { x: at.x, y: at.y, z: at.z }; world.blast(at, r.cfg.r, r.cfg.power, 'player'); if (wall) world.scar?.(at, wall); onHit?.(at); }
  return {
    st, pool, launch,
    update(dt) {
      for (const r of pool) {
        if (r.life <= 0) continue; r.life -= dt; const step = r.cfg.v * Math.min(1, 0.45 + r.gone / 30) * dt, h = hitscan.cast(r.p, r.d, step + 0.3);
        if (h.kind !== 'none' && r.gone > 0.4) { burst(r, h.point, h.kind === 'wall' ? h.normal : null); continue; }
        r.p.addScaledVector(r.d, step); r.gone += step; r.mesh.position.copy(r.p); const puffs = world.puffs; if (puffs) { puffs.flame(r.p, 0.35); puffs.trail(r.p, 0.45, 1.3); }
        if (r.life <= 0) burst(r, r.p);
      }
    },
  };
}
