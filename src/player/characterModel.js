// Puts a person together from the Blender people pack (tools/blender/people.py): head, hair, hat, top,
// bottoms, belt, arms and feet become one skinned geometry with three detail levels. The heavy buffers are
// shared by everyone wearing the same pieces; only the colours belong to an outfit.
import * as THREE from 'three';
import { rawModel, slotColours, setLod } from '../art/assets.js';

export const PERSON_VIEW = { near: 9, mid: 30, shade: 42 }; // shade: metres within which people cast shadows
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };

/** Which pieces an outfit wears. Outfits may name `build`, `top`, `hat` and `feet`; the rest follows from their colours. */
export function piecesOf(O) {
  const h = hash(`${O.shirt}${O.shorts}${O.skin}${O.hair}`), pants = !!O.legs && O.legs === O.shorts;
  const sex = O.build || (O.hairStyle === 'long' || O.hairStyle === 'bun' ? 'f' : (O.hairStyle === 'cap' && h > 0.68) ? 'f' : 'm');
  const h2 = hash(`${O.shirtTrim}${O.shoes}${O.cap}${O.shirt}`), warm = !O.top && sex !== 'h' && O.crowd; // people of the street wear more than tees
  const top = O.top || (warm && pants && h2 < 0.55 ? (h2 < 0.3 ? 'hoodie' : 'jacket') : warm && !pants && sex === 'f' && h2 < 0.42 ? 'dress' : warm && !pants && h2 > 0.86 ? 'hoodie' : h < 0.55 || !pants && h < 0.7 ? 'tee' : h < 0.8 ? 'polo' : pants ? 'shirt' : 'polo');
  const list = [`head.${O.head || sex}`, `arms.${sex}`, `top.${top}.${sex}`, `bottom.${top === 'dress' ? 'legs' : pants ? 'pants' : 'shorts'}.${sex}`, `feet.${O.feet || 'sneaker'}`];
  if (O.hairStyle !== 'bald') list.push(`hair.${O.hairStyle || 'short'}.${sex}`);
  if (O.hairStyle === 'cap') list.push(`hat.${O.hat || 'cap'}.${sex}`);
  if (top === 'uniform' || top === 'shirt') list.push(`belt.${top === 'uniform' ? 'kit' : 'plain'}.${sex}`);
  if (O.extras) list.push(...O.extras); // glasses, a beard, a watch: whatever the pack has by that name
  return list;
}

const _a = new THREE.Color(), _b = new THREE.Color();
const mix = (a, b, t) => `#${_a.set(a).lerp(_b.set(b), t).getHexString()}`;
function coloursOf(O) {
  return {
    skin: O.skin, legs: O.legs || O.skin, lip: mix(O.skin, '#a2483f', 0.38), lipline: mix(O.skin, '#3a1512', 0.6), brow: mix(O.hair, '#120c08', 0.35), hair: O.hair,
    iris: O.eyes === '#2b2420' ? '#4a3222' : O.eyes, eyewhite: '#e6e3dc', shirt: O.shirt, shirtTrim: O.shirtTrim, shorts: O.shorts, belt: O.belt, socks: O.socks, shoes: O.shoes, soles: O.soles,
    fadeA: mix(O.skin, O.hair, 0.22), fadeM: mix(O.skin, O.hair, 0.52), fadeB: mix(O.skin, O.hair, 0.8), apron: O.apron || '#a8281f',
    patka: O.patka || O.shirt, patkaTie: O.patkaTie || mix(O.patka || O.shirt, '#101114', 0.3),
    laces: mix(O.shoes, '#f4f1e8', O.feet === 'boot' ? 0.1 : 0.6), cap: O.cap || O.shirt, capband: mix(O.cap || O.shirt, '#101114', 0.45), capunder: mix(O.cap || O.shirt, '#101114', 0.6),
  };
}

// Bones: 0 hips 1 torso 2 head 3 lShoulder 4 lElbow 5 rShoulder 6 rElbow 7 lHip 8 lKnee 9 rHip 10 rKnee.
/** Joint blending for a vertex of `chain` at bind height y: [bone a, bone b, weight of b]. */
function weigh(chain, y) {
  if (chain === 0) return [0, 1, smooth(0.97, 1.07, y)];
  if (chain === 1) return [1, 2, smooth(1.535, 1.6, y)];
  if (chain < 4) { const s = chain === 2 ? 3 : 5; return y > 1.4 ? [s, 1, 0.4 * smooth(1.465, 1.507, y)] : [s, s + 1, 1 - smooth(1.165, 1.235, y)]; }
  const h = chain === 4 ? 7 : 9;
  return y > 0.7 ? [h, 0, smooth(0.86, 0.93, y)] : [h, h + 1, 1 - smooth(0.385, 0.465, y)];
}

