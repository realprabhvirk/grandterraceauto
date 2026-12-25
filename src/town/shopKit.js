// Phase 6: enterable shops from one shared interior kit. 7 Terrace Pde shopfronts (the old
// facades) + 6 downtown corner shops facing the cross streets mid-block. Each shop: hollow shell
// with a hinged door, fittings by style (food / chemist / clothes / barber / mart), a keeper
// behind the counter and an E-target at the counter that opens the shared buy menu
// (ui/shopMenu.js). Interiors only render within ~25 m (like Barrel & Bolt).
import * as THREE from 'three';
import { buildSwingDoor } from '../world/house62Doors.js';
import { frame, makeChunk, createSignAtlas, dressShop, put } from './townKit.js';
import { T } from './townPlan.js';
import { ROW_Z, SHOP_X } from './townBuildings.js';
import { shell, npc } from './townInteriors.js';
import { createFitOut, fitKitShop, LOOKS } from './fitOut.js';

const SHOW = 25;
const food = (...a) => a.map(([label, price, hp]) => ({ label, price, hp }));
const PATKAS = [['saffron', '#e2711d'], ['navy', '#24365c'], ['maroon', '#6e1f2a'], ['black', '#1c1d21']];
const tees = [['Red tee', '#c8322a'], ['Navy tee', '#2f4f7c'], ['Forest tee', '#3f7a4a'], ['Black tee', '#26262a'], ['Mustard tee', '#d8a33a'], ['Original terracotta', '#d86c3d']];
const hair = [['Jet black', '#16130f'], ['Bleached blonde', '#e2cf8a'], ['Ginger', '#b5542a'], ['Silver', '#b9b9b4'], ['Original brown', '#3b2a20']];

/** Menus by shop kind: food/drinks heal ($8-20, +10..25), chemist $40/+50, clothes $60 outfit colour. */
export const MENUS = {
  cafe: food(['Flat white', 8, 10], ['Toasted sandwich', 14, 18], ['Big breakfast', 20, 25]),
  bakery: food(['Sausage roll', 8, 10], ['Meat pie', 12, 15], ['Vanilla slice', 10, 12]),
  takeaway: food(['Spring rolls', 8, 10], ['Fried rice', 14, 20], ['Family box', 20, 25]),
  bottle: food(['Bottled water', 8, 10], ['Sports drink', 10, 14], ['Iced coffee', 12, 16]),
  noodle: food(['Miso soup', 8, 10], ['Ramen', 16, 22], ['Laksa', 18, 25]),
  diner: food(['Milkshake', 9, 12], ['Burger', 15, 20], ['Family box', 20, 25]),
  pizza: food(['Garlic bread', 8, 10], ['Slice', 10, 14], ['Whole pizza', 20, 25]),
  juice: food(['Orange juice', 8, 10], ['Green smoothie', 12, 16], ['Acai bowl', 16, 20]),
  mart: food(['Chips', 8, 10], ['Chocolate bar', 9, 12], ['Sandwich', 14, 18]),
  chemist: [{ label: 'First aid kit', price: 40, hp: 50 }, { label: 'Bandages', price: 20, hp: 20 }],
  fashion: [...tees.slice(0, 5).map(([label, c]) => ({ label, price: 60, outfit: { shirt: c } })), ...PATKAS.map(([label, c]) => ({ label: `Patka: ${label}`, price: 20, outfit: { patka: c, patkaTie: null } }))],
  boutique: tees.map(([label, c]) => ({ label: label.replace('tee', 'polo'), price: 60, outfit: { shirt: c } })),
  barber: hair.map(([label, c]) => ({ label: `Beard trim + tint: ${label}`, price: 25, outfit: { hair: c } })),
};
const STYLE = { chemist: 'chemist', fashion: 'clothes', boutique: 'clothes', barber: 'barber', mart: 'mart', bottle: 'mart', bank: 'bank' };
export const MAP_KIND = (kind) => (kind === 'bank' ? 'bank' : kind === 'chemist' ? 'chemist' : STYLE[kind] === 'clothes' || kind === 'barber' ? 'clothes' : 'food');

/** Terrace Pde shops (index into townBuildings.SHOPS) that become enterable. */
export const PDE_KIT = { 0: 'cafe', 1: 'bakery', 2: 'chemist', 3: 'barber', 6: 'fashion', 7: 'bank', 8: 'takeaway', 9: 'bottle' };
const DOWNTOWN_KIT = [
  { i: 3, j: 0, kind: 'noodle', name: 'NOODLE BAR', bg: '#1a1a1e', fg: '#4fe0ff' },
  { i: 3, j: 1, kind: 'diner', name: 'ANGRY JACK\'S', label: 'Angry Jack\'s', bg: '#a8281f', fg: '#ffd84f' },
  { i: 4, j: 0, kind: 'mart', name: 'CITY MART', bg: '#2f6fc0', fg: '#ffffff' },
  { i: 5, j: 0, kind: 'boutique', name: 'MODA BOUTIQUE', bg: '#26262a', fg: '#f0c8e0' },
  { i: 5, j: 1, kind: 'pizza', name: 'PIZZA NAPOLI', bg: '#c8322a', fg: '#ffffff' },
  { i: 6, j: 0, kind: 'juice', name: 'JUICE BAR', bg: '#4f9a55', fg: '#ffffff' },
];

