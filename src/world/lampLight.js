// The street lamp you are standing under really lights you. All lamps draw a glowing pool on the ground; one real light (the same one
// that lights shop interiors, so it costs nothing extra) sits in the nearest lamp head at night and fades over when you walk on.
import * as THREE from 'three';
import { MAT } from '../art/materials.js';
import { modelGeometry } from '../art/assets.js';
import { setsNamed } from './scatter.js';

const CELL = 24, REACH = 17, FADE = 5; // m: how far a lamp counts; share of full brightness gained or lost per second
export const LAMP = { color: '#ffcf96', power: 34, range: 24 };

export function createLampLight(scene, light) {
  const grid = new Map(), st = { lamp: null, k: 0, count: 0 }, _m = new THREE.Matrix4(), _v = new THREE.Vector3();
  const put = (lamp) => { const n = `${Math.floor(lamp.x / CELL)},${Math.floor(lamp.z / CELL)}`; if (!grid.has(n)) grid.set(n, []); grid.get(n).push(lamp); st.count++; };
  const centre = (geo) => { geo.computeBoundingBox(); return geo.boundingBox.getCenter(new THREE.Vector3()); };
  function collect() {
    grid.clear(); st.count = 0; scene.updateMatrixWorld();
    scene.traverse((o) => {
      if (!o.isInstancedMesh || o.material !== MAT.streetHead) return; const c = centre(o.geometry);
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, _m); _v.copy(c).applyMatrix4(_m).applyMatrix4(o.matrixWorld); put({ x: _v.x, y: _v.y, z: _v.z, mesh: o, i }); }
    });
    for (const set of ['dubai.lamp.lamps', 'dxb.garland'].flatMap(setsNamed)) { const c = centre(modelGeometry(set.id)); for (const m of set.matrices) { _v.copy(c).applyMatrix4(m); put({ x: _v.x, y: _v.y, z: _v.z }); } }
  }
  /** A lamp somebody drove over is dark (its lens is scaled away). */
  const lit = (l) => !l.mesh || l.mesh.instanceMatrix.array[l.i * 16 + 5] > 0.01;
  function nearest(p) {
    let best = null, bd = REACH; const ci = Math.floor(p.x / CELL), cj = Math.floor(p.z / CELL);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const l of grid.get(`${ci + i},${cj + j}`) || []) { const d = Math.hypot(l.x - p.x, l.z - p.z) - (l === st.lamp ? 1.5 : 0); if (d < bd && Math.abs(l.y - p.y) < 14 && lit(l)) { bd = d; best = l; } }
    return best;
  }
  return {
    st, collect, /** Someone else's light on you (the police searchlight): { x, y, z, power }. */ beam: null,
    /** night: 0..1. The caller has made sure nobody else needs the light. */
    update(dt, p, night) {
      if (this.beam) { const b = this.beam; light.position.set(b.x, b.y, b.z); light.color.set('#e6eeff'); light.distance = 34; light.intensity = b.power; st.k = 0; return; }
      const on = Math.max(0, (night - 0.35) / 0.65), want = on > 0.01 ? nearest(p) : null;
      if (want !== st.lamp) { st.k = Math.max(0, st.k - dt * FADE); if (st.k === 0) st.lamp = want; } else if (want) st.k = Math.min(1, st.k + dt * FADE);
      const l = st.lamp; if (!l) { light.intensity = 0; return; }
      light.position.set(l.x, l.y - 0.35, l.z); light.color.set(LAMP.color); light.distance = LAMP.range; light.intensity = LAMP.power * on * st.k;
    },
  };
}
