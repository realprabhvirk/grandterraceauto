// Weapon wheel: hold Q on foot. Time slows, the mouse picks a slot, letting go equips it. A quick tap of Q still draws / puts away.
import { injectStyles, UI } from './uiStyle.js';
import { WEAPONS, ORDER } from '../weapons/weaponStats.js';

export const WHEEL = { hold: 0.17, slow: 0.22, dead: 34 };
const ICON = {
  fists: 'M14 30 q-3-10 4-13 q1-6 7-5 q4-4 9 0 q5-2 8 3 q6 0 6 7 l0 9 q0 11-12 13 l-10 0 q-9-1-12-14z M22 17 l0 10 M31 14 l0 12 M40 16 l0 11',
  pistol: 'M8 20 h40 v8 h-22 l-2 5 h-6 l-4 15 h-12 l6-20 h-2z', smg: 'M4 22 h18 v-5 h24 v5 h12 v6 h-20 l-1 18 h-8 l0-18 h-8 l-4 12 h-8 l3-12 h-8z',
  shotgun: 'M2 28 l14-6 h44 v4 h-14 v4 h-18 v-3 l-10 2 l-12 7 h-4z', rifle: 'M2 26 l12-4 h8 v-5 h14 v5 h26 v3 h-14 v3 h-12 l2 12 h-7 l-3-12 h-5 l-3 9 h-6 l2-9 l-10 6 h-4z',
};
export function createWeaponWheel({ arsenal, input, controls, audio }) {
  injectStyles(); const slots = ['fists', ...ORDER], n = slots.length, R = 158, r = 74, st = { open: false, pick: 0, t: 0, x: 0, y: 0, opened: 0 };
  const el = document.createElement('div'); el.style.cssText = 'position:fixed;inset:0;z-index:30;display:none;pointer-events:none;background:radial-gradient(circle at center,rgba(20,16,14,.25) 0 170px,rgba(20,16,14,.55) 320px);font-family:system-ui,"Segoe UI",sans-serif';
  const pt = (a, d) => [200 + Math.sin(a) * d, 200 - Math.cos(a) * d].map((v) => v.toFixed(1)).join(' ');
  const wedge = (i) => { const g = 0.022, a = (i - 0.5) / n * Math.PI * 2 + g, b = (i + 0.5) / n * Math.PI * 2 - g; return `M${pt(a, r)} L${pt(a, R)} A${R} ${R} 0 0 1 ${pt(b, R)} L${pt(b, r)} A${r} ${r} 0 0 0 ${pt(a, r)}Z`; };
  el.innerHTML = `<svg viewBox="0 0 400 400" style="position:absolute;left:50%;top:50%;width:min(62vh,560px);height:min(62vh,560px);transform:translate(-50%,-50%);overflow:visible">
    ${slots.map((s, i) => { const a = i / n * Math.PI * 2, x = 200 + Math.sin(a) * 116, y = 200 - Math.cos(a) * 116; return `<g data-s="${s}"><path data-w d="${wedge(i)}" fill="rgba(36,30,26,.82)" stroke="rgba(246,238,223,.22)" stroke-width="1"/><g transform="translate(${x - 31} ${y - 34})"><path data-i d="${ICON[s]}" fill="${UI.text}" stroke="${s === 'fists' ? '#241e1a' : 'none'}" stroke-width="1.6"/></g><text data-a x="${x}" y="${y + 34}" text-anchor="middle" font-size="12" font-weight="700" fill="${UI.dim}"></text></g>`; }).join('')}
    <circle cx="200" cy="200" r="${r - 6}" fill="rgba(36,30,26,.88)"/><text data-n x="200" y="196" text-anchor="middle" font-size="17" font-weight="800" fill="${UI.text}"></text><text data-d x="200" y="216" text-anchor="middle" font-size="11" font-weight="600" fill="${UI.dim}"></text></svg>`;
  document.body.appendChild(el); const q = (k) => el.querySelector(`[data-${k}]`), g = slots.map((s) => el.querySelector(`[data-s="${s}"]`)), owned = (s) => s === 'fists' || arsenal.owns(s);
  function paint() {
    slots.forEach((s, i) => { const on = i === st.pick, has = owned(s), a = arsenal.state.ammo[s]; g[i].querySelector('[data-w]').setAttribute('fill', on ? 'rgba(214,118,58,.92)' : 'rgba(36,30,26,.82)'); g[i].querySelector('[data-i]').setAttribute('opacity', has ? 1 : 0.22); g[i].querySelector('[data-a]').textContent = s === 'fists' ? '' : has ? `${a.mag} / ${a.reserve}` : 'not owned'; });
    const s = slots[st.pick]; q('n').textContent = s === 'fists' ? 'Fists' : WEAPONS[s].name; q('d').textContent = s === 'fists' ? 'punch, kick, block' : owned(s) ? 'let go to draw' : 'buy it at Barrel & Bolt';
  }
  function open() { st.open = true; st.t = 0; st.opened++; st.x = st.y = 0; st.pick = arsenal.armed ? slots.indexOf(arsenal.weapon.id) : 0; input.wheelOpen = true; el.style.display = 'block'; paint(); audio.gunClick?.('mag', 0.3); }
  function close(use) { st.open = false; input.wheelOpen = false; el.style.display = 'none'; if (!use) return; const s = slots[st.pick]; if (s === 'fists') { if (arsenal.armed) arsenal.toggleHolster(); } else if (owned(s)) arsenal.select(s); }
  return {
    st, slots, el, get timeScale() { return st.open ? WHEEL.slow : 1; },
    /** rdt = real seconds. can = on foot, free to change weapon. Returns true when a quick tap asks to draw / holster. */
    update(rdt, can) {
      if (!can) { if (st.open) close(false); st.t = 0; return false; } const down = input.down('KeyQ');
      if (st.open) {
        const m = input.wheelMouse; st.x += m.x; st.y += m.y; m.x = m.y = 0; const l = Math.hypot(st.x, st.y); if (l > 160) { st.x *= 160 / l; st.y *= 160 / l; }
        let pick = st.pick; if (l > WHEEL.dead) pick = Math.round(((Math.atan2(st.x, -st.y) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2 / n)) % n; const w = input.wheel(); if (Math.abs(w) > 0.4) { pick = (st.pick + Math.sign(w) + n) % n; st.x = st.y = 0; } if (pick !== st.pick) { st.pick = pick; paint(); audio.gunClick?.('dry', 0.25); }
        if (!down) close(true); return false;
      }
      if (down) { st.t += rdt; if (st.t > WHEEL.hold) open(); return false; }
      const tap = st.t > 0; st.t = 0; return tap;
    },
  };
}