/** Placement of every kit shop: { id, name, kind, F, w, d, storeys, wall, awning, bg, fg }. */
export function kitShopSpots(SHOPS, walls, awnings) {
  const out = [];
  for (const [k, kind] of Object.entries(PDE_KIT)) {
    const n = Number(k), north = n < 5, s = SHOPS[n];
    out.push({ id: `shop-${kind}`, name: s.name, kind, F: frame(SHOP_X[n % 5], north ? ROW_Z.north : ROW_Z.south, 0, north ? 1 : -1, T.h + 0.06), w: 16.6, d: 14, storeys: 2, wall: walls[n % walls.length], awning: awnings[n % awnings.length], bg: '#f4f1e8', fg: '#2b2b2e' });
  }
  for (const s of DOWNTOWN_KIT) {
    // Mid-block on the block's west building line, facing the cross street (-x); between the
    // Pde tower and the outer tower (a ~37 m gap).
    const bx0 = T.X[s.i] + T.front, z0 = T.Z[s.j] + T.front, z1 = T.Z[s.j + 1] - T.front;
    const zMid = s.j === 0 ? (z0 + 34 + (z1 - 40)) / 2 : (z0 + 40 + (z1 - 34)) / 2;
    out.push({ id: `shop-${s.kind}`, name: s.name, label: s.label, kind: s.kind, F: frame(bx0, zMid, -1, 0, T.h + 0.06), w: 13, d: 12, storeys: 1, wall: '#cfc6b6', awning: s.bg, bg: s.bg, fg: s.fg });
  }
  return out;
}

function fittings(inside, F, { w, d, H, kind, rng }) {
  const style = STYLE[kind] || 'food';
  const cz = -d + 3.0; // counter line (keeper behind it)
  const fit = createFitOut(F, F.y, LOOKS[kind]); inside.collide(F, 5.5, 1.0, 0.95, 1.2, 0.05, cz); if (style === 'food') inside.collide(F, 2.0, 1.4, 0.8, -2.75, 0.05, cz);
  for (const [x, z, hx, hz, h] of fitKitShop(fit, kind, { w, d, cz, H })) inside.collide(F, hx * 2, h, hz * 2, x, 0.05, z);
  void rng; void inside;
  return { cz, fit };
}

