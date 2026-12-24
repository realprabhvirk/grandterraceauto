// Round speed-limit sign next to the speedometer (flashes red when over limit + margin) and a
// chip with the current street name. Only while driving.
import { injectStyles } from './uiStyle.js';

export function createSpeedLimitHud() {
  injectStyles();
  const wrap = document.createElement('div');
  wrap.style.cssText = 'position:fixed;right:212px;bottom:18px;z-index:10;display:none;align-items:center;gap:12px;pointer-events:none';
  wrap.innerHTML = `<div data-k="chip" class="gta-d gta-out" style="font-size:24px;line-height:1;white-space:nowrap;color:#f3ecdc"></div>
    <div data-k="sign" style="width:46px;height:46px;border-radius:50%;background:#fff;border:6px solid #d8322a;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font:700 20px 'Bahnschrift Condensed',Bahnschrift,'Arial Narrow',sans-serif;color:#0b0c0e;outline:2px solid #0b0c0e"></div>`;
  wrap.classList.add('gta-hud'); document.body.appendChild(wrap);
  const chip = wrap.querySelector('[data-k="chip"]'), sign = wrap.querySelector('[data-k="sign"]');
  let t = 0;
  const st = { visible: false, limit: null, street: null, flashing: false };
  return {
    st,
    update(dt, s) {
      t += dt;
      st.visible = !!s; wrap.style.display = s ? 'flex' : 'none';
      if (!s) return;
      st.limit = s.limit; st.street = s.street; st.flashing = !!s.over;
      chip.textContent = s.street || '';
      chip.style.display = s.street ? 'block' : 'none';
      sign.style.display = s.limit == null ? 'none' : 'flex'; sign.textContent = s.limit ?? '--';
      const red = s.over && Math.floor(t * 4) % 2 === 0;
      sign.style.background = red ? '#d8322a' : '#fff';
      sign.style.color = red ? '#fff' : '#1f1f22';
    },
  };
}
