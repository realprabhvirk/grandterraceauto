// People you can ring: a mechanic who brings your car, a lawyer who makes stars go away, a gun shop that delivers, a taxi. All of them want money.
import { esc } from '../ui/uiStyle.js';
import { WEAPONS } from '../weapons/weaponStats.js';
import { sampleLane } from '../traffic/laneGraph.js';

export const CALLS = {
  mechanic: { name: 'Gaz', job: 'Mechanic', price: 150, wait: 5, from: 14, kerb: 0.9 },  // $; s until it is there; m away from you; m from the lane's middle to the kerb
  lawyer: { name: 'Ms Takhar', job: 'Solicitor', perStar: 450, max: 3, wait: 6 },         // $ a star; more stars than this and she hangs up
  guns: { name: 'Barrel & Bolt', job: 'Delivery', extra: 1.25, wait: 7 },                 // times the shop price
};
const RING = { mechanic: 'Gaz is bringing your car', lawyer: 'She is making some calls', guns: 'Delivery on the way' };

export function addContacts({ phone, controls, vehicles, traffic, world, wallet, wanted, police, combat, arsenal, taxi, hud, dubai }) {
  const C = CALLS, st = { last: null, jobs: [], markT: 0 }, money = (n) => `$${n.toLocaleString('en-AU')}`, mark = { kind: 'mycar', label: 'Your car', x: 0, z: 0 };
  const guns = () => Object.keys(WEAPONS).filter((id) => WEAPONS[id].price?.ammo && arsenal.owns(id));
  const ammo = () => Math.round(guns().reduce((n, id) => n + WEAPONS[id].price.ammo, 0) * C.guns.extra / 5) * 5, busy = (k) => st.jobs.some((j) => j.k === k);
  const stars = () => (wanted.stars === 1 ? '1 star. She knows somebody.' : `${wanted.stars} stars. She knows somebody.`);
  const list = () => [
    { id: 'mechanic', ...C.mechanic, text: st.last ? `Repairs your ${st.last.cfg.label || st.last.type} and leaves it at the kerb.` : 'Drive something first, then he knows what to bring.', cost: C.mechanic.price, no: !st.last ? 'No car' : controls.mode === 'drive' ? 'You are driving' : busy('mechanic') ? 'On his way' : '' },
    { id: 'lawyer', ...C.lawyer, text: wanted.stars ? stars() : 'Makes wanted stars go away. You have none.', cost: C.lawyer.perStar * Math.max(1, wanted.stars), no: !wanted.stars ? 'Nothing to do' : wanted.stars > C.lawyer.max ? 'She hung up' : busy('lawyer') ? 'Making calls' : '' },
    { id: 'guns', ...C.guns, text: guns().length ? 'A box of rounds for every gun you own.' : 'You own nothing that takes ammunition.', cost: ammo(), no: !guns().length ? 'No guns' : busy('guns') ? 'On the way' : '' },
    { id: 'taxi', name: 'Terrace Taxis', job: 'Cab', text: 'Sends the nearest free one. You pay at the end.', cost: 0, no: controls.mode === 'drive' ? 'You are driving' : '' },
  ];
  const row = (c) => {
    const off = c.no || wallet.cash < c.cost, label = c.no || (c.cost ? `Call  ${money(c.cost)}` : 'Call');
    return `<div style="padding:12px 16px;border-bottom:1px solid rgba(20,22,26,.12)"><div style="display:flex;justify-content:space-between;gap:10px"><b style="font-size:17px">${esc(c.name)}</b><span style="opacity:.65">${esc(c.job)}</span></div><div style="margin:3px 0 8px">${esc(c.text)}</div><button type="button" class="ph-buy" data-do="call" data-arg="${c.id}" ${off ? 'disabled' : ''}>${label}</button></div>`;
  };
  phone.app({ id: 'calls', name: 'Calls', icon: 'calls', color: '#1f7a4a', hidden: () => dubai(), act(k, id) { if (k === 'call' && call(id)) phone.close(); }, render: () => ({ body: list().map(row).join('') }) });

  function call(id) {
    const c = list().find((q) => q.id === id); if (!c || c.no || wallet.cash < c.cost || dubai()) return false;
    if (id === 'taxi') { taxi.hail(); return true; }
    wallet.add(-c.cost); st.jobs.push({ k: id, t: C[id].wait }); hud.message(RING[id], 2.6); return true;
  }
  /** The nearest free bit of kerb: { x, z, yaw }. */
  function kerb(p) {
    let best = null, bd = 1e9; const q = {};
    for (const L of traffic.graph.lanes) {
      if (L.len < 14 || L.slow || L.road?.highway) continue;
      for (let s = 6; s < L.len - 6; s += 5) {
        sampleLane(L, s, q); const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < C.mechanic.from || d >= bd) continue;
        const x = q.x + q.tz * C.mechanic.kerb, z = q.z - q.tx * C.mechanic.kerb;
        if (vehicles.cars.some((c) => c !== st.last && Math.hypot(c.position.x - x, c.position.z - z) < 5.5)) continue;
        bd = d; best = { x, z, yaw: Math.atan2(q.tx, q.tz) };
      }
    }
    return best;
  }
  const unmark = () => { st.markT = 0; const i = world.places.indexOf(mark); if (i >= 0) world.places.splice(i, 1); };
  function deliver(k) {
    if (k === 'mechanic') {
      const c = st.last, at = c && kerb(controls.focus());
      if (!at || controls.mode === 'drive') { wallet.add(C.mechanic.price); hud.message('Gaz could not find you. Money back', 2.6); return; }
      combat.repairCar(c); c.body.teleport(at.x, world.terrain.getHeight(at.x, at.z) + 0.5, at.z, at.yaw);
      Object.assign(mark, { x: at.x, z: at.z }); if (!world.places.includes(mark)) world.places.push(mark); st.markT = 90; hud.message('Your car is here', 2.6, '#7fce86'); return;
    }
    if (k === 'lawyer') { if (!wanted.stars) return; wanted.clear(true); police.reset?.(); world.crimes?.clear?.(); hud.message('The case has been dropped', 3, '#7fce86'); return; }
    for (const id of guns()) arsenal.addAmmo(id, WEAPONS[id].price.pack); hud.message('Ammunition delivered', 2.6, '#7fce86');
  }
  return {
    st, CALLS, list, call, kerb,
    update(dt) {
      const c = controls.mode === 'drive' ? controls.car : null; if (c && !c.cfg.air && !c.cfg.boat && !c.cfg.rig && !c.cfg.machine) st.last = c;
      if (st.markT > 0 && ((st.markT -= dt) <= 0 || c && c === st.last)) unmark();
      for (let i = st.jobs.length - 1; i >= 0; i--) if ((st.jobs[i].t -= dt) <= 0) { const [j] = st.jobs.splice(i, 1); deliver(j.k); }
    },
  };
}