/** Build every kit shop. Returns the same shape as townInteriors (merged in town.js) + shops[]. */
export function buildKitShops({ parent, rng, spots }) {
  const out = { colliders: [], toggles: [], targets: [], updaters: [], chunks: [], doors: [], shops: [], places: [] };
  const atlas = createSignAtlas(24); // 14 shops and the bank's posters
  const extN = makeChunk('kit-shops'), extD = makeChunk('kit-shops-dt');
  spots.forEach((s, k) => {
    const { F, w, d } = s, dt = s.storeys === 1, ch = dt ? extD : extN;
    const H = dt ? 4.2 : 3.8, HT = 7.4;
    const inside = makeChunk(`${s.id}-inside`);
    shell(ch, F, { w, d, h: H, wall: s.wall, doorX: 0, doorW: 1.9, inner: LOOKS[s.kind].high, floor: LOOKS[s.kind].floor });
    if (dt) {
      ch.block(F, w, 0.5, d, 0, H, -d / 2, s.wall);                       // roof slab
      put(F, 'roof.plant', 2, H + 0.5, -d * 0.6);
    } else {
      ch.block(F, w, HT - H, d, 0, H, -d / 2, s.wall);                    // upper floor (solid)
    }
    dressShop(atlas, F, { w, k: k * 2 + (dt ? 1 : 0), name: s.name, bg: s.bg, fg: s.fg, font: 'bold 46px Arial', wall: s.wall, awning: s.awning });
    if (s.kind === 'bank') for (const [side, big, small] of [[-1, '4.1 % A YEAR', 'ASK US ABOUT YOUR FUTURE'], [1, 'HOME LOANS', 'SAFE AS HOUSES SINCE 1962']]) { // posters over the glass: nobody looks into a bank
      const x = side * 4.55; ch.box(F, 5.7, 1.75, 0.02, x, 0.74, 0.14, '#1f2d44@paintedmetal', { jitter: 0 }); ch.box(F, 5.7, 0.05, 0.024, x, 0.80, 0.143, '#c79a4a@steel', { jitter: 0 }); ch.box(F, 5.7, 0.05, 0.024, x, 2.38, 0.143, '#c79a4a@steel', { jitter: 0 });
      atlas.sign(F, atlas.row(big, '#1f2d44', '#e9c46a', 'bold 54px Bahnschrift, Arial'), 5.4, 0.72, x, 1.86, 0.158); atlas.sign(F, atlas.row(small, '#1f2d44', '#f4f1e8', 'bold 34px Bahnschrift, Arial'), 5.2, 0.4, x, 1.2, 0.158);
    }
    const { cz, fit } = fittings(inside, F, { w, d, H, kind: s.kind, rng: rng.fork(k + 1) });
    const people = new THREE.Group();
    const kp = F.toW(1.2, cz - 1.0);
    const keeper = npc(people, rng.fork(k + 40), kp.x, kp.z, F.rot, F.y, s.kind === 'chemist' ? 'cashier' : 'shopkeeper');
    const extras = [];
    const booth = ['diner', 'noodle', 'pizza', 'takeaway'].includes(s.kind); if (!STYLE[s.kind]) for (const side of k % 2 ? [-1] : [-1, 1]) { const c = F.toW(side * (w / 2 - (booth ? 0.74 : 0.97)), booth ? -1.9 : -1.9); extras.push(npc(people, rng.fork(k + 80 + side), c.x, c.z, F.rot - side * Math.PI / 2, F.y + 0.05, 'shopper')); } // somebody eating
    // Customers: one or two waiting at the counter, somebody on the phone or looking round. (They duck when the keeper is held up.)
    const crowd = [], aisle = ['mart', 'chemist'].includes(STYLE[s.kind]) ? w / 2 - 1.3 : w > 14 ? 3.75 : 3.3; { const cr = rng.fork(k + 160), stand = (x, z, yaw, act) => { const p = F.toW(x, z), n = npc(people, cr.fork(crowd.length + 1), p.x, p.z, F.rot + yaw, F.y + 0.05, cr.chance(0.3) ? 'office' : 'shopper'); n.act = act; crowd.push(n); }; stand(2.7, cz + 1.75, Math.PI + 0.15, 'look'); if (k % 3 !== 1) stand(2.95, cz + 2.95, Math.PI - 0.1, 'phone'); if (STYLE[s.kind]) { stand(-w / 2 + aisle, -3.1, -Math.PI / 2, 'look'); stand(w / 2 - aisle, -5.3, Math.PI / 2, 'phone'); } else stand(-1.3, cz + 1.5, Math.PI - 0.4, 'look'); }
    const insideChunk = inside.finish(parent);
    insideChunk.group.add(people); fit.finish(insideChunk.group);
    out.colliders.push(...inside.colliders);
    const door = buildSwingDoor({ id: `${s.id}-door`, ...F.toW(0, -0.15), y: F.y, w: 1.8, h: 2.4, rot: F.rot, color: s.awning });
    parent.add(door.group);
    out.doors.push(door);
    out.toggles.push(...door.toggles);
    out.targets.push(door.target);
    const c = F.toW(1.2, cz + 0.75), dp = F.toW(0, 1.5), centre = F.toW(0, -d / 2);
    const label = s.label || s.name.replace(/\b\w+/g, (t) => t[0] + t.slice(1).toLowerCase());
    const shop = { id: s.id, name: s.name, label, kind: s.kind, menu: MENUS[s.kind], counter: { x: c.x, y: F.y, z: c.z }, door: dp, centre, inside: insideChunk.group, keeper, F };
    out.shops.push(shop);
    out.places.push({ kind: MAP_KIND(s.kind), x: dp.x, z: dp.z, label });
    out.updaters.push((dtt, { focus }) => {
      door.update(dtt);
      const near = Math.hypot(focus.x - centre.x, focus.z - centre.z) < (door.state.t > 0.02 ? SHOW : 5) + d / 2;
      insideChunk.group.visible = near || !!shop.film; // a film may look inside from far away (story/films.js)
      if (!near && !shop.film) return; people.visible = shop.film !== 'closed' && !shop.shut; // after closing: nobody in
      keeper.animate({ dt: dtt, speed: 0, grounded: true, crouch: false, action: shop.scaredT > 0 ? 'startled' : null, steer: 0 }); // hands up (story/robbery.js)
      for (const e of crowd) e.animate({ dt: dtt, speed: 0, grounded: true, crouch: false, action: shop.scaredT > 0 || shop.gunT > 0 ? 'cower' : e.act, steer: 0 });
      for (const e of extras) e.animate({ dt: dtt, speed: 0, grounded: true, crouch: false, action: 'seated', steer: 0 });
    });
  });
  for (const ch of [extN, extD]) { out.chunks.push(ch.finish(parent)); out.colliders.push(...ch.colliders); }
  parent.add(atlas.mesh());
  // Shop signs glow at dusk (like the downtown neon).
  out.updaters.push((dt, ctx) => { atlas.mat.emissiveIntensity = 0.15 + (ctx.dusk ?? 0) * 1.3; });
  out.atlas = atlas;
  return out;
}
