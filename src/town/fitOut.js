// Furnishes the shops from the Blender pieces in the `shops` pack. Room frame F: x across, z 0 at the front, negative going in. Everything
// hangs on the shop's inside group, so a shop nobody is near costs nothing.
import * as THREE from 'three';
import { modelGeometry, hasModel, setLod } from '../art/assets.js';
import { MAT } from '../art/materials.js';
import { createGun } from '../weapons/gunModels.js';

const mats = { '': MAT.solid, '.glass': MAT.clear, '.lamps': MAT.glow };
/** kit = { add(id, x, y, z, rot), group } filled now and merged into instanced draws by finish(). */
export function createFitOut(F, floor, colours = {}) {
  const list = new Map(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), group = new THREE.Group(), own = [];
  return {
    group,
    add(id, x, y, z, rot = 0, scale = null) { const p = F.toW(x, z); for (const part of ['', '.glass', '.lamps']) if (hasModel(id + part)) { const k = id + part; if (!list.has(k)) list.set(k, { part, at: [] }); list.get(k).at.push(m.compose(new THREE.Vector3(p.x, floor + y, p.z), q.setFromAxisAngle(Y, F.rot + rot), scale ? new THREE.Vector3(...scale) : one).clone()); } },
    /** Any mesh of your own, standing in the room. */
    place(mesh, x, y, z, rot = 0) { const p = F.toW(x, z); mesh.position.set(p.x, floor + y, p.z); mesh.rotation.y = F.rot + rot; mesh.receiveShadow = true; group.add(mesh); return mesh; },
    gun(id, x, y, z, rot = 0, flat = false) { const g = createGun(id, { shadow: false }).group, p = F.toW(x, z); g.position.set(p.x, floor + y, p.z); g.rotation.order = 'YXZ'; g.rotation.set(0, F.rot + rot, flat ? Math.PI / 2 : 0); own.push(g); },
    finish(parent) {
      for (const [id, { part, at }] of list) { const g = modelGeometry(id, colours), mesh = at.length > 1 ? new THREE.InstancedMesh(g, part === '' ? MAT.instanced : mats[part], at.length) : new THREE.Mesh(g, mats[part]); if (at.length > 1) { at.forEach((x, i) => mesh.setMatrixAt(i, x)); mesh.frustumCulled = false; } else mesh.applyMatrix4(at[0]); mesh.name = id; mesh.castShadow = false; mesh.receiveShadow = part === ''; setLod(g, 0); group.add(mesh); }
      for (const g of own) group.add(g); parent.add(group); return group;
    },
  };
}
export function fitGunShop(fit) {
  fit.add('shop.guns', 0, 0, 0); const B = 8.6, side = Math.PI / 2;
  ['rifle', 'shotgun', 'rifle', 'shotgun', 'smg', 'shotgun', 'smg', 'rifle', 'smg'].forEach((id, k) => { const x = -2.25 + (k % 3) * 2.25, y = 1.36 + Math.floor(k / 3) * 0.5; fit.gun(id, x - (id === 'smg' ? 0.1 : 0.2), y, -B + 0.12, side); });
  ['pistol', 'pistol', 'smg', 'pistol', 'pistol', 'smg', 'pistol', 'pistol'].forEach((id, k) => fit.gun(id, -3.3 + k * 0.94, 0.685, -5.2, side + (k % 2 ? 0.25 : -0.2), true));
  fit.gun('sniper', 0.0, 2.86, -B + 0.12, side); fit.gun('launcher', -2.45, 2.86, -B + 0.16, side);
  fit.gun('rifle', 7.35, 0.93, -3.5, 0.15, true);
  for (const z of [-2.7, -1.7, -5.4, -4.4]) fit.add('food.armour', -7.68, 0.70, z, side);
}
/** Wall colours, trim, seats, floor and what stands where, per kind of shop. low / high = below and above the rail. */
export const LOOKS = {
  bank: { low: '#1f2d44', high: '#efe9dc', trim: '#c79a4a', seat: '#1f2d44', floor: '#d9d4c8', lay: 'shop.tiles', fa: '#f4f0e6', fb: '#d3ccbc' },
  cafe: { low: '#2f4a41', high: '#e6d3b3', trim: '#8a5a34', seat: '#a5502c', floor: '#a88a68', lay: 'shop.boards', fa: '#a06f44', fb: '#8d5f39' }, bakery: { low: '#f1e6d8', high: '#e8b9a8', trim: '#24365c', seat: '#24365c', floor: '#c9b79c', lay: 'shop.tiles', fa: '#f3ecdf', fb: '#c7d0da' },
  takeaway: { low: '#c8322a', high: '#f6dc9a', trim: '#3a2018', seat: '#e9b949', floor: '#5a4a42', lay: 'shop.tiles', fa: '#f1e4c8', fb: '#c8453a' }, noodle: { low: '#1c1e22', high: '#7d1f2b', trim: '#c79a4a', seat: '#c4342f', floor: '#3c3532', lay: 'shop.boards', fa: '#54382a', fb: '#472f24' },
  diner: { low: '#1f7a78', high: '#f3ecdc', trim: '#b8bec2', seat: '#c8281f', floor: '#d8d2c4', lay: 'shop.tiles', fa: '#f5f0e4', fb: '#24262a' }, pizza: { low: '#2f5d3c', high: '#f0dcb4', trim: '#7a4a2a', seat: '#a8281f', floor: '#b06a48', lay: 'shop.tiles', fa: '#b9694a', fb: '#a85a3e' },
  juice: { low: '#f2a63a', high: '#fbf0cf', trim: '#4f8a3a', seat: '#5fa04a', floor: '#d9cfae', lay: 'shop.tiles', fa: '#fbf4dc', fb: '#f1cf73' }, mart: { low: '#2f6fc0', high: '#eef0ec', trim: '#e9b949', seat: '#2f6fc0', floor: '#c4c4bc', lay: 'shop.tiles', fa: '#eceeea', fb: '#dcdfdc' }, bottle: { low: '#1c3f55', high: '#cfe0e4', trim: '#8a6a43', seat: '#1c3f55', floor: '#8f8a80', lay: 'shop.boards', fa: '#9a8468', fb: '#86725a' },
  chemist: { low: '#1f8a64', high: '#f2f6f1', trim: '#dfe6df', seat: '#1f8a64', floor: '#d5dad2', lay: 'shop.tiles', fa: '#f4f7f3', fb: '#d3e6dc' }, fashion: { low: '#3a2c50', high: '#eadfe4', trim: '#c79a4a', seat: '#3a2c50', floor: '#a78a6c', lay: 'shop.boards', fa: '#b98a5e', fb: '#a87a50' }, boutique: { low: '#26262a', high: '#e2c3c6', trim: '#c79a4a', seat: '#26262a', floor: '#8a7462', lay: 'shop.boards', fa: '#5a4335', fb: '#4d3a2f' }, barber: { low: '#17324a', high: '#d9cdb6', trim: '#6b4427', seat: '#8f2a24', floor: '#5c4a3c', lay: 'shop.tiles', fa: '#efe9dc', fb: '#22364a' },
};
/** Extra tables (room metres) for wide and narrow shops. */
const MIDDLE = { wide: [[-3.5, -2.6], [-3.7, -5.4], [-3.4, -8.2], [4.5, -3.4], [4.3, -6.3]], slim: [[-2.3, -3.0], [-2.5, -5.9], [3.0, -4.2]] };
/** The bank's vault, in the shop's own metres: middle of the round opening. */
export const BANK = { vault: { x: -5.4, z: -10.7 } };
export function fitKitShop(fit, kind, { w, d, cz, H }) {
  const back = -d + 0.34, L = -w / 2, R = w / 2, turn = Math.PI / 2, food = !['chemist', 'fashion', 'boutique', 'barber', 'mart', 'bottle', 'bank'].includes(kind), nx = Math.floor((w - 0.62) / 2), nz = Math.floor((d - 0.62) / 2), solids = [];
  for (let k = 0; k < nx; k++) fit.add('shop.wall', (k - (nx - 1) / 2) * ((w - 0.62) / nx), 0.04, back - 0.005, 0, [(w - 0.62) / nx / 2, 1, 1]); for (const s of [-1, 1]) for (let k = 0; k < nz; k++) fit.add('shop.wall', s * (w / 2 - 0.305), 0.04, -0.31 - (k + 0.5) * ((d - 0.62) / nz), -s * turn, [(d - 0.62) / nz / 2, 1, 1]);
  { const a = Math.round((w - 0.62) / 2), b = Math.round((d - 0.62) / 2), sx = (w - 0.62) / a, sz = (d - 0.62) / b; for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) fit.add(LOOKS[kind].lay, -w / 2 + 0.31 + (i + 0.5) * sx, 0.066, -0.31 - (j + 0.5) * sz, 0, [sx / 2, 1, sz / 2]); }
  fit.add(food ? 'shop.counter' : kind === 'bank' ? 'bank.counter' : 'shop.counter.plain', 1.2, 0.05, cz); for (const [x, z] of [[-w / 4, -3.4], [w / 4, -3.4], [-w / 4, -6.4], [0.2, cz + 0.1], [2.4, cz + 0.1]]) fit.add('shop.pendant', x, H - 0.1, z);
  const S = (x, z, hx, hz, h = 1) => solids.push([x, z, hx, hz, h]);
  if (food) {
    fit.add('shop.pastry', -2.75, 0.05, cz); fit.add('shop.board', 1.0, 1.75, back + 0.02); if (kind !== 'cafe' && kind !== 'bakery') { fit.add('shop.fridge', R - 0.72, 0.05, cz - 0.6, -turn); }
    const booths = ['diner', 'noodle', 'pizza', 'takeaway'].includes(kind); for (let z = -1.9; z > cz + 1.5; z -= booths ? 1.75 : 2.05) for (const s of [-1, 1]) { const x = s * (w / 2 - (booths ? 1.55 : 1.75)); if (booths) { fit.add('shop.booth', x, 0.05, z); S(x, z, 1.05, 0.68); } else { fit.add('shop.table', x, 0.05, z); S(x, z, 0.98, 0.4, 0.8); } } if (w > 14 && !booths) for (const s of [-1, 1]) { fit.add('shop.table', s * 3.9, 0.05, -3.9); S(s * 3.9, -3.9, 0.98, 0.4, 0.8); }
    [[-1, 0], [1, 1]].forEach(([s, v]) => { for (let k = 0; k < 3; k++) fit.add(`shop.art${(k + v) % 3}`, s * (w / 2 - 0.33), 2.15, -2 - k * 2.4, -s * turn); });
  }
  if (food) for (const [x, z] of MIDDLE[w > 14 ? 'wide' : 'slim']) if (z > cz + 1.9) { fit.add('shop.table', x, 0.05, z, x > 0 ? 0.5 : -0.35); S(x, z, 0.42, 0.42, 0.8); } // tables in the middle, clear of the way to the counter
  if (kind === 'fashion' || kind === 'boutique') for (const [x, z] of [[-0.9, -2.7], [-0.9, -5.0]]) { fit.add('shop.cube', x, 0.05, z, 0.2); S(x, z, 0.45, 0.45, 0.8); }
  if (kind === 'mart' || kind === 'bottle' || kind === 'chemist') { const chem = kind === 'chemist', s = chem ? 'shop.shelf.chem' : 'shop.shelf'; let n = 0; for (let z = -2.2; z > cz + 1.3; z -= 1.22, n++) { fit.add(s, L + 0.80, 0.05, z, turn); fit.add(chem ? s : 'shop.fridge', R - 0.76, 0.05, z, -turn); for (const x of w > 14 ? [-4.6, -2.3, 3.6] : [-2.9, 3.1]) if (n) fit.add(s, x, 0.05, z, turn); } const l = n * 1.22, c = -2.2 - l / 2 + 0.61; for (const q of [-1, 1]) S(q * (w / 2 - 0.78), c, 0.42, l / 2, 1.9); for (const x of w > 14 ? [-4.6, -2.3, 3.6] : [-2.9, 3.1]) S(x, c - 0.61, 0.42, (l - 1.22) / 2, 1.8); for (let x = L + 1.2; x < R - 1; x += 1.25) fit.add(s, x, 0.05, back + 0.42); }
  if (kind === 'fashion' || kind === 'boutique') {
    let k = 0; for (let z = -3.2; z > cz + 1; z -= 1.75, k++) for (const [x, r] of w > 14 ? [[L + 1.6, 0], [L + 4.0, 1], [R - 1.6, 1], [R - 4.0, 0]] : [[L + 1.6, 0], [R - 1.6, 1]]) { fit.add((k + r) % 2 ? 'shop.rail' : 'shop.rail.b', x, 0.05, z); S(x, z, 0.95, 0.32, 1.6); } fit.add('shop.cube', -2.2, 0.05, -1.7); S(-2.2, -1.7, 0.75, 0.42, 0.8);
    for (const [x, r, b] of [[L + 1.3, 0.3, 0], [L + 2.4, -0.1, 1], [L + 3.5, 0.2, 0], [R - 1.3, -0.3, 1], [R - 2.5, 0.1, 0]]) fit.add(b ? 'shop.mannequin.b' : 'shop.mannequin', x, 0.05, -1.25, r); fit.add('shop.mirror', L + 0.36, 0.05, cz + 0.2, turn); fit.add('shop.mirror', R - 0.36, 0.05, cz + 0.2, -turn); if (kind === 'fashion') { fit.add('shop.patkas', -3.2, 0.05, cz + 0.1); S(-3.2, cz + 0.1, 0.78, 0.28); } for (let x = L + 1.6; x < R - 1; x += 1.95) fit.add('shop.rail', x, 0.05, back + 0.5);
  }
  if (kind === 'bank') { // columns, queue, two desks on the right; the vault is the back left corner (story/bankJob.js has its door)
    for (const [x, z] of [[-3.6, -3.6], [3.6, -3.6], [-3.6, -7.4], [3.6, -7.4]]) { fit.add('bank.column', x, 0.05, z); S(x, z, 0.3, 0.3, 3.4); } for (const [x, z, r] of [[0.0, -8.6, turn], [2.4, -8.6, turn], [0.0, -6.7, turn], [2.4, -6.7, turn]]) { fit.add('bank.rope', x, 0.05, z, r); S(x, z, 0.06, 0.9, 0.95); }
    for (const z of [-3.2, -7.6]) { fit.add('bank.desk', 6.2, 0.05, z, -turn); S(6.2, z, 0.45, 0.95, 0.8); } const V = BANK.vault; fit.add('bank.vault', V.x, 0.05, V.z); fit.add('bank.cash', V.x, 0.05, back + 0.42); for (const s of [-1, 1]) S(V.x + s * 1.72, V.z - 0.1, 0.78, 0.16, 3.5); S(V.x + 2.5, (V.z + back) / 2, 0.08, (V.z - back) / 2, 3.5); S(V.x, back + 0.3, 1.5, 0.24, 2.4);
  }
  if (kind === 'barber') { for (const s of [-1, 1]) for (const z of [-2.4, -4.6, -6.8]) { fit.add('shop.station', s * (w / 2 - 0.34), 0.05, z, -s * turn); fit.add('shop.barber', s * (w / 2 - 1.75), 0.05, z, s * turn); S(s * (w / 2 - 0.5), z, 0.22, 0.8, 1); S(s * (w / 2 - 1.75), z, 0.42, 0.36, 1.2); } for (const x of [-3.4, -4.7, -6]) fit.add('shop.art' + (Math.round(-x) % 3), x, 2.2, back + 0.02); fit.add('shop.shelf.chem', 0.6, 0.05, back + 0.42); fit.add('shop.shelf.chem', 1.8, 0.05, back + 0.42); }
  if (kind === 'bank') { const g = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.6, BANK.vault.z - back).translate(0, 1.8, 0), new THREE.MeshStandardMaterial({ color: '#6f767e', roughness: 0.6, metalness: 0.4 })); const m = fit.place(g, BANK.vault.x + 2.5, 0.05, (BANK.vault.z + back) / 2); m.name = 'vault-side'; }
  for (const [x, z] of [[L + 0.75, -0.8], [R - 0.75, -0.8], ...(kind === 'bank' ? [] : [[L + 0.8, back + 0.5]])]) fit.add('shop.plant', x, 0.05, z); return solids;
}
/** Solid parts: [x, z, half x, half z, height]. */
export const GUN_SOLIDS = [[0, -5.2, 3.8, 0.47, 1.1], [0, -8.55, 8, 0.1, 3.4], [-4.6, -2.6, 1.45, 0.55, 0.7], [4.7, -2.6, 1.45, 0.55, 0.7], [-7.7, -2.2, 0.3, 1, 2.6], [-7.7, -4.9, 0.3, 1, 2.6], [7.57, -3.4, 0.37, 1.2, 0.95], [7.6, -7, 0.35, 1.5, 0.9]];
