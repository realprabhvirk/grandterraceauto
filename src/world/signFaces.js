// Printed faces of the regulatory signs: one canvas atlas, cut out by alpha, standing just in front of
// the Blender plates (sign.give / sign.round / sign.rect, plate centre at y 2.35).
import * as THREE from 'three';
import { PALETTE } from '../art/palette.js';

const S = 256, KINDS = ['give', 'round', 'rect'];
const SIZE = { give: [0.86, 0.86, -0.04], round: [0.665, 0.665, 0], rect: [0.605, 0.765, 0] }; // width, height, dy
let mat = null;

function atlas() {
  const P = PALETTE.sign, c = document.createElement('canvas');
  c.width = S * 3; c.height = S;
  const g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle';
  const tri = (k, fill) => { g.fillStyle = fill; g.strokeStyle = fill; g.lineJoin = 'round'; g.lineWidth = 22 * k; g.beginPath(); const h = 100 * k; g.moveTo(128 - h, 116 - 78 * k); g.lineTo(128 + h, 116 - 78 * k); g.lineTo(128, 116 + 90 * k); g.closePath(); g.stroke(); g.fill(); };
  tri(1.02, P.white); tri(0.95, P.red); tri(0.62, P.white);
  g.fillStyle = P.ink; g.font = 'bold 29px Arial'; g.fillText('GIVE', 128, 86); g.fillText('WAY', 128, 116);
  const disc = (r, fill) => { g.fillStyle = fill; g.beginPath(); g.arc(S * 1.5, S / 2, r, 0, 7); g.fill(); };
  disc(126, P.white); disc(120, P.red); disc(90, P.white);
  g.fillStyle = P.ink; g.font = 'bold 112px Arial'; g.fillText('50', S * 1.5, S / 2 + 6);
  g.fillStyle = P.white; g.fillRect(S * 2 + 2, 2, S - 4, S - 4);
  g.strokeStyle = P.ink; g.lineWidth = 6; g.strokeRect(S * 2 + 12, 12, S - 24, S - 24);
  g.fillStyle = P.ink; g.font = 'bold 40px Arial'; ['NO', 'THROUGH', 'ROAD'].forEach((t, i) => g.fillText(t, S * 2.5, 58 + i * 46, S - 40));
  g.fillStyle = P.red; g.fillRect(S * 2.5 - 34, 186, 68, 15); g.fillStyle = P.ink; g.fillRect(S * 2.5 - 8, 201, 16, 34);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}

/** InstancedMesh of one sign face standing at every item ({ x, y, z, rot }). */
export function signFaces(kind, items) {
  if (!mat) { const map = atlas(); mat = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: 0.42, metalness: 0, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.1 }); }
  const [w, h, dy] = SIZE[kind], k = KINDS.indexOf(kind), geo = new THREE.PlaneGeometry(w, h).translate(0, 2.35 + dy, 0.004), uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, (uv.getX(i) + k) / 3);
  const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, items.length)), m = new THREE.Matrix4();
  mesh.count = items.length;
  items.forEach((it, i) => mesh.setMatrixAt(i, m.makeRotationY(it.rot || 0).setPosition(it.x, it.y, it.z)));
  mesh.name = `sign-faces-${kind}`; mesh.receiveShadow = true;
  mesh.computeBoundingSphere();
  return mesh;
}