const bodies = new Map(), paints = new Map();
function body(pieces) {
  const key = pieces.join('+');
  if (bodies.has(key)) return bodies.get(key);
  const parts = pieces.map(rawModel), LODS = 3;
  let n = 0, t = 0;
  for (const p of parts) for (const l of p.lods) { n += l.verts; t += l.tris; }
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), surf = new Uint8Array(n * 4), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), idx = new (n > 65535 ? Uint32Array : Uint16Array)(t * 3);
  const slots = new Uint16Array(n), part = new Uint8Array(n), ranges = [];
  let v = 0, k = 0;
  for (let lod = 0; lod < LODS; lod++) {
    const start = k;
    parts.forEach((p, pi) => {
      const l = p.lods[lod];
      pos.set(l.position, v * 3); uv.set(l.uv, v * 2); surf.set(l.surf, v * 4); slots.set(l.slot, v); part.fill(pi, v, v + l.verts);
      for (let i = 0; i < l.verts; i++) {
        const o = v + i;
        for (let a = 0; a < 3; a++) nor[o * 3 + a] = l.normal[i * 4 + a] / 32767;
        const [a, b, w] = weigh(l.surf[i * 4 + 3], l.position[i * 3 + 1]), wb = Math.round(w * 255);
        si[o * 4] = a; si[o * 4 + 1] = b; sw[o * 4] = 255 - wb; sw[o * 4 + 1] = wb;
        surf[o * 4 + 3] = 0;
      }
      for (let i = 0; i < l.tris * 3; i++) idx[k + i] = l.index[i] + v;
      v += l.verts; k += l.tris * 3;
    });
    ranges.push({ start, count: k - start });
  }
  const A = (arr, size, norm = false) => new THREE.BufferAttribute(arr, size, norm);
  const out = { key, n, parts, slots, ranges, position: A(pos, 3), normal: A(nor, 3), uv: A(uv, 2), surf: A(surf, 4), skinIndex: A(si, 4), skinWeight: A(sw, 4, true), index: A(idx, 1) };
  bodies.set(key, out);
  return out;
}

/** Skinned geometry for an outfit. A new object each time (detail level is per person), sharing every buffer. */
export function personGeometry(O) {
  const b = body(piecesOf(O)), colours = coloursOf(O), ck = b.key + JSON.stringify(colours);
  let col = paints.get(ck);
  if (!col) {
    const table = slotColours(b.parts[0], colours).map((c) => c.map((x) => Math.round(Math.min(1, x) * 65535))), a = new Uint16Array(b.n * 3);
    for (let i = 0; i < b.n; i++) { const c = table[b.slots[i]]; a[i * 3] = c[0]; a[i * 3 + 1] = c[1]; a[i * 3 + 2] = c[2]; }
    col = new THREE.BufferAttribute(a, 3, true);
    paints.set(ck, col);
  }
  const g = new THREE.BufferGeometry();
  for (const k of ['position', 'normal', 'uv', 'surf', 'skinIndex', 'skinWeight']) g.setAttribute(k, b[k]);
  g.setAttribute('color', col);
  g.setIndex(b.index);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.9); // room for every pose
  g.userData.lods = b.ranges;
  setLod(g, 1);
  return g;
}

const people = [], _p = new THREE.Vector3(), _c = new THREE.Vector3();
export function registerPerson(mesh) { mesh.boundingSphere = mesh.geometry.boundingSphere.clone(); people.push(mesh); }
/** Pick each person's detail level from the distance to the camera. */
export function updatePeopleView(camera) {
  camera.getWorldPosition(_c);
  const zoom = Math.tan(THREE.MathUtils.degToRad(Math.min(camera.fov, 75)) / 2) / Math.tan(Math.PI / 6);
  for (const m of people) {
    if (!m.visible || !m.parent?.visible) continue;
    const d = _p.setFromMatrixPosition(m.matrixWorld).distanceTo(_c) * zoom, was = m.userData.lod ?? 1, pad = 0.6;
    const lod = d < PERSON_VIEW.near + (was === 0 ? pad : 0) ? 0 : d < PERSON_VIEW.mid + (was <= 1 ? pad : 0) ? 1 : 2;
    m.userData.lod = lod;
    if (m.userData.shade === undefined) m.userData.shade = m.castShadow; m.castShadow = m.userData.shade && d < PERSON_VIEW.shade;
    setLod(m.geometry, lod);
  }
}
