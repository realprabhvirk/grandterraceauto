// Where you are and what it cost: the name of the part of town comes up bottom right when you enter it, and a change of cash shows next to
// the cash for a moment (green up, red down; quick changes are added together).
import { UI } from './uiStyle.js';

/** First match wins: [name, x0, x1, z0, z1]. Anywhere else the nearest known place within reach gives the name. */
export const AREAS = [
  ['Hoodlands', 300, 405, 50, 160], ['Terrace Town Centre', 300, 612, -245, 75], ['Terrace Beach', 612, 1010, 40, 190], ['Downtown', 612, 1010, -245, 40],
  ['Bahrs Scrub', 8, 100, 184, 290], ['Windaroo', -282, -110, 184, 292],
  ['Northgate', 300, 640, -505, -245], ['Industrial Estate', 640, 1010, -505, -245], ['Grand Terrace', -250, 255, -130, 170],
];
export const PLACE = { settle: 1.1, show: 5, reach: 190, big: { airport: 340, army: 280 }, kinds: ['farm', 'airport', 'flight', 'plane', 'army', 'wind', 'power', 'lake', 'jetty'], wild: 'Terrace Valley', cash: 2.6 };

export function createPlaceHud({ world, wallet, right }) {
  const el = document.createElement('div'); el.className = 'gta-d gta-out gta-hud';
  el.style.cssText = `position:fixed;right:18px;bottom:26px;z-index:10;font-size:34px;line-height:1;color:${UI.paper};opacity:0;transition:opacity .5s;pointer-events:none;white-space:nowrap`; document.body.appendChild(el);
  const sum = document.createElement('span'); sum.className = 'gta-d gta-out';
  sum.style.cssText = 'position:absolute;right:100%;margin-right:14px;top:29px;font-size:26px;line-height:1.05;white-space:nowrap;opacity:0;transition:opacity .35s'; right.appendChild(sum);
  const st = { area: null, next: null, t: 0, showT: 0, delta: 0, deltaT: 0, shown: 0 };
  wallet.onChange((_, n) => {
    if (!n) return; if (st.deltaT <= 0) st.delta = 0; st.delta += n; st.deltaT = PLACE.cash;
    if (!st.delta) { sum.style.opacity = '0'; return; }
    sum.textContent = (st.delta > 0 ? '+$' : '-$') + Math.abs(st.delta).toLocaleString('en-AU'); sum.style.color = st.delta > 0 ? UI.money : UI.bad; sum.style.opacity = '1';
  });
  function areaAt(p) {
    if (p.x > 4000) return 'Dubai';
    for (const [n, x0, x1, z0, z1] of AREAS) if (p.x > x0 && p.x < x1 && p.z > z0 && p.z < z1) return n;
    let best = null, bd = 1;
    for (const list of [world.places, world.town?.places || []]) for (const q of list) { if (!PLACE.kinds.includes(q.kind) || !q.label) continue; const d = Math.hypot(q.x - p.x, q.z - p.z) / (PLACE.big[q.kind] || PLACE.reach); if (d < bd) { bd = d; best = q.label; } }
    return best || PLACE.wild;
  }
  return {
    st, areaAt, el, sum,
    /** rdt = real seconds; quiet while a film or a menu is up. */
    update(rdt, { p, driving, quiet }) {
      if (st.deltaT > 0 && (st.deltaT -= rdt) <= 0) sum.style.opacity = '0';
      if (quiet) { st.showT = 0; el.style.opacity = '0'; return; }
      const a = areaAt(p);
      if (a !== st.area) { if (a !== st.next) { st.next = a; st.t = 0; } if ((st.t += rdt) > PLACE.settle) { st.area = a; st.showT = PLACE.show; st.shown++; el.textContent = a; } } else st.next = a;
      el.style.bottom = driving ? '240px' : '26px'; if (st.showT > 0) st.showT -= rdt; el.style.opacity = st.showT > 0 ? '1' : '0';
    },
  };
}
