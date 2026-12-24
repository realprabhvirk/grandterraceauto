// Two savings for a big scene, neither changes a pixel. (1) Hidden parts of the world (far districts, small models out of range, pooled
// people) are not re-positioned every frame. (2) Instanced models and people get their own shadow material: one shared by all kinds makes
// Three.js look its program up again at every change of kind.
import * as THREE from 'three';

const base = THREE.Object3D.prototype.updateMatrixWorld, WORLD = /^(town|soldier|farm|stoneleaf|westbank|terrain|gravel|hero|spy|story|city|downtown|beach|northgate|industrial)/;
/** Skips a hidden branch. The frame it is shown again Three.js places all of it, because every node re-composes its own matrix first. */
function shownOnly(force) { if (this.visible) base.call(this, force); }

const depth = { inst: new THREE.MeshDepthMaterial(), tinted: new THREE.MeshDepthMaterial(), skin: new THREE.MeshDepthMaterial() };
const cutout = (m) => m.alphaTest > 0 || m.alphaToCoverage || m.alphaMap || m.displacementMap || m.clippingPlanes?.length;

/** Give an instanced model or a person the shadow material of its kind (cut-out leaves keep their own). */
export function ownShadow(o) {
  if (!(o.isInstancedMesh || o.isSkinnedMesh) || o.customDepthMaterial || Array.isArray(o.material) || cutout(o.material)) return false;
  o.customDepthMaterial = o.isSkinnedMesh ? depth.skin : o.instanceColor ? depth.tinted : depth.inst; return true;
}

export function trimScene(scene) {
  const n = { skipped: 0, depth: 0 }; scene.updateMatrixWorld(true);
  for (const top of scene.children) if (WORLD.test(top.name)) top.traverse((o) => { if (o.updateMatrixWorld === base) { o.updateMatrixWorld = shownOnly; n.skipped++; } });
  scene.traverse((o) => { if (ownShadow(o)) n.depth++; });
  return n;
}
