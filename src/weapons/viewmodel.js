// First-person VIEWMODEL: the player's forearms + held weapon, rendered in a second pass
// with its own camera (FOV 60) after the depth buffer is cleared, so it never clips into
// walls. The world-space body of the local player is hidden in first person (controls.js).
// Camera space: -Z forward, +X right, +Y up. Arms are segments (unit boxes stretched
// between joints): hand -> elbow -> shoulder (off-screen). Hands and arms come from tools/blender/guns.py.
import * as THREE from 'three';
import { MAT } from '../art/materials.js';
import { PALETTE } from '../art/palette.js';
import { modelGeometry } from '../art/assets.js';

const P = PALETTE.player, COL = { skin: P.skin, nail: '#e8bfa2', shirt: P.shirt };
const _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _e = new THREE.Euler();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3(), _z = new THREE.Vector3(0, 0, 1);

/** Arm piece of unit length along Z, stretched between two joints. */
function segMesh(id) {
  const m = new THREE.Mesh(modelGeometry(id, COL), MAT.viewSolid);
  m.frustumCulled = false;
  return m;
}
function placeSeg(m, a, b) {
  _d.subVectors(b, a);
  const len = _d.length() || 1e-3;
  m.position.addVectors(a, b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(_z, _d.divideScalar(len));
  m.scale.set(1, 1, len);
}

/** side: 1 = right hand (closes round a grip), -1 = left hand (cradles the fore-end; a fist when empty). */
function buildArm(side) {
  const g = new THREE.Group();
  const fore = segMesh('arm.fore'), upper = segMesh('arm.upper');
  const hand = new THREE.Group(), grip = new THREE.Mesh(modelGeometry('hand.grip', COL), MAT.viewSolid);
  grip.frustumCulled = false;
  if (side < 0) grip.scale.x = -1;
  hand.add(grip);
  let cradle = null;
  if (side < 0) { cradle = new THREE.Mesh(modelGeometry('hand.fore', COL), MAT.viewSolid); cradle.frustumCulled = false; hand.add(cradle); }
  g.add(fore, upper, hand);
  return { g, fore, upper, hand, grip, cradle, side, wrist: new THREE.Vector3(), elbow: new THREE.Vector3(), shoulder: new THREE.Vector3() };
}
// Where each hand model's wrist ends, in hand space.
const WRIST = { grip: new THREE.Vector3(-0.006, -0.03, -0.145), cradle: new THREE.Vector3(0.05, -0.09, -0.115) };

export function createViewmodel(lighting = null) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.01, 5);
  const hemi = new THREE.HemisphereLight('#fff4e0', '#5a5246', 0.7);
  const sun = new THREE.DirectionalLight('#fff1d6', 2.6);
  sun.position.set(0.4, 1, 0.3);
  scene.add(hemi, sun);
  const root = new THREE.Group();
  scene.add(root);
  const R = buildArm(1), L = buildArm(-1);
  root.add(R.g, L.g);
  const itemHolder = new THREE.Group();
  root.add(itemHolder);
  let item = null;            // { obj, spec }
  const st = { visible: false, t: 0, phase: 0, swayX: 0, swayY: 0, kick: 0, ads: 0, drawn: 1 };
  const hR = new THREE.Vector3(), hL = new THREE.Vector3(), tmp = new THREE.Vector3();

  /** Put a hand at a camera-space point with the item's orientation, then run the arm back from its wrist. */
  function poseArm(A, hand, quat, cradle = false) {
    A.hand.position.copy(hand);
    A.hand.quaternion.copy(quat);
    A.grip.visible = !cradle;
    if (A.cradle) A.cradle.visible = cradle;
    A.wrist.copy(cradle ? WRIST.cradle : WRIST.grip);
    if (A.side < 0 && !cradle) A.wrist.x *= -1;
    A.wrist.applyQuaternion(quat).add(hand);
    A.elbow.set(hand.x + A.side * 0.12, hand.y - 0.2, hand.z + 0.34);
    A.shoulder.set(A.side * 0.26, -0.46, 0.3);
    placeSeg(A.fore, A.wrist, A.elbow);
    placeSeg(A.upper, A.elbow, A.shoulder);
  }

  return {
    scene, camera, root,
    get visible() { return st.visible; },
    get state() { return st; },
    /** Hand points (camera space) for tests. */
    hands: () => ({ r: hR.clone(), l: hL.clone() }),
    /**
     * Held item: obj (Object3D in weapon-local space) + spec { grip, fore, muzzle, sightY, hip, ads }.
     * null = unarmed.
     */
    setItem(obj, spec) {
      if (item) itemHolder.remove(item.obj);
      if (item && !obj) st.drawn = 0; // the empty hands come up after the gun goes away
      item = obj ? { obj, spec } : null;
      if (obj) { itemHolder.add(obj); obj.traverse((o) => { o.frustumCulled = false; if (o.material === MAT.solid) o.material = MAT.viewSolid; }); }
    },
    /** Muzzle position in camera space (tracers start here in first person). */
    muzzle(out) { if (!item) return null; itemHolder.updateMatrixWorld(true); return out.set(...item.spec.muzzle).applyMatrix4(item.obj.matrixWorld); },
    /**
     * s = { active, dt, speed, look:{x,y}, aim (bool), kick (0..1 recoil impulse), reload (0..1 | null), reloadKind, pump (0..1|null), dusk, aspect, holster (0..1, 1 = lowered) }
     */
    update(s) {
      st.visible = !!s.active;
      if (!st.visible) return;
      const dt = s.dt;
      if (camera.aspect !== s.aspect) { camera.aspect = s.aspect; camera.updateProjectionMatrix(); }
      st.t += dt;
      st.phase += dt * (3 + s.speed * 1.6);
      const walk = Math.min(1, s.speed / 4.2);
      // Sway lags behind mouse look; idle breathing; walk bob.
      st.swayX += (-s.look.x * 0.00025 - st.swayX) * Math.min(1, dt * 8);
      st.swayY += (s.look.y * 0.00025 - st.swayY) * Math.min(1, dt * 8);
      st.ads += ((s.aim && item ? 1 : 0) - st.ads) * Math.min(1, dt * 12);
      st.kick = Math.max(st.kick * Math.exp(-dt * 14), s.kick || 0);
      st.drawn += ((s.holster && item ? 0 : 1) - st.drawn) * Math.min(1, dt * 9);
      const breathe = Math.sin(st.t * 1.6) * 0.004 * (1 - walk);
      const bobX = Math.sin(st.phase) * 0.012 * walk * (1 - st.ads * 0.8), bobY = -Math.abs(Math.cos(st.phase)) * 0.014 * walk * (1 - st.ads * 0.8);
      const light = 1 - (s.dusk || 0) * 0.62;
      hemi.intensity = light * 0.7; sun.intensity = light * 2.6;
      if (lighting) { scene.environment = lighting.environment; scene.environmentIntensity = 0.8; } // metal reflects the real sky
      root.position.set(st.swayX + bobX, st.swayY + bobY + breathe - (1 - st.drawn) * 0.35, 0);
      root.rotation.set(0, 0, st.swayX * 2);
      if (!item) {
        // Unarmed: forearms low at the bottom of the view, swinging with the stride.
        const sw = Math.sin(st.phase) * 0.07 * walk;
        hR.set(0.19, -0.235 + Math.max(0, sw) * 0.3, -0.42 - sw);
        hL.set(-0.19, -0.235 + Math.max(0, -sw) * 0.3, -0.42 + sw);
        poseArm(R, hR, _q.setFromEuler(_e.set(0.5, Math.PI - 0.15, 0.35))); poseArm(L, hL, _q.setFromEuler(_e.set(0.5, Math.PI + 0.15, -0.35)));
        return;
      }
      const sp = item.spec;
      // Weapon placement: hip position blends to ADS (sights on the screen centre).
      const hip = sp.hip, ads = sp.ads;
      const k = st.ads;
      itemHolder.position.set(hip[0] + (ads[0] - hip[0]) * k, hip[1] + (ads[1] - hip[1]) * k, hip[2] + (ads[2] - hip[2]) * k + st.kick * 0.06);
      itemHolder.rotation.set(st.kick * 0.22, 0, 0);
      // Reload: tilt the gun and dip it; shotgun shells / pump handled by the item's own parts.
      if (s.reload != null) {
        const r = Math.sin(Math.min(1, s.reload) * Math.PI);
        itemHolder.rotation.x += -r * 0.35; itemHolder.rotation.z += r * 0.5; itemHolder.position.y -= r * 0.08;
      }
      itemHolder.updateMatrixWorld(true);
      hR.set(...sp.grip).applyMatrix4(item.obj.matrixWorld);
      if (sp.fore) hL.set(...sp.fore).applyMatrix4(item.obj.matrixWorld);
      else hL.set(sp.grip[0] - 0.02, sp.grip[1] - 0.03, sp.grip[2] + 0.02).applyMatrix4(item.obj.matrixWorld);
      // Reloading: the left hand leaves the foregrip to swap the magazine.
      if (s.reload != null && s.reloadKind !== 'pump') {
        const r = Math.sin(Math.min(1, s.reload) * Math.PI);
        tmp.set(-0.12, -0.42, -0.25); hL.lerp(tmp, r * 0.8);
      }
      if (s.pump != null) hL.z += Math.sin(s.pump * Math.PI) * 0.07;
      item.obj.getWorldQuaternion(_q); root.getWorldQuaternion(_r).invert(); _q.premultiply(_r);
      poseArm(R, hR, _q); poseArm(L, hL, _q, true);
    },
    render(renderer) {
      if (!st.visible) return;
      const ac = renderer.autoClear;
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(scene, camera);
      renderer.autoClear = ac;
    },
  };
}
