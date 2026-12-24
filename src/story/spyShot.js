// Big Yahu's photos: at some random moment one of his birds gets a clear look at Harmz. Finds a place a bird could be with nothing in
// between (walls, roofs, tree tops), frames him off-centre like a candid shot, and draws the world once for that camera.
import * as THREE from 'three';
import { groups, GROUP } from '../physics/physicsWorld.js';
import { updateScatter } from '../world/scatter.js';

export const SPY = { wait: [110, 260], first: 25, w: 480, h: 270, tries: 60, near: 5.5, far: 13 };
const BLOCK = groups(GROUP.PLAYER, GROUP.STATIC | GROUP.CAR), HEADS = [1.62, 1.1, 0.35];
export function createSpyShot({ scene, camera, physics, world, controls, pipeline, lighting }) {
  const pov = new THREE.PerspectiveCamera(30, 16 / 9, 0.15, 1400), him = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Vector3(), t = new THREE.Vector3(), st = { taken: 0, refused: 0, last: null, night: false };
  const W = physics.world, body = () => (controls.mode === 'drive' ? controls.car?.body.body : null);
  /** Nothing solid and no tree top between the lens and that point. */
  function clear(from, to, skip) {
    d.subVectors(to, from); const l = d.length(); d.divideScalar(l); if (W.castRay(new physics.RAPIER.Ray(from, d), l - 0.25, true, undefined, BLOCK, undefined, skip || undefined)) return false;
    for (const k of world.trunks) { const dx = k.x - from.x, dz = k.z - from.z; if (Math.abs(dx) > 26 || Math.abs(dz) > 26) continue; const a = Math.max(0, Math.min(l, dx * d.x + dz * d.z)), y = from.y + d.y * a - k.y, r = y > (k.h || 3) * 0.55 ? 3.2 : 0.7; if (y > -1 && y < (k.h || 3) * 2.6 && Math.hypot(dx - d.x * a, dz - d.z * a) < r) return false; }
    return true;
  }
  /** Where a bird could sit to get him: { p, fov, aim } or null. */
  function vantage() {
    const car = controls.mode === 'drive' ? controls.car : null, at = controls.at, skip = body(), s = controls.player.state, yaw = car ? car.body.yaw() : s.yaw, big = car ? Math.max(3.4, car.cfg.L * 0.62) : 1.9, room = lighting.indoors; him.set(at.x, car ? car.position.y : controls.player.position.y, at.z);
    for (let k = 0; k < SPY.tries; k++) {
      const a = yaw + (Math.random() - 0.5) * (k < SPY.tries * 0.7 ? 2.4 : 6.28), r = room ? 2.6 + Math.random() * 3 : (SPY.near + Math.random() * (SPY.far - SPY.near)) * (car ? 1.5 : 1), h = room ? 2 + Math.random() * 0.5 : 2.6 + Math.random() * r * 0.55; q.set(him.x + Math.sin(a) * r, him.y + h, him.z + Math.cos(a) * r);
      if (q.y < world.terrain.getHeight(q.x, q.z) + 1.2) continue; let ok = true; for (const y of car ? [car.cfg.roof + 0.2, car.cfg.belt] : HEADS) if (!clear(q, t.set(him.x, him.y + y, him.z), skip)) { ok = false; break; } if (!ok) continue;
      return { p: q, aim: t.set(him.x, him.y + (car ? car.cfg.belt * 0.8 : 1.0), him.z), big, dist: q.distanceTo(t) };
    }
    return null;
  }
  function aimAt(v) {
    pov.position.copy(v.p); pov.fov = THREE.MathUtils.clamp(2 * THREE.MathUtils.radToDeg(Math.atan((v.big / 0.62) / 2 / v.dist)), 9, 55); d.subVectors(v.aim, v.p).cross(THREE.Object3D.DEFAULT_UP).normalize(); const off = v.dist * Math.tan(THREE.MathUtils.degToRad(pov.fov) / 2);
    pov.lookAt(q.copy(v.aim).addScaledVector(d, (Math.random() - 0.5) * off * 0.55).setY(v.aim.y + (Math.random() - 0.4) * off * 0.16)); pov.rotateZ((Math.random() - 0.5) * 0.09); pov.updateProjectionMatrix(); pov.updateMatrixWorld();
  }
  const tiny = new THREE.WebGLRenderTarget(160, 90), ink = new THREE.MeshBasicMaterial({ color: '#ff00ff', fog: false, toneMapped: false }), px4 = new Uint8Array(160 * 90 * 4);
  /** How much of him the lens really sees (0..1): he is drawn in one loud colour, once behind everything that is in the way and once alone. */
  function visible(renderer, m) {
    const mat = m.material, auto = renderer.shadowMap.autoUpdate, target = renderer.getRenderTarget(), count = () => { renderer.readRenderTargetPixels(tiny, 0, 0, 160, 90, px4); let n = 0; for (let k = 0; k < px4.length; k += 4) if (px4[k] > 200 && px4[k + 1] < 60 && px4[k + 2] > 200) n++; return n; }; m.material = ink; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(tiny);
    renderer.clear(); renderer.render(scene, pov); const some = count(); const keep = scene.children.map((o) => o.visible); let top = m; while (top.parent && top.parent !== scene) top = top.parent; scene.children.forEach((o) => { if (o !== top) o.visible = false; }); renderer.clear(); renderer.render(scene, pov); const all = count(); scene.children.forEach((o, i) => { o.visible = keep[i]; });
    m.material = mat; renderer.shadowMap.autoUpdate = auto; renderer.setRenderTarget(target); return all < 12 ? 0 : some / all;
  }
  return {
    st, vantage,
    /** Can he be photographed right now? Not in a film, a cockpit or a boat cabin. */
    ready: () => !world.cutscene?.active && ['walk', 'drive'].includes(controls.mode) && !(controls.mode === 'drive' && controls.car?.cfg.inside) && !controls.player.state.chute,
    /** Draws the picture into ctx (w x h). Returns true when he is in it. */
    take(renderer, x, w, h) {
      const car = controls.mode === 'drive' ? controls.car : null, ch = controls.player.character, seen = [ch.root.visible, ch.mesh.visible], first = controls.player.state.firstPerson || (car && !car.cfg.open && controls.cameraMode === 'cabin'), paint = car?.paintMesh, shell = paint?.visible; ch.root.visible = ch.mesh.visible = true; ch.setHeadVisible(true); if (paint) paint.visible = true;
      let v = null; for (let k = 0; k < 5; k++) { const c = vantage(); if (!c) continue; aimAt(c); updateScatter(scene, pov); if (visible(renderer, paint || ch.mesh) >= (car ? 0.5 : 0.72)) { v = c; break; } st.refused++; }
      if (v) {
        pipeline.render(scene, pov, 0); const c = renderer.domElement, ar = w / h, sw = Math.min(c.width, c.height * ar), sh = sw / ar, sx = (c.width - sw) / 2, sy = (c.height - sh) / 2, mark = (y) => t.set(him.x, him.y + y, him.z).project(pov).clone(), top = mark(car ? car.cfg.roof + 0.2 : 1.9), low = mark(0), px = (n, full, part) => (n * full / 2) / part;
        st.box = { x: w / 2 + px((top.x + low.x) / 2, c.width, sw) * w, y: h / 2 - px((top.y + low.y) / 2, c.height, sh) * h, h: Math.abs(px(top.y - low.y, c.height, sh) * h) };
        // Exposure from the middle of the picture; after dark the lens goes to its green night mode.
        x.filter = 'none'; x.drawImage(c, sx + sw * 0.3, sy + sh * 0.2, sw * 0.4, sh * 0.6, 0, 0, 24, 24); const a = x.getImageData(0, 0, 24, 24).data; const lum = []; for (let k = 0; k < a.length; k += 4) lum.push(a[k] * 0.3 + a[k + 1] * 0.59 + a[k + 2] * 0.11); lum.sort((m, n) => m - n); const night = lighting.dusk > 0.6, use = lum.slice(0, night ? 260 : lum.length), light = use.reduce((m, n) => m + n, 0) / use.length / 255; st.night = night;
        x.filter = `brightness(${THREE.MathUtils.clamp((night ? 0.26 : 0.36) / Math.max(0.02, light), 1, night ? 5 : 2.1).toFixed(2)})${night ? ' saturate(.25) contrast(1.15)' : ''}`; x.drawImage(c, sx, sy, sw, sh, 0, 0, w, h); x.filter = 'none'; if (night) { x.globalCompositeOperation = 'multiply'; x.fillStyle = '#8dff9a'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-over'; }
        st.taken++; st.last = { from: pov.position.toArray(), box: st.box, dist: v.dist };
      }
      if (first) ch.setHeadVisible(false); if (paint) paint.visible = shell; ch.root.visible = seen[0]; ch.mesh.visible = seen[1]; updateScatter(scene, camera); return !!v;
    },
  };
}
