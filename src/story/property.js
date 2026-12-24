// Businesses to buy: a board stands outside, E twice buys, and from then on they pay every midnight. Some have a perk.
import { place } from '../world/scatter.js';
import { RESPRAY } from '../vehicles/respray.js';

export const PROPERTY = [
  // spot: a shop of the town (by id), a world position, or a place name from the map; price and earnings per day in $
  { id: 'cafe', name: 'Bean There Cafe', shop: 'shop-cafe', price: 9000, day: 620 }, { id: 'juice', name: 'the Juice Bar', shop: 'shop-juice', price: 12000, day: 850 }, { id: 'pizza', name: 'Pizza Napoli', shop: 'shop-pizza', price: 18000, day: 1300 },
  { id: 'spray', name: 'Spray N Pray', at: () => { const p = RESPRAY.places[0]; return { x: p.x + Math.sin(p.yaw) * 8.6 + Math.cos(p.yaw) * 5.2, z: p.z + Math.cos(p.yaw) * 8.6 - Math.sin(p.yaw) * 5.2, yaw: p.yaw }; }, price: 26000, day: 1500, perk: 'resprays are free' },
  { id: 'taxi', name: 'Terrace Taxis', at: () => ({ x: 452, z: -79.4, yaw: Math.PI }), price: 34000, day: 2100, perk: 'taxis are free' }, { id: 'mart', name: 'City Mart', shop: 'shop-mart', price: 45000, day: 2900 }, { id: 'boutique', name: 'Moda Boutique', shop: 'shop-boutique', price: 60000, day: 4200 },
];

export function createProperty({ world, controls, wallet, hud, save, clock, stage }) {
  const own = save.get('property', { list: [] }), st = { asked: null, askT: 0, paid: 0 }, boards = [];
  const owns = (id) => own.list.includes(id), money = (n) => `$${n.toLocaleString('en-AU')}`;
  for (const p of PROPERTY) {
    let q; if (p.at) q = p.at(); else { const s = world.town?.shops.find((k) => k.id === p.shop); if (!s) continue; const dx = s.door.x - s.centre.x, dz = s.door.z - s.centre.z, l = Math.hypot(dx, dz) || 1; q = { x: s.door.x + dx / l * 0.4 + dz / l * 2.3, z: s.door.z + dz / l * 0.4 - dx / l * 2.3, yaw: Math.atan2(dx, dz) }; }
    const y = world.terrain.getHeight(q.x, q.z) + 0.05, sale = place('ex.forsale', q.x, y, q.z, { rot: q.yaw }), sold = place('ex.sold', q.x, y, q.z, { rot: q.yaw }), mark = { kind: 'sale', x: q.x, z: q.z, label: p.name }; (world.town?.places || world.places).push(mark); boards.push({ p, q: { ...q, y }, sale, sold, mark, base: null });
    controls.interact.register({ id: `buy-${p.id}`, key: 'E', range: 1.9, enabled: () => !owns(p.id) && controls.mode === 'walk', position: () => ({ x: q.x, y, z: q.z }), label: () => (st.asked === p.id ? `Press E again to buy ${p.name}  ${money(p.price)}` : `Press E to buy ${p.name}  ${money(p.price)}`), action: () => buy(p) });
  }
  function show() { for (const b of boards) { const has = owns(b.p.id); b.mark.kind = has ? 'owned' : 'sale'; for (const [r, on] of [[b.sale, !has], [b.sold, has]]) { r.set.getMatrixAt(r.i, M); if (!r.keep) r.keep = M.clone(); r.set.setMatrixAt(r.i, on ? r.keep : ZERO); } } }
  function buy(p) {
    if (st.asked !== p.id) { if (wallet.cash < p.price) { hud.message(`${money(p.price)}. You have ${money(wallet.cash)}`, 2.6, '#e5533d'); return; } st.asked = p.id; st.askT = 5; hud.note?.(`Earns ${money(p.day)} a day${p.perk ? `  \u00b7  ${p.perk}` : ''}`, 5); return; }
    st.asked = null; if (wallet.cash < p.price) return; wallet.add(-p.price); own.list.push(p.id); save.touch(); show(); stage.banner(p.name.replace(/^the /, ''), `Yours. It earns ${money(p.day)} a day.`, { sec: 4 });
  }
  const M = place('ex.forsale', 0, -900, 0).set.matrices[0].clone(), ZERO = M.clone().makeScale(1e-6, 1e-6, 1e-6); show();
  clock.onDay(() => { const n = PROPERTY.filter((p) => owns(p.id)).reduce((s, p) => s + p.day, 0); if (!n) return; wallet.add(n); st.paid = n; hud.note?.(`Your businesses earned ${money(n)}`, 5); });
  return { st, own, owns, buy, boards, PROPERTY, get income() { return PROPERTY.filter((p) => owns(p.id)).reduce((s, p) => s + p.day, 0); }, update(dt) { if (st.askT > 0 && (st.askT -= dt) <= 0) st.asked = null; } };
}
